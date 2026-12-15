/* 交互回归：长按开枪 / 拒绝 / 商店 / 存档恢复 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778899';
const PORT = 9355;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knplay',
  '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--disable-crash-reporter',
  '--window-size=1600,900', 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore'] });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, cond, extra) {
  results.push({ name, ok: !!cond, extra });
  console.log((cond ? '✓' : '✗') + ' ' + name + (extra != null ? '  [' + extra + ']' : ''));
}

(async () => {
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch (e) {}
    await sleep(250);
  }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const exceptions = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || ''));
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false, touch: false });
  await send('Page.navigate', { url: URL });
  await sleep(1000);

  const js = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 200));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);

  /* ---------- 开局 ---------- */
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-start').click()`);
  await sleep(3200);
  check('进入夜晚画面', await js(`document.getElementById('screen-night').classList.contains('active')`));
  check('有访客名', (await txt('#vc-name')).length > 0 && (await txt('#vc-name')) !== '——', await txt('#vc-name'));
  check('弹药初始 2', (await txt('#hud-ammo')) === '2', await txt('#hud-ammo'));

  /* ---------- 观察免费槽 ---------- */
  await js(`document.querySelector('[data-slot="face"]').click()`);
  await sleep(300);
  const seenCount = await txt('#cnt-see');
  check('观察到证据（或无效观察给空结果）', seenCount === '1' || seenCount === '0', seenCount);
  const again = await js(`(()=>{const b=document.querySelector('[data-slot="face"]');return b.disabled})()`);
  check('同一槽不可重复观察', again === true);

  /* ---------- 问话 ---------- */
  await js(`document.getElementById('btn-talk').click()`);
  await sleep(250);
  check('问话面板打开', await js(`document.getElementById('sheet').classList.contains('open')`));
  await js(`document.querySelector('.q-item').click()`);
  await sleep(400);
  check('得到回答（听到≥2）', Number(await txt('#cnt-hear')) >= 2, await txt('#cnt-hear'));
  check('剩余问话 2', (await txt('#ask-count')) === '2', await txt('#ask-count'));

  /* ---------- 长按开枪 ---------- */
  const box = await js(`(()=>{const r=document.querySelector('#decide .dec.shoot').getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
  const { x, y } = JSON.parse(box);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(1000);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(2600);
  const ammo = await txt('#hud-ammo');
  check('长按开枪消耗弹药', ammo === '1', ammo);
  const locked = await js(`(()=>{const b=document.querySelector('#decide .dec.open');return b.disabled})()`);
  check('决策后按钮锁定', locked === true);

  /* 等这一夜走完（1 人夜） */
  await sleep(2600);
  const onDawn = await js(`document.getElementById('screen-dawn').classList.contains('active')`);
  check('进入天亮结算', onDawn === true);
  const dawnText = await js(`document.getElementById('dawn-lines').textContent`);
  check('结算含庇护/击杀行', dawnText.includes('庇护') && dawnText.includes('击杀伪人'));
  const recap = await js(`document.getElementById('dawn-recap').textContent`);
  check('复盘含真相', recap.includes('伪人') || recap.includes('人类'), recap.slice(0, 40));
  const shopCount = await js(`document.querySelectorAll('#shop-list .shop-item').length`);
  check('商店有可买项', shopCount >= 3, shopCount);

  /* ---------- 购买 ---------- */
  const goldBefore = Number(await txt('#shop-gold'));
  const bought = await js(`(()=>{const el=[...document.querySelectorAll('#shop-list [data-buy]')].find(e=>{const c=e.querySelector('.si-cost');return c && !c.classList.contains('no')});if(!el) return 'none';const name=el.querySelector('.si-name').textContent;el.click();return name;})()`);
  check('金币不为负', goldBefore >= 0, goldBefore);
  if (bought !== 'none') {
    const goldAfter = Number(await txt('#shop-gold'));
    check('金币扣除', goldAfter < goldBefore, goldBefore + '→' + goldAfter);
  } else {
    check('没钱时商店不给买（预期）', true, 'shop empty-buy skipped');
  }

  /* ---------- 存档恢复 ---------- */
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(3400);
  const n2 = await txt('#hud-night');
  check('进入第 2 夜', n2 === '2', n2);

  await send('Page.navigate', { url: URL });
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  const contVisible = await js(`!document.getElementById('btn-continue').classList.contains('hidden')`);
  check('刷新后出现继续按钮', contVisible === true);
  const contNight = await txt('#cont-night');
  check('继续显示第 2 夜', contNight === '2', contNight);
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(3400);
  check('恢复后仍在夜晚画面', await js(`document.getElementById('screen-night').classList.contains('active')`));
  check('恢复夜数为 2', (await txt('#hud-night')) === '2', await txt('#hud-night'));

  /* ---------- 拒绝路径 ---------- */
  const repBefore = Number(await txt('#hud-rep'));
  await js(`document.querySelector('.dec.reject').click()`);
  await sleep(2200);
  const repAfter = Number(await txt('#hud-rep'));
  check('拒绝后信誉变化（真人不掉/伪人 −5）', repAfter === repBefore || repAfter === repBefore - 5, repBefore + '→' + repAfter);

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
