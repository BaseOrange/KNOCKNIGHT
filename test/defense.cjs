/* M5 第二切片：战斗区域、基础炮塔建造/升级、战斗岗位与夜战迎击 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function ready(seed, night, gold) {
  const st = KN.createRun(seed || 20261215);
  st.phase = 'settle';
  st.night = night == null ? 10 : night;
  st.gold = gold == null ? 500 : gold;
  return st;
}
function foxhole(seed, night) {
  const st = KN.createRun(seed || 20261215);
  st.phase = 'night';
  st.night = night || 10;
  st.gold = 500;
  KN.buy(st, 'combat');
  KN.buy(st, 'turret');
  return st;
}

/* ---------- 数据与默认状态 ---------- */
{
  const st = KN.createRun(20261215);
  const TS = KN.D.TURRETS;
  assert(TS && TS.levels.length === 5, '炮塔数据包含完整五级升级链');
  assert(TS.levels[0].damage === 5 && TS.levels[0].shots === 3 && TS.levels[0].ammoMax === 9, '基础弓箭塔 5 伤害 / 3 连发 / 9 弹药');
  assert(TS.levels[1].damage === 8 && TS.levels[1].shots === 4 && TS.levels[1].ammoMax === 12, '加固弓箭塔 8 伤害 / 4 连发 / 12 弹药');
  assert(TS.levels[2].name === '步枪炮塔' && TS.levels[2].damage === 14 && TS.levels[2].shots === 6 && TS.levels[2].upgradeCost === 120 && TS.levels[2].unlockNight === 10, '步枪炮塔第 10 夜解锁，120 金，14 伤害 / 6 连发');
  assert(TS.levels[3].name === '机枪炮塔' && TS.levels[3].damage === 9 && TS.levels[3].shots === 18 && TS.levels[3].upgradeCost === 220 && TS.levels[3].unlockNight === 16, '机枪炮塔第 16 夜解锁，220 金，9 伤害 / 18 连发');
  assert(TS.levels[4].name === '三星弓箭塔' && TS.levels[4].damage === 20 && TS.levels[4].shots === 10 && TS.levels[4].upgradeCost === 320 && TS.levels[4].unlockNight === 24, '三星弓箭塔第 24 夜解锁，320 金，20 伤害 / 10 连发');
  assert(TS.ammoPack === 12 && TS.ammoLabel === '弹药' && TS.searchlightDamageBonus === 2 && TS.searchlightBreachReduction === 2, '弹药包 12 发与探照灯增伤/减伤参数');
  assert(TS.unlockNight === 6 && TS.buildCost === 60 && TS.upgradeCost === 60, '炮塔第 6 夜解锁，建造与升级 60 金');
  assert(TS.enemyHp === 12 && TS.combatJobBonus === 2 && TS.combatSpecialtyBonus === 2 && TS.combatLevelBonus === 1, '夜战敌人血量与岗位加成参数');
  assert(KN.D.FACILITIES.some(f => f.id === 'combat' && f.cost === 50), '新增战斗区域设施（50 金）');
  assert(KN.D.FACILITIES.some(f => f.id === 'searchlight' && f.cost === 90 && f.unlockNight === 8), '新增探照灯设施（90 金，第 8 夜解锁）');
  assert(KN.D.JOBS.some(j => j.id === 'combat' && j.facility === 'combat'), '新增战斗值守岗位');
  assert(KN.D.RECRUIT_POOL.some(c => c.specialty === 'combat'), '候选池包含战斗专长住户');
  assert(Array.isArray(st.turrets) && st.turrets.length === 0 && st.facilities.combat === false, '初始没有炮塔且战斗区域未建');
  assert(KN.turretTotalAmmo(st) === 0 && st.battle === null, '初始箭矢 0、无战斗记录');
}

/* ---------- 建造、解锁、上限、升级与补箭 ---------- */
{
  const st = ready(20261216, 4, 500);
  const noFac = KN.buy(st, 'turret');
  assert(!noFac.ok && noFac.reason.includes('战斗区域'), '未建战斗区域不能建炮塔');
  const fac = KN.buy(st, 'combat');
  assert(fac.ok && st.facilities.combat && st.gold === 450, '战斗区域可购买并扣 50 金');
  const early = KN.buy(st, 'turret');
  assert(!early.ok && early.reason.includes('第 6 夜'), '第 5 夜之前不能建造炮塔');
  st.night = 5;
  const t1 = KN.buy(st, 'turret');
  assert(t1.ok && st.turrets.length === 1 && st.turrets[0].level === 1 && st.turrets[0].ammo === 9, '第 6 夜前结算时允许建造基础弓箭塔并满弹');
  const t2 = KN.buy(st, 'turret');
  assert(t2.ok && st.turrets.length === 2 && st.gold === 330, '可建第二座炮塔并扣 60 金');
  const t3 = KN.buy(st, 'turret');
  assert(!t3.ok && t3.reason.includes('满'), '最多两座炮塔');
  const up1 = KN.buy(st, 'turret_upgrade');
  assert(up1.ok && st.turrets[0].level === 2 && st.turrets[0].ammo === 12 && st.gold === 270, '升级到加固弓箭塔并补满弹药');
  const up2 = KN.buy(st, 'turret_upgrade');
  assert(up2.ok && st.turrets[1].level === 2 && st.turrets[0].level === 2 && st.gold === 210, '第二座也会被升级');
  const up3 = KN.buy(st, 'turret_upgrade');
  assert(!up3.ok && up3.reason.includes('第 10 夜'), '第 6 夜阶段不能提前升级步枪炮塔');
  st.night = 9;
  const rifle = KN.buy(st, 'turret_upgrade');
  assert(rifle.ok && st.turrets[0].level === 3 && st.turrets[0].ammo === 24 && st.gold === 90, '第 10 夜可升级步枪炮塔并补满新增弹药');
  st.turrets[0].ammo = 2;
  st.turrets[1].ammo = 12;
  st.gold = 100;
  const ammo = KN.buy(st, 'turret_ammo');
  assert(ammo.ok && st.turrets[0].ammo === 14 && st.turrets[1].ammo === 12 && st.gold === 95, '弹药包补充 12 发，优先补未满的炮塔');
  st.turrets.forEach(t => { t.ammo = KN.turretLevel(t).ammoMax; });
  const full = KN.buy(st, 'turret_ammo');
  assert(!full.ok && full.reason.includes('已满'), '弹药全满时不能购买');
  st.gold = 0;
  const poor = KN.buy(st, 'turret_ammo');
  assert(!poor.ok && poor.reason.includes('金币'), '金币不足时不能补箭');
}

/* ---------- 战斗值守岗位与加成 ---------- */
{
  const st = ready(20261217, 10, 500);
  const locked = KN.assignJob(st, 'h1', 'combat');
  assert(!locked.ok && locked.reason.includes('战斗区域'), '未建战斗区域不能安排战斗值守');
  KN.buy(st, 'combat');
  assert(KN.combatBonus(st) === 0, '无人值守时炮塔无岗位加成');
  const assigned = KN.assignJob(st, 'h1', 'combat');
  assert(assigned.ok && st.house.humans[0].assignment === 'combat', '可分配战斗值守');
  assert(KN.combatBonus(st) === 2, '普通住户战斗值守 +2 伤害');
  const veteran = { id: 'h2', name: '何勇', assignment: 'combat', specialty: 'combat', level: 2, profession: '保安', trait: '手稳', loyalty: 70 };
  st.house.humans.push(veteran);
  assert(KN.combatBonus(st) === 5, '战斗专长 +2、等级 ≥2 再 +1，合计 +5');
  st.house.humans.forEach(h => { h.assignment = 'idle'; });
  assert(KN.combatBonus(st) === 0, '撤下战斗值守后加成消失');
}

/* ---------- 夜战迎击：两座基础塔无值守也能守住 2 个伪人 ---------- */
{
  const st = ready(20261218, 10, 500);
  KN.buy(st, 'combat');
  KN.buy(st, 'turret');
  KN.buy(st, 'turret');
  st.house.impostors = 2;
  st.door.hp = 1;
  st.nightSheltered = 1;
  const settle = KN.finishNight(st);
  const b = settle.battle;
  assert(b && b.held === true && b.killed === 2 && b.impostors === 2, '两座基础塔击退 2 个伪人');
  assert(b.enemyHp === 24 && b.damage === 25 && b.shots === 5, '两塔 5 发、25 伤害对抗 24 点攻势');
  assert(b.maintenance === 2 && b.turrets === 2 && KN.turretTotalAmmo(st) === 11, '夜袭维护每塔 1 发，射后总箭矢剩 11');
  assert(st.door.hp === 0 && !st.over, '门碎但炮塔守住，不会直接结局');
  assert(st.phase === 'settle' && settle.events.some(e => e.type === 'battle' && e.text.includes('炮塔开火')), '结算事件包含炮塔迎击');
  assert(st.house.impostors === 0, '守住后室内伪人清空');
}

/* ---------- 只有一座基础塔时拦不住 2 个伪人 ---------- */
{
  const st = foxhole(20261219, 10);
  st.house.impostors = 2;
  st.door.hp = 1;
  st.nightSheltered = 1;
  const settle = KN.finishNight(st);
  const b = settle.battle;
  assert(b && !b.held && b.damage === 15 && b.killed === 1, '单塔基础伤害只能击倒 1/2 个伪人');
  assert(st.over && st.over.type === 'breach', '炮塔没拦住时进入破门结局');
  assert(st.phase === 'over', '破门后状态为 over');
  assert(settle.events.some(e => e.type === 'broken'), '破门事件保留');
  assert(KN.turretTotalAmmo(st) === 5, '单塔维护 1 发、射击 3 发，剩余 5 发');
}

/* ---------- 升级塔 + 战斗值守可守住 2 个伪人 ---------- */
{
  const st = foxhole(20261220, 10);
  st.gold = 500;
  st.phase = 'settle';
  KN.buy(st, 'turret_upgrade');
  KN.assignJob(st, 'h1', 'combat');
  const bonus = KN.combatBonus(st);
  st.house.impostors = 2;
  st.door.hp = 1;
  st.nightSheltered = 1;
  const settle = KN.finishNight(st);
  const b = settle.battle;
  assert(bonus === 2 && b.bonus === 2, '战斗值守加成带入夜战');
  assert(b && b.held && b.damage >= 24 && b.killed === 2, '升级塔 + 战斗值守守住 2 个伪人');
  assert(!st.over && settle.events.some(e => e.type === 'battle'), '守住时不进入结局');
}

/* ---------- 门未被撞破也会消耗夜袭维护箭矢，但不触发战斗 ---------- */
{
  const st = foxhole(20261221, 10);
  st.door.max = 100;
  st.door.hp = 100;
  st.house.impostors = 1;
  st.nightSheltered = 1;
  const settle = KN.finishNight(st);
  assert(st.door.hp > 0 && !st.over, '门守住时不进入结局');
  assert(st.turrets[0].ammo === 8, '有伪人夜袭时单塔维护消耗 1 发');
  assert(settle.battle == null, '门没破时不算炮塔迎击');
}

/* ---------- 弹药不足时维护后无法开火 ---------- */
{
  const st = foxhole(20261222, 10);
  st.turrets[0].ammo = 1;
  st.house.impostors = 1;
  st.door.hp = 1;
  st.nightSheltered = 1;
  const settle = KN.finishNight(st);
  const b = settle.battle;
  assert(b && b.maintenance === 1 && b.shots === 0 && b.damage === 0 && !b.held, '最后 1 发被维护消耗，炮塔无弹可发');
  assert(st.over && settle.events.some(e => e.type === 'battle' && e.text.includes('没有可用的弹药')), '无弹可用时仍会记录炮塔迎击失败');
}

/* ---------- 旧存档迁移与夜晚重置 ---------- */
{
  const st = KN.createRun(20261223);
  delete st.turrets;
  delete st.battle;
  delete st.turretNextId;
  delete st.facilities.combat;
  KN.ensureHumans(st);
  assert(Array.isArray(st.turrets) && st.facilities.combat === false && st.battle === null && st.turretNextId === 1, '旧存档迁移补齐防御字段');
  st.battle = { held: true };
  st.turrets = [{ id: 't1', level: 1, ammo: 4 }];
  KN.startNight(st);
  assert(st.battle === null && st.phase === 'night', '进入新夜晚时清空上一夜战斗记录');
  assert(st.turrets.length === 1 && st.turrets[0].ammo === 4, '进入新夜晚保留炮塔与箭矢');
}

if (bad) {
  console.log('\nFAILED ' + bad + ' assertions');
  process.exit(1);
}
console.log('✓ defense 断言全部通过');
