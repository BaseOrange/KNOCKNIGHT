/* M6 浏览器回归：晨间夜间探索面板、地图与路线选择、出发、离家状态与结果展示 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=882201';
const PORT = 9381;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knexp',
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

  const saveState = async expr => {
    await js(`(()=>{ const s = ${expr}; localStorage.setItem('knocknight.save.v1', JSON.stringify(s)); location.reload(); })()`);
    await sleep(850); await waitApp();
    await js(`document.getElementById('btn-continue').click()`);
    await sleep(500);
  };

  /* 存档：第 2 夜前晨间、两名可派出住户、一名伤员、食物 10 */
  await saveState(`(()=>{
    const s = KN.createRun(882201);
    s.phase='settle'; s.night=1; s.gold=20; s.food=10;
    s.house.humans = [
      { id:'h1', name:'室友·小周', tag:'本屋住户', assignment:'idle', level:1, profession:'住户', trait:'熟悉屋况', room:'main', floor:1 },
      { id:'h2', name:'投奔者·阿岚', tag:'投奔者', assignment:'idle', level:1, profession:'护理', trait:'勤快', room:'common', floor:1 },
      { id:'h3', name:'伤员·小满', tag:'投奔者', assignment:'idle', level:1, profession:'工匠', trait:'手巧', room:'common', floor:1, hurt:1 }
    ];
    s.settle = { night:1, sheltered:0, killed:0, wrong:0, gold:10, killGold:0, jobGold:0, jobFood:0, yields:[], food:-3, foodLeft:10, humans:3, imps:0, correctRate:1, events:[], battle:null, expedition:null, entity:null, killBoard:null, nightLoss:0, over:null };
    return s;
  })()`);

  check('继续存档进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const panel = await txt('#dawn-expedition');
  check('晨间出现夜间探索面板', !!panel && panel.includes('夜间探索'));
  check('面板显示第 2 夜解锁的学校地下超市', panel.includes('学校地下超市') && panel.includes('第 2 夜 · 出发准备'));
  check('地图列表出现无尽长廊并提示第 4 夜解锁', panel.includes('无尽长廊') && panel.includes('第 4 夜解锁'));
  check('面板显示出发消耗与人数规则', panel.includes('2 食物') && panel.includes('1-2 人') && panel.includes('1 食物') === false);
  check('显示离家规则说明', panel.includes('不参与守门、岗位、战斗与屋内袭击'));
  check('伤员不可选择且提示养伤中', await js(`!document.querySelector('[data-exp-member="h3"]') && document.querySelector('#dawn-expedition').textContent.includes('养伤中：伤员·小满')`) === true);
  check('未选人时出发按钮禁用', await js(`document.querySelector('[data-exp-launch]').disabled === true`) === true);
  check('选择住户后按钮激活', await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-member="h1"]').classList.contains('active') && !document.querySelector('[data-exp-launch]').disabled`) === true);
  check('再次点击可取消选择', await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-launch]').disabled === true`) === true);
  await js(`document.querySelector('[data-exp-member="h1"]').click()`);

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-expedition.png', Buffer.from(r.result.data, 'base64'));
  });

  await js(`document.querySelector('[data-exp-launch]').click()`);
  await sleep(400);
  const launched = await js(`(()=>{ const s = JSON.parse(localStorage.getItem('knocknight.save.v1')); return { food:s.food, away:s.house.humans.find(h=>h.id==='h1').away, exp:s.expedition && s.expedition.mapId }; })()`);
  check('出发扣 2 食物并写入存档', launched.food === 8 && launched.away === 'supermarket' && launched.exp === 'supermarket', JSON.stringify(launched));
  check('面板切换为探索中状态', (await txt('#dawn-expedition')).includes('探索中') && (await txt('#dawn-expedition')).includes('预计天亮返回'));
  check('住户列表显示探索中', (await txt('[data-resident-list]')).includes('探索中'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-expedition-active.png', Buffer.from(r.result.data, 'base64'));
  });

  await js(`document.querySelector('button[data-human="h1"]').click()`);
  await sleep(250);
  check('住户弹层显示探索中身份', (await txt('#rm-role')).includes('探索中'));
  check('离家住户岗位按钮禁用', await js(`document.querySelectorAll('#rm-job-buttons [data-assign]').length > 0 && [...document.querySelectorAll('#rm-job-buttons [data-assign]')].every(b => b.disabled)`) === true);
  check('离家住户房间与楼层按钮禁用', await js(`[...document.querySelectorAll('#rm-room-buttons [data-room-assign]')].every(b => b.disabled) && [...document.querySelectorAll('#rm-floor-buttons [data-floor-move]')].every(b => b.disabled)`) === true);
  await js(`document.getElementById('rm-close').click()`);

  /* 无尽长廊：第 4 夜解锁、路线选择、路线事件与离家 */
  await saveState(`(()=>{
    const s = KN.createRun(882204);
    s.phase='settle'; s.night=3; s.gold=40; s.food=15;
    s.house.humans = [
      { id:'h1', name:'室友·小周', tag:'本屋住户', assignment:'idle', level:1, profession:'住户', trait:'熟悉屋况', room:'main', floor:1 },
      { id:'h2', name:'投奔者·阿岚', tag:'投奔者', assignment:'idle', level:1, profession:'护理', trait:'勤快', room:'common', floor:1 }
    ];
    s.settle = { night:3, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:15, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:null, entity:null, killBoard:null, nightLoss:0, over:null };
    return s;
  })()`);
  check('第 4 夜前可在地图列表选择无尽长廊', await js(`(()=>{ const b=document.querySelector('[data-exp-map="corridor"]'); return !!b && !b.disabled; })()`) === true);
  await js(`document.querySelector('[data-exp-map="corridor"]').click()`);
  await sleep(200);
  const corridorPanel = await txt('#dawn-expedition');
  check('选择无尽长廊后显示两条路线与默认贴墙慢走', corridorPanel.includes('贴墙慢走') && corridorPanel.includes('追着脚步声') && corridorPanel.includes('不追声音'));
  check('面板展示无尽长廊路线事件预告', corridorPanel.includes('路线事件：') && corridorPanel.includes('贴着墙数门牌'));
  await js(`document.querySelector('[data-exp-plan="follow"]').click()`);
  await sleep(200);
  check('切换追着脚步声后路线高亮并更新事件', await js(`document.querySelector('[data-exp-plan="follow"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('那声音一直在自己身后')`) === true);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-corridor-plan.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-launch]').click()`);
  await sleep(400);
  const corridorLaunch = await js(`(()=>{ const s = JSON.parse(localStorage.getItem('knocknight.save.v1')); return { food:s.food, map:s.expedition && s.expedition.mapId, plan:s.expedition && s.expedition.planId, planName:s.expedition && s.expedition.planName, away:s.house.humans.find(h=>h.id==='h1').away }; })()`);
  check('无尽长廊出发扣 3 食物并保存路线', corridorLaunch.food === 12 && corridorLaunch.map === 'corridor' && corridorLaunch.plan === 'follow' && corridorLaunch.planName === '追着脚步声' && corridorLaunch.away === 'corridor', JSON.stringify(corridorLaunch));
  const corridorActive = await txt('#dawn-expedition');
  check('探索中状态显示所选路线', corridorActive.includes('无尽长廊') && corridorActive.includes('路线：追着脚步声') && corridorActive.includes('探索中'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-corridor-active.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 无尽长廊探索结果：路线名、事件文本与弹药 */
  await saveState(`(()=>{
    const s = KN.createRun(882205);
    s.phase='settle'; s.night=4; s.gold=55; s.food=12;
    s.settle = { night:4, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:12, humans:1, imps:0, correctRate:1, events:[], battle:null, expedition:{ mapId:'corridor', mapName:'无尽长廊', outcome:'success', title:'满载而归', text:'你们追着脚步声绕过三个拐角，才发觉那声音一直在自己身后。 探索队从无尽长廊带回了 4 份食物和 18 金币，还有 4 发弹药。他们没敢多留。', food:4, gold:18, ammo:4, planId:'follow', planName:'追着脚步声', planEvent:'你们追着脚步声绕过三个拐角，才发觉那声音一直在自己身后。', injured:[], dead:[], members:['室友·小周'] }, entity:null, killBoard:null, nightLoss:0, over:null };
    s.lastExpedition = s.settle.expedition;
    return s;
  })()`);
  const corridorResult = await js(`(document.querySelector('#dawn-expedition .exp-result')||{}).innerText || ''`);
  check('结果卡展示无尽长廊路线名与事件', corridorResult.includes('无尽长廊') && corridorResult.includes('追着脚步声') && corridorResult.includes('那声音一直在自己身后'));
  check('结果卡展示探索弹药收益', corridorResult.includes('弹药 +4'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-corridor-result.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 结算结果展示 */
  await saveState(`(()=>{
    const s = KN.createRun(882202);
    s.phase='settle'; s.night=2; s.gold=42; s.food=12;
    s.settle = { night:2, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:12, humans:1, imps:0, correctRate:1, events:[], battle:null, expedition:{ mapId:'supermarket', mapName:'学校地下超市', outcome:'success', title:'满载而归', text:'探索队从学校地下超市带回了 4 份食物和 10 金币。货架后面的动静越来越近，他们没敢多留。', food:4, gold:10, injured:[], dead:[], members:['室友·小周'] }, entity:null, killBoard:null, nightLoss:0, over:null };
    s.lastExpedition = s.settle.expedition;
    return s;
  })()`);
  const resultHtml = await js(`(document.querySelector('#dawn-expedition .exp-result')||{}).innerText || ''`);
  check('晨间展示探索结果卡', resultHtml.includes('满载而归') && resultHtml.includes('学校地下超市'));
  check('结果卡展示食物与金币收益', resultHtml.includes('食物 +4') && resultHtml.includes('金币 +10'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-expedition-result.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 旧存档兼容 */
  await saveState(`(()=>{
    const s = KN.createRun(882203);
    s.phase='settle'; s.night=1; s.food=10; s.gold=20;
    s.settle = { night:1, sheltered:0, killed:0, wrong:0, gold:10, food:-2, foodLeft:10, humans:1, correctRate:1, events:[], yields:[] };
    delete s.expedition; delete s.lastExpedition;
    return s;
  })()`);
  check('缺少探索字段的旧存档仍显示面板', (await txt('#dawn-expedition')).includes('学校地下超市'));
  check('页面无运行时异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log(failed.length ? `\nFAILED: ${failed.length}/${results.length}` : `\nALL ${results.length} EXPEDITION BROWSER CHECKS PASS`);
  try { ws.close(); } catch (e) {}
  chrome.kill('SIGKILL');
  process.exit(failed.length ? 1 : 0);
})().catch(e => {
  console.error(e);
  try { chrome.kill('SIGKILL'); } catch (_) {}
  process.exit(1);
});
