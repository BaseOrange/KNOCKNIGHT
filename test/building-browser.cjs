/* 浏览器回归：建筑分区、楼层切换、楼层迁移与容量展示 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778812';
const PORT = 9371;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knbuilding',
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

  /* 存档：第 9 夜晨间、金币足够、初始单层、两名一层住户 */
  await js(`(()=>{
    const s = KN.createRun(778812);
    s.phase = 'settle';
    s.night = 9;
    s.gold = 500;
    s.food = 40;
    s.building = { unlocked: 1, current: 1 };
    s.house.humans = [
      { id: 'h1', name: '室友·小周', tag: '本屋住户', loyalty: 100, assignment: 'idle', level: 1, profession: '住户', trait: '熟悉屋况', specialty: '', room: 'main', floor: 1 },
      { id: 'h2', name: '投奔者·阿岚', tag: '投奔者', loyalty: 80, assignment: 'idle', level: 1, profession: '护理', trait: '勤快', specialty: 'clinic', room: 'common', floor: 1 }
    ];
    s.settle = { night: 9, sheltered: 0, killed: 0, wrong: 0, gold: 10, food: -2, humans: 2, correctRate: 1, events: [], jobGold: 0, jobFood: 0, yields: [] };
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('继续存档进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);

  check('工棚出现建筑分区', (await txt('#shop-list')).includes('建筑'));
  check('建筑分区显示当前楼层与容量', (await txt('#shop-list')).includes('已开放 1/3 层') && (await txt('#shop-list')).includes('每层 4 床位') && (await txt('#shop-list')).includes('总容量 4 人'), await txt('#shop-list'));
  check('二层初始锁定提示', (await txt('#shop-list')).includes('第 10 夜解锁二层'));
  check('未解锁楼层不可切换', await js(`!document.querySelector('[data-floor-switch="2"]')`) === true);

  await js(`document.querySelector('#shop-list [data-buy="floor"]').click()`);
  await sleep(450);
  const afterUpgrade = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1'))`);
  check('点击解锁二层成功', afterUpgrade && afterUpgrade.building.unlocked === 2 && afterUpgrade.gold === 380, afterUpgrade && `${afterUpgrade.building.unlocked}/${afterUpgrade.gold}`);
  check('解锁后升到当前二层', (await txt('#shop-list')).includes('当前层 0/4 人') && (await txt('#shop-list')).includes('已开放 2/3 层'));
  check('解锁后显示楼层切换按钮', await js(`document.querySelectorAll('[data-floor-switch]').length`) === 1);
  check('解锁后总容量提升为 8', (await txt('#shop-list')).includes('总容量 8 人'));

  await js(`document.querySelector('[data-floor-switch="1"]').click()`);
  await sleep(400);
  check('切换回一层成功', (await txt('#shop-list')).includes('当前层 2/4 人'), await txt('#shop-list'));
  check('二层住户为 0', await js(`KN.buildingSummary(JSON.parse(localStorage.getItem('knocknight.save.v1'))).floors.find(f=>f.floor===2).humans`) === 0);

  await js(`document.querySelector('#shop-list [data-floor-switch="2"]').click()`);
  await sleep(400);
  check('切换到二层成功', (await txt('#shop-list')).includes('当前层 0/4 人'));

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-building-shop.png', Buffer.from(r.result.data, 'base64'));
  });

  await js(`document.querySelector('#resident-list-dawn [data-human="h1"]').click()`);
  await sleep(350);
  check('住户弹层出现楼层安排', (await txt('#resident-modal')).includes('楼层安排'));
  check('住户弹层楼层按钮 2 个', await js(`document.querySelectorAll('#rm-floor-buttons [data-floor-move]').length`) === 2);
  check('当前住户在一层', (await txt('#rm-floor-state')).includes('一层'), await txt('#rm-floor-state'));
  await js(`document.querySelector('#rm-floor-buttons [data-floor="2"]').click()`);
  await sleep(450);
  check('住户迁移到二层后状态更新', (await txt('#rm-floor-state')).includes('二层'), await txt('#rm-floor-state'));
  check('迁移后住户列表标注二层', (await txt('#resident-list-dawn [data-human="h1"]')).includes('二层'), await txt('#resident-list-dawn [data-human="h1"]'));
  const movedSave = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1'))`);
  check('迁移已写入存档', movedSave.house.humans.find(h => h.id === 'h1').floor === 2 && movedSave.house.humans.find(h => h.id === 'h2').floor === 1);
  check('二层当前人数更新', (await txt('#shop-list')).includes('当前层 1/4 人'), await txt('#shop-list'));

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-building.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('rm-close').click()`);
  await sleep(300);

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
