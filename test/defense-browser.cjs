/* 浏览器回归：战斗区域商店、炮塔 UI、战斗值守岗位与晨间炮塔迎击展示 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778899';
const PORT = 9358;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/kndefense',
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

  /* 构造晨间存档：战斗区域已建，金币充足，停在第 10 夜结算 */
  await js(`(()=>{
    const s = KN.createRun(778899);
    s.phase = 'settle';
    s.night = 10;
    s.gold = 1000;
    s.food = 30;
    s.facilities = { kitchen: true, workshop: true, lighting: true, radio: true, clinic: true, combat: true };
    s.turrets = [];
    s.settle = {
      night: 10, sheltered: 1, killed: 0, wrong: 0, gold: 10, food: -1,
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

  /* 工棚：战斗区域已购买，炮塔分区与建造按钮出现 */
  const combatOwned = await js(`(()=>{const e=[...document.querySelectorAll('#shop-list .shop-item')].find(x=>x.textContent.includes('战斗区域')); return !!e && e.classList.contains('owned');})()`);
  check('战斗区域显示为已建', combatOwned === true);
  check('炮塔分区标题出现', (await txt('#shop-list')).includes('炮塔'));
  const buildReady = await js(`(()=>{const e=document.querySelector('#shop-list [data-buy="turret"]'); return !!e;})()`);
  check('可购买基础弓箭塔', buildReady === true);
  const beforeGold = Number(await txt('#shop-gold'));
  await js(`document.querySelector('#shop-list [data-buy="turret"]').click()`);
  await sleep(400);
  const afterGold = Number(await txt('#shop-gold'));
  const turretCount = await js(`(()=>{try{return JSON.parse(localStorage.getItem('knocknight.save.v1')).turrets.length}catch(e){return -1}})()`);
  check('点击建造扣除金币并新增炮塔', afterGold === beforeGold - 60 && turretCount === 1, `${beforeGold}→${afterGold}, n=${turretCount}`);
  check('升级按钮出现', (await js(`!!document.querySelector('#shop-list [data-buy="turret_upgrade"]')`)) === true);
  check('炮塔箭矢条目出现（满弹标已满）', (await txt('#shop-list')).includes('炮塔箭矢') && (await txt('#shop-list')).includes('箭矢已满'));
  const lvl0 = await js(`(()=>{try{return JSON.parse(localStorage.getItem('knocknight.save.v1')).turrets[0].level}catch(e){return -1}})()`);
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  const lvl1 = await js(`(()=>{try{return JSON.parse(localStorage.getItem('knocknight.save.v1')).turrets[0].level}catch(e){return -1}})()`);
  check('点击升级后炮塔等级提升', lvl0 === 1 && lvl1 === 2, `${lvl0}→${lvl1}`);
  const shopText = await txt('#shop-list');
  check('炮塔商店说明包含维护与伤害信息', shopText.includes('维护') && shopText.includes('5 伤害'));

  /* 住户弹层：战斗值守岗位可分配 */
  await js(`document.querySelector('#resident-list-dawn [data-human]').click()`);
  await sleep(400);
  const combatEnabled = await js(`document.querySelector('#rm-job-buttons [data-job="combat"]').disabled === false`);
  check('已建战斗区域时战斗值守可用', combatEnabled === true);
  await js(`document.querySelector('#rm-job-buttons [data-job="combat"]').click()`);
  await sleep(300);
  check('分配战斗值守后弹层更新', (await txt('#rm-job-state')).includes('战斗值守'), await txt('#rm-job-state'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-defense-modal.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('rm-close').click()`);
  await sleep(300);

  /* 制造一场真实的夜战迎击，并用存档进入晨间查看战斗日志与结算行 */
  await js(`(()=>{
    const s = KN.createRun(778899);
    s.phase = 'settle';
    s.night = 10;
    s.gold = 900;
    s.food = 30;
    s.facilities = { kitchen: true, workshop: true, lighting: true, radio: true, clinic: true, combat: true };
    s.turrets = [{ id: 't1', level: 1, ammo: 9 }, { id: 't2', level: 1, ammo: 9 }];
    s.house.impostors = 2;
    s.door.hp = 1;
    s.nightSheltered = 1;
    KN.finishNight(s);
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('夜战后进入晨间结算', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const lines = await txt('#dawn-lines');
  const events = await txt('#dawn-events');
  check('晨间左侧显示炮塔迎击结算', lines.includes('炮塔迎击') && lines.includes('击退 2 个'), lines.slice(0, 160));
  check('晨间事件显示炮塔开火文本', events.includes('炮塔开火了') && events.includes('门已经碎了'), events.slice(0, 160));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-defense-dawn.png', Buffer.from(r.result.data, 'base64'));
  });
  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
