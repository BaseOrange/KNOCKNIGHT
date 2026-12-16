/* M5 第三切片：探照灯设施、五级炮塔升级链、弹药包与夜袭减伤 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function ready(seed, night, gold) {
  const st = KN.createRun(seed || 20261216);
  st.phase = 'settle';
  st.night = night == null ? 10 : night;
  st.gold = gold == null ? 1000 : gold;
  return st;
}

/* ---------- 探照灯解锁与购买 ---------- */
{
  const st = ready(20261216, 6, 500);
  const early = KN.buy(st, 'searchlight');
  assert(!early.ok && early.reason.includes('第 8 夜') && st.gold === 500, '第 7 夜不能提前购买探照灯（第 8 夜解锁）');
  st.night = 7;
  const ok = KN.buy(st, 'searchlight');
  assert(ok.ok && st.gold === 410 && st.facilities.searchlight === true, '第 8 夜可购买探照灯（90 金）');
  assert(KN.searchlightActive(st) === true, '购买后探照灯处于生效状态');
  const again = KN.buy(st, 'searchlight');
  assert(!again.ok && st.gold === 410, '探照灯不能重复购买');
  const noGold = ready(20261216, 9, 50);
  const poor = KN.buy(noGold, 'searchlight');
  assert(!poor.ok && poor.reason.includes('金币') && !noGold.facilities.searchlight, '金币不足时无法购买探照灯');
}

/* ---------- 五级升级链：按夜解锁、逐塔升级、费用与弹药上限 ---------- */
{
  const st = ready(20261216, 5, 3000);
  st.facilities.combat = true;
  assert(KN.buy(st, 'turret').ok && KN.buy(st, 'turret').ok, '可建造两座基础弓箭塔');
  const third = KN.buy(st, 'turret');
  assert(!third.ok && third.reason.includes('满'), '炮塔数量上限为 2');
  assert(KN.turretUpgradeInfo(st).next.name === '加固弓箭塔' && KN.turretUpgradeInfo(st).cost === 60, '初始升级指向加固弓箭塔（60 金）');
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[0].level === 2 && st.turrets[0].ammo === 12, '第一座升至加固弓箭塔并补满 12 弹药');
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[1].level === 2 && st.turrets[1].ammo === 12, '优先升级低等级炮塔，第二座升至 2 级');
  const lockInfo = KN.turretUpgradeInfo(st);
  assert(lockInfo && lockInfo.next.name === '步枪炮塔' && lockInfo.locked === true && lockInfo.unlockNight === 10, '5 级塔后下一目标锁定为步枪炮塔（第 10 夜）');
  const locked = KN.buy(st, 'turret_upgrade');
  assert(!locked.ok && locked.reason.includes('第 10 夜') && st.gold === 2760, '锁定期升级失败且不扣金币');

  st.night = 9;
  const rifle = KN.buy(st, 'turret_upgrade');
  assert(rifle.ok && st.turrets[0].level === 3 && st.turrets[0].ammo === 24 && st.gold === 2640, '第 10 夜第一座升至步枪炮塔（120 金，24 弹药）');
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[1].level === 3 && st.turrets[1].ammo === 24 && st.gold === 2520, '第 10 夜第二座升至步枪炮塔');

  const lk4 = KN.turretUpgradeInfo(st);
  assert(lk4 && lk4.next.name === '机枪炮塔' && lk4.locked === true && lk4.unlockNight === 16, '步枪炮塔后锁定机枪炮塔（第 16 夜）');
  st.night = 15;
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[0].level === 4 && st.turrets[0].ammo === 72 && st.gold === 2300, '第 16 夜第一座升至机枪炮塔（220 金，72 弹药）');
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[1].level === 4 && st.turrets[1].ammo === 72 && st.gold === 2080, '第 16 夜第二座升至机枪炮塔');

  const lk5 = KN.turretUpgradeInfo(st);
  assert(lk5 && lk5.next.name === '三星弓箭塔' && lk5.locked === true && lk5.unlockNight === 24, '机枪炮塔后锁定三星弓箭塔（第 24 夜）');
  st.night = 23;
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[0].level === 5 && st.turrets[0].ammo === 50 && st.gold === 1760, '第 24 夜第一座升至三星弓箭塔（320 金，50 弹药）');
  assert(KN.buy(st, 'turret_upgrade').ok && st.turrets[1].level === 5 && st.turrets[1].ammo === 50 && st.gold === 1440, '第 24 夜第二座升至三星弓箭塔');
  assert(KN.turretUpgradeInfo(st) === null, '全部满级后升级信息为空');
  const maxed = KN.buy(st, 'turret_upgrade');
  assert(!maxed.ok && maxed.reason.includes('满级') && st.gold === 1440, '全部满级后不能继续升级且不扣金币');
}

/* ---------- 弹药包 12 发，跨炮塔补满并跳过已满塔 ---------- */
{
  const st = ready(20261216, 10, 100);
  st.facilities.combat = true;
  KN.ensureDefense(st);
  st.turrets = [{ id: 't1', level: 3, ammo: 20 }, { id: 't2', level: 2, ammo: 11 }];
  const r = KN.buy(st, 'turret_ammo');
  assert(r.ok && st.turrets[0].ammo === 24 && st.turrets[1].ammo === 12 && st.gold === 95, '弹药包 12 发优先补不满的塔并溢出到下一座');
  const full = KN.buy(st, 'turret_ammo');
  assert(!full.ok && full.reason.includes('弹药已满') && st.gold === 95, '弹药全满时不扣费');
}

/* ---------- 探照灯：炮塔每发 +2 伤害 ---------- */
{
  const st = ready(20261216, 9, 500);
  st.facilities.combat = true;
  st.facilities.searchlight = false;
  KN.ensureDefense(st);
  KN.buy(st, 'turret');
  st.turrets[0].ammo = 9;
  st.house.impostors = 2;
  const plain = KN.resolveDefense(st);
  assert(plain.lightBonus === 0 && plain.shots === 3 && plain.damage === 15 && plain.killed === 1 && plain.held === false, '无探照灯：基础塔 3 发共 15 伤害');
  st.facilities.searchlight = true;
  st.turrets[0].ammo = 9;
  const lit = KN.resolveDefense(st);
  assert(lit.searchlight === true && lit.lightBonus === 2 && lit.shots === 3 && lit.damage === 21 && lit.killed === 1 && lit.held === false, '有探照灯：基础塔 3 发每发 +2，共 21 伤害');
  assert(lit.ammoAfter === 6, '探照灯增伤不额外消耗弹药');
}

/* ---------- 探照灯：夜袭撞门伤害 −2 ---------- */
{
  const base = KN.createRun(20261217);
  base.phase = 'settle';
  base.night = 10;
  base.door.max = 100;
  base.door.hp = 100;
  base.house.impostors = 1;
  base.nightSheltered = 1;
  base.facilities.combat = false;
  base.facilities.searchlight = false;
  const noLight = JSON.parse(JSON.stringify(base));
  const withLight = JSON.parse(JSON.stringify(base));
  withLight.facilities.searchlight = true;
  KN.finishNight(noLight);
  const settle = KN.finishNight(withLight);
  const dmgNo = 100 - noLight.door.hp;
  const dmgLight = 100 - withLight.door.hp;
  assert(dmgNo - dmgLight === 2, `探照灯使同种子撞门伤害减少 2（${dmgNo} → ${dmgLight}）`);
  assert(settle.events.some(e => e.type === 'door' && e.text.includes('探照灯扫过走廊') && e.text.includes('撞击伤害 −2')), '撞门日志显示探照灯减伤');
}

console.log(bad ? `FAILED ${bad} assertions` : '✓ defense-advanced 断言全部通过');
process.exit(bad ? 1 : 0);
