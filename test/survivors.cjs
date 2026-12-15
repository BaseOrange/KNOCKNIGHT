/* M5 首个切片：幸存者招募、岗位分配、每日产出与床位规则 */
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

/* ---------- 初始状态、候选人与岗位表 ---------- */
{
  const st = KN.createRun(20261215);
  assert(st.house.humans.length === 1 && st.house.humans[0].id === 'h1', '初始室友带稳定 id');
  assert(st.house.humans[0].assignment === 'idle', '初始室友默认待命');
  assert(Array.isArray(st.recruits) && st.recruits.length === 3, '开局提供 3 名投奔者');
  assert(st.recruits.every(c => c.name && c.profession && c.level >= 1 && c.trait && c.loyalty > 0 && c.cost > 0 && !c.recruited), '候选人卡含职业/等级/特质/忠诚/成本');
  assert(Array.isArray(KN.D.JOBS) && KN.D.JOBS.some(j => j.id === 'guard') && KN.D.JOBS.some(j => j.id === 'idle'), '岗位表包含待命与守夜');
  assert(KN.D.FACILITIES.some(f => f.id === 'workshop' && f.cost === 60), '新增工匠房设施');
}

/* ---------- 岗位阶段与设施限制 ---------- */
{
  const st = KN.createRun(20261216);
  const titleAssign = KN.assignJob(st, 'h1', 'guard');
  assert(!titleAssign.ok && titleAssign.reason.includes('天亮'), '非白天不能安排岗位');
  st.phase = 'settle';
  const noKitchen = KN.assignJob(st, 'h1', 'kitchen');
  assert(!noKitchen.ok && noKitchen.reason.includes('厨房'), '没有厨房不能安排帮厨');
  const noClinic = KN.assignJob(st, 'h1', 'clinic');
  assert(!noClinic.ok && noClinic.reason.includes('医务室'), '没有医务室不能安排护理');
  const noWorkshop = KN.assignJob(st, 'h1', 'craft');
  assert(!noWorkshop.ok && noWorkshop.reason.includes('工匠房'), '没有工匠房不能安排工匠');
  const ok = KN.assignJob(st, 'h1', 'guard');
  assert(ok.ok && st.house.humans[0].assignment === 'guard', '可以分配守夜');
  const badHuman = KN.assignJob(st, 'missing', 'guard');
  assert(!badHuman.ok && badHuman.reason.includes('找不到'), '找不到住户时拒绝');
}

/* ---------- 守夜：天亮修复门耐久 ---------- */
{
  const st = settleState(20261217);
  st.door.hp = 4;
  KN.assignJob(st, 'h1', 'guard');
  const before = st.door.hp;
  const settle = KN.finishNight(st);
  assert(st.door.hp === before + 2, '守夜每名修复 2 点门耐久');
  assert(settle.yields.some(y => y.id === 'guard' && y.amount === 2), '结算记录守夜产出');
  assert(settle.events.some(e => e.text.includes('守夜人')), '午夜事件显示守夜产出');
  /* 门已满时不超过上限 */
  const st2 = settleState(20261218);
  st2.door.hp = st2.door.max;
  KN.assignJob(st2, 'h1', 'guard');
  const settle2 = KN.finishNight(st2);
  assert(st2.door.hp === st2.door.max && settle2.yields.find(y => y.id === 'guard').amount === 0, '门满时守夜不溢出');
}

/* ---------- 帮厨：天亮额外食物，并吃厨房折扣 ---------- */
{
  const st = settleState(20261219);
  st.facilities.kitchen = true;
  st.food = 24;
  KN.assignJob(st, 'h1', 'kitchen');
  const settle = KN.finishNight(st);
  assert(st.food === 25, '1 名帮厨 +2 食物，1 人厨房消耗 1 => 净 +1');
  assert(settle.jobFood === 2 && settle.food === -1, '结算区分岗位食物与消耗');
  assert(settle.events.some(e => e.text.includes('食物 +2')), '结算事件显示帮厨产出');
}

/* ---------- 工匠：天亮金币产出 ---------- */
{
  const st = settleState(20261220);
  st.facilities.workshop = true;
  st.gold = 0;
  KN.assignJob(st, 'h1', 'craft');
  const settle = KN.finishNight(st);
  assert(st.gold === 4, '工匠 +2 金，加存活 +2 金');
  assert(settle.gold === 4 && settle.jobGold === 2, 'settle.gold 包含工匠产出');
  assert(settle.events.some(e => e.text.includes('工匠')), '结算事件显示工匠产出');
}

/* ---------- 护理：声望 +1 与夜半伤亡概率降低 ---------- */
{
  const st = settleState(20261221);
  st.facilities.clinic = true;
  st.reputation = 50;
  KN.assignJob(st, 'h1', 'clinic');
  const settle = KN.finishNight(st);
  assert(st.reputation === 51, '护理每名 +1 声望');
  assert(settle.yields.some(y => y.id === 'clinic' && y.amount === 1), '结算记录护理产出');
  let nurseKill = 0;
  let plainKill = 0;
  for (let i = 0; i < 80; i++) {
    const a = KN.createRun(9000 + i);
    a.phase = 'settle';
    a.facilities.clinic = true;
    a.house.impostors = 1;
    KN.assignJob(a, 'h1', 'clinic');
    KN.finishNight(a);
    const nurseDied = (a.stats.nightLoss || 0) > 0;
    const b = KN.createRun(9000 + i);
    b.phase = 'settle';
    b.facilities.clinic = true;
    b.house.impostors = 1;
    KN.finishNight(b);
    const plainDied = (b.stats.nightLoss || 0) > 0;
    if (nurseDied) { nurseKill++; assert(plainDied, '护理死亡样本必须是未护理死亡样本的子集'); }
    if (plainDied) plainKill++;
  }
  assert(plainKill > nurseKill, `护理降低夜半死亡率（护理 ${nurseKill} / 无护理 ${plainKill}）`);
}

/* ---------- 招募：金币、床位、重复与安置 ---------- */
{
  const st = KN.createRun(20261222);
  st.phase = 'settle';
  const cand = st.recruits[0];
  st.gold = cand.cost - 1;
  const poor = KN.recruit(st, cand.id);
  assert(!poor.ok && poor.reason.includes('金币'), '金币不足不能招募');
  st.gold = cand.cost + 5;
  const ok = KN.recruit(st, cand.id);
  assert(ok.ok && st.gold === 5, '招募扣除金币');
  assert(st.house.humans.some(h => h.name === cand.name && h.profession === cand.profession && h.assignment === 'idle'), '新住户入屋并默认待命');
  assert(cand.recruited === true && st.stats.recruits === 1, '候选人标记已招募并计数');
  const dup = KN.recruit(st, cand.id);
  assert(!dup.ok, '不能重复招募同一候选');
  const c2 = st.recruits[1];
  st.house.humans = [1, 2, 3, 4].map(i => ({ id: 'tmp' + i, name: '住客' + i }));
  st.gold = 100;
  const full = KN.recruit(st, c2.id);
  assert(!full.ok && full.reason.includes('床位'), '床位已满不能招募');
  st.gold = 30;
  KN.buy(st, 'beds');
  st.gold = 100;
  const afterBeds = KN.recruit(st, c2.id);
  assert(afterBeds.ok && st.house.humans.length === 5, '升级床位后可以继续招募');
  const nightRecruit = KN.recruit(KN.createRun(1), st.recruits[2].id);
  assert(!nightRecruit.ok && nightRecruit.reason.includes('天亮'), '非白天不能招募');
}

/* ---------- 原生角色入屋也获得岗位字段 ---------- */
{
  const st = KN.createRun(20261215);
  KN.startNight(st);
  KN.startNight(st);
  st.phase = 'night';
  /* 直接模拟第 2 夜钟语琴入屋：使用核心决策路径 */
  const v = st.visitors[2];
  st.vi = 2;
  st.phase = 'night';
  const r = KN.decide(st, 'open');
  assert(r.ok, '钟语琴可以入屋');
  const z = st.house.humans.find(h => h.name === '钟语琴');
  assert(z && z.id && z.assignment === 'idle' && z.specialty === 'clinic', '钟语琴入屋带 id/待命/护理专长');
  const st2 = KN.createRun(3);
  st2.house.humans = [{ name: '旧存档住户', tag: '住户' }];
  delete st2.recruits;
  KN.ensureHumans(st2);
  assert(st2.house.humans[0].id && st2.house.humans[0].assignment === 'idle', '旧存档住户补齐 id 与待命岗位');
  assert(Array.isArray(st2.recruits) && st2.recruits.length === 3, '旧存档补齐投奔者候选');
}

console.log(bad === 0 ? '✓ survivors 断言全部通过' : `✗ survivors 失败断言 ${bad}`);
process.exit(bad === 0 ? 0 : 1);
