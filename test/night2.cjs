/* 第 2 夜规则回归：固定播报、针尖瞳孔、三名原著访客与结算 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function startNight2(seed) {
  const st = KN.createRun(seed);
  KN.startNight(st);
  KN.startNight(st);
  return st;
}
function advance(st) { return KN.nextVisitor(st); }

/* ---------- 固定播报与三名访客 ---------- */
{
  const st = startNight2(20261215);
  assert(st.night === 2, '进入第 2 夜');
  assert(st.broadcast.featureId === 'pinpoint_pupils', '播报固定为针尖瞳孔');
  assert(st.broadcast.truthful === true, '播报为真');
  assert(st.broadcast.text.includes('3 位客人') && st.broadcast.text.includes('18:00'), '播报含 18:00 与三位客人');
  assert(st.broadcast.text.includes('牙齿') && st.broadcast.text.includes('针尖'), '播报含牙齿不可靠与针尖瞳孔');
  assert(st.broadcast.holdMs >= 5000, '播报停留时间加长');
  assert(st.visitors.length === 3, '第 2 夜共 3 位访客');
  assert(st.visitors.map(v => v.name).join(',') === '中年女人,金链混混,钟语琴', '第 2 夜固定三位访客顺序');
  assert(st.visitors[0].isImpostor === true && st.visitors[1].isImpostor === false && st.visitors[2].isImpostor === false, '第 2 夜访客真假配置');
  assert(st.visitors[1].threat === true, '金链混混为有威胁的真人');
  assert(st.visitors[2].leavesOnReject === true, '钟语琴被拒后离开');

  const v0 = KN.current(st);
  const ob = KN.observe(st, 'face');
  assert(ob.ok, '观察中年女人面部');
  assert(ob.entries.some(e => e.featureId === 'pinpoint_pupils' && e.text.includes('针尖')), '可观察针尖瞳孔');
  assert(ob.entries.some(e => e.text.includes('泛黄') && e.text.includes('缺了一颗')), '可观察牙齿伪装');
  const repBefore = st.reputation;
  const r0 = KN.decide(st, 'reject');
  assert(r0.ok && st.reputation === repBefore, '拒绝中年女伪人不掉信誉');
  assert(!(st.canonDead || []).includes('zhongnian_funv'), '中年女伪人不记入原著死亡');
  advance(st);

  const v1 = KN.current(st);
  assert(v1.name === '金链混混', '第二位为金链混混');
  st.gold = 100;
  const goldBefore = st.gold;
  const r1 = KN.decide(st, 'shoot');
  assert(r1.ok, '可枪杀金链混混');
  assert(r1.text.includes('鲜红') && r1.text.includes('是人的血'), '枪杀混混明确显示红血');
  assert(r1.humanThreat === true && r1.grim === true, '杀真人后果标记');
  assert(st.gold < goldBefore && st.stats.wrongKills === 1, '杀真人扣金币并计数');
  assert(st.reputation === repBefore - 30, '杀真人扣信誉');
  advance(st);

  const v2 = KN.current(st);
  assert(v2.name === '钟语琴', '第三位为钟语琴');
  const r2 = KN.decide(st, 'open');
  assert(r2.ok, '可接纳钟语琴');
  assert(r2.text.includes('急救箱'), '钟语琴开门文案');
  assert(st.house.humans.some(h => h.name === '钟语琴' && h.survivorType === '医生'), '钟语琴入屋为医生幸存者');
  assert(advance(st).done === true, '三位访客结束');
  const settle = KN.finishNight(st);
  assert(settle && !st.over, '第 2 夜正常结算');
  assert(st.nightSheltered === 1 && settle.sheltered === 1, '庇护钟语琴计数');
  assert(st.nightWrong === 1 && settle.wrong === 1, '杀真人计入结算');
  assert(settle.events.some(e => e.text.includes('钟语琴')), '午夜事件包含钟语琴');
  const ex1 = KN.explain(st, v1).join(' ');
  assert(ex1.includes('红血') && ex1.includes('威胁'), '复盘解释金链混混红血与威胁');
  const ex2 = KN.explain(st, v2).join(' ');
  assert(ex2.includes('你开了门') && ex2.includes('是个人'), '复盘解释钟语琴为真人');
  KN.track && 0;
}

/* ---------- 拒绝钟语琴：离开、不死亡、不扣信誉 ---------- */
{
  const st = startNight2(20261216);
  assert(st.visitors[0].name === '中年女人', '场景 B 第一位中年女人');
  const rej0 = KN.decide(st, 'reject');
  assert(rej0.ok, '场景 B 拒绝中年女人');
  advance(st);
  const open1 = KN.decide(st, 'open');
  assert(open1.ok, '场景 B 接纳金链混混');
  advance(st);
  const v2 = KN.current(st);
  assert(v2.name === '钟语琴', '场景 B 第三位钟语琴');
  const repBefore = st.reputation;
  const misBefore = st.stats.misjudge;
  const r = KN.decide(st, 'reject');
  assert(r.ok, '场景 B 拒绝钟语琴');
  assert(r.text.includes('敲下一扇门'), '拒绝钟语琴显示离开文案');
  assert(r.delta && r.delta.rep === 0, '拒绝钟语琴不扣信誉');
  assert(st.stats.misjudge === misBefore, '拒绝钟语琴不记误判');
  assert(st.reputation === repBefore, '拒绝钟语琴信誉不变');
  assert((st.canonRejected || []).includes('zhongyuqin'), '记录钟语琴离开');
  assert(!(st.canonDead || []).includes('zhongyuqin'), '钟语琴不记死亡');
  assert(!st.house.humans.some(h => h.name === '钟语琴'), '钟语琴不在屋内');
  assert(advance(st).done === true, '场景 B 三位访客结束');
  const settle = KN.finishNight(st);
  assert(settle && !st.over, '场景 B 正常结算');
  const leaveEvent = (settle.events || []).find(e => e.text.includes('钟语琴没有再回来'));
  assert(!!leaveEvent, '午夜事件体现钟语琴离开');
}

console.log(bad === 0 ? '✓ night2 断言全部通过' : `✗ night2 失败断言 ${bad}`);
process.exit(bad === 0 ? 0 : 1);
