/* 用 CDP 驱动 headless Chrome 截图，验证交互流程 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = process.argv[2] || '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
const URL = 'http://127.0.0.1:8777/index.html?seed=20241214';
const PORT = 9333;

fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/knprofile-cdp',
  '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--disable-crash-reporter',
  '--window-size=1600,900', '--force-device-scale-factor=1',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore'] });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json`);
      targets = await r.json();
      if (targets.length) break;
    } catch (e) {}
    await sleep(250);
  }
  if (!targets) throw new Error('chrome not ready');
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method) events.push(msg);
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: URL });
  await sleep(1200);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }

  async function shot(name) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.result.data, 'base64'));
    console.log('shot', name);
  }
  async function js(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('JS ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }

  await shot('01-title');

  /* 检查控制台错误 */
  const errs = events.filter(e => e.method === 'Runtime.exceptionThrown');
  console.log('exceptions:', errs.length);

  await js(`document.getElementById('btn-start').click()`);
  await sleep(3200);
  await shot('02-night-broadcast');

  /* 观察面部 */
  await js(`document.querySelector('[data-slot="face"]').click()`);
  await sleep(500);
  await shot('03-observe-face');

  /* 回门缝 + 问话 */
  await js(`document.getElementById('art').click()`);
  await sleep(300);
  await js(`document.getElementById('btn-talk').click()`);
  await sleep(400);
  await shot('04-sheet');
  await js(`document.querySelector('.q-item[data-q="origin"]').click()`);
  await sleep(700);
  await shot('05-answer');

  /* 观察手部 + 走廊（消耗警觉） */
  await js(`document.querySelector('[data-slot="hand"]').click()`);
  await sleep(300);
  await js(`document.querySelector('[data-slot="hall"]').click()`);
  await sleep(600);
  await shot('06-observe-hall');

  /* 开门 */
  await js(`document.querySelector('.dec.open').click()`);
  await sleep(2200);
  await shot('07-result');

  /* 第 1 夜只有 1 人 → 直接进结算 */
  await sleep(2400);
  await shot('08-dawn');

  const stateInfo = await js(`JSON.stringify({phase:(window.__kn_state||{}).phase||'n/a'})`);
  console.log('state', stateInfo);

  /* 进第二夜 */
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(3600);
  await shot('09-night2');

  /* 第二夜：观察 + 开枪 */
  await js(`document.querySelector('[data-slot="feet"]').click()`);
  await sleep(500);
  await shot('10-observe-feet');

  console.log('done');
  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
