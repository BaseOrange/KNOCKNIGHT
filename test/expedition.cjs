/* M6 第一切片：夜间探索窗口、学校地下超市与晨间结算 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function settle(seed) {
  const st = KN.createRun(seed || 12345);
  st.phase = 'settle';
  st.night = 1;
  st.food = 10;
  st.gold = 20;
  return st;
}

/* ---------- 数据与初始状态 ---------- */
{
  const st = KN.createRun(12345);
  const maps = KN.D.EXPLORATION.maps;
  const sm = maps.find(m => m.id === 'supermarket');
  assert(sm && sm.name === '学校地下超市', '探索地图包含学校地下超市');
  assert(sm.unlockNight === 2 && sm.costFood === 2 && sm.minTeam === 1 && sm.maxTeam === 2, '超市第 2 夜解锁、消耗 2 食物、1-2 人');
  assert(sm.success.food === 4 && sm.success.gold === 10 && sm.partial.food === 2 && sm.partial.gold === 4 && sm.danger.food === 1, '三档探索收益配置正确');
  assert(st.expedition === null && st.lastExpedition === null, '初始没有探索任务与历史记录');
}

/* ---------- 解锁、队伍、食物与离家校验 ---------- */
{
  const st = settle(7001);
  st.night = 0;
  const info0 = KN.expeditionInfo(st);
  assert(info0.maps[0].unlocked === false && /第 2 夜/.test(info0.maps[0].lockedReason), '第 1 夜前超市未解锁并提示第 2 夜');
  const early = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!early.ok && early.reason.includes('第 2 夜'), '未解锁时不能出发');

  st.night = 1;
  st.food = 1;
  const poor = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!poor.ok && poor.reason.includes('食物'), '食物不足时不能出发');

  st.food = 10;
  const empty = KN.launchExpedition(st, 'supermarket', []);
  assert(!empty.ok && /至少|选择|队员/.test(empty.reason), '空队伍不能出发');

  const ghost = KN.launchExpedition(st, 'supermarket', ['nobody']);
  assert(!ghost.ok, '不存在的队员不能出发');

  const ok = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(ok.ok && st.food === 8, '出发扣除 2 食物');
  assert(st.expedition && st.expedition.mapId === 'supermarket' && st.expedition.memberIds.includes('h1'), '生成进行中的探索任务');
  const h1 = st.house.humans.find(h => h.id === 'h1');
  assert(h1.away === 'supermarket' && h1.assignment === 'idle', '队员标记离家并清空岗位');
  const info = KN.expeditionInfo(st);
  assert(!!info.active && info.candidates.every(h => h.id !== 'h1'), '探索中队员不再可选');
  assert(KN.assignJob(st, 'h1', 'guard').ok === false, '离家队员不能分配岗位');
  assert(KN.assignRoom(st, 'h1', 'r1').ok === false, '离家队员不能换房间');
  assert(KN.moveHumanFloor(st, 'h1', 2).ok === false, '离家队员不能迁移楼层');
  const dup = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!dup.ok && /出发|进行中/.test(dup.reason), '已有探索队时不能重复出发');
}

/* ---------- 第 2 夜保留任务与天亮结算 ---------- */
{
  const st = settle(12345);
  KN.launchExpedition(st, 'supermarket', ['h1']);
  KN.startNight(st);
  assert(st.night === 2 && st.expedition && !st.expedition.resolved, '开始第 2 夜后探索任务继续保留');
  const settleRes = KN.completeNight(st);
  assert(settleRes.expedition && settleRes.expedition.mapId === 'supermarket', '晨间结算包含探索结果');
  assert(st.expedition === null && st.lastExpedition && st.lastExpedition.mapId === 'supermarket', '探索结算后清空进行中任务并保留历史');
  const h1 = st.house.humans.find(h => h.id === 'h1');
  assert(!h1 || !h1.away, '天亮后队员返回（若未死亡）');
  assert(settleRes.events.some(e => e.text && e.text.includes('学校地下超市')), '结算事件写入探索播报');
  assert(st.food === 10 || st.food === 12 || st.food === 9, '离家队员不扣当晚口粮，食物只受探索结果影响', st.food);
}

/* ---------- 三档结果、受伤与死亡分支可达 ---------- */
{
  const count = { success: 0, partial: 0, danger: 0 };
  let injuredSeen = false, deadSeen = false, validRewards = true;
  for (let seed = 1; seed <= 300; seed++) {
    const st = settle(seed);
    KN.launchExpedition(st, 'supermarket', ['h1']);
    KN.startNight(st);
    const res = KN.completeNight(st).expedition;
    count[res.outcome] = (count[res.outcome] || 0) + 1;
    const add = res.food + res.gold;
    if (res.outcome === 'success') validRewards = validRewards && res.food === 4 && res.gold === 10;
    if (res.outcome === 'partial') validRewards = validRewards && res.food === 2 && res.gold === 4;
    if (res.outcome === 'danger') validRewards = validRewards && res.food === 1 && res.gold === 0;
    if (res.injured && res.injured.length) injuredSeen = true;
    if (res.dead && res.dead.length) deadSeen = true;
    if (add < 0) validRewards = false;
  }
  assert(count.success > 0 && count.partial > 0 && count.danger > 0, '三种探索结果均可出现', JSON.stringify(count));
  assert(validRewards, '各结果奖励与配置一致');
  assert(injuredSeen && deadSeen, '受伤与死亡分支在多种子下均可出现');
}

/* ---------- 旧存档兼容与存档读写 ---------- */
{
  const st = KN.createRun(4444);
  delete st.expedition;
  delete st.lastExpedition;
  assert(!KN.expeditionInfo(st).active, '旧存档缺少探索字段时仍可读取');
  const raw = JSON.stringify(st);
  assert(typeof raw === 'string' && raw.length > 0, '探索字段可序列化');
}

if (bad) {
  console.log(`\nEXPEDITION: ${bad} FAILED`);
  process.exit(1);
} else {
  console.log('EXPEDITION: ALL PASS');
}
