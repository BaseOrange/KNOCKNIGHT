/* M7 浏览器回归：晨间房主群面板、禁言/解禁、筛选、回应与资源变化 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=321';
const PORT = 9384;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knowner',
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
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);
  const waitApp = async () => { for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object' && typeof window.KNDATA === 'object'`)) break; await sleep(200); } };
  await waitApp();

  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/' + name, Buffer.from(r.result.data, 'base64'));
  };
  const saveState = async expr => {
    await js(`(()=>{ const s = ${expr}; localStorage.setItem('knocknight.save.v1', JSON.stringify(s)); location.reload(); })()`);
    await sleep(850); await waitApp();
    await js(`document.getElementById('btn-continue').click()`);
    await sleep(500);
  };
  const settleStub = (night) => `({night:${night},sheltered:0,killed:0,wrong:0,gold:2,killGold:0,jobGold:0,jobFood:0,yields:[],food:-1,foodLeft:100,humans:1,imps:0,correctRate:1,events:[],battle:null,expedition:null,entity:null,rooms:null,nightLoss:0,killBoard:s.killBoard,over:null})`;

  /* ---------- 第 3 夜晨间：解禁、事件流、筛选、回应 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(321);
    s.phase='settle'; s.night=3; s.gold=100; s.food=100; s.reputation=50;
    s.killBoard={area:'C区',night:3,rows:[{rank:1,name:'林川（你）',room:'404',kills:6,you:true}]};
    KN.ownerGroupInfo(s);
    s.settle=${settleStub(3)};
    return s;
  })()`);

  check('继续存档进入第 3 夜晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const panel = await txt('#dawn-owner-group');
  check('晨间出现房主群面板', !!panel && panel.includes('C区房主群'));
  check('显示已解禁与情报提示', panel.includes('已解禁') && panel.includes('每条消息只能回应一次'));
  check('显示 6 个筛选项', await js(`document.querySelectorAll('#dawn-owner-group .group-chip').length`) === 6);
  check('展示 3 条官方消息与 4 条池消息', await js(`document.querySelectorAll('#dawn-owner-group .group-msg').length`) === 7 && panel.includes('群公告') && panel.includes('击杀榜'));
  check('消息包含互动按钮与时间', await js(`document.querySelectorAll('#dawn-owner-group .group-act').length`) >= 4 && panel.includes('07:'));
  check('官方榜单消息包含玩家名与区域', panel.includes('林川（你）') && panel.includes('C区最新击杀榜'));
  check('官方公告没有回应按钮', await js(`!document.querySelector('[data-group-msg="g3-unlock"]') && !document.querySelector('[data-group-msg="g3-board"]')`) === true);

  await js(`document.getElementById('dawn-owner-group').scrollIntoView({block:'start'})`);
  await sleep(120);
  await shot('m7-owner-group.png');

  const repBefore = await js(`Number(document.getElementById('hud-rep').textContent)`);
  await js(`document.querySelector('[data-group-msg="g3-door502"][data-group-act="warn"]').click()`);
  await sleep(200);
  check('点击回应后声望增加', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore + 2);
  check('回应区域显示角色回复与收益', await js(`(()=>{const m=[...document.querySelectorAll('#dawn-owner-group .group-msg')].find(x=>x.textContent.includes('502 的住户'));return !!m && m.textContent.includes('你的回应') && m.textContent.includes('赵铁柱') && m.textContent.includes('声望 +2') && m.textContent.includes('情报 +1');})()`) === true);
  check('回应后该消息不再有按钮', await js(`!document.querySelector('[data-group-msg="g3-door502"]') && document.querySelector('#dawn-owner-group .group-head').textContent.includes('待转化观察 +1')`) === true);
  const saved = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).ownerGroup`);
  check('回应结果写入本地存档', saved && saved.actions === 1 && saved.resolved && saved.resolved['g3-door502'] && saved.resolved['g3-door502'].actionId === 'warn' && saved.intel === 1);

  await js(`document.querySelector('[data-group-filter="bait"]').click()`);
  await sleep(120);
  check('筛选钓鱼后只显示钓鱼消息', await js(`document.querySelectorAll('#dawn-owner-group .group-msg').length`) === 1 && await js(`document.querySelector('#dawn-owner-group .group-msg').classList.contains('bait')`) === true && await js(`document.getElementById('group-feed').textContent.includes('消毒片')`) === true);
  check('钓鱼筛选按钮高亮', await js(`document.querySelector('[data-group-filter="bait"]').classList.contains('active')`) === true);

  const goldBefore = await js(`Number(document.getElementById('hud-gold').textContent)`);
  await js(`document.querySelector('[data-group-msg="g3-sanitizer"][data-group-act="buy"]').click()`);
  await sleep(200);
  check('购买分支扣除 12 金币并更新 HUD', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBefore - 12 && await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore - 12);
  check('购买消息显示已回应结果', await js(`document.querySelector('#dawn-owner-group .group-msg').textContent.includes('你的回应：转 12 金币买一盒')`) === true);
  check('购买后该消息按钮消失', await js(`!document.querySelector('[data-group-msg="g3-sanitizer"]')`) === true);

  await js(`document.querySelector('[data-group-filter="all"]').click()`);
  await sleep(120);
  await shot('m7-owner-group-acted.png');
  check('全部筛选恢复 7 条消息', await js(`document.querySelectorAll('#dawn-owner-group .group-msg').length`) === 7);

  /* ---------- 第 1 夜：禁言只读与旧存档字段缺失 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(11);
    s.phase='settle'; s.night=1; s.gold=20; s.food=20;
    s.killBoard=null;
    delete s.ownerGroup;
    s.settle=${settleStub(1)};
    return s;
  })()`);
  const lockPanel = await txt('#dawn-owner-group');
  check('旧存档缺 ownerGroup 时仍进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  check('第 1 夜显示禁言状态并生成公告', lockPanel.includes('禁言中') && lockPanel.includes('第 3 夜结算后解除禁言') && lockPanel.includes('房主群仍处于禁言期'));
  check('禁言期展示 5 条只读消息', await js(`document.querySelectorAll('#dawn-owner-group .group-msg').length`) === 5);
  check('禁言期不渲染任何回应按钮', await js(`document.querySelectorAll('#dawn-owner-group .group-act').length`) === 0);
  check('禁言期提示只能翻看', lockPanel.includes('现在只能翻看公告'));

  check('浏览器全程无未捕获异常', exceptions.length === 0, exceptions.join(' | '));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} PASS`);
  ws.close();
  chrome.kill('SIGKILL');
  process.exit(pass === results.length ? 0 : 1);
})().catch(err => {
  console.error(err);
  try { chrome.kill('SIGKILL'); } catch (e) {}
  process.exit(1);
});
