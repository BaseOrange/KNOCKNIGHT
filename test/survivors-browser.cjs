/* 浏览器回归：晨间投奔者招募、通用住户弹层、岗位按钮 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=445566';
const PORT = 9357;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knsurv',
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

  /* 构造一份停在晨间的存档：金币充足、只有厨房未建 */
  await js(`(()=>{
    const s = KN.createRun(445566);
    s.phase = 'settle';
    s.night = 1;
    s.gold = 120;
    s.food = 24;
    s.facilities = { kitchen: false, lighting: true, radio: false, clinic: false, workshop: true };
    s.settle = {
      night: 1, sheltered: 1, killed: 0, wrong: 0, gold: 10, food: -1,
      humans: s.house.humans.length, correctRate: 1, events: [],
      jobGold: 0, jobFood: 0, yields: []
    };
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('继续存档进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);

  /* 晨间商店：投奔者分区与禁用状态 */
  const recruitCount = await js(`document.querySelectorAll('#shop-list .shop-item.recruit').length`);
  check('商店显示 3 名投奔者', recruitCount === 3, recruitCount);
  check('投奔者分区标题', (await txt('#shop-list')).includes('投奔者'));
  const firstRecruitReady = await js(`(()=>{
    const el = document.querySelector('#shop-list .shop-item.recruit');
    return !!el && el.hasAttribute('data-recruit') && !el.classList.contains('locked');
  })()`);
  check('金币充足时投奔者可招募', firstRecruitReady === true);
  const beforeGold = Number(await txt('#shop-gold'));
  const beforeResidents = await js(`document.querySelectorAll('#resident-list-dawn [data-human]').length`);
  await js(`document.getElementById('shop-list').querySelector('.shop-item.recruit').click()`);
  await sleep(500);
  const afterGold = Number(await txt('#shop-gold'));
  const afterResidents = await js(`document.querySelectorAll('#resident-list-dawn [data-human]').length`);
  check('点击投奔者扣除金币并新增住户', afterGold < beforeGold && afterResidents === beforeResidents + 1, `${beforeGold}→${afterGold}, ${beforeResidents}→${afterResidents}`);
  const recruitOwned = await js(`document.querySelector('#shop-list .shop-item.recruit').classList.contains('owned')`);
  check('已招募候选标为已收留', recruitOwned === true);

  /* 通用住户弹层与岗位按钮 */
  await js(`document.querySelector('#resident-list-dawn [data-human]').click()`);
  await sleep(400);
  check('点击通用住户打开弹层', await js(`document.getElementById('resident-modal').classList.contains('on')`) === true);
  check('通用住户弹层显示待命状态', (await txt('#rm-job-state')).includes('待命'), await txt('#rm-job-state'));
  const jobCount = await js(`document.querySelectorAll('#rm-job-buttons .rm-job-btn').length`);
  check('岗位按钮共 8 个（含观察与探索）', jobCount === 8, jobCount);
  const kitchenDisabled = await js(`document.querySelector('#rm-job-buttons [data-job="kitchen"]').disabled`);
  const combatDisabled = await js(`document.querySelector('#rm-job-buttons [data-job="combat"]').disabled`);
  const guardEnabled = await js(`document.querySelector('#rm-job-buttons [data-job="guard"]').disabled === false`);
  const craftEnabled = await js(`document.querySelector('#rm-job-buttons [data-job="craft"]').disabled === false`);
  const scoutEnabled = await js(`document.querySelector('#rm-job-buttons [data-job="scout"]').disabled === false`);
  const exploreEnabled = await js(`document.querySelector('#rm-job-buttons [data-job="explore"]').disabled === false`);
  check('缺厨房时帮厨禁用', kitchenDisabled === true);
  check('未建战斗区域时战斗值守禁用', combatDisabled === true);
  check('守夜与工匠岗位可用', guardEnabled && craftEnabled);
  check('照明与工匠房解锁观察/探索岗位', scoutEnabled && exploreEnabled);
  await js(`document.querySelector('#rm-job-buttons [data-job="guard"]').click()`);
  await sleep(300);
  check('分配守夜后弹层更新', (await txt('#rm-job-state')).includes('守夜'), await txt('#rm-job-state'));
  const guardActive = await js(`document.querySelector('#rm-job-buttons [data-job="guard"]').classList.contains('active')`);
  check('守夜按钮高亮', guardActive === true);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-modal.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('rm-close').click()`);
  await sleep(300);
  check('弹层可关闭', await js(`document.getElementById('resident-modal').classList.contains('on')`) === false);
  const residentText = await txt('#resident-list-dawn');
  check('住户列表显示岗位', residentText.includes('守夜'), residentText.slice(0, 100));

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-dawn.png', Buffer.from(r.result.data, 'base64'));
  });
  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
