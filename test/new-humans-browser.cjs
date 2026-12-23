/* M7 第六切片浏览器回归：新人类/旧人类宣言、挂牌、合作户供给与第 26 夜清算 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=360';
const PORT = 9407;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knnewhumans',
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
  const settleStub = (night) => `({night:${night},sheltered:0,killed:0,wrong:0,gold:0,killGold:0,jobGold:0,jobFood:0,yields:[],food:-1,foodLeft:100,humans:0,imps:0,correctRate:1,events:[],battle:null,expedition:null,entity:null,rooms:null,nightLoss:0,killBoard:null,over:null})`;

  /* ---------- 第 20 夜晨间：旧存档补全 → 宣言 → 拒绝 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(360);
    s.phase='settle'; s.night=20; s.gold=100; s.food=20; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    delete s.newHumans;
    s.settle=${settleStub(20)};
    return s;
  })()`);

  check('继续存档进入第 20 夜晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const contact = await txt('#dawn-new-humans');
  check('旧存档自动补全并出现新人类宣言面板', contact.includes('旧人类宣言') && contact.includes('待回应') && contact.includes('新人类'));
  check('宣言提供 3 个选项与资源提示', await js(`Array.from(document.querySelectorAll('#dawn-new-humans [data-nh-act]')).map(b=>b.dataset.nhAct).join(',')`) === 'reject,listen,report' && contact.includes('声望 +3') && contact.includes('声望 +2'));
  check('宣言面板注明原著章节与平衡改编', contact.includes('第 343–345') && contact.includes('平衡改编'));

  const repBefore = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-new-humans [data-nh-act="reject"]').click()`);
  await sleep(240);
  check('拒绝宣言声望 +3 并更新 HUD', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore + 3);
  check('拒绝提示包含属性增量', await js(`document.getElementById('toast').textContent.includes('声望 +3')`) === true);
  const contactDone = await txt('#dawn-new-humans');
  check('宣言处理后面板显示等待招揽与摘要', contactDone.includes('已表态') && contactDone.includes('宣言回应：') && contactDone.includes('第 23 夜'));
  check('宣言处理完不提供按钮', await js(`document.querySelectorAll('#dawn-new-humans [data-nh-act]').length`) === 0);
  const savedFirst = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).newHumans`);
  check('宣言结果写入存档（old / first / log）', savedFirst && savedFirst.stance === 'old' && savedFirst.stage === 1 && savedFirst.first && savedFirst.first.resolved === true && savedFirst.first.action === 'reject' && savedFirst.log.length === 1);
  await js(`document.getElementById('dawn-new-humans').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-new-humans-contact-done.png');

  /* ---------- 第 23 夜晨间：挂牌 → 成为合作户 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(361);
    s.phase='settle'; s.night=23; s.gold=50; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.newHumans = {
      stage:1, stance:'old', collaborator:false, lastSupplyNight:0,
      log:[{night:20,mode:'contact',action:'reject',stance:'old',delta:{reputation:3}}],
      first:{resolved:true,night:20,action:'reject',label:'撕掉传单，公开承认自己是旧人类',stance:'old',text:'你把传单撕成两半。',delta:{reputation:3},deltaText:'声望 +3'},
      second:null, reckoning:null
    };
    s.settle=${settleStub(23)};
    return s;
  })()`);

  const second = await txt('#dawn-new-humans');
  check('第 23 夜出现新人类合作户挂牌面板', second.includes('合作户挂牌') && second.includes('待挂牌'));
  check('挂牌提供 3 个选项及长期供给提示', await js(`Array.from(document.querySelectorAll('#dawn-new-humans [data-nh-act]')).map(b=>b.dataset.nhAct).join(',')`) === 'collaborate,trade,defy' && second.includes('金币 +18') && second.includes('每晨食物 +1') && second.includes('声望 +4'));
  check('挂牌合作选项带危险标记', await js(`!!document.querySelector('#dawn-new-humans [data-nh-act="collaborate"].danger')`) === true);

  const g0 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).gold`);
  const f0 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).food`);
  const r0 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-new-humans [data-nh-act="collaborate"]').click()`);
  await sleep(240);
  check('挂牌合作资源变化为金币 +18 / 食物 +3 / 声望 -5', await js(`Number(document.getElementById('hud-gold').textContent)`) === g0 + 18 && await js(`Number(document.getElementById('hud-food').textContent)`) === f0 + 3 && await js(`Number(document.getElementById('hud-rep').textContent)`) === r0 - 5);
  const supplyDone = await txt('#dawn-new-humans');
  check('挂牌后面板显示合作户供给与第 26 夜清算预告', supplyDone.includes('合作户供给') && supplyDone.includes('每晨食物 +1') && supplyDone.includes('声望 -1') && supplyDone.includes('第 26 夜'));
  check('挂牌处理完不提供按钮并保留摘要', await js(`document.querySelectorAll('#dawn-new-humans [data-nh-act]').length`) === 0 && supplyDone.includes('宣言回应：') && supplyDone.includes('挂牌处置：'));
  const savedSecond = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).newHumans`);
  check('挂牌结果写入存档（collaborator / second / log）', savedSecond && savedSecond.collaborator === true && savedSecond.stance === 'collaborator' && savedSecond.stage === 2 && savedSecond.second && savedSecond.second.resolved === true && savedSecond.second.action === 'collaborate' && savedSecond.log.length === 2);
  await js(`document.getElementById('dawn-new-humans').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-new-humans-collaborate.png');

  /* ---------- 第 26 夜晨间：合作户清算 → 金币不足禁用退牌 → 关门躲避 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(362);
    s.phase='settle'; s.night=26; s.gold=9; s.food=10; s.reputation=40;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.newHumans = {
      stage:2, stance:'collaborator', collaborator:true, lastSupplyNight:0, log:[],
      first:{resolved:true,night:20,action:'listen',label:'收下传单，听听他们开什么条件',stance:'curious',text:'你把传单折好。',delta:{reputation:0},deltaText:'无属性变化'},
      second:{resolved:true,night:23,action:'collaborate',label:'挂上“新人类合作户”的牌子，交出旧人类名单',stance:'collaborator',collaborator:true,text:'你挂上了白漆木牌。',delta:{gold:18,food:3,reputation:-5},deltaText:'金币 +18、食物 +3、声望 -5',bonusRep:0},
      reckoning:null
    };
    s.settle=${settleStub(26)};
    return s;
  })()`);

  const reckoning = await txt('#dawn-new-humans');
  check('第 26 夜出现合作户名单清算面板', reckoning.includes('名单清算') && reckoning.includes('待清算'));
  check('清算提供退牌/躲避/继续合作三选项', await js(`Array.from(document.querySelectorAll('#dawn-new-humans [data-nh-act]')).map(b=>b.dataset.nhAct).join(',')`) === 'break,hide,doubleDown');
  check('金币不足时退牌按钮禁用并显示原因', await js(`document.querySelector('#dawn-new-humans [data-nh-act="break"]').disabled`) === true && reckoning.includes('金币不够（需 10）'));
  check('继续合作选项带危险标记', await js(`!!document.querySelector('#dawn-new-humans [data-nh-act="doubleDown"].danger')`) === true);

  const repBefore3 = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).reputation`);
  await js(`document.querySelector('#dawn-new-humans [data-nh-act="hide"]').click()`);
  await sleep(240);
  check('关门躲避声望 -1 并更新 HUD', await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore3 - 1);
  const reckoningDone = await txt('#dawn-new-humans');
  check('躲避后保持合作户状态并保留清算摘要', reckoningDone.includes('合作户') && reckoningDone.includes('关门不露面') && reckoningDone.includes('清算后仍维持合作'));
  check('清算处理完不提供按钮', await js(`document.querySelectorAll('#dawn-new-humans [data-nh-act]').length`) === 0);
  const savedReckoning = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).newHumans`);
  check('躲避结果写入存档（still collaborator / reckoning / log）', savedReckoning && savedReckoning.collaborator === true && savedReckoning.reckoning && savedReckoning.reckoning.resolved === true && savedReckoning.reckoning.action === 'hide' && savedReckoning.log.length === 1);
  await js(`document.getElementById('dawn-new-humans').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-new-humans-reckoning.png');

  /* ---------- 第 24 夜完整结算：合作户每晨供给写入结算行与事件 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(363);
    s.phase='night'; s.night=24; s.gold=100; s.food=10; s.reputation=50;
    s.house.humans=[]; s.house.impostors=0; s.house.impostorList=[];
    s.killBoard=null;
    s.newHumans = {
      stage:2, stance:'collaborator', collaborator:true, lastSupplyNight:23, log:[],
      first:{resolved:true,night:20,action:'listen',label:'收下传单，听听他们开什么条件',stance:'curious',text:'你把传单折好。',delta:{reputation:0},deltaText:'无属性变化'},
      second:{resolved:true,night:23,action:'collaborate',label:'挂上“新人类合作户”的牌子，交出旧人类名单',stance:'collaborator',collaborator:true,text:'你挂上了白漆木牌。',delta:{gold:18,food:3,reputation:-5},deltaText:'金币 +18、食物 +3、声望 -5',bonusRep:0},
      reckoning:null
    };
    KN.completeNight(s, []);
    return s;
  })()`);

  const lines = await txt('#dawn-lines');
  const events = await txt('#dawn-events');
  check('完整结算显示新人类供给行与属性', lines.includes('新人类供给') && lines.includes('新人类合作户') && lines.includes('食物 +1') && lines.includes('声望 -1'));
  check('完整结算追加新人类供给事件', events.includes('新人类把一小袋食物放在 404 门口'));
  const hudFood = await js(`Number(document.getElementById('hud-food').textContent)`);
  const hudRep = await js(`Number(document.getElementById('hud-rep').textContent)`);
  check('完整结算后 HUD 食物 +1、声望 -1', hudFood === 11 && hudRep === 49, `food=${hudFood}, rep=${hudRep}`);
  await js(`document.getElementById('dawn-lines').scrollIntoView({block:'center'})`);
  await sleep(120);
  await shot('m7-new-humans-supply.png');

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
