/* KNOCKNIGHT · 规则核心（纯逻辑，无 DOM，可在 Node 里跑模拟）
 * 对外：KN.createRun / startNight / observe / ask / decide / nextVisitor / finishNight / buy / repair / nextNight
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.KN = factory(root.KNDATA);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  const F = {};
  D.FEATURES.forEach(f => { F[f.id] = f; });
  const PALE = D.PALE_MAN || {
    durationMs: 30000,
    revisitDelayNights: 3,
    revisitNeed: 2,
    prompt: '神秘访客抵达。请在 30 秒内开门迎接。',
    question: '您的房子里面，有除了您以外的人吗？',
    options: [
      { id: 'yes', label: '有。屋里还有别人。' },
      { id: 'no', label: '没有。只有我一个。' },
      { id: 'silence', label: '沉默，不回答。' }
    ]
  };
  const ENTITY = D.ENTITY || {
    minImpostors: 2,
    maxMistakes: 1,
    title: '凌晨三点 · 它们坐起来了',
    intro: '床板同时发出一声轻响。屋里有两个东西坐了起来，脖子转动的角度不像人。',
    successText: '屋里重新安静下来。',
    failureText: '你认错了人。真正的伪人从你背后站了起来。'
  };
  const ROOMS = D.ROOMS || [
    { id: 'main', name: '主宿舍', capacity: 5, protected: true, fixed: true, desc: '' },
    { id: 'r1', name: '重要房间 A', capacity: 5, protected: true, important: true, unlockDoorLevel: 5, desc: '' },
    { id: 'r2', name: '重要房间 B', capacity: 5, protected: true, important: true, unlockDoorLevel: 5, desc: '' },
    { id: 'common', name: '普通隔间', capacity: null, protected: false, desc: '' }
  ];
  const ROOM_RULES = D.ROOM_RULES || { maxImportant: 2, protectCapacity: 5, unlockDoorLevel: 5 };
  const TOXIN = D.TOXIN || {
    baseChance: 0.45, lightingReduction: 0.15, clinicReduction: 0.10,
    minChance: 0.10, unprotectedKillBonus: 0.15
  };
  const BUILDING = D.BUILDING || {
    floors: [{ floor: 1, name: '一层', cost: 0, unlockNight: 1, basis: '初始楼层' }]
  };
  const EXPLORATION = D.EXPLORATION || { teamMax: 2, maps: [] };
  const GROUP = D.OWNER_GROUP || {
    name: 'C区房主群', openNight: 3, maxHistory: 48, feedPerNight: 4, intelCap: 2,
    filters: [{ id: 'all', name: '全部' }], pool: []
  };
  const OFFICIAL = D.OFFICIAL_RAID || {
    night: 8, title: '除伪部队 · 突查', speaker: '灰雨披领队',
    intro: '天刚亮，除伪部队敲响了门。',
    detail: '按新鉴别法，伪人是不会生病的。他们要带一名住户下楼做筛查。',
    cooperateImpGold: 10, cooperateImpRep: 3, cooperateHumanRep: 1,
    bribeGold: 15, bribeRep: -1, refuseRep: -5, refuseDoor: 10
  };
  const RES = D.RESISTANCE || {
    channel: '9527', contactNight: 9, convoyNight: 12, radioCost: 60, radioAlertBonus: 1,
    contact: {}, contactActions: {}, radio: {}, convoy: {}, convoyActions: {}
  };
  const COMMUNE = D.COMMUNE || {
    name: '燧明幸存者公社', foundingNight: 10, followupNight: 13,
    founding: {}, foundingActions: {}, followup: {}, followupActions: {}, fates: {}
  };
  const FRONT = D.UNITED_FRONT || {
    name: '房主统一阵线', firstNight: 15, secondNight: 18, pactAlertBonus: 1,
    contact: {}, contactActions: {}, second: {}, secondActions: {}, relations: {}
  };
  const NH = D.NEW_HUMANS || {
    name: '新人类 / 旧人类', firstNight: 20, secondNight: 23, reckoningNight: 26,
    dailyFood: 1, dailyRep: -1, contact: {}, contactActions: {}, second: {},
    secondActions: {}, reckoning: {}, reckoningActions: {}, stances: {}
  };

  /* ------------------------------------------------------------------ 随机 */
  function rnd(st) {
    st.rng = (st.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(st.rng ^ (st.rng >>> 15), 1 | st.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (st, arr) => arr[Math.floor(rnd(st) * arr.length)];
  const chance = (st, p) => rnd(st) < p;
  const randInt = (st, a, b) => a + Math.floor(rnd(st) * (b - a + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* -------------------------------------------------------------- 幸存者 */
  function nextHumanId(st) {
    st.nextHumanId = (st.nextHumanId || 1) + 1;
    return 'h' + st.nextHumanId;
  }

  function normalizeHuman(st, h) {
    if (!h.id) h.id = nextHumanId(st);
    if (!h.assignment) h.assignment = 'idle';
    if (h.level == null) h.level = 1;
    if (h.profession == null) h.profession = h.survivorType || (h.canon ? '原著同伴' : '住户');
    if (h.trait == null) h.trait = h.canon ? '原著同伴' : '普通人';
    if (h.specialty === undefined) h.specialty = h.job === 'doctor' ? 'clinic' : '';
    if (!h.room) h.room = 'main';
    if (!h.floor) h.floor = (st.building && st.building.current) || 1;
    if (typeof h.hurt !== 'number' || h.hurt < 0) h.hurt = 0;
    if (h.away === undefined) h.away = false;
    return h;
  }

  function ensureHumans(st) {
    ensureBuilding(st);
    if (!st.facilities) st.facilities = {};
    if (st.facilities.workshop === undefined) st.facilities.workshop = false;
    if (!st.house) st.house = { humans: [], impostors: 0, killed: 0 };
    if (!Array.isArray(st.house.humans)) st.house.humans = [];
    ensureImpostors(st);
    ensureRooms(st);
    if (!Array.isArray(st.recruits)) st.recruits = makeRecruitOffer(st);
    st.house.humans.forEach(h => normalizeHuman(st, h));
    ensureDefense(st);
    return st.house.humans;
  }

  function presentHumans(st) {
    if (!st || !st.house || !Array.isArray(st.house.humans)) return [];
    return st.house.humans.filter(h => !h.away);
  }

  /* M3：记录已进屋的隐藏伪人；旧测试/旧存档只有数字时继续走原逻辑。 */
  function ensureImpostors(st) {
    ensureBuilding(st);
    if (!st.house) st.house = { humans: [], impostors: 0, killed: 0 };
    if (!Array.isArray(st.house.impostorList)) st.house.impostorList = [];
    if (!Array.isArray(st.house.incidents)) st.house.incidents = [];
    if (typeof st.house.impostors !== 'number') st.house.impostors = st.house.impostorList.length;
    if (st.house.impostorList.length > st.house.impostors) st.house.impostors = st.house.impostorList.length;
    if (typeof st.nextImpostorId !== 'number') st.nextImpostorId = st.house.impostorList.length + 1;
    return st.house.impostorList;
  }

  /* M3 第二切片：房间与毒素 */
  function roomDef(id) {
    return ROOMS.find(r => r.id === id) || null;
  }

  function roomUnlocked(st, roomId) {
    const room = roomDef(roomId);
    if (!room) return false;
    if (!room.unlockDoorLevel) return true;
    return (st.door && st.door.level || 1) >= room.unlockDoorLevel;
  }

  function protectionActive(st) {
    return (st.door && st.door.level || 1) >= (ROOM_RULES.unlockDoorLevel || 5);
  }

  function roomProtected(st, roomId) {
    if (!protectionActive(st)) return false;
    const room = roomDef(roomId);
    return !!(room && room.protected);
  }

  function ensureRooms(st) {
    ensureBuilding(st);
    if (!st.house) st.house = { humans: [], impostors: 0, killed: 0 };
    if (!Array.isArray(st.house.humans)) st.house.humans = [];
    ensureImpostors(st);
    st.house.humans.forEach(h => {
      if (!h.room || !roomDef(h.room)) h.room = 'main';
    });
    st.house.impostorList.forEach(r => {
      if (!r.room || !roomDef(r.room)) r.room = 'common';
    });
    if (st.house.toxin === undefined) st.house.toxin = null;
    return st.house;
  }

  function roomCount(st, roomId, includeImpostors, floorNo) {
    if (!st.house) return 0;
    const b = ensureBuilding(st);
    const f = floorNo == null ? b.current : clamp(Math.floor(Number(floorNo) || 1), 1, b.unlocked);
    let n = (st.house.humans || []).filter(h => (h.floor || 1) === f && (h.room || 'main') === roomId).length;
    if (includeImpostors) {
      n += (st.house.impostorList || []).filter(r => !r.killed && (r.floor || 1) === f && r.room === roomId).length;
    }
    return n;
  }

  function autoRoom(st, includeImpostors, floorNo) {
    const b = ensureBuilding(st);
    const f = floorNo == null ? b.current : clamp(Math.floor(Number(floorNo) || 1), 1, b.unlocked);
    for (const id of ['main', 'r1', 'r2']) {
      if (!roomUnlocked(st, id)) continue;
      const room = roomDef(id);
      const cap = room && room.capacity != null ? room.capacity : ROOM_RULES.protectCapacity;
      if (roomCount(st, id, !!includeImpostors, f) < cap) return id;
    }
    return 'common';
  }

  function assignRoom(st, humanId, roomId) {
    if (st.phase !== 'settle') return { ok: false, reason: '天亮后才能安排房间' };
    ensureHumans(st);
    const h = st.house.humans.find(x => x.id === humanId);
    if (!h) return { ok: false, reason: '找不到这名住户' };
    if (h.away) return { ok: false, reason: `${h.name}正在夜间探索，天亮前不能换房间` };
    const room = roomDef(roomId);
    if (!room) return { ok: false, reason: '没有这个房间' };
    if (!roomUnlocked(st, roomId)) return { ok: false, reason: `门耐久升到 Lv.${room.unlockDoorLevel || 5} 后解锁` };
    const hFloor = h.floor || 1;
    if (room.capacity != null && h.room !== roomId) {
      const used = st.house.humans.filter(x => x !== h && (x.floor || 1) === hFloor && x.room === roomId).length;
      if (used >= room.capacity) return { ok: false, reason: `${room.name}已住满` };
    }
    h.room = roomId;
    track(st, 'assign_room', { human: h.name, room: roomId });
    return { ok: true, human: h, room, text: `${h.name} 被安排到${room.name}。` };
  }

  function roomSummary(st) {
    ensureRooms(st);
    const b = ensureBuilding(st);
    const active = protectionActive(st);
    const protectedHumans = st.house.humans.filter(h => roomProtected(st, h.room)).length;
    const importantUnlocked = ROOMS.filter(r => r.important && roomUnlocked(st, r.id)).length;
    const floorHumans = st.house.humans.filter(h => (h.floor || 1) === b.current);
    return {
      protectionActive: active,
      importantUnlocked,
      protectedHumans,
      vulnerableHumans: st.house.humans.length - protectedHumans,
      floorProtected: floorHumans.filter(h => roomProtected(st, h.room)).length,
      floorHumans: floorHumans.length,
      floor: b.current,
      toxin: st.house.toxin || null
    };
  }

  /* -------------------------------------------------------- M5 建筑与楼层 */
  function floorList() {
    return (BUILDING.floors || []).slice().sort((a, b) => a.floor - b.floor);
  }

  function floorDef(floorNo) {
    const n = Number(floorNo);
    return floorList().find(f => f.floor === n) || null;
  }

  function bedDefFor(st) {
    const level = st && st.beds ? st.beds.level : 1;
    return (D.BEDS || []).find(b => b.level === level) || (D.BEDS && D.BEDS[0]) || { level: 1, capacity: 4 };
  }

  function floorBedCapacity(st) {
    return bedDefFor(st).capacity;
  }

  function ensureBuilding(st) {
    if (!st.building || typeof st.building !== 'object') st.building = { unlocked: 1, current: 1 };
    const defs = floorList();
    const maxFloor = defs.length ? defs[defs.length - 1].floor : 1;
    const unlocked = clamp(Math.floor(Number(st.building.unlocked) || 1), 1, maxFloor);
    const current = clamp(Math.floor(Number(st.building.current) || 1), 1, unlocked);
    st.building.unlocked = unlocked;
    st.building.current = current;
    if (!st.house) st.house = { humans: [], impostors: 0, killed: 0 };
    if (Array.isArray(st.house.humans)) {
      st.house.humans.forEach(h => {
        h.floor = clamp(Math.floor(Number(h.floor) || 1), 1, unlocked);
      });
    }
    if (Array.isArray(st.house.impostorList)) {
      st.house.impostorList.forEach(r => {
        r.floor = clamp(Math.floor(Number(r.floor) || 1), 1, unlocked);
      });
    }
    if (Array.isArray(st.turrets)) {
      st.turrets.forEach(t => {
        t.floor = clamp(Math.floor(Number(t.floor) || 1), 1, unlocked);
      });
    }
    if (!st.beds) st.beds = { level: 1, capacity: 4 };
    st.beds.perFloor = floorBedCapacity(st);
    st.beds.capacity = st.beds.perFloor * unlocked;
    return st.building;
  }

  function currentFloor(st) {
    return ensureBuilding(st).current;
  }

  function floorUnlocked(st, floorNo) {
    const b = ensureBuilding(st);
    const n = Math.floor(Number(floorNo));
    return Number.isFinite(n) && n >= 1 && n <= b.unlocked;
  }

  function nextFloorDef(st) {
    const b = ensureBuilding(st);
    return floorList().find(f => f.floor === b.unlocked + 1) || null;
  }

  function switchFloor(st, floorNo) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '天亮后才能切换楼层' };
    const b = ensureBuilding(st);
    const n = Math.floor(Number(floorNo));
    const fd = floorDef(n);
    if (!fd) return { ok: false, reason: '没有这一层' };
    if (n > b.unlocked) return { ok: false, reason: `第 ${fd.unlockNight} 夜解锁${fd.name}` };
    const from = b.current;
    b.current = n;
    track(st, 'floor_switch', { from, to: n });
    return { ok: true, floor: n, name: fd.name, text: `当前查看：${fd.name}。` };
  }

  function floorCount(st, floorNo) {
    const b = ensureBuilding(st);
    const n = floorNo == null ? b.current : Math.floor(Number(floorNo));
    return (st.house.humans || []).filter(h => (h.floor || 1) === n).length;
  }

  function floorImpostorCount(st, floorNo) {
    const b = ensureBuilding(st);
    const n = floorNo == null ? b.current : Math.floor(Number(floorNo));
    return (st.house.impostorList || []).filter(r => !r.killed && (r.floor || 1) === n).length;
  }

  function floorTurretCount(st, floorNo) {
    const b = ensureBuilding(st);
    const n = floorNo == null ? b.current : Math.floor(Number(floorNo));
    return (st.turrets || []).filter(t => (t.floor || 1) === n).length;
  }

  function turretCapacity(st) {
    const b = ensureBuilding(st);
    return (TURRET.maxCount || 0) * b.unlocked;
  }

  function overCapacity(st) {
    ensureBuilding(st);
    const per = floorBedCapacity(st);
    const counts = {};
    (st.house.humans || []).forEach(h => {
      const f = h.floor || 1;
      counts[f] = (counts[f] || 0) + 1;
    });
    return Object.keys(counts).some(f => counts[f] > per);
  }

  function buildingSummary(st) {
    const b = ensureBuilding(st);
    const per = floorBedCapacity(st);
    const next = nextFloorDef(st);
    const floors = floorList().map(fd => ({
      ...fd,
      unlocked: fd.floor <= b.unlocked,
      active: fd.floor === b.current,
      humans: floorCount(st, fd.floor),
      capacity: per,
      impostors: floorImpostorCount(st, fd.floor),
      turrets: floorTurretCount(st, fd.floor),
      turretCapacity: TURRET.maxCount || 0
    }));
    return {
      unlocked: b.unlocked,
      current: b.current,
      currentName: (floorDef(b.current) || {}).name || '',
      perFloor: per,
      capacity: per * b.unlocked,
      humans: st.house.humans.length,
      currentHumans: floorCount(st, b.current),
      currentImpostors: floorImpostorCount(st, b.current),
      currentTurrets: floorTurretCount(st, b.current),
      turretCapacity: TURRET.maxCount || 0,
      turretTotalCapacity: turretCapacity(st),
      floors,
      next: next ? {
        floor: next.floor, name: next.name, cost: next.cost,
        unlockNight: next.unlockNight, locked: (st.night + 1) < next.unlockNight,
        canAfford: st.gold >= next.cost
      } : null
    };
  }

  function moveHumanFloor(st, humanId, floorNo) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '天亮后才能迁移住户' };
    ensureHumans(st);
    const b = ensureBuilding(st);
    const n = Math.floor(Number(floorNo));
    const fd = floorDef(n);
    if (!fd) return { ok: false, reason: '没有这一层' };
    if (n > b.unlocked) return { ok: false, reason: `第 ${fd.unlockNight} 夜解锁${fd.name}` };
    const h = st.house.humans.find(x => x.id === humanId);
    if (!h) return { ok: false, reason: '找不到这名住户' };
    if (h.away) return { ok: false, reason: `${h.name}正在夜间探索，天亮前不能迁移楼层` };
    const from = h.floor || 1;
    if (from === n) return { ok: false, reason: `${h.name}已经住在${fd.name}` };
    const targetCount = st.house.humans.filter(x => x !== h && (x.floor || 1) === n).length;
    if (targetCount >= floorBedCapacity(st)) return { ok: false, reason: `${fd.name}没有空床位` };
    let roomId = h.room || 'main';
    const room = roomDef(roomId);
    if (!room || !roomUnlocked(st, roomId)) {
      roomId = autoRoom(st, false, n);
    } else if (room.capacity != null) {
      const used = st.house.humans.filter(x => x !== h && (x.floor || 1) === n && x.room === roomId).length;
      if (used >= room.capacity) roomId = autoRoom(st, false, n);
    }
    h.floor = n;
    h.room = roomId;
    if (!st.house.impostorList) ensureRooms(st);
    track(st, 'floor_move', { human: h.name, from, to: n, room: roomId });
    return {
      ok: true, human: h, name: fd.name, floor: n, room: roomId,
      roomName: (roomDef(roomId) || {}).name || '',
      text: `${h.name} 搬到了${fd.name}。`
    };
  }

  /* -------------------------------------------------------------- 防御状态 */
  const TURRET = D.TURRETS || {
    maxCount: 2, unlockNight: 6, buildCost: 60, upgradeCost: 60, enemyHp: 12,
    combatJobBonus: 2, combatSpecialtyBonus: 2, combatLevelBonus: 1,
    ammoLabel: '弹药', ammoPack: 12, ammoPackCost: 5,
    searchlightDamageBonus: 2, searchlightBreachReduction: 2,
    levels: [
      { level: 1, name: '弓箭塔', unlockNight: 6, upgradeCost: 0, damage: 5, shots: 3, ammoMax: 9, desc: '' },
      { level: 2, name: '加固弓箭塔', unlockNight: 6, upgradeCost: 60, damage: 8, shots: 4, ammoMax: 12, desc: '' },
      { level: 3, name: '步枪炮塔', unlockNight: 10, upgradeCost: 120, damage: 14, shots: 6, ammoMax: 24, desc: '' },
      { level: 4, name: '机枪炮塔', unlockNight: 16, upgradeCost: 220, damage: 9, shots: 18, ammoMax: 72, desc: '' },
      { level: 5, name: '三星弓箭塔', unlockNight: 24, upgradeCost: 320, damage: 20, shots: 10, ammoMax: 50, desc: '' }
    ]
  };

  function turretLevel(t) {
    const level = Math.max(1, Math.min(TURRET.levels.length, (t && t.level) || 1));
    return TURRET.levels[level - 1] || TURRET.levels[0];
  }

  function ensureDefense(st) {
    if (!st.facilities) st.facilities = {};
    if (st.facilities.combat === undefined) st.facilities.combat = false;
    if (st.facilities.searchlight === undefined) st.facilities.searchlight = false;
    if (!Array.isArray(st.turrets)) st.turrets = [];
    st.turrets = st.turrets.map(t => t || {});
    const building = ensureBuilding(st);
    st.turrets = st.turrets.slice(0, (TURRET.maxCount || 0) * building.unlocked);
    st.turrets.forEach((t, i) => {
      const level = Math.max(1, Math.min(TURRET.levels.length, (t && t.level) || 1));
      const lv = TURRET.levels[level - 1];
      const ammo = Number.isFinite(t && t.ammo) ? t.ammo : lv.ammoMax;
      const x = st.turrets[i];
      if (!x.id) x.id = 't' + (i + 1);
      x.level = level;
      x.ammo = clamp(ammo, 0, lv.ammoMax);
      x.floor = clamp(Math.floor(Number(x.floor) || 1), 1, building.unlocked);
    });
    if (typeof st.turretNextId !== 'number') st.turretNextId = st.turrets.length + 1;
    if (st.battle === undefined) st.battle = null;
    ensureBuilding(st);
    return st.turrets;
  }

  function searchlightActive(st) {
    return !!(st && st.facilities && st.facilities.searchlight);
  }

  function turretTotalAmmo(st) {
    return ensureDefense(st).reduce((n, t) => n + (t.ammo || 0), 0);
  }

  function addTurretAmmo(st, amount) {
    let left = Math.max(0, Math.floor(Number(amount) || 0));
    let added = 0;
    for (const t of ensureDefense(st)) {
      if (left <= 0) break;
      const max = turretLevel(t).ammoMax;
      const take = Math.min(left, Math.max(0, max - (t.ammo || 0)));
      if (take > 0) {
        t.ammo = (t.ammo || 0) + take;
        added += take;
        left -= take;
      }
    }
    return added;
  }

  function combatBonus(st, floorNo) {
    ensureHumans(st);
    let guards = (st.house.humans || []).filter(h => h.assignment === 'combat');
    if (floorNo != null) guards = guards.filter(h => (h.floor || 1) === floorNo);
    if (!guards.length) return 0;
    let bonus = TURRET.combatJobBonus || 0;
    if (guards.some(h => h.specialty === 'combat')) bonus += TURRET.combatSpecialtyBonus || 0;
    if (guards.some(h => (h.level || 1) >= 2)) bonus += TURRET.combatLevelBonus || 0;
    return bonus;
  }

  function turretUpgradeInfo(st) {
    const turrets = ensureDefense(st);
    let locked = null;
    for (const t of turrets) {
      if (t.level >= TURRET.levels.length) continue;
      const next = TURRET.levels[t.level];
      if (!next) continue;
      const unlock = next.unlockNight || TURRET.unlockNight;
      const cost = next.upgradeCost != null ? next.upgradeCost : TURRET.upgradeCost;
      const info = { turret: t, next, cost, unlockNight: unlock, locked: (st.night + 1) < unlock };
      if (!info.locked) return info;
      if (!locked) locked = info;
    }
    return locked;
  }

  function consumeTurretMaintenance(st) {
    const turrets = ensureDefense(st);
    let used = 0;
    turrets.forEach(t => {
      if (t.ammo > 0) {
        t.ammo -= 1;
        used += 1;
      }
    });
    return used;
  }

  function resolveFloorDefense(st, floorNo, imps) {
    const turrets = ensureDefense(st).filter(t => (t.floor || 1) === floorNo);
    imps = Math.max(0, imps || 0);
    const enemyHp = imps * TURRET.enemyHp;
    const bonus = combatBonus(st, floorNo);
    const light = searchlightActive(st);
    const lightBonus = light ? (TURRET.searchlightDamageBonus || 0) : 0;
    const battle = {
      night: st.night,
      floor: floorNo,
      impostors: imps,
      enemyHp,
      turrets: turrets.length,
      bonus,
      searchlight: light,
      lightBonus,
      shots: 0,
      damage: 0,
      killed: 0,
      held: false,
      levels: turrets.map(t => t.level)
    };
    let total = 0;
    turrets.forEach(t => {
      const lv = turretLevel(t);
      const dmg = (lv.damage || 0) + bonus + lightBonus;
      for (let i = 0; i < (lv.shots || 0) && t.ammo > 0 && total < enemyHp; i++) {
        t.ammo -= 1;
        total += dmg;
        battle.shots += 1;
      }
    });
    battle.damage = total;
    battle.killed = Math.min(imps, enemyHp > 0 ? Math.floor(total / TURRET.enemyHp) : 0);
    battle.held = imps > 0 && total >= enemyHp;
    return battle;
  }

  function resolveDefense(st, impostors, floorNo) {
    const allTurrets = ensureDefense(st);
    const ammoBefore = allTurrets.reduce((n, t) => n + (t.ammo || 0), 0);
    const activeRecords = (st.house && st.house.impostorList || []).filter(r => !r.killed);
    let floorBattles = [];

    if (floorNo != null) {
      const f = clamp(Math.floor(Number(floorNo) || 1), 1, ensureBuilding(st).unlocked);
      let imps = impostors == null ? activeRecords.filter(r => (r.floor || 1) === f).length : impostors;
      if (imps === 0 && impostors == null) imps = (st.house.impostors || 0);
      const one = resolveFloorDefense(st, f, imps);
      floorBattles = [one];
    } else {
      const totalImps = Math.max(0, impostors == null ? (st.house.impostors || 0) : impostors);
      const groups = {};
      if (activeRecords.length) {
        activeRecords.forEach(r => {
          const f = r.floor || 1;
          groups[f] = (groups[f] || 0) + 1;
        });
        const leftover = Math.max(0, totalImps - activeRecords.length);
        if (leftover) groups[1] = (groups[1] || 0) + leftover;
        floorBattles = Object.keys(groups).map(Number).sort((a, b) => a - b)
          .filter(f => groups[f] > 0)
          .map(f => resolveFloorDefense(st, f, groups[f]));
      } else if (totalImps > 0) {
        floorBattles = [resolveFloorDefense(st, 1, totalImps)];
      } else {
        const f = ensureBuilding(st).current;
        const turrets = allTurrets.filter(t => (t.floor || 1) === f);
        floorBattles = [{
          night: st.night, floor: f, impostors: 0, enemyHp: 0, turrets: turrets.length,
          bonus: combatBonus(st, f), searchlight: searchlightActive(st),
          lightBonus: searchlightActive(st) ? (TURRET.searchlightDamageBonus || 0) : 0,
          shots: 0, damage: 0, killed: 0, held: false, levels: turrets.map(t => t.level)
        }];
      }
    }

    const totalImps = Math.max(0, impostors == null ? (st.house.impostors || 0) : impostors);
    const battle = {
      night: st.night,
      impostors: totalImps,
      enemyHp: floorBattles.reduce((n, b) => n + b.enemyHp, 0),
      turrets: floorBattles.reduce((n, b) => n + b.turrets, 0),
      bonus: floorBattles.reduce((n, b) => n + b.bonus, 0),
      searchlight: searchlightActive(st),
      lightBonus: floorBattles.length ? floorBattles[0].lightBonus : 0,
      shots: floorBattles.reduce((n, b) => n + b.shots, 0),
      damage: floorBattles.reduce((n, b) => n + b.damage, 0),
      killed: floorBattles.reduce((n, b) => n + b.killed, 0),
      held: floorBattles.length > 0 && floorBattles.every(b => b.held),
      ammoBefore,
      ammoAfter: 0,
      maintenance: 0,
      levels: floorBattles.reduce((arr, b) => arr.concat(b.levels), []),
      floors: floorBattles
    };
    battle.ammoAfter = turretTotalAmmo(st);
    st.battle = battle;
    return battle;
  }

  function makeRecruitOffer(st) {
    const pool = (D.RECRUIT_POOL || []).slice();
    const count = Math.min((D.RECRUIT_RULES && D.RECRUIT_RULES.offerCount) || 3, pool.length);
    const out = [];
    if (!pool.length) return out;
    const start = ((st.seed || 1) >>> 0) % pool.length;
    for (let i = 0; i < count; i++) {
      out.push(Object.assign({}, pool[(start + i) % pool.length], { recruited: false }));
    }
    return out;
  }

  /* -------------------------------------------------------------- 夜配置 */
  function nightConfig(night) {
    const fixed = D.NIGHTS.find(n => n.night === night);
    if (fixed) return { ...fixed };
    const tier = D.TIERS.find(t => night >= t.from && night <= t.to) || D.TIERS[D.TIERS.length - 1];
    const span = tier.to - tier.from || 1;
    const p = clamp((night - tier.from) / span, 0, 1);
    return {
      night,
      visitors: Math.min(6, 4 + Math.floor(night / 12)),
      impostorRate: +(tier.rate[0] + (tier.rate[1] - tier.rate[0]) * p).toFixed(3),
      accuracy: +(tier.acc[0] + (tier.acc[1] - tier.acc[0]) * p).toFixed(3),
      teach: null,
      event: night % 7 === 0 ? 'boss' : null
    };
  }

  /* ---------------------------------------------------------------- 建档 */
  function createRun(seed) {
    const s = (seed == null ? Date.now() : seed) >>> 0;
    const st = {
      seed: s, rng: s, night: 0, phase: 'title',
      gold: D.ECONOMY.start.gold,
      food: D.ECONOMY.start.food,
      reputation: D.ECONOMY.start.reputation,
      house: {
        humans: [{
          id: 'h1', name: '室友·小周', tag: '本屋住户', loyalty: 100,
          assignment: 'idle', level: 1, profession: '住户', trait: '熟悉屋况', specialty: '',
          room: 'main', floor: 1
        }],
        impostors: 0, killed: 0, impostorList: [], incidents: [], toxin: null
      },
      nextHumanId: 1, nextImpostorId: 1,
      recruits: makeRecruitOffer({ seed: s }),
      canonRejected: [],
      canonDead: [],
      door: { level: 1, hp: 10, max: 10 },
      building: { unlocked: 1, current: 1 },
      beds: { level: 1, capacity: 4, perFloor: 4 },
      facilities: { kitchen: false, workshop: false, lighting: false, radio: false, clinic: false, combat: false, searchlight: false },
      turrets: [],
      turretNextId: 1,
      battle: null,
      expedition: null,
      lastExpedition: null,
      officialRaid: null,
      ammo: D.ECONOMY.ammo.shotgunPerNight,
      alert: 3,
      stats: { sheltered: 0, kills: 0, wrongKills: 0, decisions: 0, correct: 0, nightsSurvived: 0, rejected: 0, misjudge: 0, recruits: 0 },
      memorial: [],
      nightCfg: null, broadcast: null, killBoard: null,
      ownerGroup: blankOwnerGroup(),
      resistance: blankResistance(),
      commune: blankCommune(),
      unitedFront: blankUnitedFront(),
      newHumans: blankNewHumans(),
      paleMan: null,
      entity: null,
      visitors: [], vi: 0,
      nightSheltered: 0, nightKilled: 0, nightWrong: 0,
      nightLoss: 0,
      result: null, settle: null, over: null,
      recap: [], log: []
    };
    return st;
  }

  function track(st, name, payload) {
    st.log.push({ t: Date.now(), night: st.night, event: name, ...(payload || {}) });
    if (typeof console !== 'undefined' && console.log) console.log('[track]', name, payload || {});
  }

  /* ------------------------------------------------------------ M7 房主群 */
  function groupHash(a, b, c) {
    let x = (a >>> 0) ^ Math.imul((b | 0) + 1, 0x9e3779b1) ^ Math.imul((c | 0) + 1, 0x85ebca6b);
    x ^= x >>> 16;
    x = Math.imul(x, 0x7feb352d);
    x ^= x >>> 15;
    x = Math.imul(x, 0x846ca68b);
    x ^= x >>> 16;
    return x >>> 0;
  }

  function groupTextHash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function blankOwnerGroup() {
    return { lastNight: 0, intel: 0, lastIntelBonus: 0, messages: [], resolved: {}, actions: 0, log: [] };
  }

  function ensureOwnerGroup(st) {
    if (!st.ownerGroup || typeof st.ownerGroup !== 'object') st.ownerGroup = blankOwnerGroup();
    const og = st.ownerGroup;
    if (!Array.isArray(og.messages)) og.messages = [];
    if (!og.resolved || typeof og.resolved !== 'object' || Array.isArray(og.resolved)) og.resolved = {};
    if (!Array.isArray(og.log)) og.log = [];
    if (og.intel == null) og.intel = 0;
    if (og.actions == null) og.actions = 0;
    if (og.lastNight == null) og.lastNight = 0;
    return og;
  }

  function groupOpen(st) {
    return (st.night || 0) >= (GROUP.openNight || 3);
  }

  function groupDelta(st, delta, store) {
    const applied = {};
    const keys = Object.keys(delta || {});
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = Number(delta[k]) || 0;
      if (!v) continue;
      if (k === 'reputation') {
        const before = st.reputation;
        st.reputation = clamp(st.reputation + v, 0, 100);
        applied.reputation = st.reputation - before;
      } else if (k === 'gold' || k === 'food') {
        const before = st[k];
        st[k] = Math.max(0, st[k] + v);
        applied[k] = st[k] - before;
      } else if (k === 'intel') {
        const og = ensureOwnerGroup(st);
        const before = og.intel;
        og.intel = Math.max(0, Math.min(GROUP.intelCap || 2, og.intel + v));
        applied.intel = og.intel - before;
      } else if (store) {
        store[k] = (store[k] || 0) + v;
        applied[k] = v;
      }
    }
    return applied;
  }

  function groupDeltaText(delta) {
    const labels = { gold: '金币', food: '食物', reputation: '声望', intel: '情报' };
    const parts = [];
    Object.keys(delta || {}).forEach(k => {
      const v = Number(delta[k]) || 0;
      if (v) parts.push(`${labels[k] || k} ${v > 0 ? '+' : ''}${v}`);
    });
    return parts.length ? parts.join(' · ') : '无属性变化';
  }

  function advanceOwnerGroup(st) {
    const og = ensureOwnerGroup(st);
    const night = st.night || 0;
    if (night < 1 || og.lastNight >= night) return og;
    const spec = GROUP;
    const openNight = spec.openNight || 3;
    const added = [];
    const t = i => `07:${String(30 + ((night * 7 + i * 6) % 25)).padStart(2, '0')}`;
    if (night < openNight) {
      added.push({
        id: `g${night}-mute`, night, cat: 'official', from: '区域管理处', room: '群公告', time: t(0),
        text: `房主群仍处于禁言期，只保留早上的公告记录。第 ${openNight} 夜结算后解除禁言。`, actions: []
      });
    } else if (night === openNight) {
      added.push({
        id: `g${night}-unlock`, night, cat: 'official', from: '区域管理处', room: '群公告', time: t(0),
        text: '【群公告】天一亮，房主群禁言正式解除。从现在起可以自由发言——别把自己的门牌和屋里人数发出去。', actions: []
      });
    }
    if (night === 3) {
      added.push({
        id: `g${night}-reward`, night, cat: 'official', from: '区域管理处', room: '群公告', time: t(1),
        text: '官方广播：即日起，处决一名想混入房间的伪人奖励 10 金币；各区设击杀榜，次日晨在本群公布。', actions: []
      });
    }
    const board = st.killBoard || (st.settle && st.settle.killBoard);
    if (board && Array.isArray(board.rows) && board.rows.length) {
      const top = board.rows.slice(0, 3).map(r => `#${r.rank} ${r.name}${r.room ? '·' + r.room : ''}（${r.kills} 杀）`).join('；');
      const mine = board.rows.find(r => r.you);
      added.push({
        id: `g${night}-board`, night, cat: 'official', from: '区域管理处', room: (board.area || 'C区') + '击杀榜', time: t(2),
        text: `${board.area || 'C区'}最新击杀榜：${top}。` + (mine ? `${mine.name}以 ${mine.kills} 杀排第 ${mine.rank}。` : '你暂未上榜。'),
        actions: [], board: true
      });
    }
    const eligible = (spec.pool || []).filter(e => night >= (e.minNight || 1) && (!e.maxNight || night <= e.maxNight));
    const ranked = eligible.map((e, i) => ({ e, h: groupHash(st.seed || 1, night * 131 + i, groupTextHash(e.key || ('p' + i)) & 0x7fffffff) }));
    ranked.sort((a, b) => a.h - b.h);
    const take = Math.min(spec.feedPerNight || 4, ranked.length);
    for (let i = 0; i < take; i++) {
      const e = ranked[i].e;
      added.push({
        id: `g${night}-${e.key}`, night, cat: e.cat || 'show', from: e.from || '匿名房主', room: e.room || '???', time: t(3 + i),
        text: e.text || '', actions: (e.actions || []).map(a => JSON.parse(JSON.stringify(a)))
      });
    }
    og.messages = og.messages.concat(added);
    const max = spec.maxHistory || 48;
    if (og.messages.length > max) og.messages = og.messages.slice(-max);
    og.lastNight = night;
    return og;
  }

  function ownerGroupInfo(st) {
    const og = ensureOwnerGroup(st);
    if ((st.night || 0) >= 1 && og.lastNight < st.night) advanceOwnerGroup(st);
    const spec = GROUP;
    const counts = {};
    (spec.filters || []).forEach(f => { counts[f.id] = 0; });
    og.messages.forEach(m => {
      counts.all = (counts.all || 0) + 1;
      if (m.cat != null) counts[m.cat] = (counts[m.cat] || 0) + 1;
    });
    const messages = og.messages.map(m => Object.assign({}, m, {
      resolved: og.resolved[m.id] || null,
      actions: (m.actions || []).map(a => Object.assign({}, a))
    }));
    return {
      name: spec.name || 'C区房主群',
      open: groupOpen(st),
      openNight: spec.openNight || 3,
      statusText: groupOpen(st) ? '已解禁 · 可以发言' : `禁言中 · 第 ${spec.openNight || 3} 夜结算后解禁`,
      filters: (spec.filters || []).map(f => Object.assign({}, f)),
      counts,
      intel: og.intel || 0,
      intelCap: spec.intelCap || 2,
      lastIntelBonus: og.lastIntelBonus || 0,
      messages,
      lastNight: og.lastNight || 0,
      actions: og.actions || 0
    };
  }

  function ownerGroupAct(st, msgId, actionId) {
    if (st.phase !== 'settle') return { ok: false, reason: '房主群消息要在天亮后的晨间处理' };
    const og = ensureOwnerGroup(st);
    if ((st.night || 0) >= 1 && og.lastNight < st.night) advanceOwnerGroup(st);
    if (!groupOpen(st)) return { ok: false, reason: `房主群禁言中，第 ${GROUP.openNight || 3} 夜结算后解禁` };
    const msg = og.messages.find(m => m.id === msgId);
    if (!msg) return { ok: false, reason: '找不到这条群消息' };
    if (og.resolved[msgId]) return { ok: false, reason: '这条消息你已经回应过了' };
    const action = (msg.actions || []).find(a => a.id === actionId);
    if (!action) return { ok: false, reason: '没有这个回应选项' };
    const cost = action.cost || {};
    const costKeys = Object.keys(cost);
    for (let i = 0; i < costKeys.length; i++) {
      const k = costKeys[i];
      const need = Number(cost[k]) || 0;
      if (need > 0 && (st[k] || 0) < need) {
        return { ok: false, reason: (k === 'gold' ? '金币不够' : k === 'food' ? '食物不够' : (k === 'reputation' ? '声望不足' : '资源不足')) };
      }
    }
    const costNeg = {};
    costKeys.forEach(k => { costNeg[k] = -(Number(cost[k]) || 0); });
    const delta = groupDelta(st, costNeg, {});
    let reply = action.reply || '';
    let gain = action.gain || {};
    if (Array.isArray(action.outcomes) && action.outcomes.length) {
      const pickIdx = groupHash(st.seed || 1, groupTextHash(msgId + ':' + actionId), (og.actions || 0) + 1) % action.outcomes.length;
      const chosen = action.outcomes[pickIdx] || {};
      reply = chosen.reply || reply;
      gain = chosen.gain || {};
    }
    const got = groupDelta(st, gain, delta);
    Object.keys(got).forEach(k => { delta[k] = (delta[k] || 0) + got[k]; });
    og.resolved[msgId] = { actionId, label: action.label || actionId, reply, delta: Object.assign({}, delta), deltaText: groupDeltaText(delta), night: st.night };
    og.actions = (og.actions || 0) + 1;
    og.log.push({ night: st.night, msgId, actionId, label: action.label || actionId, delta: Object.assign({}, delta) });
    if (og.log.length > 24) og.log = og.log.slice(-24);
    track(st, 'owner_group_action', { msgId, actionId, delta: Object.assign({}, delta) });
    return {
      ok: true, msgId, actionId, label: action.label || actionId, reply,
      delta, deltaText: groupDeltaText(delta), night: st.night
    };
  }

  /* --------------------------------------------------------- M7 官方突查 */
  function blankOfficialRaid(st) {
    return { night: st.night, status: 'pending', resolved: false, outcome: null, text: '', delta: null, log: [] };
  }

  function ensureOfficialRaid(st) {
    if (!st) return null;
    if (!st.officialRaid || typeof st.officialRaid !== 'object') {
      const night = OFFICIAL.night || 8;
      if (st.phase === 'settle' && st.night === night && !st.over) {
        ensureHumans(st);
        st.officialRaid = blankOfficialRaid(st);
        track(st, 'official_raid_arrive', {
          night: st.night,
          humans: presentHumans(st).length,
          imps: st.house.impostors || 0
        });
      } else {
        return null;
      }
    }
    const raid = st.officialRaid;
    if (!Array.isArray(raid.log)) raid.log = [];
    if (raid.resolved === undefined) raid.resolved = false;
    return raid;
  }

  function officialRaidCandidates(st) {
    const humans = presentHumans(st).map(h => ({ kind: 'human', key: h.id, name: h.name, ref: h }));
    const list = (ensureImpostors(st) || [])
      .filter(r => !r.killed)
      .map(r => ({ kind: 'impostor', key: r.id, name: r.name, ref: r }));
    /* 旧存档只有数字没有名单：仍允许把人交出去，按缺失名单补足候选 */
    const missing = Math.max(0, (st.house && st.house.impostors || 0) - list.length);
    for (let i = 0; i < missing; i++) {
      list.push({ kind: 'impostor', key: 'hidden_' + i, name: '屋里的伪人', ref: null });
    }
    return humans.concat(list);
  }

  function raidDeltaText(d) {
    const labels = { gold: '金币', reputation: '声望', door: '门耐久' };
    const parts = [];
    Object.keys(d || {}).forEach(k => {
      const v = Number(d[k]) || 0;
      if (v) parts.push(`${labels[k] || k} ${v > 0 ? '+' : ''}${v}`);
    });
    return parts.length ? parts.join(' · ') : '无属性变化';
  }

  function officialRaidInfo(st) {
    const raid = ensureOfficialRaid(st);
    if (!raid || raid.night !== st.night) return null;
    const cands = officialRaidCandidates(st);
    const cost = OFFICIAL.bribeGold || 15;
    const options = [
      {
        id: 'cooperate', label: '配合突查（交 1 人做筛查）',
        hint: '从屋内随机带走 1 人：可能真人，也可能伪人。',
        disabled: !cands.length, reason: '屋里没人可以交差'
      },
      {
        id: 'bribe', label: `塞 ${cost} 金币打点`,
        hint: '领队合上名册，略过 404。声望 -1。',
        disabled: st.gold < cost, reason: `金币不够（需 ${cost}）`
      },
      {
        id: 'refuse', label: '闭门拒绝',
        hint: '声望 -5；门耐久最多受 10 点撞击（不会破门）。',
        disabled: false
      }
    ];
    return {
      active: !raid.resolved,
      resolved: !!raid.resolved,
      night: raid.night,
      title: OFFICIAL.title || '除伪部队 · 突查',
      speaker: OFFICIAL.speaker || '灰雨披领队',
      intro: OFFICIAL.intro || '',
      detail: OFFICIAL.detail || '',
      note: OFFICIAL.note || '',
      options,
      result: raid.resolved ? {
        action: raid.outcome && raid.outcome.action || '',
        kind: raid.outcome && raid.outcome.kind || '',
        name: raid.outcome && raid.outcome.name || '',
        text: raid.text || '',
        delta: Object.assign({}, raid.delta || {}),
        deltaText: raidDeltaText(raid.delta)
      } : null
    };
  }

  function officialRaidAct(st, actionId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '突查要在天亮后的晨间处理' };
    const raid = ensureOfficialRaid(st);
    if (!raid || raid.night !== st.night) return { ok: false, reason: '现在没有除伪部队突查' };
    if (raid.resolved) return { ok: false, reason: '这次突查已经处理过了' };
    if (['cooperate', 'bribe', 'refuse'].indexOf(actionId) < 0) return { ok: false, reason: '没有这个选择' };
    ensureHumans(st);
    const delta = { gold: 0, reputation: 0, door: 0 };
    const outcome = { action: actionId, kind: actionId, name: '', text: '' };
    const repBefore = st.reputation;
    const goldBefore = st.gold;
    const doorBefore = st.door.hp;

    if (actionId === 'cooperate') {
      const cands = officialRaidCandidates(st);
      if (!cands.length) return { ok: false, reason: '屋里没人可以交差' };
      const target = pick(st, cands);
      outcome.kind = target.kind;
      outcome.name = target.name;
      outcome.targetKey = target.key;
      if (target.kind === 'impostor') {
        if (target.ref) {
          ensureImpostors(st);
          st.house.impostorList = st.house.impostorList.filter(r => r !== target.ref && r.id !== target.ref.id);
        }
        st.house.impostors = Math.max(0, (st.house.impostors || 0) - 1);
        const reward = OFFICIAL.cooperateImpGold || 10;
        st.gold += reward;
        st.reputation = clamp(st.reputation + (OFFICIAL.cooperateImpRep == null ? 3 : OFFICIAL.cooperateImpRep), 0, 100);
        st.stats.kills = (st.stats.kills || 0) + 1;
        st.stats.officialKills = (st.stats.officialKills || 0) + 1;
        st.nightKilled = (st.nightKilled || 0) + 1;
        if (st.settle) {
          st.settle.killed = (st.settle.killed || 0) + 1;
          st.settle.killGold = (st.settle.killGold || 0) + reward;
          st.settle.gold = (st.settle.gold || 0) + reward;
          st.settle.imps = st.house.impostors || 0;
        }
        outcome.text = `你指了指屋里的${target.name}。领队伸手贴它的额头，又猛地缩回去：“没发烧——它不会生病！”两名队员把“他”按在楼道里。枪响后，伤口里流出的是黑血。\n除伪部队当场留下 ${reward} 金币，说 404 配合检查。`;
      } else {
        const victim = target.ref;
        st.house.humans = st.house.humans.filter(h => h !== victim);
        st.reputation = clamp(st.reputation + (OFFICIAL.cooperateHumanRep == null ? 1 : OFFICIAL.cooperateHumanRep), 0, 100);
        st.stats.officialTaken = (st.stats.officialTaken || 0) + 1;
        if (victim.canon) (st.canonDead = st.canonDead || []).push(victim.canon);
        if (st.settle) st.settle.humans = presentHumans(st).length;
        outcome.text = `你让${target.name}跟着领队下了楼。体温计夹在他腋下，水银柱慢慢往上爬。“没烧，带走。”\n门合上了。屋里少了一个人，领队记下了 404 配合检查。`;
      }
    } else if (actionId === 'bribe') {
      const cost = OFFICIAL.bribeGold || 15;
      if (st.gold < cost) return { ok: false, reason: `金币不够（需 ${cost}）` };
      st.gold -= cost;
      st.reputation = clamp(st.reputation + (OFFICIAL.bribeRep == null ? -1 : OFFICIAL.bribeRep), 0, 100);
      st.stats.raidsBribed = (st.stats.raidsBribed || 0) + 1;
      outcome.kind = 'bribe';
      outcome.text = `你把 ${cost} 金币塞进领队雨披的口袋。他掂了掂，在名册上的 404 后面画了个圈：“查过了，没问题。”队伍转向下一户。`;
    } else {
      st.reputation = clamp(st.reputation + (OFFICIAL.refuseRep == null ? -5 : OFFICIAL.refuseRep), 0, 100);
      st.door.hp = Math.max(1, (st.door.hp || 1) - (OFFICIAL.refuseDoor || 10));
      st.stats.raidsRefused = (st.stats.raidsRefused || 0) + 1;
      outcome.kind = 'refuse';
      outcome.text = '你没有开门。领队隔着铁门盯了你几秒，抬手一挥：“404，拒检。”枪托砸在门上，一声，两声……门板凹进去一块，但没倒。';
    }

    delta.gold = st.gold - goldBefore;
    delta.reputation = st.reputation - repBefore;
    delta.door = st.door.hp - doorBefore;
    raid.resolved = true;
    raid.status = 'resolved';
    raid.outcome = outcome;
    raid.text = outcome.text;
    raid.delta = delta;
    raid.log.push({
      action: actionId, kind: outcome.kind, name: outcome.name || '',
      delta: Object.assign({}, delta), night: st.night
    });
    track(st, 'official_raid_act', {
      action: actionId, kind: outcome.kind, name: outcome.name || '',
      delta: Object.assign({}, delta)
    });
    return {
      ok: true, action: actionId, kind: outcome.kind, name: outcome.name || '',
      text: outcome.text, delta, deltaText: raidDeltaText(delta)
    };
  }

  /* --------------------------------------------------------- M7 反抗军联络
   * 第 9 夜结算后首次接触（第 40 章），装收音机后可听频道 9527；
   * 第 12 夜结算后车队抵达（第 250 章），按立场给出不同结算。
   */
  function blankResistance(st) {
    return {
      stage: 0, stance: '', contact: null, convoy: null,
      radioHeard: 0, lastListenNight: 0, buff: false, log: []
    };
  }

  function ensureResistance(st) {
    if (!st) return null;
    if (!st.resistance || typeof st.resistance !== 'object') st.resistance = blankResistance(st);
    const r = st.resistance;
    if (!Array.isArray(r.log)) r.log = [];
    if (r.stage == null) {
      r.stage = r.convoy && r.convoy.resolved ? 3 : (r.contact && r.contact.resolved ? 2 : 0);
    }
    if (typeof r.stance !== 'string') r.stance = '';
    if (r.radioHeard == null) r.radioHeard = 0;
    if (r.lastListenNight == null) r.lastListenNight = 0;
    if (r.buff === undefined) r.buff = false;
    if (r.contact === undefined) r.contact = null;
    if (r.convoy === undefined) r.convoy = null;
    return r;
  }

  function resistanceDeltaText(d) {
    const labels = { gold: '金币', reputation: '声望', food: '食物' };
    const parts = [];
    Object.keys(d || {}).forEach(k => {
      const v = Number(d[k]) || 0;
      if (v) parts.push(`${labels[k] || k} ${v > 0 ? '+' : ''}${v}`);
    });
    return parts.length ? parts.join(' · ') : '无属性变化';
  }

  function resistanceInfo(st) {
    if (!st || st.phase !== 'settle' || st.over) return null;
    const r = ensureResistance(st);
    const contactNight = RES.contactNight || 9;
    const convoyNight = RES.convoyNight || 12;
    const channel = RES.channel || '9527';

    if (st.night >= contactNight && !(r.contact && r.contact.resolved)) {
      const c = RES.contact || {};
      const ca = RES.contactActions || {};
      return {
        mode: 'contact', active: true, statusText: '待回应',
        title: c.title || '反抗军 · 门缝试探',
        speaker: c.speaker || '反抗军联络员',
        intro: c.intro || '', detail: c.detail || '', note: c.note || '', channel,
        options: ['listen', 'join', 'refuse'].filter(id => ca[id]).map(id => ({
          id,
          label: ca[id].label || id,
          hint: ca[id].hint || '',
          danger: id === 'refuse'
        }))
      };
    }
    if (!(r.contact && r.contact.resolved)) return null;

    if (st.night >= convoyNight && !(r.convoy && r.convoy.resolved)) {
      const c = RES.convoy || {};
      const ca = RES.convoyActions || {};
      return {
        mode: 'convoy', active: true, statusText: '待表态',
        title: c.title || '反抗军车队抵达 C 区',
        speaker: c.speaker || '反抗军车队',
        intro: c.intro || '', detail: c.detail || '', note: c.note || '', channel,
        options: ['ally', 'neutral', 'report'].filter(id => ca[id]).map(id => ({
          id,
          label: ca[id].label || id,
          hint: ca[id].hint || '',
          danger: id === 'report'
        }))
      };
    }

    const rb = RES.radio || {};
    const installed = !!(st.facilities && st.facilities.radio);
    const listened = r.lastListenNight === st.night;
    const cost = RES.radioCost == null ? 60 : RES.radioCost;
    const alertBonus = RES.radioAlertBonus == null ? 1 : RES.radioAlertBonus;
    const options = [];
    if (!installed) {
      const poor = st.gold < cost;
      options.push({
        id: 'install', label: `花 ${cost} 金币安装收音机`,
        hint: `装好后本日就能收听频道 ${channel}。`,
        disabled: poor, reason: poor ? `金币不够（需 ${cost}）` : ''
      });
    } else if (!listened) {
      options.push({
        id: 'listen', label: '调到频道 9527 听广播',
        hint: `下夜初始观察点 +${alertBonus}（每次入夜消耗）。`
      });
    }
    return {
      mode: 'radio',
      active: options.some(o => !o.disabled),
      statusText: !installed ? '未装收音机' : (listened ? '今夜已收听' : '可收听'),
      title: rb.title || '反抗军电台 · 频道 9527',
      speaker: rb.speaker || '频道 9527',
      intro: rb.intro || '', detail: rb.detail || '', note: rb.note || '', channel,
      installed, listenedThisNight: listened, heard: r.radioHeard || 0,
      buff: !!r.buff, alertBonus,
      contactSummary: r.contact ? {
        label: r.contact.label || r.contact.action || '',
        text: r.contact.text || '', deltaText: r.contact.deltaText || ''
      } : null,
      convoySummary: r.convoy ? {
        label: r.convoy.label || r.convoy.action || '',
        outcome: r.convoy.outcome || r.convoy.action || '',
        text: r.convoy.text || '', deltaText: r.convoy.deltaText || ''
      } : null,
      options
    };
  }

  function resistanceAct(st, actionId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '反抗军联络要在天亮后的晨间处理' };
    if (st.over) return { ok: false, reason: '这一局已经结束' };
    const info = resistanceInfo(st);
    if (!info) return { ok: false, reason: '现在没有反抗军联络' };
    const r = ensureResistance(st);
    const before = { gold: st.gold, reputation: st.reputation, food: st.food };
    const deltaOf = () => ({
      gold: st.gold - before.gold,
      reputation: st.reputation - before.reputation,
      food: st.food - before.food
    });

    if (info.mode === 'contact') {
      if (['listen', 'join', 'refuse'].indexOf(actionId) < 0) return { ok: false, reason: '没有这个选择' };
      const def = (RES.contactActions || {})[actionId] || {};
      const label = def.label || actionId;
      if (def.rep) st.reputation = clamp(st.reputation + def.rep, 0, 100);
      if (def.food) st.food += def.food;
      if (def.gold) st.gold += def.gold;
      r.stance = actionId === 'join' ? 'ally' : actionId === 'listen' ? 'neutral' : 'refuse';
      r.stage = Math.max(r.stage || 0, 1);
      const text = actionId === 'listen'
        ? '你没有答应，也没有把门打开。对方把频道 9527 写在纸条上，从门缝塞了进来：“你今天不答应，以后也会同意。”'
        : actionId === 'join'
          ? '你隔着门答应先听他们怎么说。男人从门缝塞进来一包干粮，留下一句“频道 9527”。你没让他踏进楼道。'
          : '你只说了一个字：“滚。”然后合上观察窗。外面安静了片刻，脚步声慢慢远去。';
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      r.contact = {
        resolved: true, night: st.night, action: actionId, label,
        stance: r.stance, text, delta, deltaText
      };
      r.log.push({ night: st.night, mode: 'contact', action: actionId, delta: Object.assign({}, delta) });
      track(st, 'resistance_contact', { action: actionId, stance: r.stance, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'contact', action: actionId, label, text, delta, deltaText };
    }

    if (info.mode === 'convoy') {
      if (['ally', 'neutral', 'report'].indexOf(actionId) < 0) return { ok: false, reason: '没有这个选择' };
      const def = (RES.convoyActions || {})[actionId] || {};
      const label = def.label || actionId;
      if (def.gold) st.gold += def.gold;
      if (def.rep) st.reputation = clamp(st.reputation + def.rep, 0, 100);
      if (def.food) st.food += def.food;
      let bonusGold = 0;
      if ((actionId === 'ally' && r.stance === 'ally') || (actionId === 'report' && r.stance === 'refuse')) {
        bonusGold = def.stanceBonusGold || 0;
        if (bonusGold) st.gold += bonusGold;
      }
      if (actionId === 'neutral') r.buff = true;
      r.stage = 3;
      r.convoy = {
        resolved: true, night: st.night, action: actionId, outcome: actionId,
        label, text: '', delta: null, deltaText: '', bonusGold
      };
      const text = actionId === 'ally'
        ? `你与反抗军领队谈妥。他们留下一袋金币，说 C 区外围的几窝伪人会由他们先清。${bonusGold ? `因为你先前的态度，对方又多留了 ${bonusGold} 金币。` : ''}`
        : actionId === 'neutral'
          ? '你说 404 只收情报，不参与任何一边。领队笑了笑：“行，频道 9527 会继续播。”'
          : `你记下车队领头的车牌，转手报给了除伪部队。中午，西门外传来一阵枪响。${bonusGold ? `除伪部队多给了你 ${bonusGold} 金币。` : ''}`;
      r.convoy.text = text;
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      r.convoy.delta = delta;
      r.convoy.deltaText = deltaText;
      r.log.push({ night: st.night, mode: 'convoy', action: actionId, bonusGold, delta: Object.assign({}, delta) });
      track(st, 'resistance_convoy', { action: actionId, stance: r.stance, bonusGold, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'convoy', action: actionId, outcome: actionId, label, text, delta, deltaText, bonusGold };
    }

    if (info.mode === 'radio') {
      const cost = RES.radioCost == null ? 60 : RES.radioCost;
      if (actionId === 'install') {
        const bought = buy(st, 'radio');
        if (!bought || !bought.ok) return { ok: false, reason: bought ? bought.reason : '安装失败' };
        const delta = deltaOf();
        const deltaText = resistanceDeltaText(delta);
        r.log.push({ night: st.night, mode: 'radio', action: 'install', delta: Object.assign({}, delta) });
        track(st, 'resistance_radio_install', { cost, delta: Object.assign({}, delta) });
        return {
          ok: true, mode: 'radio', action: 'install', label: '安装收音机',
          text: `你把收音机接上电源，旋钮拨到频道 ${RES.channel || '9527'}。`, delta, deltaText
        };
      }
      if (actionId === 'listen') {
        if (!st.facilities || !st.facilities.radio) return { ok: false, reason: `还没有收音机，需要花 ${cost} 金币安装` };
        if (r.lastListenNight === st.night) return { ok: false, reason: '今晚已经听过广播了' };
        const bonus = RES.radioAlertBonus == null ? 1 : RES.radioAlertBonus;
        r.lastListenNight = st.night;
        r.radioHeard = (r.radioHeard || 0) + 1;
        r.buff = true;
        r.stage = Math.max(r.stage || 0, 2);
        r.lastListen = { night: st.night, bonus };
        r.log.push({ night: st.night, mode: 'radio', action: 'listen', bonus });
        track(st, 'resistance_radio_listen', { night: st.night, bonus });
        return {
          ok: true, mode: 'radio', action: 'listen', label: '调到频道 9527',
          text: '收音机里传来反抗军频道的声音。你记下了一条下夜可用的观察提示。',
          delta: { gold: 0, reputation: 0, food: 0 }, deltaText: `下夜初始观察 +${bonus}`
        };
      }
    }
    return { ok: false, reason: '没有这个选择' };
  }

  /* ------------------------------------------------------- M7 燧明公社 */
  function blankCommune() {
    return { path: '', founding: null, followup: null, fate: '', log: [], lastEffectNight: 0 };
  }

  function ensureCommune(st) {
    if (!st) return null;
    if (!st.commune || typeof st.commune !== 'object') st.commune = blankCommune();
    const c = st.commune;
    if (!Array.isArray(c.log)) c.log = [];
    if (typeof c.path !== 'string') c.path = '';
    if (typeof c.fate !== 'string') c.fate = '';
    if (c.founding === undefined) c.founding = null;
    if (c.followup === undefined) c.followup = null;
    if (c.lastEffectNight == null) c.lastEffectNight = 0;
    return c;
  }

  function communeInfo(st) {
    if (!st || st.phase !== 'settle' || st.over) return null;
    const c = ensureCommune(st);
    const foundingNight = COMMUNE.foundingNight || 10;
    const followupNight = COMMUNE.followupNight || 13;
    if (st.night < foundingNight) return null;
    const mkOptions = (actions) => Object.keys(actions || {}).map(id => {
      const a = actions[id] || {};
      return { id, label: a.label || id, hint: a.hint || '', danger: id === 'decline' };
    });
    if (!(c.founding && c.founding.resolved)) {
      const ev = COMMUNE.founding || {};
      return {
        mode: 'founding', active: true, statusText: '待表态',
        title: ev.title || '燧明公社 · 定名',
        speaker: ev.speaker || '赵斧烛 / 李凡',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || COMMUNE.note || '',
        options: mkOptions(COMMUNE.foundingActions)
      };
    }
    if (c.path === 'decline') {
      return {
        mode: 'status', active: false, statusText: '未挂牌', path: 'decline',
        title: '404 · 未挂牌', speaker: '404',
        intro: c.founding.text || '那块写着“燧明”的木牌没有挂出去。',
        detail: '走廊里很快恢复了安静。这里还是 404，不参与任何公社事务。',
        note: COMMUNE.note || '', options: []
      };
    }
    if (st.night >= followupNight && !(c.followup && c.followup.resolved)) {
      const ev = (COMMUNE.followup && COMMUNE.followup[c.path]) || COMMUNE.followup || {};
      return {
        mode: 'followup', active: true, statusText: '待定章程', path: c.path,
        title: ev.title || '燧明公社 · 第一次议事',
        speaker: ev.speaker || '燧明公社',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || COMMUNE.note || '',
        options: mkOptions(COMMUNE.followupActions)
      };
    }
    const fate = (COMMUNE.fates || {})[c.fate];
    const pendingFollowup = !(c.followup && c.followup.resolved);
    let detail = '';
    if (pendingFollowup) {
      detail = c.path === 'vassal'
        ? `404 已经摆出宗主的架子。下一步要等到第 ${followupNight} 夜后的晨间，刘峰和田顾晨会带着账本上门。`
        : `“燧明”的旗号挂了出去。下一步要等到第 ${followupNight} 夜后的晨间，第一批来议事的房主会敲门。`;
    } else if (fate) {
      detail = fate.text || '';
    }
    return {
      mode: 'status', active: false,
      statusText: fate ? fate.label : (pendingFollowup ? '已挂牌' : '已结社'),
      path: c.path, fate: c.fate || '',
      title: pendingFollowup ? '燧明公社 · 挂牌之后' : `燧明公社 · ${fate ? fate.label : '现状'}`,
      speaker: pendingFollowup ? '404' : '燧明公社',
      intro: c.founding ? (c.founding.text || '') : '',
      detail,
      note: COMMUNE.note || '',
      fateSummary: fate
        ? { id: c.fate, label: fate.label, effectText: fate.effectText || '', text: fate.text || '' }
        : null,
      foundingSummary: c.founding
        ? { label: c.founding.label || '', text: c.founding.text || '', deltaText: c.founding.deltaText || '' }
        : null,
      followupSummary: c.followup
        ? { label: c.followup.label || '', text: c.followup.text || '', deltaText: c.followup.deltaText || '' }
        : null,
      options: []
    };
  }

  function communeAct(st, actionId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '燧明公社事务要在天亮后的晨间处理' };
    if (st.over) return { ok: false, reason: '这一局已经结束' };
    const info = communeInfo(st);
    if (!info) return { ok: false, reason: '现在没有燧明公社事务' };
    if (info.mode !== 'founding' && info.mode !== 'followup') return { ok: false, reason: '这次公社事务已经处理过了' };
    const c = ensureCommune(st);
    const before = { gold: st.gold, food: st.food, reputation: st.reputation };
    const deltaOf = () => ({
      gold: st.gold - before.gold,
      food: st.food - before.food,
      reputation: st.reputation - before.reputation
    });
    const apply = (def) => {
      if (def.gold) st.gold += def.gold;
      if (def.food) st.food += def.food;
      if (def.rep) st.reputation = clamp(st.reputation + def.rep, 0, 100);
    };
    if (info.mode === 'founding') {
      const def = (COMMUNE.foundingActions || {})[actionId];
      if (!def) return { ok: false, reason: '没有这个选择' };
      apply(def);
      c.path = def.path || actionId;
      if (c.path === 'decline') c.fate = 'none';
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      c.founding = {
        resolved: true, night: st.night, action: actionId, label: def.label || actionId,
        text: def.text || '', delta, deltaText, path: c.path
      };
      c.log.push({ night: st.night, mode: 'founding', action: actionId, path: c.path, delta: Object.assign({}, delta) });
      track(st, 'commune_founding', { action: actionId, path: c.path, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'founding', action: actionId, label: def.label || actionId, text: def.text || '', delta, deltaText, path: c.path };
    }
    const def = (COMMUNE.followupActions || {})[actionId];
    if (!def) return { ok: false, reason: '没有这个选择' };
    apply(def);
    c.fate = def.fate || actionId;
    const delta = deltaOf();
    const deltaText = resistanceDeltaText(delta);
    c.followup = {
      resolved: true, night: st.night, action: actionId, label: def.label || actionId,
      text: def.text || '', fate: c.fate, delta, deltaText
    };
    c.log.push({ night: st.night, mode: 'followup', action: actionId, fate: c.fate, delta: Object.assign({}, delta) });
    track(st, 'commune_followup', { action: actionId, fate: c.fate, delta: Object.assign({}, delta) });
    return { ok: true, mode: 'followup', action: actionId, label: def.label || actionId, text: def.text || '', fate: c.fate, delta, deltaText };
  }

  function communeDawnEffect(st) {
    if (!st || st.over) return null;
    const c = ensureCommune(st);
    if (!c.followup || !c.followup.resolved) return null;
    const fate = (COMMUNE.fates || {})[c.fate];
    if (!fate || c.lastEffectNight === st.night) return null;
    c.lastEffectNight = st.night;
    const delta = { gold: fate.gold || 0, food: fate.food || 0, reputation: fate.rep || 0 };
    if (delta.gold) st.gold += delta.gold;
    if (delta.food) st.food += delta.food;
    if (delta.reputation) st.reputation = clamp(st.reputation + delta.reputation, 0, 100);
    return {
      fate: c.fate, label: fate.label || '', effectText: fate.effectText || '',
      text: fate.morningText || '', delta, deltaText: resistanceDeltaText(delta)
    };
  }

  /* --------------------------------------------------- M7 房主统一阵线 */
  function blankUnitedFront() {
    return { stage: 0, relation: '', first: null, second: null, buff: false, log: [] };
  }

  function ensureUnitedFront(st) {
    if (!st) return null;
    if (!st.unitedFront || typeof st.unitedFront !== 'object') st.unitedFront = blankUnitedFront();
    const f = st.unitedFront;
    if (!Array.isArray(f.log)) f.log = [];
    if (f.stage == null) f.stage = f.second && f.second.resolved ? 2 : (f.first && f.first.resolved ? 1 : 0);
    if (typeof f.relation !== 'string') f.relation = '';
    if (f.first === undefined) f.first = null;
    if (f.second === undefined) f.second = null;
    if (f.buff === undefined) f.buff = false;
    return f;
  }

  function unitedFrontInfo(st) {
    if (!st || st.phase !== 'settle' || st.over) return null;
    const f = ensureUnitedFront(st);
    const firstNight = FRONT.firstNight || 15;
    const secondNight = FRONT.secondNight || 18;
    if (st.night < firstNight) return null;
    const mkOptions = (actions, dangerId) => Object.keys(actions || {}).map(id => {
      const a = actions[id] || {};
      return { id, label: a.label || id, hint: a.hint || '', danger: id === dangerId };
    });
    if (!(f.first && f.first.resolved)) {
      const ev = FRONT.contact || {};
      return {
        mode: 'contact', active: true, statusText: '待回应',
        title: ev.title || '房主统一阵线 · 使者来访',
        speaker: ev.speaker || '阵线使者',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || FRONT.note || '',
        options: mkOptions(FRONT.contactActions, 'refuse')
      };
    }
    if (st.night >= secondNight && !(f.second && f.second.resolved)) {
      const ev = FRONT.second || {};
      return {
        mode: 'second', active: true, statusText: '待会面', relation: f.relation,
        title: ev.title || '房主统一阵线 · 第二次会面',
        speaker: ev.speaker || '董昌平',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || FRONT.note || '',
        options: mkOptions(FRONT.secondActions, 'expose')
      };
    }
    const rel = (FRONT.relations || {})[f.relation];
    const waiting = !(f.second && f.second.resolved);
    return {
      mode: 'status', active: false, relation: f.relation,
      statusText: waiting ? '已接触' : (rel ? rel.label : '已结束'),
      title: waiting ? '房主统一阵线 · 等待会面' : `房主统一阵线 · ${rel ? rel.label : '现状'}`,
      speaker: waiting ? '刘畅' : '房主统一阵线',
      intro: f.first ? (f.first.text || '') : '',
      detail: waiting
        ? `统一阵线留下了联系方式。下一步要等到第 ${secondNight} 夜后的晨间，董昌平会带着正式的提案上门。`
        : (rel ? rel.text : ''),
      note: FRONT.note || '', buff: !!f.buff,
      alertBonus: FRONT.pactAlertBonus == null ? 1 : FRONT.pactAlertBonus,
      relationSummary: rel ? { id: f.relation, label: rel.label, text: rel.text } : null,
      firstSummary: f.first
        ? { label: f.first.label || '', text: f.first.text || '', deltaText: f.first.deltaText || '' }
        : null,
      secondSummary: f.second
        ? { label: f.second.label || '', text: f.second.text || '', deltaText: f.second.deltaText || '', bonusRep: f.second.bonusRep || 0 }
        : null,
      options: []
    };
  }

  function unitedFrontAct(st, actionId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '统一阵线事务要在天亮后的晨间处理' };
    if (st.over) return { ok: false, reason: '这一局已经结束' };
    const info = unitedFrontInfo(st);
    if (!info) return { ok: false, reason: '现在没有统一阵线事务' };
    if (info.mode !== 'contact' && info.mode !== 'second') return { ok: false, reason: '这次统一阵线会面已经处理过了' };
    const f = ensureUnitedFront(st);
    const before = { gold: st.gold, food: st.food, reputation: st.reputation };
    const deltaOf = () => ({
      gold: st.gold - before.gold,
      food: st.food - before.food,
      reputation: st.reputation - before.reputation
    });
    const apply = (def) => {
      if (def.gold) st.gold += def.gold;
      if (def.food) st.food += def.food;
      if (def.rep) st.reputation = clamp(st.reputation + def.rep, 0, 100);
    };

    if (info.mode === 'contact') {
      const def = (FRONT.contactActions || {})[actionId];
      if (!def) return { ok: false, reason: '没有这个选择' };
      apply(def);
      f.relation = def.relation || actionId;
      f.stage = Math.max(f.stage || 0, 1);
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      f.first = {
        resolved: true, night: st.night, action: actionId, label: def.label || actionId,
        relation: f.relation, text: def.text || '', delta, deltaText
      };
      f.log.push({ night: st.night, mode: 'contact', action: actionId, relation: f.relation, delta: Object.assign({}, delta) });
      track(st, 'united_front_contact', { action: actionId, relation: f.relation, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'contact', action: actionId, label: def.label || actionId, text: def.text || '', relation: f.relation, delta, deltaText };
    }

    const def = (FRONT.secondActions || {})[actionId];
    if (!def) return { ok: false, reason: '没有这个选择' };
    apply(def);
    let bonusRep = 0;
    if (actionId === 'expose' && f.relation === 'wary' && def.bonusRepWary) {
      bonusRep = def.bonusRepWary;
      st.reputation = clamp(st.reputation + bonusRep, 0, 100);
    }
    f.relation = def.relation || actionId;
    if (f.relation === 'pact') f.buff = true;
    f.stage = 2;
    const delta = deltaOf();
    const deltaText = resistanceDeltaText(delta);
    f.second = {
      resolved: true, night: st.night, action: actionId, label: def.label || actionId,
      relation: f.relation, text: def.text || '', delta, deltaText, bonusRep
    };
    f.log.push({ night: st.night, mode: 'second', action: actionId, relation: f.relation, bonusRep, delta: Object.assign({}, delta) });
    track(st, 'united_front_second', { action: actionId, relation: f.relation, bonusRep, delta: Object.assign({}, delta) });
    return { ok: true, mode: 'second', action: actionId, label: def.label || actionId, text: def.text || '', relation: f.relation, bonusRep, delta, deltaText };
  }

  /* --------------------------------------------------- M7 新人类 / 旧人类 */
  function blankNewHumans() {
    return {
      stage: 0, stance: '', first: null, second: null, reckoning: null,
      collaborator: false, lastSupplyNight: 0, log: []
    };
  }

  function ensureNewHumans(st) {
    if (!st) return null;
    if (!st.newHumans || typeof st.newHumans !== 'object') st.newHumans = blankNewHumans();
    const n = st.newHumans;
    if (!Array.isArray(n.log)) n.log = [];
    if (n.first === undefined) n.first = null;
    if (n.second === undefined) n.second = null;
    if (n.reckoning === undefined) n.reckoning = null;
    if (typeof n.stance !== 'string') n.stance = '';
    if (n.stage == null) {
      n.stage = n.reckoning && n.reckoning.resolved ? 3
        : (n.second && n.second.resolved ? 2 : (n.first && n.first.resolved ? 1 : 0));
    }
    if (typeof n.collaborator !== 'boolean') {
      n.collaborator = n.stance === 'collaborator' || n.stance === 'zealot';
    }
    if (n.lastSupplyNight == null) n.lastSupplyNight = 0;
    return n;
  }

  function newHumansInfo(st) {
    if (!st || st.phase !== 'settle' || st.over) return null;
    const n = ensureNewHumans(st);
    const firstNight = NH.firstNight || 20;
    const secondNight = NH.secondNight || 23;
    const reckoningNight = NH.reckoningNight || 26;
    if (st.night < firstNight) return null;

    const mkOptions = (actions, dangerId) => Object.keys(actions || {}).map(id => {
      const a = actions[id] || {};
      const o = {
        id, label: a.label || id, hint: a.hint || '',
        danger: id === dangerId, disabled: false, reason: ''
      };
      if (a.costGold && st.gold < a.costGold) {
        o.disabled = true;
        o.reason = `金币不够（需 ${a.costGold}）`;
      }
      return o;
    });
    const stanceDef = (NH.stances || {})[n.stance] || null;
    const firstSummary = n.first
      ? { label: n.first.label || '', text: n.first.text || '', deltaText: n.first.deltaText || '', stance: n.first.stance || '' }
      : null;
    const secondSummary = n.second
      ? { label: n.second.label || '', text: n.second.text || '', deltaText: n.second.deltaText || '', stance: n.second.stance || '', bonusRep: n.second.bonusRep || 0 }
      : null;
    const reckoningSummary = n.reckoning
      ? { label: n.reckoning.label || '', text: n.reckoning.text || '', deltaText: n.reckoning.deltaText || '', stance: n.reckoning.stance || '' }
      : null;

    const firstDone = !!(n.first && n.first.resolved);
    const secondDone = !!(n.second && n.second.resolved);
    const reckoningDone = !!(n.reckoning && n.reckoning.resolved);
    if (!firstDone && !secondDone && !reckoningDone) {
      const ev = NH.contact || {};
      return {
        mode: 'contact', active: true, statusText: '待回应',
        title: ev.title || '新人类 · 旧人类宣言',
        speaker: ev.speaker || '新人类宣讲员',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || NH.note || '',
        options: mkOptions(NH.contactActions, '')
      };
    }

    if (st.night >= secondNight && !secondDone && !reckoningDone) {
      const ev = NH.second || {};
      return {
        mode: 'second', active: true, statusText: '待挂牌',
        title: ev.title || '新人类 · 合作户挂牌',
        speaker: ev.speaker || '罗晓东',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || NH.note || '',
        stance: n.stance,
        options: mkOptions(NH.secondActions, 'collaborate')
      };
    }

    if (n.collaborator && st.night >= reckoningNight && !reckoningDone) {
      const ev = NH.reckoning || {};
      return {
        mode: 'reckoning', active: true, statusText: '待清算',
        title: ev.title || '新人类 · 名单清算',
        speaker: ev.speaker || '旧人类邻居',
        intro: ev.intro || '', detail: ev.detail || '', note: ev.note || NH.note || '',
        stance: n.stance, collaborator: true,
        dailyFood: NH.dailyFood == null ? 1 : NH.dailyFood,
        dailyRep: NH.dailyRep == null ? -1 : NH.dailyRep,
        options: mkOptions(NH.reckoningActions, 'doubleDown')
      };
    }

    const waiting = !secondDone;
    const done = reckoningDone;
    let detail = '';
    if (waiting) {
      detail = `新人类的合作户木牌还没挂上。下一次招揽会在第 ${secondNight} 夜后的晨间到来。`;
    } else if (stanceDef) {
      detail = stanceDef.text || '';
      if (n.collaborator && !done) {
        detail += ` 罗晓东说，合作户的牌子会在第 ${reckoningNight} 夜后迎来第一次清算。`;
      }
    }
    return {
      mode: 'status', active: false, statusText: waiting ? '已表态' : (stanceDef ? stanceDef.label : '已结束'),
      title: `新人类 / 旧人类 · ${stanceDef ? stanceDef.label : (waiting ? '等待招揽' : '现状')}`,
      speaker: waiting ? '404' : (n.collaborator ? '罗晓东 / 新人类' : '404'),
      intro: n.first ? (n.first.text || '') : '',
      detail,
      note: NH.note || '', stance: n.stance,
      stanceSummary: stanceDef ? { id: n.stance, label: stanceDef.label, text: stanceDef.text } : null,
      firstSummary, secondSummary, reckoningSummary,
      collaborator: !!n.collaborator,
      dailyFood: NH.dailyFood == null ? 1 : NH.dailyFood,
      dailyRep: NH.dailyRep == null ? -1 : NH.dailyRep,
      nextReckoningNight: n.collaborator && !done ? reckoningNight : null,
      options: []
    };
  }

  function newHumansAct(st, actionId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '新人类事务要在天亮后的晨间处理' };
    if (st.over) return { ok: false, reason: '这一局已经结束' };
    const info = newHumansInfo(st);
    if (!info) return { ok: false, reason: '现在没有新人类事务' };
    if (info.mode !== 'contact' && info.mode !== 'second' && info.mode !== 'reckoning') {
      return { ok: false, reason: '这次新人类事务已经处理过了' };
    }
    const n = ensureNewHumans(st);
    const before = { gold: st.gold, food: st.food, reputation: st.reputation };
    const deltaOf = () => ({
      gold: st.gold - before.gold,
      food: st.food - before.food,
      reputation: st.reputation - before.reputation
    });
    const apply = (def) => {
      if (def.gold) st.gold += def.gold;
      if (def.costGold) st.gold -= def.costGold;
      if (def.food) st.food += def.food;
      if (def.rep) st.reputation = clamp(st.reputation + def.rep, 0, 100);
    };

    if (info.mode === 'contact') {
      const def = (NH.contactActions || {})[actionId];
      if (!def) return { ok: false, reason: '没有这个选择' };
      apply(def);
      n.stance = def.stance || actionId;
      n.stage = Math.max(n.stage || 0, 1);
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      n.first = {
        resolved: true, night: st.night, action: actionId, label: def.label || actionId,
        stance: n.stance, text: def.text || '', delta, deltaText
      };
      n.log.push({ night: st.night, mode: 'contact', action: actionId, stance: n.stance, delta: Object.assign({}, delta) });
      track(st, 'new_humans_contact', { action: actionId, stance: n.stance, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'contact', action: actionId, label: def.label || actionId, text: def.text || '', stance: n.stance, delta, deltaText };
    }

    if (info.mode === 'second') {
      const def = (NH.secondActions || {})[actionId];
      if (!def) return { ok: false, reason: '没有这个选择' };
      apply(def);
      let bonusRep = 0;
      if (actionId === 'defy' && (n.stance === 'old' || n.stance === 'whistleblower') && def.bonusRepFirm) {
        bonusRep = def.bonusRepFirm;
        st.reputation = clamp(st.reputation + bonusRep, 0, 100);
      }
      n.stance = def.stance || actionId;
      n.collaborator = !!def.collaborator;
      n.stage = 2;
      const delta = deltaOf();
      const deltaText = resistanceDeltaText(delta);
      n.second = {
        resolved: true, night: st.night, action: actionId, label: def.label || actionId,
        stance: n.stance, collaborator: n.collaborator, text: def.text || '',
        delta, deltaText, bonusRep
      };
      n.log.push({ night: st.night, mode: 'second', action: actionId, stance: n.stance, collaborator: n.collaborator, bonusRep, delta: Object.assign({}, delta) });
      track(st, 'new_humans_second', { action: actionId, stance: n.stance, collaborator: n.collaborator, bonusRep, delta: Object.assign({}, delta) });
      return { ok: true, mode: 'second', action: actionId, label: def.label || actionId, text: def.text || '', stance: n.stance, collaborator: n.collaborator, bonusRep, delta, deltaText };
    }

    const def = (NH.reckoningActions || {})[actionId];
    if (!def) return { ok: false, reason: '没有这个选择' };
    if (def.costGold && st.gold < def.costGold) return { ok: false, reason: `金币不够（需 ${def.costGold}）` };
    apply(def);
    if (def.endCollaboration) n.collaborator = false;
    else if (def.collaborator != null) n.collaborator = !!def.collaborator;
    n.stance = def.stance || n.stance;
    n.stage = 3;
    const delta = deltaOf();
    const deltaText = resistanceDeltaText(delta);
    n.reckoning = {
      resolved: true, night: st.night, action: actionId, label: def.label || actionId,
      stance: n.stance, collaborator: n.collaborator, text: def.text || '', delta, deltaText
    };
    n.log.push({ night: st.night, mode: 'reckoning', action: actionId, stance: n.stance, collaborator: n.collaborator, delta: Object.assign({}, delta) });
    track(st, 'new_humans_reckoning', { action: actionId, stance: n.stance, collaborator: n.collaborator, delta: Object.assign({}, delta) });
    return { ok: true, mode: 'reckoning', action: actionId, label: def.label || actionId, text: def.text || '', stance: n.stance, collaborator: n.collaborator, delta, deltaText };
  }

  function newHumanDawnEffect(st) {
    if (!st || st.over) return null;
    const n = ensureNewHumans(st);
    if (!n.collaborator || !(n.second && n.second.resolved)) return null;
    if (n.lastSupplyNight === st.night) return null;
    n.lastSupplyNight = st.night;
    const beforeRep = st.reputation;
    const food = NH.dailyFood == null ? 1 : NH.dailyFood;
    const rep = NH.dailyRep == null ? -1 : NH.dailyRep;
    if (food) st.food += food;
    if (rep) st.reputation = clamp(st.reputation + rep, 0, 100);
    const delta = { food, reputation: st.reputation - beforeRep };
    const effectParts = [];
    if (delta.food) effectParts.push(`每晨食物 +${delta.food}`);
    if (delta.reputation) effectParts.push(`声望 ${delta.reputation > 0 ? '+' : ''}${delta.reputation}`);
    return {
      stance: n.stance, label: '新人类合作户',
      effectText: effectParts.join(' · ') || '无属性变化',
      text: '新人类把一小袋食物放在 404 门口。你收下了它，也听见走廊里有人朝门口啐了一口。',
      delta, deltaText: resistanceDeltaText(delta)
    };
  }

  /* -------------------------------------------------------------- 造访客 */
  const SHE_TAGS = ['schoolgirl', 'nurse', 'cook', 'couple'];

  function makeName(st, tag) {
    const female = SHE_TAGS.includes(tag.id);
    const pool = tag.id === 'kid' ? D.NAMES_X : female ? D.NAMES_F : D.NAMES_M;
    return pick(st, pool);
  }

  function makeVisitor(st, cfg) {
    const tag = pick(st, D.TAGS);
    const isImpostor = chance(st, cfg.impostorRate);
    const she = SHE_TAGS.includes(tag.id);
    const night = cfg.night;

    /* 可用特征 */
    const pool = D.FEATURES.filter(f => f.unlockNight <= night && f.slot !== 'talk');
    const hardPool = pool.filter(f => f.type === 'hard');
    const counterPool = pool.filter(f => f.type === 'counter');
    const softPool = pool.filter(f => f.type === 'soft');

    const features = [];
    if (isImpostor) {
      const bc = st.broadcast;
      const bcFeat = bc && F[bc.featureId];
      if (bc && bc.truthful && bc.featureId !== 'speech_conflict' && bc.featureId !== 'name_duplicate' && !(bcFeat && bcFeat.weight < 0)) {
        features.push(bc.featureId);
      } else if (hardPool.length) {
        features.push(pick(st, hardPool).id);
      }
      if (night >= 6 && chance(st, 0.42)) {
        const extra = (hardPool.concat(softPool)).filter(f => !features.includes(f.id));
        if (extra.length) features.push(pick(st, extra).id);
      }
    } else if (counterPool.length && chance(st, 0.62)) {
      features.push(pick(st, counterPool).id);
    } else if (night >= 8 && chance(st, 0.35)) {
      features.push('fever_sick');
    }

    /* 播报说谎时，本夜不出现被播报的特征 —— 制造「权威在骗你」 */
    if (st.broadcast && !st.broadcast.truthful) {
      const bad = st.broadcast.featureId;
      for (let i = features.length - 1; i >= 0; i--) if (features[i] === bad) features.splice(i, 1);
    }

    const visitor = {
      id: 'v' + night + '_' + st.vi,
      name: makeName(st, tag),
      tag,
      she,
      isImpostor,
      features,
      revealed: [],          /* 已观察到的槽 */
      asked: [],             /* 已问问题 */
      answers: {},
      seenShort: {},
      conflict: null,
      suspicion: 0,
      note: ''
    };

    buildAnswers(st, visitor, cfg);

    /* 行为标记：视线 */
    if (isImpostor && chance(st, 0.4)) visitor.features.push('stare_at_you');
    /* 走廊同伴 */
    if (isImpostor && night >= 5 && chance(st, 0.3)) visitor.hasCompanion = true;

    visitor.suspicion = scoreOf(st, visitor);
    return visitor;
  }

  /* 原著固定访客：按夜登场，带专属立绘与人物小传 */
  function makeCanonVisitor(st, cfg, c) {
    const v = {
      id: 'canon_' + c.id + '_' + st.night,
      name: c.name,
      tag: Object.assign({}, c.tag),
      she: c.she !== undefined ? c.she : true,
      isImpostor: !!c.isImpostor,
      features: Array.isArray(c.features) ? c.features.slice() : [],
      revealed: [],
      asked: [],
      answers: {},
      seenShort: {},
      conflict: null,
      suspicion: 0,
      note: '',
      canon: c.id,
      canonArt: c.art || c.id,
      role: c.role,
      bio: c.bio,
      quote: c.quote,
      threat: !!c.threat,
      job: c.job || '',
      survivorType: c.survivorType || '',
      openText: c.openText || '',
      rejectText: c.rejectText || '',
      shootText: c.shootText || '',
      leavesOnReject: !!c.leavesOnReject,
      hasCompanion: false
    };
    buildAnswers(st, v, cfg);
    if (c.answers) Object.keys(c.answers).forEach(q => { v.answers[q] = { text: c.answers[q] }; });
    v.suspicion = scoreOf(st, v);
    return v;
  }

  /* 主线脚本里的非登记角色：复用随机立绘，但按脚本固定台词、线索和人数 */
  function makeScriptVisitor(st, cfg, c) {
    const v = {
      id: 'script_' + c.id + '_' + st.night,
      name: c.name,
      tag: Object.assign({}, c.tag),
      she: c.she !== undefined ? c.she : true,
      isImpostor: !!c.isImpostor,
      features: Array.isArray(c.features) ? c.features.slice() : [],
      revealed: [],
      asked: [],
      answers: {},
      seenShort: {},
      conflict: null,
      suspicion: 0,
      note: '',
      canon: null,
      canonArt: null,
      role: c.role || '',
      bio: c.bio || '',
      quote: c.quote || '',
      threat: !!c.threat,
      job: c.job || '',
      survivorType: c.survivorType || '',
      openText: c.openText || '',
      rejectText: c.rejectText || '',
      shootText: c.shootText || '',
      leavesOnReject: !!c.leavesOnReject,
      hasCompanion: false,
      clues: c.clues || null,
      pair: c.pair || null
    };
    buildAnswers(st, v, cfg);
    if (c.answers) Object.keys(c.answers).forEach(q => { v.answers[q] = { text: c.answers[q] }; });
    v.suspicion = scoreOf(st, v);
    return v;
  }

  /* ------------------------------------------------------------ 对话生成 */
  function buildAnswers(st, v, cfg) {
    const origin = pick(st, D.PLACES);
    const other = pick(st, D.PLACES.filter(p => p !== origin));
    const scene = pick(st, D.SCENES);
    const someone = pick(st, D.TAGS.filter(t => t.id !== v.tag.id));

    let aloneLine = '我一个人。' + (chance(st, 0.5) ? '我家里人都在外地。' : '');
    let seenLine = scene;
    let ateLine = pick(st, [
      '啃了半块压缩饼干，牙缝里都是渣。',
      '两天没吃了，胃里只剩酸水。',
      '在便利店翻出来一包过期的面包。',
      '喝了口雨水，别的没有了。'
    ]);
    let injureLine = '没伤。' + (chance(st, 0.5) ? '就是腿软。' : '');
    let knowsLine = chance(st, 0.5) ? '不认识，我挨家敲过来的。' : '认识一个，住三楼，姓陈。';
    let timeLine = pick(st, ['外面黑得跟墨一样，看不出几点。', '手机没电了，大概十一点吧。', '广播刚报过，快到零点了。']);
    let nameLine = v.name;
    let originLine = '从' + origin + '过来。';

    if (v.isImpostor) {
      const roll = rnd(st);
      if (roll < 0.30) {
        /* 地点矛盾 */
        v.conflict = { type: 'origin_seen', detail: `他先说从${origin}来，又说从${other}那边绕过来。` };
        seenLine = `从${other}那边一路绕过来的，${scene}。`;
      } else if (roll < 0.48) {
        /* 同行矛盾 */
        v.conflict = { type: 'alone_seen', detail: '他说自己一个人，话里却冒出「我们」。' };
        seenLine = `我们躲了一阵，${scene}。`;
      } else if (roll < 0.66) {
        /* 牙齿 / 进食矛盾 */
        if (v.features.includes('teeth_perfect')) {
          v.conflict = { type: 'teeth_ate', detail: '牙缝干净得反光，却说刚嚼完一整包饼干。' };
          ateLine = '刚啃了一整包压缩饼干，满嘴都是渣，牙都快硌掉了。';
        }
      } else if (roll < 0.80) {
        /* 伤口矛盾 */
        if (v.features.includes('has_wound')) {
          v.conflict = { type: 'injure_body', detail: '小臂上一道血痂，他咬定自己没受伤。' };
          injureLine = '我没受伤，一点都没。';
        }
      } else if (roll < 0.90) {
        /* 重名（夜 10 起） */
        if (cfg.night >= 10 && st.house.humans.length) {
          const someone2 = pick(st, st.house.humans);
          v.conflict = { type: 'name_duplicate', detail: `他报了「${someone2.name}」，可那人就在屋里。` };
          nameLine = someone2.name;
        }
      }
      /* 伪人普遍的记忆含糊 */
      if (chance(st, 0.35)) knowsLine = '这楼……我来过。好像来过。';
    }

    v.answers = {
      origin: { text: originLine },
      seen: { text: seenLine },
      alone: { text: aloneLine },
      knows: { text: knowsLine + (chance(st, 0.2) ? `（提到了${someone.name}）` : '') },
      injure: { text: injureLine },
      time: { text: timeLine },
      ate: { text: ateLine },
      name: { text: nameLine }
    };
  }

  /* ---------------------------------------------------------------- 计分 */
  function scoreOf(st, v) {
    let s = 0;
    v.features.forEach(id => { if (F[id]) s += F[id].weight; });
    if (v.conflict) s += 25;
    if (v.features.includes('stare_at_you')) s += 0;
    return s;
  }

  /* -------------------------------------------------------------- 开始夜晚 */
  function startNight(st) {
    ensureDefense(st);
    ensureCommune(st);
    const front = ensureUnitedFront(st);
    ensureNewHumans(st);
    let frontAlert = 0;
    if (front && front.buff) {
      frontAlert = Math.max(0, FRONT.pactAlertBonus == null ? 1 : FRONT.pactAlertBonus);
      front.buff = false;
    }
    const og = ensureOwnerGroup(st);
    const groupIntel = Math.min(GROUP.intelCap || 2, og.intel || 0);
    if (groupIntel > 0) og.intel = Math.max(0, (og.intel || 0) - groupIntel);
    og.lastIntelBonus = groupIntel;
    const res = ensureResistance(st);
    let resistanceAlert = 0;
    if (res && res.buff) {
      resistanceAlert = Math.max(0, RES.radioAlertBonus == null ? 1 : RES.radioAlertBonus);
      res.buff = false;
    }
    st.night += 1;
    const cfg = nightConfig(st.night);
    st.nightCfg = cfg;
    st.vi = 0;
    st.result = null;
    st.settle = null;
    st.battle = null;
    st.lastExpedition = null;
    st.nightSheltered = 0;
    st.nightKilled = 0;
    st.nightWrong = 0;
    st.nightLoss = 0;
    st.entity = null;
    if (st.house) st.house.toxin = null;
    st.recap = [];
    const scouts = ((st.house && st.house.humans) || []).filter(h => h.assignment === 'scout').length;
    st.alertBonus = Math.min(2, scouts);
    st.groupAlertBonus = groupIntel;
    st.resistanceAlertBonus = resistanceAlert;
    st.unitedFrontAlertBonus = frontAlert;
    st.alert = 3 + st.alertBonus + groupIntel + resistanceAlert + frontAlert;
    st.ammo = D.ECONOMY.ammo.shotgunPerNight;

    /* 官方播报 */
    st.broadcast = makeBroadcast(st, cfg);

    /* 访客序列：主线脚本优先，其余夜走随机+原著角色替换 */
    const script = D.NIGHT_SCRIPTS && D.NIGHT_SCRIPTS[st.night];
    const count = script ? script.length : Math.max(1, Math.min(6, cfg.visitors));
    st.visitors = [];
    st.vi = -1;
    if (script) {
      script.forEach(entry => {
        if (entry && entry.script) {
          st.vi = st.visitors.length;
          st.visitors.push(makeScriptVisitor(st, cfg, entry.script));
          return;
        }
        const cid = typeof entry === 'string' ? entry : entry.canon;
        const c = D.CANON.find(x => x.id === cid);
        if (c) {
          st.vi = st.visitors.length;
          st.visitors.push(makeCanonVisitor(st, cfg, c));
        } else {
          st.vi = st.visitors.length;
          st.visitors.push(makeVisitor(st, cfg));
        }
      });
    } else {
      for (let i = 0; i < count; i++) {
        st.vi = i;
        const v = makeVisitor(st, cfg);
        v.suspicion = scoreOf(st, v);
        st.visitors.push(v);
      }
      /* 非脚本夜保留原著角色替换 */
      const canon = D.CANON && D.CANON.find(c => c.night === st.night && !c.isImpostor);
      const canonClosed = canon && ((st.canonRejected || []).includes(canon.id) || (st.canonDead || []).includes(canon.id));
      if (canon && !canonClosed && !st.house.humans.some(h => h.canon === canon.id)) {
        st.vi = 0;
        st.visitors[0] = makeCanonVisitor(st, cfg, canon);
      }
    }
    st.vi = 0;
    st.phase = 'night';
    track(st, 'night_start', { night: st.night, visitors: count, rate: cfg.impostorRate });
    return st;
  }

  function makeBroadcast(st, cfg) {
    const night = cfg.night;
    const fixed = D.NIGHT_BROADCASTS && D.NIGHT_BROADCASTS[night];
    if (fixed) return Object.assign({}, fixed);
    const accuracy = cfg.accuracy == null ? 0.7 : cfg.accuracy;
    const truthful = rnd(st) < accuracy;
    const pool = D.FEATURES.filter(f => f.unlockNight <= night && f.slot !== 'talk');
    let feat, text;
    if (truthful) {
      feat = pick(st, pool.filter(f => f.weight > 0));
    } else if (rnd(st) < 0.55 && pool.some(f => f.type === 'counter')) {
      /* 最恶毒的一种：官方把「真人特征」说成伪人特征 */
      feat = pick(st, pool.filter(f => f.type === 'counter'));
    } else {
      feat = pick(st, pool.filter(f => f.weight > 0));
    }
    const tpl = truthful ? pick(st, D.BROADCAST_RIGHT) : pick(st, D.BROADCAST_WRONG);
    text = tpl.replace('{feature}', F[feat.id].name);
    return { featureId: feat.id, truthful, text, warn: null };
  }

  const current = st => st.visitors[st.vi] || null;

  /* ---------------------------------------------------------------- 观察 */
  function observe(st, slotId) {
    const v = current(st);
    const slot = D.SLOTS.find(s => s.id === slotId);
    if (!v || !slot) return { ok: false, reason: '没有目标' };
    if (v.revealed.includes(slotId)) return { ok: false, reason: '这个位置已经看过了' };
    if (st.alert < slot.cost) return { ok: false, reason: '警觉值不够了' };

    st.alert -= slot.cost;
    v.revealed.push(slotId);
    const entries = [];
    const isHit = v.features.some(id => F[id] && F[id].slot === slotId);

    const canon = v.canon ? D.CANON.find(c => c.id === v.canon) : null;
    const custom = (v.clues && v.clues[slotId]) || (canon && canon.clues && canon.clues[slotId]);
    const visible = v.features.filter(id => F[id] && F[id].slot === slotId);
    if (custom) {
      const list = Array.isArray(custom) ? custom : [custom];
      list.forEach(e => entries.push({
        featureId: e.featureId || null,
        text: e.text,
        short: e.short,
        tone: e.tone || (v.isImpostor ? 'warn' : 'neutral')
      }));
      const covered = entries.map(e => e.featureId).filter(Boolean);
      visible.forEach(id => {
        if (covered.includes(id)) return;
        entries.push({
          featureId: id,
          text: F[id].tell || F[id].short,
          short: F[id].short,
          tone: F[id].weight > 0 ? 'warn' : 'good'
        });
      });
    } else if (visible.length) {
      visible.forEach(id => entries.push({ featureId: id, text: F[id].tell || F[id].short, short: F[id].short, tone: F[id].weight > 0 ? 'warn' : 'good' }));
    } else {
      const others = v.features.filter(id => F[id]).map(id => F[id]);
      const cleanText = cleanLineFor(slotId, st, v);
      entries.push({ featureId: null, text: cleanText.text, short: cleanText.short, tone: 'neutral' });
    }

    /* 走廊额外：同伴 */
    if (slotId === 'hall' && v.hasCompanion) {
      entries.push({
        featureId: 'companion', tone: 'warn',
        short: '走廊：还有一个人影',
        text: '走廊尽头还站着一个人。你数了一下——门外这位，加上那个人，正好两个影子。'
      });
    }
    /* 脚部：影子 */
    if (slotId === 'feet' && v.features.includes('shadow_wrong') && chance(st, 0.35)) {
      entries.push({ featureId: 'shadow_wrong_extra', tone: 'warn', short: '影子：比人慢半拍', text: '他抬手的瞬间，影子晚了半秒才跟上来。' });
    }
    /* 照明设施：一定给完整信息；否则小概率模糊 */
    if (!custom && !st.facilities.lighting && chance(st, 0.12)) {
      entries.push({ featureId: 'blur', tone: 'muted', short: '看不太清', text: '门缝的光太窄，你看不真切。也许该装一盏灯。' });
    }

    if (!v.seen) v.seen = [];
    entries.forEach(e => { if (e.short) v.seen.push(e.short); });
    track(st, 'observe_click', { slot: slotId, hit: isHit });
    return { ok: true, slot: slotId, entries };
  }

  function cleanLineFor(slotId, st, v) {
    const f = D.FEATURES.find(x => x.slot === slotId && x.clean);
    if (f) return { text: f.clean, short: f.cleanShort || f.short };
    const map = {
      face: { text: '一张普通的脸，眼白有血丝，睫毛上挂着灰。', short: '脸：正常' },
      hand: { text: '手指粗糙，指甲剪得不齐，缝里有灰。', short: '手：正常' },
      feet: { text: '鞋是一双旧的帆布鞋，鞋带断了一根。', short: '脚下：正常' },
      body: { text: '衣服皱巴巴，口袋鼓着，看不出装了什么。', short: '全身：正常' },
      hall: { text: '走廊里只有他一个人，声控灯灭了大半。', short: '走廊：只有他' }
    };
    return map[slotId] || { text: '看不出什么。', short: '正常' };
  }

  /* ---------------------------------------------------------------- 对话 */
  function ask(st, qid) {
    const v = current(st);
    if (!v) return { ok: false, reason: '没有目标' };
    if (v.asked.includes(qid)) return { ok: false, reason: '问过了' };
    if (v.asked.length >= 3) return { ok: false, reason: '只能问三句' };
    v.asked.push(qid);
    const a = v.answers[qid];
    track(st, 'talk_question', { q: qid });
    return { ok: true, qid, text: a ? a.text : '他张了张嘴，没出声。', left: 3 - v.asked.length };
  }

  /* ---------------------------------------------------------------- 决策 */
  function decide(st, action) {
    const v = current(st);
    if (!v) return { ok: false };
    const res = { ok: true, action, truth: v.isImpostor ? 'impostor' : 'human', visitor: v };
    st.stats.decisions += 1;

    if (action === 'shoot') {
      if (st.ammo <= 0) return { ok: false, reason: '没有子弹了' };
      st.ammo -= 1;
      if (v.isImpostor) {
        const killReward = st.night >= 3 ? D.ECONOMY.rewards.killImpostor : 0;
        st.gold += killReward;
        st.reputation = clamp(st.reputation + 5, 0, 100);
        st.stats.kills += 1;
        st.nightKilled += 1;
        st.stats.correct += 1;
        res.text = v.shootText || D.TEXT.shootImpostor;
        res.blood = 'black';
        res.delta = { gold: killReward, rep: +5 };
        const loot = pick(st, ['子弹 ×2', '木板 ×3', '零件 ×1']);
        res.loot = loot;
        track(st, 'decision', { action, truth: 'impostor', correct: true });
      } else {
        const before = st.gold;
        st.gold = Math.max(0, st.gold + D.ECONOMY.penalty.killHumanGold);
        const lost = before - st.gold;
        st.reputation = clamp(st.reputation + D.ECONOMY.rep.killHuman, 0, 100);
        st.stats.wrongKills += 1;
        st.nightWrong += 1;
        st.stats.misjudge += 1;
        st.memorial.push({ name: v.name, night: st.night });
        res.text = v.shootText || D.TEXT.shootHuman;
        res.blood = 'red';
        res.delta = { gold: -lost, rep: -30 };
        res.grim = true;
        if (v.threat) res.humanThreat = true;
        track(st, 'misjudge', { night: st.night, name: v.name });
      }
    } else if (action === 'open') {
      if (v.isImpostor) {
        const list = ensureImpostors(st);
        const recordId = 'i' + (st.nextImpostorId || list.length + 1);
        st.nextImpostorId = (st.nextImpostorId || list.length + 1) + 1;
        ensureRooms(st);
        const floor = currentFloor(st);
        const room = autoRoom(st, true, floor);
        list.push({
          id: recordId,
          name: v.name,
          tag: v.tag && v.tag.name ? v.tag.name : '访客',
          canon: v.canon || null,
          night: st.night,
          features: (v.features || []).slice(),
          seen: (v.seen || []).slice(),
          traits: (v.features || []).filter(id => F[id] && F[id].weight > 0).map(id => F[id].name),
          room,
          floor,
          killed: false
        });
        st.house.impostors += 1;
        st.stats.misjudge += 1;
        res.text = v.openText || D.TEXT.openImpostor;
        res.recordId = recordId;
        res.delta = { rep: 0 };
        track(st, 'decision', { action, truth: 'impostor', correct: false });
      } else {
        const entrants = (v.pair && Array.isArray(v.pair.members) && v.pair.members.length)
          ? v.pair.members
          : [v];
        const floor = currentFloor(st);
        entrants.forEach(p => {
          ensureRooms(st);
          const room = autoRoom(st, false, floor);
          st.house.humans.push(normalizeHuman(st, {
            name: p.name, tag: p.tag || v.tag.name, loyalty: 100,
            canon: v.canon || null, role: p.role || v.role || '', bio: p.bio || v.bio || '', quote: p.quote || v.quote || '',
            job: v.job || '', survivorType: v.survivorType || '', threat: !!p.threat, room, floor
          }));
        });
        st.nightSheltered += entrants.length;
        st.stats.sheltered += entrants.length;
        st.stats.correct += 1;
        const shelterGold = D.ECONOMY.rewards.shelterHuman * entrants.length;
        st.gold += shelterGold;
        const over = overCapacity(st);
        st.reputation = clamp(st.reputation + (over ? 1 : D.ECONOMY.rep.shelterHuman), 0, 100);
        const openBase = v.openText || D.TEXT.openHuman;
        res.text = over ? openBase + (entrants.length > 1 ? '\n床位不够了，他们只能挤在地上。' : '\n床位不够了，他只能睡在地上。') : openBase;
        res.delta = { gold: shelterGold, rep: over ? +1 : +3 };
        track(st, 'decision', { action, truth: 'human', correct: true, over, entrants: entrants.length });
      }
    } else if (action === 'reject') {
      st.stats.rejected += 1;
      if (v.canon) (st.canonRejected = st.canonRejected || []).push(v.canon);
      if (v.leavesOnReject) {
        res.text = v.rejectText || D.TEXT.rejectZhong;
        res.delta = { rep: 0 };
        track(st, 'decision', { action, truth: 'human', correct: false, leaves: true });
      } else if (v.isImpostor) {
        res.text = D.TEXT.rejectImpostor;
        res.delta = { rep: 0 };
        st.stats.correct += 1;
        track(st, 'decision', { action, truth: 'impostor', correct: true });
      } else {
        st.reputation = clamp(st.reputation + D.ECONOMY.rep.rejectHuman, 0, 100);
        st.stats.misjudge += 1;
        if (v.canon) (st.canonDead = st.canonDead || []).push(v.canon);
        let dead = chance(st, 0.3);
        if (dead) {
          st.stats.wrongKills += 0; /* 不算你杀，但记在账上 */
          res.text = D.TEXT.rejectHuman + '\n第二天早上，你听说他冻死在楼道里。';
          res.grim = true;
          st.memorial.push({ name: v.name, night: st.night, faint: true });
        } else {
          res.text = D.TEXT.rejectHuman;
        }
        res.delta = { rep: -5 };
        track(st, 'decision', { action, truth: 'human', correct: false });
      }
    }

    res.suspicion = scoreOf(st, v);
    v.verdict = action;
    st.result = res;
    return res;
  }

  function nextVisitor(st) {
    st.result = null;
    st.vi += 1;
    st.alert = Math.max(st.alert, 0);
    if (st.vi >= st.visitors.length) return { done: true };
    return { done: false, visitor: st.visitors[st.vi] };
  }

  /* ------------------------------------------------------------ 苍白男事件 */
  function paleManActive(st) {
    return !!(st && st.phase === 'pale_man' && st.paleMan && !st.paleMan.resolved);
  }

  function paleRequirement(st, pm) {
    const test = pm && pm.test;
    if (!test) return null;
    const humans = st.house.humans ? st.house.humans.length : 0;
    const impostors = st.house.impostors || 0;
    const noImpostors = !!test.noImpostors;
    return {
      need: test.need,
      noImpostors,
      humans,
      impostors,
      met: humans >= test.need && (!noImpostors || impostors === 0)
    };
  }

  function beginPaleMan(st, now, mode) {
    const t = now == null ? Date.now() : now;
    const prev = st.paleMan;
    const m = mode || 'first';
    const schedule = PALE.schedule || [];
    let test = null;
    let testIndex = null;
    let heading = '这不是普通访客';
    let prompt = PALE.prompt || '';
    let question = PALE.question || '';
    let options = (PALE.options || []).map(o => Object.assign({}, o));
    let openedTitle = '他俯下身，看着你';
    let openedText = '门外站着一个高得离谱的男人。西装笔挺，脸色苍白，头顶几乎触到走廊的天花板。他很有礼貌地低下头。';

    if (m === 'revisit') {
      testIndex = prev && prev.nextTestIndex != null ? prev.nextTestIndex : 0;
      const planned = schedule[testIndex] || {
        night: st.night + (PALE.revisitDelayNights || 2),
        need: PALE.revisitNeed || 2,
        noImpostors: false,
        heading: '他又来了',
        prompt: '门外传来有节奏的敲门声。系统提示：神秘访客抵达。请在 30 秒内开门迎接，否则访客将无视防御强行进入。',
        question: '这间屋子里有两位或以上的住客吗？'
      };
      test = { need: planned.need, noImpostors: !!planned.noImpostors, night: planned.night };
      heading = planned.heading || '他又来了';
      prompt = planned.prompt;
      question = planned.question;
      options = [
        {
          id: 'yes',
          label: '做到了。屋里有至少 ' + test.need + ' 名住客' + (test.noImpostors ? '，没有伪人' : '') + '。'
        },
        { id: 'no', label: '还没做到。' },
        { id: 'silence', label: '沉默，不回答。' }
      ];
      openedTitle = '他的视线越过你';
      openedText = '门外还是那个高得离谱的男人。这一次，他没有寒暄。他的视线越过你的肩膀，慢慢清点着屋里的人数。';
    } else if (m === 'boss') {
      test = {
        need: PALE.bossNeed || 4,
        noImpostors: PALE.bossNoImpostors !== false,
        night: PALE.bossNight || 7
      };
      heading = '第 7 夜 · Boss 夜';
      prompt = PALE.bossPrompt || '第 7 夜结算后，门外传来了缓慢的脚步声。系统提示：苍白男试炼。请在 30 秒内开门迎接，否则他将强行进入。';
      question = PALE.bossQuestion || '第 7 夜的试炼：让我看到四位住客，而且屋里不能有任何一个伪人。你做到了吗？';
      options = [
        {
          id: 'yes',
          label: '我做到了。屋里有至少 ' + test.need + ' 名住客' + (test.noImpostors ? '，没有伪人' : '') + '。'
        },
        { id: 'no', label: '我没有达到要求。' },
        { id: 'silence', label: '沉默，不回答。' }
      ];
      openedTitle = '他站在门外，没有笑';
      openedText = '走廊里的灯全灭了。门外的苍白男人比上次更近，几乎贴着门缝。他的声音很轻，却没有留下任何拒绝的余地。';
    }

    const carryVisit = m === 'boss' && prev;
    st.phase = 'pale_man';
    st.paleMan = {
      active: true,
      resolved: false,
      running: true,
      opened: false,
      mode: m,
      visit: prev && prev.visit ? prev.visit + 1 : 1,
      night: st.night,
      test,
      testIndex,
      heading,
      openedTitle,
      openedText,
      startedAt: t,
      totalMs: PALE.durationMs,
      remainingMs: PALE.durationMs,
      prompt,
      question,
      options,
      answer: null,
      outcome: null,
      title: '',
      text: '',
      consequences: [],
      loss: { humans: 0, door: 0 },
      forcedEntry: false,
      truthful: null,
      nextVisitNight: carryVisit ? prev.nextVisitNight || null : null,
      nextVisitNeed: carryVisit ? prev.nextVisitNeed || null : null,
      nextVisitNoImpostors: carryVisit ? !!prev.nextVisitNoImpostors : false,
      nextTestIndex: carryVisit ? prev.nextTestIndex : null,
      willReturn: carryVisit ? !!prev.willReturn : false,
      bossCleared: false,
      resolvedAt: null
    };
    track(st, 'pale_man_start', { night: st.night, mode: m, remainingMs: PALE.durationMs });
    return st.paleMan;
  }

  /* 纯函数式推进倒计时：返回剩余毫秒；不改变已结束事件 */
  function paleManElapse(st, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved) return 0;
    if (!pm.running) return Math.max(0, pm.remainingMs);
    const t = now == null ? Date.now() : now;
    const started = pm.startedAt == null ? t : pm.startedAt;
    pm.remainingMs = Math.max(0, pm.remainingMs - Math.max(0, t - started));
    pm.startedAt = t;
    return pm.remainingMs;
  }

  function paleManPause(st, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved || !pm.running) return pm ? Math.max(0, pm.remainingMs) : 0;
    const rem = paleManElapse(st, now);
    pm.running = false;
    pm.startedAt = null;
    return rem;
  }

  function paleManResume(st, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved || pm.opened) return false;
    if (!pm.running) {
      pm.running = true;
      pm.startedAt = now == null ? Date.now() : now;
    }
    return true;
  }

  function paleManOpen(st, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved) return pm;
    if (pm.opened) return pm;
    paleManElapse(st, now);
    if (pm.remainingMs <= 0) {
      resolvePaleMan(st, 'timeout', now);
      return pm;
    }
    pm.running = false;
    pm.opened = true;
    pm.startedAt = null;
    track(st, 'pale_man_open', { night: st.night, remainingMs: pm.remainingMs });
    return pm;
  }

  function paleManTick(st, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved || !pm.running) return pm;
    paleManElapse(st, now);
    if (pm.remainingMs <= 0) resolvePaleMan(st, 'timeout', now);
    return pm;
  }

  function paleManForceEntry(st, pm, doorLoss) {
    const present = st.house.humans.filter(h => !h.away);
    const others = present.length;
    if (doorLoss > 0) {
      st.door.hp = Math.max(0, st.door.hp - doorLoss);
      pm.loss.door = Math.min(doorLoss, pm.loss.door + doorLoss);
    }
    pm.forcedEntry = true;
    if (others > 0) {
      const victim = present[present.length - 1];
      st.house.humans = st.house.humans.filter(h => h !== victim);
      pm.loss.humans = 1;
      pm.consequences.push(`失去住客：${victim.name}`);
      st.stats.paleManLoss = (st.stats.paleManLoss || 0) + 1;
    } else {
      st.over = {
        type: 'pale_man',
        text: '屋里没有第二个人能替你回答。那一夜之后，没有人再见过你。'
      };
      pm.consequences.push('屋里没有别人替你挡下这一夜。');
    }
    if (doorLoss > 0) pm.consequences.push(`门耐久 −${doorLoss}`);
    if (st.door.hp <= 0 && !st.over) {
      st.over = { type: 'pale_man', text: '门被整个扯了下来。你只来得及退到床边。' };
      pm.consequences.push('门被扯开。');
    }
  }

  function resolvePaleMan(st, reason, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved) return pm;
    pm.resolved = true;
    pm.running = false;
    pm.startedAt = null;
    pm.answer = reason === 'yes' || reason === 'no' ? reason : (reason === 'silence' ? 'silence' : null);
    pm.resolvedAt = now == null ? Date.now() : now;
    const mode = pm.mode || 'first';

    if (mode === 'first') {
      const others = st.house.humans.filter(h => !h.away).length;
      const hasOthers = others > 0;

      if (reason === 'yes' && hasOthers) {
        pm.outcome = 'covered';
        pm.truthful = true;
        pm.title = '他失望地离开了';
        pm.text = '“那您可真是幸运啊，林川先生。希望您下次还能这么幸运。”他往屋里扫了一眼，像是清点了每一张脸。“两天后我还会再来。希望到时候，这间屋子里能有两位或以上的住客。”说完，他鞠了一躬，退进走廊的黑暗里。';
      } else if (reason === 'no' && hasOthers) {
        pm.outcome = 'lie';
        pm.truthful = false;
        pm.title = '他看穿了你的谎话';
        pm.text = '“您在说谎。”他的笑容没有变，门闩却自己弹开了。他跨进门，低头点了一个人的名字。那人被带进走廊时没有发出声音。他离开前替你把门轻轻带上。“两天后见，林川先生。”';
        paleManForceEntry(st, pm, 2);
      } else if (reason === 'yes' && !hasOthers) {
        pm.outcome = 'lie';
        pm.truthful = false;
        pm.title = '他看穿了你的谎话';
        pm.text = '“屋里还有人？”他偏了偏头，笑容慢慢消失了。“您在骗我。”他跨进门，屋里空无一人。门在他身后合上。';
        paleManForceEntry(st, pm, 2);
      } else if (reason === 'no' && !hasOthers) {
        pm.outcome = 'uncovered';
        pm.truthful = true;
        pm.title = '门没有替你挡住他';
        pm.text = '“太遗憾了。”他俯下身，苍白的脸贴近门缝。屋里没有别人能替你回答。那一夜之后，走廊里安静了很久。';
        paleManForceEntry(st, pm, 4);
      } else if (reason === 'silence') {
        pm.outcome = 'silence';
        pm.truthful = null;
        pm.title = '沉默也是一种回答';
        pm.text = '你没有回答。他等了三秒，门闩从里面弹开了。他跨过门槛，在屋里站了一会儿，才慢慢转过身。门框上留下了一道很深的裂口。';
        paleManForceEntry(st, pm, 4);
      } else {
        /* timeout：30 秒内没有开门，无视防御强行进入 */
        pm.outcome = 'timeout';
        pm.truthful = null;
        pm.title = '三十秒到了';
        pm.text = '倒计时归零。门锁发出一声很轻的脆响，门自己开了。他低头跨进屋里，视线越过你，落在屋里其他人身上。等他离开时，门框已经裂开，屋里少了一个人。';
        paleManForceEntry(st, pm, 4);
      }

      if (!st.over) {
        const firstTest = (PALE.schedule || [])[0];
        if (firstTest) {
          pm.nextVisitNight = firstTest.night;
          pm.nextVisitNeed = firstTest.need;
          pm.nextVisitNoImpostors = !!firstTest.noImpostors;
          pm.nextTestIndex = 0;
        } else {
          pm.nextVisitNight = st.night + (PALE.revisitDelayNights || 2);
          pm.nextVisitNeed = PALE.revisitNeed || 2;
          pm.nextVisitNoImpostors = false;
          pm.nextTestIndex = 0;
        }
        pm.willReturn = true;
      }
    } else {
      const req = paleRequirement(st, pm) || { need: 0, noImpostors: false, humans: 0, impostors: 0, met: false };
      const passed = reason === 'yes' && req.met;

      if (passed) {
        pm.truthful = true;
        if (mode === 'boss') {
          pm.outcome = 'boss_passed';
          pm.title = '第 7 夜试炼：通过';
          pm.text = '“真让人意外……四位住客，没有哪怕一个伪人。”他微微颔首，“您通过了第 7 夜的试炼。”';
          pm.consequences.push('第 7 夜 Boss 试炼通过。');
          pm.bossCleared = true;
        } else {
          pm.outcome = 'test_passed';
          pm.title = '您通过了测试';
          const nextIdx = (pm.testIndex == null ? 0 : pm.testIndex) + 1;
          const nextTest = (PALE.schedule || [])[nextIdx];
          if (nextTest) {
            pm.nextTestIndex = nextIdx;
            pm.nextVisitNight = nextTest.night;
            pm.nextVisitNeed = nextTest.need;
            pm.nextVisitNoImpostors = !!nextTest.noImpostors;
            pm.willReturn = true;
            pm.text = '“恭喜您还活着，林川先生。看来您已经习惯了这个检查。”他顿了顿，“下一次，我要看到 ' + nextTest.need + ' 名住客' + (nextTest.noImpostors ? '，而且不能有任何一个伪人' : '') + '。' + (nextTest.gapDays || 5) + ' 天后，我再来。”';
          } else {
            pm.nextTestIndex = null;
            pm.nextVisitNight = null;
            pm.nextVisitNeed = null;
            pm.nextVisitNoImpostors = false;
            pm.willReturn = false;
            pm.text = '“恭喜您还活着，林川先生。您已经通过了所有的测试。”他最后看了一眼屋里的人，转身走进走廊的黑暗。';
          }
        }
      } else {
        pm.outcome = mode === 'boss' ? 'boss_failed' : 'test_failed';
        pm.truthful = reason === 'yes' ? req.met : reason === 'no' ? !req.met : null;
        pm.title = mode === 'boss' ? '第 7 夜试炼：失败' : '您没有通过测试';
        pm.text = '“很遗憾。没有达到要求的人，不能继续留在这里。”他没有提高音量，只是抬起眼。门缝里的黑暗漫了进来。';
        pm.consequences.push('本次要求：住客 ≥ ' + req.need + (req.noImpostors ? '，且屋内伪人 0' : ''));
        pm.consequences.push('当时屋内：住客 ' + req.humans + '，伪人 ' + req.impostors);
        if (reason === 'timeout') pm.consequences.push('你没有在三十秒内开门。');
        if (!st.over) {
          st.over = {
            type: 'pale_man',
            text: mode === 'boss'
              ? '你没有通过第 7 夜的试炼。走廊的灯灭了下去，门再也没有被推开。'
              : '你没有通过苍白男的测试。走廊的灯灭了下去，门再也没有被推开。'
          };
        }
      }
    }

    pm.active = false;
    pm.hidImpostor = st.house.impostors > 0;
    track(st, 'pale_man_resolve', {
      night: st.night, reason, outcome: pm.outcome,
      humansLost: pm.loss.humans, doorLost: pm.loss.door, over: !!st.over
    });
    return pm;
  }

  function paleManAnswer(st, optionId, now) {
    const pm = st && st.paleMan;
    if (!pm || pm.resolved) return pm;
    if (!pm.opened) return pm;
    if (optionId === 'silence') return resolvePaleMan(st, 'silence', now);
    if (optionId === 'yes' || optionId === 'no') return resolvePaleMan(st, optionId, now);
    return pm;
  }

  function leavePaleMan(st) {
    const pm = st && st.paleMan;
    if (!pm || !pm.resolved) return { ok: false, reason: '事件尚未结束' };
    if (st.over) {
      st.phase = 'over';
      return { ok: false, over: true, state: st };
    }
    st.phase = 'night';
    st.result = null;
    return { ok: true, night: startNight(st) };
  }

  /* -------------------------------------------------------------- 夜半事件 */
  /* ------------------------------------------------------- M3 屋内伪人清查 */
  function clearHouseImpostors(st) {
    ensureImpostors(st).forEach(r => { if (!r.resolved) r.resolved = true; });
    st.house.impostorList = [];
    st.house.impostors = 0;
  }

  function entityHint(rec) {
    if (rec.seen && rec.seen.length) return '你记得：' + rec.seen.slice(0, 2).join('；');
    if (rec.traits && rec.traits.length) return '它身上带着：' + rec.traits.slice(0, 2).join('、');
    return '你没能看清它的脸。';
  }

  function makeEntityState(st, records) {
    ensureHumans(st);
    const suspects = [];
    st.house.humans.filter(h => !h.away).forEach(h => {
      suspects.push({
        id: 'human:' + h.id, kind: 'human', refId: h.id,
        name: h.name, tag: h.tag || '住客',
        hint: '呼吸平稳，手心还是热的。',
        clues: [], asked: 0, observed: false,
        resolved: false, outcome: null
      });
    });
    records.forEach(r => {
      suspects.push({
        id: 'imp:' + r.id, kind: 'impostor', refId: r.id,
        name: r.name, tag: r.tag || '住客', hint: entityHint(r),
        clues: (r.seen || []).slice(),
        asked: 0, observed: false,
        resolved: false, outcome: null
      });
    });
    for (let i = suspects.length - 1; i > 0; i--) {
      const j = Math.floor(rnd(st) * (i + 1));
      const t = suspects[i]; suspects[i] = suspects[j]; suspects[j] = t;
    }
    return {
      active: true, resolved: false, success: false,
      title: ENTITY.title || '凌晨三点', intro: ENTITY.intro || '',
      suspects, mistakes: 0, maxMistakes: ENTITY.maxMistakes || 1,
      killed: 0, askedCount: 0, observedCount: 0, voteCount: 0,
      focusId: null, transcript: [], events: [], resultText: '', result: null
    };
  }

  /* M3 第三切片：凌晨三点提审（问话 / 观察 / 投票处决） */
  function pushEntityTranscript(ent, entry) {
    ent.transcript = Array.isArray(ent.transcript) ? ent.transcript : [];
    ent.transcript.push(entry);
    if (ent.transcript.length > 8) ent.transcript.shift();
  }

  function entityAsk(st, suspectId) {
    const ent = st && st.entity;
    if (!ent || st.phase !== 'entity') return { ok: false, reason: '现在没有需要提审的人' };
    const s = ent.suspects.find(x => x.id === suspectId);
    if (!s) return { ok: false, reason: '找不到这个人' };
    if (s.resolved) return { ok: false, reason: '这个人已经不会回答了' };
    if ((s.asked || 0) >= 2) return { ok: false, reason: '该问的都问过了，再问也问不出新的。' };
    const n = s.asked || 0;
    let reply;
    if (s.kind === 'impostor') {
      const lines = [
        '我一直睡着。听见你叫我才醒的。（它说这句话时，胸口几乎没有起伏）',
        '……你问得太多了。门在响，你没听见吗？（它在把话头引开）'
      ];
      reply = lines[Math.min(n, lines.length - 1)];
      if (n === 0 && s.clues && s.clues.length) reply += ` 手电扫过时，你注意到：${s.clues[0]}。`;
    } else {
      const lines = [
        '我、我没睡……一直在听走廊里的声音。',
        '刚才有人翻身，不止一个。我没敢睁眼。'
      ];
      reply = lines[Math.min(n, lines.length - 1)];
    }
    s.asked = n + 1;
    ent.focusId = s.id;
    ent.askedCount = (ent.askedCount || 0) + 1;
    pushEntityTranscript(ent, { type: 'ask', suspectId: s.id, name: s.name, kind: s.kind, text: reply });
    track(st, 'entity_ask', { suspect: s.name, question: n + 1 });
    return { ok: true, text: reply, suspect: s, kind: s.kind, question: n + 1 };
  }

  function entityObserve(st, suspectId) {
    const ent = st && st.entity;
    if (!ent || st.phase !== 'entity') return { ok: false, reason: '现在没有需要观察的人' };
    const s = ent.suspects.find(x => x.id === suspectId);
    if (!s) return { ok: false, reason: '找不到这个人' };
    if (s.resolved) return { ok: false, reason: '这个人已经不会再动了' };
    if (s.observed) return { ok: false, reason: '刚才已经看过了。' };
    s.observed = true;
    ent.focusId = s.id;
    ent.observedCount = (ent.observedCount || 0) + 1;
    let text;
    if (s.kind === 'impostor') {
      const clue = (s.clues && s.clues.length) ? s.clues[0] : '坐起来的姿势不对，关节发出干响';
      text = `手电光扫过去。${clue}。`;
    } else {
      text = '你蹲下去看：胸口起伏均匀，手心温热，呼吸是人的节奏。';
    }
    pushEntityTranscript(ent, { type: 'observe', suspectId: s.id, name: s.name, kind: s.kind, text });
    track(st, 'entity_observe', { suspect: s.name });
    return { ok: true, text, suspect: s, kind: s.kind };
  }

  function toxinChance(st) {
    const hasNurse = !!st.facilities.clinic && st.house.humans.some(h => h.assignment === 'clinic');
    let p = TOXIN.baseChance || 0.45;
    if (st.facilities.lighting) p -= TOXIN.lightingReduction || 0;
    if (st.facilities.clinic) p -= (TOXIN.clinicReduction || 0);
    if (hasNurse) p -= 0.05;
    return Math.max(TOXIN.minChance || 0.10, p);
  }

  function pickKillVictim(st, impRecord) {
    ensureRooms(st);
    const imp = impRecord || (st.house.impostorList || []).find(r => !r.killed) || null;
    const room = imp && imp.room ? imp.room : 'common';
    const floor = imp && imp.floor ? imp.floor : 1;
    const onFloor = st.house.humans.filter(h => (h.floor || 1) === floor && !h.away);
    /* 同楼层同房间优先：伪人就在屋里，房间保护只挡同层其他房间的隔间伪人 */
    const sameRoom = onFloor.filter(h => h.room === room);
    if (sameRoom.length) return {
      victim: pick(st, sameRoom),
      sameRoom: true,
      room,
      floor,
      impostor: imp
    };
    const vulnerable = onFloor.filter(h => !roomProtected(st, h.room));
    if (vulnerable.length) {
      const victim = pick(st, vulnerable);
      return {
        victim,
        sameRoom: false,
        room: victim.room,
        floor,
        impostor: imp
      };
    }
    return { victim: null, sameRoom: false, room, floor, impostor: imp };
  }

  function applyNightToxin(st, imps) {
    ensureRooms(st);
    const chanceVal = toxinChance(st);
    const exposed = st.house.humans.filter(h => !h.away && !roomProtected(st, h.room));
    const triggered = imps > 0 && exposed.length > 0 && chance(st, chanceVal);
    st.house.toxin = triggered
      ? { night: st.night, affected: exposed.length, chance: chanceVal, affectedIds: exposed.map(h => h.id) }
      : null;
    return st.house.toxin;
  }

  function toxinKillChance(st, info) {
    const hasNurse = !!st.facilities.clinic && st.house.humans.some(h => h.assignment === 'clinic');
    let p = st.facilities.clinic ? (hasNurse ? 0.05 : 0.15) : 0.3;
    if (info && info.sameRoom) p += 0.10;
    if (info && !info.sameRoom) p = Math.max(0.05, p - 0.05);
    if (st.house && st.house.toxin && st.house.toxin.affected > 0) p += 0.05;
    return clamp(p, 0, 0.95);
  }

  function finishEntity(st, success) {
    const ent = st.entity;
    if (!ent) return null;
    ent.resolved = true;
    ent.success = !!success;
    ent.resultText = success ? (ENTITY.successText || '屋里重新安静下来。') : (ENTITY.failureText || '你认错了人。');
    if (!success) st.over = { type: 'entity', text: ent.resultText };
    ent.events.push({ type: 'entity', text: ent.resultText });
    const settle = completeNight(st, ent.events.slice());
    ent.settle = settle;
    st.entity = ent;
    st.phase = st.over ? 'over' : 'settle';
    return ent;
  }

  function entityInspect(st, suspectId) {
    const ent = st && st.entity;
    if (!ent || st.phase !== 'entity') return { ok: false, reason: '现在没有需要清查的人' };
    const s = ent.suspects.find(x => x.id === suspectId);
    if (!s) return { ok: false, reason: '找不到这个人' };
    if (s.resolved) return { ok: false, reason: '这个人已经查过了' };
    ent.focusId = s.id;
    ent.voteCount = (ent.voteCount || 0) + 1;
    if (!Array.isArray(ent.votes)) ent.votes = [];
    ent.votes.push({
      suspectId: s.id, name: s.name, truth: s.kind,
      correct: s.kind === 'impostor', night: st.night
    });

    if (s.kind === 'impostor') {
      const list = ensureImpostors(st);
      const rec = list.find(r => r.id === s.refId);
      if (rec) rec.killed = true;
      st.house.impostorList = list.filter(r => r !== rec);
      st.house.impostors = Math.max(0, (st.house.impostors || 0) - 1);
      if (!st.house.impostorList.length) st.house.impostors = 0;
      s.resolved = true; s.outcome = 'black';
      ent.killed += 1;
      st.stats.entityKills = (st.stats.entityKills || 0) + 1;
      const text = `你一把掀开被子。${s.name}坐起来的姿势不对，关节发出干响。枪响之后，黑色的血慢慢渗进床单。`;
      ent.events.push({ type: 'entity', text });
      const res = { ok: true, correct: true, blood: 'black', suspect: s, text };
      if (!st.house.impostorList.length) {
        const done = finishEntity(st, true);
        res.done = true;
        res.settle = done.settle;
        res.text += '\n' + done.resultText;
      }
      ent.result = res;
      track(st, 'entity_check', { suspect: s.name, truth: 'impostor', correct: true });
      return res;
    }

    const h = st.house.humans.find(x => x.id === s.refId);
    if (h) st.house.humans = st.house.humans.filter(x => x !== h);
    s.resolved = true; s.outcome = 'red';
    ent.mistakes += 1;
    st.stats.wrongKills += 1;
    st.stats.misjudge += 1;
    st.nightWrong += 1;
    const text = `你抓住${s.name}的胳膊。对方挣扎着喊你的名字，温热的、鲜红的血顺着你的手往下滴。`;
    ent.events.push({ type: 'entity', text });
    const res = { ok: true, correct: false, blood: 'red', suspect: s, text };
    if (ent.mistakes >= ent.maxMistakes) {
      const done = finishEntity(st, false);
      res.done = true;
      res.settle = done.settle;
      res.over = st.over;
      res.text += '\n' + done.resultText;
    }
    ent.result = res;
    track(st, 'entity_check', { suspect: s.name, truth: 'human', correct: false });
    return res;
  }

  function midnight(st) {
    const ev = [];
    ensureImpostors(st);
    ensureRooms(st);
    const humans = st.house.humans.filter(h => !h.away).length;
    const imps = st.house.impostors;

    /* M3 第二切片：伪人行动前释放毒素 */
    const toxin = applyNightToxin(st, imps);
    if (toxin) {
      ev.push({
        type: 'uneasy',
        text: `空气里浮起一股甜腻的味道，像放久了的果子。普通隔间里传来翻身的响动，然后就没声了——${toxin.affected} 人吸进了毒素，睡得很沉。`
      });
    }

    /* 进屋的人，各自留下一点痕迹 */
    st.visitors.forEach(v => {
      const TA = v.she ? '她' : '他';
      if (v.verdict === 'reject') {
        if (v.leavesOnReject) {
          ev.push({ type: 'uneasy', text: `钟语琴没有再回来。楼道另一头传来她敲门的声响，三下，不轻不重。` });
          return;
        }
        ev.push({
          type: 'uneasy',
          text: v.isImpostor
            ? `门外的脚步声走远了，又回来。${v.name}在门缝底下站了很久，指节一下一下敲着门板，节奏始终一样。`
            : `门外的脚步声走远了。你听见${v.name}在楼梯口坐下，${TA}没有哭，只是很慢地喘。半夜，那声音没有了。`
        });
        return;
      }
      if (v.verdict !== 'open') return;
      if (v.isImpostor) {
        ev.push({ type: 'in', text: `${v.name}进门时低着头，在门槛上蹭了两下鞋。${TA}没脱鞋，也没看你。` });
      } else if (v.pair && v.pair.members) {
        ev.push({ type: 'in', text: `${v.name}进来后靠着墙坐下，两个人一直攥着彼此的手，谁也没松开。` });
      } else {
        ev.push({ type: 'in', text: `${v.name}进来就靠着墙坐下了，一直在发抖。${TA}把口袋里最后半包饼干放在桌上。` });
      }
    });

    const hiddenImps = st.house.impostorList.filter(r => !r.killed);
    if (hiddenImps.length >= (ENTITY.minImpostors || 2)) {
      st.entity = makeEntityState(st, hiddenImps);
      ev.push({ type: 'entity', text: st.entity.intro });
      st.entity.events = ev.slice();
      st.recap.push(...ev);
      return ev;
    }

    if (imps >= 2) {
      ev.push({ type: 'breach', text: `屋里有两个伪人。凌晨三点，你听见它们同时从床上坐起来。` });
    } else if (imps === 1 && humans >= 1) {
      ensureHumans(st);
      const info = pickKillVictim(st);
      if (!info.victim) {
        ev.push({ type: 'uneasy', text: `伪人在门外站了一夜，没能碰到被保护房间里的人。` });
      } else {
      const p = toxinKillChance(st, info);
      if (chance(st, p)) {
        const victim = info.victim;
        st.house.humans = st.house.humans.filter(h => h !== victim);
        const where = info.sameRoom ? '同房间' : '另一个房间';
        const text = `夜半，你被一声短促的呜咽吵醒。${victim.name}的床是空的，只有一片湿痕。伪人先去了${where}。`;
        ev.push({ type: 'night_kill', text });
        st.house.incidents.push({ type: 'night_kill', night: st.night, name: victim.name, room: victim.room, sameRoom: info.sameRoom, text });
        st.nightLoss = (st.nightLoss || 0) + 1;
        st.stats.nightLoss = (st.stats.nightLoss || 0) + 1;
      } else {
        ev.push({ type: 'uneasy', text: `门外的人一夜没走。你听见指甲沿着门缝，缓慢地来回刮。` });
      }
      }
    }

    if (humans === 0 && st.nightSheltered === 0) {
      ev.push({ type: 'breach', text: '这一夜你没有接纳任何人。按规矩，门外的东西可以进来。' });
    }

    if (st.house.impostors > 0) {
      ensureDefense(st);
      const maintenance = consumeTurretMaintenance(st);
      let dmg = 6 * st.house.impostors + randInt(st, 2, 8);
      let lightReduced = 0;
      if (searchlightActive(st)) {
        lightReduced = Math.min(dmg, TURRET.searchlightBreachReduction || 0);
        dmg -= lightReduced;
      }
      st.door.hp = Math.max(0, st.door.hp - dmg);
      ev.push({
        type: 'door',
        text: `门被撞了三下，门框上落了灰。耐久 −${dmg}。` +
          (maintenance > 0 ? `炮塔夜间维护：弹药 −${maintenance}。` : '') +
          (lightReduced > 0 ? `探照灯扫过走廊，撞击伤害 −${lightReduced}。` : '')
      });
      if (st.door.hp <= 0) {
        const battle = resolveDefense(st);
        battle.maintenance = maintenance;
        const floorLines = (battle.floors || []).length > 1
          ? battle.floors.map(b => {
            const fd = floorDef(b.floor);
            return `${fd ? fd.name : b.floor + '层'}：` +
              (b.turrets > 0 ? `弹药 −${b.shots}、削去 ${b.damage} 点${b.killed ? `、击退 ${b.killed} 个` : ''}` : '没有炮塔拦截') +
              (b.searchlight ? `（探照灯 +${b.lightBonus}/发）` : '');
          }).join('；')
          : '';
        if (battle.held) {
          ev.push({
            type: 'battle',
            text: `炮塔开火了。弹药 −${battle.shots}，削去 ${battle.damage} 点攻势，击退 ${battle.killed} 个伪人。` +
              (battle.searchlight ? `探照灯增伤 +${battle.lightBonus}/发。` : '') +
              (floorLines ? `各层战况：${floorLines}。` : '') +
              `门已经碎了，但屋里还活着。`
          });
          clearHouseImpostors(st);
        } else {
          const tail = battle.turrets > 0
            ? (battle.shots > 0
              ? `炮塔开火了。弹药 −${battle.shots}，只削去 ${battle.damage} 点攻势。${battle.killed} 个伪人倒下，剩下的撞开了门。`
              : '炮塔没有可用的弹药，没能拦住它们。')
            : '没有炮塔能拦住它们。';
          ev.push({ type: 'battle', text: tail + (battle.searchlight ? `探照灯增伤 +${battle.lightBonus}/发。` : '') + (floorLines ? `各层战况：${floorLines}。` : '') });
          st.over = {
            type: 'breach',
            text: (battle.turrets > 0
              ? '门轴断了，炮塔没能拦住它们。你只来得及退到床边，然后就什么都不知道了。'
              : '门轴断了。你只来得及退到床边，然后就什么都不知道了。')
          };
          ev.push({ type: 'broken', text: '门，守不住了。' });
        }
      } else {
        /* 守住：伪人被赶走 */
        clearHouseImpostors(st);
      }
    }

    st.recap.push(...ev);
    return ev;
  }

  /* ---------------------------------------------------------------- 结算 */
  function makeKillBoard(st) {
    const rows = (D.KILL_BOARD ? D.KILL_BOARD.rivals : []).map(r => Object.assign({}, r));
    rows.push({ name: '林川（你）', room: '404', kills: st.stats.kills, you: true });
    rows.sort((a, b) => (b.kills - a.kills) || (Number(!!b.you) - Number(!!a.you)));
    return {
      area: (D.KILL_BOARD && D.KILL_BOARD.area) || 'C区',
      night: st.night,
      rows: rows.map((r, i) => Object.assign({ rank: i + 1 }, r))
    };
  }

  /* ------------------------------------------------------------ 幸存者岗位 */
  function jobById(id) {
    return (D.JOBS || []).find(j => j.id === id);
  }

  function assignJob(st, humanId, jobId) {
    if (st.phase !== 'settle') return { ok: false, reason: '天亮后才能安排岗位' };
    ensureHumans(st);
    const h = st.house.humans.find(x => x.id === humanId);
    if (!h) return { ok: false, reason: '找不到这名住户' };
    if (h.away) return { ok: false, reason: `${h.name}正在夜间探索，天亮前不能安排岗位` };
    const job = jobById(jobId);
    if (!job) return { ok: false, reason: '没有这个岗位' };
    if (job.facility && !st.facilities[job.facility]) {
      const fac = (D.FACILITIES || []).find(f => f.id === job.facility);
      return { ok: false, reason: `需要先建造${fac ? fac.name : '设施'}` };
    }
    if (h.hurt > 0 && job.id !== 'idle') {
      return { ok: false, reason: `${h.name}正在养伤，今天需要休息` };
    }
    h.assignment = job.id;
    track(st, 'assign_job', { human: h.name, job: job.id });
    return { ok: true, human: h, job, text: `${h.name} 被安排为${job.name}。` };
  }

  function recruit(st, candidateId) {
    if (st.phase !== 'settle') return { ok: false, reason: '天亮后才能招募' };
    ensureHumans(st);
    const c = (st.recruits || []).find(x => x.id === candidateId);
    if (!c || c.recruited) return { ok: false, reason: '这个人已经离开了' };
    const floor = currentFloor(st);
    const fd = floorDef(floor);
    if (floorCount(st, floor) >= floorBedCapacity(st)) {
      return { ok: false, reason: `${fd ? fd.name : '本层'}没有空床位` };
    }
    if (st.gold < c.cost) return { ok: false, reason: '金币不够' };
    st.gold -= c.cost;
    c.recruited = true;
    ensureRooms(st);
    const human = normalizeHuman(st, {
      name: c.name, tag: '投奔者', loyalty: c.loyalty, profession: c.profession,
      specialty: c.specialty, level: c.level, trait: c.trait, assignment: 'idle',
      survivorType: c.profession, room: autoRoom(st, false, floor), floor
    });
    st.house.humans.push(human);
    st.stats.recruits = (st.stats.recruits || 0) + 1;
    track(st, 'recruit', { name: c.name, cost: c.cost, profession: c.profession });
    return { ok: true, name: c.name, human, cost: c.cost };
  }

  /* 按当前岗位结算产出；返回可显示的结果条目。门在夜半被撞坏时不再产出。 */
  function produceYields(st) {
    ensureHumans(st);
    const counts = {};
    st.house.humans.forEach(h => {
      if (h.assignment && h.assignment !== 'idle') counts[h.assignment] = (counts[h.assignment] || 0) + 1;
    });
    const yields = [];
    const jobName = id => (jobById(id) || {}).name || id;

    if (counts.guard) {
      const amount = 2 * counts.guard;
      const before = st.door.hp;
      st.door.hp = Math.min(st.door.max, st.door.hp + amount);
      const actual = Math.round(st.door.hp - before);
      yields.push({
        id: 'guard', name: jobName('guard'), kind: 'door', amount: actual, requested: amount,
        text: actual > 0 ? `守夜人检查了门轴，门耐久 +${actual}。` : '守夜人检查了门轴，门已经完好。'
      });
    }
    if (counts.kitchen) {
      const amount = 2 * counts.kitchen;
      st.food += amount;
      yields.push({ id: 'kitchen', name: jobName('kitchen'), kind: 'food', amount, text: `帮厨端出热食，食物 +${amount}。` });
    }
    if (counts.clinic) {
      const amount = counts.clinic;
      st.reputation = clamp(st.reputation + amount, 0, 100);
      yields.push({ id: 'clinic', name: jobName('clinic'), kind: 'rep', amount, text: `护理给伤员换了药，声望 +${amount}。` });
    }
    if (counts.craft) {
      const amount = 2 * counts.craft;
      st.gold += amount;
      yields.push({ id: 'craft', name: jobName('craft'), kind: 'gold', amount, text: `工匠敲敲打打，金币 +${amount}。` });
    }
    if (counts.explore) {
      const explorers = st.house.humans.filter(h => h.assignment === 'explore' && !(h.hurt > 0));
      let food = 0;
      let gold = 0;
      let ammo = 0;
      const injured = [];
      explorers.forEach(h => {
        let risk = 0.18;
        if (h.specialty === 'combat') risk -= 0.08;
        if ((h.level || 1) >= 2) risk -= 0.04;
        risk = Math.max(0.06, risk);
        if (chance(st, risk)) {
          h.hurt = 1;
          h.assignment = 'idle';
          injured.push(h.name);
          return;
        }
        const roll = rnd(st);
        if (roll < 0.35) food += 2;
        else if (roll < 0.65) gold += 3;
        else ammo += 2;
      });
      if (food > 0) {
        st.food += food;
        yields.push({
          id: 'explore', name: jobName('explore'), kind: 'food', amount: food,
          label: `探索食物 +${food}`, text: `探索的人回来了，带回了食物 +${food}。`
        });
      }
      if (gold > 0) {
        st.gold += gold;
        yields.push({
          id: 'explore', name: jobName('explore'), kind: 'gold', amount: gold,
          label: `探索金币 +${gold}`, text: `探索的人回来了，带回了金币 +${gold}。`
        });
      }
      if (ammo > 0) {
        const added = addTurretAmmo(st, ammo);
        if (added > 0) {
          yields.push({
            id: 'explore', name: jobName('explore'), kind: 'ammo', amount: added,
            label: `探索弹药 +${added}`, text: `探索的人从废弃箱子里翻出弹药，炮塔弹药 +${added}。`
          });
        } else {
          yields.push({
            id: 'explore', name: jobName('explore'), kind: 'none', amount: 0,
            label: '探索弹药已满', text: '探索的人带回一盒弹药，但炮塔弹药已经装满了。'
          });
        }
      }
      if (injured.length) {
        yields.push({
          id: 'explore', name: jobName('explore'), kind: 'hurt', amount: injured.length,
          label: `探索受伤 ${injured.length}`, text: `探索出了意外：${injured.join('、')}受了伤，今天需要休养。`
        });
      }
    }
    return yields;
  }

  /* -------------------------------------------------------- M6 夜间探索 */
  function explorationMap(mapId) {
    return (EXPLORATION.maps || []).find(m => m.id === mapId) || (EXPLORATION.maps || [])[0] || null;
  }

  function expeditionInfo(st) {
    ensureHumans(st);
    const nextNight = (st.night || 0) + 1;
    const maps = (EXPLORATION.maps || []).map(m => {
      const unlocked = nextNight >= (m.unlockNight || 1);
      return Object.assign({}, m, {
        unlocked,
        lockedReason: unlocked ? '' : `第 ${m.unlockNight || 1} 夜解锁`
      });
    });
    const active = st.expedition && !st.expedition.resolved ? st.expedition : null;
    const memberNames = active
      ? (active.memberIds || []).map(id => {
        const h = (st.house.humans || []).find(x => x.id === id);
        return h ? h.name : id;
      })
      : [];
    return {
      active,
      activeMembers: memberNames,
      last: st.lastExpedition || null,
      nextNight,
      maps,
      candidates: (st.house.humans || []).filter(h => !h.away && !(h.hurt > 0)).map(h => ({
        id: h.id, name: h.name, profession: h.profession || h.tag || '住户',
        trait: h.trait || '普通人', level: h.level || 1, floor: h.floor || 1
      })),
      resting: (st.house.humans || []).filter(h => !h.away && h.hurt > 0).map(h => ({ id: h.id, name: h.name }))
    };
  }

  function launchExpedition(st, mapId, memberIds, planId) {
    if (!st) return { ok: false, reason: '没有存档' };
    if (st.phase !== 'settle') return { ok: false, reason: '只能在白天结算时派队' };
    ensureHumans(st);
    const map = explorationMap(mapId);
    if (!map) return { ok: false, reason: '没有这张探索地图' };
    const nextNight = (st.night || 0) + 1;
    if (nextNight < (map.unlockNight || 1)) return { ok: false, reason: `第 ${map.unlockNight || 1} 夜解锁${map.name}` };
    if (st.expedition && !st.expedition.resolved) return { ok: false, reason: '探索队已经出发了，任务进行中' };
    let plan = null;
    if (Array.isArray(map.plans) && map.plans.length) {
      if (planId) {
        plan = map.plans.find(p => p.id === planId);
        if (!plan) return { ok: false, reason: '没有这条探索路线' };
      } else {
        plan = map.plans[0];
      }
    }
    const ids = Array.isArray(memberIds) ? memberIds.filter((id, i, a) => a.indexOf(id) === i) : [];
    const maxTeam = Math.min(EXPLORATION.teamMax || 2, map.maxTeam || 2);
    if (ids.length < (map.minTeam || 1)) return { ok: false, reason: '至少要选一名队员' };
    if (ids.length > maxTeam) return { ok: false, reason: `最多派 ${maxTeam} 名队员` };
    const team = ids.map(id => (st.house.humans || []).find(h => h.id === id));
    if (team.some(h => !h)) return { ok: false, reason: '队员不在屋里' };
    if (team.some(h => h.away)) return { ok: false, reason: '有队员正在探索中' };
    if (team.some(h => h.hurt > 0)) return { ok: false, reason: '养伤的住户不能参加探索' };
    const cost = map.costFood || 0;
    if (st.food < cost) return { ok: false, reason: `食物不足，出发需要 ${cost} 份食物` };
    st.food -= cost;
    team.forEach(h => {
      h.away = map.id;
      h.prevAssignment = h.assignment || 'idle';
      h.assignment = 'idle';
    });
    st.lastExpedition = null;
    st.expedition = {
      mapId: map.id,
      name: map.name,
      memberIds: ids,
      startedNight: nextNight,
      costFood: cost,
      planId: plan ? plan.id : null,
      planName: plan ? plan.name : null,
      resolved: false
    };
    track(st, 'expedition_start', { map: map.id, members: team.map(h => h.name), cost, plan: plan ? plan.id : null });
    return {
      ok: true,
      expedition: st.expedition,
      text: `探索队出发前往${map.name}${plan ? `（${plan.name}）` : ''}，预计第 ${nextNight} 夜结束前返回。`
    };
  }

  function resolveExpedition(st, events) {
    const exp = st && st.expedition;
    if (!exp || exp.resolved) return null;
    exp.resolved = true;
    const map = explorationMap(exp.mapId);
    if (!map) {
      st.expedition = null;
      return null;
    }
    const plan = (Array.isArray(map.plans) && map.plans.find(p => p.id === exp.planId)) || (map.plans && map.plans[0]) || null;
    const team = [];
    (exp.memberIds || []).forEach(id => {
      const h = (st.house.humans || []).find(x => x.id === id);
      if (h) {
        team.push(h);
        h.away = false;
      }
    });
    const result = {
      mapId: map.id, mapName: map.name,
      startedNight: exp.startedNight || st.night,
      resolvedNight: st.night,
      outcome: 'success', title: '', text: '',
      food: 0, gold: 0, ammo: 0, injured: [], dead: [], members: team.map(h => h.name),
      planId: plan ? plan.id : null, planName: plan ? plan.name : null,
      planEvent: plan && plan.eventText ? plan.eventText : ''
    };
    const power = team.reduce((n, h) => {
      const text = `${h.trait || ''}${h.profession || ''}${h.survivorType || ''}`;
      return n + 1 + (h.level || 1) * 0.2 + (/兵|警|保安|退伍|医生|护士/.test(text) ? 0.6 : 0);
    }, 0);
    const good = Math.max(0.05, Math.min(0.85, 0.55 + power * 0.07 + (plan && typeof plan.goodMod === 'number' ? plan.goodMod : 0)));
    const okay = Math.min(0.95, good + 0.2);
    const roll = rnd(st);
    const outcome = !team.length ? 'danger' : roll < good ? 'success' : roll < okay ? 'partial' : 'danger';
    const reward = (kind, key, fallback) => {
      const base = map[kind] && typeof map[kind][key] === 'number' ? map[kind][key] : fallback;
      const mult = plan && typeof plan.rewardMult === 'number' ? plan.rewardMult : 1;
      return Math.max(0, Math.round(base * mult));
    };
    const lead = result.planEvent ? result.planEvent + ' ' : '';
    result.outcome = outcome;
    if (outcome === 'success') {
      result.title = '满载而归';
      result.food = reward('success', 'food', 4);
      result.gold = reward('success', 'gold', 10);
      result.ammo = reward('success', 'ammo', 0);
      result.text = `${lead}探索队从${map.name}带回了 ${result.food} 份食物和 ${result.gold} 金币${result.ammo ? `，还有 ${result.ammo} 发弹药` : ''}。他们没敢多留。`;
    } else if (outcome === 'partial') {
      result.title = '惊险撤离';
      result.food = reward('partial', 'food', 2);
      result.gold = reward('partial', 'gold', 4);
      result.ammo = reward('partial', 'ammo', 0);
      result.text = `${lead}探索队在${map.name}只来得及抓走几样东西：食物 +${result.food}，金币 +${result.gold}${result.ammo ? `，弹药 +${result.ammo}` : ''}。`;
    } else {
      result.title = '遭遇伪人';
      result.food = reward('danger', 'food', 1);
      result.gold = reward('danger', 'gold', 0);
      result.ammo = reward('danger', 'ammo', 0);
      const threat = map.threat || (map.id === 'supermarket' ? '货架后面的伪人' : '暗处的伪人');
      result.text = `${lead}探索队在${map.name}撞上了${threat}。${team.length ? '他们扔下部分物资，拼命跑了回来。' : '没有人回来。'}`;
      if (team.length) {
        const victim = team[Math.floor(rnd(st) * team.length)];
        const deathChance = plan && typeof plan.deathChance === 'number' ? plan.deathChance : 0.35;
        const dies = team.length === 1 && chance(st, deathChance);
        if (dies) {
          result.dead.push(victim.name);
          st.house.humans = (st.house.humans || []).filter(h => h !== victim);
          st.memorial.push({ name: victim.name, night: st.night, cause: '探索', faint: false });
          if (victim.canon) (st.canonDead = st.canonDead || []).push(victim.canon);
          result.text = `${lead}探索队在${map.name}撞上了${threat}。${victim.name}没能跑回来。`;
        } else {
          victim.hurt = Math.max(1, victim.hurt || 0);
          result.injured.push(victim.name);
          result.text += `${victim.name}受了伤，今天需要休养。`;
        }
      }
    }
    st.food += result.food;
    st.gold += result.gold;
    st.ammo = (st.ammo || 0) + result.ammo;
    if (events) {
      events.push({
        type: outcome === 'success' ? 'door' : 'uneasy',
        text: result.text + (result.injured.length ? ` 受伤：${result.injured.join('、')}。` : '') + (result.dead.length ? ` 死亡：${result.dead.join('、')}。` : '')
      });
    }
    st.expedition = null;
    st.lastExpedition = result;
    track(st, 'expedition_end', { map: map.id, outcome, food: result.food, gold: result.gold, ammo: result.ammo, plan: result.planId, injured: result.injured, dead: result.dead });
    return result;
  }

  function finishNight(st) {
    st.phase = 'settle';
    const events = midnight(st);
    if (st.entity && !st.entity.resolved) {
      st.phase = 'entity';
      return { pending: true, night: st.night, entity: st.entity, events };
    }
    return completeNight(st, events);
  }

  function completeNight(st, events) {
    events = Array.isArray(events) ? events : [];
    st.phase = 'settle';
    ensureHumans(st);
    const present = st.house.humans.filter(h => !h.away);
    const humans = present.length;
    st.house.humans.forEach(h => { if (h.hurt > 0) h.hurt -= 1; });
    let expeditionResult = null;
    if (st.expedition && !st.expedition.resolved) {
      expeditionResult = resolveExpedition(st, events);
    }
    let yields = [];
    let jobFood = 0;
    let jobGold = 0;
    if (!st.over) {
      yields = produceYields(st);
      jobFood = yields.filter(y => y.kind === 'food').reduce((n, y) => n + y.amount, 0);
      jobGold = yields.filter(y => y.kind === 'gold').reduce((n, y) => n + y.amount, 0);
      yields.forEach(y => events.push({ type: y.kind === 'door' ? 'door' : 'uneasy', id: y.id, text: y.text }));
    }

    let foodCost = humans * D.ECONOMY.costs.foodPerPerson;
    if (st.facilities.kitchen) foodCost = Math.ceil(foodCost * 0.75);
    st.food -= foodCost;

    const shelterGold = st.nightSheltered * D.ECONOMY.rewards.shelterHuman;
    const killGold = (st.night >= 3 ? st.nightKilled : 0) * D.ECONOMY.rewards.killImpostor;
    const survive = D.ECONOMY.rewards.nightSurvive;
    st.gold += survive;
    st.stats.nightsSurvived += 1;
    const killBoard = st.night >= 3 ? makeKillBoard(st) : null;
    st.killBoard = killBoard;
    advanceOwnerGroup(st);
    ensureOfficialRaid(st);

    const total = st.stats.decisions || 1;
    const correctRate = st.stats.correct / total;

    const settle = {
      night: st.night,
      sheltered: st.nightSheltered,
      killed: st.nightKilled,
      wrong: st.nightWrong,
      gold: shelterGold + killGold + survive + jobGold,
      killGold,
      jobGold,
      jobFood,
      yields,
      food: -foodCost,
      humans, imps: st.house.impostors,
      foodLeft: st.food,
      nightLoss: st.nightLoss || 0,
      rooms: roomSummary(st),
      correctRate,
      battle: st.battle || null,
      expedition: expeditionResult || null,
      entity: st.entity && st.entity.resolved
        ? {
          success: !!st.entity.success,
          killed: st.entity.killed || 0,
          mistakes: st.entity.mistakes || 0,
          asked: st.entity.askedCount || 0,
          observed: st.entity.observedCount || 0,
          votes: st.entity.voteCount || 0,
          resultText: st.entity.resultText || ''
        }
        : null,
      events,
      over: st.over,
      killBoard
    };
    ensureCommune(st);
    const communeDawn = communeDawnEffect(st);
    if (communeDawn) {
      if (communeDawn.delta.gold) settle.gold += communeDawn.delta.gold;
      if (communeDawn.delta.food) settle.foodLeft = st.food;
      settle.commune = communeDawn;
      events.push({ type: 'uneasy', id: 'commune_effect', text: communeDawn.text });
    }
    ensureNewHumans(st);
    const nhDawn = newHumanDawnEffect(st);
    if (nhDawn) {
      if (nhDawn.delta.food) settle.foodLeft = st.food;
      settle.newHumans = nhDawn;
      events.push({ type: 'uneasy', id: 'new_humans_supply', text: nhDawn.text });
    }
    st.settle = settle;
    settle.starving = st.food < 0;

    if (st.food < 0) {
      st.food = 0;
      settle.foodLeft = 0;
      st.recap.push({ type: 'starve', text: '厨房空了。明天所有人都会饿着，看东西会看错。' });
    }
    if (st.over) st.phase = 'over';
    track(st, 'dawn_settle', { night: st.night, gold: settle.gold, humans });
    return settle;
  }

  /* ------------------------------------------------------------ 复盘解释 */
  function explain(st, v) {
    const lines = [];
    const acted = { open: '你开了门', reject: '你没开门', shoot: '你开了枪' }[v.verdict] || '你没来得及决定';
    const TA = v.she ? '她' : '他';
    if (v.pair && v.pair.members) {
      const names = v.pair.members.map(m => m.name).join('、');
      lines.push(`${acted}。门外是两个人：${names}。${v.isImpostor ? '他们确实是伪人' : '他们都是真人'}。`);
    } else {
      lines.push(`${acted}。${TA}${v.isImpostor ? '确实是伪人' : '是个人'}。`);
    }
    if (v.threat) lines.push('他流的是红血——是真人；但他先威胁了你。');
    if (v.seen && v.seen.length) lines.push('你注意到的：' + v.seen.slice(0, 4).map(function (t) { return t.replace('：', ' '); }).join('；') + '。');
    else lines.push('你什么都没看清，就做了决定。');
    const hit = v.features.filter(id => F[id] && F[id].weight > 0).map(id => F[id].name);
    const neg = v.features.filter(id => F[id] && F[id].weight < 0).map(id => F[id].name);
    if (hit.length) lines.push('他身上带着：' + hit.join('、') + '。');
    if (neg.length) lines.push('反证：' + neg.join('、') + '。');
    if (v.conflict) lines.push('他自己说漏了：' + v.conflict.detail);
    if (v.hasCompanion) lines.push('走廊里还有第二个影子。');
    return lines;
  }

  /* ------------------------------------------------------------- 商店 */
  function buy(st, itemId) {
    ensureDefense(st);
    const building = ensureBuilding(st);
    const nextDoor = D.DOORS.find(d => d.level === st.door.level + 1);
    const nextBed = D.BEDS.find(b => b.level === st.beds.level + 1);
    if (itemId === 'door') {
      if (!nextDoor) return { ok: false, reason: '已经是最高级' };
      if (st.night + 1 < nextDoor.unlockNight && st.night < nextDoor.unlockNight) return { ok: false, reason: `第 ${nextDoor.unlockNight} 夜解锁` };
      if (st.gold < nextDoor.cost) return { ok: false, reason: '金币不够' };
      st.gold -= nextDoor.cost;
      st.door.level = nextDoor.level;
      st.door.max = nextDoor.durability;
      st.door.hp = nextDoor.durability;
      track(st, 'upgrade', { id: 'door', level: nextDoor.level });
      return { ok: true, name: nextDoor.name };
    }
    if (itemId === 'floor' || itemId === 'building') {
      const nextFloor = nextFloorDef(st);
      if (!nextFloor) return { ok: false, reason: '已经是最高楼层' };
      if (st.night + 1 < nextFloor.unlockNight) return { ok: false, reason: `第 ${nextFloor.unlockNight} 夜解锁${nextFloor.name}` };
      if (st.gold < nextFloor.cost) return { ok: false, reason: '金币不够' };
      st.gold -= nextFloor.cost;
      st.building.unlocked = nextFloor.floor;
      st.building.current = nextFloor.floor;
      ensureBuilding(st);
      track(st, 'upgrade', { id: 'floor', level: nextFloor.floor });
      return { ok: true, name: nextFloor.name, floor: nextFloor.floor, unlockNight: nextFloor.unlockNight };
    }
    if (itemId === 'beds') {
      if (!nextBed) return { ok: false, reason: '已经是最高级' };
      if (st.gold < nextBed.cost) return { ok: false, reason: '金币不够' };
      st.gold -= nextBed.cost;
      st.beds.level = nextBed.level;
      ensureBuilding(st);
      track(st, 'upgrade', { id: 'beds', level: nextBed.level });
      return { ok: true, name: nextBed.name };
    }
    if (itemId === 'food') {
      if (st.gold < 3) return { ok: false, reason: '金币不够' };
      st.gold -= 3;
      st.food += 3;
      return { ok: true, name: '3 份食物' };
    }
    if (itemId === 'repair') {
      const missing = st.door.max - st.door.hp;
      if (missing <= 0) return { ok: false, reason: '门是完好的' };
      const cost = Math.ceil(missing / 10) * D.ECONOMY.costs.doorRepairPer10;
      if (st.gold < cost) return { ok: false, reason: '金币不够' };
      st.gold -= cost;
      st.door.hp = st.door.max;
      return { ok: true, name: '门已修好' };
    }
    if (itemId === 'turret') {
      if (!st.facilities.combat) return { ok: false, reason: '需要先建造战斗区域' };
      if (st.night + 1 < TURRET.unlockNight) return { ok: false, reason: `第 ${TURRET.unlockNight} 夜解锁` };
      if (st.turrets.length >= (TURRET.maxCount || 0) * building.unlocked) return { ok: false, reason: '炮塔位已满' };
      const floor = currentFloor(st);
      if (floorTurretCount(st, floor) >= TURRET.maxCount) return { ok: false, reason: '本层炮塔位已满' };
      if (st.gold < TURRET.buildCost) return { ok: false, reason: '金币不够' };
      st.gold -= TURRET.buildCost;
      const lv = TURRET.levels[0];
      const id = 't' + (st.turretNextId || 1);
      st.turretNextId = (st.turretNextId || 1) + 1;
      st.turrets.push({ id, level: lv.level, ammo: lv.ammoMax, floor });
      track(st, 'upgrade', { id: 'turret', level: lv.level });
      return { ok: true, name: lv.name };
    }
    if (itemId === 'turret_upgrade') {
      if (!st.turrets.length) return { ok: false, reason: '还没有炮塔' };
      const info = turretUpgradeInfo(st);
      if (!info) return { ok: false, reason: '所有炮塔已满级' };
      if (info.locked) return { ok: false, reason: `第 ${info.unlockNight} 夜解锁` };
      if (st.gold < info.cost) return { ok: false, reason: '金币不够' };
      const target = info.turret;
      const next = info.next;
      st.gold -= info.cost;
      const oldMax = turretLevel(target).ammoMax;
      target.level = next.level;
      target.ammo = Math.min(next.ammoMax, target.ammo + (next.ammoMax - oldMax));
      track(st, 'upgrade', { id: 'turret', level: target.level });
      return { ok: true, name: next.name };
    }
    if (itemId === 'turret_ammo') {
      if (!st.turrets.length) return { ok: false, reason: '还没有炮塔' };
      if (st.gold < TURRET.ammoPackCost) return { ok: false, reason: '金币不够' };
      let left = TURRET.ammoPack;
      let added = 0;
      st.turrets.forEach(t => {
        const max = turretLevel(t).ammoMax;
        const can = Math.max(0, max - t.ammo);
        const take = Math.min(can, left);
        t.ammo += take;
        left -= take;
        added += take;
      });
      if (!added) return { ok: false, reason: '炮塔弹药已满' };
      st.gold -= TURRET.ammoPackCost;
      track(st, 'upgrade', { id: 'turret_ammo', added });
      return { ok: true, name: `炮塔弹药 ×${added}` };
    }
    const fac = D.FACILITIES.find(f => f.id === itemId);
    if (fac) {
      if (st.facilities[fac.id]) return { ok: false, reason: '已经有了' };
      if (fac.unlockNight && st.night + 1 < fac.unlockNight) return { ok: false, reason: `第 ${fac.unlockNight} 夜解锁` };
      if (st.gold < fac.cost) return { ok: false, reason: '金币不够' };
      st.gold -= fac.cost;
      st.facilities[fac.id] = true;
      track(st, 'upgrade', { id: fac.id });
      return { ok: true, name: fac.name };
    }
    return { ok: false, reason: '未知道具' };
  }

  function nextNight(st) {
    if (!st) return null;
    if (st.over) return { over: true };
    /* 未处理的第 8 夜突查：直接进入下一夜时，按闭门拒绝自动结算 */
    const pendingRaid = ensureOfficialRaid(st);
    if (pendingRaid && pendingRaid.night === st.night && !pendingRaid.resolved) {
      officialRaidAct(st, 'refuse');
    }
    if (st.phase === 'pale_man' && st.paleMan && st.paleMan.resolved) {
      return leavePaleMan(st);
    }
    /* 第 2 夜结算后、进入第 3 夜前：苍白男首次强制事件 */
    if (st.night === PALE.triggerAfterNight && (!st.paleMan || !st.paleMan.resolved)) {
      if (!st.paleMan) beginPaleMan(st, undefined, 'first');
      return { paleMan: true, event: st.paleMan };
    }
    /* 原著的复访测试：第 4 夜 2 名住客，之后第 9/14/29 夜递增 */
    if (st.paleMan && st.paleMan.resolved && st.paleMan.willReturn &&
        st.paleMan.nextVisitNight === st.night + 1) {
      const pm = beginPaleMan(st, undefined, 'revisit');
      return { paleMan: true, event: pm };
    }
    /* 第 7 夜结算后：Boss 夜 · 苍白男试炼（不吞掉已排定的复访） */
    if (PALE.bossNight && st.night === PALE.bossNight &&
        !(st.paleMan && st.paleMan.bossCleared)) {
      const pm = beginPaleMan(st, undefined, 'boss');
      return { paleMan: true, event: pm };
    }
    st.phase = 'night';
    st.result = null;
    return startNight(st);
  }

  /* ------------------------------------------------------------ 工具导出 */
  return {
    createRun, startNight, observe, ask, decide, nextVisitor,
    finishNight, buy, nextNight, midnight, nightConfig, explain, scoreOf,
    assignJob, recruit, produceYields, ensureHumans, ensureDefense,
    ensureImpostors, entityInspect, entityAsk, entityObserve, completeNight,
    ensureRooms, roomDef, roomUnlocked, protectionActive, roomProtected,
    roomCount, autoRoom, assignRoom, roomSummary, toxinChance, pickKillVictim, toxinKillChance,
    ensureBuilding, currentFloor, floorDef, floorUnlocked, nextFloorDef, switchFloor,
    floorCount, floorImpostorCount, floorTurretCount, turretCapacity, overCapacity,
    buildingSummary, moveHumanFloor, floorBedCapacity,
    ensureOwnerGroup, groupOpen, advanceOwnerGroup, ownerGroupInfo, ownerGroupAct,
    ensureOfficialRaid, officialRaidInfo, officialRaidAct,
    ensureResistance, resistanceInfo, resistanceAct,
    ensureCommune, communeInfo, communeAct, communeDawnEffect,
    ensureUnitedFront, unitedFrontInfo, unitedFrontAct,
    ensureNewHumans, newHumansInfo, newHumansAct, newHumanDawnEffect,
    turretLevel, turretTotalAmmo, addTurretAmmo, combatBonus, resolveDefense,
    searchlightActive, turretUpgradeInfo,
    expeditionInfo, launchExpedition, resolveExpedition,
    beginPaleMan, paleManTick, paleManElapse, paleManPause, paleManResume,
    paleManOpen, paleManAnswer, resolvePaleMan, leavePaleMan, paleManActive, paleRequirement,
    current, track, D
  };
});
