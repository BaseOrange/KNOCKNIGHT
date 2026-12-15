/* 第 3 夜规则回归：固定播报、烧伤黑块、五波访客、情侣双人、击杀奖励 10 与区域击杀榜 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function startNight3(seed) {
  const st = KN.createRun(seed);
  KN.startNight(st);
  KN.startNight(st);
  KN.startNight(st);
  return st;
}
function advance(st) { return KN.nextVisitor(st); }

/* ---------- 第 3 天播报与五波访客 ---------- */
{
  const st = startNight3(20261215);
  assert(st.night === 3, '进入第 3 夜');
  assert(st.broadcast.featureId === 'burn_black', '播报固定为烧伤黑块');
  assert(st.broadcast.truthful === true, '播报为真');
  assert(st.broadcast.text.includes('18:00'), '播报含 18:00');
  assert(st.broadcast.text.includes('10 金币'), '播报含击杀奖励 10 金币');
  assert(st.broadcast.text.includes('击杀榜'), '播报含区域击杀榜');
  assert(st.broadcast.text.includes('烧伤') && st.broadcast.text.includes('黑块'), '播报含烧伤黑块特征');
  assert(st.broadcast.text.includes('除伪应急部队'), '播报含除伪应急部队');
  assert(st.broadcast.text.includes('5 名来访者'), '播报含今晚 5 名来访者');
  assert(st.broadcast.holdMs >= 7000, '第 3 夜播报停留时间加长');
  assert(st.visitors.length === 5, '第 3 夜共 5 波访客');
  assert(st.visitors.map(v => v.name).join(',') === '咧嘴的男人,焦黑的工人,烧伤的女人,压低帽檐的人,田构与于静香', '第 3 夜访客顺序固定');
  assert(st.visitors.map(v => v.isImpostor).join(',') === 'true,true,true,true,false', '第 3 夜前四波伪人、最后情侣真人');

  const first = KN.current(st);
  const face = KN.observe(st, 'face');
  assert(face.ok, '可观察咧嘴男面部');
  assert(face.entries.some(e => e.featureId === 'teeth_perfect' && e.text.includes('整齐')), '咧嘴男有异常整齐牙齿线索');
  assert(face.entries.some(e => e.featureId === 'pinpoint_pupils' && e.text.includes('针尖')), '咧嘴男有针尖瞳孔线索');
  const kill = KN.decide(st, 'shoot');
  assert(kill.ok && st.stats.kills === 1 && st.nightKilled === 1, '击杀第一波伪人计数');
  assert(kill.delta && kill.delta.gold === 10 && st.gold === 10, '第 3 夜击杀伪人奖励 10 金币');
  assert(kill.text.includes('黑白色') && kill.text.includes('笑'), '第一波击杀显示黑白液体');
  advance(st);

  const worker = KN.current(st);
  st.alert = 3;
  const body2 = KN.observe(st, 'body');
  assert(body2.ok && body2.entries.some(e => e.featureId === 'burn_black' && e.text.includes('焦黑')), '第二波可观察烧伤黑块');
  assert(KN.decide(st, 'reject').ok, '拒绝第二波伪人');
  advance(st);

  const woman = KN.current(st);
  st.alert = 3;
  const face3 = KN.observe(st, 'face');
  const body3 = KN.observe(st, 'body');
  assert(face3.ok && face3.entries.some(e => e.featureId === 'pinpoint_pupils'), '第三波强光下针尖瞳孔');
  assert(body3.ok && body3.entries.some(e => e.featureId === 'burn_black'), '第三波可观察烧伤黑块');
  assert(KN.decide(st, 'reject').ok, '拒绝第三波伪人');
  advance(st);

  const sneak = KN.current(st);
  st.alert = 3;
  const body4 = KN.observe(st, 'body');
  assert(body4.ok && body4.entries.some(e => e.featureId === 'burn_black' && e.text.includes('炭黑')), '第四波可观察炭黑烧伤');
  assert(KN.decide(st, 'reject').ok, '拒绝第四波伪人');
  advance(st);

  const pair = KN.current(st);
  assert(pair.name === '田构与于静香' && pair.pair && pair.pair.members.length === 2, '第五波是一对情侣');
  assert(pair.isImpostor === false, '第五波情侣为真人');
  st.alert = 3;
  const body5 = KN.observe(st, 'body');
  assert(body5.ok && body5.entries.some(e => e.text.includes('胎记') && e.text.includes('黑斑')), '情侣的黑斑线索标明为胎记');
  const humansBefore = st.house.humans.length;
  const goldBefore = st.gold;
  const open = KN.decide(st, 'open');
  assert(open.ok, '接纳第五波情侣');
  assert(st.house.humans.some(h => h.name === '田构') && st.house.humans.some(h => h.name === '于静香'), '情侣两人都进入屋内');
  assert(st.house.humans.length === humansBefore + 2, '情侣按两人计数入屋');
  assert(st.nightSheltered === 2 && st.stats.sheltered === 2, '情侣按两人计算庇护');
  assert(st.gold - goldBefore === 20 && open.delta.gold === 20, '情侣按两人发放庇护金币');
  assert(advance(st).done === true, '第 3 夜五波访客结束');

  const settle = KN.finishNight(st);
  assert(settle && !st.over, '第 3 夜正常结算');
  assert(settle.killed === 1 && settle.killGold === 10, '结算记录击杀奖励 10');
  assert(settle.gold === 32, '结算金币 = 庇护20 + 击杀10 + 存活2');
  assert(settle.events.some(e => e.text.includes('田构与于静香')), '午夜事件体现情侣两人入屋');
  assert(settle.killBoard && settle.killBoard.rows.length === 6, '第 3 夜结算生成区域击杀榜');
  const you = settle.killBoard.rows.find(r => r.you);
  assert(you && you.kills === 1 && you.rank >= 1, '击杀榜包含玩家击杀数');
  assert(settle.killBoard.rows[0].name === '马俊明', '击杀榜首位为马俊明');
  assert(settle.killBoard.rows.every((r, i) => r.rank === i + 1), '击杀榜名次连续');
  const ex = KN.explain(st, pair).join(' ');
  assert(ex.includes('田构') && ex.includes('于静香') && ex.includes('真人'), '情侣复盘明确两人都是真人');

  const firstEx = KN.explain(st, first).join(' ');
  assert(firstEx.includes('你开了枪') && firstEx.includes('伪人'), '第一波复盘为伪人');
}

/* ---------- 击杀奖励从第 3 夜起才生效 ---------- */
{
  const st = KN.createRun(20261216);
  KN.startNight(st);
  KN.startNight(st);
  st.gold = 0;
  const kill = KN.decide(st, 'shoot');
  assert(kill.ok && kill.delta.gold === 0 && st.gold === 0, '第 2 夜击杀伪人不发放第 3 夜奖励');
}

console.log(bad === 0 ? '✓ night3 断言全部通过' : `✗ night3 失败断言 ${bad}`);
process.exit(bad === 0 ? 0 : 1);
