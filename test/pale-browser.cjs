/* M4 苍白男浏览器流程：存档恢复、暂停继续、30 秒倒计时、开门问答、进入第 3 夜 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778899';
const PORT = 9356;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knpale',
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
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 240));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);
  async function shot(path) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const data = r && r.result && r.result.data;
    if (data) fs.writeFileSync(path, Buffer.from(data, 'base64'));
  }
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }

  // 构造一个处于苍白男事件、倒计时 27 秒的已保存对局
  await js(`(()=>{const s=KN.createRun(778899);KN.startNight(s);KN.startNight(s);KN.beginPaleMan(s, Date.now());s.paleMan.running=false;s.paleMan.startedAt=null;s.paleMan.remainingMs=27000;localStorage.setItem('knocknight.save.v1',JSON.stringify(s));return s.phase})()`);
  await send('Page.reload');
  await sleep(900);
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);

  check('恢复进入苍白男遮罩', await js(`document.getElementById('pale-man').classList.contains('on')`) === true);
  check('遮罩标题为普通访客提示', (await txt('#pm-title')).includes('普通访客'), await txt('#pm-title'));
  check('遮罩立绘已加载', await js(`(()=>{const im=document.querySelector('.pale-art img');return !!im&&im.complete&&im.naturalWidth>0})()`) === true);
  const sec1 = parseFloat(await txt('#pm-seconds'));
  check('恢复后倒计时约 27 秒', sec1 > 25 && sec1 <= 27.2, sec1);
  await shot(OUT + '/m4-pale-countdown.png');
  await sleep(700);
  const sec2 = parseFloat(await txt('#pm-seconds'));
  check('倒计时持续递减', sec2 < sec1 - 0.3, sec1 + '→' + sec2);

  await js(`document.getElementById('pm-open').click()`);
  await sleep(400);
  check('开门后显示问题', (await txt('#pm-question')).includes('有除了您以外的人吗'), await txt('#pm-question'));
  check('开门后计时器隐藏', await js(`document.getElementById('pm-timer-wrap').classList.contains('hidden')`) === true);
  check('三个回答选项', await js(`document.querySelectorAll('#pm-options .pale-opt').length`) === 3);
  await shot(OUT + '/m4-pale-question.png');

  await js(`document.querySelector('[data-pm-answer="yes"]').click()`);
  await sleep(500);
  check('回答后有结果', await js(`!document.getElementById('pm-result').classList.contains('hidden')`) === true);
  check('如实回答安全离开', (await txt('#pm-result-title')).includes('答对了'), await txt('#pm-result-title'));
  check('结果标出下次第 4 夜', (await txt('#pm-result-lines')).includes('第 4 夜'), await txt('#pm-result-lines'));
  check('按钮为进入第 3 夜', (await txt('#pm-continue')) === '进入第 3 夜', await txt('#pm-continue'));
  await shot(OUT + '/m4-pale-result.png');

  await js(`document.getElementById('pm-continue').click()`);
  await sleep(700);
  check('离开事件后进入第 3 夜', await js(`document.getElementById('screen-night').classList.contains('active')`) === true);
  check('HUD 夜数为 3', (await txt('#hud-night')) === '3', await txt('#hud-night'));
  check('遮罩已关闭', await js(`!document.getElementById('pale-man').classList.contains('on')`) === true);

  // 暂停/离线恢复 + 超时路径
  await js(`(()=>{const s=KN.createRun(445566);KN.startNight(s);KN.startNight(s);KN.beginPaleMan(s, Date.now());s.paleMan.running=false;s.paleMan.startedAt=null;s.paleMan.remainingMs=4200;localStorage.setItem('knocknight.save.v1',JSON.stringify(s));location.reload();return 1})()`);
  await sleep(900);
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(1200);
  const beforeReload = parseFloat(await txt('#pm-seconds'));
  await send('Page.reload');
  await sleep(800);
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(400);
  const afterReload = parseFloat(await txt('#pm-seconds'));
  check('刷新期间倒计时暂停并恢复', afterReload > 1 && afterReload <= beforeReload + 0.6, beforeReload + 's→' + afterReload + 's');
  await shot(OUT + '/m4-pale-resumed.png');
  await sleep(3000);
  const timeoutTitle = await txt('#pm-result-title');
  check('超时后显示强行进入结果', timeoutTitle.includes('三十秒') || (await txt('#pm-result-title')).includes('没有在三十秒'), timeoutTitle);
  check('超时结果出现', await js(`!document.getElementById('pm-result').classList.contains('hidden')`) === true);
  await shot(OUT + '/m4-pale-timeout.png');

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
