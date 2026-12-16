/* M7 浏览器回归：第 8 夜官方突查面板、三种处置结果、禁用态、自动拒绝与宣传片 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=321';
const PORT = 9391;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knofficial',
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
  if (!targets || !targets.length) throw new Error('Chrome CDP 没有就绪');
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
  const txt = sel => js(`(document.querySelector(${JSON.stringify(sel)})||{}).textContent`);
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
  const saved = async () => js(`JSON.parse(localStorage.getItem('knocknight.save.v1'))`);
  const night8State = (seed, opts) => `(()=>{
    const s = KN.createRun(${seed});
    s.phase='night'; s.night=8; s.gold=${opts.gold}; s.food=100; s.reputation=50;
    if (${!!opts.doorHp}) s.door.hp = ${opts.doorHp || 10};
    s.house.humans = ${JSON.stringify(opts.humans || [])};
    s.house.impostors = ${opts.impostors || 0};
    s.house.impostorList = ${JSON.stringify(opts.impostorList || [])};
    s.over = false;
    KN.completeNight(s, []);
    return s;
  })()`;

  /* ---------- 1. 打点：面板内容、按钮、结果与存档 ---------- */
  await saveState(night8State(801, {
    gold: 100,
    humans: [{ id: 'h1', name: '阿岚', room: 'main', floor: 1 }, { id: 'h2', name: '老陈', room: 'main', floor: 1 }],
    impostors: 1,
    impostorList: [{ id: 'i1', name: '伪人甲', killed: false, room: 'common', floor: 1 }]
  }));
  check('第 8 夜晨间界面激活', await js(`document.getElementById('screen-dawn').classList.contains('active')`) === true);
  const panel = await txt('#dawn-official-raid');
  check('晨间显示官方突查面板', !!panel && panel.includes('除伪部队 · 突查') && panel.includes('灰雨披领队'));
  check('面板显示宣传与突查说明', panel.includes('伪人是不会生病的') && panel.includes('筛查') && panel.includes('不会破门'));
  check('三个处置按钮全部渲染', await js(`document.querySelectorAll('#dawn-official-raid [data-raid-act]').length`) === 3);
  check('待处理标签显示', panel.includes('待处理'));
  await js(`document.getElementById('dawn-official-raid').scrollIntoView({block:'start'})`);
  await sleep(120);
  await shot('m7-official-raid-bribe.png');

  const beforeBribe = await saved();
  const goldBefore = beforeBribe.gold;
  const repBefore = beforeBribe.reputation;
  await js(`document.querySelector('[data-raid-act="bribe"]').click()`);
  await sleep(250);
  const resultPanel = await txt('#dawn-official-raid');
  check('点击打点后金币 -15、声望 -1', await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore - 15 && await js(`Number(document.getElementById('hud-rep').textContent)`) === repBefore - 1);
  check('结果面板显示已处理与打点结果', resultPanel.includes('已处理') && resultPanel.includes('塞钱打点') && resultPanel.includes('404 后面画了个圈'));
  check('处理完后不再显示处置按钮', await js(`document.querySelectorAll('#dawn-official-raid [data-raid-act]').length`) === 0);
  check('工棚金币同步为新的金币数', await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore - 15);
  const savedBribe = await saved();
  check('打点结果写入存档并扣款', savedBribe.officialRaid && savedBribe.officialRaid.resolved && savedBribe.officialRaid.outcome.action === 'bribe' && savedBribe.gold === goldBefore - 15);
  await shot('m7-official-raid-bribe-result.png');

  /* ---------- 2. 拒绝 + 打点禁用 ---------- */
  await saveState(night8State(802, {
    gold: 5, doorHp: 6,
    humans: [{ id: 'h1', name: '阿岚', room: 'main', floor: 1 }]
  }));
  const poorPanel = await txt('#dawn-official-raid');
  check('金币不足时打点按钮禁用并提示费用', await js(`document.querySelector('[data-raid-act="bribe"]').disabled === true`) === true && poorPanel.includes('金币不够（需 15）'));
  check('金币不足时配合与拒绝仍可选', await js(`document.querySelector('[data-raid-act="cooperate"]').disabled === false && document.querySelector('[data-raid-act="refuse"]').disabled === false`) === true);
  const doorBefore = await js(`KN.ensureBuilding && JSON.parse(localStorage.getItem('knocknight.save.v1')).door.hp`);
  await js(`document.querySelector('[data-raid-act="refuse"]').click()`);
  await sleep(250);
  const refusePanel = await txt('#dawn-official-raid');
  const savedRefuse = await saved();
  check('闭门拒绝后门耐久最多降到 1', savedRefuse.door.hp === 1 && savedRefuse.officialRaid.outcome.kind === 'refuse');
  check('拒绝结果为闭门拒绝', refusePanel.includes('闭门拒绝') && refusePanel.includes('拒检') && refusePanel.includes('门板凹进去一块'));
  check('拒绝扣声望并更新 HUD', savedRefuse.reputation === 45 && await js(`Number(document.getElementById('hud-rep').textContent)`) === 45);
  await shot('m7-official-raid-refuse.png');

  /* ---------- 3. 交出伪人：随机目标为唯一伪人时显示黑血结果 ---------- */
  await saveState(night8State(803, {
    gold: 30,
    humans: [],
    impostors: 1,
    impostorList: [{ id: 'i1', name: '伪人甲', killed: false, room: 'common', floor: 1 }]
  }));
  const beforeCoop = await saved();
  const goldBefore3 = beforeCoop.gold;
  await js(`document.querySelector('[data-raid-act="cooperate"]').click()`);
  await sleep(250);
  const coopPanel = await txt('#dawn-official-raid');
  const savedCoop = await saved();
  check('交出伪人后显示伪人线索与诊断文案', coopPanel.includes('交出的是伪人') && coopPanel.includes('没发烧——它不会生病') && coopPanel.includes('黑血'));
  check('交出伪人奖励 10 金币并移除伪人', savedCoop.gold === goldBefore3 + 10 && await js(`Number(document.getElementById('shop-gold').textContent)`) === goldBefore3 + 10 && savedCoop.house.impostorList.length === 0 && savedCoop.house.impostors === 0);
  await shot('m7-official-raid-impostor.png');

  /* ---------- 4. 夜间直接进入下一天：自动闭门拒绝 ---------- */
  await saveState(night8State(804, {
    gold: 100,
    humans: [{ id: 'h1', name: '阿岚', room: 'main', floor: 1 }]
  }));
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(500);
  const savedNext = await saved();
  check('直接进入下一夜会按闭门拒绝自动结算', savedNext.night === 9 && savedNext.officialRaid && savedNext.officialRaid.outcome && savedNext.officialRaid.outcome.action === 'refuse');
  check('自动拒绝后进入第 9 夜', await js(`document.getElementById('screen-night').classList.contains('active')`) === true && await js(`document.getElementById('hud-night').textContent`) === '9');

  /* ---------- 5. 第 7 夜不显示突查面板，第 8 夜播报进入夜间界面 ---------- */
  await saveState(`(()=>{
    const s = KN.createRun(805);
    s.phase='settle'; s.night=7; s.gold=30; s.food=50; s.reputation=50;
    s.over=false;
    s.paleMan={resolved:true,bossCleared:true,willReturn:false};
    s.settle={night:7,sheltered:0,killed:0,wrong:0,gold:2,food:-1,foodLeft:49,humans:s.house.humans.length,correctRate:1,events:[]};
    return s;
  })()`);
  check('第 7 夜晨间没有突查面板', (await js(`document.getElementById('dawn-official-raid').innerHTML`)) === '');
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(700);
  const speech = await txt('#speech-text');
  const afterNight = await saved();
  check('第 8 夜进入夜间界面并显示长篇宣传播报', await js(`document.getElementById('screen-night').classList.contains('active')`) === true && speech.includes('安全样本') && speech.includes('伪人是不会生病的'), `night=${afterNight.night} phase=${afterNight.phase} screen=${await js(`document.querySelector('.screen.active') && document.querySelector('.screen.active').id`)} speech=${String(speech).slice(0, 40)}`);
  check('宣传播报使用长播报样式', await js(`document.getElementById('speech-text').classList.contains('broadcast') && document.getElementById('speech-text').classList.contains('long-broadcast')`) === true, `class=${await js(`document.getElementById('speech-text').className`)}`);
  await shot('m7-official-raid-broadcast.png');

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
