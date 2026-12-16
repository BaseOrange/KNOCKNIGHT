/* 浏览器回归：探照灯设施与五级炮塔升级链 UI、购买、锁定与晨间探照灯结算 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=998877';
const PORT = 9361;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/kndefensechain',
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
  const ready = async () => {
    for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object' && typeof window.KNDATA === 'object'`)) break; await sleep(200); }
  };
  const save = async key => js(`(()=>{try{return JSON.parse(localStorage.getItem('knocknight.save.v1'))[${JSON.stringify(key)}]}catch(e){return undefined}})()`);
  const loadState = async (setup) => {
    await js(`(()=>{
      const s = KN.createRun(998877);
      s.phase = 'settle';
      s.food = 30;
      s.settle = { night: s.night, sheltered: 0, killed: 0, wrong: 0, gold: 0, food: 0, humans: s.house.humans.length, correctRate: 1, events: [], jobGold: 0, jobFood: 0, yields: [] };
      ${setup}
      s.settle.night = s.night;
      s.settle.humans = s.house.humans.length;
      localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
      location.reload();
    })()`);
    await sleep(900);
    await ready();
    await js(`document.getElementById('btn-continue').click()`);
    await sleep(500);
  };
  const shopItem = async label => js(`(()=>{const e=[...document.querySelectorAll('#shop-list .shop-item')].find(x=>x.textContent.includes(${JSON.stringify(label)})); return e ? {cls:e.className,text:e.textContent,click:!!e.getAttribute('data-buy')} : null;})()`);
  const screenshot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/' + name, Buffer.from(r.result.data, 'base64'));
  };

  await ready();

  /* 1. 探照灯在第 8 夜前锁定显示 */
  await loadState(`s.night = 5; s.gold = 1000; s.facilities = { kitchen:true, workshop:true, lighting:true, radio:true, clinic:true, combat:true, searchlight:false }; s.turrets = [{ id:'t1', level:1, ammo:9 }]; s.turretNextId = 2;`);
  let item = await shopItem('探照灯');
  check('第 7 夜探照灯显示锁定与解锁夜晚', !!item && item.cls.includes('locked') && item.text.includes('第 8 夜解锁') && !item.click, item && item.text.replace(/\s+/g, ' ').slice(0, 90));
  await screenshot('m5-chain-searchlight-locked.png');

  /* 2. 第 10 夜购买探照灯并升级步枪炮塔 */
  await loadState(`s.night = 9; s.gold = 2000; s.facilities = { kitchen:true, workshop:true, lighting:true, radio:true, clinic:true, combat:true, searchlight:false }; s.turrets = [{ id:'t1', level:2, ammo:12 }, { id:'t2', level:2, ammo:12 }]; s.turretNextId = 3;`);
  item = await shopItem('探照灯');
  check('第 10 夜探照灯可购买并显示 90 金', !!item && item.click && item.text.includes('90 金') && item.text.includes('+2'), item && item.text.replace(/\s+/g, ' ').slice(0, 100));
  await js(`document.querySelector('#shop-list [data-buy="searchlight"]').click()`);
  await sleep(400);
  check('点击购买探照灯后存档生效并扣 90 金', (await save('facilities')).searchlight === true && (await save('gold')) === 1910);
  item = await shopItem('探照灯');
  check('购买探照灯后显示已有', !!item && item.cls.includes('owned') && item.text.includes('已有'));

  let text = await txt('#shop-list');
  check('第 10 夜升级按钮指向步枪炮塔', text.includes('升级步枪炮塔') && text.includes('120 金'), text.match(/升级步枪炮塔[^]*?金/)?.[0]?.slice(0, 60));
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  let t1 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).turrets[0]`);
  check('第一座升级为步枪炮塔并补到 24 弹药', t1.level === 3 && t1.ammo === 24, JSON.stringify(t1));
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  let t2 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).turrets[1]`);
  check('第二座也升级为步枪炮塔', t2.level === 3 && t2.ammo === 24 && (await save('gold')) === 1670, JSON.stringify(t2));
  item = await shopItem('升级机枪炮塔');
  check('两座步枪炮塔后下一升级锁定机枪炮塔（第 16 夜）', !!item && item.cls.includes('locked') && item.text.includes('第 16 夜解锁') && !item.click, item && item.text.replace(/\s+/g, ' ').slice(0, 100));
  text = await txt('#shop-list');
  check('炮塔分区显示两座步枪炮塔', text.includes('步枪炮塔、步枪炮塔'));
  await screenshot('m5-chain-rifle.png');

  /* 3. 第 16 夜升级机枪炮塔 */
  await loadState(`s.night = 15; s.gold = 2000; s.facilities = { kitchen:true, workshop:true, lighting:true, radio:true, clinic:true, combat:true, searchlight:true }; s.turrets = [{ id:'t1', level:3, ammo:24 }, { id:'t2', level:3, ammo:24 }]; s.turretNextId = 3;`);
  item = await shopItem('升级机枪炮塔');
  check('第 16 夜升级按钮指向机枪炮塔（220 金）', !!item && item.click && item.text.includes('220 金') && !item.cls.includes('locked'), item && item.text.replace(/\s+/g, ' ').slice(0, 100));
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  let towers = await save('turrets');
  check('两座均升级为机枪炮塔并补到 72 弹药', towers[0].level === 4 && towers[1].level === 4 && towers[0].ammo === 72 && towers[1].ammo === 72 && (await save('gold')) === 1560, JSON.stringify(towers));
  text = await txt('#shop-list');
  check('炮塔分区显示两座机枪炮塔与 18 连发说明', text.includes('机枪炮塔、机枪炮塔') && text.includes('18 连发'));
  item = await shopItem('升级三星弓箭塔');
  check('下一升级锁定三星弓箭塔（第 24 夜）', !!item && item.cls.includes('locked') && item.text.includes('第 24 夜解锁') && !item.click, item && item.text.replace(/\s+/g, ' ').slice(0, 100));
  await screenshot('m5-chain-machinegun.png');

  /* 4. 第 24 夜升级三星弓箭塔并显示满级 */
  await loadState(`s.night = 23; s.gold = 2000; s.facilities = { kitchen:true, workshop:true, lighting:true, radio:true, clinic:true, combat:true, searchlight:true }; s.turrets = [{ id:'t1', level:4, ammo:72 }, { id:'t2', level:4, ammo:72 }]; s.turretNextId = 3;`);
  item = await shopItem('升级三星弓箭塔');
  check('第 24 夜升级按钮指向三星弓箭塔（320 金）', !!item && item.click && item.text.includes('320 金') && !item.cls.includes('locked'), item && item.text.replace(/\s+/g, ' ').slice(0, 100));
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  await js(`document.querySelector('#shop-list [data-buy="turret_upgrade"]').click()`);
  await sleep(400);
  towers = await save('turrets');
  check('两座均升级为三星弓箭塔并补到 50 弹药', towers[0].level === 5 && towers[1].level === 5 && towers[0].ammo === 50 && towers[1].ammo === 50 && (await save('gold')) === 1360, JSON.stringify(towers));
  text = await txt('#shop-list');
  check('满级后显示三星弓箭塔与炮塔已满级', text.includes('三星弓箭塔、三星弓箭塔') && text.includes('炮塔已满级') && !(await js(`!!document.querySelector('#shop-list [data-buy="turret_upgrade"]')`)));
  check('弹药包显示 12 发与弹药已满', text.includes('炮塔弹药 ×12') && text.includes('弹药已满'));
  await screenshot('m5-chain-max.png');

  /* 5. 晨间结算：探照灯增伤进入炮塔迎击日志 */
  await loadState(`
    s.night = 15; s.gold = 500;
    s.facilities = { kitchen:true, workshop:true, lighting:true, radio:true, clinic:true, combat:true, searchlight:true };
    s.turrets = [{ id:'t1', level:4, ammo:72 }, { id:'t2', level:4, ammo:72 }];
    s.turretNextId = 3;
    s.house.impostors = 2;
    s.door.max = 100; s.door.hp = 1; s.nightSheltered = 1;
    KN.finishNight(s);
  `);
  check('探照灯夜战后进入晨间结算', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const lines = await txt('#dawn-lines');
  const events = await txt('#dawn-events');
  check('晨间结算显示探照灯增伤', lines.includes('探照灯') && lines.includes('探照灯 +2/发') && lines.includes('击退 2 个'), lines.slice(0, 180));
  check('晨间事件显示探照灯撞门减伤与炮塔增伤', events.includes('探照灯扫过走廊') && events.includes('探照灯增伤 +2/发'), events.slice(0, 200));
  await screenshot('m5-chain-dawn.png');

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
