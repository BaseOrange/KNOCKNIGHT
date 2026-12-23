/* M7 第六切片：新人类 / 旧人类（第 20/23 夜事件、合作户供给、第 26 夜清算与存档兼容） */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));
const D = require(path.join(__dirname, '..', 'prototype', 'js', 'data.js'));

let bad = 0, count = 0;
const nativeLog = console.log;
console.log = (...args) => { if (args[0] !== '[track]') nativeLog(...args); };
function assert(cond, msg, extra) {
  count++;
  if (!cond) { bad++; console.log('  ✗ ' + msg + (extra != null ? '  [' + extra + ']' : '')); }
}

function setup(seed, night, opts) {
  const st = KN.createRun(seed || 1);
  st.phase = 'settle';
  st.night = night || 20;
  st.gold = opts && opts.gold != null ? opts.gold : 100;
  st.food = opts && opts.food != null ? opts.food : 20;
  st.reputation = opts && opts.rep != null ? opts.rep : 50;
  st.house.humans = [];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.settle = { humans: 0, imps: 0, killed: 0, killGold: 0, gold: 0, night: st.night, events: [] };
  return st;
}

function reachSecond(seed, first, opts) {
  const st = setup(seed, 20, opts);
  const r = KN.newHumansAct(st, first);
  if (!r.ok) throw new Error('first act failed: ' + first);
  st.night = 23;
  st.phase = 'settle';
  st.over = null;
  return st;
}

function becomeCollaborator(seed, second) {
  const st = reachSecond(seed || 1, 'listen', { gold: 100, food: 20, rep: 60 });
  const r = KN.newHumansAct(st, second || 'collaborate');
  if (!r.ok) throw new Error('second act failed: ' + (second || 'collaborate'));
  st.night = 26;
  return st;
}

/* ---------- 数据配置、核心导出与初始化 ---------- */
{
  const X = D.NEW_HUMANS;
  assert(X && X.name === '新人类 / 旧人类' && X.firstNight === 20 && X.secondNight === 23 && X.reckoningNight === 26, '新人类配置：第 20/23/26 夜');
  assert(X.dailyFood === 1 && X.dailyRep === -1, '合作户每晨食物 +1、声望 -1');
  assert(X.contactActions.reject.rep === 3 && X.contactActions.reject.stance === 'old', '首次拒绝：声望 +3，旧人类立场');
  assert(X.contactActions.listen.rep == null && X.contactActions.listen.stance === 'curious', '收下传单：观望，不立即加减资源');
  assert(X.contactActions.report.rep === 2 && X.contactActions.report.stance === 'whistleblower', '揭发：声望 +2，揭发立场');
  assert(X.secondActions.collaborate.gold === 18 && X.secondActions.collaborate.food === 3 && X.secondActions.collaborate.rep === -5 && X.secondActions.collaborate.collaborator === true, '挂牌：金币 +18 / 食物 +3 / 声望 -5，成为合作户');
  assert(X.secondActions.trade.gold === 6 && X.secondActions.trade.food === 1 && X.secondActions.trade.stance === 'hedger' && !X.secondActions.trade.collaborator, '只换物资：金币 +6 / 食物 +1，不成为合作户');
  assert(X.secondActions.defy.rep === 4 && X.secondActions.defy.bonusRepFirm === 2 && X.secondActions.defy.stance === 'defiant', '拒绝：声望 +4，先前坚定立场额外 +2');
  assert(X.reckoningActions.break.costGold === 10 && X.reckoningActions.break.rep === 3 && X.reckoningActions.break.endCollaboration === true, '清算公开退牌：金币 -10 / 声望 +3 / 终止合作');
  assert(X.reckoningActions.hide.rep === -1 && X.reckoningActions.hide.collaborator === true, '清算关门躲避：声望 -1 / 保持合作');
  assert(X.reckoningActions.doubleDown.gold === 12 && X.reckoningActions.doubleDown.rep === -4 && X.reckoningActions.doubleDown.collaborator === true, '清算继续合作：金币 +12 / 声望 -4 / 保持合作');
  assert(X.contact.note.includes('第 343–345') && X.second.note.includes('第 344–345') && X.note.includes('平衡改编'), '面板注明原著章节与平衡改编');
  assert(X.firstNight < X.secondNight && X.secondNight < X.reckoningNight, '三次事件顺序正确');
  assert(typeof KN.ensureNewHumans === 'function' && typeof KN.newHumansInfo === 'function' && typeof KN.newHumansAct === 'function' && typeof KN.newHumanDawnEffect === 'function', '核心导出新人类接口');
  const st = KN.createRun(1);
  assert(st.newHumans && st.newHumans.stage === 0 && st.newHumans.stance === '' && st.newHumans.first === null && st.newHumans.second === null && st.newHumans.reckoning === null && st.newHumans.collaborator === false && Array.isArray(st.newHumans.log), '新存档初始化新人类状态');
}

/* ---------- 时机、旧存档补全、无效操作 ---------- */
{
  const st = setup(2, 19);
  assert(KN.newHumansInfo(st) === null, '第 19 夜不提前出现新人类事件');
  st.night = 20; st.phase = 'night';
  assert(KN.newHumansInfo(st) === null, '夜间不显示新人类面板');
  st.phase = 'settle'; st.over = { type: 'dead', cleared: false };
  assert(KN.newHumansInfo(st) === null, '本局结束后不显示新人类面板');
  st.over = null;

  const old = setup(3, 20);
  delete old.newHumans;
  const info = KN.newHumansInfo(old);
  assert(info && info.mode === 'contact' && info.active === true && info.statusText === '待回应', '旧存档自动补全并在第 20 夜出现宣言');
  assert(info.title.includes('旧人类宣言') && info.speaker.includes('新人类') && info.options.length === 3, '首次事件标题/人物/选项数');
  assert(info.options.map(o => o.id).join(',') === 'reject,listen,report', '首次事件选项排序');
  assert(info.options[1].hint.includes('进入第二次会面') && info.options[2].hint.includes('声望 +2'), '首次事件资源与后果提示');
  assert(info.note.includes('平衡改编'), '首次事件保留注记');
  KN.ensureNewHumans(old);
  assert(old.newHumans.stage === 0 && old.newHumans.stance === '' && old.newHumans.log.length === 0 && old.newHumans.collaborator === false, '旧存档补全字段且不误推进');

  const badAct = KN.newHumansAct(old, 'nope');
  assert(!badAct.ok && badAct.reason === '没有这个选择', '无效选项返回原因');
  old.phase = 'night';
  const nightAct = KN.newHumansAct(old, 'reject');
  assert(!nightAct.ok && nightAct.reason.includes('晨间'), '夜间不能处理新人类事务');
  old.phase = 'settle';
  const repAct = KN.newHumansAct(old, 'reject');
  assert(repAct.ok, '第一次宣言可以处理');
  const rep2 = KN.newHumansAct(old, 'reject');
  assert(!rep2.ok && rep2.reason.includes('处理过'), '同一轮宣言不能重复处理');
  assert(old.newHumans.log.length === 1 && old.newHumans.first.resolved === true, '重复处理不入日志');
}

/* ---------- 第一次宣言三分支与第二次前等待状态 ---------- */
{
  for (const [act, stance, repDelta, textKey] of [
    ['reject', 'old', 3, '旧人类'],
    ['listen', 'curious', 0, '观望'],
    ['report', 'whistleblower', 2, '揭发']
  ]) {
    const st = setup(10 + repDelta, 20, { gold: 100, food: 20, rep: 50 });
    const r = KN.newHumansAct(st, act);
    assert(r.ok && r.text.length > 10 && r.stance === stance, `${act}：返回结果与立场 ${stance}`);
    assert(st.newHumans.stance === stance && st.newHumans.stage === 1 && st.newHumans.first.resolved === true && st.newHumans.first.action === act, `${act}：写入首次事件状态`);
    assert(st.reputation === 50 + repDelta && st.gold === 100 && st.food === 20, `${act}：声望 +${repDelta}，金币食物不变`, `rep=${st.reputation}`);
    const status = KN.newHumansInfo(st);
    assert(status && status.mode === 'status' && status.active === false && status.statusText === '已表态', `${act}：处理后进入等待第二次招揽状态`);
    assert(status.detail.includes('第 23 夜') && status.options.length === 0, `${act}：等待状态提示下一次招揽`);
    if (stance === 'curious') {
      assert(st.newHumans.log.length === 1 && st.log.some(e => e.event === 'new_humans_contact' && e.stance === 'curious'), `${act}：写入历史日志与 track`);
    }
  }
  const st = setup(11, 22);
  KN.newHumansAct(st, 'listen');
  st.night = 22;
  assert(KN.newHumansInfo(st).mode === 'status', '第 22 夜仍不进入第二次招揽');
  st.night = 23;
  const info = KN.newHumansInfo(st);
  assert(info.mode === 'second' && info.options.map(o => o.id).join(',') === 'collaborate,trade,defy', '第 23 夜进入挂牌环节并给出三个选项');
  assert(info.options[0].danger === true && info.options[0].hint.includes('每晨食物 +1'), '挂牌危险标记与长期供给提示');
  assert(info.options[2].hint.includes('先前立场坚定再 +2'), '拒绝选项提示额外声望');
}

/* ---------- 第二次挂牌三分支 ---------- */
{
  for (const [first, second, stance, collaborator, goldDelta, foodDelta, repDelta, bonus] of [
    ['reject', 'collaborate', 'collaborator', true, 18, 3, -5, 0],
    ['listen', 'trade', 'hedger', false, 6, 1, 0, 0],
    ['reject', 'defy', 'defiant', false, 0, 0, 6, 2],
    ['report', 'defy', 'defiant', false, 0, 0, 6, 2],
    ['listen', 'defy', 'defiant', false, 0, 0, 4, 0]
  ]) {
    const st = reachSecond(20 + goldDelta + repDelta, first, { gold: 100, food: 20, rep: 50 });
    const repBefore = st.reputation;
    const r = KN.newHumansAct(st, second);
    assert(r.ok && r.stance === stance && r.collaborator === collaborator, `${first}/${second}：返回立场 ${stance}、合作户 ${collaborator}`);
    assert(st.gold === 100 + goldDelta && st.food === 20 + foodDelta && st.reputation === repBefore + repDelta, `${first}/${second}：金币 ${goldDelta} / 食物 ${foodDelta} / 声望 ${repDelta}`, JSON.stringify({ g: st.gold, f: st.food, r: st.reputation }));
    assert(st.newHumans.collaborator === collaborator && st.newHumans.stance === stance && st.newHumans.stage === 2 && st.newHumans.second.resolved === true && st.newHumans.second.bonusRep === bonus, `${first}/${second}：写入挂牌与立场状态`);
    const status = KN.newHumansInfo(st);
    assert(status && status.mode === 'status' && status.options.length === 0, `${first}/${second}：处理完成后不再显示选项`);
    assert(status.firstSummary && status.secondSummary && status.stanceSummary, `${first}/${second}：返回首次/挂牌/立场摘要`);
    if (collaborator) {
      assert(status.collaborator === true && status.nextReckoningNight === 26 && status.dailyFood === 1 && status.dailyRep === -1, `${first}/${second}：显示第 26 夜清算与每晨供给`);
    } else {
      assert(status.collaborator === false && status.nextReckoningNight === null, `${first}/${second}：非合作户不触发清算`);
    }
  }
  const st = reachSecond(31, 'reject');
  KN.newHumansAct(st, 'trade');
  const repeat = KN.newHumansAct(st, 'collaborate');
  assert(!repeat.ok && repeat.reason.includes('处理过'), '挂牌后不能重复选择');
}

/* ---------- 每晨供给、重复保护与清零边界 ---------- */
{
  const st = becomeCollaborator(40);
  assert(KN.newHumansInfo(st).mode === 'reckoning', '第 26 夜合作户触发名单清算');
  const before = { food: st.food, rep: st.reputation };
  const eff = KN.newHumanDawnEffect(st);
  assert(eff && eff.delta.food === 1 && eff.delta.reputation === -1 && st.food === before.food + 1 && st.reputation === before.rep - 1, '合作户每晨食物 +1、声望 -1');
  assert(eff.deltaText.includes('食物 +1') && eff.deltaText.includes('声望 -1'), '供给返回可读属性变化');
  assert(KN.newHumanDawnEffect(st) === null && st.food === before.food + 1, '同一夜供给不会重复生效');
  st.night += 1;
  const eff2 = KN.newHumanDawnEffect(st);
  assert(eff2 && eff2.delta.food === 1 && st.food === before.food + 2, '下一夜可再次获得供给');
  st.reputation = 0;
  st.night += 1;
  const eff3 = KN.newHumanDawnEffect(st);
  assert(eff3 && eff3.delta.reputation === 0 && st.reputation === 0 && !eff3.deltaText.includes('声望'), '声望为 0 时不显示虚假的负向变化');

  const notCollaborator = reachSecond(41, 'listen');
  KN.newHumansAct(notCollaborator, 'trade');
  notCollaborator.night = 24;
  const f0 = notCollaborator.food;
  assert(KN.newHumanDawnEffect(notCollaborator) === null && notCollaborator.food === f0, '非合作户不获得每日供给');
}

/* ---------- 第 26 夜清算三分支、金币不足与一次性 ---------- */
{
  const st = becomeCollaborator(50);
  st.gold = 9;
  const info9 = KN.newHumansInfo(st);
  const breakOpt = info9.options.find(o => o.id === 'break');
  assert(info9.mode === 'reckoning' && info9.options.map(o => o.id).join(',') === 'break,hide,doubleDown', '清算三选项排序');
  assert(info9.options[2].danger === true, '继续替新人类办事标记危险');
  assert(breakOpt.disabled === true && breakOpt.reason.includes('需 10'), '金币不足时退牌选项禁用并说明金额');
  const fail = KN.newHumansAct(st, 'break');
  assert(!fail.ok && fail.reason.includes('金币不够') && st.gold === 9 && st.newHumans.collaborator === true, '金币不足时不能退牌，状态不变');

  const st2 = becomeCollaborator(51);
  const g0 = st2.gold, f0 = st2.food, r0 = st2.reputation;
  const rb = KN.newHumansAct(st2, 'break');
  assert(rb.ok && st2.gold === g0 - 10 && st2.food === f0 && st2.reputation === r0 + 3, '退牌清算：金币 -10、声望 +3');
  assert(st2.newHumans.collaborator === false && st2.newHumans.stance === 'penitent' && st2.newHumans.reckoning.resolved === true, '退牌后终止合作并记录清算');
  const s2 = KN.newHumansInfo(st2);
  assert(s2.mode === 'status' && s2.collaborator === false && s2.nextReckoningNight === null && s2.reckoningSummary, '退牌后显示最终状态与清算摘要');
  assert(KN.newHumanDawnEffect(st2) === null, '退牌后不再获得新人类供给');
  assert(!KN.newHumansAct(st2, 'hide').ok, '清算处理后不能再次选择');

  const st3 = becomeCollaborator(52);
  const g3 = st3.gold, r3 = st3.reputation;
  const rh = KN.newHumansAct(st3, 'hide');
  assert(rh.ok && st3.gold === g3 && st3.reputation === r3 - 1 && st3.newHumans.collaborator === true && st3.newHumans.stance === 'collaborator', '关门躲避：声望 -1，保持合作');
  assert(KN.newHumansInfo(st3).collaborator === true && KN.newHumansInfo(st3).nextReckoningNight === null, '躲避后不重复清算，但仍保持合作状态');
  const f3 = st3.food;
  assert(KN.newHumanDawnEffect(st3) && st3.food === f3 + 1, '躲避后供给继续生效');

  const st4 = becomeCollaborator(53);
  const g4 = st4.gold, r4 = st4.reputation;
  const rd = KN.newHumansAct(st4, 'doubleDown');
  assert(rd.ok && rd.stance === 'zealot' && rd.collaborator === true, '继续合作返回新人类立场');
  assert(st4.gold === g4 + 12 && st4.reputation === r4 - 4 && st4.food === 20 + 3 + 0, '继续合作：金币 +12、声望 -4，食物不变', JSON.stringify({ g: st4.gold, r: st4.reputation, f: st4.food }));
  assert(st4.newHumans.collaborator === true && st4.newHumans.stance === 'zealot' && st4.newHumans.reckoning.delta.gold === 12, '继续合作写入清算状态与日志');
  const f4 = st4.food;
  assert(KN.newHumanDawnEffect(st4) && st4.food === f4 + 1, '继续合作后供给仍生效');
}

/* ---------- startNight / completeNight 接线 ---------- */
{
  const st = setup(60, 19);
  delete st.newHumans;
  KN.startNight(st);
  assert(st.night === 20 && st.newHumans && st.newHumans.stage === 0 && Array.isArray(st.newHumans.log), 'startNight 为旧存档补全新人类状态');

  const d = setup(61, 24, { gold: 100, food: 10, rep: 50 });
  d.phase = 'night';
  d.night = 24;
  d.house.humans = [];
  d.newHumans = {
    stage: 2, stance: 'collaborator', collaborator: true,
    lastSupplyNight: 23,
    first: { resolved: true, night: 20, action: 'listen', stance: 'curious', label: '收下', text: '收下传单', deltaText: '无属性变化' },
    second: { resolved: true, night: 23, action: 'collaborate', stance: 'collaborator', collaborator: true, label: '挂牌', text: '挂上木牌', deltaText: '金币 +18、食物 +3、声望 -5' },
    reckoning: null, log: []
  };
  const settle = KN.completeNight(d, []);
  assert(settle && settle.newHumans && settle.newHumans.delta.food === 1 && settle.newHumans.delta.reputation === -1, 'completeNight 写入新人类供给结算');
  assert(settle.foodLeft === 11 && d.food === 11 && d.reputation === 49, 'completeNight 实际结转食物与声望', `foodLeft=${settle.foodLeft},food=${d.food},rep=${d.reputation}`);
  assert(settle.events.some(e => e.id === 'new_humans_supply') && settle.newHumans.label === '新人类合作户', 'completeNight 追加新人类供给事件');
  assert(settle.starving === false, '供给结算在饥饿判定前生效');
  const beforeFood = d.food;
  assert(KN.newHumanDawnEffect(d) === null && d.food === beforeFood, 'completeNight 后同夜供给不重复');

  const over = setup(62, 24, { gold: 100, food: 10, rep: 50 });
  over.phase = 'night'; over.over = { type: 'dead', cleared: false };
  over.newHumans = { stage: 2, stance: 'collaborator', collaborator: true, lastSupplyNight: 0, first: { resolved: true }, second: { resolved: true, action: 'collaborate' }, reckoning: null, log: [] };
  const settleOver = KN.completeNight(over, []);
  assert(!settleOver.newHumans && over.food === 10 && over.reputation === 50, '本局结束后不发放新人类供给');
}

/* ---------- 旧存档摘要补全 ---------- */
{
  const done = setup(70, 27, { gold: 100, food: 20, rep: 50 });
  done.newHumans = {
    stage: 2, stance: 'hedger', collaborator: false, lastSupplyNight: 0, log: [],
    first: null,
    second: { resolved: true, night: 23, action: 'trade', label: '只换物资，不交名单', stance: 'hedger', deltaText: '金币 +6、食物 +1' },
    reckoning: null
  };
  const info = KN.newHumansInfo(done);
  assert(info && info.mode === 'status' && info.statusText === '周旋' && info.options.length === 0, '仅有摘要的旧存档推断为已完成状态');
  const fixed = KN.ensureNewHumans(done);
  assert(fixed.stage === 2 && fixed.stance === 'hedger' && fixed.collaborator === false && Array.isArray(fixed.log), 'ensureNewHumans 保留并修正旧存档字段');
}

/* ---------- 120 种子完整链扫掠 ---------- */
{
  const firsts = ['reject', 'listen', 'report'];
  const seconds = ['collaborate', 'trade', 'defy'];
  const reckons = ['break', 'hide', 'doubleDown'];
  let badSeeds = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const st = setup(seed, 20, { gold: 100, food: 20, rep: 50 });
    const info = KN.newHumansInfo(st);
    if (!info || info.mode !== 'contact' || info.options.length !== 3) { badSeeds++; continue; }
    const first = firsts[seed % 3];
    const r1 = KN.newHumansAct(st, first);
    if (!r1.ok) { badSeeds++; continue; }
    st.night = 23;
    const info2 = KN.newHumansInfo(st);
    if (!info2 || info2.mode !== 'second' || info2.options.length !== 3) { badSeeds++; continue; }
    const second = seconds[seed % 3];
    const r2 = KN.newHumansAct(st, second);
    if (!r2.ok) { badSeeds++; continue; }
    const expected = st.newHumans.log.length === 2
      && st.log.some(e => e.event === 'new_humans_contact')
      && st.log.some(e => e.event === 'new_humans_second');
    if (!expected) { badSeeds++; continue; }
    let ok = true;
    if (second === 'collaborate') {
      st.night = 26;
      const info3 = KN.newHumansInfo(st);
      if (!info3 || info3.mode !== 'reckoning' || info3.options.length !== 3) { badSeeds++; continue; }
      const reco = reckons[seed % 3];
      const r3 = KN.newHumansAct(st, reco);
      ok = r3.ok && st.newHumans.reckoning && st.newHumans.reckoning.action === reco
        && (reco === 'break' ? !st.newHumans.collaborator : st.newHumans.collaborator);
      if (ok) {
        const f0 = st.food, r0 = st.reputation;
        const e = KN.newHumanDawnEffect(st);
        if (reco === 'break') ok = e === null && st.food === f0 && st.reputation === r0;
        else ok = !!e && st.food === f0 + 1 && st.reputation === r0 - 1;
      }
    } else {
      st.night = 26;
      ok = KN.newHumansInfo(st).mode === 'status' && !st.newHumans.collaborator && KN.newHumanDawnEffect(st) === null;
    }
    if (!ok) badSeeds++;
  }
  assert(!badSeeds, '120 个种子：宣言→挂牌→清算/供给完整链无异常', 'bad=' + badSeeds);
}

console.log = nativeLog;
console.log(bad ? `\n${bad} FAIL` : `\nALL NEW HUMANS TESTS PASS (${count} assertions)`);
if (bad) process.exit(1);
