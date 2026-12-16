/* M5 第五切片：观察与探索岗位 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function settleState(seed) {
  const st = KN.createRun(seed);
  st.phase = 'settle';
  return st;
}

/* ---------- 数据与设施限制 ---------- */
{
  const scout = KN.D.JOBS.find(j => j.id === 'scout');
  const explore = KN.D.JOBS.find(j => j.id === 'explore');
  assert(scout && scout.name === '观察' && scout.facility === 'lighting', '新增观察岗位并绑定照明设施');
  assert(explore && explore.name === '探索' && explore.facility === 'workshop', '新增探索岗位并绑定工匠房');
  const st = settleState(1);
  st.facilities = { lighting: false, workshop: false };
  const noLight = KN.assignJob(st, 'h1', 'scout');
  assert(!noLight.ok && noLight.reason.includes('照明'), '未建照明不能安排观察');
  const noShop = KN.assignJob(st, 'h1', 'explore');
  assert(!noShop.ok && noShop.reason.includes('工匠房'), '未建工匠房不能安排探索');
  st.facilities.lighting = true;
  st.facilities.workshop = true;
  assert(KN.assignJob(st, 'h1', 'scout').ok, '建好照明后可以安排观察');
  assert(KN.assignJob(st, 'h1', 'explore').ok, '建好工匠房后可以安排探索');
}

/* ---------- 观察：每名观察者 +1 警觉，上限 +2 ---------- */
{
  const st = settleState(2);
  st.facilities.lighting = true;
  st.house.humans.push({ name: '观察员 B' }, { name: '观察员 C' });
  KN.ensureHumans(st);
  KN.assignJob(st, 'h1', 'scout');
  KN.startNight(st);
  assert(st.alert === 4 && st.alertBonus === 1, '1 名观察者让警觉变为 4');

  const st2 = settleState(3);
  st2.facilities.lighting = true;
  st2.house.humans.push({ name: '观察员 B' }, { name: '观察员 C' });
  KN.ensureHumans(st2);
  st2.house.humans.forEach(h => KN.assignJob(st2, h.id, 'scout'));
  KN.startNight(st2);
  assert(st2.alert === 5 && st2.alertBonus === 2, '3 名观察者警觉上限为 5');

  const st3 = settleState(4);
  KN.startNight(st3);
  assert(st3.alert === 3 && st3.alertBonus === 0, '没有观察者时警觉保持 3');
}

/* ---------- 探索：天亮带回物资或受伤 ---------- */
{
  const st = settleState(5);
  st.facilities.workshop = true;
  KN.assignJob(st, 'h1', 'explore');
  assert(st.house.humans[0].assignment === 'explore', '住户可担任探索岗位');
}

{
  let success = null;
  let hurt = null;
  for (let seed = 1; seed <= 500; seed++) {
    const st = settleState(7000 + seed);
    st.facilities.workshop = true;
    st.turrets = [{ id: 't1', level: 1, ammo: 0, floor: 1 }];
    KN.assignJob(st, 'h1', 'explore');
    const before = { food: st.food, gold: st.gold };
    const yields = KN.produceYields(st);
    const h = st.house.humans[0];
    const ex = yields.filter(y => y.id === 'explore');
    if (h.hurt === 1) {
      if (!hurt) hurt = { st, yields, ex, h };
      continue;
    }
    if (!ex.length) continue;
    if (!success) success = { st, yields, ex, before, h, kinds: ex.map(y => y.kind) };
    if (ex.some(y => y.kind === 'food')) {
      assert(st.food - before.food >= 2, '探索带回食物时食物增加');
    }
    if (ex.some(y => y.kind === 'gold')) {
      assert(st.gold - before.gold >= 3, '探索带回金币时金币增加');
    }
    if (ex.some(y => y.kind === 'ammo')) {
      assert(st.turrets[0].ammo >= 2, '探索带回弹药时炮塔弹药增加');
    }
  }
  assert(!!success, '存在探索成功并带回物资的样本');
  assert(!!hurt, '存在探索受伤的样本');
  if (hurt) {
    const h = hurt.h;
    assert(h.hurt === 1 && h.assignment === 'idle', '探索受伤后转为待命并进入养伤');
    assert(hurt.ex.some(y => y.kind === 'hurt') && hurt.ex.some(y => y.label && y.label.includes('受伤')), '晨间结算记录探索受伤');
    assert(hurt.yields.some(y => y.id === 'explore') && hurt.yields.some(y => y.text && y.text.includes('受了伤')), '晨间事件说明探索受伤');
    const blocked = KN.assignJob(hurt.st, h.id, 'guard');
    assert(!blocked.ok && blocked.reason.includes('养伤'), '养伤期间不能安排工作');
    assert(KN.assignJob(hurt.st, h.id, 'idle').ok, '养伤期间仍可保持待命');
    KN.completeNight(hurt.st, []);
    assert(h.hurt === 0, '休养一夜后恢复');
    assert(KN.assignJob(hurt.st, h.id, 'guard').ok, '恢复后可以重新安排岗位');
  }
  if (success) {
    assert(success.ex.every(y => y.name === '探索' && (y.amount > 0 || y.kind === 'none')), '探索产出带岗位名与数量');
    assert(success.ex.some(y => y.text && y.text.includes('探索')), '探索产出带晨间事件文本');
    assert(success.yields.some(y => y.kind === 'food' || y.kind === 'gold' || y.kind === 'ammo' || y.kind === 'none'), '探索产出类型明确');
  }
}

/* ---------- 炮塔弹药上限 ---------- */
{
  const st = settleState(8);
  st.turrets = [{ id: 't1', level: 1, ammo: 8, floor: 1 }, { id: 't2', level: 1, ammo: 9, floor: 1 }];
  const added = KN.addTurretAmmo(st, 4);
  assert(added === 1 && st.turrets[0].ammo === 9 && st.turrets[1].ammo === 9, '探索弹药不超过炮塔上限');
}

console.log(bad === 0 ? '✓ jobs 断言全部通过' : `✗ jobs 失败断言 ${bad}`);
process.exit(bad === 0 ? 0 : 1);
