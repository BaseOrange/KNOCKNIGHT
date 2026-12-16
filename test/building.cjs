/* M5 第四切片：建筑楼层、按层容量、迁移与分楼层防御 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));
const D = KN.D;

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function fresh(seed) {
  const st = KN.createRun(seed || 20261216);
  st.phase = 'settle';
  st.visitors = [];
  st.vi = 0;
  return st;
}

/* ---------- 配置与旧存档迁移 ---------- */
{
  const st = fresh(1);
  assert(D.BUILDING && D.BUILDING.floors.length === 3, '建筑定义三层');
  assert(D.BUILDING.floors[1].unlockNight === 10 && D.BUILDING.floors[1].cost === 120, '二层第 10 夜解锁、120 金币');
  assert(D.BUILDING.floors[2].unlockNight === 26 && D.BUILDING.floors[2].cost === 300, '三层第 26 夜解锁、300 金币');
  assert(st.building.unlocked === 1 && st.building.current === 1, '初始单层建筑');
  assert(st.beds.perFloor === 4 && st.beds.capacity === 4, '初始每层 4 床、总容量 4');

  const old = fresh(2);
  delete old.building;
  delete old.beds.perFloor;
  old.beds.level = 1;
  old.beds.capacity = 4;
  delete old.house.humans[0].floor;
  delete old.house.humans[0].room;
  KN.ensureBuilding(old);
  assert(old.building && old.building.unlocked === 1 && old.building.current === 1, '旧存档自动迁移为单层建筑');
  assert(old.house.humans[0].floor === 1, '旧住户自动归入一层');
  assert(old.beds.perFloor === 4 && old.beds.capacity === 4, '旧存档床位迁移后一致');
}

/* ---------- 解锁条件、费用与容量提升 ---------- */
{
  const st = fresh(3);
  st.night = 8;
  st.gold = 1000;
  const locked = KN.buy(st, 'floor');
  assert(!locked.ok && locked.reason.includes('第 10 夜解锁二层'), '夜数不足无法解锁二层');
  assert(st.building.unlocked === 1 && st.gold === 1000, '失败不扣费');

  st.night = 9;
  const up2 = KN.buy(st, 'floor');
  assert(up2.ok && st.building.unlocked === 2 && st.building.current === 2, '第 10 夜前晨间可解锁并进入二层');
  assert(st.gold === 880, '二层扣除 120 金币');
  assert(KN.floorBedCapacity(st) === 4 && st.beds.capacity === 8, '开放两层后总容量翻倍到 8');
  const sum2 = KN.buildingSummary(st);
  assert(sum2.floors.filter(f => f.unlocked).length === 2 && sum2.current === 2, '建筑摘要显示两层已开放');
  assert(sum2.next && sum2.next.floor === 3 && sum2.next.locked, '摘要显示三层未解锁');

  st.gold = 400;
  const locked3 = KN.buy(st, 'floor');
  assert(!locked3.ok && locked3.reason.includes('第 26 夜解锁三层'), '夜数不足无法解锁三层');
  st.night = 25;
  const up3 = KN.buy(st, 'floor');
  assert(up3.ok && st.building.unlocked === 3 && st.gold === 100, '第 26 夜前晨间解锁三层并扣 300 金币');
  assert(st.beds.capacity === 12, '开放三层后总容量 12');
  const max = KN.buy(st, 'floor');
  assert(!max.ok && max.reason.includes('最高'), '三层后不能继续升级');
}

/* ---------- 楼层切换、招募、迁移与按层床位 ---------- */
{
  const st = fresh(4);
  st.night = 9;
  st.gold = 500;
  const lockedSwitch = KN.switchFloor(st, 2);
  assert(!lockedSwitch.ok && lockedSwitch.reason.includes('第 10 夜解锁二层'), '未解锁楼层不能切换');
  KN.buy(st, 'floor');
  const sw1 = KN.switchFloor(st, 1);
  assert(sw1.ok && st.building.current === 1, '可切换回一层');
  const sw2 = KN.switchFloor(st, 2);
  assert(sw2.ok && st.building.current === 2, '可切换到二层');

  const cand = st.recruits[0];
  st.gold = 200;
  const rec = KN.recruit(st, cand.id);
  assert(rec.ok && rec.human.floor === 2, '招募到当前楼层二层');
  assert(KN.floorCount(st, 2) === 1 && KN.floorCount(st, 1) === 1, '各楼层人数独立统计');

  const extra = ['f2a', 'f2b', 'f2c'].map((id, i) => ({
    id, name: '二层住户' + i, tag: '投奔者', loyalty: 100, assignment: 'idle', level: 1,
    profession: '住户', trait: '普通', specialty: '', room: 'main', floor: 2
  }));
  st.house.humans.push(...extra);
  const full = KN.recruit(st, st.recruits[1].id);
  assert(!full.ok && full.reason.includes('床位'), '当前楼层满员时拒绝招募');
  KN.switchFloor(st, 1);
  const rec1 = KN.recruit(st, st.recruits[1].id);
  assert(rec1.ok && rec1.human.floor === 1, '切回一层后可在空位楼层招募');
  const rec1Human = st.house.humans.find(h => h.name === st.recruits[1].name);
  const out = KN.moveHumanFloor(st, 'f2a', 1);
  assert(out.ok, '可把二层住户迁回空位楼层以腾出床位');

  st.phase = 'night';
  const notDay = KN.moveHumanFloor(st, 'h1', 2);
  assert(!notDay.ok && notDay.reason.includes('天亮后'), '夜晚不能迁移住户');
  st.phase = 'settle';
  const same = KN.moveHumanFloor(st, 'h1', 1);
  assert(!same.ok, '不能把住户迁移到原楼层');
  const moved = KN.moveHumanFloor(st, 'h1', 2);
  assert(moved.ok && st.house.humans.find(h => h.id === 'h1').floor === 2, '白天可把住户迁移到新楼层');
  assert(st.house.humans.find(h => h.id === 'h1').room, '迁移后自动安排房间');
  const fullMove = KN.moveHumanFloor(st, rec1Human.id, 2);
  assert(!fullMove.ok && fullMove.reason.includes('床位'), '目标楼层满员时迁移失败');
}

/* ---------- 容量溢出、床位升级与房间按层生效 ---------- */
{
  const st = fresh(5);
  for (let i = 0; i < 4; i++) {
    st.house.humans.push({
      id: 'fill' + i, name: '住户' + i, tag: '住户', loyalty: 100, assignment: 'idle', level: 1,
      profession: '住户', trait: '普通', specialty: '', room: 'main', floor: 1
    });
  }
  assert(KN.floorCount(st, 1) === 5 && KN.overCapacity(st), '单层超员可被检测');
  st.gold = 100;
  const bed = KN.buy(st, 'beds');
  assert(bed.ok && st.beds.perFloor === 8 && st.beds.capacity === 8, '升级床位后每层容量提升');
  assert(!KN.overCapacity(st), '升级后解除超员');

  const st2 = fresh(6);
  st2.building.unlocked = 2;
  st2.door.level = 5;
  st2.house.humans = [
    { id: 'a', name: 'A', room: 'main', floor: 1 },
    { id: 'b', name: 'B', room: 'main', floor: 2 }
  ];
  assert(KN.roomCount(st2, 'main', false, 1) === 1 && KN.roomCount(st2, 'main', false, 2) === 1, '房间人数按楼层统计');
  assert(KN.roomProtected(st2, 'main', 1) && KN.roomProtected(st2, 'main', 2), '同房保护规则按层应用');
}

/* ---------- 夜杀同层优先与非跨层兜底 ---------- */
{
  const st = fresh(7);
  st.building.unlocked = 2;
  st.door.level = 5;
  st.house.humans = [
    { id: 'a', name: 'A', room: 'common', floor: 1 },
    { id: 'b', name: 'B', room: 'main', floor: 2 }
  ];
  const rec = { id: 'i1', floor: 2, room: 'common', killed: false };
  const safe = KN.pickKillVictim(st, rec);
  assert(!safe.victim && safe.floor === 2, '二层同层目标受保护时不跨层杀一层住户');
  st.house.humans[1].room = 'common';
  const hit = KN.pickKillVictim(st, rec);
  assert(hit.victim && hit.victim.id === 'b' && hit.floor === 2, '同层无保护房间可被夜杀');
  st.door.level = 1;
  const sameRoom = KN.pickKillVictim(st, { floor: 2, room: 'common' });
  assert(sameRoom.victim && sameRoom.sameRoom, '同房间优先击杀');
}

/* ---------- 分楼层炮塔、战斗加成与弹药 ---------- */
{
  const st = fresh(8);
  st.night = 10;
  st.building.unlocked = 2;
  st.building.current = 1;
  st.facilities.combat = true;
  KN.ensureBuilding(st);
  st.turrets = [
    { id: 't1', level: 1, ammo: 9, floor: 1 },
    { id: 't2', level: 1, ammo: 9, floor: 1 },
    { id: 't3', level: 1, ammo: 9, floor: 2 }
  ];
  st.house.humans = [
    { id: 'g1', name: '守卫', room: 'main', floor: 1, assignment: 'combat', level: 1, specialty: 'combat' },
    { id: 'h1', name: '闲人', room: 'main', floor: 2, assignment: 'idle', level: 1, specialty: 'combat' }
  ];
  assert(KN.floorTurretCount(st, 1) === 2 && KN.floorTurretCount(st, 2) === 1, '炮塔数量按楼层统计');
  assert(KN.combatBonus(st, 1) > KN.combatBonus(st, 2), '战斗岗位加成按层生效');
  st.house.impostorList = [
    { floor: 1, killed: false }, { floor: 1, killed: false }, { floor: 2, killed: false }
  ];
  st.house.impostors = 3;
  const b = KN.resolveDefense(st);
  assert(b.floors.length === 2, '夜战按楼层分组');
  const f1 = b.floors.find(x => x.floor === 1);
  const f2 = b.floors.find(x => x.floor === 2);
  assert(f1 && f2 && f1.impostors === 2 && f2.impostors === 1, '各层伪人数量正确');
  assert(f1.turrets === 2 && f2.turrets === 1, '各层调用本层炮塔');
  assert(b.ammoBefore === 27 && b.ammoAfter === 21 && b.shots === 6, '夜战弹药按每层炮塔消耗');
  assert(b.killed === 3 && b.held && b.damage === 42, '分楼层炮塔完成全部击退');
  st.turrets.forEach(t => { t.ammo = 9; });
  st.house.humans[0].assignment = 'idle';
  const f2Only = KN.resolveDefense(st, 1, 2);
  assert(f2Only.floors.length === 1 && f2Only.turrets === 1, '可指定楼层单独结算防御');
}

if (bad) {
  console.log(`building: ${bad} FAIL`);
  process.exit(1);
}
console.log('✓ building 断言全部通过');
