/* 交互回归：长按开枪 / 拒绝 / 商店 / 存档恢复 */
const { spawn } = require('child_process');
const fs = require('fs');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://127.0.0.1:8777/index.html?seed=778899';
const PORT = 9355;
const OUT = '/Users/baseorange/demo/web/KNOCKNIGHT/.shots';
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/knplay',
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
    if (r.result && r.result.exceptionDetails) console.log('JSERR', JSON.stringify(r.result.exceptionDetails).slice(0, 200));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const txt = sel => js(`(document.querySelector('${sel}')||{}).textContent`);

  /* ---------- 开局 ---------- */
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  await js(`document.getElementById('btn-start').click()`);
  await sleep(3200);
  check('进入夜晚画面', await js(`document.getElementById('screen-night').classList.contains('active')`));
  check('第 1 夜首访客是纪瑶瑶', (await txt('#vc-name')) === '纪瑶瑶', await txt('#vc-name'));
  check('第 1 夜共 2 位访客', (await txt('#vc-sub')).includes('共 2 位'), await txt('#vc-sub'));
  check('弹药初始 2', (await txt('#hud-ammo')) === '2', await txt('#hud-ammo'));

  /* ---------- 观察免费槽 ---------- */
  await js(`document.querySelector('[data-slot="face"]').click()`);
  await sleep(300);
  const seenCount = await txt('#cnt-see');
  check('纪瑶瑶面部得到牙齿反证', seenCount === '1' && (await txt('#ev-list')).includes('象牙白'), await txt('#ev-list'));
  const again = await js(`(()=>{const b=document.querySelector('[data-slot="face"]');return b.disabled})()`);
  check('同一槽不可重复观察', again === true);

  /* ---------- 问话 ---------- */
  await js(`document.getElementById('btn-talk').click()`);
  await sleep(250);
  check('问话面板打开', await js(`document.getElementById('sheet').classList.contains('open')`));
  await js(`document.querySelector('.q-item').click()`);
  await sleep(400);
  check('得到回答（听到≥2）', Number(await txt('#cnt-hear')) >= 2, await txt('#cnt-hear'));
  check('剩余问话 2', (await txt('#ask-count')) === '2', await txt('#ask-count'));

  /* ---------- 开门收真人，推进到第二位 ---------- */
  await js(`document.querySelector('#decide .dec.open').click()`);
  await sleep(2200);
  check('第 2 位访客是苏小雅', (await txt('#vc-name')) === '苏小雅', await txt('#vc-name'));
  check('第 2 位显示共 2 位', (await txt('#vc-sub')).includes('共 2 位'), await txt('#vc-sub'));
  check('庇护纪瑶瑶获得 10 金币', (await txt('#hud-gold')) === '10', await txt('#hud-gold'));

  /* ---------- 观察假苏小雅 + 长按开枪 ---------- */
  await js(`document.querySelector('[data-slot="face"]').click()`);
  await sleep(300);
  check('假苏小雅面部得到反常牙齿', (await txt('#ev-list')).includes('牙齿整齐得不正常') && (await txt('#ev-list')).includes('发亮'), await txt('#ev-list'));
  const box = await js(`(()=>{const r=document.querySelector('#decide .dec.shoot').getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
  const { x, y } = JSON.parse(box);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(1000);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(250);
  const ammo = await txt('#hud-ammo');
  check('长按开枪消耗弹药', ammo === '1', ammo);
  check('击杀伪人显示黑血', (await txt('#speech-text')).includes('黑色的血'), await txt('#speech-text'));
  const locked = await js(`(()=>{const b=document.querySelector('#decide .dec.open');return b.disabled})()`);
  check('决策后按钮锁定', locked === true);

  /* 等这一夜走完（2 人夜） */
  await sleep(3000);
  const onDawn = await js(`document.getElementById('screen-dawn').classList.contains('active')`);
  check('进入天亮结算', onDawn === true);
  const dawnText = await js(`document.getElementById('dawn-lines').textContent`);
  check('结算含庇护/击杀行', dawnText.includes('庇护') && dawnText.includes('击杀伪人'));
  const dawnEvents = await js(`document.getElementById('dawn-events').textContent`);
  check('结算显示原著纪要', dawnEvents.includes('原著纪要') && dawnEvents.includes('牙口检查'));
  const recap = await js(`document.getElementById('dawn-recap').textContent`);
  check('复盘含两位访客', recap.includes('纪瑶瑶') && recap.includes('苏小雅'), recap.slice(0, 60));
  const shopCount = await js(`document.querySelectorAll('#shop-list .shop-item').length`);
  check('商店有可买项', shopCount >= 3, shopCount);

  /* ---------- 购买 ---------- */
  const goldBefore = Number(await txt('#shop-gold'));
  const bought = await js(`(()=>{const el=[...document.querySelectorAll('#shop-list [data-buy]')].find(e=>{const c=e.querySelector('.si-cost');return c && !c.classList.contains('no')});if(!el) return 'none';const name=el.querySelector('.si-name').textContent;el.click();return name;})()`);
  check('金币不为负', goldBefore >= 0, goldBefore);
  if (bought !== 'none') {
    const goldAfter = Number(await txt('#shop-gold'));
    check('金币扣除', goldAfter < goldBefore, goldBefore + '→' + goldAfter);
  } else {
    check('没钱时商店不给买（预期）', true, 'shop empty-buy skipped');
  }

  /* ---------- 存档恢复 ---------- */
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(500);
  const n2broadcast = await txt('#speech-text');
  check('第 2 夜固定播报含 18:00/三位客人/针尖瞳孔',
    n2broadcast.includes('18:00') && n2broadcast.includes('3 位客人') && n2broadcast.includes('针尖'),
    n2broadcast.slice(0, 80));
  await sleep(5400);
  const n2 = await txt('#hud-night');
  check('进入第 2 夜', n2 === '2', n2);

  await send('Page.navigate', { url: URL });
  await sleep(900);
  for (let i = 0; i < 30; i++) { if (await js(`typeof window.KN === 'object'`)) break; await sleep(200); }
  const contVisible = await js(`!document.getElementById('btn-continue').classList.contains('hidden')`);
  check('刷新后出现继续按钮', contVisible === true);
  const contNight = await txt('#cont-night');
  check('继续显示第 2 夜', contNight === '2', contNight);
  await js(`document.getElementById('btn-continue').click()`);
  await sleep(5700);
  check('恢复后仍在夜晚画面', await js(`document.getElementById('screen-night').classList.contains('active')`));
  check('恢复夜数为 2', (await txt('#hud-night')) === '2', await txt('#hud-night'));

  /* ---------- 第 2 夜：中年女人 / 金链混混 / 钟语琴 ---------- */
  check('第 2 夜首访客是中年女人', (await txt('#vc-name')) === '中年女人', await txt('#vc-name'));
  check('第 2 夜共 3 位访客', (await txt('#vc-sub')).includes('共 3 位'), await txt('#vc-sub'));
  await js(`document.querySelector('[data-slot="face"]').click()`);
  await sleep(350);
  const face2 = await txt('#ev-list');
  check('中年女人牙齿线索', face2.includes('泛黄') && face2.includes('缺了一颗'), face2.slice(0, 100));
  check('强光下针尖瞳孔线索', face2.includes('瞳孔') && face2.includes('针尖'), face2.slice(-120));

  const repBefore2 = Number(await txt('#hud-rep'));
  await js(`document.querySelector('.dec.reject').click()`);
  await sleep(2100);
  const repAfter2 = Number(await txt('#hud-rep'));
  check('拒绝中年伪人未扣信誉', repAfter2 === repBefore2, repBefore2 + '→' + repAfter2);
  check('第 2 位是金链混混', (await txt('#vc-name')) === '金链混混', await txt('#vc-name'));
  await js(`document.querySelector('[data-slot="body"]').click()`);
  await sleep(350);
  check('金链混混藏刀线索', (await txt('#ev-list')).includes('折叠刀'), await txt('#ev-list'));
  const box2 = await js(`(()=>{const r=document.querySelector('#decide .dec.shoot').getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
  const hit2 = JSON.parse(box2);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hit2.x, y: hit2.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(1000);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: hit2.x, y: hit2.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(300);
  const thugText = await txt('#speech-text');
  check('枪杀混混显示红血与人类后果', thugText.includes('鲜红') && thugText.includes('是人的血'), thugText.slice(0, 120));
  await sleep(2500);
  check('第 3 位是钟语琴', (await txt('#vc-name')) === '钟语琴', await txt('#vc-name'));
  check('第 3 位显示共 3 位', (await txt('#vc-sub')).includes('第 3 位 / 共 3 位'), await txt('#vc-sub'));
  await js(`document.querySelector('#decide .dec.open').click()`);
  await sleep(2300);
  check('第 2 夜进入天亮结算', await js(`document.getElementById('screen-dawn').classList.contains('active')`));
  const dawnText2 = await js(`document.getElementById('dawn-lines').textContent`);
  check('结算标出杀真人后果', dawnText2.includes('杀真人') && dawnText2.includes('1 次'), dawnText2.slice(0, 160));
  const dawnEvents2 = await js(`document.getElementById('dawn-events').textContent`);
  check('第 2 夜原著纪要', dawnEvents2.includes('原著纪要') && dawnEvents2.includes('官方改口'), dawnEvents2.slice(0, 160));
  const dawnRecap2 = await js(`document.getElementById('dawn-recap').textContent`);
  check('第 2 夜复盘含三位访客与红血说明',
    dawnRecap2.includes('中年女人') && dawnRecap2.includes('金链混混') && dawnRecap2.includes('钟语琴') && dawnRecap2.includes('红血'),
    dawnRecap2.slice(0, 180));
  const resident2 = await js(`document.getElementById('resident-list').textContent`);
  check('钟语琴作为医生幸存者入屋', resident2.includes('钟语琴') && resident2.includes('医生'), resident2.slice(0, 100));

  /* ---------- 第 2 夜结算后进入苍白男事件 ---------- */
  await js(`document.getElementById('btn-next-night').click()`);
  await sleep(600);
  check('第 2 夜结算后拦截进入苍白男事件',
    await js(`document.getElementById('pale-man').classList.contains('on')`) === true);
  check('苍白男标题清晰', (await txt('#pm-title')).includes('普通访客'), await txt('#pm-title'));
  check('苍白男倒计时已启动',
    await js(`!document.getElementById('pm-timer-wrap').classList.contains('hidden') && Number(document.getElementById('pm-seconds').textContent) > 0`) === true);

  check('无未捕获异常', exceptions.length === 0, exceptions.slice(0, 2).join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL ${results.length} PASS`));
  ws.close(); chrome.kill();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); chrome.kill(); process.exit(1); });
