/* M3 第二切片：重要房间保护、毒素与同房优先夜杀 */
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
  st.night = 10;
  st.visitors = [];
  st.vi = 0;
  st.house.humans = [];
  return st;
}
function human(id, room) {
  return {
    id, name: '住户' + id, tag: '住户', loyalty: 100, assignment: 'idle', level: 1,
    profession: '住户', trait: '普通人', specialty: '', room: room || 'common'
  };
}
function impVisitor(name) {
  return {
    name, she: false, isImpostor: true, tag: { name: '访客' },
    features: ['teeth_perfect'], seen: ['牙齿：雪白整齐'], revealed: ['face'], verdict: null
  };
}
function armImpostor(st, room) {
  st.visitors = [impVisitor('夜行伪人')];
  st.vi = 0;
  KN.decide(st, 'open');
  const rec = st.house.impostorList[st.house.impostorList.length - 1];
  if (room) rec.room = room;
  return rec;
}

/* ---------- 数据与房间解锁 ---------- */
{
  const st = KN.createRun(20261215);
  assert(KN.D.ROOMS.length === 4, '四个房间定义');
  assert(KN.D.ROOM_RULES.protectCapacity === 5 && KN.D.ROOM_RULES.unlockDoorLevel === 5, '保护容量 5 与门 Lv.5 解锁');
  assert(KN.D.TOXIN.baseChance === 0.45, '毒素基础概率配置');
  assert(KN.D.ROOMS.filter(r => r.important).length === 2, '重要房间共两个');
  assert(st.house.toxin === null, '初始无毒素记录');
  st.door.level = 4;
  assert(!KN.roomUnlocked(st, 'r1') && !KN.protectionActive(st), '门 Lv.4 时重要房间未解锁');
  st.door.level = 5;
  assert(KN.roomUnlocked(st, 'r1') && KN.roomUnlocked(st, 'r2') && KN.protectionActive(st), '门 Lv.5 解锁两个重要房间');
  assert(KN.roomProtected(st, 'main') && KN.roomProtected(st, 'r1') && !KN.roomProtected(st, 'common'), '保护只覆盖主宿舍与重要房间');
}

/* ---------- 新住户自动分房与容量 ---------- */
{
  const st = fresh(101);
  st.door.level = 5;
  st.phase = 'settle';
  for (let i = 0; i < 6; i++) st.house.humans.push(human('a' + i, 'main'));
  assert(KN.roomCount(st, 'main', false) === 6, '直接写入的住户计数准确');
  const overflow = KN.assignRoom(st, 'a5', 'r1');
  assert(overflow.ok && st.house.humans.find(h => h.id === 'a5').room === 'r1', '可手动把住户调到重要房间');
  // 重要房间 5 人上限
  const st2 = fresh(102);
  st2.door.level = 5;
  st2.phase = 'settle';
  FOR: {
    for (let i = 0; i < 5; i++) {
      const h = human('b' + i, 'common');
      st2.house.humans.push(h);
      const r = KN.assignRoom(st2, h.id, 'r1');
      assert(r.ok, '重要房间第 ' + (i + 1) + ' 人入住');
    }
    const extra = human('b5', 'common');
    st2.house.humans.push(extra);
    const r6 = KN.assignRoom(st2, 'b5', 'r1');
    assert(!r6.ok && r6.reason.includes('已住满'), '重要房间超过 5 人被拒绝');
  }
  const st3 = fresh(103);
  st3.phase = 'settle';
  st3.door.level = 4;
  st3.house.humans = [human('h1', 'main')];
  const locked = KN.assignRoom(st3, 'h1', 'r1');
  assert(!locked.ok && locked.reason.includes('Lv.5'), '门未 Lv.5 不能分配到重要房间');
  // 自动分房：default room main，超员进 common
  const st4 = fresh(104);
  st4.door.level = 5;
  KN.ensureRooms(st4);
  for (let i = 0; i < 6; i++) st4.house.humans.push(human('c' + i, 'main'));
  const nr = KN.autoRoom(st4, false);
  assert(nr === 'r1', '主宿舍满后自动分到重要房间 A');
}

/* ---------- 同房优先夜杀 ---------- */
{
  const st = fresh(201);
  st.door.level = 5; // 保护已生效
  st.house.humans = [human('p1', 'main'), human('p2', 'main'), human('c1', 'common')];
  KN.ensureRooms(st);
  const rec = armImpostor(st, 'common');
  const info = KN.pickKillVictim(st, rec);
  assert(info.victim && info.sameRoom && info.victim.room === 'common' && info.victim.id === 'c1',
    '伪人在普通隔间时优先攻击同房间人类');
  // 普通隔间无人 -> 打未保护里的；这里仅剩受保护的人时应为 null
  st.house.humans = [human('p1', 'main'), human('p2', 'main')];
  KN.ensureRooms(st);
  const none = KN.pickKillVictim(st, rec);
  assert(none.victim === null, '只剩受保护房间且无同房目标时夜杀为空');
  // 保护未生效 -> 仍可攻击其他房间
  st.door.level = 4;
  const weak = KN.pickKillVictim(st, rec);
  assert(weak.victim && weak.victim.room === 'main' && weak.sameRoom === false, '门未 Lv.5 时其他房间也会被袭击');
}

/* ---------- 保护生效时夜杀打不到受保护的人 ---------- */
{
  let killedProtected = false;
  let checked = 0;
  for (let seed = 1; seed < 120; seed++) {
    const st = fresh(seed);
    st.door.level = 6;
    st.house.humans = [human('p1', 'main'), human('p2', 'r1')];
    KN.ensureRooms(st);
    armImpostor(st, 'common');
    const ev = KN.midnight(st);
    if (ev.some(e => e.type === 'night_kill')) {
      killedProtected = true;
      break;
    }
    checked++;
  }
  assert(!killedProtected && checked > 0, '伪人在普通隔间、人类均在受保护房间时不会有人被杀');
}

/* ---------- 毒素落点与概率 ---------- */
{
  const st = fresh(301);
  st.door.level = 5;
  st.house.humans = [human('m1', 'main')];
  KN.ensureRooms(st);
  armImpostor(st, 'common');
  let toxinSeed = null;
  for (let seed = 1; seed < 200; seed++) {
    const t = fresh(seed);
    t.door.level = 5;
    t.house.humans = [human('m1', 'main'), human('c1', 'common')];
    KN.ensureRooms(t);
    armImpostor(t, 'common');
    KN.midnight(t);
    if (t.house.toxin) { toxinSeed = t; break; }
  }
  assert(!!toxinSeed, '存在触发毒素的种子');
  assert(toxinSeed.house.toxin.affected === 1, '毒素只影响未受保护房间的住户');
  const t0 = fresh(77);
  t0.door.level = 4;
  t0.house.humans = [human('m1', 'main'), human('m2', 'r1')];
  KN.ensureRooms(t0);
  armImpostor(t0, 'common');
  assert(KN.toxinChance(t0) === 0.45, '无照明/医务室时毒素概率 0.45');
  t0.facilities.lighting = true;
  assert(Math.abs(KN.toxinChance(t0) - 0.3) < 1e-9, '照明降低毒素概率 0.15');
  t0.facilities.clinic = true;
  assert(Math.abs(KN.toxinChance(t0) - 0.2) < 1e-9, '医务室再降 0.10');
  t0.house.humans[0].assignment = 'clinic';
  assert(Math.abs(KN.toxinChance(t0) - 0.15) < 1e-9, '医护值守再降 0.05');
}

/* ---------- 夜杀概率受同房/毒素/医护影响 ---------- */
{
  const st = fresh(401);
  st.door.level = 4;
  st.house.humans = [human('m1', 'main')];
  KN.ensureRooms(st);
  const base = KN.toxinKillChance(st, { sameRoom: false });
  const same = KN.toxinKillChance(st, { sameRoom: true });
  assert(base === 0.25 && same === 0.4, '同房夜杀概率比跨房高 0.15');
  st.facilities.clinic = true;
  const clinic = KN.toxinKillChance(st, { sameRoom: false });
  assert(Math.abs(clinic - 0.10) < 1e-9, '有医务室时跨房夜杀概率下降');
  st.house.humans[0].assignment = 'clinic';
  const nurse = KN.toxinKillChance(st, { sameRoom: false });
  assert(nurse < clinic, '护士值守进一步降低夜杀概率');
}

/* ---------- 完整夜半：同房受害者与事故记录 ---------- */
{
  let found = null;
  for (let seed = 1; seed < 300 && !found; seed++) {
    const st = fresh(seed);
    st.door.level = 4;
    st.house.humans = [human('m1', 'main'), human('c1', 'common')];
    KN.ensureRooms(st);
    st.house.humans.forEach(h => { h.room = h.id === 'c1' ? 'common' : 'main'; });
    armImpostor(st, 'common');
    const ev = KN.midnight(st);
    const inc = st.house.incidents.find(i => i.type === 'night_kill');
    if (inc) found = { ev, inc };
  }
  assert(!!found, '同房夜杀可复现');
  if (found) {
    assert(found.inc.room === 'common' && found.inc.sameRoom === true, '同房夜杀记录房间与同房标记');
    assert(/同房间/.test(found.ev.find(e => e.type === 'night_kill').text), '夜杀文案说明同房间优先');
  }
}

/* ---------- 结算汇总 ---------- */
{
  const st = fresh(501);
  st.door.level = 5;
  st.house.humans = [human('m1', 'main'), human('c1', 'common')];
  KN.ensureRooms(st);
  const sum = KN.roomSummary(st);
  assert(sum.protectionActive && sum.protectedHumans === 1 && sum.vulnerableHumans === 1 && sum.importantUnlocked === 2,
    '结算房间汇总统计受保护/未受保护人数');
  const s = KN.completeNight(st, []);
  assert(s.rooms && s.rooms.protectedHumans === 1, 'completeNight 结转房间汇总');
}

if (bad) {
  console.log('✗ rooms: ' + bad + ' 条断言失败');
  process.exit(1);
}
console.log('✓ rooms 断言全部通过');
