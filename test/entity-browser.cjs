/* 浏览器回归：M3 凌晨三点屋内伪人清查 UI 流程 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=334455';
const PORT = 9359;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knentity',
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
  const waitKN = async () => { for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object' && typeof window.KNDATA === 'object'`)) break; await sleep(200); } };
  await waitKN();

  const injectEntity = async seed => {
    await js(`(()=>{
      const s = KN.createRun(${seed});
      s.phase = 'night'; s.night = 5; s.ammo = 5;
      s.door = { level: 6, hp: 250, max: 250 };
      function imp(name, seen) { return { name, she:false, isImpostor:true, tag:{name:'访客'}, features:['teeth_perfect'], seen, revealed:['face'], verdict:null }; }
      s.visitors = [imp('伪人甲', ['牙齿：雪白整齐'])]; s.vi = 0; KN.decide(s, 'open');
      s.visitors = [imp('伪人乙', ['瞳孔：针尖状'])]; s.vi = 0; KN.decide(s, 'open');
      KN.finishNight(s);
      localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
      location.reload();
    })()`);
    await sleep(900);
    await waitKN();
    await js(`document.getElementById('btn-continue').click()`);
    await sleep(500);
  };

  /* ---------- 清查成功流程 ---------- */
  await injectEntity(334455);
  check('继续存档后进入屋内清查遮罩', await js(`document.getElementById('entity').classList.contains('on')`) === true);
  check('清查标题与说明显示', (await txt('#entity-title')).includes('坐起来') && (await txt('#entity-intro')).length > 10);
  const suspectCount = await js(`document.querySelectorAll('#entity-suspects .entity-suspect').length`);
  check('清查列出 3 名嫌疑人（1 名真人 + 2 名伪人）', suspectCount === 3, String(suspectCount));
  check('尚未选择时结果区隐藏', await js(`document.getElementById('entity-result').classList.contains('hidden')`) === true);
  const ids = await js(`(()=>JSON.parse(localStorage.getItem('knocknight.save.v1')).entity.suspects.map(s=>({id:s.id,kind:s.kind,name:s.name})))()`);
  const impIds = ids.filter(x => x.kind === 'impostor').map(x => x.id);
  const humanId = ids.find(x => x.kind === 'human').id;
  await js(`document.querySelector('[data-entity-id="${impIds[0]}"]').click()`);
  await sleep(350);
  check('清除伪人显示黑血结果', (await txt('#entity-result-text')).includes('黑色的血'));
  check('清除后嫌疑人标记 checked black 且禁用', await js(`(()=>{const b=document.querySelector('[data-entity-id="${impIds[0]}"]');return b.disabled && b.classList.contains('black')})()`) === true);
  await js(`document.querySelector('[data-entity-id="${impIds[1]}"]').click()`);
  await sleep(400);
  check('清除最后一个伪人后显示成功结语', (await txt('#entity-result-text')).includes('最后一声脆响'));
  check('清查结束后出现继续按钮', await js(`!document.getElementById('entity-continue').classList.contains('hidden')`) === true);
  check('清查结束按钮文案为回到天亮', (await txt('#entity-continue')).includes('天亮'));
  const savedOk = await js(`(()=>{const s=JSON.parse(localStorage.getItem('knocknight.save.v1'));return {phase:s.phase, imps:s.house.impostors, list:s.house.impostorList.length, success:s.entity && s.entity.success, settle:!!s.settle}})()`);
  check('存档进入 settle 且伪人清零', savedOk.phase === 'settle' && savedOk.imps === 0 && savedOk.list === 0 && savedOk.success === true && savedOk.settle === true, JSON.stringify(savedOk));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-clear.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('entity-continue').click()`);
  await sleep(500);
  check('清查后回到晨间结算', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  check('晨间结算显示屋内清查行', (await txt('#dawn-lines')).includes('屋内清查') && (await txt('#dawn-lines')).includes('清除 2 个'));
  check('晨间事件显示黑血清查记录', (await txt('#dawn-events')).includes('黑色的血'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-dawn.png', Buffer.from(r.result.data, 'base64'));
  });

  /* ---------- 清查误杀失败流程 ---------- */
  await injectEntity(445566);
  const ids2 = await js(`(()=>JSON.parse(localStorage.getItem('knocknight.save.v1')).entity.suspects.map(s=>({id:s.id,kind:s.kind,name:s.name})))()`);
  const humanId2 = ids2.find(x => x.kind === 'human').id;
  await js(`document.querySelector('[data-entity-id="${humanId2}"]').click()`);
  await sleep(400);
  check('错拽真人显示红血结果', (await txt('#entity-result-text')).includes('鲜红的血'));
  check('失败后按钮文案为结束这一局', (await txt('#entity-continue')).includes('结束这一局'));
  const savedFail = await js(`(()=>{const s=JSON.parse(localStorage.getItem('knocknight.save.v1'));return {phase:s.phase, over:s.over && s.over.type, humans:s.house.humans.length, entity:s.entity && s.entity.success===false}})()`);
  check('失败存档标记 over=entity', savedFail.phase === 'over' && savedFail.over === 'entity' && savedFail.entity === true, JSON.stringify(savedFail));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-fail.png', Buffer.from(r.result.data, 'base64'));
  });

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
