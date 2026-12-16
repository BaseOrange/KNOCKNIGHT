/* M7 第二切片：官方宣传片、发热咳嗽线索与第 8 夜除伪部队突查 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));
const D = require(path.join(__dirname, '..', 'prototype', 'js', 'data.js'));

let bad = 0;
function assert(cond, msg, extra) {
  if (!cond) { bad++; console.log('  ✗ ' + msg + (extra != null ? '  [' + extra + ']' : '')); }
}

function setup(seed, night) {
  const st = KN.createRun(seed);
  st.phase = 'settle';
  st.night = night || 8;
  st.gold = 100;
  st.food = 100;
  st.reputation = 50;
  st.house.humans = [];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.house.killed = 0;
  st.settle = { humans: 0, imps: 0, killed: 0, killGold: 0, gold: 0, night: st.night };
  return st;
}

function addHuman(st, id, name) {
  st.house.humans.push({ id, name, room: 'main', floor: 1, assignment: 'idle', hurt: 0, away: false });
  st.settle.humans = st.house.humans.length;
}

function addImpostor(st, id, name) {
  st.house.impostorList.push({ id, name, killed: false, room: 'common', floor: 1 });
  st.house.impostors = st.house.impostorList.length;
  st.settle.imps = st.house.impostors;
}

/* ---------- 数据与解锁条件 ---------- */
{
  const f = D.FEATURES.find(x => x.id === 'fever_sick');
  assert(f && f.weight === -30 && f.unlockNight === 8 && f.slot === 'face', '发热咳嗽在第 8 夜解锁，是扣分的人类线索');
  assert(f && f.short.includes('发热') && f.tell.includes('生病的人反倒像个人'), '发热咳嗽线索文案完整');
  const face = D.SLOTS.find(s => s.id === 'face');
  assert(face && face.hint.includes('病容'), '脸部观察提示包含病容');
  const b = D.NIGHT_BROADCASTS[8];
  assert(b && b.truthful === true && b.featureId === 'fever_sick', '第 8 夜播报为固定真话并指向发热咳嗽');
  assert(b.text.includes('伪人是不会生病的') && b.text.includes('安全样本') && b.warn.includes('真人线索'), '第 8 夜宣传片文案与警告完整');
  const n8 = D.NIGHTS.find(n => n.night === 8);
  assert(n8 && n8.visitors === 4 && n8.event === 'official_raid' && n8.teach === '官方突查', '第 8 夜配置为 4 访客与官方突查');
  assert(D.OFFICIAL_RAID && D.OFFICIAL_RAID.night === 8 && D.OFFICIAL_RAID.bribeGold === 15 && D.OFFICIAL_RAID.refuseDoor === 10, '官方突查配置完整');
}

/* ---------- 触发、面板选项与旧存档兼容 ---------- */
{
  const st = setup(501, 8);
  addHuman(st, 'h1', '阿岚');
  addImpostor(st, 'i1', '伪人甲');
  delete st.officialRaid;
  const info = KN.officialRaidInfo(st);
  assert(info && info.active === true && info.resolved === false, '第 8 夜结算后自动出现待处理突查');
  assert(info.title.includes('除伪部队') && info.speaker.includes('领队'), '面板显示标题与领队');
  assert(info.options.length === 3 && info.options.map(o => o.id).join(',') === 'cooperate,bribe,refuse', '面板包含配合/打点/拒绝三项');
  assert(info.options[1].hint && info.options[2].hint && info.options[2].hint.includes('不会破门'), '选项说明完整');
  assert(st.log.filter(e => e.event === 'official_raid_arrive').length === 1, '旧存档首次生成一条到达记录');
  KN.ensureOfficialRaid(st);
  KN.officialRaidInfo(st);
  assert(st.log.filter(e => e.event === 'official_raid_arrive').length === 1 && st.officialRaid.log.length === 0, '重复读取不会重复记到达');
  assert(KN.officialRaidInfo(Object.assign(KN.createRun(1), { phase: 'settle', night: 7 })) === null, '非第 8 夜不触发突查');
}

/* ---------- 配合：交出伪人 ---------- */
{
  const st = setup(601, 8);
  addImpostor(st, 'i1', '天花板上的东西');
  const info = KN.officialRaidInfo(st);
  assert(info.options[0].disabled === false && info.options[1].disabled === false, '有候选目标且金币足够时配合与打点可选');
  const r = KN.officialRaidAct(st, 'cooperate');
  assert(r.ok && r.kind === 'impostor' && r.name === '天花板上的东西', '配合时交出屋内伪人');
  assert(st.house.impostorList.length === 0 && st.house.impostors === 0, '伪人从屋内名单移除');
  assert(st.gold === 110 && st.reputation === 53, '缴获伪人后金币 +10、声望 +3');
  assert(r.delta.gold === 10 && r.delta.reputation === 3 && r.deltaText.includes('金币 +10') && r.deltaText.includes('声望 +3'), '结算增量与文案正确');
  assert(st.settle.killed === 1 && st.settle.gold === 10 && st.stats.officialKills === 1 && st.nightKilled === 1, '晨间结算与战绩累计');
  assert(st.officialRaid.resolved && st.officialRaid.log.length === 1, '处理结果写入存档并记录日志');
  const again = KN.officialRaidAct(st, 'cooperate');
  assert(!again.ok && again.reason.includes('已经处理'), '已处理的突查不能再次选择');
  const doneInfo = KN.officialRaidInfo(st);
  assert(doneInfo.resolved && doneInfo.result.kind === 'impostor' && doneInfo.result.name === '天花板上的东西', '处理后面板返回结果');
}

/* ---------- 配合：交出真人 ---------- */
{
  const st = setup(602, 8);
  addHuman(st, 'h1', '阿岚');
  addHuman(st, 'h2', '老陈');
  const r = KN.officialRaidAct(st, 'cooperate');
  assert(r.ok && r.kind === 'human' && /阿岚|老陈/.test(r.name), '配合也可能交出真人');
  assert(st.house.humans.length === 1 && !st.house.humans.some(h => h.name === r.name), '被交出的真人离开屋内');
  assert(st.gold === 100 && st.reputation === 51, '交出真人不扣金币、声望 +1');
  assert(st.settle.humans === 1 && st.stats.officialTaken === 1, '交出真人更新晨间人数与统计');
  assert(r.delta.gold === 0 && r.delta.reputation === 1 && r.deltaText.includes('声望 +1'), '交出真人增量正确');
}

/* ---------- 打点 ---------- */
{
  const st = setup(603, 8);
  addHuman(st, 'h1', '阿岚');
  const r = KN.officialRaidAct(st, 'bribe');
  assert(r.ok && r.kind === 'bribe' && r.action === 'bribe', '打点分支成功');
  assert(st.gold === 85 && st.reputation === 49 && st.house.humans.length === 1, '打点扣 15 金币、声望 -1、住户不动');
  assert(r.delta.gold === -15 && r.delta.reputation === -1 && r.deltaText.includes('金币 -15') && r.deltaText.includes('声望 -1'), '打点增量文案正确');
  assert(st.stats.raidsBribed === 1 && st.officialRaid.resolved, '打点写入统计');

  const poor = setup(604, 8);
  addHuman(poor, 'h1', '阿岚');
  poor.gold = 14;
  const poorInfo = KN.officialRaidInfo(poor);
  assert(poorInfo.options[1].disabled === true && poorInfo.options[1].reason.includes('需 15'), '金币不足时打点按钮禁用并提示');
  const fail = KN.officialRaidAct(poor, 'bribe');
  assert(!fail.ok && fail.reason.includes('金币不够') && poor.gold === 14 && !poor.officialRaid.resolved, '金币不足直接打点被拒绝');
}

/* ---------- 闭门拒绝与无人可交 ---------- */
{
  const st = setup(605, 8);
  addHuman(st, 'h1', '阿岚');
  st.reputation = 8;
  st.door.hp = 10;
  const r = KN.officialRaidAct(st, 'refuse');
  assert(r.ok && r.kind === 'refuse', '闭门拒绝分支成功');
  assert(st.reputation === 3 && st.door.hp === 1, '拒绝扣声望 5、门耐久受 10 伤害但不低于 1');
  assert(r.delta.reputation === -5 && r.delta.door === -9 && r.deltaText.includes('门耐久 -9'), '拒绝增量按实际扣血计算');
  assert(st.stats.raidsRefused === 1 && st.officialRaid.outcome.kind === 'refuse', '拒绝写入统计与结果');

  const empty = setup(606, 8);
  const info = KN.officialRaidInfo(empty);
  assert(info.options[0].disabled === true && info.options[0].reason.includes('没人'), '屋里没人时配合交人禁用');
  const fail = KN.officialRaidAct(empty, 'cooperate');
  assert(!fail.ok && fail.reason.includes('没人') && !empty.officialRaid.resolved, '无人可交时直接调用被拒绝');
  const wrongPhase = KN.officialRaidAct(Object.assign(setup(607, 8), { phase: 'night' }), 'refuse');
  assert(!wrongPhase.ok && wrongPhase.reason.includes('晨间'), '夜间阶段不能处理突查');
  const invalid = KN.officialRaidAct(setup(608, 8), 'nope');
  assert(!invalid.ok && invalid.reason.includes('没有这个选择'), '非法操作被拒绝');
}

/* ---------- completeNight 自动触发与 nextNight 自动拒绝 ---------- */
{
  const st = KN.createRun(701);
  st.phase = 'night';
  st.night = 8;
  st.gold = 20;
  st.food = 50;
  st.house.humans = [{ id: 'h1', name: '阿岚', room: 'main', floor: 1, assignment: 'idle', hurt: 0, away: false }];
  st.house.impostors = 0;
  st.house.impostorList = [];
  st.over = false;
  const settle = KN.completeNight(st, []);
  assert(settle && st.phase === 'settle' && st.officialRaid && st.officialRaid.resolved === false, 'finishNight/completeNight 在第 8 夜生成待处理突查');
  assert(st.officialRaid.night === 8 && st.log.some(e => e.event === 'official_raid_arrive'), '到达记录写入夜战日志');

  const st2 = setup(702, 8);
  st2.paleMan = { resolved: true, bossCleared: true, willReturn: false };
  addHuman(st2, 'h1', '阿岚');
  const res = KN.nextNight(st2);
  assert(res && st2.night === 9, '未处理突查也能进入下一夜');
  assert(st2.officialRaid.resolved && st2.officialRaid.outcome.action === 'refuse', '直接进入下一夜会按闭门拒绝自动结算');
  assert(st2.reputation === 45 && st2.door.hp === 1 && st2.stats.raidsRefused === 1, '自动拒绝结算扣声望与门耐久');
}

/* ---------- 第 8 夜发热咳嗽只在人类访客身上出现 ---------- */
{
  let broadcastOk = 0, sickHumans = 0, sickImps = 0, total = 0, night8Count = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const st = KN.createRun(seed);
    st.phase = 'settle';
    st.night = 7;
    st.gold = 100;
    st.food = 100;
    st.paleMan = { resolved: true, bossCleared: true, willReturn: false };
    KN.nextNight(st);
    if (st.night !== 8) continue;
    night8Count++;
    if (st.broadcast && st.broadcast.featureId === 'fever_sick' && st.broadcast.truthful && st.broadcast.text.includes('伪人是不会生病的')) broadcastOk++;
    (st.visitors || []).forEach(v => {
      total++;
      if (v.features.includes('fever_sick')) {
        if (v.isImpostor) sickImps++;
        else sickHumans++;
      }
    });
  }
  assert(night8Count === 120, '120 个种子都进入第 8 夜');
  assert(broadcastOk === 120, '第 8 夜固定播报在全部种子一致');
  assert(total === 480, '第 8 夜每局 4 名访客');
  assert(sickHumans > 0 && sickImps === 0, '发热咳嗽只出现在人类访客身上', `humans=${sickHumans} imps=${sickImps}`);

  const st = KN.createRun(42);
  st.phase = 'night';
  st.night = 8;
  st.broadcast = { featureId: 'fever_sick', truthful: true, text: 'test' };
  const v = KN.nextNight; /* 不直接造访客；上面统计已经覆盖 */
  assert(typeof v === 'function', 'nextNight 可调用');
}

if (bad) {
  console.log(`\n${bad} FAIL`);
  process.exit(1);
}
console.log('\nALL OFFICIAL RAID TESTS PASS');
