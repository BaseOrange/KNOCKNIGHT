/* M4 第二切片：苍白男复访递增测试与第 7 夜 Boss 试炼 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function addHumans(st, n, names) {
  const base = st.house.humans.length;
  for (let i = base; i < n; i++) {
    st.house.humans.push({ name: (names && names[i - base]) || ('住客' + (i + 1)), tag: '测试住客' });
  }
}
function passFirstPale(st) {
  KN.startNight(st); // 1
  KN.startNight(st); // 2
  const r = KN.nextNight(st);
  assert(r && r.paleMan, '第 2 夜后触发首次苍白男');
  KN.paleManOpen(st, 1000);
  KN.paleManAnswer(st, 'yes', 2000);
  assert(st.paleMan.outcome === 'covered', '首次如实回答安全离开');
  return st.paleMan;
}

/* ---------- 首次：两天后复访，第 4 夜要求 2 名住客 ---------- */
{
  const st = KN.createRun(778899);
  const first = passFirstPale(st);
  assert(first.nextVisitNight === 4, '首次事件排定第 4 夜复访');
  assert(first.nextVisitNeed === 2, '首次复访要求 2 名住客');
  assert(first.nextVisitNoImpostors === false, '首次复访不要求无伪人');
  assert(first.nextTestIndex === 0, '下一个测试索引为 0');
  KN.leavePaleMan(st);
  assert(st.night === 3, '首次事件后进入第 3 夜');

  const r = KN.nextNight(st);
  assert(r && r.paleMan === true && st.paleMan.mode === 'revisit', '第 3 夜结算后触发第 4 夜复访');
  assert(st.paleMan.visit === 2, '复访 visit=2');
  assert(st.paleMan.testIndex === 0, '复访使用 schedule[0]');
  assert(st.paleMan.test.need === 2 && st.paleMan.test.noImpostors === false, '复访要求 2 名住客、不查伪人');
  const req = KN.paleRequirement(st, st.paleMan);
  assert(req.need === 2 && req.humans === 1 && req.met === false, '初始 1 名住客未达到复访要求');

  /* 只有 1 名住客却答“做到了” → 未通过测试，游戏结束 */
  KN.paleManOpen(st, 3000);
  KN.paleManAnswer(st, 'yes', 4000);
  assert(st.paleMan.outcome === 'test_failed', '人数不足答“做到了”判失败');
  assert(st.over && st.over.type === 'pale_man', '测试失败触发苍白男结局');
  assert(st.paleMan.truthful === false, '谎报达标标记为不诚实');
}

/* ---------- 复访达标 → 第 9 夜 4 名住客且无伪人 ---------- */
{
  const st = KN.createRun(778899);
  addHumans(st, 2);
  passFirstPale(st);
  KN.leavePaleMan(st);
  const r = KN.nextNight(st);
  assert(r && r.paleMan && st.paleMan.mode === 'revisit', '触发第 4 夜复访');
  const req = KN.paleRequirement(st, st.paleMan);
  assert(req.humans === 2 && req.met === true, '2 名住客达到复访要求');
  KN.paleManOpen(st, 3000);
  KN.paleManAnswer(st, 'yes', 4000);
  const pm = st.paleMan;
  assert(pm.outcome === 'test_passed', '人数达标通过测试');
  assert(pm.nextVisitNight === 9, '通过后安排第 9 夜下次测试');
  assert(pm.nextVisitNeed === 4 && pm.nextVisitNoImpostors === true, '下次要求 4 名住客且无伪人');
  assert(pm.nextTestIndex === 1 && pm.willReturn === true, '下一个测试索引 1、会再访');
  assert(!st.over, '通过测试不结束游戏');
  const lr = KN.leavePaleMan(st);
  assert(lr.ok && st.night === 4, '复访后进入第 4 夜');
}

/* ---------- 答“还没做到”或不回答 → 测试失败 ---------- */
{
  const st = KN.createRun(11);
  addHumans(st, 2);
  passFirstPale(st);
  KN.leavePaleMan(st);
  KN.nextNight(st);
  KN.paleManOpen(st, 10);
  KN.paleManAnswer(st, 'no', 20);
  assert(st.paleMan.outcome === 'test_failed' && st.over, '达标却否认也属于未通过');
  assert(st.paleMan.truthful === false, '否认已达成的条件标记为不诚实');
}
{
  const st = KN.createRun(12);
  addHumans(st, 2);
  passFirstPale(st);
  KN.leavePaleMan(st);
  KN.nextNight(st);
  KN.paleManTick(st, st.paleMan.startedAt + 30010);
  assert(st.paleMan.outcome === 'test_failed', '复访超时判测试失败');
  assert(st.paleMan.consequences.some(t => t.includes('三十秒')), '超时失败写明倒计时原因');
  assert(st.over && st.phase === 'pale_man', '超时失败保留 over 结局');
  const lr = KN.leavePaleMan(st);
  assert(lr.over && st.phase === 'over', 'leavePaleMan 进入 over 阶段');
}

/* ---------- 第 9 夜测试：4 名住客 + 0 伪人；通过后第 14 夜要 10 名 ---------- */
function setupRevisitIndex(st, night, idx) {
  st.night = night;
  st.phase = 'settle';
  st.paleMan = {
    resolved: true, visit: idx + 1, willReturn: true,
    nextVisitNight: night + 1, nextVisitNeed: 4, nextVisitNoImpostors: true,
    nextTestIndex: idx, bossCleared: false
  };
}
{
  const st = KN.createRun(21);
  addHumans(st, 4);
  st.house.impostors = 1;
  setupRevisitIndex(st, 8, 1);
  const r = KN.nextNight(st);
  assert(r && r.paleMan && st.paleMan.mode === 'revisit' && st.paleMan.testIndex === 1, '第 9 夜触发第二轮复访');
  const req = KN.paleRequirement(st, st.paleMan);
  assert(req.need === 4 && req.noImpostors === true && req.humans === 4 && req.impostors === 1 && req.met === false, '有伪人时不满足无伪人条件');
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  assert(st.paleMan.outcome === 'test_failed' && st.over, '4 名住客但有伪人无法通过测试');
  assert(st.paleMan.consequences.some(t => t.includes('伪人 0')), '失败复盘写明无伪人要求');
}
{
  const st = KN.createRun(22);
  addHumans(st, 4);
  st.house.impostors = 0;
  setupRevisitIndex(st, 8, 1);
  KN.nextNight(st);
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  const pm = st.paleMan;
  assert(pm.outcome === 'test_passed', '4 名住客且 0 伪人通过第 9 夜测试');
  assert(pm.nextVisitNight === 14 && pm.nextVisitNeed === 10 && pm.nextVisitNoImpostors === true, '下一次第 14 夜要求 10 名无伪人住客');
  assert(pm.nextTestIndex === 2, '下一个测试索引 2');
}
{
  const st = KN.createRun(23);
  addHumans(st, 10);
  st.house.impostors = 0;
  setupRevisitIndex(st, 13, 2);
  KN.nextNight(st);
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  const pm = st.paleMan;
  assert(pm.outcome === 'test_passed', '第 14 夜 10 名住客测试通过');
  assert(pm.nextVisitNight === 29 && pm.nextVisitNeed === 30 && pm.nextVisitNoImpostors === true, '下一步第 29 夜要求 30 名住客');
}

/* ---------- 第 7 夜 Boss 试炼：不吞掉第 9 夜复访 ---------- */
function setupBoss(st, humans, impostors) {
  st.night = 7;
  st.phase = 'settle';
  st.house.humans = [];
  addHumans(st, humans);
  st.house.impostors = impostors;
  st.paleMan = {
    resolved: true, visit: 2, willReturn: true,
    nextVisitNight: 9, nextVisitNeed: 4, nextVisitNoImpostors: true,
    nextTestIndex: 1, bossCleared: false
  };
}
{
  const st = KN.createRun(31);
  setupBoss(st, 4, 0);
  const r = KN.nextNight(st);
  assert(r && r.paleMan === true, '第 7 夜结算后触发 Boss 苍白男');
  assert(st.paleMan.mode === 'boss' && st.paleMan.visit === 3, '模式为 boss，拜访计数增加');
  assert(st.paleMan.test.need === 4 && st.paleMan.test.noImpostors === true, 'Boss 试炼要求 4 名住客且无伪人');
  assert(st.paleMan.nextVisitNight === 9 && st.paleMan.nextTestIndex === 1, 'Boss 事件继承原定第 9 夜复访安排');
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  const pm = st.paleMan;
  assert(pm.outcome === 'boss_passed', '4 名住客且无伪人通过第 7 夜 Boss 试炼');
  assert(pm.bossCleared === true, 'Boss 标记通过');
  assert(!st.over && pm.willReturn === true && pm.nextVisitNight === 9, 'Boss 通过后保留第 9 夜复访');
  const lr = KN.leavePaleMan(st);
  assert(lr.ok && st.night === 8, 'Boss 试炼后进入第 8 夜');

  /* 第 8 夜结算后仍需触发第 9 夜复访 */
  st.phase = 'settle';
  const r2 = KN.nextNight(st);
  assert(r2 && r2.paleMan && st.paleMan.mode === 'revisit' && st.paleMan.testIndex === 1, 'Boss 后第 9 夜复访仍会触发');
  assert(st.paleMan.test.need === 4 && st.paleMan.test.noImpostors === true, '第 9 夜复访条件保持');
}
{
  const st = KN.createRun(32);
  setupBoss(st, 3, 0);
  KN.nextNight(st);
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  assert(st.paleMan.outcome === 'boss_failed', '人数不足未通过 Boss 试炼');
  assert(st.over && st.over.type === 'pale_man', 'Boss 失败触发结局');
  assert(st.paleMan.truthful === false, 'Boss 虚报达标标记不诚实');
}
{
  const st = KN.createRun(33);
  setupBoss(st, 4, 1);
  KN.nextNight(st);
  KN.paleManTick(st, st.paleMan.startedAt + 30100);
  assert(st.paleMan.outcome === 'boss_failed', 'Boss 超时直接判失败');
  assert(st.paleMan.consequences.some(t => t.includes('伪人 0')), 'Boss 失败复盘写明无伪人要求');
}
{
  const st = KN.createRun(34);
  setupBoss(st, 4, 0);
  KN.nextNight(st);
  KN.paleManOpen(st, 100);
  KN.paleManAnswer(st, 'yes', 200);
  KN.leavePaleMan(st);
  /* 不应因为 st.night 已经变成 8 而重复触发 boss */
  const r = KN.nextNight(st);
  assert(r && r.paleMan && st.paleMan.mode === 'revisit', 'Boss 通过后下一次正常触发第 9 夜复访');
  assert(st.night === 8, '第 9 夜复访在第 8 夜结算后、进入第 9 夜前触发');
}

console.log(bad === 0 ? 'pale-revisit: ALL PASS' : 'pale-revisit: ' + bad + ' FAILED');
process.exit(bad ? 1 : 0);
