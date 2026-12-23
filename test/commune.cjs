/* M7 第四切片：燧明幸存者公社（第 10 夜定名、第 13 夜议事、路线持续收益） */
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
  st.night = night || 10;
  st.gold = opts && opts.gold != null ? opts.gold : 100;
  st.food = opts && opts.food != null ? opts.food : 20;
  st.reputation = opts && opts.rep != null ? opts.rep : 50;
  st.house.humans = [];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.settle = { humans: 0, imps: 0, killed: 0, killGold: 0, gold: 0, night: st.night, events: [] };
  return st;
}

/* ---------- 数据配置与核心导出 ---------- */
{
  const C = D.COMMUNE;
  assert(C && C.name === '燧明幸存者公社' && C.foundingNight === 10 && C.followupNight === 13, '燧明公社配置：第 10 夜定名、第 13 夜议事');
  assert(C.foundingActions.charter.rep === 3 && C.foundingActions.vassal.gold === 10 && C.foundingActions.vassal.food === 2 && C.foundingActions.vassal.rep === -2 && C.foundingActions.decline.rep === 1, '定名三选项数值');
  assert(C.followupActions.open.rep === 2 && C.followupActions.levy.food === 3 && C.followupActions.levy.gold === 8 && C.followupActions.levy.rep === -2 && C.followupActions.market.gold === 4 && C.followupActions.market.rep === 1, '议事三选项数值');
  assert(C.fates.open.rep === 1 && C.fates.levy.food === 1 && C.fates.market.gold === 1, '三条路线每日收益');
  assert(C.founding.note.includes('第 436') && C.note.includes('第 436–448 章'), '面板注明原著章节与平衡改编');
  assert(typeof KN.ensureCommune === 'function' && typeof KN.communeInfo === 'function' && typeof KN.communeAct === 'function' && typeof KN.communeDawnEffect === 'function', '核心导出公社接口');
  const st = KN.createRun(1);
  assert(st.commune && st.commune.path === '' && st.commune.fate === '' && st.commune.founding === null && st.commune.followup === null && Array.isArray(st.commune.log) && st.commune.lastEffectNight === 0, '新存档初始化公社状态');
}

/* ---------- 时机、旧存档与面板 ---------- */
{
  const st = setup(2, 9);
  assert(KN.communeInfo(st) === null, '第 9 夜结算不提前触发公社');
  st.night = 10; st.phase = 'night';
  assert(KN.communeInfo(st) === null, '夜间不显示公社面板');
  st.phase = 'settle'; st.over = { type: 'dead', cleared: false };
  assert(KN.communeInfo(st) === null, '本局结束后不显示公社面板');
  st.over = null;

  const old = setup(3, 10);
  delete old.commune;
  const info = KN.communeInfo(old);
  assert(info && info.mode === 'founding' && info.active === true && info.statusText === '待表态', '旧存档自动补全并在第 10 夜弹出定名');
  assert(info.title.includes('燧明公社') && info.speaker.includes('赵斧烛') && info.options.length === 3, '定名面板标题/说话人/选项数');
  assert(info.options.map(o => o.id).join(',') === 'charter,vassal,decline', '定名选项排序');
  assert(info.options[2].danger === true && info.options[0].hint.includes('声望 +3') && info.options[1].hint.includes('金币 +10'), '定名选项提示与危险标记');
  assert(info.note.includes('平衡改编'), '定名面板保留注记');
  KN.ensureCommune(old);
  assert(old.commune.path === '' && old.commune.log.length === 0 && old.commune.lastEffectNight === 0, '旧存档补全字段且不误推进');
  const badAct = KN.communeAct(old, 'nope');
  assert(!badAct.ok && badAct.reason === '没有这个选择', '无效选项返回原因');
  old.phase = 'night';
  const nightAct = KN.communeAct(old, 'charter');
  assert(!nightAct.ok && nightAct.reason.includes('晨间'), '夜间不能处理公社事务');
}

/* ---------- 第 10 夜定名三态 ---------- */
{
  const st = setup(10, 10, { gold: 10, food: 5, rep: 50 });
  const r = KN.communeAct(st, 'charter');
  assert(r.ok && r.mode === 'founding' && r.action === 'charter' && r.path === 'charter', 'charter 成功返回');
  assert(st.reputation === 53 && st.gold === 10 && st.food === 5, 'charter 声望 +3');
  assert(r.delta.reputation === 3 && r.deltaText === '声望 +3', 'charter 增量与文案');
  assert(st.commune.path === 'charter' && st.commune.founding && st.commune.founding.resolved === true && st.commune.founding.action === 'charter', 'charter 记录挂牌态');
  assert(st.commune.log.length === 1 && st.commune.log[0].mode === 'founding' && st.log.some(e => e.event === 'commune_founding'), '定名写入公社日志与事件日志');
  const after = KN.communeInfo(st);
  assert(after && after.mode === 'status' && after.active === false && after.statusText === '已挂牌', '挂牌后进入等待议事状态');
  assert(after.foundingSummary && after.foundingSummary.label.includes('燧明'), '挂牌后面板保留定名摘要');
  assert(!KN.communeAct(st, 'charter').ok, '定名不能重复处理');
}
{
  const st = setup(11, 10, { gold: 10, food: 5, rep: 50 });
  const r = KN.communeAct(st, 'vassal');
  assert(r.ok && r.path === 'vassal' && r.deltaText === '金币 +10 · 食物 +2 · 声望 -2', 'vassal 增量文案');
  assert(st.gold === 20 && st.food === 7 && st.reputation === 48, 'vassal 金币 +10、食物 +2、声望 -2');
  assert(st.commune.path === 'vassal' && st.commune.founding.path === 'vassal', 'vassal 记录宗主线');
}
{
  const st = setup(12, 10, { gold: 10, food: 5, rep: 50 });
  const r = KN.communeAct(st, 'decline');
  assert(r.ok && r.path === 'decline' && st.reputation === 51 && st.gold === 10 && st.food === 5, 'decline 声望 +1 且不挂牌');
  const info = KN.communeInfo(st);
  assert(info && info.mode === 'status' && info.statusText === '未挂牌' && info.options.length === 0, '拒绝挂牌后显示未挂牌');
  st.night = 13;
  const info13 = KN.communeInfo(st);
  assert(info13 && info13.mode === 'status' && info13.statusText === '未挂牌' && info13.options.length === 0, '拒绝挂牌后第 13 夜不弹出议事');
  assert(st.commune.followup === null && !KN.communeAct(st, 'open').ok, '拒绝挂牌后不能议事');
}
{
  const st = setup(13, 10, { rep: 99 });
  const r = KN.communeAct(st, 'charter');
  assert(r.ok && st.reputation === 100 && r.delta.reputation === 1 && r.deltaText === '声望 +1', '声望上限 100 时增量按实际变化计算');
}

/* ---------- 第 13 夜议事三态 ---------- */
{
  const openSt = setup(20, 10, { gold: 0, food: 0, rep: 50 });
  KN.communeAct(openSt, 'charter');
  openSt.night = 12;
  assert(KN.communeInfo(openSt).mode === 'status', '第 12 夜仍未到议事');
  openSt.night = 13;
  const info = KN.communeInfo(openSt);
  assert(info && info.mode === 'followup' && info.active === true && info.statusText === '待定章程', '第 13 夜弹出第一次议事');
  assert(info.options.map(o => o.id).join(',') === 'open,levy,market', '议事选项排序');
  assert(info.options[1].hint.includes('食物 +3') && info.options[1].hint.includes('金币 +8') && info.options[1].hint.includes('声望 -2'), '议事选项提示');
  const r = KN.communeAct(openSt, 'open');
  assert(r.ok && r.mode === 'followup' && r.fate === 'open' && r.deltaText === '声望 +2', 'open 议事成功');
  assert(openSt.reputation === 55 && openSt.commune.fate === 'open' && openSt.commune.followup.resolved === true, 'open 声望 +2 并写入 fate');
  const after = KN.communeInfo(openSt);
  assert(after.mode === 'status' && after.statusText === '互助公社' && after.fateSummary && after.fateSummary.effectText === '每日声望 +1', 'open 议事后面板显示路线与每日收益');
  assert(after.followupSummary && after.followupSummary.label.includes('敞开收人'), '议事后面板保留议事摘要');
  assert(!KN.communeAct(openSt, 'open').ok, '议事不能重复处理');
}
{
  const st = setup(21, 10, { gold: 0, food: 0, rep: 50 });
  KN.communeAct(st, 'vassal');
  st.night = 13;
  const info = KN.communeInfo(st);
  assert(info && info.mode === 'followup' && info.title.includes('宗主分肉') && info.speaker.includes('刘峰'), '宗主线第 13 夜使用专属议事面板');
  const r = KN.communeAct(st, 'levy');
  assert(r.ok && r.fate === 'levy' && r.delta.gold === 8 && r.delta.food === 3 && r.delta.reputation === -2, 'levy 议事增量');
  assert(st.gold === 18 && st.food === 5 && st.reputation === 46 && r.deltaText === '金币 +8 · 食物 +3 · 声望 -2', 'levy 议事资源与文案');
  assert(st.commune.log.length === 2 && st.commune.log[1].fate === 'levy' && st.log.some(e => e.event === 'commune_followup'), '议事写入公社日志与事件日志');
  const after = KN.communeInfo(st);
  assert(after.statusText === '按户抽成' && after.fateSummary.effectText === '每日食物 +1', 'levy 路线状态与收益描述');
}
{
  const st = setup(22, 10, { gold: 0, food: 0, rep: 50 });
  KN.communeAct(st, 'charter');
  st.night = 13;
  const r = KN.communeAct(st, 'market');
  assert(r.ok && r.fate === 'market' && r.delta.gold === 4 && r.delta.reputation === 1 && r.deltaText === '金币 +4 · 声望 +1', 'market 议事增量');
  assert(st.gold === 4 && st.reputation === 54 && st.commune.fate === 'market', 'market 资源与 fate');
  const after = KN.communeInfo(st);
  assert(after.statusText === '互助集市' && after.fateSummary.effectText === '每日金币 +1', 'market 路线状态与收益描述');
}

/* ---------- 每日收益、单夜幂等、结算接入 ---------- */
{
  const st = setup(30, 13, { gold: 0, food: 0, rep: 50 });
  st.commune.followup = { resolved: true, fate: 'market', night: 13 };
  st.commune.fate = 'market';
  const r = KN.communeDawnEffect(st);
  assert(r && r.fate === 'market' && r.delta.gold === 1 && st.gold === 1 && st.commune.lastEffectNight === 13, '集市路线每日金币 +1');
  assert(KN.communeDawnEffect(st) === null && st.gold === 1, '同一夜不重复发放收益');
  st.night = 14;
  const r2 = KN.communeDawnEffect(st);
  assert(r2 && st.gold === 2 && st.commune.lastEffectNight === 14, '下一夜再次发放收益');
}
{
  const st = setup(31, 13, { gold: 0, food: 0, rep: 50 });
  st.commune.followup = { resolved: true, fate: 'levy' };
  st.commune.fate = 'levy';
  const r = KN.communeDawnEffect(st);
  assert(r && r.delta.food === 1 && st.food === 1, '抽成路线每日食物 +1');
  const st2 = setup(32, 13, { gold: 0, food: 0, rep: 99 });
  st2.commune.followup = { resolved: true, fate: 'open' };
  st2.commune.fate = 'open';
  const r3 = KN.communeDawnEffect(st2);
  assert(r3 && r3.delta.reputation === 1 && st2.reputation === 100, '互助路线每日声望 +1 且受上限约束');
}
{
  const st = setup(33, 10, { gold: 0, food: 0, rep: 50 });
  KN.communeAct(st, 'charter');
  st.night = 13;
  KN.communeAct(st, 'market');
  assert(KN.communeDawnEffect(setup(34, 13)) === null, '未完成议事的存档不发放每日收益');
  const declined = setup(35, 13, { gold: 0, food: 0, rep: 50 });
  KN.communeAct(declined, 'decline');
  assert(KN.communeDawnEffect(declined) === null && declined.gold === 0 && declined.food === 0, '未挂牌路线不发放每日收益');
}
{
  /* 通过完整夜间结算验证：金币进入 settle.gold，事件推入 settle.events，只发一次 */
  const st = KN.createRun(40);
  st.phase = 'night';
  st.night = 13;
  st.house.humans = [];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.food = 10;
  st.gold = 0;
  st.reputation = 50;
  st.over = null;
  st.commune = {
    path: 'charter', fate: 'market',
    founding: { resolved: true, action: 'charter', path: 'charter', label: '打出“燧明”的旗号' },
    followup: { resolved: true, fate: 'market', action: 'market', label: '不设宗主：只办互助集市' },
    log: [], lastEffectNight: 0
  };
  const settle = KN.completeNight(st, []);
  const survive = D.ECONOMY.rewards.nightSurvive;
  assert(st.gold === survive + 1 && settle.commune && settle.commune.fate === 'market' && settle.commune.delta.gold === 1, '完整结算发放集市金币');
  assert(settle.gold === survive + 1 && settle.events.some(e => e.id === 'commune_effect' && e.text.includes('互助集市')), '结算面板带公社收益与晨间事件');
  assert(settle.foodLeft === 10 && st.food === 10 && st.commune.lastEffectNight === 13, '无住户时不扣粮并记录已发放夜');
}

/* ---------- 存档往返与 120 种子扫掠 ---------- */
{
  const st = setup(50, 10, { gold: 100 });
  KN.communeAct(st, 'charter');
  st.night = 13;
  KN.communeAct(st, 'open');
  const st2 = JSON.parse(JSON.stringify(st));
  const info = KN.communeInfo(st2);
  assert(info && info.mode === 'status' && info.fateSummary && info.fateSummary.id === 'open' && st2.commune.log.length === 2, '存档往返保留公社状态与历史');
  const legacy = setup(51, 10);
  legacy.commune = { path: 'charter', founding: { resolved: true, action: 'charter', path: 'charter' }, lastEffectNight: 12 };
  const fixed = KN.ensureCommune(legacy);
  assert(fixed.path === 'charter' && fixed.founding.resolved === true && fixed.followup === null && Array.isArray(fixed.log) && fixed.lastEffectNight === 12, 'ensureCommune 补全半旧状态且保留已有进度');
}

{
  let badSeeds = 0, okSeeds = 0;
  const paths = ['charter', 'vassal', 'decline'];
  const fates = ['open', 'levy', 'market'];
  for (let seed = 1; seed <= 120; seed++) {
    const st = setup(seed, 10, { gold: 10, food: 10, rep: 50 });
    const info = KN.communeInfo(st);
    if (!info || info.mode !== 'founding' || info.options.length !== 3) { badSeeds++; continue; }
    const path = paths[seed % 3];
    const r1 = KN.communeAct(st, path);
    if (!r1.ok) { badSeeds++; continue; }
    if (path === 'decline') {
      st.night = 13;
      if (KN.communeInfo(st).mode !== 'status' || KN.communeDawnEffect(st) !== null) badSeeds++;
      else okSeeds++;
      continue;
    }
    const repAfterFound = st.reputation;
    st.night = 13;
    const info2 = KN.communeInfo(st);
    if (!info2 || info2.mode !== 'followup' || info2.options.length !== 3) { badSeeds++; continue; }
    const fate = fates[seed % 3];
    const r2 = KN.communeAct(st, fate);
    if (!r2.ok || st.commune.fate !== fate || st.commune.log.length !== 2) { badSeeds++; continue; }
    const before = { gold: st.gold, food: st.food, rep: st.reputation };
    const d1 = KN.communeDawnEffect(st);
    const d2 = KN.communeDawnEffect(st);
    const eff = D.COMMUNE.fates[fate];
    if (!d1 || d2 !== null || st.gold !== before.gold + (eff.gold || 0) || st.food !== before.food + (eff.food || 0) || st.reputation !== Math.min(100, before.rep + (eff.rep || 0))) badSeeds++;
    else if (repAfterFound !== repAfterFound) badSeeds++;
    else okSeeds++;
  }
  assert(!badSeeds, '120 个种子：定名→议事→每日收益完整链无异常', 'bad=' + badSeeds);
  assert(okSeeds === 120, '120 个种子都走完可结社路径', 'ok=' + okSeeds);
}

console.log = nativeLog;
console.log(bad ? `\n${bad} FAIL` : `\nALL COMMUNE TESTS PASS (${count} assertions)`);
if (bad) process.exit(1);
