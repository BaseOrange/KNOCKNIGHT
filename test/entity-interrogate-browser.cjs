/* 浏览器回归：M3 第三切片——凌晨三点提审 UI（问话 / 观察 / 投票处决 / 结算） */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=336699';
const PORT = 9361;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knentity-it',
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

  await injectEntity(336699);
  check('进入屋内清查遮罩', await js(`document.getElementById('entity').classList.contains('on')`) === true);
  check('初始提审统计显示为 0', (await txt('#entity-stats')).includes('问话 0 次') && (await txt('#entity-stats')).includes('观察 0 次') && (await txt('#entity-stats')).includes('投票处决 0 次'));
  const ids = await js(`(()=>JSON.parse(localStorage.getItem('knocknight.save.v1')).entity.suspects.map(s=>({id:s.id,kind:s.kind,name:s.name})))()`);
  const impIds = ids.filter(x => x.kind === 'impostor').map(x => x.id);
  const humanId = ids.find(x => x.kind === 'human').id;
  const impName0 = ids.find(x => x.id === impIds[0]).name;
  const humanName = ids.find(x => x.id === humanId).name;
  check('每个嫌疑人都有问话和观察按钮', await js(`document.querySelectorAll('[data-entity-ask]').length`) === 3 && await js(`document.querySelectorAll('[data-entity-observe]').length`) === 3);
  check('空提审记录提示可见', (await txt('#entity-dialogue')).includes('先问话或观察'));
  const initialPortrait = await js(`(()=>{const p=document.querySelector('#entity-portrait .entity-portrait');return p?p.className:''})()`);
  check('清查初始显示平静呼吸立绘', initialPortrait.includes('entity-portrait-calm'), initialPortrait);

  await js(`document.querySelector('[data-entity-ask="${impIds[0]}"]').click()`);
  await sleep(250);
  const dlg1 = await txt('#entity-dialogue');
  check('问话后 Dialogue 显示伪人回答', dlg1.includes('睡着') && dlg1.includes(impName0));
  check('问话后统计变为 1 次', (await txt('#entity-stats')).includes('问话 1 次'));
  await js(`document.querySelector('[data-entity-ask="${impIds[0]}"]').click()`);
  await sleep(250);
  check('第二次问话显示回避回答', (await txt('#entity-dialogue')).includes('问得太多'));
  check('问满两次后问话按钮禁用', await js(`document.querySelector('[data-entity-ask="${impIds[0]}"]').disabled`) === true);
  const portrait1 = await js(`(()=>{const p=document.querySelector('#entity-portrait .entity-portrait');return p?p.className:''})()`);
  const pname1 = await txt('#entity-portrait .entity-portrait-name');
  check('问话后立绘切换为异样立绘并跟随焦点', portrait1.includes('entity-portrait-uncanny') && pname1.includes(impName0), portrait1 + ' | ' + pname1);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-portrait.png', Buffer.from(r.result.data, 'base64'));
  });

  await js(`document.querySelector('[data-entity-observe="${humanId}"]').click()`);
  await sleep(250);
  check('观察真人显示活人特征', (await txt('#entity-dialogue')).includes('胸口起伏均匀'));
  check('观察后按钮变为已观察并禁用', await js(`(()=>{const b=document.querySelector('[data-entity-observe="${humanId}"]');return b.disabled && b.textContent.includes('已观察')})()`) === true);
  check('观察统计变为 1 次', (await txt('#entity-stats')).includes('观察 1 次'));
  const portrait2 = await js(`(()=>{const p=document.querySelector('#entity-portrait .entity-portrait');return p?p.className:''})()`);
  const pname2 = await txt('#entity-portrait .entity-portrait-name');
  check('观察真人后立绘保持平静并跟随焦点', portrait2.includes('entity-portrait-calm') && pname2.includes(humanName), portrait2 + ' | ' + pname2);

  await js(`document.querySelector('[data-entity-id="${impIds[0]}"]').click()`);
  await sleep(300);
  check('投票处决伪人显示黑血', (await txt('#entity-result-text')).includes('黑色的血'));
  check('投票统计变为 1 次', (await txt('#entity-stats')).includes('投票处决 1 次'));
  check('处决后该嫌疑人问话按钮禁用', await js(`document.querySelector('[data-entity-ask="${impIds[0]}"]').disabled`) === true);
  const portrait3 = await js(`(()=>{const p=document.querySelector('#entity-portrait .entity-portrait');return p?p.className:''})()`);
  check('黑血处决后立绘切换为黑血状态', portrait3.includes('entity-portrait-black'), portrait3);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-interrogate.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.querySelector('[data-entity-id="${impIds[1]}"]').click()`);
  await sleep(350);
  check('清除最后一个伪人后显示成功结语', (await txt('#entity-result-text')).includes('最后一声脆响'));
  const saved = await js(`(()=>{const s=JSON.parse(localStorage.getItem('knocknight.save.v1'));return {asked:s.entity.askedCount, observed:s.entity.observedCount, votes:s.entity.voteCount, transcript:s.entity.transcript.length, settle:!!s.settle}})()`);
  check('存档保留提审统计与记录', saved.asked === 2 && saved.observed === 1 && saved.votes === 2 && saved.transcript === 3 && saved.settle === true, JSON.stringify(saved));

  await js(`document.getElementById('entity-continue').click()`);
  await sleep(500);
  check('进入晨间结算', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const lines = await txt('#dawn-lines');
  check('晨间结算显示清查过程行', lines.includes('清查过程') && lines.includes('问话 2') && lines.includes('观察 1') && lines.includes('投票 2'));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m3-entity-interrogate-dawn.png', Buffer.from(r.result.data, 'base64'));
  });

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
