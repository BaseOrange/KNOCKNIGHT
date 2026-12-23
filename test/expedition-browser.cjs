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

  /* 403 房：第 6 夜解锁、两条路线、强攻倍率与专属威胁 */
  await saveState(`(()=>{
    const s = KN.createRun(882206);
    s.phase='settle'; s.night=5; s.gold=60; s.food=15;
    s.house.humans = [
      { id:'h1', name:'室友·小周', tag:'本屋住户', assignment:'idle', level:1, profession:'住户', trait:'熟悉屋况', room:'main', floor:1 },
      { id:'h2', name:'投奔者·阿岚', tag:'投奔者', assignment:'idle', level:1, profession:'护理', trait:'勤快', room:'common', floor:1 }
    ];
    s.settle = { night:5, sheltered:0, killed:0, wrong:0, gold:10, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:15, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:null, entity:null, killBoard:null, nightLoss:0, over:null };
    return s;
  })()`);
  check('第 6 夜前 403 房在地图列表可选', await js(`(()=>{ const b=document.querySelector('[data-exp-map="room403"]'); return !!b && !b.disabled; })()`) === true);
  await js(`document.querySelector('[data-exp-map="room403"]').click()`);
  await sleep(200);
  const roomPanel = await txt('#dawn-expedition');
  check('选择 403 房后显示高物资收益与撬锁/踹门两条路线', roomPanel.includes('403 房') && roomPanel.includes('趁夜撬锁') && roomPanel.includes('正面踹门') && roomPanel.includes('4 食物'));
  check('403 房默认趁夜撬锁并展示路线事件预告', await js(`document.querySelector('[data-exp-plan="stealth"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('楼道声控灯坏了')`) === true);
  check('403 房展示 403 房主打手与原著改编说明', roomPanel.includes('403 房主盘踞的屋子') && roomPanel.includes('403 房主与打手') && roomPanel.includes('原著第 127–130 章'));
  await js(`document.querySelector('[data-exp-plan="raid"]').click()`);
  await sleep(200);
  check('切换正面踹门后路线事件与提示更新', await js(`document.querySelector('[data-exp-plan="raid"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('一脚踹开 403 的防盗门')`) === true);
  await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-member="h2"]').click()`);
  await sleep(150);
  check('403 房可同时选择两名队员并激活出发', await js(`document.querySelector('[data-exp-member="h1"]').classList.contains('active') && document.querySelector('[data-exp-member="h2"]').classList.contains('active') && !document.querySelector('[data-exp-launch]').disabled && document.querySelector('[data-exp-launch]').textContent.includes('派队出发')`) === true);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-403-plan.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.querySelector('[data-exp-launch]').click()`);
  await sleep(400);
  const roomLaunch = await js(`(()=>{ const s = JSON.parse(localStorage.getItem('knocknight.save.v1')); return { food:s.food, map:s.expedition && s.expedition.mapId, plan:s.expedition && s.expedition.planId, planName:s.expedition && s.expedition.planName, members:s.expedition && s.expedition.memberIds }; })()`);
  check('403 房出发扣 4 食物并保存强攻路线与两名队员', roomLaunch.food === 11 && roomLaunch.map === 'room403' && roomLaunch.plan === 'raid' && roomLaunch.planName === '正面踹门' && roomLaunch.members.length === 2, JSON.stringify(roomLaunch));
  check('403 房出发后显示探索中与路线', (await txt('#dawn-expedition')).includes('403 房') && (await txt('#dawn-expedition')).includes('路线：正面踹门') && (await txt('#dawn-expedition')).includes('探索中'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-403-active.png', Buffer.from(r.result.data, 'base64'));
  });

  await saveState(`(()=>{
    const s = KN.createRun(882207);
    s.phase='settle'; s.night=6; s.gold=90; s.food=20;
    s.settle = { night:6, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:20, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:{ mapId:'room403', mapName:'403 房', outcome:'success', title:'满载而归', text:'你们一脚踹开 403 的防盗门。屋里几个打手愣了一下，随即抓起了手边的武器。 探索队从403 房带回了 7 份食物和 30 金币，还有 8 发弹药。他们没敢多留。', food:7, gold:30, ammo:8, planId:'raid', planName:'正面踹门', planEvent:'你们一脚踹开 403 的防盗门。屋里几个打手愣了一下，随即抓起了手边的武器。', injured:[], dead:[], members:['室友·小周','投奔者·阿岚'] }, entity:null, killBoard:null, nightLoss:0, over:null };
    s.lastExpedition = s.settle.expedition;
    return s;
  })()`);
  const roomResult = await js(`(document.querySelector('#dawn-expedition .exp-result')||{}).innerText || ''`);
  check('403 房结果卡展示地图、路线与事件文本', roomResult.includes('403 房') && roomResult.includes('正面踹门') && roomResult.includes('403 的防盗门'));
  check('403 房结果卡展示强攻倍率后的食物/金币/弹药收益', roomResult.includes('食物 +7') && roomResult.includes('金币 +30') && roomResult.includes('弹药 +8'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-403-result.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 城郊厂房：第 8 夜解锁、两条路线、强攻倍率与专属威胁 */
  await saveState(`(()=>{
    const s = KN.createRun(882208);
    s.phase='settle'; s.night=7; s.gold=100; s.food=15;
    s.house.humans = [
      { id:'h1', name:'室友·小周', tag:'本屋住户', assignment:'idle', level:1, profession:'住户', trait:'熟悉屋况', room:'main', floor:1 },
      { id:'h2', name:'投奔者·阿岚', tag:'投奔者', assignment:'idle', level:1, profession:'护理', trait:'勤快', room:'common', floor:1 }
    ];
    s.settle = { night:7, sheltered:0, killed:0, wrong:0, gold:10, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:15, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:null, entity:null, killBoard:null, nightLoss:0, over:null };
    return s;
  })()`);
  check('第 8 夜前城郊厂房在地图列表可选', await js(`(()=>{ const b=document.querySelector('[data-exp-map="factory"]'); return !!b && !b.disabled; })()`) === true);
  await js(`document.querySelector('[data-exp-map="factory"]').click()`);
  await sleep(200);
  const factoryPanel = await txt('#dawn-expedition');
  check('选择城郊厂房后显示打包物资/军械据点和两条路线', factoryPanel.includes('城郊厂房') && factoryPanel.includes('仓库和临时据点') && factoryPanel.includes('绕后摸仓库') && factoryPanel.includes('闯进守卫区') && factoryPanel.includes('5 食物'));
  check('城郊厂房默认绕后摸仓库并展示路线事件预告', await js(`document.querySelector('[data-exp-plan="sneak"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('厂房外墙')`) === true);
  check('城郊厂房展示第 343 章来源与改编说明', factoryPanel.includes('第 343 章') && factoryPanel.includes('战俘支线暂不展开') && factoryPanel.includes('平衡改编'));
  await js(`document.querySelector('[data-exp-plan="raid"]').click()`);
  await sleep(200);
  check('切换闯进守卫区后路线事件与提示更新', await js(`document.querySelector('[data-exp-plan="raid"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('冲进厂房车间') && document.querySelector('#dawn-expedition').textContent.includes('引来了驻厂巡逻队')`) === true);
  await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-member="h2"]').click()`);
  await sleep(150);
  check('城郊厂房可同时选择两名队员并激活出发', await js(`document.querySelector('[data-exp-member="h1"]').classList.contains('active') && document.querySelector('[data-exp-member="h2"]').classList.contains('active') && !document.querySelector('[data-exp-launch]').disabled && document.querySelector('[data-exp-launch]').textContent.includes('派队出发')`) === true);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-factory-plan.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.querySelector('[data-exp-launch]').click()`);
  await sleep(400);
  const factoryLaunch = await js(`(()=>{ const s = JSON.parse(localStorage.getItem('knocknight.save.v1')); return { food:s.food, map:s.expedition && s.expedition.mapId, plan:s.expedition && s.expedition.planId, planName:s.expedition && s.expedition.planName, members:s.expedition && s.expedition.memberIds }; })()`);
  check('城郊厂房出发扣 5 食物并保存强攻路线与两名队员', factoryLaunch.food === 10 && factoryLaunch.map === 'factory' && factoryLaunch.plan === 'raid' && factoryLaunch.planName === '闯进守卫区' && factoryLaunch.members.length === 2, JSON.stringify(factoryLaunch));
  check('城郊厂房出发后显示探索中与路线', (await txt('#dawn-expedition')).includes('城郊厂房') && (await txt('#dawn-expedition')).includes('路线：闯进守卫区') && (await txt('#dawn-expedition')).includes('探索中'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-factory-active.png', Buffer.from(r.result.data, 'base64'));
  });

  await saveState(`(()=>{
    const s = KN.createRun(882209);
    s.phase='settle'; s.night=8; s.gold=130; s.food=20;
    s.settle = { night:8, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:20, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:{ mapId:'factory', mapName:'城郊厂房', outcome:'success', title:'满载而归', text:'你们趁换岗冲进厂房车间，撬开军械箱的动静很快引来了驻厂巡逻队。 探索队从城郊厂房带回了 8 份食物和 42 金币，还有 11 发弹药。他们没敢多留。', food:8, gold:42, ammo:11, planId:'raid', planName:'闯进守卫区', planEvent:'你们趁换岗冲进厂房车间，撬开军械箱的动静很快引来了驻厂巡逻队。', injured:[], dead:[], members:['室友·小周','投奔者·阿岚'] }, entity:null, killBoard:null, nightLoss:0, over:null };
    s.lastExpedition = s.settle.expedition;
    return s;
  })()`);
  const factoryResult = await js(`(document.querySelector('#dawn-expedition .exp-result')||{}).innerText || ''`);
  check('城郊厂房结果卡展示地图、路线与事件文本', factoryResult.includes('城郊厂房') && factoryResult.includes('闯进守卫区') && factoryResult.includes('冲进厂房车间'));
  check('城郊厂房结果卡展示强攻倍率后的食物/金币/弹药收益', factoryResult.includes('食物 +8') && factoryResult.includes('金币 +42') && factoryResult.includes('弹药 +11'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-factory-result.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 畸变区域：第 10 夜解锁、两条路线、强穿沙暴倍率与沙虫威胁 */
  await saveState(`(()=>{
    const s = KN.createRun(882210);
    s.phase='settle'; s.night=9; s.gold=200; s.food=20;
    s.house.humans = [
      { id:'h1', name:'室友·小周', tag:'本屋住户', assignment:'idle', level:1, profession:'住户', trait:'熟悉屋况', room:'main', floor:1 },
      { id:'h2', name:'投奔者·阿岚', tag:'投奔者', assignment:'idle', level:1, profession:'护理', trait:'勤快', room:'common', floor:1 }
    ];
    s.settle = { night:9, sheltered:0, killed:0, wrong:0, gold:10, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:20, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:null, entity:null, killBoard:null, nightLoss:0, over:null };
    return s;
  })()`);
  check('第 10 夜前畸变区域在地图列表可选', await js(`(()=>{ const b=document.querySelector('[data-exp-map="anomaly"]'); return !!b && !b.disabled; })()`) === true);
  await js(`document.querySelector('[data-exp-map="anomaly"]').click()`);
  await sleep(200);
  const anomalyPanel = await txt('#dawn-expedition');
  check('选择畸变区域后显示流沙/沙虫描述与两条路线', anomalyPanel.includes('畸变区域') && anomalyPanel.includes('沙尘暴') && anomalyPanel.includes('流沙') && anomalyPanel.includes('沿标记探路') && anomalyPanel.includes('强穿沙暴') && anomalyPanel.includes('6 食物'));
  check('畸变区域默认沿标记探路并展示路线事件预告', await js(`document.querySelector('[data-exp-plan="marker"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('尖刀排留下的标记')`) === true);
  check('畸变区域展示第 505/511 章来源与改编说明', anomalyPanel.includes('第 505') && anomalyPanel.includes('511') && anomalyPanel.includes('平衡改编'));
  await js(`document.querySelector('[data-exp-plan="storm"]').click()`);
  await sleep(200);
  check('切换强穿沙暴后路线事件与提示更新', await js(`document.querySelector('[data-exp-plan="storm"]').classList.contains('active') && document.querySelector('#dawn-expedition').textContent.includes('沙虫破沙而出') && document.querySelector('#dawn-expedition').textContent.includes('未探明的三分之一')`) === true);
  await js(`document.querySelector('[data-exp-member="h1"]').click(); document.querySelector('[data-exp-member="h2"]').click()`);
  await sleep(150);
  check('畸变区域可同时选择两名队员并激活出发', await js(`document.querySelector('[data-exp-member="h1"]').classList.contains('active') && document.querySelector('[data-exp-member="h2"]').classList.contains('active') && !document.querySelector('[data-exp-launch]').disabled && document.querySelector('[data-exp-launch]').textContent.includes('派队出发')`) === true);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-anomaly-plan.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.querySelector('[data-exp-launch]').click()`);
  await sleep(400);
  const anomalyLaunch = await js(`(()=>{ const s = JSON.parse(localStorage.getItem('knocknight.save.v1')); return { food:s.food, map:s.expedition && s.expedition.mapId, plan:s.expedition && s.expedition.planId, planName:s.expedition && s.expedition.planName, members:s.expedition && s.expedition.memberIds }; })()`);
  check('畸变区域出发扣 6 食物并保存强穿沙暴路线与两名队员', anomalyLaunch.food === 14 && anomalyLaunch.map === 'anomaly' && anomalyLaunch.plan === 'storm' && anomalyLaunch.planName === '强穿沙暴' && anomalyLaunch.members.length === 2, JSON.stringify(anomalyLaunch));
  check('畸变区域出发后显示探索中与路线', (await txt('#dawn-expedition')).includes('畸变区域') && (await txt('#dawn-expedition')).includes('路线：强穿沙暴') && (await txt('#dawn-expedition')).includes('探索中'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-anomaly-active.png', Buffer.from(r.result.data, 'base64'));
  });

  await saveState(`(()=>{
    const s = KN.createRun(882211);
    s.phase='settle'; s.night=10; s.gold=240; s.food=20;
    s.settle = { night:10, sheltered:0, killed:0, wrong:0, gold:12, killGold:0, jobGold:0, jobFood:0, yields:[], food:-2, foodLeft:20, humans:2, imps:0, correctRate:1, events:[], battle:null, expedition:{ mapId:'anomaly', mapName:'畸变区域', outcome:'success', title:'满载而归', text:'你们顶着沙暴闯进未探明的区域，脚下的沙地突然鼓起，一条沙虫破沙而出。 探索队从畸变区域带回了 6 份食物和 52 金币，还有 15 发弹药。他们没敢多留。', food:6, gold:52, ammo:15, planId:'storm', planName:'强穿沙暴', planEvent:'你们顶着沙暴闯进未探明的区域，脚下的沙地突然鼓起，一条沙虫破沙而出。', injured:[], dead:[], members:['室友·小周','投奔者·阿岚'] }, entity:null, killBoard:null, nightLoss:0, over:null };
    s.lastExpedition = s.settle.expedition;
    return s;
  })()`);
  const anomalyResult = await js(`(document.querySelector('#dawn-expedition .exp-result')||{}).innerText || ''`);
  check('畸变区域结果卡展示地图、路线与事件文本', anomalyResult.includes('畸变区域') && anomalyResult.includes('强穿沙暴') && anomalyResult.includes('一条沙虫破沙而出'));
  check('畸变区域结果卡展示强穿沙暴倍率后的食物/金币/弹药收益', anomalyResult.includes('食物 +6') && anomalyResult.includes('金币 +52') && anomalyResult.includes('弹药 +15'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m6-anomaly-result.png', Buffer.from(r.result.data, 'base64'));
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
