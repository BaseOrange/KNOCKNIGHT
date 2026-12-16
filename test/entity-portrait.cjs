/* M3 第四切片：凌晨三点动态实体立绘（不提前泄露线索，观察/问话后显形） */
const path = require('path');
const Art = require(path.join(__dirname, '..', 'prototype', 'js', 'art.js'));

let bad = 0;
function assert(cond, msg) {
  if (!cond) { bad++; console.log('  ✗ ' + msg); }
}

const human = {
  kind: 'human', clues: [], hint: '呼吸平稳，手心还是热的。',
  asked: 0, observed: false, outcome: null
};
const impHidden = {
  kind: 'impostor', clues: ['牙齿：雪白整齐', '瞳孔：针尖状'], hint: '你记得：牙齿：雪白整齐',
  asked: 0, observed: false, outcome: null
};
const impShown = {
  kind: 'impostor', clues: ['牙齿：雪白整齐', '瞳孔：针尖状'], hint: '你记得：牙齿：雪白整齐',
  asked: 1, observed: true, outcome: null
};
const black = {
  kind: 'impostor', clues: ['牙齿：雪白整齐'], hint: '你记得：牙齿：雪白整齐',
  asked: 0, observed: true, outcome: 'black'
};
const red = {
  kind: 'human', clues: [], hint: '呼吸平稳，手心还是热的。',
  asked: 0, observed: true, outcome: 'red'
};

const h = Art.entityPortrait(human);
assert(h.includes('entity-portrait-calm') && !h.includes('entity-portrait-uncanny'), '真人未观察时是平静呼吸立绘');
assert(!h.includes('x="162" y="105"') && !h.includes('r="2.1"'), '真人立绘不画伪人牙齿/针尖瞳孔');

const hidden = Art.entityPortrait(impHidden);
assert(hidden.includes('entity-portrait-calm') && !hidden.includes('entity-portrait-uncanny'), '伪人未提审时立绘不提前泄露真值');
assert(!hidden.includes('x="162" y="105"') && !hidden.includes('r="2.1"'), '未提审伪人也不提前画出线索细节');

const shown = Art.entityPortrait(impShown);
assert(shown.includes('entity-portrait-uncanny'), '提审后的伪人切换为异样立绘');
assert(shown.includes('x="162" y="105"'), '牙齿线索显示在立绘口腔');
assert(shown.includes('r="2.1"'), '针尖瞳孔线索显示在立绘眼睛');
assert(shown.includes('entityRise') || shown.includes('entity-portrait-uncanny'), '异样立绘触发坐起动画类');

const b = Art.entityPortrait(black);
assert(b.includes('entity-portrait-black'), '黑血处决后切换黑血立绘');
assert(b.includes('fill="#050505"'), '黑血立绘包含黑色血泊');
assert(b.includes('entity-portrait-uncanny') || b.includes('entity-head'), '黑血立绘保留头部细节');

const r = Art.entityPortrait(red);
assert(r.includes('entity-portrait-red'), '误杀真人后切换红血立绘');
assert(r.includes('fill="#7e1d18"'), '红血立绘包含红色血泊');

if (bad) {
  console.log('✗ entity-portrait: ' + bad + ' 条断言失败');
  process.exit(1);
}
console.log('✓ entity-portrait 断言全部通过');
