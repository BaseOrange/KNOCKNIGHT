/* M7 第五切片浏览器回归：房主统一阵线首次来访、第二次会面、关系摘要与平等互助 buff */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=340';
const PORT = 9395;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knunitedfront',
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

  /* ---------- 第 15 夜晨间：旧存档补全 → 首次来访 → 闭门拒绝 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(340);
    s.phase='settle'; s.night=15; s.gold=100; s.food=20; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    delete s.unitedFront;
    s.settle=${settleStub(15)};
    return s;
  })()`);

  check('继续存档进入第 15 夜晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const contact = await txt('#dawn-united-front');
  check('旧存档自动补全并出现统一阵线首次来访面板', contact.includes('使者来访') && contact.includes('刘畅') && contact.includes('待回应'));
  check('首次来访提供 3 个选项与资源提示', await js(`document.querySelectorAll('#dawn-united-front [data-front-act]').length`) === 3 && contact.includes('声望 +2') && contact.includes('声望 +1'));
  check('首次来访选项排序与危险标记', await js(`Array.from(document.querySelectorAll('#dawn-united-front [data-front-act]')).map(b=>b.dataset.frontAct).join(',')`) === 'receive,probe,refuse' && await js(`!!document.querySelector('#dawn-united-front [data-front-act="refuse"].danger')`) === true);
  check('首次来访面板注明原著章节与平衡改编', contact.includes('第 431') && contact.includes('平衡改编'));
  await js(`document.getElementById('dawn-united-front').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-united-front-contact.png');

  const repBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-united-front [data-front-act="refuse"]').click()`);
  await sleep(240);
  check('闭门拒绝声望 +1 并更新 HUD', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore + 1);
  check('首次来访提示包含资源增量', await js(`document.getElementById('toast').textContent.includes('声望 +1')`) === true);
  const contactDone = await txt('#dawn-united-front');
  check('首次来访后面板显示已接触/等待会面并保留摘要', contactDone.includes('已接触') && contactDone.includes('等待会面') && contactDone.includes('闭门拒绝') && contactDone.includes('第 18 夜'));
  check('首次来访处理完不提供按钮', await js(`document.querySelectorAll('#dawn-united-front [data-front-act]').length`) === 0);
  const savedFirst = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).unitedFront`);
  check('首次来访结果写入存档（wary / first / log）', savedFirst && savedFirst.relation === 'wary' && savedFirst.stage === 1 && savedFirst.first && savedFirst.first.resolved === true && savedFirst.log.length === 1);
  await shot('m7-united-front-contact-done.png');

  /* ---------- 第 18 夜晨间：此前拒绝 → 第二次会面 → 回绝并提醒（额外声望） ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(341);
    s.phase='settle'; s.night=18; s.gold=50; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.unitedFront = {
      stage:1, relation:'wary', first:null, second:null, buff:false,
      log:[{night:15,mode:'contact',action:'refuse',relation:'wary',delta:{reputation:1}}],
      first:{resolved:true,night:15,action:'refuse',label:'闭门拒绝，不与他们来往',relation:'wary',text:'你把名片从门缝递了回去。',delta:{reputation:1},deltaText:'声望 +1'}
    };
    s.settle=${settleStub(18)};
    return s;
  })()`);

  const second = await txt('#dawn-united-front');
  check('第 18 夜出现统一阵线第二次会面面板', second.includes('第二次会面') && second.includes('董昌平') && second.includes('待会面'));
  check('第二次会面提供 3 个选项及各自提示', await js(`Array.from(document.querySelectorAll('#dawn-united-front [data-front-act]')).map(b=>b.dataset.frontAct).join(',')`) === 'join,pact,expose' && second.includes('金币 +14') && second.includes('初始观察 +1') && second.includes('声望 +4'));
  check('第二次会面注明原著章节与平衡改编', second.includes('第 479') && second.includes('平衡改编'));
  await js(`document.getElementById('dawn-united-front').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-united-front-second.png');

  const repBefore2 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-united-front [data-front-act="expose"]').click()`);
  await sleep(240);
  check('此前拒绝时回绝并提醒合计声望 +5', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore2 + 5);
  check('回绝提示包含声望 +5', await js(`document.getElementById('toast').textContent.includes('声望 +5')`) === true);
  const secondDone = await txt('#dawn-united-front');
  check('第二次会面后面板显示保持警惕并保留两次摘要', secondDone.includes('保持警惕') && secondDone.includes('首次来访：') && secondDone.includes('第二次会面：') && secondDone.includes('声望 +5'));
  check('第二次会面处理完不提供按钮', await js(`document.querySelectorAll('#dawn-united-front [data-front-act]').length`) === 0);
  const savedSecond = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).unitedFront`);
  check('第二次会面结果写入存档（refuse / bonusRep / log）', savedSecond && savedSecond.relation === 'refuse' && savedSecond.stage === 2 && savedSecond.second && savedSecond.second.resolved === true && savedSecond.second.bonusRep === 1 && savedSecond.log.length === 2);
  await shot('m7-united-front-second-done.png');

  /* ---------- 第 18 夜晨间：平等互助 → 下夜观察 buff ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(342);
    s.phase='settle'; s.night=18; s.gold=50; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.unitedFront = {
      stage:1, relation:'contact', first:null, second:null, buff:false,
      log:[{night:15,mode:'contact',action:'receive',relation:'contact',delta:{reputation:2}}],
      first:{resolved:true,night:15,action:'receive',label:'让刘畅接待，听听他们怎么说',relation:'contact',text:'刘畅把人请到门口。',delta:{reputation:2},deltaText:'声望 +2'}
    };
    s.settle=${settleStub(18)};
    return s;
  })()`);

  const pactBefore = await txt('#dawn-united-front');
  check('第 18 夜第二次会面面板可进入平等互助分支', pactBefore.includes('平等互助') && await js(`document.querySelectorAll('#dawn-united-front [data-front-act]').length`) === 3);
  const goldBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).gold`);
  const repBefore3 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-united-front [data-front-act="pact"]').click()`);
  await sleep(240);
  check('平等互助结算金币 +5、声望 +2', await js(`Number(document.getElementById('hud-gold').textContent)`) === goldBefore + 5 && await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore3 + 2);
  const pactDone = await txt('#dawn-united-front');
  check('平等互助后面板显示关系与下夜观察 +1 已就绪', pactDone.includes('平等互助') && pactDone.includes('下夜初始观察 +1 已就绪') && pactDone.includes('一纸互不吞并的协定'));
  const savedPact = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).unitedFront`);
  check('平等互助结果写入存档（pact / buff）', savedPact && savedPact.relation === 'pact' && savedPact.second.resolved === true && savedPact.buff === true);
  await js(`document.getElementById('dawn-united-front').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-united-front-pact.png');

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
