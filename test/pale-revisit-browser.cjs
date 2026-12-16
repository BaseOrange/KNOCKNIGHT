/* M4 第二切片浏览器流程：第 4 夜复访试炼、失败终局、第 7 夜 Boss 试炼 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778899';
const PORT = 9357;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knrevisit',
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
  await sleep(1000);

  const js = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 240));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);
  async function shot(path) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const data = r && r.result && r.result.data;
    if (data) fs.writeFileSync(path, Buffer.from(data, 'base64'));
  }
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }

  async function saveAndContinue(expr) {
    await js(expr);
    await send('Page.reload');
    await sleep(900);
    await js(`document.getElementById('btn-continue').click()`);
    await sleep(500);
  }

  /* ---------- A. 第 4 夜复访：2 名住客，答“做到了”通过 ---------- */
  await saveAndContinue(`(()=>{
    const s=KN.createRun(778899);
    KN.startNight(s); KN.startNight(s);
    KN.nextNight(s);
    KN.paleManOpen(s, Date.now());
    KN.paleManAnswer(s,'yes',Date.now());
    KN.leavePaleMan(s);
    s.house.humans.push({name:'避难住客',tag:'测试住客'});
    KN.ensureHumans(s);
    KN.beginPaleMan(s, Date.now(), 'revisit');
    s.paleMan.running=false; s.paleMan.startedAt=null; s.paleMan.remainingMs=27000;
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    return s.paleMan.mode;
  })()`);

  check('复访恢复进入遮罩', await js(`document.getElementById('pale-man').classList.contains('on')`) === true);
  check('复访标题为两天后', (await txt('#pm-title')).includes('两天后'), await txt('#pm-title'));
  check('复访文案提示 30 秒', (await txt('#pm-text')).includes('30 秒'), await txt('#pm-text'));
  const sec = parseFloat(await txt('#pm-seconds'));
  check('复访倒计时恢复约 27 秒', sec > 25 && sec <= 27.2, sec);
  await js(`document.getElementById('pm-open').click()`);
  await sleep(350);
  check('复访问题为两位住客', (await txt('#pm-question')).includes('两位或以上'), await txt('#pm-question'));
  const reqText = await txt('#pm-requirement');
  check('复访显示本次要求', reqText.includes('住客 ≥ 2'), reqText);
  check('复访显示当前人数 2', reqText.includes('当前：住客 2'), reqText);
  check('复访要求区标明达标', await js(`document.getElementById('pm-requirement').classList.contains('met')`) === true);
  const optYes = await txt('#pm-options .pale-opt');
  check('复访选项文案动态生成', optYes.includes('至少 2 名住客'), optYes);
  await shot(OUT + '/m4-revisit-question.png');
  await js(`document.querySelector('[data-pm-answer="yes"]').click()`);
  await sleep(450);
  check('复访通过结果标题', (await txt('#pm-result-title')) === '你通过了测试', await txt('#pm-result-title'));
  const lines = await txt('#pm-result-lines');
  check('复访通过排定第 9 夜', lines.includes('第 9 夜'), lines);
  check('复访通过排定四人无伪人要求', lines.includes('4 名住客') && lines.includes('屋内没有伪人'), lines);
  check('复访通过按钮进入第 4 夜', (await txt('#pm-continue')) === '进入第 4 夜', await txt('#pm-continue'));
  await shot(OUT + '/m4-revisit-result.png');
  await js(`document.getElementById('pm-continue').click()`);
  await sleep(700);
  check('复访通过后进入第 4 夜', (await txt('#hud-night')) === '4', await txt('#hud-night'));
  check('复访结果遮罩关闭', await js(`!document.getElementById('pale-man').classList.contains('on')`) === true);

  /* ---------- B. 复访未达标：只有 1 名住客却答“做到了” → 失败终局 ---------- */
  await saveAndContinue(`(()=>{
    const s=KN.createRun(445566);
    KN.startNight(s); KN.startNight(s);
    KN.nextNight(s);
    KN.paleManOpen(s, Date.now());
    KN.paleManAnswer(s,'yes',Date.now());
    KN.leavePaleMan(s);
    KN.beginPaleMan(s, Date.now(), 'revisit');
    s.paleMan.running=false; s.paleMan.startedAt=null; s.paleMan.remainingMs=27000;
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    return s.house.humans.length;
  })()`);
  await js(`document.getElementById('pm-open').click()`);
  await sleep(300);
  const reqMiss = await txt('#pm-requirement');
  check('未达标时需求区显示当前 1 人', reqMiss.includes('当前：住客 1'), reqMiss);
  check('未达标时需求区标红', await js(`document.getElementById('pm-requirement').classList.contains('miss')`) === true);
  await js(`document.querySelector('[data-pm-answer="yes"]').click()`);
  await sleep(450);
  check('复访失败结果标题', (await txt('#pm-result-title')) === '你没有通过测试', await txt('#pm-result-title'));
  check('复访失败文案提示没有下一次', (await txt('#pm-result-text')).includes('没有下一次'), await txt('#pm-result-text'));
  check('复访失败按钮结束这一局', (await txt('#pm-continue')) === '结束这一局', await txt('#pm-continue'));
  await shot(OUT + '/m4-revisit-failed.png');
  await js(`document.getElementById('pm-continue').click()`);
  await sleep(600);
  check('复访失败进入结局屏幕', await js(`document.getElementById('screen-over').classList.contains('active')`) === true);

  /* ---------- C. 第 7 夜 Boss 试炼：4 名住客且无伪人通过 ---------- */
  await saveAndContinue(`(()=>{
    const s=KN.createRun(778899);
    for(let i=0;i<7;i++) KN.startNight(s);
    s.phase='settle';
    s.house.humans=[];
    for(let i=0;i<4;i++) s.house.humans.push({name:'测试住客'+(i+1),tag:'测试住客'});
    s.house.impostors=0; s.house.impostorList=[];
    s.paleMan={resolved:true,visit:2,willReturn:true,nextVisitNight:9,nextVisitNeed:4,nextVisitNoImpostors:true,nextTestIndex:1,bossCleared:false};
    KN.nextNight(s);
    s.paleMan.running=false; s.paleMan.startedAt=null; s.paleMan.remainingMs=27000;
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    return s.paleMan.mode;
  })()`);
  check('Boss 恢复进入遮罩', await js(`document.getElementById('pale-man').classList.contains('on')`) === true);
  check('Boss 标题为第 7 夜', (await txt('#pm-title')).includes('第 7 夜'), await txt('#pm-title'));
  check('Boss 文案提示 Boss 试炼', (await txt('#pm-text')).includes('Boss'), await txt('#pm-text'));
  await js(`document.getElementById('pm-open').click()`);
  await sleep(350);
  check('Boss 问题提示试炼', (await txt('#pm-question')).includes('第 7 夜的试炼'), await txt('#pm-question'));
  const bossReq = await txt('#pm-requirement');
  check('Boss 显示无伪人要求', bossReq.includes('屋内伪人 0'), bossReq);
  check('Boss 显示当前 4 人 0 伪人', bossReq.includes('当前：住客 4 · 伪人 0'), bossReq);
  await shot(OUT + '/m4-boss-question.png');
  await js(`document.querySelector('[data-pm-answer="yes"]').click()`);
  await sleep(450);
  check('Boss 通过结果标题', (await txt('#pm-result-title')) === '第 7 夜试炼通过', await txt('#pm-result-title'));
  const bossLines = await txt('#pm-result-lines');
  check('Boss 通过保留第 9 夜复访', bossLines.includes('第 9 夜'), bossLines);
  check('Boss 通过按钮进入第 8 夜', (await txt('#pm-continue')) === '进入第 8 夜', await txt('#pm-continue'));
  await shot(OUT + '/m4-boss-result.png');
  await js(`document.getElementById('pm-continue').click()`);
  await sleep(700);
  check('Boss 通过后进入第 8 夜', (await txt('#hud-night')) === '8', await txt('#hud-night'));

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
