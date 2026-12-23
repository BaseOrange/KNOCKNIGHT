/* M7 第五切片：房主统一阵线（第 15 夜首次来访、第 18 夜第二次会面、关系与下夜观察加成） */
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
  st.night = night || 15;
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
  const st = setup(seed, 15, opts);
  const r = KN.unitedFrontAct(st, first);
  if (!r.ok) throw new Error('first act failed: ' + first);
  st.night = 18;
  st.phase = 'settle';
  st.over = null;
  return st;
}

/* ---------- 数据配置、核心导出与初始化 ---------- */
{
  const F = D.UNITED_FRONT;
  assert(F && F.name === '房主统一阵线' && F.firstNight === 15 && F.secondNight === 18 && F.pactAlertBonus === 1, '统一阵线配置：第 15/18 夜与下夜观察 +1');
  assert(F.contactActions.receive.rep === 2 && F.contactActions.probe.rep === 1 && F.contactActions.refuse.rep === 1 && F.contactActions.refuse.relation === 'wary', '首次来访三选项数值与立场');
  assert(F.secondActions.join.gold === 14 && F.secondActions.join.food === 2 && F.secondActions.join.rep === 3, '加入阵线：金币 +14 / 食物 +2 / 声望 +3');
  assert(F.secondActions.pact.gold === 5 && F.secondActions.pact.rep === 2 && F.secondActions.pact.relation === 'pact', '平等互助：金币 +5 / 声望 +2');
  assert(F.secondActions.expose.rep === 4 && F.secondActions.expose.bonusRepWary === 1 && F.secondActions.expose.relation === 'refuse', '回绝并提醒：声望 +4，先前拒绝额外 +1');
  assert(F.contact.note.includes('第 431') && F.second.note.includes('第 479') && F.note.includes('平衡改编'), '面板注明原著章节与平衡改编');
  assert(F.firstNight === 15 && F.secondNight === 18 && F.secondNight > F.firstNight, '两次会面顺序正确');
  assert(typeof KN.ensureUnitedFront === 'function' && typeof KN.unitedFrontInfo === 'function' && typeof KN.unitedFrontAct === 'function', '核心导出统一阵线接口');
  const st = KN.createRun(1);
  assert(st.unitedFront && st.unitedFront.stage === 0 && st.unitedFront.relation === '' && st.unitedFront.first === null && st.unitedFront.second === null && st.unitedFront.buff === false && Array.isArray(st.unitedFront.log), '新存档初始化统一阵线状态');
}

/* ---------- 时机、旧存档补全、无效操作 ---------- */
{
  const st = setup(2, 14);
  assert(KN.unitedFrontInfo(st) === null, '第 14 夜不提前出现统一阵线');
  st.night = 15; st.phase = 'night';
  assert(KN.unitedFrontInfo(st) === null, '夜间不显示统一阵线面板');
  st.phase = 'settle'; st.over = { type: 'dead', cleared: false };
  assert(KN.unitedFrontInfo(st) === null, '本局结束后不显示统一阵线面板');
  st.over = null;

  const old = setup(3, 15);
  delete old.unitedFront;
  const info = KN.unitedFrontInfo(old);
  assert(info && info.mode === 'contact' && info.active === true && info.statusText === '待回应', '旧存档自动补全并在第 15 夜出现首次来访');
  assert(info.title.includes('使者来访') && info.speaker.includes('刘畅') && info.options.length === 3, '首次来访标题/人物/选项数');
  assert(info.options.map(o => o.id).join(',') === 'receive,probe,refuse', '首次来访选项排序');
  assert(info.options[2].danger === true && info.options[0].hint.includes('声望 +2') && info.options[1].hint.includes('声望 +1'), '首次来访危险标记与提示');
  assert(info.note.includes('平衡改编'), '首次来访保留注记');
  KN.ensureUnitedFront(old);
  assert(old.unitedFront.stage === 0 && old.unitedFront.relation === '' && old.unitedFront.log.length === 0 && old.unitedFront.buff === false, '旧存档补全字段且不误推进');

  const badAct = KN.unitedFrontAct(old, 'nope');
  assert(!badAct.ok && badAct.reason === '没有这个选择', '无效选项返回原因');
  old.phase = 'night';
  const nightAct = KN.unitedFrontAct(old, 'receive');
  assert(!nightAct.ok && nightAct.reason.includes('晨间'), '夜间不能处理统一阵线事务');
  old.phase = 'settle';
  const repAct = KN.unitedFrontAct(old, 'receive');
  assert(repAct.ok, '第一次会面可以处理');
  const rep2 = KN.unitedFrontAct(old, 'receive');
  assert(!rep2.ok && rep2.reason.includes('处理过'), '同一轮会面不能重复处理');
  assert(old.unitedFront.log.length === 1 && old.unitedFront.first.resolved === true, '重复处理不入日志');
}

/* ---------- 第 15 夜首次来访三态 ---------- */
{
  const st = setup(10, 15, { gold: 10, food: 5, rep: 50 });
  const r = KN.unitedFrontAct(st, 'receive');
  assert(r.ok && r.mode === 'contact' && r.action === 'receive' && r.relation === 'contact', 'receive 成功返回');
  assert(st.reputation === 52 && r.delta.reputation === 2 && r.deltaText === '声望 +2', 'receive 声望 +2 与增量文案');
  assert(st.unitedFront.relation === 'contact' && st.unitedFront.stage === 1 && st.unitedFront.first.resolved === true, 'receive 记录关系与阶段');
  const after = KN.unitedFrontInfo(st);
  assert(after && after.mode === 'status' && after.active === false && after.statusText === '已接触' && after.relation === 'contact', '来访后进入已接触状态');
  assert(after.title.includes('等待会面') && after.detail.includes('第 18 夜') && after.firstSummary && after.firstSummary.label.includes('接待'), '等待第二次会面并保留首次摘要');
  assert(after.options.length === 0 && !KN.unitedFrontAct(st, 'receive').ok, '首次处理后不再提供按钮');
  assert(st.unitedFront.log.length === 1 && st.unitedFront.log[0].mode === 'contact' && st.log.some(e => e.event === 'united_front_contact'), '首次来访写入势力日志与事件日志');
}
{
  const st = setup(11, 15, { rep: 50 });
  const r = KN.unitedFrontAct(st, 'probe');
  assert(r.ok && r.relation === 'probe' && st.reputation === 51 && r.deltaText === '声望 +1', 'probe 声望 +1 并保持距离');
  assert(st.unitedFront.relation === 'probe' && st.unitedFront.first.relation === 'probe', 'probe 记录关系');
  const info = KN.unitedFrontInfo(st);
  assert(info.mode === 'status' && info.statusText === '已接触' && info.relation === 'probe', 'probe 后面板状态');
}
{
  const st = setup(12, 15, { rep: 50 });
  const r = KN.unitedFrontAct(st, 'refuse');
  assert(r.ok && r.relation === 'wary' && st.reputation === 51 && r.deltaText === '声望 +1', 'refuse 声望 +1 并记录警惕立场');
  assert(st.unitedFront.relation === 'wary' && st.unitedFront.first.relation === 'wary', 'refuse 记录 wary 关系');
}
{
  const st = setup(13, 15, { rep: 99 });
  const r = KN.unitedFrontAct(st, 'receive');
  assert(r.ok && st.reputation === 100 && r.delta.reputation === 1 && r.deltaText === '声望 +1', '声望上限 100 时增量按实际变化计算');
}
{
  const st = setup(14, 15);
  st.night = 17;
  assert(KN.unitedFrontInfo(st).mode === 'contact', '第 17 夜仍显示首次来访');
  st.night = 18;
  const info = KN.unitedFrontInfo(st);
  assert(info.mode === 'contact', '第 18 夜若首次未处理，仍先显示首次来访');
  KN.unitedFrontAct(st, 'receive');
  const info2 = KN.unitedFrontInfo(st);
  assert(info2.mode === 'second' && info2.active === true && info2.statusText === '待会面', '首次处理后立即进入第二次会面');
}

/* ---------- 第 18 夜第二次会面三态及立场加成 ---------- */
{
  const st = reachSecond(20, 'receive', { gold: 10, food: 5, rep: 50 });
  const info = KN.unitedFrontInfo(st);
  assert(info && info.mode === 'second' && info.active === true && info.statusText === '待会面', '第 18 夜出现第二次会面');
  assert(info.title.includes('第二次会面') && info.speaker.includes('董昌平'), '第二次会面标题与说话人');
  assert(info.options.map(o => o.id).join(',') === 'join,pact,expose', '第二次会面选项排序');
  assert(info.options[2].danger === true && info.options[1].hint.includes('初始观察 +1'), '第二次会面选项提示与危险标记');
  assert(info.note.includes('第 479 章') && info.note.includes('平衡改编'), '第二次会面注记');

  const r = KN.unitedFrontAct(st, 'join');
  assert(r.ok && r.mode === 'second' && r.action === 'join' && r.relation === 'member', 'join 成功返回');
  assert(st.gold === 24 && st.food === 7 && st.reputation === 55, 'join 金币 +14、食物 +2、声望 +3');
  assert(r.delta.gold === 14 && r.delta.food === 2 && r.delta.reputation === 3 && r.deltaText === '金币 +14 · 食物 +2 · 声望 +3', 'join 增量与文案');
  assert(st.unitedFront.relation === 'member' && st.unitedFront.stage === 2 && st.unitedFront.second.resolved === true, 'join 记录成员关系与阶段');
  assert(st.unitedFront.log.length === 2 && st.log.some(e => e.event === 'united_front_second'), 'join 写入事件日志');
  const after = KN.unitedFrontInfo(st);
  assert(after && after.mode === 'status' && after.statusText === '阵线成员' && after.relation === 'member', 'join 后面板显示阵线成员');
  assert(after.relationSummary && after.relationSummary.label === '阵线成员' && after.firstSummary && after.secondSummary, '成员状态保留关系与两次会面摘要');
  assert(after.buff === false && !KN.unitedFrontAct(st, 'pact').ok, 'join 不提供观察 buff 且不能重复选择');
}
{
  const st = reachSecond(21, 'probe', { gold: 10, food: 5, rep: 50 });
  const r = KN.unitedFrontAct(st, 'pact');
  assert(r.ok && r.relation === 'pact', 'pact 成功返回');
  assert(st.gold === 15 && st.food === 5 && st.reputation === 53 && r.deltaText === '金币 +5 · 声望 +2', 'pact 金币 +5、声望 +2');
  assert(st.unitedFront.relation === 'pact' && st.unitedFront.buff === true, 'pact 记录关系并准备观察 buff');
  const after = KN.unitedFrontInfo(st);
  assert(after && after.mode === 'status' && after.statusText === '平等互助' && after.buff === true && after.alertBonus === 1, 'pact 后面板显示平等互助与观察 +1');
  assert(after.relationSummary && after.relationSummary.text.includes('一纸互不吞并的协定') && after.secondSummary.label.includes('平等互助'), 'pact 关系摘要与第二次摘要');
  assert(!KN.unitedFrontAct(st, 'pact').ok && st.unitedFront.buff === true, 'pact 不能重复领取');
}
{
  const st = reachSecond(22, 'refuse', { gold: 10, food: 5, rep: 50 });
  const before = st.reputation;
  const r = KN.unitedFrontAct(st, 'expose');
  assert(r.ok && r.relation === 'refuse' && r.bonusRep === 1, '先前拒绝后 expose 获得额外声望');
  assert(before === 51 && st.reputation === 56 && r.delta.reputation === 5 && r.deltaText === '声望 +5', '此前拒绝时 expose 合计声望 +5');
  assert(st.unitedFront.relation === 'refuse' && st.unitedFront.second.bonusRep === 1, 'expose 记录额外声望与拒绝关系');
  const after = KN.unitedFrontInfo(st);
  assert(after && after.statusText === '保持警惕' && after.relationSummary && after.secondSummary && after.secondSummary.bonusRep === 1, '拒绝后面板显示保持警惕与摘要');
}
{
  const st = reachSecond(23, 'receive', { rep: 50 });
  const r = KN.unitedFrontAct(st, 'expose');
  assert(r.ok && r.bonusRep === 0 && st.reputation === 56 && r.deltaText === '声望 +4', '此前未拒绝时 expose 只加声望 +4');
}
{
  const st = reachSecond(24, 'refuse', { rep: 99 });
  const r = KN.unitedFrontAct(st, 'expose');
  assert(r.ok && st.reputation === 100 && r.delta.reputation === 0 && r.bonusRep === 1, 'expose 在声望上限时按实际变化并保留 bonusRep 记录');
}

/* ---------- 下夜观察加成：单次消耗、叠加、幂等 ---------- */
{
  const st = reachSecond(30, 'receive', { gold: 10, food: 5, rep: 50 });
  assert(KN.unitedFrontAct(st, 'pact').ok, 'pact 准备观察 buff');
  assert(st.unitedFront.buff === true, '入夜前 buff 已就绪');
  assert((st.alertBonus || 0) === 0 && st.unitedFrontAlertBonus == null, '默认没有其他观察加成');
  KN.startNight(st);
  assert(st.alert === 4 && st.unitedFrontAlertBonus === 1, '入夜后初始观察 3 + 统一阵线 1');
  assert(st.unitedFront.buff === false, '入夜消耗统一阵线观察 buff');
  assert(KN.unitedFrontInfo(st) === null, '入夜后统一阵线面板关闭');
  st.phase = 'settle'; st.night = 19; st.over = null;
  assert(KN.unitedFrontInfo(st).buff === false, '下一夜晨间不再显示已就绪 buff');
  KN.startNight(st);
  assert(st.alert === 3 && st.unitedFrontAlertBonus === 0, '没有新 buff 入夜回到基础观察 3');
}
{
  const st = reachSecond(31, 'probe', { rep: 50 });
  KN.unitedFrontAct(st, 'pact');
  st.resistance.buff = true;
  KN.startNight(st);
  assert(st.alert === 5 && st.unitedFrontAlertBonus === 1 && st.resistanceAlertBonus === 1, '统一阵线与反抗军观察加成叠加');
  assert(st.unitedFront.buff === false && st.resistance.buff === false, '入夜同时消耗两种观察 buff');
}
{
  const st = reachSecond(32, 'probe', { rep: 50 });
  KN.unitedFrontAct(st, 'pact');
  const json = JSON.parse(JSON.stringify(st));
  assert(json.unitedFront.relation === 'pact' && json.unitedFront.buff === true && json.unitedFront.log.length === 2, '存档 JSON 往返保留统一阵线状态');
  KN.startNight(st);
  KN.startNight(st);
  assert(st.alert === 3 && st.unitedFrontAlertBonus === 0, '观察 buff 只消费一次');
}

/* ---------- 半旧状态与旧存档推断 ---------- */
{
  const legacy = setup(40, 18);
  legacy.unitedFront = {
    stage: 1, relation: 'wary',
    first: { resolved: true, night: 15, action: 'refuse', label: '闭门拒绝', relation: 'wary', deltaText: '声望 +1' }
  };
  const info = KN.unitedFrontInfo(legacy);
  assert(info && info.mode === 'second' && info.relation === 'wary' && info.options.length === 3, '半旧存档保留首次立场并进入第二次会面');
  const fixed = KN.ensureUnitedFront(legacy);
  assert(Array.isArray(fixed.log) && fixed.second === null && fixed.buff === false, 'ensureUnitedFront 补全半旧状态且不推进');
  const r = KN.unitedFrontAct(legacy, 'expose');
  assert(r.ok && r.bonusRep === 1 && r.relation === 'refuse', '补全后的 warning 立场仍可触发额外声望');
}
{
  const done = setup(41, 18);
  done.unitedFront = {
    relation: 'member',
    first: { resolved: true, night: 15, action: 'receive', label: '接待', relation: 'contact' },
    second: { resolved: true, night: 18, action: 'join', label: '加入阵线', relation: 'member' }
  };
  const info = KN.unitedFrontInfo(done);
  assert(info && info.mode === 'status' && info.statusText === '阵线成员' && info.options.length === 0, '仅有历史摘要的旧存档推断为已完成状态');
  const fixed = KN.ensureUnitedFront(done);
  assert(fixed.stage === 2 && Array.isArray(fixed.log) && fixed.buff === false, 'ensureUnitedFront 推断已完成阶段');
}

/* ---------- 120 种子完整链扫掠 ---------- */
{
  const firsts = ['receive', 'probe', 'refuse'];
  const seconds = ['join', 'pact', 'expose'];
  let badSeeds = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const st = setup(seed, 15, { gold: 10, food: 10, rep: 50 });
    const info = KN.unitedFrontInfo(st);
    if (!info || info.mode !== 'contact' || info.options.length !== 3) { badSeeds++; continue; }
    const first = firsts[seed % 3];
    const r1 = KN.unitedFrontAct(st, first);
    if (!r1.ok) { badSeeds++; continue; }
    st.night = 18;
    const info2 = KN.unitedFrontInfo(st);
    if (!info2 || info2.mode !== 'second' || info2.options.length !== 3) { badSeeds++; continue; }
    const second = seconds[seed % 3];
    const r2 = KN.unitedFrontAct(st, second);
    if (!r2.ok) { badSeeds++; continue; }
    const expected = st.unitedFront.log.length === 2
      && st.log.some(e => e.event === 'united_front_contact')
      && st.log.some(e => e.event === 'united_front_second');
    const buffOk = second === 'pact' ? st.unitedFront.buff === true : st.unitedFront.buff === false;
    if (!expected || !buffOk || KN.unitedFrontInfo(st).mode !== 'status') { badSeeds++; continue; }
    const before = { alert: st.alertBonus, buff: st.unitedFront.buff };
    KN.startNight(st);
    if (before.buff && st.unitedFrontAlertBonus !== 1) badSeeds++;
    else if (!before.buff && st.unitedFrontAlertBonus !== 0) badSeeds++;
    else if (st.unitedFront.buff !== false) badSeeds++;
  }
  assert(!badSeeds, '120 个种子：首次来访→第二次会面→观察加成完整链无异常', 'bad=' + badSeeds);
}

console.log = nativeLog;
console.log(bad ? `\n${bad} FAIL` : `\nALL UNITED FRONT TESTS PASS (${count} assertions)`);
if (bad) process.exit(1);
