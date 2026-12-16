/* M4 苍白男事件回归：触发、30秒超时、开门问答、暂停/恢复与后果 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function runToPale(seed, now) {
  const st = KN.createRun(seed);
  KN.startNight(st); // night 1
  KN.startNight(st); // night 2
  const r = KN.nextNight(st);
  return { st, r };
}

/* ---------- 触发与初始状态 ---------- */
{
  const { st, r } = runToPale(778899, 1000);
  assert(st.night === 2, '事件开始前停在第 2 夜');
  assert(r && r.paleMan === true, 'nextNight 返回苍白男事件');
  assert(st.phase === 'pale_man', '进入 pale_man 阶段');
  assert(KN.paleManActive(st), 'paleManActive 为真');
  assert(st.paleMan.remainingMs === 30000, '倒计时初始 30 秒');
  assert(st.paleMan.totalMs === 30000, 'totalMs=30000');
  assert(st.paleMan.running === true, '倒计时初始运行');
  assert(st.paleMan.visit === 1, '首次拜访 visit=1');
  assert(st.paleMan.options.length === 3, '三个回答选项');
  const again = KN.nextNight(st);
  assert(again.paleMan === true && st.paleMan.visit === 1, '未解决前重复调用不会重置事件');
}

/* ---------- 30 秒超时：强行进入 ---------- */
{
  const { st } = runToPale(778899, 1000);
  KN.beginPaleMan(st, 1000);
  const before = st.house.humans.length;
  KN.paleManTick(st, 31000);
  const pm = st.paleMan;
  assert(pm.resolved === true, '超时后事件解决');
  assert(pm.outcome === 'timeout', '超时结局为 timeout');
  assert(pm.forcedEntry === true, '超时触发强行进入');
  assert(pm.loss.humans === 1, '超时失去一名住客');
  assert(st.house.humans.length === before - 1, '住客数量减少 1');
  assert(pm.loss.door === 4, '超时门耐久损失 4');
  assert(st.door.hp === 6, '门剩余耐久 6');
  assert(!st.over, '仍有住客时不会直接结局');
  const r = KN.leavePaleMan(st);
  assert(r.ok === true && st.night === 3, '结束后进入第 3 夜');
  assert(st.phase === 'night', '离开事件后 phase=night');
}

/* ---------- 准时开门 + 如实回答：安全离开 ---------- */
{
  const { st } = runToPale(1, 0);
  KN.beginPaleMan(st, 0);
  KN.paleManTick(st, 12000);
  assert(st.paleMan.remainingMs === 18000, '12 秒后剩余 18 秒');
  KN.paleManOpen(st, 12000);
  assert(st.paleMan.opened === true, '准时开门 opened=true');
  assert(st.paleMan.running === false, '开门后倒计时暂停');
  assert(st.paleMan.remainingMs === 18000, '开门保留剩余时间');
  KN.paleManAnswer(st, 'yes', 13000);
  const pm = st.paleMan;
  assert(pm.resolved && pm.outcome === 'covered', '有住客时答“有”安全');
  assert(pm.truthful === true, '如实回答标记 truthful=true');
  assert(pm.loss.humans === 0 && pm.loss.door === 0, '安全离开无损失');
  assert(st.house.humans.length === 1, '住客保留');
  assert(pm.nextVisitNight === 4, '下次拜访安排在第 4 夜（两天后）');
  assert(pm.nextVisitNeed === 2, '下次要求至少 2 名住客');
}

/* ---------- 有住客却答“没有”：被看穿 ---------- */
{
  const { st } = runToPale(2, 0);
  KN.beginPaleMan(st, 0);
  KN.paleManOpen(st, 5000);
  KN.paleManAnswer(st, 'no', 6000);
  const pm = st.paleMan;
  assert(pm.outcome === 'lie', '有住客答没有 = lie');
  assert(pm.truthful === false, '标记不诚实');
  assert(pm.loss.humans === 1 && pm.loss.door === 2, 'lie 损失 1 住客、2 门耐久');
  assert(st.door.hp === 8, '门剩余 8');
}

/* ---------- 无住客：答“有”是谎话并结局 ---------- */
{
  const { st } = runToPale(3, 0);
  st.house.humans = [];
  KN.beginPaleMan(st, 0);
  KN.paleManOpen(st, 1000);
  KN.paleManAnswer(st, 'yes', 2000);
  const pm = st.paleMan;
  assert(pm.outcome === 'lie' && pm.truthful === false, '无住客答有 = lie');
  assert(st.over && st.over.type === 'pale_man', '无住客走进 over');
  const r = KN.leavePaleMan(st);
  assert(r.over === true && st.phase === 'over', '结局不进入第 3 夜');
}

/* ---------- 无住客：如实答“没有”仍被强行进入 ---------- */
{
  const { st } = runToPale(4, 0);
  st.house.humans = [];
  KN.beginPaleMan(st, 0);
  KN.paleManOpen(st, 1000);
  KN.paleManAnswer(st, 'no', 2000);
  const pm = st.paleMan;
  assert(pm.outcome === 'uncovered' && pm.truthful === true, '无住客答没有 = uncovered');
  assert(st.over && st.over.type === 'pale_man', '无住客答没有进入 over');
}

/* ---------- 沉默：视为未回答 ---------- */
{
  const { st } = runToPale(5, 0);
  KN.beginPaleMan(st, 0);
  KN.paleManOpen(st, 1000);
  KN.paleManAnswer(st, 'silence', 2000);
  const pm = st.paleMan;
  assert(pm.outcome === 'silence', '沉默结局');
  assert(pm.truthful === null, '沉默不标记诚实');
  assert(pm.loss.humans === 1 && pm.loss.door === 4, '沉默损失 1 住客、4 门耐久');
}

/* ---------- 未开门前不能回答 ---------- */
{
  const { st } = runToPale(6, 0);
  KN.beginPaleMan(st, 0);
  KN.paleManAnswer(st, 'yes', 1000);
  assert(!st.paleMan.resolved && !st.paleMan.opened, '未开门前回答无效');
}

/* ---------- 超时后开门判超时 ---------- */
{
  const { st } = runToPale(7, 0);
  KN.beginPaleMan(st, 0);
  const pm = KN.paleManOpen(st, 31000);
  assert(pm.resolved && pm.outcome === 'timeout', '超过 30 秒才开门按超时处理');
}

/* ---------- 暂停/恢复（离开页面不推进倒计时） ---------- */
{
  const { st } = runToPale(8, 1000);
  KN.beginPaleMan(st, 1000);
  KN.paleManPause(st, 13000);
  assert(st.paleMan.running === false, '暂停后 running=false');
  assert(st.paleMan.remainingMs === 18000, '暂停时保留剩余 18 秒');
  KN.paleManTick(st, 1000000);
  assert(st.paleMan.remainingMs === 18000, '暂停期间时间不流逝');
  assert(KN.paleManResume(st, 5000000), '可恢复运行');
  KN.paleManTick(st, 5003000);
  assert(st.paleMan.remainingMs === 15000, '恢复后只扣实际运行 3 秒');
}

/* ---------- 弹幕后没有住客时的门耐久归零 ---------- */
{
  const { st } = runToPale(9, 0);
  st.door.hp = 3;
  KN.beginPaleMan(st, 0);
  KN.paleManOpen(st, 1000);
  KN.paleManAnswer(st, 'silence', 2000);
  assert(st.door.hp === 0 && st.over, '门耐久归零触发结局');
}

console.log(bad === 0 ? 'pale-man: ALL PASS' : `pale-man: ${bad} FAILED`);
if (bad) process.exit(1);
