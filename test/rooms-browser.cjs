/* 浏览器回归：住户弹层房间安排、重要房间解锁与保护提示 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=445567';
const PORT = 9358;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knrooms',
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
  await sleep(900);
  const js = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 200));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object' && typeof window.KNDATA === 'object'`)) break; await sleep(200); }

  /* 存档：晨间、门 Lv.5、3 名住户 */
  await js(`(()=>{
    const s = KN.createRun(445567);
    s.phase = 'settle';
    s.night = 10;
    s.gold = 300;
    s.food = 40;
    s.door = { level: 5, hp: 60, max: 60 };
    s.house.humans = [
      { id: 'h1', name: '室友·小周', tag: '本屋住户', loyalty: 100, assignment: 'idle', level: 1, profession: '住户', trait: '熟悉屋况', specialty: '', room: 'main' },
      { id: 'h2', name: '投奔者·阿岚', tag: '投奔者', loyalty: 80, assignment: 'idle', level: 1, profession: '护理', trait: '勤快', specialty: 'clinic', room: 'main' },
      { id: 'h3', name: '投奔者·老魏', tag: '投奔者', loyalty: 70, assignment: 'idle', level: 1, profession: '工匠', trait: '寡言', specialty: '', room: 'common' }
    ];
    s.settle = { night: 10, sheltered: 0, killed: 0, wrong: 0, gold: 10, food: -3, humans: 3, correctRate: 1, events: [], jobGold: 0, jobFood: 0, yields: [] };
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('继续存档进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);

  await js(`document.querySelector('#resident-list-dawn [data-human="h1"]').click()`);
  await sleep(400);
  check('打开住户弹层', await js(`document.getElementById('resident-modal').classList.contains('on')`) === true);
  check('弹层显示房间分区', (await txt('#resident-modal')).includes('房间安排'));
  const roomCount = await js(`document.querySelectorAll('#rm-room-buttons .rm-job-btn').length`);
  check('房间按钮 4 个', roomCount === 4, roomCount);
  check('门 Lv.5 时重要房间可点', await js(`document.querySelector('#rm-room-buttons [data-room="r1"]').disabled`) === false );
  check('当前在主宿舍', (await txt('#rm-room-state')).includes('主宿舍'), await txt('#rm-room-state'));

  await js(`document.querySelector('#rm-room-buttons [data-room="r1"]').click()`);
  await sleep(350);
  check('分配到重要房间 A 后状态更新', (await txt('#rm-room-state')).includes('重要房间 A'), await txt('#rm-room-state'));
  check('分配后按钮高亮', await js(`document.querySelector('#rm-room-buttons [data-room="r1"]').classList.contains('active')`) === true);
  check('提示显示受保护人数', /已保护/.test(await txt('#rm-room-hint')), await txt('#rm-room-hint'));

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-rooms.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('rm-close').click()`);
  await sleep(300);
  check('弹层可关闭', await js(`document.getElementById('resident-modal').classList.contains('on')`) === false);

  /* 门 Lv.1：重要房间禁用 */
  await js(`(()=>{
    const s = JSON.parse(localStorage.getItem('knocknight.save.v1'));
    s.door.level = 1;
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  await js(`document.querySelector('#resident-list-dawn [data-human="h1"]').click()`);
  await sleep(400);
  check('门 Lv.1 时重要房间按钮禁用', await js(`document.querySelector('#rm-room-buttons [data-room="r1"]').disabled`) === true);
  check('门 Lv.1 提示未生效', /升到 Lv\.5/.test(await txt('#rm-room-hint')), await txt('#rm-room-hint'));

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
