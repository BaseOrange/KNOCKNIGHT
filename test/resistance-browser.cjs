/* M7 第三切片浏览器回归：反抗军接触、收音机安装/收听、车队结算与下夜观察 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=328';
const PORT = 9393;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knresistance',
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
  if (!targets || !targets.length) throw new Error('Chrome CDP target not ready');
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const exceptions = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.text + ' ' + ((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || ''));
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
    await sleep(550);
  };
  const settleStub = (night) => `({night:${night},sheltered:0,killed:0,wrong:0,gold:0,killGold:0,jobGold:0,jobFood:0,yields:[],food:-1,foodLeft:100,humans:1,imps:0,correctRate:1,events:[],battle:null,expedition:null,entity:null,rooms:null,nightLoss:0,killBoard:s.killBoard,over:null})`;

  /* ---------- 第 9 夜晨间：接触 → 安装收音机 → 收听 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(328);
    s.phase='settle'; s.night=9; s.gold=100; s.food=20; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.facilities.radio=false; s.killBoard=null;
    s.settle=${settleStub(9)};
    return s;
  })()`);

  check('继续存档进入第 9 夜晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const contact = await txt('#dawn-resistance');
  check('晨间出现反抗军接触面板', contact.includes('反抗军 · 门缝试探') && contact.includes('迷彩裤男人') && contact.includes('9527'));
  check('接触面板提供 3 个回应按钮', await js(`document.querySelectorAll('#dawn-resistance [data-res-act]').length`) === 3 && await js(`!!document.querySelector('[data-res-act="listen"]') && !!document.querySelector('[data-res-act="join"]') && !!document.querySelector('[data-res-act="refuse"]')`) === true);
  check('接触按钮带选项提示', contact.includes('声望 +1') && contact.includes('食物 +1') && contact.includes('声望 +2'));

  await js(`document.getElementById('dawn-resistance').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-resistance-contact.png');

  const foodBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).food`);
  await js(`document.querySelector('[data-res-act="join"]').click()`);
  await sleep(220);
  const radio = await txt('#dawn-resistance');
  check('选择入伙后食物 +1 并更新 HUD', await js(`Number(document.getElementById('hud-food').textContent)`) === foodBefore + 1);
  check('接触完成后切换为收音机面板', radio.includes('反抗军电台 · 频道 9527') && radio.includes('尚未安装收音机') && await js(`document.querySelectorAll('#dawn-resistance [data-res-act]').length`) === 1);
  check('收音机面板保留此前接触摘要', radio.includes('此前接触') && radio.includes('答应入伙') && radio.includes('食物 +1'));
  check('未安装时提供安装按钮并标明 60 金币', await js(`!!document.querySelector('#dawn-resistance [data-res-act="install"]') && document.querySelector('#dawn-resistance [data-res-act="install"]').textContent.includes('60')`) === true);

  const goldBefore = await js(`Number(document.getElementById('hud-gold').textContent)`);
  await js(`document.querySelector('[data-res-act="install"]').click()`);
  await sleep(220);
  check('安装收音机扣除 60 金币并更新 HUD/商店', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBefore - 60 && await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore - 60);
  const installed = await txt('#dawn-resistance');
  check('安装后显示可收听与 listen 按钮', installed.includes('可收听') && installed.includes('等待收听') && await js(`!!document.querySelector('#dawn-resistance [data-res-act="listen"]')`) === true);
  const savedAfterInstall = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).facilities.radio`);
  check('收音机设施已写入存档', savedAfterInstall === true);

  await js(`document.querySelector('[data-res-act="listen"]').click()`);
  await sleep(220);
  const listened = await txt('#dawn-resistance');
  check('收听后面板显示今夜已收听与 buff 就绪', listened.includes('今夜已收听') && listened.includes('下夜初始观察 +1 已就绪') && await js(`document.querySelectorAll('#dawn-resistance [data-res-act]').length`) === 0);
  check('收听提示下夜初始观察 +1', await js(`document.querySelector('#toast').textContent.includes('下夜初始观察 +1')`) === true);
  const savedAfterListen = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).resistance`);
  check('收听结果写入存档（buff / 次数 / 立场）', savedAfterListen && savedAfterListen.buff === true && savedAfterListen.radioHeard === 1 && savedAfterListen.stance === 'ally');
  await shot('m7-resistance-radio.png');

  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(650);
  const nextSave = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1'))`);
  check('进入下一夜后反抗军观察 +1 生效', nextSave && nextSave.night === 10 && nextSave.alert === 4 && nextSave.resistanceAlertBonus === 1);
  check('入夜消耗反抗军 buff 且面板关闭', nextSave && nextSave.resistance.buff === false && await js(`document.getElementById('dawn-resistance').textContent === ''`) === true);

  /* ---------- 第 12 夜晨间：车队抵达与立场加成 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(329);
    s.phase='settle'; s.night=12; s.gold=100; s.food=20; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.resistance = Object.assign({}, s.resistance, {
      stage:1, stance:'ally',
      contact:{resolved:true,night:9,action:'join',label:'答应入伙（仍不开门）',stance:'ally',text:'你隔着门答应先听他们怎么说。',deltaText:'食物 +1'}
    });
    s.settle=${settleStub(12)};
    return s;
  })()`);

  const convoy = await txt('#dawn-resistance');
  check('第 12 夜出现反抗军车队面板', convoy.includes('反抗军车队抵达 C 区') && convoy.includes('待表态') && await js(`document.querySelectorAll('#dawn-resistance [data-res-act]').length`) === 3);
  check('车队面板提供合作/保持距离/上报三选项', await js(`!!document.querySelector('[data-res-act="ally"]') && !!document.querySelector('[data-res-act="neutral"]') && !!document.querySelector('[data-res-act="report"]')`) === true && convoy.includes('若先前答应入伙，金币再 +5'));
  await js(`document.getElementById('dawn-resistance').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-resistance-convoy.png');

  const goldBeforeConvoy = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).gold`);
  const repBeforeConvoy = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('[data-res-act="ally"]').click()`);
  await sleep(220);
  check('车队合作按倾向反抗军立场结算金币 +17', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBeforeConvoy + 17 && await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBeforeConvoy + 17);
  check('车队合作结算声望 +3', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBeforeConvoy + 3);
  check('车队结算后提示包含金币与声望增量', await js(`document.querySelector('#toast').textContent.includes('金币 +17') && document.querySelector('#toast').textContent.includes('声望 +3')`) === true);
  const afterConvoy = await txt('#dawn-resistance');
  check('车队处理后回到电台并展示车队处置摘要', afterConvoy.includes('反抗军电台') && afterConvoy.includes('车队处置') && afterConvoy.includes('与反抗军合作清剿') && afterConvoy.includes('金币 +17'));
  const savedConvoy = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).resistance`);
  check('车队结果写入存档', savedConvoy && savedConvoy.stage === 3 && savedConvoy.convoy && savedConvoy.convoy.resolved === true && savedConvoy.convoy.outcome === 'ally' && savedConvoy.log.length === 1);
  await shot('m7-resistance-convoy-done.png');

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
