/* M7 第三切片：反抗军联络（第 9 夜试探、频道 9527 收音机、第 12 夜车队） */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));
const D = require(path.join(__dirname, '..', 'prototype', 'js', 'data.js'));

let bad = 0, count = 0;
function assert(cond, msg, extra) {
  count++;
  if (!cond) { bad++; console.log('  ✗ ' + msg + (extra != null ? '  [' + extra + ']' : '')); }
}

function setup(seed, night, opts) {
  const st = KN.createRun(seed || 1);
  st.phase = 'settle';
  st.night = night || 9;
  st.gold = opts && opts.gold != null ? opts.gold : 100;
  st.food = opts && opts.food != null ? opts.food : 20;
  st.reputation = opts && opts.rep != null ? opts.rep : 50;
  st.house.humans = [];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.settle = { humans: 0, imps: 0, killed: 0, killGold: 0, gold: 0, night: st.night };
  return st;
}

/* ---------- 数据与解锁条件 ---------- */
{
  const R = D.RESISTANCE;
  assert(R && R.channel === '9527' && R.contactNight === 9 && R.convoyNight === 12, '反抗军配置：频道 9527 / 第 9 夜接触 / 第 12 夜车队');
  assert(R.radioCost === 60 && R.radioAlertBonus === 1, '收音机 60 金币，下夜观察 +1');
  assert(R.contactActions && R.contactActions.listen && R.contactActions.listen.rep === 1, '接触 listen：声望 +1');
  assert(R.contactActions.join && R.contactActions.join.food === 1, '接触 join：食物 +1');
  assert(R.contactActions.refuse && R.contactActions.refuse.rep === 2, '接触 refuse：声望 +2');
  assert(R.convoyActions.ally.gold === 12 && R.convoyActions.ally.rep === 3 && R.convoyActions.ally.stanceBonusGold === 5, '车队 ally 基础奖励与立场加成');
  assert(R.convoyActions.neutral.rep === 1 && R.convoyActions.report.gold === 20 && R.convoyActions.report.rep === 2 && R.convoyActions.report.stanceBonusGold === 5, '车队 neutral / report 数值');
  assert(R.contact.note.includes('第 40 章') && R.convoy.note.includes('第 250 章'), '面板注明原著章节与平衡改编');
  assert(typeof KN.ensureResistance === 'function' && typeof KN.resistanceInfo === 'function' && typeof KN.resistanceAct === 'function', '核心导出 ensureResistance / resistanceInfo / resistanceAct');
  const st = KN.createRun(1);
  assert(st.resistance && st.resistance.stage === 0 && st.resistance.stance === '' && st.resistance.buff === false && Array.isArray(st.resistance.log), '新存档初始化反抗军状态');
}

/* ---------- 时机、旧存档与面板选项 ---------- */
{
  const st = setup(2, 8);
  assert(KN.resistanceInfo(st) === null, '第 8 夜结算不提前触发反抗军联络');
  st.phase = 'night';
  assert(KN.resistanceInfo(st) === null, '夜间不显示势力联络面板');
  st.phase = 'settle';
  st.over = { cleared: false };
  assert(KN.resistanceInfo(st) === null, '本局结束后不再显示反抗军联络');
  st.over = null;

  const old = setup(3, 9);
  delete old.resistance;
  const info = KN.resistanceInfo(old);
  assert(info && info.mode === 'contact' && info.active === true && info.statusText === '待回应', '旧存档自动初始化并在第 9 夜弹出接触');
  assert(info.title.includes('反抗军') && info.speaker.includes('迷彩裤') && info.channel === '9527', '接触面板标题、说话人与频道');
  assert(info.options.length === 3 && info.options.map(o => o.id).join(',') === 'listen,join,refuse', '接触面板提供 listen/join/refuse');
  assert(info.options[2].danger === true && info.options[0].hint.includes('声望 +1') && info.options[1].hint.includes('食物 +1'), '接触选项提示与危险标记');
  KN.ensureResistance(old);
  assert(old.resistance.stage === 0 && old.resistance.radioHeard === 0 && old.resistance.lastListenNight === 0, '旧存档补全字段且不误推进进度');

  const r = KN.resistanceAct(old, 'invalid');
  assert(!r.ok && r.reason === '没有这个选择', '无效选项返回原因');
  old.phase = 'night';
  const r2 = KN.resistanceAct(old, 'listen');
  assert(!r2.ok && r2.reason.includes('晨间'), '夜间不能处理联络');
}

/* ---------- 接触三态 ---------- */
{
  const st = setup(10, 9, { gold: 10, rep: 50, food: 5 });
  const r = KN.resistanceAct(st, 'listen');
  assert(r.ok && r.mode === 'contact' && r.action === 'listen', 'listen 成功返回');
  assert(st.reputation === 51 && st.gold === 10 && st.food === 5, 'listen 只加声望 +1');
  assert(r.delta.reputation === 1 && r.deltaText === '声望 +1', 'listen 增量文案');
  assert(st.resistance.stance === 'neutral' && st.resistance.stage === 1, 'listen 立场观望、进度 1');
  assert(st.resistance.contact && st.resistance.contact.resolved && st.resistance.contact.action === 'listen', 'contact 记录完成态');
  assert(st.resistance.log.length === 1 && st.resistance.log[0].mode === 'contact' && st.log.some(e => e.event === 'resistance_contact'), '接触动作写入势力日志与事件日志');
  const after = KN.resistanceInfo(st);
  assert(after && after.mode === 'radio' && after.installed === false && after.options[0].id === 'install', '接触解决后进入收音机面板');
  assert(after.contactSummary && after.contactSummary.label.includes('隔窗听完'), '收音机面板保留此前接触摘要');
  assert(!KN.resistanceAct(st, 'listen').ok, '接触不能重复处理');
}
{
  const st = setup(11, 9, { gold: 10, rep: 50, food: 5 });
  const r = KN.resistanceAct(st, 'join');
  assert(r.ok && r.delta.food === 1 && r.deltaText === '食物 +1' && st.food === 6, 'join 食物 +1');
  assert(st.resistance.stance === 'ally' && st.reputation === 50, 'join 立场倾向反抗军且不加声望');
}
{
  const st = setup(12, 9, { gold: 10, rep: 50, food: 5 });
  const r = KN.resistanceAct(st, 'refuse');
  assert(r.ok && r.delta.reputation === 2 && r.deltaText === '声望 +2' && st.reputation === 52, 'refuse 声望 +2');
  assert(st.resistance.stance === 'refuse' && st.food === 5, 'refuse 立场拒绝');
}

/* ---------- 收音机安装、收听与 buff 消耗 ---------- */
{
  const poor = setup(20, 9, { gold: 10 });
  KN.resistanceAct(poor, 'refuse');
  const pi = KN.resistanceInfo(poor);
  const inst = pi.options.find(o => o.id === 'install');
  assert(inst && inst.disabled === true && inst.reason.includes('金币不够'), '金币不足时安装按钮置灰');
  const pr = KN.resistanceAct(poor, 'install');
  assert(!pr.ok && poor.gold === 10 && !poor.facilities.radio, '金币不足不能安装收音机');
  const lr = KN.resistanceAct(poor, 'listen');
  assert(!lr.ok && lr.reason.includes('还没有收音机'), '没有收音机不能收听');
}
{
  const st = setup(21, 9, { gold: 100 });
  KN.resistanceAct(st, 'join');
  const info = KN.resistanceInfo(st);
  const inst = info.options.find(o => o.id === 'install');
  assert(inst && !inst.disabled && inst.label.includes('60'), '安装按钮显示 60 金币');
  const r = KN.resistanceAct(st, 'install');
  assert(r.ok && r.action === 'install' && r.delta.gold === -60 && r.deltaText === '金币 -60', '安装扣除 60 金币并返回增量');
  assert(st.gold === 40 && st.facilities.radio === true, '安装后设施开启');
  const info2 = KN.resistanceInfo(st);
  assert(info2.mode === 'radio' && info2.installed === true && info2.statusText === '可收听', '安装后可收听');
  assert(info2.options.length === 1 && info2.options[0].id === 'listen', '安装后面板提供 listen');
  const l = KN.resistanceAct(st, 'listen');
  assert(l.ok && l.action === 'listen' && l.deltaText === '下夜初始观察 +1', '收听返回下夜观察 +1');
  assert(st.resistance.buff === true && st.resistance.radioHeard === 1 && st.resistance.lastListenNight === 9, '收听写入 buff 与次数');
  const info3 = KN.resistanceInfo(st);
  assert(info3.listenedThisNight === true && info3.statusText === '今夜已收听' && info3.options.length === 0, '当夜已收听不再提供按钮');
  const rep = KN.resistanceAct(st, 'listen');
  assert(!rep.ok && rep.reason.includes('今晚已经听过'), '当夜不能重复收听');
  assert(st.resistance.radioHeard === 1 && st.resistance.buff === true, '重复收听不计数');

  const alertBefore = st.alert;
  KN.startNight(st);
  assert(st.alert === 4 && st.resistanceAlertBonus === 1, '入夜后初始观察 3 + 反抗军 1');
  assert(st.resistance.buff === false, '入夜消耗反抗军观察 buff');
  assert(KN.resistanceInfo(st) === null, '入夜后联络面板关闭');
  st.phase = 'settle';
  st.night = 10;
  st.over = null;
  const info4 = KN.resistanceInfo(st);
  assert(info4.mode === 'radio' && info4.installed === true && info4.listenedThisNight === false && info4.options[0].id === 'listen', '下一夜可再次收听');
  KN.resistanceAct(st, 'listen');
  KN.startNight(st);
  assert(st.alert === 4 && st.resistanceAlertBonus === 1, '第二次收听再次生效');
  KN.startNight(st);
  assert(st.alert === 3 && st.resistanceAlertBonus === 0, '没有新 buff 入夜回到基础观察 3');
  assert(typeof alertBefore === 'number', 'alert 初始为数字');
}

/* ---------- 第 12 夜车队 ---------- */
{
  const ally = setup(30, 9, { gold: 50, rep: 50 });
  KN.resistanceAct(ally, 'join');
  ally.phase = 'night'; ally.night = 11; ally.phase = 'settle';
  assert(KN.resistanceInfo(ally).mode === 'radio', '第 11 夜仍显示收音机面板而非车队');
  ally.night = 12;
  const info = KN.resistanceInfo(ally);
  assert(info && info.mode === 'convoy' && info.active === true && info.statusText === '待表态', '第 12 夜车队面板出现');
  assert(info.title.includes('车队') && info.options.length === 3 && info.options.map(o => o.id).join(',') === 'ally,neutral,report', '车队三选项排序正确');
  assert(info.options[2].danger === true && info.options[0].hint.includes('金币 +12') && info.options[0].hint.includes('再 +5'), '车队 ally 提示包含立场加成');
  const r = KN.resistanceAct(ally, 'ally');
  assert(r.ok && r.mode === 'convoy' && r.outcome === 'ally' && r.bonusGold === 5, '车队 ally 触发倾向反抗军加成');
  assert(ally.gold === 50 + 12 + 5 && ally.reputation === 53, '车队 ally 结算金币 +17、声望 +3');
  assert(r.deltaText.includes('金币 +17') && r.deltaText.includes('声望 +3'), '车队 ally 增量文案');
  assert(ally.resistance.stage === 3 && ally.resistance.convoy.resolved === true && ally.resistance.convoy.outcome === 'ally', '车队结果记录完成态');
  assert(ally.resistance.log.length === 2 && ally.log.some(e => e.event === 'resistance_convoy'), '车队写入势力日志与事件日志');
  const info2 = KN.resistanceInfo(ally);
  assert(info2.mode === 'radio' && info2.convoySummary && info2.convoySummary.outcome === 'ally' && info2.convoySummary.deltaText.includes('金币 +17'), '车队处理后回到收音机面板并展示车队摘要');
  assert(!KN.resistanceAct(ally, 'ally').ok, '车队不能重复处理');
}
{
  const st = setup(31, 12, { gold: 50, rep: 50 });
  KN.resistanceAct(st, 'listen');
  const r = KN.resistanceAct(st, 'neutral');
  assert(r.ok && r.outcome === 'neutral' && r.bonusGold === 0, '车队 neutral 无立场加成');
  assert(st.gold === 50 && st.reputation === 52 && st.resistance.buff === true, '车队 neutral 声望 +1 并发放下夜观察 buff');
  assert(r.deltaText === '声望 +1', 'neutral 增量文案');
  KN.startNight(st);
  assert(st.alert === 4 && st.resistanceAlertBonus === 1, '车队 neutral 的下夜观察 buff 生效');
}
{
  const allyOnlyListen = setup(32, 12, { gold: 0, rep: 50 });
  KN.resistanceAct(allyOnlyListen, 'listen');
  const ra = KN.resistanceAct(allyOnlyListen, 'ally');
  assert(ra.ok && ra.bonusGold === 0 && allyOnlyListen.gold === 12, '观望立场选 ally 只拿基础金币 +12');
}
{
  const st = setup(33, 9, { gold: 0, rep: 50 });
  KN.resistanceAct(st, 'refuse');
  st.night = 12;
  const r = KN.resistanceAct(st, 'report');
  assert(r.ok && r.outcome === 'report' && r.bonusGold === 5, '车队 report 触发拒绝立场加成');
  assert(st.gold === 25 && st.reputation === 54, 'report 金币 +25、声望 +2');
}
{
  const st = setup(34, 12, { gold: 0, rep: 50 });
  KN.resistanceAct(st, 'join');
  const r = KN.resistanceAct(st, 'report');
  assert(r.ok && r.bonusGold === 0 && st.gold === 20 && st.reputation === 52, '入伙立场选 report 无加成');
}

/* ---------- 存档 JSON 往返与 120 种子扫掠 ---------- */
{
  const st = setup(40, 9, { gold: 100 });
  KN.resistanceAct(st, 'join');
  KN.resistanceAct(st, 'install');
  KN.resistanceAct(st, 'listen');
  const st2 = JSON.parse(JSON.stringify(st));
  assert(KN.resistanceInfo(st2).mode === 'radio' && st2.resistance.buff === true && st2.resistance.stance === 'ally', '存档往返后保留反抗军状态与 buff');
  const st3 = setup(41, 9);
  st3.resistance = { stage: 1, contact: { resolved: true, action: 'listen' }, buff: true };
  const fixed = KN.ensureResistance(st3);
  assert(fixed.stage === 1 && fixed.stance === '' && fixed.radioHeard === 0 && fixed.lastListenNight === 0 && fixed.log.length === 0 && fixed.buff === true, 'ensureResistance 补全半旧状态且保留已有 buff');
}

{
  let contactOk = 0, convoyOk = 0, badSeeds = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const st = setup(seed, 9, { gold: 100, rep: 50, food: 10 });
    const info = KN.resistanceInfo(st);
    if (!info || info.mode !== 'contact' || info.options.length !== 3) { badSeeds++; continue; }
    KN.resistanceAct(st, 'join');
    const r = KN.resistanceInfo(st);
    if (r && r.mode === 'radio' && r.options.some(o => o.id === 'install')) contactOk++;
    KN.resistanceAct(st, 'install');
    KN.resistanceAct(st, 'listen');
    st.night = 12;
    const c = KN.resistanceInfo(st);
    if (c && c.mode === 'convoy' && c.options.length === 3) convoyOk++;
    const ev = KN.resistanceAct(st, 'ally');
    if (!ev.ok || st.gold !== 100 - 60 + 12 + 5) badSeeds++;
  }
  assert(!badSeeds, '120 个种子：接触→安装→收听→第 12 夜车队完整链无异常', 'bad=' + badSeeds);
  assert(contactOk === 120, '120 个种子接触后都进入收音机面板', contactOk);
  assert(convoyOk === 120, '120 个种子第 12 夜都进入车队面板', convoyOk);
}

console.log(bad ? `\n${bad} FAIL` : `\nALL RESISTANCE TESTS PASS (${count} assertions)`);
if (bad) process.exit(1);
