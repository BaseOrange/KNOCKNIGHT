/* M3 第三切片：凌晨三点提审——问话、观察、投票处决与清查过程结算 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function fresh(seed) {
  const st = KN.createRun(seed || 20261216);
  st.phase = 'night';
  st.ammo = 5;
  st.night = 10;
  st.visitors = [];
  st.vi = 0;
  return st;
}
function impVisitor(name, seen) {
  return {
    name, she: false, isImpostor: true, tag: { name: '访客' },
    features: ['teeth_perfect'], seen: seen || ['牙齿：雪白整齐'],
    revealed: ['face'], verdict: null
  };
}
function openOne(st, v) {
  st.visitors = [v];
  st.vi = 0;
  return KN.decide(st, 'open');
}
function makeEntity(st) {
  openOne(st, impVisitor('伪人甲', ['牙齿：雪白整齐']));
  openOne(st, impVisitor('伪人乙', ['瞳孔：针尖状']));
  st.door.hp = 999;
  st.door.level = 6;
  const out = KN.finishNight(st);
  return out;
}

/* ---------- 清查初始提审字段 ---------- */
{
  const st = fresh(101);
  const out = makeEntity(st);
  assert(out && out.pending === true && st.phase === 'entity', '两个屋内伪人进入凌晨三点清查');
  const ent = st.entity;
  assert(ent.askedCount === 0 && ent.observedCount === 0 && ent.voteCount === 0, '清查初始计数为 0');
  assert(Array.isArray(ent.transcript) && ent.transcript.length === 0, '初始提审记录为空');
  assert(ent.suspects.every(s => s.asked === 0 && s.observed === false && Array.isArray(s.clues)), '嫌疑人初始具备问话/观察/线索字段');
}

/* ---------- 问话：伪人说谎、真人紧张、每人最多两问 ---------- */
{
  const st = fresh(102);
  makeEntity(st);
  const ent = st.entity;
  const imp = ent.suspects.find(s => s.kind === 'impostor');
  const human = ent.suspects.find(s => s.kind === 'human');
  const a1 = KN.entityAsk(st, imp.id);
  assert(a1.ok && a1.question === 1 && a1.kind === 'impostor' && /睡着/.test(a1.text), '第一次问伪人得到伪装回答');
  assert(/牙齿|瞳孔/.test(a1.text), '伪人回答附带一条观察线索');
  const a2 = KN.entityAsk(st, imp.id);
  assert(a2.ok && a2.question === 2 && /问得太多|把话头引开/.test(a2.text), '第二次问伪人得到回避回答');
  const a3 = KN.entityAsk(st, imp.id);
  assert(!a3.ok && /问过/.test(a3.reason), '同一嫌疑人最多问两次');
  const h1 = KN.entityAsk(st, human.id);
  assert(h1.ok && h1.kind === 'human' && /没睡|走廊/.test(h1.text), '真人回答带着紧张与呼吸感');
  assert(ent.askedCount === 3 && imp.asked === 2 && human.asked === 1, '问话计数累计正确');
  assert(ent.focusId === human.id, '最近问话的嫌疑人成为立绘焦点');
  assert(ent.transcript.length === 3 && ent.transcript.every(t => t.type === 'ask'), '问话写入提审记录');
  assert(!imp.resolved && !human.resolved && st.phase === 'entity', '问话不会直接处决嫌疑人');
}

/* ---------- 观察：一次只看一人，伪人暴露线索，真人显示活人特征 ---------- */
{
  const st = fresh(103);
  makeEntity(st);
  const ent = st.entity;
  const imp = ent.suspects.find(s => s.kind === 'impostor');
  const human = ent.suspects.find(s => s.kind === 'human');
  const o1 = KN.entityObserve(st, imp.id);
  assert(o1.ok && o1.kind === 'impostor' && /手电/.test(o1.text), '观察伪人得到手电下的异常描述');
  assert(/牙齿|瞳孔/.test(o1.text), '伪人观察文本包含已见线索');
  const o2 = KN.entityObserve(st, imp.id);
  assert(!o2.ok && /看过/.test(o2.reason), '同一个嫌疑人只能观察一次');
  const oh = KN.entityObserve(st, human.id);
  assert(oh.ok && oh.kind === 'human' && /胸口|温热|人的节奏/.test(oh.text), '观察真人得到活人特征');
  assert(ent.observedCount === 2 && imp.observed && human.observed, '观察计数与标记正确');
  assert(ent.focusId === human.id, '最近观察的嫌疑人成为立绘焦点');
  assert(ent.transcript.filter(t => t.type === 'observe').length === 2, '观察写入提审记录');
}

/* ---------- 投票处决：黑血、记录投票、全部清除后结算提审统计 ---------- */
{
  const st = fresh(104);
  makeEntity(st);
  const ent = st.entity;
  const imps = ent.suspects.filter(s => s.kind === 'impostor');
  KN.entityAsk(st, imps[0].id);
  KN.entityObserve(st, imps[0].id);
  const v1 = KN.entityInspect(st, imps[0].id);
  assert(v1.ok && v1.correct && v1.blood === 'black' && !v1.done, '投票处决伪人得到黑血反馈并继续清查');
  assert(ent.voteCount === 1 && ent.votes.length === 1 && ent.votes[0].suspectId === imps[0].id, '投票写入 ent.votes');
  const v2 = KN.entityInspect(st, imps[1].id);
  assert(v2.ok && v2.correct && v2.done === true, '清除最后一个伪人结束清查');
  assert(ent.voteCount === 2 && ent.votes.length === 2, '每次处决都计入投票次数');
  const settle = st.settle;
  assert(settle && settle.entity && settle.entity.success === true, '清查成功写入结算');
  assert(settle.entity.asked === 1 && settle.entity.observed === 1 && settle.entity.votes === 2,
    '结算记录问话/观察/投票次数');
  assert(settle.entity.killed === 2 && settle.entity.mistakes === 0, '结算记录清除数与误杀数');
  assert(settle.events.some(e => e.type === 'entity' && /最后一声脆响/.test(e.text)),
    '清查成功事件仍写入天亮结算');
}

/* ---------- 误投真人：红血失败，提审统计仍写入结算 ---------- */
{
  const st = fresh(105);
  makeEntity(st);
  const ent = st.entity;
  const human = ent.suspects.find(s => s.kind === 'human');
  KN.entityAsk(st, human.id);
  const r = KN.entityInspect(st, human.id);
  assert(r.ok && !r.correct && r.blood === 'red' && r.done === true, '投票处决真人得到红血并结束清查');
  assert(st.over && st.over.type === 'entity', '误杀真人进入失败结局');
  const settle = st.settle;
  assert(settle && settle.entity && settle.entity.success === false, '失败也写入结算');
  assert(settle.entity.asked === 1 && settle.entity.votes === 1 && settle.entity.mistakes === 1,
    '失败结算保留问话与投票统计');
}

/* ---------- 已处决嫌疑人不能再问/观察/投票 ---------- */
{
  const st = fresh(106);
  makeEntity(st);
  const ent = st.entity;
  const imp = ent.suspects.find(s => s.kind === 'impostor');
  KN.entityInspect(st, imp.id);
  const a = KN.entityAsk(st, imp.id);
  const o = KN.entityObserve(st, imp.id);
  const v = KN.entityInspect(st, imp.id);
  assert(!a.ok && !o.ok && !v.ok, '已处决嫌疑人无法再互动');
  assert(ent.voteCount === 1, '无效重复投票不增加投票次数');
}

/* ---------- 非清查阶段不可提审 ---------- */
{
  const st = fresh(107);
  const ask = KN.entityAsk(st, 'human:h1');
  const obs = KN.entityObserve(st, 'human:h1');
  assert(!ask.ok && !obs.ok, '非清查阶段无法问话或观察');
}

if (bad) {
  console.log('✗ entity-interrogate: ' + bad + ' 条断言失败');
  process.exit(1);
}
console.log('✓ entity-interrogate 断言全部通过');
