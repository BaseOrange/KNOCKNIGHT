/* M7 第一切片：晨间房主群事件流、筛选计数、回应分支、旧存档兼容与夜晚推进 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));
const D = require(path.join(__dirname, '..', 'prototype', 'js', 'data.js'));

let bad = 0;
function assert(cond, msg, extra) {
  if (!cond) { bad++; console.log('  ✗ ' + msg + (extra ? '  [' + extra + ']' : '')); }
}

function night3(seed) {
  const st = KN.createRun(seed);
  st.phase = 'settle';
  st.night = 3;
  st.gold = 100;
  st.food = 100;
  st.reputation = 50;
  st.killBoard = {
    area: 'C区', night: 3,
    rows: [{ rank: 1, name: '林川（你）', room: '404', kills: 6, you: true }]
  };
  return st;
}

/* ---------- 数据与初始状态 ---------- */
{
  const g = D.OWNER_GROUP;
  assert(g && g.name === 'C区房主群', '数据包含 C区房主群');
  assert(g.openNight === 3, '房主群在第 3 夜结算后解禁');
  assert(g.maxHistory === 48 && g.feedPerNight === 4 && g.intelCap === 2, '消息历史上限、每晚消息数与情报上限正确');
  assert(Array.isArray(g.filters) && g.filters.some(f => f.id === 'all') && g.filters.some(f => f.id === 'help') && g.filters.some(f => f.id === 'official') && g.filters.some(f => f.id === 'bait'), '包含全部/求救/官方/钓鱼筛选项');
  assert(Array.isArray(g.pool) && g.pool.length >= 12, '事件池至少 12 条');
  const cats = new Set(g.filters.map(f => f.id));
  assert(g.pool.every(e => e.key && e.cat && e.text && Array.isArray(e.actions) && e.actions.length && cats.has(e.cat)), '事件池每条包含分类、文案与可回应操作');
  const keys = g.pool.map(e => e.key);
  assert(new Set(keys).size === keys.length, '事件池 key 不重复');
  assert(g.pool.some(e => e.actions.some(a => a.outcomes && a.outcomes.length)), '事件池包含随机结果分支');
  assert(g.pool.some(e => e.actions.some(a => a.cost && a.cost.gold)), '事件池包含金币花费');

  const st = KN.createRun(1001);
  assert(st.ownerGroup && st.ownerGroup.lastNight === 0 && Array.isArray(st.ownerGroup.messages), '新存档带房主群状态');
  const info0 = KN.ownerGroupInfo(st);
  assert(info0.open === false && info0.messages.length === 0, '第 1 夜之前群内无消息');
}

/* ---------- 旧存档兼容与每夜只推进一次 ---------- */
{
  const st = KN.createRun(2002);
  delete st.ownerGroup;
  st.phase = 'settle';
  st.night = 1;
  const info1 = KN.ownerGroupInfo(st);
  assert(info1.open === false && /禁言中/.test(info1.statusText), '旧存档缺字段时自动补全并处于禁言');
  assert(info1.messages.some(m => m.id === 'g1-mute'), '第 1 夜生成禁言公告');
  assert(info1.messages.filter(m => m.night === 1 && m.actions.length).length === 4, '第 1 夜消息池固定 4 条');
  const len = info1.messages.length;
  const again = KN.ownerGroupInfo(st);
  assert(again.messages.length === len, '重复读取不重复追加消息');
  const raw = JSON.stringify(st);
  assert(raw.includes('ownerGroup') && raw.length > 0, '房主群状态可存档序列化');

  const locked = info1.messages.find(m => m.actions.length);
  const rep = st.reputation;
  const r = KN.ownerGroupAct(st, locked.id, locked.actions[0].id);
  assert(!r.ok && /禁言/.test(r.reason), '禁言期内回应被拒绝');
  assert(st.reputation === rep && !st.ownerGroup.resolved[locked.id], '被拒绝的回应不改变资源与消息状态');
}

/* ---------- 第 3 夜解禁、官方公告与榜单 ---------- */
{
  const st = night3(321);
  const info = KN.ownerGroupInfo(st);
  assert(info.open === true && /已解禁/.test(info.statusText), '第 3 夜房主群解禁');
  assert(info.messages.some(m => m.id === 'g3-unlock' && m.cat === 'official'), '解禁公告进入时间线');
  assert(info.messages.some(m => m.id === 'g3-reward' && m.text.includes('10 金币')), '第 3 夜官方奖励公告出现');
  assert(info.messages.some(m => m.id === 'g3-board' && m.text.includes('林川') && m.text.includes('C区')), '官方榜单消息包含自己与区域');
  assert(info.messages.filter(m => m.night === 3 && m.cat !== 'official').length === 4, '第 3 夜聊天池固定 4 条');
  assert(info.messages.some(m => m.id === 'g3-door502') && info.messages.some(m => m.id === 'g3-sanitizer'), '种子 321 选出求救与钓鱼事件');
  assert(info.counts.all === info.messages.length, '全部筛选计数与消息数一致');
  const sum = info.filters.filter(f => f.id !== 'all').reduce((n, f) => n + (info.counts[f.id] || 0), 0);
  assert(sum === info.messages.length, '各分类计数之和等于全部消息');

  const fresh = night3(321);
  const infoFresh = KN.ownerGroupInfo(fresh);
  assert(infoFresh.messages.map(m => m.id).join(',') === info.messages.map(m => m.id).join(','), '相同种子生成相同消息流');
  const other = KN.ownerGroupInfo(night3(11));
  assert(other.messages.length > 0, '其他种子同样可生成消息流');
}

/* ---------- 回应、单次锁定与情报转化 ---------- */
{
  const st = night3(321);
  KN.ownerGroupInfo(st);
  const rep0 = st.reputation;
  const r = KN.ownerGroupAct(st, 'g3-door502', 'warn');
  assert(r.ok && r.reply && r.reply.includes('赵铁柱'), '求助消息可回应并返回角色回复');
  assert(r.delta.reputation === 2 && r.delta.intel === 1, '劝告分支给予声望 +2、情报 +1');
  assert(st.reputation === rep0 + 2 && st.ownerGroup.intel === 1, '资源与情报写入存档状态');
  assert(r.deltaText.includes('声望 +2') && r.deltaText.includes('情报 +1'), '返回可显示的收益文本');
  assert(st.ownerGroup.resolved['g3-door502'] && st.ownerGroup.resolved['g3-door502'].actionId === 'warn', '回应结果写入 resolved');
  const info = KN.ownerGroupInfo(st);
  const msg = info.messages.find(m => m.id === 'g3-door502');
  assert(msg.resolved && msg.resolved.reply === r.reply, '信息面板可见已回应内容');
  assert(info.actions === 1 && st.ownerGroup.log.length === 1, '回应次数与操作日志记录正确');

  const again = KN.ownerGroupAct(st, 'g3-door502', 'advice');
  assert(!again.ok && /回应过/.test(again.reason), '同一消息不能再次回应');
  assert(st.reputation === rep0 + 2, '重复回应不叠加收益');

  const noAction = KN.ownerGroupAct(st, 'g3-unlock', 'whatever');
  assert(!noAction.ok && /选项/.test(noAction.reason), '官方公告没有可回应选项');

  const stNight = night3(321);
  stNight.phase = 'night';
  const phaseBad = KN.ownerGroupAct(stNight, 'g3-door502', 'warn');
  assert(!phaseBad.ok && /晨间/.test(phaseBad.reason), '非晨间阶段不能回应房主群消息');

  const beforeAlert = st.alert;
  st.phase = 'settle';
  KN.startNight(st);
  assert(st.night === 4 && st.groupAlertBonus === 1, '情报在下一次夜间开始时转成观察加成');
  assert(st.alert === 3 + (st.alertBonus || 0) + 1, '观察点数叠加房主群加成');
  assert(st.ownerGroup.intel === 0 && st.ownerGroup.lastIntelBonus === 1, '情报消费后清零并记录上次转化');
  void beforeAlert;
}

/* ---------- 花费校验与随机结果分支 ---------- */
{
  const st = night3(321);
  KN.ownerGroupInfo(st);
  const gold0 = st.gold;
  const goldRes = KN.ownerGroupAct(st, 'g3-sanitizer', 'buy');
  assert(goldRes.ok && gold0 - st.gold === 12, '钓鱼消息购买分支扣除 12 金币');
  assert(goldRes.delta.gold === -12 && goldRes.reply && goldRes.reply.length > 0, '花费与结果文本正确');
  assert(st.ownerGroup.resolved['g3-sanitizer'].actionId === 'buy', '随机分支结果写入存档');

  const st2 = night3(321);
  KN.ownerGroupInfo(st2);
  st2.gold = 5;
  const poor = KN.ownerGroupAct(st2, 'g3-sanitizer', 'buy');
  assert(!poor.ok && /金币不够/.test(poor.reason), '金币不足时拒绝回应');
  assert(st2.gold === 5 && !st2.ownerGroup.resolved['g3-sanitizer'], '金币不足时不扣资源也不锁定消息');

  const st3 = night3(321);
  KN.ownerGroupInfo(st3);
  st3.food = 0;
  const noFood = KN.ownerGroupAct(st3, 'g3-bandage', 'lend');
  assert(!noFood.ok && /食物不够/.test(noFood.reason), '食物不足时拒绝求助花费');

  const a = KN.ownerGroupAct(night3AfterInfo(321), 'g3-sanitizer', 'buy');
  const b = KN.ownerGroupAct(night3AfterInfo(321), 'g3-sanitizer', 'buy');
  assert(a.reply === b.reply && JSON.stringify(a.delta) === JSON.stringify(b.delta), '随机结果分支由种子确定且可复现');
}

function night3AfterInfo(seed) {
  const st = night3(seed);
  KN.ownerGroupInfo(st);
  return st;
}

/* ---------- 完整夜晚推进：第 1/2 夜禁言，第 3 夜解禁 ---------- */
{
  const st = KN.createRun(321);
  st.food = 200;
  st.gold = 100;
  st.house.impostors = 0;
  for (let n = 1; n <= 3; n++) {
    KN.startNight(st);
    st.house.impostors = 0;
    st.visitors.forEach(v => { v.verdict = 'reject'; v.features = []; });
    KN.completeNight(st);
  }
  const info = KN.ownerGroupInfo(st);
  assert(st.night === 3 && st.ownerGroup.lastNight === 3, '连续三夜结算后房主群推进到第 3 夜');
  assert(info.messages.some(m => m.id === 'g1-mute') && info.messages.some(m => m.id === 'g2-mute'), '前两夜留下禁言公告');
  assert(info.open && info.messages.some(m => m.id === 'g3-unlock'), '第 3 夜结算后解除禁言');
  assert(st.killBoard && info.messages.some(m => m.id === 'g3-board' && m.text.includes('林川')), '第 3 夜结算生成榜单并推送到群');
  assert(st.ownerGroup.messages.filter(m => m.night === 3 && m.cat !== 'official').length === 4, '第 3 天仍注入四条可互动消息');
  const totalNight1 = info.messages.filter(m => m.night === 1).length;
  assert(totalNight1 === 5, '第 1 夜生成一条禁言公告与四条池消息');
}

/* ---------- 日志与经济稳定性 ---------- */
{
  const st = night3(321);
  const info = KN.ownerGroupInfo(st);
  const before = JSON.stringify(info.messages.map(m => m.id));
  st.phase = 'settle';
  const r = KN.ownerGroupAct(st, 'g3-door502', 'warn');
  assert(r.ok && r.delta.intel === 1, '另一回应分支可正常产生情报');
  assert(JSON.stringify(info.messages.map(m => m.id)) === before, '回应不会改动既有消息时间线');
  const st2 = KN.createRun(321);
  st2.phase = 'settle'; st2.night = 3; st2.ownerGroup = undefined;
  const inf = KN.ownerGroupInfo(st2);
  assert(inf.messages.length >= 5 && inf.messages.every(m => typeof m.text === 'string' && Array.isArray(m.actions)), '老存档/删字段状态也可渲染群消息');
}

if (bad) { console.log('FAIL ' + bad); process.exit(1); }
console.log('ALL PASS');
