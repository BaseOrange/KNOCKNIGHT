/* 程序化插图生成：CDP 驱动 headless Chrome 跑渲染器，导出 PNG */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HERE = __dirname;
const OUT = process.argv[2] || path.resolve(HERE, '../../.shots/art');
const PORT = 9444;
const WANT = process.argv.slice(3);
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/knprofile-art-' + process.pid, '--no-sandbox', '--disable-gpu',
  '--allow-file-access-from-files', '--disable-crash-reporter', 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore'] });

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json`); targets = await r.json(); if (targets.length) break; } catch (e) {}
    await sleep(250);
  }
  if (!targets) throw new Error('chrome not ready');
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  const url = 'file://' + path.join(HERE, 'index.html') + '?t=' + Date.now();
  await send('Page.navigate', { url });
  for (let i = 0; i < 60; i++) {
    const r = await send('Runtime.evaluate', { expression: 'typeof window.ART', returnByValue: true });
    if (r.result && r.result.result && r.result.result.value === 'object') break;
    await sleep(200);
  }

  const names = WANT.length ? WANT : Object.keys(await (async () => {
    const r = await send('Runtime.evaluate', { expression: 'Object.keys(window.ART_SCENES)', returnByValue: true });
    return r.result.result.value;
  })());

  for (const n of names) {
    const t0 = Date.now();
    const r = await send('Runtime.evaluate', { expression: `ART.render(${JSON.stringify(n)})`, returnByValue: true });
    const data = r.result && r.result.result && r.result.result.value;
    if (!data || !data.startsWith('data:image/png')) { console.error('FAIL', n, JSON.stringify(r).slice(0, 300)); continue; }
    const buf = Buffer.from(data.split(',')[1], 'base64');
    const f = path.join(OUT, n + '.png');
    fs.writeFileSync(f, buf);
    console.log('OK', n, (buf.length / 1024).toFixed(0) + 'KB', (Date.now() - t0) + 'ms', '->', f);
  }
  ws.close(); chrome.kill();
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
