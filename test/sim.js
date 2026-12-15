/* 无头模拟：验证规则层不崩、数值不越界
 * 用法：node test/sim.js [局数]
 */
const path = require('path');
const KN = require(path.join(__dirname, '..', 'prototype', 'js', 'core.js'));

const RUNS = Number(process.argv[2] || 60);
const NIGHTS = 12;

let bad = 0;
const stats = { games: 0, nights: 0, breach: 0, humansEnd: 0, goldEnd: 0, foodEnd: 0, accuracy: [] };

function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}

function play(seed) {
  const st = KN.createRun(seed);
  for (let n = 0; n < NIGHTS; n++) {
    KN.startNight(st);
    assert(st.visitors.length >= 1 && st.visitors.length <= 6, 'visitor count ' + st.visitors.length);
    for (const v of st.visitors) {
      assert(typeof v.isImpostor === 'boolean', 'visitor truth flag');
      assert(Array.isArray(v.features), 'features array');
      if (st.night === 1) {
        assert(st.visitors.length === 2, 'night1 must have 2 visitors');
        assert(st.visitors[0].name === '纪瑶瑶' && st.visitors[0].isImpostor === false, 'night1 first visitor is human 纪瑶瑶');
        assert(st.visitors[1].name === '苏小雅' && st.visitors[1].isImpostor === true, 'night1 second visitor is impostor 苏小雅');
      }
    }

    let guard = 0;
    while (st.vi < st.visitors.length && guard++ < 20) {
      const v = st.visitors[st.vi];
      /* 玩家：看两个免费槽 + 问一句，再按内部可疑度做决策（模拟真人水平 80%） */
      const slots = ['face', 'hand', 'feet'];
      const s1 = slots[Math.floor(Math.random() * slots.length)];
      KN.observe(st, s1);
      KN.ask(st, 'origin');
      KN.ask(st, 'seen');
      if (Math.random() < 0.2) KN.observe(st, 'hall');

      const risky = st.visitors[st.vi].features.some(f => ['teeth_perfect', 'no_blink', 'shadow_wrong', 'cold_skin', 'copy_face', 'uses_weapon'].includes(f)) || st.visitors[st.vi].conflict;
      let act;
      if (Math.random() < 0.8) act = risky ? (Math.random() < 0.55 ? 'shoot' : 'reject') : 'open';
      else act = ['open', 'reject', 'shoot'][Math.floor(Math.random() * 3)];
      if (act === 'shoot' && st.ammo <= 0) act = 'reject';
      const r = KN.decide(st, act);
      assert(r.ok, 'decide ok: ' + (r.reason || ''));
      KN.nextVisitor(st);
    }
    let settle = KN.finishNight(st);
    /* M3：两个以上伪人入屋会先进入凌晨三点清查，模拟玩家把伪人逐个揪出后再结算 */
    if (settle && settle.pending) {
      assert(st.phase === 'entity' && st.entity, 'entity pending enters entity phase');
      let eg = 0;
      while (st.phase === 'entity' && eg++ < 20) {
        const target = st.entity.suspects.find(s => !s.resolved && s.kind === 'impostor');
        assert(!!target, 'entity has an unresolved impostor');
        if (!target) break;
        const er = KN.entityInspect(st, target.id);
        assert(er.ok && er.correct, 'entity clear impostor ok');
      }
      settle = st.settle || (st.entity && st.entity.settle);
    }
    assert(settle && typeof settle.gold === 'number', 'settle shape');
    assert(st.gold > -1000 && st.gold < 100000, 'gold sane ' + st.gold);
    assert(st.reputation >= 0 && st.reputation <= 100, 'rep clamp ' + st.reputation);
    assert(st.door.hp >= 0, 'door hp >= 0');
    assert(st.food >= 0, 'food >= 0');
    stats.nights++;
    if (st.phase === 'over') {
      stats.breach++;
      break;
    }
    /* 买点东西，验证商店不崩 */
    ['food', 'repair', 'door', 'beds', 'lighting'].forEach(id => KN.buy(st, id));
  }
  stats.games++;
  stats.humansEnd += st.house.humans.length;
  stats.goldEnd += st.gold;
  stats.foodEnd += st.food;
}

for (let i = 1; i <= RUNS; i++) play(i * 7919);

console.log('\n=== 模拟结果 ===');
console.log('局数', stats.games, ' 平均夜数', (stats.nights / stats.games).toFixed(1), ' 中途破门率', (stats.breach / stats.games * 100).toFixed(0) + '%');
console.log('平均住户', (stats.humansEnd / stats.games).toFixed(1), ' 平均金币', (stats.goldEnd / stats.games).toFixed(0), ' 平均食物', (stats.foodEnd / stats.games).toFixed(1));
console.log(bad === 0 ? '✓ 断言全部通过' : '✗ 失败断言 ' + bad);
process.exit(bad === 0 ? 0 : 1);
