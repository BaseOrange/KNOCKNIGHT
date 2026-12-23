/* M6 夜间探索：学校地下超市 + 无尽长廊 + 403 房 + 城郊厂房路线事件 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}
function settle(seed) {
  const st = KN.createRun(seed || 12345);
  st.phase = 'settle';
  st.night = 1;
  st.food = 10;
  st.gold = 20;
  return st;
}

/* ---------- 数据与初始状态 ---------- */
{
  const st = KN.createRun(12345);
  const maps = KN.D.EXPLORATION.maps;
  const sm = maps.find(m => m.id === 'supermarket');
  assert(sm && sm.name === '学校地下超市', '探索地图包含学校地下超市');
  assert(sm.unlockNight === 2 && sm.costFood === 2 && sm.minTeam === 1 && sm.maxTeam === 2, '超市第 2 夜解锁、消耗 2 食物、1-2 人');
  assert(sm.success.food === 4 && sm.success.gold === 10 && sm.partial.food === 2 && sm.partial.gold === 4 && sm.danger.food === 1, '三档探索收益配置正确');
  assert(st.expedition === null && st.lastExpedition === null, '初始没有探索任务与历史记录');
}

/* ---------- 解锁、队伍、食物与离家校验 ---------- */
{
  const st = settle(7001);
  st.night = 0;
  const info0 = KN.expeditionInfo(st);
  assert(info0.maps[0].unlocked === false && /第 2 夜/.test(info0.maps[0].lockedReason), '第 1 夜前超市未解锁并提示第 2 夜');
  const early = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!early.ok && early.reason.includes('第 2 夜'), '未解锁时不能出发');

  st.night = 1;
  st.food = 1;
  const poor = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!poor.ok && poor.reason.includes('食物'), '食物不足时不能出发');

  st.food = 10;
  const empty = KN.launchExpedition(st, 'supermarket', []);
  assert(!empty.ok && /至少|选择|队员/.test(empty.reason), '空队伍不能出发');

  const ghost = KN.launchExpedition(st, 'supermarket', ['nobody']);
  assert(!ghost.ok, '不存在的队员不能出发');

  const ok = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(ok.ok && st.food === 8, '出发扣除 2 食物');
  assert(st.expedition && st.expedition.mapId === 'supermarket' && st.expedition.memberIds.includes('h1'), '生成进行中的探索任务');
  const h1 = st.house.humans.find(h => h.id === 'h1');
  assert(h1.away === 'supermarket' && h1.assignment === 'idle', '队员标记离家并清空岗位');
  const info = KN.expeditionInfo(st);
  assert(!!info.active && info.candidates.every(h => h.id !== 'h1'), '探索中队员不再可选');
  assert(KN.assignJob(st, 'h1', 'guard').ok === false, '离家队员不能分配岗位');
  assert(KN.assignRoom(st, 'h1', 'r1').ok === false, '离家队员不能换房间');
  assert(KN.moveHumanFloor(st, 'h1', 2).ok === false, '离家队员不能迁移楼层');
  const dup = KN.launchExpedition(st, 'supermarket', ['h1']);
  assert(!dup.ok && /出发|进行中/.test(dup.reason), '已有探索队时不能重复出发');
}

/* ---------- 第 2 夜保留任务与天亮结算 ---------- */
{
  const st = settle(12345);
  KN.launchExpedition(st, 'supermarket', ['h1']);
  KN.startNight(st);
  assert(st.night === 2 && st.expedition && !st.expedition.resolved, '开始第 2 夜后探索任务继续保留');
  const settleRes = KN.completeNight(st);
  assert(settleRes.expedition && settleRes.expedition.mapId === 'supermarket', '晨间结算包含探索结果');
  assert(st.expedition === null && st.lastExpedition && st.lastExpedition.mapId === 'supermarket', '探索结算后清空进行中任务并保留历史');
  const h1 = st.house.humans.find(h => h.id === 'h1');
  assert(!h1 || !h1.away, '天亮后队员返回（若未死亡）');
  assert(settleRes.events.some(e => e.text && e.text.includes('学校地下超市')), '结算事件写入探索播报');
  assert(st.food === 10 || st.food === 12 || st.food === 9, '离家队员不扣当晚口粮，食物只受探索结果影响', st.food);
}

/* ---------- 三档结果、受伤与死亡分支可达 ---------- */
{
  const count = { success: 0, partial: 0, danger: 0 };
  let injuredSeen = false, deadSeen = false, validRewards = true;
  for (let seed = 1; seed <= 300; seed++) {
    const st = settle(seed);
    KN.launchExpedition(st, 'supermarket', ['h1']);
    KN.startNight(st);
    const res = KN.completeNight(st).expedition;
    count[res.outcome] = (count[res.outcome] || 0) + 1;
    const add = res.food + res.gold;
    if (res.outcome === 'success') validRewards = validRewards && res.food === 4 && res.gold === 10;
    if (res.outcome === 'partial') validRewards = validRewards && res.food === 2 && res.gold === 4;
    if (res.outcome === 'danger') validRewards = validRewards && res.food === 1 && res.gold === 0;
    if (res.injured && res.injured.length) injuredSeen = true;
    if (res.dead && res.dead.length) deadSeen = true;
    if (add < 0) validRewards = false;
  }
  assert(count.success > 0 && count.partial > 0 && count.danger > 0, '三种探索结果均可出现', JSON.stringify(count));
  assert(validRewards, '各结果奖励与配置一致');
  assert(injuredSeen && deadSeen, '受伤与死亡分支在多种子下均可出现');
}

/* ---------- 旧存档兼容与存档读写 ---------- */
{
  const st = KN.createRun(4444);
  delete st.expedition;
  delete st.lastExpedition;
  assert(!KN.expeditionInfo(st).active, '旧存档缺少探索字段时仍可读取');
  const raw = JSON.stringify(st);
  assert(typeof raw === 'string' && raw.length > 0, '探索字段可序列化');
}

/* ---------- M6 第二切片：无尽长廊与路线选择 ---------- */
{
  const maps = KN.D.EXPLORATION.maps;
  const corridor = maps.find(m => m.id === 'corridor');
  assert(corridor && corridor.name === '无尽长廊', '探索地图包含无尽长廊');
  assert(corridor.unlockNight === 4 && corridor.costFood === 3 && corridor.minTeam === 1 && corridor.maxTeam === 2, '无尽长廊第 4 夜解锁、消耗 3 食物、1-2 人');
  assert(corridor.success.food === 3 && corridor.success.gold === 14 && corridor.success.ammo === 3, '无尽长廊成功档收益含食物/金币/弹药');
  assert(Array.isArray(corridor.plans) && corridor.plans.some(p => p.id === 'steady') && corridor.plans.some(p => p.id === 'follow'), '无尽长廊包含两条路线');

  const st = settle(8001);
  st.night = 2;
  const early = KN.launchExpedition(st, 'corridor', ['h1'], 'follow');
  assert(!early.ok && /第 4 夜/.test(early.reason), '无尽长廊未解锁时不能出发');
  st.night = 3;
  st.food = 10;
  const badPlan = KN.launchExpedition(st, 'corridor', ['h1'], 'no-such-route');
  assert(!badPlan.ok && /路线/.test(badPlan.reason), '非法路线不能出发且不扣食物');
  assert(st.food === 10, '非法路线不扣食物');
  const ok = KN.launchExpedition(st, 'corridor', ['h1'], 'follow');
  assert(ok.ok && st.food === 7, '无尽长廊出发扣除 3 食物');
  assert(st.expedition && st.expedition.planId === 'follow' && st.expedition.planName === '追着脚步声', '探索任务保存所选路线');
  const info = KN.expeditionInfo(st);
  assert(info.active && info.active.planId === 'follow', 'expeditionInfo 暴露当前路线');

  const stDefault = settle(8002);
  stDefault.night = 3;
  stDefault.food = 10;
  const def = KN.launchExpedition(stDefault, 'corridor', ['h1']);
  assert(def.ok && stDefault.expedition.planId === 'steady', '未指定路线时默认选择第一条路线');
}

/* ---------- 路线影响概率、收益倍率与弹药入库 ---------- */
{
  let steadySuccess = 0, followSuccess = 0;
  let eventMissing = false, rewardsOk = true, ammoOk = true, outcomes = { success: 0, partial: 0, danger: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    const a = settle(seed + 1000);
    a.night = 3; a.food = 15;
    KN.launchExpedition(a, 'corridor', ['h1'], 'steady');
    KN.startNight(a);
    const ra = KN.completeNight(a).expedition;
    if (ra.outcome === 'success') steadySuccess++;

    const b = settle(seed + 1000);
    b.night = 3; b.food = 15;
    KN.launchExpedition(b, 'corridor', ['h1'], 'follow');
    KN.startNight(b);
    const ammoBefore = b.ammo;
    const rb = KN.completeNight(b).expedition;
    if (rb.outcome === 'success') followSuccess++;
    outcomes[rb.outcome] = (outcomes[rb.outcome] || 0) + 1;
    if (rb.planId !== 'follow' || !(rb.text || '').includes('追着脚步声')) eventMissing = true;
    if (rb.outcome === 'success' && (rb.food !== 4 || rb.gold !== 18 || rb.ammo !== 4)) rewardsOk = false;
    if (rb.outcome === 'partial' && (rb.food !== 3 || rb.gold !== 8 || rb.ammo !== 0)) rewardsOk = false;
    if (rb.outcome === 'danger' && (rb.food !== 0 || rb.gold !== 0 || rb.ammo !== 0)) rewardsOk = false;
    if (b.ammo !== ammoBefore + rb.ammo) ammoOk = false;
  }
  assert(steadySuccess > followSuccess, '稳妥路线成功率高于追脚步声', `${steadySuccess} vs ${followSuccess}`);
  assert(outcomes.success > 0 && outcomes.partial > 0 && outcomes.danger > 0, '无尽长廊三档结果均可出现', JSON.stringify(outcomes));
  assert(rewardsOk, '无尽长廊追脚步声收益按倍率结算');
  assert(ammoOk, '探索返回的弹药计入 st.ammo');
  assert(!eventMissing, '探索结果保留路线事件文本与路线名');
}

/* ---------- M6 第三切片：403 房 ---------- */
{
  const maps = KN.D.EXPLORATION.maps;
  const room = maps.find(m => m.id === 'room403');
  assert(room && room.name === '403 房', '探索地图包含 403 房');
  assert(room.unlockNight === 6 && room.costFood === 4 && room.minTeam === 1 && room.maxTeam === 2, '403 房第 6 夜解锁、消耗 4 食物、1-2 人');
  assert(room.success.food === 5 && room.success.gold === 22 && room.success.ammo === 6, '403 房成功档高物资且含弹药');
  assert(room.partial.food === 2 && room.partial.gold === 10 && room.partial.ammo === 2, '403 房部分成功档含少量弹药');
  assert(room.danger.food === 0 && room.danger.gold === 0 && room.danger.ammo === 0, '403 房危险档无收获');
  assert(room.threat === '403 房主的打手', '403 房配置专属威胁文本');
  assert(Array.isArray(room.plans) && room.plans.some(p => p.id === 'stealth') && room.plans.some(p => p.id === 'raid'), '403 房包含撬锁与踹门两条路线');

  const st = settle(9001);
  st.night = 4;
  const early = KN.launchExpedition(st, 'room403', ['h1']);
  assert(!early.ok && /第 6 夜/.test(early.reason) && st.food === 10, '403 房未解锁时不能出发且不扣食物');
  st.night = 5;
  const badPlan = KN.launchExpedition(st, 'room403', ['h1'], 'no-such-route');
  assert(!badPlan.ok && /路线/.test(badPlan.reason) && st.food === 10, '403 房非法路线不扣食物');
  const ok = KN.launchExpedition(st, 'room403', ['h1']);
  assert(ok.ok && st.food === 6, '403 房出发扣除 4 食物');
  assert(st.expedition && st.expedition.planId === 'stealth' && st.expedition.planName === '趁夜撬锁', '未指定路线时默认趁夜撬锁');

  const st3 = settle(9002);
  st3.night = 5;
  st3.house.humans.push({ id: 'h2', name: '测试甲', assignment: 'idle' }, { id: 'h3', name: '测试乙', assignment: 'idle' });
  const tooMany = KN.launchExpedition(st3, 'room403', ['h1', 'h2', 'h3']);
  assert(!tooMany.ok && /最多派 2 名/.test(tooMany.reason) && st3.food === 10, '403 房最多派 2 人且超员不扣食物');

  const badOutcome = settle(9003);
  badOutcome.night = 5;
  badOutcome.food = 15;
  const raidLaunch = KN.launchExpedition(badOutcome, 'room403', ['h1'], 'raid');
  assert(raidLaunch.ok && badOutcome.expedition.planId === 'raid' && badOutcome.expedition.planName === '正面踹门', '403 房可选择正面踹门');
}

/* ---------- 403 房路线影响成功率、倍率、威胁与死亡分支 ---------- */
{
  let stealthSuccess = 0, raidSuccess = 0;
  const outcomes = { stealth: { success: 0, partial: 0, danger: 0 }, raid: { success: 0, partial: 0, danger: 0 } };
  let stealthRewardsOk = true, raidRewardsOk = true, threatOk = true, planTextOk = true, ammoOk = true;
  let injuredSeen = false, deadSeen = false;
  for (let seed = 1; seed <= 300; seed++) {
    const a = settle(seed + 2000);
    a.night = 5; a.food = 15;
    KN.launchExpedition(a, 'room403', ['h1'], 'stealth');
    KN.startNight(a);
    const ra = KN.completeNight(a).expedition;
    if (ra.outcome === 'success') stealthSuccess++;
    outcomes.stealth[ra.outcome]++;
    if (ra.planId !== 'stealth' || !(ra.text || '').includes('403 侧窗') || !(ra.text || '').includes(ra.planEvent)) planTextOk = false;
    if (ra.outcome === 'success' && (ra.food !== 5 || ra.gold !== 22 || ra.ammo !== 6)) stealthRewardsOk = false;
    if (ra.outcome === 'partial' && (ra.food !== 2 || ra.gold !== 10 || ra.ammo !== 2)) stealthRewardsOk = false;
    if (ra.outcome === 'danger') {
      if (ra.food !== 0 || ra.gold !== 0 || ra.ammo !== 0) stealthRewardsOk = false;
      if (!(ra.text || '').includes('撞上了403 房主的打手')) threatOk = false;
    }
    if (ra.injured && ra.injured.length) injuredSeen = true;
    if (ra.dead && ra.dead.length) deadSeen = true;

    const b = settle(seed + 2000);
    b.night = 5; b.food = 15;
    KN.launchExpedition(b, 'room403', ['h1'], 'raid');
    KN.startNight(b);
    const ammoBefore = b.ammo;
    const rb = KN.completeNight(b).expedition;
    if (rb.outcome === 'success') raidSuccess++;
    outcomes.raid[rb.outcome]++;
    if (rb.planId !== 'raid' || !(rb.text || '').includes('403 的防盗门') || !(rb.text || '').includes(rb.planEvent)) planTextOk = false;
    if (rb.outcome === 'success' && (rb.food !== 7 || rb.gold !== 30 || rb.ammo !== 8)) raidRewardsOk = false;
    if (rb.outcome === 'partial' && (rb.food !== 3 || rb.gold !== 14 || rb.ammo !== 3)) raidRewardsOk = false;
    if (rb.outcome === 'danger') {
      if (rb.food !== 0 || rb.gold !== 0 || rb.ammo !== 0) raidRewardsOk = false;
      if (!(rb.text || '').includes('撞上了403 房主的打手')) threatOk = false;
    }
    if (b.ammo !== ammoBefore + rb.ammo) ammoOk = false;
    if (rb.injured && rb.injured.length) injuredSeen = true;
    if (rb.dead && rb.dead.length) deadSeen = true;
  }
  assert(stealthSuccess > raidSuccess, '403 房趁夜撬锁成功率高于正面踹门', `${stealthSuccess} vs ${raidSuccess}`);
  for (const k of ['stealth', 'raid']) {
    assert(outcomes[k].success > 0 && outcomes[k].partial > 0 && outcomes[k].danger > 0, `403 房 ${k} 三档结果均可出现`, JSON.stringify(outcomes[k]));
  }
  assert(stealthRewardsOk && raidRewardsOk, '403 房三档奖励与路线倍率结算正确');
  assert(threatOk, '403 房危险结果使用 403 房主的打手威胁文本');
  assert(planTextOk, '403 房结果保留路线事件文本与路线名');
  assert(ammoOk, '403 房探索返回的弹药计入 st.ammo');
  assert(injuredSeen && deadSeen, '403 房受伤与死亡分支在多种子下均可出现');
}

/* ---------- M6 第四切片：城郊厂房 ---------- */
{
  const maps = KN.D.EXPLORATION.maps;
  const factory = maps.find(m => m.id === 'factory');
  assert(factory && factory.name === '城郊厂房', '探索地图包含城郊厂房');
  assert(factory.unlockNight === 8 && factory.costFood === 5 && factory.minTeam === 1 && factory.maxTeam === 2, '城郊厂房第 8 夜解锁、消耗 5 食物、1-2 人');
  assert(factory.success.food === 6 && factory.success.gold === 30 && factory.success.ammo === 8, '城郊厂房成功档高物资且含弹药');
  assert(factory.partial.food === 3 && factory.partial.gold === 14 && factory.partial.ammo === 4, '城郊厂房部分成功档含少量弹药');
  assert(factory.danger.food === 0 && factory.danger.gold === 0 && factory.danger.ammo === 0, '城郊厂房危险档无收获');
  assert(factory.threat === '除伪部队的驻厂巡逻队', '城郊厂房配置专属威胁文本');
  assert(Array.isArray(factory.plans) && factory.plans.some(p => p.id === 'sneak') && factory.plans.some(p => p.id === 'raid'), '城郊厂房包含绕后摸仓库与闯进守卫区两条路线');
  assert((factory.note || '').includes('第 343 章') && (factory.note || '').includes('平衡改编'), '城郊厂房标注原著来源与改编说明');

  const st = settle(11001);
  st.night = 6;
  const early = KN.launchExpedition(st, 'factory', ['h1']);
  assert(!early.ok && /第 8 夜/.test(early.reason) && st.food === 10, '城郊厂房未解锁时不能出发且不扣食物');
  st.night = 7;
  const badPlan = KN.launchExpedition(st, 'factory', ['h1'], 'no-such-route');
  assert(!badPlan.ok && /路线/.test(badPlan.reason) && st.food === 10, '城郊厂房非法路线不扣食物');
  const ok = KN.launchExpedition(st, 'factory', ['h1']);
  assert(ok.ok && st.food === 5, '城郊厂房出发扣除 5 食物');
  assert(st.expedition && st.expedition.planId === 'sneak' && st.expedition.planName === '绕后摸仓库', '未指定路线时默认绕后摸仓库');

  const st3 = settle(11002);
  st3.night = 7;
  st3.food = 15;
  st3.house.humans.push({ id: 'h2', name: '测试甲', assignment: 'idle' }, { id: 'h3', name: '测试乙', assignment: 'idle' });
  const tooMany = KN.launchExpedition(st3, 'factory', ['h1', 'h2', 'h3']);
  assert(!tooMany.ok && /最多派 2 名/.test(tooMany.reason) && st3.food === 15, '城郊厂房最多派 2 人且超员不扣食物');

  const raidLaunch = settle(11003);
  raidLaunch.night = 7;
  raidLaunch.food = 15;
  const raidOk = KN.launchExpedition(raidLaunch, 'factory', ['h1'], 'raid');
  assert(raidOk.ok && raidLaunch.expedition.planId === 'raid' && raidLaunch.expedition.planName === '闯进守卫区', '城郊厂房可选择闯进守卫区');
}

/* ---------- 城郊厂房路线影响成功率、倍率、威胁与死亡分支 ---------- */
{
  let sneakSuccess = 0, raidSuccess = 0;
  const outcomes = { sneak: { success: 0, partial: 0, danger: 0 }, raid: { success: 0, partial: 0, danger: 0 } };
  let sneakRewardsOk = true, raidRewardsOk = true, threatOk = true, planTextOk = true, ammoOk = true;
  let injuredSeen = false, deadSeen = false;
  for (let seed = 1; seed <= 300; seed++) {
    const a = settle(seed + 3000);
    a.night = 7; a.food = 15;
    KN.launchExpedition(a, 'factory', ['h1'], 'sneak');
    KN.startNight(a);
    const ra = KN.completeNight(a).expedition;
    if (ra.outcome === 'success') sneakSuccess++;
    outcomes.sneak[ra.outcome]++;
    if (ra.planId !== 'sneak' || !(ra.text || '').includes('厂房外墙') || !(ra.text || '').includes(ra.planEvent)) planTextOk = false;
    if (ra.outcome === 'success' && (ra.food !== 6 || ra.gold !== 30 || ra.ammo !== 8)) sneakRewardsOk = false;
    if (ra.outcome === 'partial' && (ra.food !== 3 || ra.gold !== 14 || ra.ammo !== 4)) sneakRewardsOk = false;
    if (ra.outcome === 'danger') {
      if (ra.food !== 0 || ra.gold !== 0 || ra.ammo !== 0) sneakRewardsOk = false;
      if (!(ra.text || '').includes('撞上了除伪部队的驻厂巡逻队')) threatOk = false;
    }
    if (ra.injured && ra.injured.length) injuredSeen = true;
    if (ra.dead && ra.dead.length) deadSeen = true;

    const b = settle(seed + 3000);
    b.night = 7; b.food = 15;
    KN.launchExpedition(b, 'factory', ['h1'], 'raid');
    KN.startNight(b);
    const ammoBefore = b.ammo;
    const rb = KN.completeNight(b).expedition;
    if (rb.outcome === 'success') raidSuccess++;
    outcomes.raid[rb.outcome]++;
    if (rb.planId !== 'raid' || !(rb.text || '').includes('冲进厂房车间') || !(rb.text || '').includes(rb.planEvent)) planTextOk = false;
    if (rb.outcome === 'success' && (rb.food !== 8 || rb.gold !== 42 || rb.ammo !== 11)) raidRewardsOk = false;
    if (rb.outcome === 'partial' && (rb.food !== 4 || rb.gold !== 20 || rb.ammo !== 6)) raidRewardsOk = false;
    if (rb.outcome === 'danger') {
      if (rb.food !== 0 || rb.gold !== 0 || rb.ammo !== 0) raidRewardsOk = false;
      if (!(rb.text || '').includes('撞上了除伪部队的驻厂巡逻队')) threatOk = false;
    }
    if (b.ammo !== ammoBefore + rb.ammo) ammoOk = false;
    if (rb.injured && rb.injured.length) injuredSeen = true;
    if (rb.dead && rb.dead.length) deadSeen = true;
  }
  assert(sneakSuccess > raidSuccess, '城郊厂房绕后摸仓库成功率高于闯进守卫区', `${sneakSuccess} vs ${raidSuccess}`);
  for (const k of ['sneak', 'raid']) {
    assert(outcomes[k].success > 0 && outcomes[k].partial > 0 && outcomes[k].danger > 0, `城郊厂房 ${k} 三档结果均可出现`, JSON.stringify(outcomes[k]));
  }
  assert(sneakRewardsOk && raidRewardsOk, '城郊厂房三档奖励与路线倍率结算正确');
  assert(threatOk, '城郊厂房危险结果使用专属威胁文本');
  assert(planTextOk, '城郊厂房结果保留路线事件文本与路线名');
  assert(ammoOk, '城郊厂房探索返回的弹药计入 st.ammo');
  assert(injuredSeen && deadSeen, '城郊厂房受伤与死亡分支在多种子下均可出现');
}

/* ---------- M6 第五切片：畸变区域 ---------- */
{
  const maps = KN.D.EXPLORATION.maps;
  const anomaly = maps.find(m => m.id === 'anomaly');
  assert(anomaly && anomaly.name === '畸变区域', '探索地图包含畸变区域');
  assert(anomaly.unlockNight === 10 && anomaly.costFood === 6 && anomaly.minTeam === 1 && anomaly.maxTeam === 2, '畸变区域第 10 夜解锁、消耗 6 食物、1-2 人');
  assert(anomaly.success.food === 4 && anomaly.success.gold === 36 && anomaly.success.ammo === 10, '畸变区域成功档含食物/金币/弹药');
  assert(anomaly.partial.food === 2 && anomaly.partial.gold === 16 && anomaly.partial.ammo === 4, '畸变区域部分成功档含食物/金币/弹药');
  assert(anomaly.danger.food === 0 && anomaly.danger.gold === 0 && anomaly.danger.ammo === 0, '畸变区域危险档无收获');
  assert(anomaly.threat === '流沙里的沙虫', '畸变区域配置专属威胁文本');
  assert(Array.isArray(anomaly.plans) && anomaly.plans.some(p => p.id === 'marker') && anomaly.plans.some(p => p.id === 'storm'), '畸变区域包含沿标记探路与强穿沙暴两条路线');
  assert((anomaly.note || '').includes('第 505') && (anomaly.note || '').includes('511') && (anomaly.note || '').includes('平衡改编'), '畸变区域标注原著来源与改编说明');

  const st = settle(12001);
  st.night = 8;
  const early = KN.launchExpedition(st, 'anomaly', ['h1']);
  assert(!early.ok && /第 10 夜/.test(early.reason) && st.food === 10, '畸变区域未解锁时不能出发且不扣食物');
  st.night = 9;
  const badPlan = KN.launchExpedition(st, 'anomaly', ['h1'], 'no-such-route');
  assert(!badPlan.ok && /路线/.test(badPlan.reason) && st.food === 10, '畸变区域非法路线不扣食物');
  const ok = KN.launchExpedition(st, 'anomaly', ['h1']);
  assert(ok.ok && st.food === 4, '畸变区域出发扣除 6 食物');
  assert(st.expedition && st.expedition.planId === 'marker' && st.expedition.planName === '沿标记探路', '未指定路线时默认沿标记探路');

  const st3 = settle(12002);
  st3.night = 9;
  st3.food = 15;
  st3.house.humans.push({ id: 'h2', name: '测试甲', assignment: 'idle' }, { id: 'h3', name: '测试乙', assignment: 'idle' });
  const tooMany = KN.launchExpedition(st3, 'anomaly', ['h1', 'h2', 'h3']);
  assert(!tooMany.ok && /最多派 2 名/.test(tooMany.reason) && st3.food === 15, '畸变区域最多派 2 人且超员不扣食物');

  const stormLaunch = settle(12003);
  stormLaunch.night = 9;
  stormLaunch.food = 15;
  const stormOk = KN.launchExpedition(stormLaunch, 'anomaly', ['h1'], 'storm');
  assert(stormOk.ok && stormLaunch.expedition.planId === 'storm' && stormLaunch.expedition.planName === '强穿沙暴', '畸变区域可选择强穿沙暴');
}

/* ---------- 畸变区域路线影响成功率、倍率、威胁与死亡分支 ---------- */
{
  let markerSuccess = 0, stormSuccess = 0;
  const outcomes = { marker: { success: 0, partial: 0, danger: 0 }, storm: { success: 0, partial: 0, danger: 0 } };
  let markerRewardsOk = true, stormRewardsOk = true, threatOk = true, planTextOk = true, ammoOk = true;
  let injuredSeen = false, deadSeen = false;
  for (let seed = 1; seed <= 300; seed++) {
    const a = settle(seed + 4000);
    a.night = 9; a.food = 15;
    KN.launchExpedition(a, 'anomaly', ['h1'], 'marker');
    KN.startNight(a);
    const ra = KN.completeNight(a).expedition;
    if (ra.outcome === 'success') markerSuccess++;
    outcomes.marker[ra.outcome]++;
    if (ra.planId !== 'marker' || !(ra.text || '').includes('尖刀排留下的标记') || !(ra.text || '').includes(ra.planEvent)) planTextOk = false;
    if (ra.outcome === 'success' && (ra.food !== 4 || ra.gold !== 36 || ra.ammo !== 10)) markerRewardsOk = false;
    if (ra.outcome === 'partial' && (ra.food !== 2 || ra.gold !== 16 || ra.ammo !== 4)) markerRewardsOk = false;
    if (ra.outcome === 'danger' && (ra.food !== 0 || ra.gold !== 0 || ra.ammo !== 0)) markerRewardsOk = false;
    if (ra.outcome === 'danger' && !(ra.text || '').includes('撞上了流沙里的沙虫')) threatOk = false;
    if (ra.injured && ra.injured.length) injuredSeen = true;
    if (ra.dead && ra.dead.length) deadSeen = true;

    const b = settle(seed + 4000);
    b.night = 9; b.food = 15;
    KN.launchExpedition(b, 'anomaly', ['h1'], 'storm');
    KN.startNight(b);
    const ammoBefore = b.ammo;
    const rb = KN.completeNight(b).expedition;
    if (rb.outcome === 'success') stormSuccess++;
    outcomes.storm[rb.outcome]++;
    if (rb.planId !== 'storm' || !(rb.text || '').includes('一条沙虫破沙而出') || !(rb.text || '').includes(rb.planEvent)) planTextOk = false;
    if (rb.outcome === 'success' && (rb.food !== 6 || rb.gold !== 52 || rb.ammo !== 15)) stormRewardsOk = false;
    if (rb.outcome === 'partial' && (rb.food !== 3 || rb.gold !== 23 || rb.ammo !== 6)) stormRewardsOk = false;
    if (rb.outcome === 'danger' && (rb.food !== 0 || rb.gold !== 0 || rb.ammo !== 0)) stormRewardsOk = false;
    if (rb.outcome === 'danger' && !(rb.text || '').includes('撞上了流沙里的沙虫')) threatOk = false;
    if (b.ammo !== ammoBefore + rb.ammo) ammoOk = false;
    if (rb.injured && rb.injured.length) injuredSeen = true;
    if (rb.dead && rb.dead.length) deadSeen = true;
  }
  assert(markerSuccess > stormSuccess, '畸变区域沿标记探路成功率高于强穿沙暴', `${markerSuccess} vs ${stormSuccess}`);
  for (const k of ['marker', 'storm']) {
    assert(outcomes[k].success > 0 && outcomes[k].partial > 0 && outcomes[k].danger > 0, `畸变区域 ${k} 三档结果均可出现`, JSON.stringify(outcomes[k]));
  }
  assert(markerRewardsOk && stormRewardsOk, '畸变区域三档奖励与路线倍率结算正确');
  assert(threatOk, '畸变区域危险结果使用专属威胁文本');
  assert(planTextOk, '畸变区域结果保留路线事件文本与路线名');
  assert(ammoOk, '畸变区域探索返回的弹药计入 st.ammo');
  assert(injuredSeen && deadSeen, '畸变区域受伤与死亡分支在多种子下均可出现');
}

if (bad) {
  console.log(`\nEXPEDITION: ${bad} FAILED`);
  process.exit(1);
} else {
  console.log('EXPEDITION: ALL PASS');
}
