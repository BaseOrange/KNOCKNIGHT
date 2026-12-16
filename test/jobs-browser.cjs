/* 浏览器回归：观察/探索岗位 UI、5 点警觉与养伤状态 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=556677';
const PORT = 9369;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knjobs',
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
  const save = () => js(`JSON.parse(localStorage.getItem('knocknight.save.v1')||'null')`);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object' && typeof window.KNDATA === 'object'`)) break; await sleep(200); }

  /* 1) 晨间：4 名住户，照明/工匠房已建 */
  await js(`(()=>{
    const s = KN.createRun(556677);
    s.phase = 'settle';
    s.night = 1;
    s.gold = 150;
    s.food = 30;
    s.facilities = { kitchen: false, lighting: true, radio: false, clinic: false, workshop: true };
    s.house.humans = [
      { name: '室友·小周', tag: '本屋住户', loyalty: 100 },
      { name: '观察员 B' },
      { name: '观察员 C' },
      { name: '探索员 D' }
    ];
    KN.ensureHumans(s);
    s.settle = { night: 1, sheltered: 1, killed: 0, wrong: 0, gold: 10, food: -1, humans: 4, correctRate: 1, events: [], jobGold: 0, jobFood: 0, yields: [] };
    localStorage.setItem('knocknight.save.v1', JSON.stringify(s));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('继续存档进入晨间', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  check('晨间住户列表显示 4 人', await js(`document.querySelectorAll('#resident-list-dawn [data-human]').length`) === 4);

  const humanIds = await js(`JSON.parse(localStorage.getItem('knocknight.save.v1')).house.humans.map(h=>h.id)`);
  check('住户均有 id', humanIds.length === 4 && humanIds.every(Boolean), humanIds.join(','));

  /* 2) 弹层：8 个岗位，观察/探索可用并可分配 */
  await js(`document.querySelectorAll('#resident-list-dawn [data-human]')[1].click()`);
  await sleep(350);
  check('点击住户打开弹层', await js(`document.getElementById('resident-modal').classList.contains('on')`) === true);
  check('岗位按钮共 8 个', await js(`document.querySelectorAll('#rm-job-buttons .rm-job-btn').length`) === 8);
  check('观察岗位可用', await js(`document.querySelector('#rm-job-buttons [data-job="scout"]').disabled === false`));
  check('探索岗位可用', await js(`document.querySelector('#rm-job-buttons [data-job="explore"]').disabled === false`));
  await js(`document.querySelector('#rm-job-buttons [data-job="scout"]').click()`);
  await sleep(300);
  check('分配观察后弹层状态更新', (await txt('#rm-job-state')).includes('观察'), await txt('#rm-job-state'));
  await js(`document.getElementById('rm-close').click()`);
  await sleep(250);

  await js(`document.querySelectorAll('#resident-list-dawn [data-human]')[2].click()`);
  await sleep(300);
  await js(`document.querySelector('#rm-job-buttons [data-job="scout"]').click()`);
  await sleep(250);
  await js(`document.getElementById('rm-close').click()`);
  await sleep(250);
  await js(`document.querySelectorAll('#resident-list-dawn [data-human]')[3].click()`);
  await sleep(300);
  await js(`document.querySelector('#rm-job-buttons [data-job="scout"]').click()`);
  await sleep(250);
  await js(`document.getElementById('rm-close').click()`);
  await sleep(250);
  await js(`document.querySelectorAll('#resident-list-dawn [data-human]')[0].click()`);
  await sleep(300);
  await js(`document.querySelector('#rm-job-buttons [data-job="explore"]').click()`);
  await sleep(250);

  let s = await save();
  const byName = name => (s.house.humans || []).find(h => h.name === name);
  check('3 名住户已分配观察', ['观察员 B', '观察员 C', '探索员 D'].every(n => byName(n).assignment === 'scout'));
  check('1 名住户已分配探索', byName('室友·小周').assignment === 'explore');
  check('晨间住户列表显示观察/探索岗位', (await txt('#resident-list-dawn')).includes('观察') && (await txt('#resident-list-dawn')).includes('探索'));

  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-jobs.png', Buffer.from(r.result.data, 'base64'));
  });
  await js(`document.getElementById('rm-close').click()`);
  await sleep(250);

  /* 3) 进入下一夜：警觉 3 + 2（观察加成上限） = 5，并显示 5 点 */
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(500);
  check('进入夜晚界面', await js(`document.getElementById('screen-night').classList.contains('active')`) === true);
  s = await save();
  check('观察加成封顶 +2', s.alertBonus === 2 && s.alert === 5, `alert=${s.alert}, bonus=${s.alertBonus}`);
  check('警觉显示 5 个点亮圆点', await js(`document.querySelectorAll('.alert-dots .dot.on').length`) === 5);
  const alertTitle = await js(`document.querySelector('.alert-dots').title || ''`);
  check('警觉圆点提示观察加成', alertTitle.includes('5/5') && alertTitle.includes('观察加成 +2'), alertTitle);
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-jobs-alert.png', Buffer.from(r.result.data, 'base64'));
  });

  /* 4) 养伤状态：刷新后通用住户显示养伤且只能待命 */
  await js(`(()=>{
    const x = JSON.parse(localStorage.getItem('knocknight.save.v1'));
    x.phase = 'settle';
    const h = x.house.humans.find(h => h.name === '探索员 D');
    h.hurt = 1;
    h.assignment = 'idle';
    x.settle = { night: x.night, sheltered: 0, killed: 0, wrong: 0, gold: 0, food: 0, humans: x.house.humans.length, correctRate: 0, events: [], jobGold: 0, jobFood: 0, yields: [{ id: 'explore', name: '探索', amount: 0, kind: 'hurt', label: '探索员 D 受伤，休养一夜' }] };
    localStorage.setItem('knocknight.save.v1', JSON.stringify(x));
    location.reload();
  })()`);
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(500);
  check('养伤住户在晨间列表标记养伤', (await txt('#resident-list-dawn')).includes('养伤'));
  await js(`(()=>{ const els=[...document.querySelectorAll('#resident-list-dawn [data-human]')]; const el=els.find(e=>(e.textContent||'').includes('探索员 D')); if(el) el.click(); })()`);
  await sleep(350);
  check('养伤住户弹层角色带养伤中', (await txt('#rm-role')).includes('养伤中'), await txt('#rm-role'));
  check('养伤时岗位按钮仍为 8 个', await js(`document.querySelectorAll('#rm-job-buttons .rm-job-btn').length`) === 8);
  check('养伤时守夜/观察/探索禁用', await js(`
    ['guard','scout','explore'].every(j => document.querySelector('#rm-job-buttons [data-job="'+j+'"]').disabled === true)
  `));
  check('养伤时待命可用', await js(`document.querySelector('#rm-job-buttons [data-job="idle"]').disabled === false`));
  const jobHint = await txt('#rm-job-hint');
  check('养伤提示说明今天只能休息', jobHint.includes('正在养伤') && jobHint.includes('只能休息'), jobHint);
  const exploreBtn = await js(`(()=>{ const b=document.querySelector('#rm-job-buttons [data-job="explore"]'); return { title:b.title, small:b.querySelector('small').textContent }; })()`);
  check('养伤岗位按钮说明', exploreBtn.title.includes('正在养伤') && exploreBtn.small.includes('养伤中'), JSON.stringify(exploreBtn));
  check('晨间复盘显示岗位产出标签', (await txt('#dawn-lines')).includes('探索员 D 受伤'), (await txt('#dawn-lines')).slice(0, 140));
  await send('Page.captureScreenshot', { format: 'png' }).then(r => {
    if (r.result && r.result.data) fs.writeFileSync(OUT + '/m5-jobs-hurt.png', Buffer.from(r.result.data, 'base64'));
  });

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
