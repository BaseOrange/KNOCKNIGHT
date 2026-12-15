/* M3 第一切片：屋内伪人记录、黑/红血反馈、1 伪人夜杀记录、2+ 伪人实体化清查 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function fresh(seed) {
  const st = KN.createRun(seed || 20261215);
  st.phase = 'night';
  st.ammo = 5;
  st.night = 1;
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
function humanVisitor(name) {
  return {
    name, she: false, isImpostor: false, tag: { name: '访客' },
    features: ['teeth_normal'], seen: [], revealed: [], verdict: null
  };
}
function openOne(st, v) {
  st.visitors = [v];
  st.vi = 0;
  return KN.decide(st, 'open');
}

/* ---------- 默认状态与记录 ---------- */
{
  const st = KN.createRun(20261215);
  assert(Array.isArray(st.house.impostorList) && st.house.impostorList.length === 0, '初始伪人名单为空');
  assert(Array.isArray(st.house.incidents), '初始夜半事件记录为空数组');
  assert(KN.D.ENTITY && KN.D.ENTITY.minImpostors === 2, 'ENTITY 数据配置存在');
}

/* ---------- 红/黑血反馈 ---------- */
{
  const st = fresh(11);
  st.visitors = [humanVisitor('红血测试')]; st.vi = 0;
  const r = KN.decide(st, 'shoot');
  assert(r.ok && r.blood === 'red', '射杀真人返回红血反馈');
  const st2 = fresh(12);
  st2.visitors = [impVisitor('黑血测试')]; st2.vi = 0;
  const r2 = KN.decide(st2, 'shoot');
  assert(r2.ok && r2.blood === 'black' && /黑/.test(r2.text), '射杀伪人返回黑血反馈');
}

/* ---------- 放伪人进屋会记录身份与观察线索；放真人不会 ---------- */
{
  const st = fresh(21);
  openOne(st, impVisitor('假苏小雅', ['牙齿：雪白整齐', '瞳孔：针尖状']));
  assert(st.house.impostors === 1 && st.house.impostorList.length === 1, '放进 1 个伪人后屋内伪人计数与名单同步');
  const rec = st.house.impostorList[0];
  assert(rec.name === '假苏小雅' && rec.seen.length === 2 && rec.night === 1, '记录保留名字、观察线索与入屋夜数');
  const st2 = fresh(22);
  openOne(st2, humanVisitor('真住户'));
  assert(st2.house.impostors === 0 && st2.house.impostorList.length === 0, '放真人进屋不会写入伪人名单');
}

/* ---------- 2 个伪人：深夜触发实体化清查 ---------- */
{
  const st = fresh(31);
  openOne(st, impVisitor('伪人甲'));
  openOne(st, impVisitor('伪人乙'));
  assert(st.house.impostors === 2 && st.house.impostorList.length === 2, '放进两个伪人后名单有两条');
  const out = KN.finishNight(st);
  assert(out && out.pending === true, '两个记录在案的伪人会让 finishNight 返回 pending');
  assert(st.phase === 'entity' && st.entity && !st.entity.resolved, '进入 entity 阶段');
  assert(st.entity.suspects.length === st.house.humans.length + 2, '清查名单包含真住户与 2 个伪人');
  assert(st.entity.suspects.filter(s => s.kind === 'impostor').length === 2, '清查名单标出两个伪人目标（供 UI/测试使用）');
  assert(st.settle === null, '未完成清查前不生成天亮结算');
  assert(!st.log.some(x => x.event === 'dawn_settle'), '未完成清查前不记录天亮结算');

  const target = st.entity.suspects.find(s => s.kind === 'impostor');
  const r1 = KN.entityInspect(st, target.id);
  assert(r1.ok && r1.correct && r1.blood === 'black', '清查伪人得到黑血反馈');
  assert(st.house.impostorList.length === 1 && st.house.impostors === 1, '清除一个伪人后名单与计数各减一');
  assert(st.phase === 'entity' && !r1.done, '清除第一个伪人后继续清查');
  const target2 = st.entity.suspects.find(s => s.kind === 'impostor' && !s.resolved);
  const r2 = KN.entityInspect(st, target2.id);
  assert(r2.ok && r2.correct && r2.done === true, '清除最后一个伪人后清查结束');
  assert(st.house.impostors === 0 && st.house.impostorList.length === 0, '全部伪人清除后屋内伪人归零');
  assert(st.phase === 'settle' && !st.over, '清查成功进入天亮结算且未灭灯');
  assert(st.settle && st.settle.entity && st.settle.entity.success === true && st.settle.entity.killed === 2, '天亮结算记录清查成功与清除数');
  assert(!st.settle.events.some(e => e.type === 'night_kill'), '清查成功当夜不触发夜半杀人');
}

/* ---------- 清查误杀真人：红血、扣命、直接失败 ---------- */
{
  const st = fresh(41);
  openOne(st, impVisitor('伪人丙'));
  openOne(st, impVisitor('伪人丁'));
  KN.finishNight(st);
  const human = st.entity.suspects.find(s => s.kind === 'human');
  const beforeHumans = st.house.humans.length;
  const r = KN.entityInspect(st, human.id);
  assert(r.ok && !r.correct && r.blood === 'red', '清查错拽真人得到红血反馈');
  assert(st.house.humans.length === beforeHumans - 1, '误杀后住户减少一人');
  assert(r.done === true && st.over && st.over.type === 'entity', '误杀真人导致清查失败');
  assert(st.phase === 'over', '清查失败进入结局');
  assert(st.settle && st.settle.entity && st.settle.entity.success === false, '结算记录清查失败');
}

/* ---------- 1 个伪人：夜半杀人写入事故记录 ---------- */
{
  let found = null;
  for (let seed = 1; seed < 200 && !found; seed++) {
    const st = fresh(seed);
    st.house.humans.push({ id: 'h2', name: '备用住客', tag: '住户', loyalty: 100, assignment: 'idle', level: 1 });
    st.door = { level: 6, hp: 250, max: 250 };
    openOne(st, impVisitor('独狼伪人'));
    const settle = KN.finishNight(st);
    if (settle && settle.events && settle.events.some(e => e.type === 'night_kill')) found = { st, settle };
  }
  assert(!!found, '1 个伪人存在夜半杀人概率且能复现');
  if (found) {
    const { st, settle } = found;
    assert(st.house.incidents.length >= 1 && st.house.incidents[0].type === 'night_kill', '夜半杀人写入 incidents 记录');
    assert(st.stats.nightLoss >= 1 && settle.nightLoss >= 1, '统计与结算都记录夜半损失');
    assert(st.recap.some(e => e.type === 'night_kill' && /床是空的/.test(e.text)), '夜半事件文本进入 recap');
    assert(st.nightLoss === 1 || st.nightLoss > 0, 'nightLoss 计数递增');
  }
}

/* ---------- 旧数值路径兼容：没有名单时不触发实体化 ---------- */
{
  const st = fresh(51);
  st.house.impostors = 2;
  st.door = { level: 6, hp: 250, max: 250 };
  const settle = KN.finishNight(st);
  assert(settle && !settle.pending && !settle.entity, '仅有数字计数的旧状态不进入实体化清查');
  assert(st.phase === 'settle', '旧数值路径直接进入结算');
  assert(settle.events.some(e => e.type === 'breach'), '旧数值路径仍产生原有双伪人破门事件');
}

if (bad) {
  console.log(`✗ entity: ${bad} 条断言失败`);
  process.exit(1);
}
console.log('✓ entity 断言全部通过');
