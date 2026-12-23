/* M7 第四切片浏览器回归：燧明公社定名、议事、路线摘要与旧存档补全 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=330';
const PORT = 9394;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/kncommune',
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

  /* ---------- 第 10 夜晨间：旧存档补全 → 定名 → 挂牌 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(330);
    s.phase='settle'; s.night=10; s.gold=100; s.food=20; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    delete s.commune;
    s.settle=${settleStub(10)};
    return s;
  })()`);

  check('继续存档进入第 10 夜晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const founding = await txt('#dawn-commune');
  check('旧存档自动补全并出现燧明公社定名面板', founding.includes('燧明公社 · 定名') && founding.includes('赵斧烛') && founding.includes('李凡'));
  check('定名面板显示 3 个选项与人口提示', await js(`document.querySelectorAll('#dawn-commune [data-com-act]').length`) === 3 && founding.includes('声望 +3') && founding.includes('金币 +10') && founding.includes('不参与公社事务'));
  check('定名面板标注危险选项与平衡改编', await js(`!!document.querySelector('#dawn-commune [data-com-act="decline"].danger') && document.querySelector('#dawn-commune').textContent.includes('平衡改编')`) === true);
  await js(`document.getElementById('dawn-commune').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-commune-founding.png');

  const goldBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).gold`);
  const foodBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).food`);
  const repBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-commune [data-com-act="vassal"]').click()`);
  await sleep(240);
  check('收编安全屋结算金币 +10、食物 +2、声望 -2 并更新 HUD', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBefore + 10 && await js(`Number(document.getElementById('hud-food').textContent)`) === foodBefore + 2 && await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore - 2);
  check('商店金币同步更新', await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore + 10);
  const settled = await txt('#dawn-commune');
  check('挂牌后面板显示已挂牌与定名摘要', settled.includes('已挂牌') && settled.includes('明牌收编刘峰与田顾晨的安全屋') && settled.includes('金币 +10') && await js(`document.querySelectorAll('#dawn-commune [data-com-act]').length`) === 0);
  check('挂牌提示包含资源增量', await js(`document.querySelector('#toast').textContent.includes('金币 +10') && document.querySelector('#toast').textContent.includes('声望 -2')`) === true);
  const savedFounding = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).commune`);
  check('定名结果写入存档（path / founding / log）', savedFounding && savedFounding.path === 'vassal' && savedFounding.founding && savedFounding.founding.resolved === true && savedFounding.log.length === 1);
  await shot('m7-commune-founding-done.png');

  /* ---------- 第 13 夜晨间：宗主线议事 → 按户抽成 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(331);
    s.phase='settle'; s.night=13; s.gold=50; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.commune = {
      path:'vassal', fate:'', followup:null, log:[], lastEffectNight:0,
      founding:{resolved:true,night:10,action:'vassal',path:'vassal',label:'明牌收编刘峰与田顾晨的安全屋',text:'两人把安全屋备案推了过来。',delta:{gold:10,food:2,reputation:-2},deltaText:'金币 +10 · 食物 +2 · 声望 -2'}
    };
    s.settle=${settleStub(13)};
    return s;
  })()`);

  const followup = await txt('#dawn-commune');
  check('第 13 夜宗主线出现第一次议事面板', followup.includes('燧明公社 · 宗主分肉') && followup.includes('刘峰') && followup.includes('待定章程'));
  check('议事面板提供 3 个选项与每日收益提示', await js(`document.querySelectorAll('#dawn-commune [data-com-act]').length`) === 3 && followup.includes('此后每天声望 +1') && followup.includes('此后每天食物 +1') && followup.includes('此后每天金币 +1'));
  await js(`document.getElementById('dawn-commune').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-commune-followup.png');

  const goldBefore2 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).gold`);
  const foodBefore2 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).food`);
  const repBefore2 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-commune [data-com-act="levy"]').click()`);
  await sleep(240);
  check('按户抽成结算金币 +8、食物 +3、声望 -2 并更新 HUD', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBefore2 + 8 && await js(`Number(document.getElementById('hud-food').textContent)`) === foodBefore2 + 3 && await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore2 - 2);
  const after = await txt('#dawn-commune');
  check('议事后面板显示按户抽成路线与每日食物 +1', after.includes('按户抽成') && after.includes('每日食物 +1') && await js(`document.querySelectorAll('#dawn-commune [data-com-act]').length`) === 0);
  check('议事摘要保留定名与议事记录', after.includes('明牌收编刘峰与田顾晨的安全屋') && after.includes('按户抽成：粮食充公'));
  check('议事提示包含资源增量', await js(`document.querySelector('#toast').textContent.includes('金币 +8') && document.querySelector('#toast').textContent.includes('食物 +3') && document.querySelector('#toast').textContent.includes('声望 -2')`) === true);
  const savedFollowup = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).commune`);
  check('议事结果写入存档（fate / followup / log）', savedFollowup && savedFollowup.fate === 'levy' && savedFollowup.followup && savedFollowup.followup.resolved === true && savedFollowup.log.length === 1);
  await shot('m7-commune-followup-done.png');

  /* ---------- 拒绝挂牌：面板保留未挂牌状态 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(332);
    s.phase='settle'; s.night=10; s.gold=10; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    delete s.commune;
    s.settle=${settleStub(10)};
    return s;
  })()`);
  await js(`document.querySelector('#dawn-commune [data-com-act="decline"]').click()`);
  await sleep(240);
  const declined = await txt('#dawn-commune');
  check('拒绝挂牌显示未挂牌且不提供后续按钮', declined.includes('未挂牌') && declined.includes('404') && await js(`document.querySelectorAll('#dawn-commune [data-com-act]').length`) === 0);
  check('拒绝挂牌声望 +1', await js(`Number(document.getElementById('hud-rep').textContent)`) === 51);
  const savedDecline = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).commune`);
  check('拒绝挂牌写入存档且 fate 为 none', savedDecline && savedDecline.path === 'decline' && savedDecline.fate === 'none' && savedDecline.founding && savedDecline.founding.path === 'decline');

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
