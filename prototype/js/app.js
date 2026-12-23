/* KNOCKNIGHT · 界面与流程 */
(function () {
  'use strict';

  const D = window.KNDATA;
  const KN = window.KN;
  const Art = window.KNArt;
  const SFX = window.KNSFX || {
    init() { return null; },
    play() {},
    toggle() { return false; },
    ambience() {},
    isEnabled() { return false; }
  };
  const SAVE_KEY = 'knocknight.save.v1';

  const el = id => document.getElementById(id);
  const qs = (s, r) => (r || document).querySelector(s);
  const qsa = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ------------------------------------------------------------ 运行时状态 */
  let st = null;
  let ui = {
    tab: 'see',
    see: [],
    hear: [],
    locked: false,
    closeupTimer: null,
    holding: false,
    holdStart: 0,
    holdRaf: 0,
    expTeam: [],
    expPlan: null,
    expMap: 'supermarket',
    groupFilter: 'all'
  };
  let paleTimer = null;
  let paleSaveAcc = 0;
  let paleWarned = false;

  /* ------------------------------------------------------------------ 缩放 */
  function fit() {
    const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    document.documentElement.style.setProperty('--s', String(s));
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 120));

  /* ------------------------------------------------------------------ 通用 */
  let toastTimer = null;
  function toast(msg, ms) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2000);
  }

  function showScreen(name) {
    qsa('.screen').forEach(s => {
      s.classList.remove('active', 'fade-in');
      if (s.id === 'screen-' + name) {
        s.classList.add('active', 'fade-in');
      }
    });
  }

  function pulse(id) {
    const n = el(id).parentElement;
    n.classList.remove('pulse');
    void n.offsetWidth;
    n.classList.add('pulse');
  }

  function fmt(n) { return (n >= 0 ? '' : '−') + Math.abs(n); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
    ));
  }

  /* -------------------------------------------------------------- 存档读写 */
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    } catch (e) {
      window.__saveErr = String(e && e.message || e);
      if (window.console) console.warn('[knocknight] save failed:', window.__saveErr);
    }
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || typeof s.night !== 'number' || s.phase === 'over') return null;
      return s;
    } catch (e) { return null; }
  }
  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }

  /* ------------------------------------------------------------------ HUD */
  function renderHUD() {
    if (!st) return;
    el('hud-night').textContent = st.night;
    const mins = 23 * 60 + 50 + (st.vi || 0) * 11;
    const hh = String(Math.floor((mins % 1440) / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    el('hud-clock').textContent = hh + ':' + mm;
    el('hud-gold').textContent = st.gold;
    el('hud-food').textContent = st.food;
    el('hud-rep').textContent = st.reputation;
    el('hud-ammo').textContent = st.ammo;

    const pct = Math.max(0, st.door.hp / st.door.max) * 100;
    el('door-fill').style.width = pct + '%';
    qs('.door-bar').classList.toggle('low', pct < 34);
    const dl = D.DOORS.find(d => d.level === st.door.level);
    el('door-label').textContent = dl.name + ' ' + Math.max(0, Math.round(st.door.hp)) + '/' + st.door.max;
    renderResidents();
    renderOfficialRaid();
    renderResistance();
    renderCommune();
    renderUnitedFront();
    renderNewHumans();
  }

  /* --------------------------------------------------------- 屋里的人 */
  function jobNameOf(id) {
    const j = (D.JOBS || []).find(x => x.id === id);
    return j && j.id !== 'idle' ? j.name : '';
  }

  function rememberHumans() {
    if (KN.ensureHumans) KN.ensureHumans(st);
  }

  function renderResidents() {
    const lists = qsa('[data-resident-list]');
    if (!lists.length || !st) return;
    rememberHumans();
    const humans = st.house.humans || [];
    qsa('[data-resident-count]').forEach(c => { c.textContent = humans.length + ' 人'; });
    const html = humans.map(h => {
      const canon = h.canon ? D.CANON.find(c => c.id === h.canon) : null;
      const job = jobNameOf(h.assignment);
      const jobText = job ? ' · ' + job : '';
      const floorText = (KN.floorDef && KN.floorDef(h.floor || 1) ? KN.floorDef(h.floor || 1).name : '一层');
      if (canon) {
        const role = h.survivorType ? h.survivorType + ' · ' + canon.role : canon.role;
        const artId = canon.art || canon.id;
        return `<button class="resident canon" data-human="${h.id}" data-canon="${canon.id}" title="查看档案与岗位">
          <span class="res-thumb">${Art.npcPortrait(artId)}<img src="assets/art/npc/canon-${artId}.png" alt="" onerror="this.style.display='none'"></span>
          <span class="res-info"><b>${h.name}</b><small>${role}${jobText} · ${floorText}${h.away ? ' · 探索中' : ''}${h.hurt > 0 ? ' · 养伤' : ''}</small></span>
        </button>`;
      }
      return `<button class="resident" data-human="${h.id}" title="查看档案与岗位">
        <span class="res-dot"></span>
        <span class="res-info"><b>${h.name}</b><small>${h.profession || h.survivorType || h.tag || '屋内住户'}${jobText} · ${floorText}${h.away ? ' · 探索中' : ''}${h.hurt > 0 ? ' · 养伤' : ''}</small></span>
      </button>`;
    }).join('');
    lists.forEach(list => { list.innerHTML = html; });
  }

  function openResidentModal(humanId) {
    if (!st) return;
    rememberHumans();
    const h = st.house.humans.find(x => x.id === humanId) ||
      st.house.humans.find(x => x.canon === humanId);
    if (!h) return;
    const c = h.canon ? D.CANON.find(x => x.id === h.canon) : null;
    if (c) {
      const artId = c.art || c.id;
      el('rm-art').innerHTML = Art.npcPortrait(artId) + `<img src="assets/art/npc/canon-${artId}.png" alt="${h.name}" onerror="this.style.display='none'">`;
    } else {
      el('rm-art').innerHTML = `<div class="rm-generic"><span>${(h.name || '?').slice(0, 1)}</span></div>`;
    }
    el('rm-kicker').textContent = c ? '原著同伴' : (h.tag === '投奔者' ? '投奔者' : '屋内住户');
    el('rm-name').textContent = h.name;
    el('rm-role').textContent = (c
      ? (h.survivorType ? h.survivorType + ' · ' + c.role : c.role)
      : `${h.profession || '住户'} · Lv.${h.level || 1} · 忠诚 ${h.loyalty == null ? 100 : h.loyalty}`) + (h.away ? ' · 探索中' : '') + (h.hurt > 0 ? ' · 养伤中' : '');
    el('rm-bio').textContent = c
      ? (h.bio || c.bio)
      : `${h.trait || '普通人'}。${h.tag === '投奔者' ? '天亮时投奔到这里，愿意用工作换一张床位。' : '原本就住在这间屋里。'}`;
    el('rm-quote').textContent = c
      ? '「' + (h.quote || c.quote) + '」'
      : '「先让我干活吧。」';
    renderJobMenu(h);
    renderRoomMenu(h);
    renderFloorMenu(h);
    el('resident-modal').classList.add('on');
  }

  function renderJobMenu(h) {
    const wrap = el('rm-job-buttons');
    if (!wrap) return;
    const current = jobNameOf(h.assignment) || '待命';
    el('rm-job-state').textContent = '当前：' + current;
    const canAssign = st.phase === 'settle';
    const hurt = h.hurt > 0;
    const away = !!h.away;
    wrap.innerHTML = (D.JOBS || []).map(j => {
      const locked = !!j.facility && !st.facilities[j.facility];
      const active = (h.assignment || 'idle') === j.id;
      const fac = j.facility ? (D.FACILITIES || []).find(f => f.id === j.facility) : null;
      const resting = hurt && j.id !== 'idle';
      const tip = away ? '正在夜间探索，天亮前不能安排岗位' : locked ? `需要${fac ? fac.name : '设施'}` : resting ? '正在养伤，今天需要休息' : j.desc;
      return `<button class="rm-job-btn ${active ? 'active' : ''}" data-assign="${h.id}" data-job="${j.id}"
        ${(!canAssign || locked || resting || away) ? 'disabled' : ''} title="${tip}">
        <b>${j.name}</b><small>${away ? '探索中：天亮前不可用' : locked ? '未解锁：' + (fac ? fac.name : '设施') : resting ? '养伤中：今天需要休息' : j.desc}</small>
      </button>`;
    }).join('');
    el('rm-job-hint').textContent = away
      ? `${h.name}正在夜间探索，天亮前不能安排岗位。`
      : hurt
        ? `${h.name}正在养伤，今天只能休息。`
        : canAssign
          ? '天亮时结算岗位产出。每人只能担任一个岗位。'
          : '岗位只能在白天结算时安排。';
  }

  function renderRoomMenu(h) {
    const wrap = el('rm-room-buttons');
    if (!wrap) return;
    const room = KN.roomDef(h.room || 'main') || { name: '主宿舍' };
    const summary = KN.roomSummary(st);
    el('rm-room-state').textContent = `当前：${room.name}${KN.roomProtected(st, room.id) ? '（受保护）' : ''}`;
    const canAssign = st.phase === 'settle';
    const away = !!h.away;
    wrap.innerHTML = (D.ROOMS || []).map(r => {
      const locked = !KN.roomUnlocked(st, r.id);
      const active = (h.room || 'main') === r.id;
      const used = KN.roomCount(st, r.id, false, h.floor || 1) - (active ? 1 : 0);
      const full = r.capacity != null && !active && used >= r.capacity;
      const protectedNow = KN.roomProtected(st, r.id);
      const tip = locked
        ? `门耐久升到 Lv.${r.unlockDoorLevel || 5} 后解锁`
        : full
          ? '已住满'
          : `${protectedNow ? '受保护' : '不受保护'}${r.capacity != null ? ` · ${used}/${r.capacity}` : ''}`;
      return `<button class="rm-job-btn ${active ? 'active' : ''}" data-room-assign="${h.id}" data-room="${r.id}"
        ${(!canAssign || locked || full || away) ? 'disabled' : ''} title="${away ? '正在夜间探索，天亮前不能换房间' : tip}">
        <b>${r.name}</b><small>${away ? '探索中' : locked ? '未解锁：门 Lv.' + (r.unlockDoorLevel || 5) : `${full ? '已满' : protectedNow ? '受保护' : '不受保护'}${r.capacity != null ? ' · ' + used + '/' + r.capacity : ''}`}</small>
      </button>`;
    }).join('');
    el('rm-room-hint').textContent = away
      ? `${h.name}正在夜间探索，天亮前不能更换房间。`
      : summary.protectionActive
        ? `本层已保护 ${summary.floorProtected}/${summary.floorHumans} 人；主宿舍与重要房间在门 Lv.5 后生效。`
        : `门当前 Lv.${st.door.level}；升到 Lv.5 后房间保护生效。`;
  }

  function renderFloorMenu(h) {
    const wrap = el('rm-floor-buttons');
    if (!wrap || !KN.buildingSummary) return;
    const summary = KN.buildingSummary(st);
    const current = KN.floorDef(h.floor || 1) || { name: '一层' };
    el('rm-floor-state').textContent = `当前：${current.name}`;
    const canMove = st.phase === 'settle';
    const away = !!h.away;
    wrap.innerHTML = summary.floors.filter(f => f.unlocked).map(f => {
      const active = (h.floor || 1) === f.floor;
      const full = !active && f.humans >= f.capacity;
      return `<button class="rm-job-btn ${active ? 'active' : ''}" data-floor-move="${h.id}" data-floor="${f.floor}"
        ${(!canMove || active || full || away) ? 'disabled' : ''} title="${away ? '正在夜间探索，天亮前不能迁移楼层' : active ? '当前所在楼层' : full ? '该层床位已满' : `迁移到${f.name}`}">
        <b>${f.name}</b><small>${away ? '探索中' : full ? '已满' : `${f.humans}/${f.capacity} 床位`}${active ? ' · 当前' : ''}</small>
      </button>`;
    }).join('');
    el('rm-floor-hint').textContent = away
      ? `${h.name}正在夜间探索，天亮前不能迁移楼层。`
      : `每层 ${summary.perFloor} 床位；各层独立计容量、房间保护和炮塔。只能在白天迁移住户。`;
  }

  function onAssign(humanId, jobId) {
    const r = KN.assignJob(st, humanId, jobId);
    if (!r.ok) { toast(r.reason); return; }
    toast(r.text);
    SFX.play('click', 560);
    renderHUD();
    renderShop();
    renderJobMenu(r.human);
    save();
  }

  function onAssignRoom(humanId, roomId) {
    const r = KN.assignRoom(st, humanId, roomId);
    if (!r.ok) { toast(r.reason); return; }
    toast(r.text);
    SFX.play('click', 560);
    renderHUD();
    renderJobMenu(r.human);
    renderRoomMenu(r.human);
    save();
  }

  function onMoveFloor(humanId, floorNo) {
    const r = KN.moveHumanFloor(st, humanId, Number(floorNo));
    if (!r.ok) { toast(r.reason); return; }
    toast(r.text);
    SFX.play('click', 600);
    renderHUD();
    renderResidents();
    renderShop();
    const h = st.house.humans.find(x => x.id === humanId);
    if (h) {
      renderRoomMenu(h);
      renderFloorMenu(h);
    }
    save();
  }

  function closeResidentModal() {
    el('resident-modal').classList.remove('on');
  }

  function renderDots() {
    qsa('.alert-dots .dot').forEach((d, i) => d.classList.toggle('on', i < st.alert));
    const box = qs('.alert-dots');
    if (box) box.title = `警觉值 ${Math.max(0, st.alert)}/5${st.alertBonus ? ` · 观察加成 +${st.alertBonus}` : ''}`;
  }

  /* ------------------------------------------------------------- 行动条 */
  function renderActions() {
    const v = KN.current(st);
    if (!v) return;
    qsa('#actions .act[data-slot]').forEach(btn => {
      const slotId = btn.dataset.slot;
      const slot = D.SLOTS.find(s => s.id === slotId);
      const done = v.revealed.includes(slotId);
      btn.classList.toggle('done', done);
      const short = st.alert < slot.cost;
      btn.disabled = done || short;
      btn.querySelector('.tick').textContent = '';
    });
    const left = 3 - v.asked.length;
    el('ask-count').textContent = left > 0 ? left : '0';
    el('btb-talk') && 0;
    el('btn-talk').disabled = left <= 0;
    el('btn-talk').style.opacity = left <= 0 ? .4 : 1;
  }

  /* ------------------------------------------------------------- 证据列表 */
  function renderEvidence() {
    const list = el('ev-list');
    const data = ui.tab === 'see' ? ui.see : ui.hear;
    el('cnt-see').textContent = ui.see.length;
    el('cnt-hear').textContent = ui.hear.length;
    qsa('.ev-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === ui.tab));

    if (!data.length) {
      list.innerHTML = '<li class="empty">' +
        (ui.tab === 'see' ? '还没看见什么。可以观察，也可以先问两句。' : '你还没开口。') + '</li>';
      return;
    }
    list.innerHTML = data.map(item => {
      const cls = item.tone === 'warn' ? 'warn' : item.tone === 'good' ? 'good' : item.tone === 'muted' ? 'muted' : item.tone === 'quote' ? 'quote' : '';
      return `<li class="${cls}">${item.text}</li>`;
    }).join('');
    list.scrollTop = list.scrollHeight;
  }

  function pushSee(entries) {
    entries.forEach(e => ui.see.push({ text: e.text, tone: e.tone }));
    renderEvidence();
  }
  function pushHear(text) {
    ui.hear.push({ text, tone: 'quote' });
    renderEvidence();
  }

  /* ------------------------------------------------------------- 视口渲染 */
  function renderFigure() {
    const v = KN.current(st);
    el('art').innerHTML = Art.figure(v);
  }

  function renderCloseup(slot) {
    const v = KN.current(st);
    el('art').innerHTML = Art.closeup(slot, v);
    el('art').classList.add('zoom');
    clearTimeout(ui.closeupTimer);
    ui.closeupTimer = setTimeout(backToDoor, 6000);
  }

  function backToDoor() {
    clearTimeout(ui.closeupTimer);
    if (!KN.current(st)) return;
    renderFigure();
    el('art').classList.remove('zoom');
  }

  function badge(text) {
    const b = el('observe-badge');
    el('observe-badge-text').textContent = text;
    b.classList.remove('hidden');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.add('hidden'), 2200);
  }

  /* ------------------------------------------------------------- 访问者 */
  function renderVisitor() {
    const v = KN.current(st);
    if (!v) return;
    ui.see = [];
    ui.hear = [];
    ui.tab = 'see';
    ui.locked = false;

    el('vc-name').textContent = v.name;
    el('vc-tag').textContent = v.tag.name;
    if (v.canon) el('vc-tag').textContent = v.tag.name + ' · 原著';
    el('vc-sub').textContent = '门外 · 第 ' + (st.vi + 1) + ' 位 / 共 ' + st.visitors.length + ' 位';

    el('speech-who').textContent = v.tag.name;
    el('speech-text').textContent = v.tag.line;
    el('speech-text').classList.remove('faded');
    el('speech-text').classList.remove('broadcast', 'long-broadcast');

    renderFigure();
    renderHUD();
    renderDots();
    renderActions();
    renderEvidence();
    setDecisionEnabled(true);

    el('knock-flash').classList.remove('on');
    void el('knock-flash').offsetWidth;
    el('knock-flash').classList.add('on');
    el('screen-night').classList.add('shake');
    setTimeout(() => el('screen-night').classList.remove('shake'), 460);
    SFX.play('knock');
  }

  function setDecisionEnabled(on) {
    qsa('#decide .dec').forEach(b => {
      b.disabled = !on;
      if (b.dataset.act === 'shoot') b.classList.toggle('empty', st.ammo <= 0);
    });
    el('shoot-sub').textContent = st.ammo > 0 ? '长按 0.8s' : '没有子弹';
  }

  /* ------------------------------------------------------------- 观察 */
  function onObserve(slotId) {
    if (!st || ui.locked) return;
    const r = KN.observe(st, slotId);
    if (!r.ok) { toast(r.reason); return; }

    pushSee(r.entries);
    renderCloseup(slotId);
    renderActions();
    renderHUD();
    renderDots();
    SFX.play('click', 520);

    const warn = r.entries.some(e => e.tone === 'warn');
    badge(warn ? '看见了什么' : '没看出问题');
    if (navigator.vibrate) navigator.vibrate(warn ? [18, 40, 18] : 12);
  }

  /* ------------------------------------------------------------- 问话 */
  function openSheet() {
    const v = KN.current(st);
    if (!v) return;
    const left = 3 - v.asked.length;
    el('sheet-left').textContent = '还剩 ' + left + ' 句';
    el('q-list').innerHTML = D.QUESTIONS.map(q =>
      `<button class="q-item ${v.asked.includes(q.id) ? 'asked' : ''}" data-q="${q.id}"
        ${v.asked.includes(q.id) || left <= 0 ? 'disabled' : ''}>${q.text}
        ${left <= 0 && !v.asked.includes(q.id) ? '<span style="font-size:17px;color:#56534a">问不了了</span>' : ''}
      </button>`).join('');
    el('sheet').classList.add('open');
  }
  function closeSheet() { el('sheet').classList.remove('open'); }

  function onAsk(qid) {
    const q = D.QUESTIONS.find(x => x.id === qid);
    const r = KN.ask(st, qid);
    if (!r.ok) { toast(r.reason); return; }
    closeSheet();
    pushHear('你问：「' + q.text + '」');
    setTimeout(() => {
      pushHear('他答：' + r.text);
      el('speech-text').textContent = '「' + r.text + '」';
      el('speech-who').textContent = KN.current(st).name;
      el('speech-text').classList.remove('faded');
      SFX.play('click', 380);
      renderActions();
    }, 220);
  }

  /* ------------------------------------------------------------- 决策 */
  function onDecide(action) {
    if (!st || ui.locked) return;
    const v = KN.current(st);
    if (!v) return;
    if (action === 'shoot' && st.ammo <= 0) { toast('没有子弹了'); return; }

    const r = KN.decide(st, action);
    if (!r.ok) { toast(r.reason || '做不了'); return; }
    ui.locked = true;
    setDecisionEnabled(false);

    if (action === 'shoot') {
      SFX.play('gun');
      el('flash').classList.remove('on');
      void el('flash').offsetWidth;
      el('flash').classList.add('on');
      el('screen-night').classList.add('shake');
      setTimeout(() => el('screen-night').classList.remove('shake'), 420);
      if (navigator.vibrate) navigator.vibrate([30, 30, 60]);
    } else if (action === 'open') {
      SFX.play('door');
    } else {
      SFX.play('click', 220);
    }

    el('speech-who').textContent = r.blood === 'black'
      ? '结果 · 黑血（伪人）'
      : r.blood === 'red'
        ? '结果 · 红血（真人）'
        : '结果';
    el('speech-text').textContent = r.text;
    el('speech-text').classList.add('faded');
    renderHUD();
    pulse('hud-gold');

    if (r.loot) setTimeout(() => toast('从他身上搜到：' + r.loot), 900);
    if (r.grim) setTimeout(() => toast('你记住了一张脸。', 2200), 1400);

    setTimeout(advance, action === 'shoot' ? 2400 : 1800);
  }

  function advance() {
    if (!st) return;
    const n = KN.nextVisitor(st);
    if (!n.done) {
      renderVisitor();
      return;
    }
    endNight();
  }

  /* ------------------------------------------------------------- 夜晚结束 */
  function endNight() {
    const settle = KN.finishNight(st);
    if (settle && settle.pending) {
      save();
      showEntity();
      return;
    }
    save();
    renderDawn(settle);
    showScreen('dawn');
    SFX.play('dawn');
    if (st.over) {
      setTimeout(() => renderOver(), 900);
    }
  }

  function renderDawn(settle) {
    ui.expTeam = [];
    renderHUD();
    el('dawn-night').textContent = st.night;
    el('dawn-sub').textContent = settle.over
      ? '门没能守住。'
      : settle.starving
        ? '厨房空了。饿着的人，明天会看错东西。'
        : '外面的光没有来，但你活到了早上。';

    const wrongLabel = st.visitors.some(v => v.verdict === 'shoot' && !v.isImpostor) ? '杀真人 / 误判' : '杀错 / 误判';
    const rows = [
      ['庇护', '+' + settle.sheltered + ' 人', settle.sheltered ? 'pos' : 'zero'],
      ['击杀伪人', settle.killed + ' 个', settle.killed ? 'pos' : 'zero'],
      [wrongLabel, settle.wrong + ' 次', settle.wrong ? 'neg' : 'zero'],
      ['金币', fmt(settle.gold), settle.gold > 0 ? 'pos' : 'zero'],
      ['食物消耗', fmt(settle.food), settle.food < 0 ? 'neg' : 'pos'],
      ['屋内人数', settle.humans + ' 人', 'zero'],
      ['正确率', Math.round(settle.correctRate * 100) + '%', 'zero']
    ];
    if (settle.yields && settle.yields.length) {
      rows.push(['岗位产出', settle.yields.map(y => y.label || (y.name + ' +' + y.amount)).join(' · '), 'pos']);
    }
    if (settle.nightLoss) {
      rows.push(['夜半失踪', settle.nightLoss + ' 人', 'neg']);
    }
    if (settle.rooms) {
      rows.push([
        '房间保护',
        settle.rooms.protectionActive
          ? `${settle.rooms.protectedHumans} 人受保护` + (settle.rooms.vulnerableHumans ? ` · ${settle.rooms.vulnerableHumans} 人无保护` : '')
          : '门未到 Lv.5',
        settle.rooms.vulnerableHumans ? 'zero' : 'pos'
      ]);
      if (settle.rooms.toxin) {
        rows.push(['夜间毒素', `${settle.rooms.toxin.affected} 人沉睡`, 'neg']);
      }
    }
    if (settle.commune) {
      const cd = settle.commune.delta || {};
      const parts = [];
      if (cd.gold) parts.push(`金币 +${cd.gold}`);
      if (cd.food) parts.push(`食物 +${cd.food}`);
      if (cd.reputation) parts.push(`声望 +${cd.reputation}`);
      rows.push(['燧明公社', `${settle.commune.label || '公社供给'}${parts.length ? ' · ' + parts.join(' · ') : ''}`, 'pos']);
    }
    if (settle.newHumans) {
      const nd = settle.newHumans.delta || {};
      const parts = [];
      if (nd.food) parts.push(`食物 ${nd.food > 0 ? '+' : ''}${nd.food}`);
      if (nd.reputation) parts.push(`声望 ${nd.reputation > 0 ? '+' : ''}${nd.reputation}`);
      rows.push([
        '新人类供给',
        `${settle.newHumans.label || '合作户'}${parts.length ? ' · ' + parts.join(' · ') : ''}`,
        nd.reputation < 0 ? 'neg' : 'pos'
      ]);
    }
    if (settle.entity) {
      rows.push([
        '屋内清查',
        settle.entity.success
          ? `清除 ${settle.entity.killed} 个`
          : `误杀 ${settle.entity.mistakes} 人`,
        settle.entity.success ? 'pos' : 'neg'
      ]);
      if (settle.entity.asked || settle.entity.observed || settle.entity.votes) {
        rows.push([
          '清查过程',
          `问话 ${settle.entity.asked || 0} · 观察 ${settle.entity.observed || 0} · 投票 ${settle.entity.votes || 0}`,
          'zero'
        ]);
      }
    }
    const battle = settle.battle || st.battle;
    if (battle) {
      rows.push([
        '炮塔迎击',
        battle.held
          ? `击退 ${battle.killed} 个 · 伤害 ${battle.damage}${battle.searchlight ? ` · 探照灯 +${battle.lightBonus}/发` : ''}`
          : `击退 ${battle.killed}/${battle.impostors} · 伤害 ${battle.damage}${battle.searchlight ? ` · 探照灯 +${battle.lightBonus}/发` : ''}`,
        battle.held ? 'pos' : 'neg'
      ]);
    } else if (st.turrets && st.turrets.length) {
      rows.push(['炮塔', `${st.turrets.length} 座 · 弹药 ${KN.turretTotalAmmo(st)}`, 'zero']);
    }
    if (st.facilities && st.facilities.searchlight) {
      const lightDmg = (D.TURRETS && D.TURRETS.searchlightDamageBonus) || 2;
      const lightCut = (D.TURRETS && D.TURRETS.searchlightBreachReduction) || 2;
      rows.push(['探照灯', `夜袭生效 · 炮塔每发 +${lightDmg} · 撞门 −${lightCut}`, 'pos']);
    }
    el('dawn-lines').innerHTML = rows.map(([k, v, cls]) =>
      `<div class="dawn-line"><span>${k}</span><b class="${cls}">${v}</b></div>`).join('');

    const events = [];
    (settle.events || []).forEach(e => events.push(e));
    (st.recap || []).filter(r => r.type === 'starve').forEach(r => events.push(r));
    const eventsHtml = events.map(e => {
      const cls = e.type === 'door' ? 'door' : e.type === 'uneasy' ? 'uneasy' : e.type === 'battle' ? 'battle' : e.type === 'entity' ? 'entity' : '';
      return `<div class="dawn-event ${cls}">${e.text}</div>`;
    }).join('');
    const canonNote = D.CANON_NOTES && D.CANON_NOTES[st.night];
    const noteHtml = canonNote
      ? `<div class="dawn-canon"><h4>原著纪要</h4><p>${canonNote}</p></div>`
      : '';
    el('dawn-events').innerHTML = (eventsHtml + noteHtml) || '<div class="dawn-event uneasy">这一夜很安静。安静得不像话。</div>';

    /* 第 3 夜起，结算时显示区域击杀榜 */
    const boardEl = el('dawn-board');
    if (boardEl) {
      if (settle.killBoard) {
        const rows = settle.killBoard.rows.map(r => `
          <div class="dawn-board-row ${r.you ? 'you' : ''}">
            <span class="bk">#${r.rank}</span>
            <span>${r.name}${r.room ? ' · ' + r.room + '室' : ''}</span>
            <b>${r.kills}</b>
          </div>`).join('');
        boardEl.innerHTML = `<div class="dawn-board">
          <h4>${settle.killBoard.area} · 击杀榜</h4>
          ${rows}
          <p class="dawn-board-note">今夜击杀伪人奖励 ${D.ECONOMY.rewards.killImpostor} 金币 · 榜单将在明日房主群公布</p>
        </div>`;
      } else {
        boardEl.innerHTML = '';
      }
    }

    /* 复盘：每位访客的真相 */
    const recap = st.visitors.map(v => {
      const truth = v.isImpostor ? '<span class="rz">伪人</span>' : '人类';
      const lines = KN.explain(st, v);
      const who = v.pair ? '他们' : (v.she ? '她' : '他');
      return `<div class="recap-item">
        <div><span class="who">${v.name}</span> · ${v.tag.name} —— ${who}是 ${truth}</div>
        ${lines.length ? `<div style="margin-top:8px;font-size:19px;color:#8b8577;line-height:1.6">${lines.join('<br>')}</div>` : '<div style="margin-top:8px;font-size:19px;color:#56534a">没有任何可用的证据。你只能猜。</div>'}
      </div>`;
    }).join('');
    el('dawn-recap').innerHTML = '<h4>今晚你面对的是谁</h4>' + recap;

    renderResidents();
    renderShop();
    renderExpedition();
    renderOwnerGroup();
    renderOfficialRaid();
    renderResistance();
    renderCommune();
    renderUnitedFront();
    renderNewHumans();
    el('next-night-no').textContent = st.night + 1;
    el('btn-next-night').textContent = '进入第 ' + (st.night + 1) + ' 夜';
  }

  /* ------------------------------------------------------------ M6 夜间探索 */
  function renderExpedition() {
    const wrap = el('dawn-expedition');
    if (!wrap || !st || !KN.expeditionInfo) return;
    const info = KN.expeditionInfo(st);
    if (info.active) {
      const planLabel = info.active.planName ? ` · 路线：${esc(info.active.planName)}` : '';
      wrap.innerHTML = `<div class="exp-head"><span>夜间探索</span><small>第 ${st.night + 1} 夜 · 队伍已出发</small></div>
        <div class="exp-card active">
          <div class="exp-title">${esc(info.active.name)}${planLabel} · 探索中</div>
          <p class="exp-desc">队员：${esc((info.activeMembers || []).join('、') || '未知')} · 预计天亮返回</p>
          <p class="exp-note">队员离家期间不参与守门、岗位、战斗与屋内袭击；天亮时结算并返回。</p>
        </div>`;
      return;
    }
    const maps = info.maps || [];
    let map = maps.find(m => m.id === ui.expMap) || maps[0];
    if (map) ui.expMap = map.id;
    const team = (ui.expTeam || []).filter(id => (info.candidates || []).some(c => c.id === id));
    ui.expTeam = team;
    const selected = new Set(team);
    const last = info.last;
    const lastHtml = last ? `<div class="exp-result ${esc(last.outcome || '')}">
      <b>探索结算 · ${esc(last.title || '')}${last.planName ? ` · ${esc(last.planName)}` : ''}</b>
      <p>${esc(last.text || '')}</p>
      <small>权衡结果：食物 +${last.food || 0} · 金币 +${last.gold || 0}${last.ammo ? ` · 弹药 +${last.ammo}` : ''}${(last.injured && last.injured.length) ? ' · 受伤：' + esc(last.injured.join('、')) : ''}${(last.dead && last.dead.length) ? ' · 死亡：' + esc(last.dead.join('、')) : ''}</small>
    </div>` : '';
    const mapHtml = maps.map(m => `<button class="exp-map ${m.id === ui.expMap ? 'active' : ''} ${m.unlocked ? '' : 'locked'}" data-exp-map="${esc(m.id)}" ${m.unlocked ? '' : 'disabled'}>
      <b>${esc(m.name)}</b><small>${m.unlocked ? `${m.costFood || 0} 食物 · ${m.unlocked ? `${m.minTeam || 1}-${m.maxTeam || 2} 人` : ''}` : esc(m.lockedReason || '未解锁')}</small>
    </button>`).join('');
    if (!map) {
      wrap.innerHTML = `<div class="exp-head"><span>夜间探索</span><small>暂无地图</small></div>${lastHtml}`;
      return;
    }
    const maxTeam = Math.min((D.EXPLORATION && D.EXPLORATION.teamMax) || 2, map.maxTeam || 2);
    const need = map.costFood || 0;
    const plans = Array.isArray(map.plans) ? map.plans : [];
    let plan = plans.find(p => p.id === ui.expPlan) || plans[0] || null;
    if (plan) ui.expPlan = plan.id;
    const planHtml = plans.length ? `<div class="exp-plans">
        ${plans.map(p => `<button class="exp-plan ${plan && p.id === plan.id ? 'active' : ''}" data-exp-plan="${esc(p.id)}">
          <b>${esc(p.name)}</b><small>${esc(p.desc || '')}</small>
        </button>`).join('')}
        ${plan && plan.eventText ? `<small class="exp-plan-event">路线事件：${esc(plan.eventText)}</small>` : ''}
      </div>` : '';
    const candidates = info.candidates || [];
    const resting = info.resting || [];
    const memberHtml = candidates.length
      ? candidates.map(c => `<button class="exp-member ${selected.has(c.id) ? 'active' : ''}" data-exp-member="${esc(c.id)}">
          <b>${esc(c.name)}</b><small>${esc(c.profession || '住户')} · Lv.${c.level || 1}${selected.has(c.id) ? ' · 已选' : ''}</small>
        </button>`).join('')
      : '<span class="exp-empty">没有可派出的住户</span>';
    const restingHtml = resting.length ? `<small class="exp-resting">养伤中：${esc(resting.map(h => h.name).join('、'))}</small>` : '';
    const disabled = !map.unlocked || team.length < (map.minTeam || 1) || team.length > maxTeam || st.food < need;
    const btnLabel = !map.unlocked
      ? `第 ${map.unlockNight || 1} 夜解锁`
      : st.food < need
        ? `食物不足（需 ${need}）`
        : team.length
          ? `派队出发（-${need} 食物）`
          : '选择队员';
    wrap.innerHTML = `<div class="exp-head"><span>夜间探索</span><small>第 ${st.night + 1} 夜 · 出发准备</small></div>
      ${lastHtml}
      <div class="exp-card ${map.unlocked ? '' : 'locked'}">
        <div class="exp-maps">${mapHtml}</div>
        <p class="exp-desc">${esc(map.desc || '')}</p>
        ${planHtml}
        <div class="exp-team-label">选择队员（${team.length}/${maxTeam}）${restingHtml}</div>
        <div class="exp-team">${memberHtml}</div>
        <p class="exp-note">${esc(map.note || '')}</p>
        <button class="exp-launch" data-exp-launch ${disabled ? 'disabled' : ''}>${btnLabel}</button>
      </div>`;
  }

  function onExpeditionLaunch() {
    if (!st) return;
    const info = KN.expeditionInfo(st);
    const map = (info.maps || []).find(m => m.id === ui.expMap) || (info.maps || [])[0];
    if (!map) return;
    const r = KN.launchExpedition(st, map.id, ui.expTeam || [], ui.expPlan || null);
    if (!r.ok) { toast(r.reason); return; }
    toast(r.text);
    SFX.play('click', 520);
    ui.expTeam = [];
    renderHUD();
    renderResidents();
    renderShop();
    renderExpedition();
    renderOwnerGroup();
    save();
  }

  /* ------------------------------------------------------------ M7 房主群 */
  function groupActionLabel(a) {
    const cost = a.cost || {};
    const parts = [];
    if (cost.gold) parts.push(`-${cost.gold} 金币`);
    if (cost.food) parts.push(`-${cost.food} 食物`);
    return esc(a.label || a.id) + (parts.length ? `（${parts.join(' · ')}）` : '');
  }

  function renderOwnerGroup() {
    const wrap = el('dawn-owner-group');
    if (!wrap || !st || !KN.ownerGroupInfo) return;
    const info = KN.ownerGroupInfo(st);
    const filters = info.filters || [];
    if (!filters.some(f => f.id === ui.groupFilter)) ui.groupFilter = 'all';
    const filter = ui.groupFilter || 'all';
    const msgs = info.messages.filter(m => filter === 'all' || m.cat === filter);
    const chips = filters.map(f =>
      `<button class="group-chip ${f.id === filter ? 'active' : ''}" data-group-filter="${esc(f.id)}">${esc(f.name)}<span>${info.counts[f.id] || 0}</span></button>`
    ).join('');
    const feed = msgs.map(m => {
      const res = m.resolved;
      const actions = m.actions || [];
      let foot = '';
      if (actions.length) {
        if (res) {
          foot = `<div class="group-resolved"><span>你的回应：${esc(res.label)}</span><p>${esc(res.reply || '')}</p><small>${esc(res.deltaText || '')}</small></div>`;
        } else if (info.open) {
          foot = `<div class="group-actions">${actions.map(a => {
            const cost = a.cost || {};
            const poor = Object.keys(cost).some(k => (st[k] || 0) < (cost[k] || 0));
            return `<button class="group-act" data-group-msg="${esc(m.id)}" data-group-act="${esc(a.id)}" ${poor ? 'disabled title="资源不足"' : ''}>${groupActionLabel(a)}</button>`;
          }).join('')}</div>`;
        }
      }
      return `<div class="group-msg ${esc(m.cat || '')} ${res ? 'resolved' : ''} ${actions.length && info.open ? 'actionable' : ''}">
        <div class="group-meta"><b>${esc(m.from || '匿名房主')}</b><span>${esc(m.room || '')}</span><time>${esc(m.time || '')}</time></div>
        <p class="group-text">${esc(m.text || '')}</p>${foot}</div>`;
    }).join('');
    const empty = !msgs.length ? '<p class="group-empty">这个分类下暂时没有消息。</p>' : '';
    const intel = info.intel > 0 ? ` · 待转化观察 +${Math.min(info.intelCap, info.intel)}` : '';
    wrap.innerHTML = `<div class="exp-head group-head"><span>${esc(info.name)}</span><small>${esc(info.statusText)}${intel}</small></div>
      <div class="group-chips">${chips}</div>
      <div class="group-feed" id="group-feed">${feed}${empty}</div>
      <p class="group-note">${info.open ? '每条消息只能回应一次；情报会在下一夜开始时转化为观察点。' : `第 ${info.openNight} 夜结算后解除禁言；现在只能翻看公告。`}</p>`;
    const scrollFeed = () => {
      const feedEl = el('group-feed');
      if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
    };
    scrollFeed();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(scrollFeed);
  }

  function onGroupAction(msgId, actionId) {
    if (!st || !KN.ownerGroupAct) return;
    const r = KN.ownerGroupAct(st, msgId, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    toast(`${r.deltaText} · 已回应`, 2600);
    SFX.play('click', 480);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    save();
  }

  /* ------------------------------------------------------- M7 除伪部队突查 */
  function raidResultLabel(result) {
    if (!result) return '';
    if (result.kind === 'impostor') return '交出的是伪人';
    if (result.kind === 'human') return '交出的是真人';
    if (result.kind === 'bribe') return '塞钱打点';
    if (result.kind === 'refuse') return '闭门拒绝';
    return '已处理';
  }

  function renderOfficialRaid() {
    const wrap = el('dawn-official-raid');
    if (!wrap) return;
    if (!st || !KN.officialRaidInfo) { wrap.innerHTML = ''; return; }
    const info = KN.officialRaidInfo(st);
    if (!info) { wrap.innerHTML = ''; return; }
    let body = '';
    if (info.resolved && info.result) {
      const cls = ['human', 'impostor', 'bribe', 'refuse'].indexOf(info.result.kind) >= 0 ? info.result.kind : '';
      body = `<div class="raid-result ${esc(cls)}">
        <div class="raid-result-head"><span>已处理</span><b>${esc(raidResultLabel(info.result))}</b></div>
        <p>${esc(info.result.text || '')}</p>
        <small>${esc(info.result.deltaText || '')}</small>
      </div>`;
    } else {
      body = `<div class="raid-options">${(info.options || []).map(o => `
        <div class="raid-option ${esc(o.id)}${o.disabled ? ' locked' : ''}">
          <button class="raid-act${o.id === 'refuse' ? ' danger' : ''}" data-raid-act="${esc(o.id)}"${o.disabled ? ' disabled title="' + esc(o.reason || '') + '"' : ''}>${esc(o.label)}</button>
          <small>${esc(o.hint || '')}${o.disabled && o.reason ? ' · ' + esc(o.reason) : ''}</small>
        </div>`).join('')}</div>`;
    }
    wrap.innerHTML = `<div class="raid-head">
        <div><span class="raid-kicker">${esc(info.speaker || '除伪部队')} · 官方事件</span><h3>${esc(info.title || '除伪部队 · 突查')}</h3></div>
        <span class="raid-tag ${info.resolved ? 'done' : ''}">${info.resolved ? '已处理' : '待处理'}</span>
      </div>
      <p class="raid-intro">${esc(info.intro || '')}</p>
      <p class="raid-detail">${esc(info.detail || '')}</p>
      ${body}
      <p class="raid-note">${esc(info.note || '')}</p>`;
  }

  function syncDawnRaidRows() {
    if (!st || !st.settle) return;
    qsa('#dawn-lines .dawn-line').forEach(row => {
      const k = row.querySelector('span');
      const b = row.querySelector('b');
      if (!k || !b) return;
      const label = k.textContent;
      if (label === '击杀伪人') b.textContent = (st.settle.killed || 0) + ' 个';
      if (label === '屋内人数') b.textContent = (st.settle.humans || 0) + ' 人';
      if (label === '金币') b.textContent = fmt(st.settle.gold || 0);
    });
  }

  function onOfficialRaidAct(actionId) {
    if (!st || !KN.officialRaidAct) return;
    const r = KN.officialRaidAct(st, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    toast(r.kind === 'impostor'
      ? '突查结果：你交出了一个伪人，领队留下 10 金币。'
      : r.kind === 'human'
        ? '突查结果：你交出了一个真人。'
        : r.kind === 'bribe'
          ? '领队收下金币，合上了名册。'
          : '404 拒检。门挨了一记枪托。', 2800);
    if (r.kind === 'impostor') SFX.play('gun');
    else if (r.kind === 'refuse') SFX.play('door');
    else SFX.play('click', 520);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    syncDawnRaidRows();
    save();
  }

  /* ------------------------------------------------------- M7 反抗军联络 */
  function renderResistance() {
    const wrap = el('dawn-resistance');
    if (!wrap || !st || !KN.resistanceInfo) return;
    const info = KN.resistanceInfo(st);
    if (!info) { wrap.innerHTML = ''; return; }
    const options = (info.options || []).map(o => `
      <div class="raid-option">
        <button class="raid-act${o.danger ? ' danger' : ''}" data-res-act="${esc(o.id)}"${o.disabled ? ' disabled title="' + esc(o.reason || '') + '"' : ''}>${esc(o.label || o.id)}</button>
        <small>${esc(o.hint || '')}${o.disabled && o.reason ? ' · ' + esc(o.reason) : ''}</small>
      </div>`).join('');
    let body = '';
    if (info.mode === 'radio') {
      const status = `<div class="res-radio-line">
          <span>频道 ${esc(info.channel || '9527')}</span>
          <b>${info.installed ? (info.listenedThisNight ? '今夜已收听' : '等待收听') : '尚未安装收音机'}</b>
          <small>${info.buff ? `下夜初始观察 +${esc(info.alertBonus)} 已就绪` : (info.heard ? `已收听 ${info.heard} 次` : '')}</small>
        </div>`;
      const hist = [];
      if (info.contactSummary) hist.push(`<p><b>此前接触：</b>${esc(info.contactSummary.label)}${info.contactSummary.deltaText && info.contactSummary.deltaText !== '无属性变化' ? `（${esc(info.contactSummary.deltaText)}）` : ''}</p>`);
      if (info.convoySummary) hist.push(`<p><b>车队处置：</b>${esc(info.convoySummary.label)}${info.convoySummary.deltaText && info.convoySummary.deltaText !== '无属性变化' ? `（${esc(info.convoySummary.deltaText)}）` : ''}</p>`);
      body = status + (hist.length ? `<div class="res-history">${hist.join('')}</div>` : '') + (options ? `<div class="raid-options">${options}</div>` : '');
    } else {
      body = `<div class="raid-options">${options}</div>`;
    }
    wrap.innerHTML = `<div class="raid-head">
        <div><span class="raid-kicker">${esc(info.speaker || '反抗军')} · 势力联络</span><h3>${esc(info.title || '反抗军联络')}</h3></div>
        <span class="raid-tag ${info.active ? '' : 'done'}">${esc(info.statusText || '')}</span>
      </div>
      <p class="raid-intro">${esc(info.intro || '')}</p>
      <p class="raid-detail">${esc(info.detail || '')}</p>
      ${body}
      <p class="raid-note">${esc(info.note || '')}</p>`;
  }

  function onResistanceAct(actionId) {
    if (!st || !KN.resistanceAct) return;
    const r = KN.resistanceAct(st, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    const suffix = r.deltaText && r.deltaText !== '无属性变化' ? `（${r.deltaText}）` : '';
    toast((r.text || '已处理') + suffix, 3200);
    SFX.play('click', 560);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    renderResistance();
    renderUnitedFront();
    save();
  }

  /* ------------------------------------------------------- M7 燧明公社 */
  function renderCommune() {
    const wrap = el('dawn-commune');
    if (!wrap || !st || !KN.communeInfo) return;
    const info = KN.communeInfo(st);
    if (!info) { wrap.innerHTML = ''; return; }
    const options = (info.options || []).map(o => `
      <div class="raid-option">
        <button class="raid-act${o.danger ? ' danger' : ''}" data-com-act="${esc(o.id)}"${o.disabled ? ' disabled title="' + esc(o.reason || '') + '"' : ''}>${esc(o.label || o.id)}</button>
        <small>${esc(o.hint || '')}${o.disabled && o.reason ? ' · ' + esc(o.reason) : ''}</small>
      </div>`).join('');
    let body = '';
    if (options) body = `<div class="raid-options">${options}</div>`;
    if (info.fateSummary) {
      body += `<div class="commune-fate">
        <span>${esc(info.fateSummary.label || '公社路线')}</span>
        <b>${esc(info.fateSummary.effectText || '')}</b>
        <small>${esc(info.fateSummary.text || '')}</small>
      </div>`;
    }
    const hist = [];
    if (info.foundingSummary) {
      hist.push(`<p><b>挂牌：</b>${esc(info.foundingSummary.label || '')}${info.foundingSummary.deltaText && info.foundingSummary.deltaText !== '无属性变化' ? `（${esc(info.foundingSummary.deltaText)}）` : ''}</p>`);
    }
    if (info.followupSummary) {
      hist.push(`<p><b>章程：</b>${esc(info.followupSummary.label || '')}${info.followupSummary.deltaText && info.followupSummary.deltaText !== '无属性变化' ? `（${esc(info.followupSummary.deltaText)}）` : ''}</p>`);
    }
    if (hist.length) body += `<div class="commune-history">${hist.join('')}</div>`;
    wrap.innerHTML = `<div class="raid-head">
        <div><span class="raid-kicker">${esc(info.speaker || '燧明公社')} · 势力事件</span><h3>${esc(info.title || '燧明幸存者公社')}</h3></div>
        <span class="raid-tag ${info.active ? '' : 'done'}">${esc(info.statusText || '')}</span>
      </div>
      <p class="raid-intro">${esc(info.intro || '')}</p>
      <p class="raid-detail">${esc(info.detail || '')}</p>
      ${body}
      <p class="raid-note">${esc(info.note || '')}</p>`;
  }

  function onCommuneAct(actionId) {
    if (!st || !KN.communeAct) return;
    const r = KN.communeAct(st, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    const suffix = r.deltaText && r.deltaText !== '无属性变化' ? `（${r.deltaText}）` : '';
    toast((r.text || '已处理') + suffix, 3200);
    SFX.play('click', 560);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    renderResistance();
    renderCommune();
    renderUnitedFront();
    syncDawnRaidRows();
    save();
  }

  /* --------------------------------------------------- M7 房主统一阵线 */
  function renderUnitedFront() {
    const wrap = el('dawn-united-front');
    if (!wrap || !st || !KN.unitedFrontInfo) return;
    const info = KN.unitedFrontInfo(st);
    if (!info) { wrap.innerHTML = ''; return; }
    const options = (info.options || []).map(o => `
      <div class="raid-option">
        <button class="raid-act${o.danger ? ' danger' : ''}" data-front-act="${esc(o.id)}"${o.disabled ? ' disabled title="' + esc(o.reason || '') + '"' : ''}>${esc(o.label || o.id)}</button>
        <small>${esc(o.hint || '')}${o.disabled && o.reason ? ' · ' + esc(o.reason) : ''}</small>
      </div>`).join('');
    let body = '';
    if (options) body = `<div class="raid-options">${options}</div>`;
    if (info.relationSummary) {
      body += `<div class="front-relation">
        <span>当前关系</span>
        <b>${esc(info.relationSummary.label || '')}</b>
        <small>${esc(info.relationSummary.text || '')}</small>
      </div>`;
    }
    if (info.buff) {
      body += `<div class="front-buff">
        <span>平等互助协定</span>
        <b>下夜初始观察 +${esc(info.alertBonus || 1)} 已就绪</b>
        <small>下个夜晚开始时消耗，与观察岗、房主群和反抗军情报叠加。</small>
      </div>`;
    }
    const hist = [];
    if (info.firstSummary) {
      hist.push(`<p><b>首次来访：</b>${esc(info.firstSummary.label || '')}${info.firstSummary.deltaText && info.firstSummary.deltaText !== '无属性变化' ? `（${esc(info.firstSummary.deltaText)}）` : ''}</p>`);
    }
    if (info.secondSummary) {
      hist.push(`<p><b>第二次会面：</b>${esc(info.secondSummary.label || '')}${info.secondSummary.deltaText && info.secondSummary.deltaText !== '无属性变化' ? `（${esc(info.secondSummary.deltaText)}）` : ''}</p>`);
    }
    if (hist.length) body += `<div class="front-history">${hist.join('')}</div>`;
    wrap.innerHTML = `<div class="raid-head">
        <div><span class="raid-kicker">${esc(info.speaker || '房主统一阵线')} · 势力事件</span><h3>${esc(info.title || '房主统一阵线')}</h3></div>
        <span class="raid-tag ${info.active ? '' : 'done'}">${esc(info.statusText || '')}</span>
      </div>
      <p class="raid-intro">${esc(info.intro || '')}</p>
      <p class="raid-detail">${esc(info.detail || '')}</p>
      ${body}
      <p class="raid-note">${esc(info.note || '')}</p>`;
  }

  function onUnitedFrontAct(actionId) {
    if (!st || !KN.unitedFrontAct) return;
    const r = KN.unitedFrontAct(st, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    const suffix = r.deltaText && r.deltaText !== '无属性变化' ? `（${r.deltaText}）` : '';
    const extra = r.bonusRep ? `，先前拒绝额外 +${r.bonusRep} 声望` : '';
    toast((r.text || '已处理') + suffix + extra, 3200);
    SFX.play('click', 560);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    renderResistance();
    renderCommune();
    renderUnitedFront();
    syncDawnRaidRows();
    save();
  }

  /* ------------------------------------------------ M7 新人类 / 旧人类 */
  function renderNewHumans() {
    const wrap = el('dawn-new-humans');
    if (!wrap || !st || !KN.newHumansInfo) return;
    const info = KN.newHumansInfo(st);
    if (!info) { wrap.innerHTML = ''; return; }
    const options = (info.options || []).map(o => `
      <div class="raid-option">
        <button class="raid-act${o.danger ? ' danger' : ''}" data-nh-act="${esc(o.id)}"${o.disabled ? ' disabled title="' + esc(o.reason || '') + '"' : ''}>${esc(o.label || o.id)}</button>
        <small>${esc(o.hint || '')}${o.disabled && o.reason ? ' · ' + esc(o.reason) : ''}</small>
      </div>`).join('');
    let body = '';
    if (options) body = `<div class="raid-options">${options}</div>`;
    if (info.collaborator) {
      body += `<div class="nh-supply">
        <span>合作户供给</span>
        <b>每晨食物 +${esc(info.dailyFood)} · 声望 ${info.dailyRep > 0 ? '+' : ''}${esc(info.dailyRep)}</b>
        <small>${info.nextReckoningNight ? `第 ${esc(info.nextReckoningNight)} 夜后的晨间将迎来第一次名单清算。` : '清算后仍维持合作。'}</small>
      </div>`;
    }
    if (info.stanceSummary) {
      body += `<div class="nh-stance">
        <span>当前立场 · ${esc(info.stanceSummary.label || '')}</span>
        <small>${esc(info.stanceSummary.text || '')}</small>
      </div>`;
    }
    const hist = [];
    if (info.firstSummary) {
      hist.push(`<p><b>宣言回应：</b>${esc(info.firstSummary.label || '')}${info.firstSummary.deltaText && info.firstSummary.deltaText !== '无属性变化' ? `（${esc(info.firstSummary.deltaText)}）` : ''}</p>`);
    }
    if (info.secondSummary) {
      hist.push(`<p><b>挂牌处置：</b>${esc(info.secondSummary.label || '')}${info.secondSummary.deltaText && info.secondSummary.deltaText !== '无属性变化' ? `（${esc(info.secondSummary.deltaText)}）` : ''}</p>`);
    }
    if (info.reckoningSummary) {
      hist.push(`<p><b>名单清算：</b>${esc(info.reckoningSummary.label || '')}${info.reckoningSummary.deltaText && info.reckoningSummary.deltaText !== '无属性变化' ? `（${esc(info.reckoningSummary.deltaText)}）` : ''}</p>`);
    }
    if (hist.length) body += `<div class="nh-history">${hist.join('')}</div>`;
    wrap.innerHTML = `<div class="raid-head">
        <div><span class="raid-kicker">${esc(info.speaker || '新人类')} · 势力事件</span><h3>${esc(info.title || '新人类 / 旧人类')}</h3></div>
        <span class="raid-tag ${info.active ? '' : 'done'}">${esc(info.statusText || '')}</span>
      </div>
      <p class="raid-intro">${esc(info.intro || '')}</p>
      <p class="raid-detail">${esc(info.detail || '')}</p>
      ${body}
      <p class="raid-note">${esc(info.note || '')}</p>`;
  }

  function onNewHumansAct(actionId) {
    if (!st || !KN.newHumansAct) return;
    const r = KN.newHumansAct(st, actionId);
    if (!r || !r.ok) {
      if (r && r.reason) toast(r.reason);
      return;
    }
    const suffix = r.deltaText && r.deltaText !== '无属性变化' ? `（${r.deltaText}）` : '';
    toast((r.text || '已处理') + suffix, 3200);
    SFX.play('click', 560);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    renderResistance();
    renderCommune();
    renderUnitedFront();
    renderNewHumans();
    syncDawnRaidRows();
    save();
  }

  /* ------------------------------------------------------------ M3 屋内清查 */
  function showEntity() {
    if (!st || !st.entity) return;
    stopPaleTimer();
    el('pale-man').classList.remove('on', 'low');
    el('entity').classList.add('on');
    renderEntity();
  }

  function renderEntity() {
    const ent = st && st.entity;
    if (!ent) return;
    el('entity-title').textContent = ent.title || '凌晨三点';
    el('entity-intro').textContent = ent.intro || '';
    const stats = el('entity-stats');
    if (stats) stats.textContent = `问话 ${ent.askedCount || 0} 次 · 观察 ${ent.observedCount || 0} 次 · 投票处决 ${ent.voteCount || 0} 次 · 误杀 ${ent.mistakes || 0}/${ent.maxMistakes || 1}`;
    const focus = ent.suspects.find(s => s.id === ent.focusId)
      || ent.suspects.find(s => !s.resolved)
      || ent.suspects[0];
    const portrait = el('entity-portrait');
    if (portrait && focus) {
      portrait.innerHTML = `${Art.entityPortrait(focus)}<div class="entity-portrait-name">${esc(focus.name)} · ${esc(focus.tag)}</div>`;
    }
    el('entity-suspects').innerHTML = ent.suspects.map(s => {
      const cls = s.resolved ? ' checked ' + (s.outcome || '') : '';
      const asked = s.asked || 0;
      return `<div class="entity-card${cls}">
        <button class="entity-suspect${cls}" data-entity-id="${esc(s.id)}"${s.resolved ? ' disabled' : ''} title="投票处决">
          <b>${esc(s.name)}</b><span>${esc(s.tag)} · ${esc(s.hint)}</span>
        </button>
        <div class="entity-actions">
          <button class="entity-act" data-entity-ask="${esc(s.id)}"${s.resolved || asked >= 2 ? ' disabled' : ''}>问话${asked ? ' ' + asked + '/2' : ''}</button>
          <button class="entity-act" data-entity-observe="${esc(s.id)}"${s.resolved || s.observed ? ' disabled' : ''}>${s.observed ? '已观察' : '观察'}</button>
          <em class="entity-vote-hint">点击上方卡片＝投票处决</em>
        </div>
      </div>`;
    }).join('');
    const dlg = el('entity-dialogue');
    if (dlg) {
      const lines = (ent.transcript || []).slice(-3);
      dlg.innerHTML = lines.length
        ? lines.map(t => `<div class="entity-line"><b>${esc(t.name)}</b><span>${esc(t.text)}</span></div>`).join('')
        : '<p class="entity-dialogue-empty">先问话或观察，再决定把票投给谁。</p>';
    }
    const box = el('entity-result');
    const text = el('entity-result-text');
    const btn = el('entity-continue');
    if (ent.result) {
      box.classList.remove('hidden');
      text.textContent = ent.result.text;
      text.className = ent.result.blood === 'black' ? 'blood-black' : ent.result.blood === 'red' ? 'blood-red' : '';
      if (ent.resolved) {
        btn.classList.remove('hidden');
        btn.textContent = st.over ? '结束这一局' : '回到天亮';
      } else {
        btn.classList.add('hidden');
      }
    } else {
      box.classList.add('hidden');
      text.textContent = '';
    }
  }

  function onEntityPick(id) {
    if (!st || !st.entity) return;
    const r = KN.entityInspect(st, id);
    if (!r.ok) { toast(r.reason || '做不了'); return; }
    SFX.play('click', 180);
    renderHUD();
    renderEntity();
    save();
  }

  function onEntityAsk(id) {
    if (!st || !st.entity) return;
    const r = KN.entityAsk(st, id);
    if (!r.ok) { toast(r.reason || '问不出来'); return; }
    SFX.play('click', 520);
    renderEntity();
    save();
  }

  function onEntityObserve(id) {
    if (!st || !st.entity) return;
    const r = KN.entityObserve(st, id);
    if (!r.ok) { toast(r.reason || '看不出来'); return; }
    SFX.play('click', 320);
    renderEntity();
    save();
  }

  function entityContinue() {
    if (!st || !st.entity) return;
    const settle = st.entity.settle || st.settle;
    el('entity').classList.remove('on');
    if (!settle) return;
    save();
    renderDawn(settle);
    showScreen('dawn');
    SFX.play('dawn');
    if (st.over) setTimeout(() => renderOver(), 900);
  }

  /* ------------------------------------------------------------ 苍白男事件 */
  function stopPaleTimer() {
    if (paleTimer) { clearInterval(paleTimer); paleTimer = null; }
  }

  function renderPaleMan() {
    const overlay = el('pale-man');
    if (!st || !st.paleMan) return;
    const pm = st.paleMan;
    overlay.classList.add('on');

    const timerWrap = el('pm-timer-wrap');
    const openWrap = el('pm-open-wrap');
    const qWrap = el('pm-question-wrap');
    const result = el('pm-result');
    const reqBox = el('pm-requirement');

    if (pm.resolved) {
      timerWrap.classList.add('hidden');
      openWrap.classList.add('hidden');
      qWrap.classList.add('hidden');
      result.classList.remove('hidden');
      el('pm-title').textContent = pm.title || '他离开了';
      el('pm-text').textContent = pm.text || '';
      const resultTitles = {
        covered: '这一夜，你答对了',
        timeout: '你没有在三十秒内开门',
        test_passed: '你通过了测试',
        test_failed: '你没有通过测试',
        boss_passed: '第 7 夜试炼通过',
        boss_failed: '第 7 夜试炼失败'
      };
      el('pm-result-title').textContent = resultTitles[pm.outcome] || '他没有相信你';
      el('pm-result-text').textContent = pm.outcome === 'covered'
        ? '他失望地离开了。屋里的人暂时安全。'
        : (pm.outcome === 'test_passed' || pm.outcome === 'boss_passed')
          ? '他记住了这个答案，也记住了屋里的人数。'
          : (pm.outcome === 'test_failed' || pm.outcome === 'boss_failed')
            ? '没有通过测试的人，没有下一次了。'
            : pm.outcome === 'timeout'
              ? '三十秒到了。门外没有留下任何东西。'
              : st.over
                ? '走廊里没有留下任何东西。'
                : '代价已经发生。';
      const lines = (pm.consequences || []).slice();
      if (!st.over && pm.nextVisitNight) {
        lines.push(`他将在第 ${pm.nextVisitNight} 夜再次来访（要求 ≥ ${pm.nextVisitNeed || 2} 名住客${pm.nextVisitNoImpostors ? '，且屋内没有伪人' : ''}）。`);
      }
      if (pm.truthful === true) lines.push('回答与屋里的实际情况一致。');
      if (pm.truthful === false) lines.push('回答与屋里的实际情况不一致。');
      el('pm-result-lines').innerHTML = lines.map(t => `<li>${t}</li>`).join('');
      el('pm-continue').textContent = st.over ? '结束这一局' : '进入第 ' + (st.night + 1) + ' 夜';
      overlay.classList.remove('low');
      return;
    }

    el('pm-title').textContent = pm.opened
      ? (pm.openedTitle || '他俯下身，看着你')
      : (pm.heading || '这不是普通访客');
    el('pm-text').textContent = pm.opened
      ? (pm.openedText || '门外站着一个高得离谱的男人。西装笔挺，脸色苍白，头顶几乎触到走廊的天花板。他很有礼貌地低下头。')
      : pm.prompt;
    result.classList.add('hidden');
    if (pm.opened) {
      timerWrap.classList.add('hidden');
      openWrap.classList.add('hidden');
      qWrap.classList.remove('hidden');
      el('pm-question').textContent = pm.question;
      const req = KN.paleRequirement(st, pm);
      if (req) {
        reqBox.classList.remove('hidden');
        reqBox.classList.toggle('met', req.met);
        reqBox.classList.toggle('miss', !req.met);
        reqBox.textContent = `本次核验：住客 ≥ ${req.need}${req.noImpostors ? ' · 屋内伪人 0' : ''} ｜ 当前：住客 ${req.humans} · 伪人 ${req.impostors}`;
      } else {
        reqBox.classList.add('hidden');
        reqBox.classList.remove('met', 'miss');
      }
      el('pm-options').innerHTML = (pm.options || []).map(o =>
        `<button class="pale-opt" data-pm-answer="${o.id}">${o.label}</button>`).join('');
    } else {
      timerWrap.classList.remove('hidden');
      openWrap.classList.remove('hidden');
      qWrap.classList.add('hidden');
      reqBox.classList.add('hidden');
      updatePaleTimerUI();
    }
  }

  function updatePaleTimerUI() {
    const pm = st && st.paleMan;
    if (!pm) return;
    const ratio = Math.max(0, Math.min(1, pm.remainingMs / Math.max(1, pm.totalMs)));
    el('pm-seconds').textContent = (Math.max(0, pm.remainingMs) / 1000).toFixed(1);
    el('pm-timer-fill').style.transform = 'scaleX(' + ratio + ')';
    el('pale-man').classList.toggle('low', pm.remainingMs <= 10000);
    if (pm.remainingMs <= 10000 && pm.running && !paleWarned) {
      paleWarned = true;
      SFX.play('heartbeat');
    }
  }

  function startPaleTimer() {
    stopPaleTimer();
    if (!st || st.phase !== 'pale_man' || !st.paleMan || st.paleMan.resolved || st.paleMan.opened) return;
    KN.paleManResume(st, Date.now());
    paleSaveAcc = 0;
    paleTimer = setInterval(() => {
      if (!st || st.phase !== 'pale_man' || !st.paleMan || st.paleMan.resolved || st.paleMan.opened) {
        stopPaleTimer();
        return;
      }
      const pm = KN.paleManTick(st, Date.now());
      updatePaleTimerUI();
      if (pm.resolved) {
        stopPaleTimer();
        save();
        SFX.play('door');
        renderPaleMan();
        return;
      }
      paleSaveAcc += 1;
      if (paleSaveAcc >= 10) { paleSaveAcc = 0; save(); }
    }, 100);
  }

  function showPaleMan() {
    if (!st || !st.paleMan) return;
    paleWarned = false;
    showScreen('night');
    renderHUD();
    renderPaleMan();
    updatePaleTimerUI();
    SFX.play('omen');
    if (!st.paleMan.resolved && !st.paleMan.opened) startPaleTimer();
  }

  function openPaleManDoor() {
    if (!st || !st.paleMan || st.paleMan.resolved) return;
    const pm = KN.paleManOpen(st, Date.now());
    stopPaleTimer();
    save();
    renderPaleMan();
    if (pm && pm.resolved) {
      SFX.play('door');
    } else {
      SFX.play('door');
      SFX.play('heartbeat');
    }
  }

  function answerPaleMan(optionId) {
    if (!st || !st.paleMan || st.paleMan.resolved) return;
    const pm = KN.paleManAnswer(st, optionId, Date.now());
    save();
    renderPaleMan();
    if (pm && pm.resolved) {
      SFX.play(['covered', 'test_passed', 'boss_passed'].includes(pm.outcome) ? 'dawn' : 'door');
    }
  }

  function continueFromPaleMan() {
    if (!st || !st.paleMan || !st.paleMan.resolved) return;
    stopPaleTimer();
    const r = KN.leavePaleMan(st);
    el('pale-man').classList.remove('on', 'low');
    if (st.over) {
      renderOver();
      return;
    }
    save();
    beginNight();
  }

  function pausePaleManIfNeeded() {
    if (!st || st.phase !== 'pale_man' || !st.paleMan || st.paleMan.resolved || !st.paleMan.running) return;
    KN.paleManPause(st, Date.now());
    save();
  }

  /* ------------------------------------------------------------- 商店 */
  function renderShop() {
    rememberHumans();
    el('shop-gold').textContent = st.gold;
    const items = [];
    const bs = KN.buildingSummary ? KN.buildingSummary(st) : null;
    if (bs) {
      items.push({
        id: '__building_head', kind: 'head', name: '建筑',
        desc: `${bs.currentName} · 已开放 ${bs.unlocked}/${bs.floors.length} 层 · 每层 ${bs.perFloor} 床位 · 总容量 ${bs.capacity} 人 · 当前层 ${bs.currentHumans}/${bs.perFloor} 人`
      });
      bs.floors.forEach(f => {
        items.push({
          id: '__floor_' + f.floor, kind: 'floor', floor: f,
          name: f.active ? `当前 · ${f.name}` : `${f.unlocked ? '切换至' : ''}${f.name}`,
          desc: `住户 ${f.humans}/${f.capacity} · 伪人 ${f.impostors} · 炮塔 ${f.turrets}/${f.turretCapacity}` +
            (f.unlocked ? ` · ${f.basis || ''}` : ` · 第 ${f.unlockNight} 夜解锁${f.name}`),
          cost: 0, locked: !f.unlocked, owned: f.active,
          tag: f.active ? '当前楼层' : !f.unlocked ? `第 ${f.unlockNight} 夜解锁` : '切换'
        });
      });
      if (bs.next) {
        const nf = bs.next;
        items.push({
          id: 'floor', name: `解锁${nf.name}`,
          desc: `每层 ${bs.perFloor} 床位 → 总容量 ${bs.capacity + bs.perFloor} 床位 · 第 ${nf.unlockNight} 夜解锁${nf.locked ? '' : ' · 费用为平衡改编'}`,
          cost: nf.cost, locked: nf.locked
        });
      } else {
        items.push({ id: 'floor', name: '建筑已满级', desc: '全部楼层已开放。', cost: 0, locked: true, owned: true });
      }
    }

    if (st.recruits && st.recruits.length) {
      const curFloor = bs ? bs.current : 1;
      const curCap = bs ? bs.perFloor : st.beds.capacity;
      const curHumans = KN.floorCount ? KN.floorCount(st, curFloor) : st.house.humans.length;
      items.push({ id: '__recruit_head', kind: 'head', name: '投奔者', desc: `${bs ? bs.currentName : '一层'} ${curHumans}/${curCap} 床位 · 全屋 ${st.house.humans.length}/${st.beds.capacity}` });
      st.recruits.forEach(c => {
        const noBed = curHumans >= curCap;
        const key = D.JOBS.find(j => j.id === c.specialty);
        items.push({
          id: 'recruit_' + c.id, kind: 'recruit', recruit: c, name: c.name,
          desc: `${c.profession} · Lv.${c.level} · 特质：${c.trait} · 忠诚 ${c.loyalty}${key ? ' · 擅长：' + key.name : ''}`,
          cost: c.cost, owned: c.recruited, locked: !c.recruited && noBed
        });
      });
    }

    const nd = D.DOORS.find(d => d.level === st.door.level + 1);
    if (nd) {
      const locked = st.night < nd.unlockNight && st.night + 1 < nd.unlockNight;
      items.push({
        id: 'door',
        name: nd.name,
        desc: `耐久 ${nd.durability} · ${nd.desc}${locked ? ' · 第 ' + nd.unlockNight + ' 夜解锁' : ''}`,
        cost: nd.cost,
        locked,
        owned: false
      });
    } else {
      items.push({ id: 'door', name: '复合装甲门', desc: '已是最高的门。', cost: 0, locked: true, owned: true });
    }

    const nb = D.BEDS.find(b => b.level === st.beds.level + 1);
    if (nb) {
      const totalCap = nb.capacity * (bs ? bs.unlocked : 1);
      items.push({ id: 'beds', name: nb.name, desc: `每层 ${nb.capacity} 人 · 当前开放 ${bs ? bs.unlocked : 1} 层 → 总容量 ${totalCap} 人`, cost: nb.cost });
    } else {
      items.push({ id: 'beds', name: '分区宿舍', desc: '床位已满配。', cost: 0, locked: true, owned: true });
    }

    items.push({ id: 'food', name: '食物 ×3', desc: '1 金币 1 份，先吃饱再说。', cost: 3 });

    const missing = Math.round(st.door.max - st.door.hp);
    if (missing > 0) {
      items.push({ id: 'repair', name: '修门', desc: `补 ${missing} 点耐久`, cost: Math.ceil(missing / 10) * 5 });
    }

    D.FACILITIES.forEach(f => {
      const owned = !!st.facilities[f.id];
      const locked = !owned && !!f.unlockNight && st.night + 1 < f.unlockNight;
      items.push({
        id: f.id, name: f.name,
        desc: f.desc + (locked ? ` · 第 ${f.unlockNight} 夜解锁` : ''),
        cost: f.cost, owned, locked
      });
    });

    const TS = D.TURRETS;
    const ammoLabel = (TS && TS.ammoLabel) || '弹药';
    if (st.facilities.combat && TS) {
      KN.ensureDefense(st);
      const ammo = KN.turretTotalAmmo(st);
      const maxAmmo = st.turrets.reduce((n, t) => n + KN.turretLevel(t).ammoMax, 0);
      const typeText = st.turrets.length
        ? st.turrets.map(t => KN.turretLevel(t).name).join('、')
        : '暂无炮塔';
      const statText = st.turrets.length
        ? st.turrets.map(t => {
          const lv = KN.turretLevel(t);
          return `${lv.damage} 伤害 / ${lv.shots} 连发`;
        }).join('、')
        : '';
      items.push({
        id: '__defense_head', kind: 'head', name: '炮塔',
        desc: `当前层 ${KN.floorTurretCount ? KN.floorTurretCount(st) : st.turrets.length}/${TS.maxCount} 座 · 全屋 ${st.turrets.length}/${KN.turretCapacity ? KN.turretCapacity(st) : TS.maxCount} 座 · ${ammoLabel} ${ammo}/${maxAmmo || 0} · ${typeText}${statText ? ' · ' + statText : ''} · 每座每夜维护 1 发`
      });
      const base = TS.levels[0];
      const locked = st.night + 1 < TS.unlockNight;
      const floorFull = KN.floorTurretCount ? KN.floorTurretCount(st) >= TS.maxCount : st.turrets.length >= TS.maxCount;
      if (!floorFull) {
        items.push({
          id: 'turret',
          name: `建造${base.name}`,
          desc: `${base.desc} · 战斗值守每发 +${TS.combatJobBonus}${locked ? ` · 第 ${TS.unlockNight} 夜解锁` : ''}`,
          cost: TS.buildCost,
          locked
        });
      } else {
        items.push({ id: 'turret', name: `${base.name}位`, desc: '本层炮塔位已满；切换楼层后可在另一层建造。', cost: 0, locked: true, owned: true });
      }
      const upgradeInfo = KN.turretUpgradeInfo(st);
      if (upgradeInfo) {
        const next = upgradeInfo.next;
        items.push({
          id: 'turret_upgrade', name: `升级${next.name}`,
          desc: `${next.desc}${upgradeInfo.locked ? ` · 第 ${upgradeInfo.unlockNight} 夜解锁` : ''}（优先升级当前可升级的炮塔）`,
          cost: upgradeInfo.cost, locked: upgradeInfo.locked
        });
      } else if (st.turrets.length) {
        items.push({ id: 'turret_upgrade', name: '炮塔已满级', desc: '所有炮塔均已升级到三星弓箭塔。', cost: 0, locked: true, owned: true });
      }
      if (st.turrets.length) {
        items.push({
          id: 'turret_ammo', name: `炮塔${ammoLabel} ×${TS.ammoPack}`,
          desc: `当前${ammoLabel} ${ammo}/${maxAmmo} 发${ammo >= maxAmmo ? `（${ammoLabel}已满）` : ''}；夜袭时每座炮塔维护消耗 1 发`, cost: TS.ammoPackCost,
          owned: ammo >= maxAmmo
        });
      }
    }

    el('shop-list').innerHTML = items.map(it => {
      if (it.kind === 'head') {
        return `<div class="shop-section"><span>${it.name}</span><small>${it.desc}</small></div>`;
      }
      const poor = st.gold < it.cost;
      const costText = it.kind === 'floor' ? (it.tag || '切换')
        : it.owned ? '已有'
        : it.id === 'floor' ? (poor ? `${it.cost} 金 · 差 ${it.cost - st.gold}` : `${it.cost} 金`)
        : it.locked ? '未解锁'
        : poor ? `${it.cost} 金 · 差 ${it.cost - st.gold}` : `${it.cost} 金`;
      const kind = it.kind === 'recruit' ? 'recruit' : it.kind === 'floor' ? 'floor' : '';
      const attr = it.kind === 'recruit'
        ? `data-recruit="${it.recruit.id}"`
        : it.kind === 'floor'
        ? `data-floor-switch="${it.floor.floor}"`
        : `data-buy="${it.id}"`;
      const clickable = !(it.owned || it.locked);
      return `<div class="shop-item ${kind} ${it.owned ? 'owned' : ''} ${it.locked ? 'locked' : ''} ${poor && !it.owned && !it.locked ? 'poor' : ''}"
        ${clickable ? attr : ''}>
        <div class="si-main">
          <div class="si-name">${it.name}</div>
          <div class="si-desc">${it.desc}</div>
        </div>
        <div class="si-cost ${poor && it.kind !== 'floor' ? 'no' : ''}">${costText}</div>
      </div>`;
    }).join('');

    /* 差一点 */
    const hints = [];
    if (nd && !nd.locked) {
      const diff = nd.cost - st.gold;
      if (diff > 0) {
        const need = Math.ceil(diff / 10);
        hints.push(`再收 ${need} 个人，就能换${nd.name}。`);
      } else {
        hints.push(`现在就能换${nd.name}。`);
      }
    }
    if (st.food <= st.house.humans.length * 2) hints.push('食物最多撑两天。');
    if (bs && KN.floorCount(st, bs.current) >= bs.perFloor) hints.push(`${bs.currentName}床位已满，先升级床铺或切换楼层。`);
    else if (st.house.humans.length >= st.beds.capacity) hints.push('床位已满，先升级床铺。');
    if (st.reputation < 30) hints.push('你的名声臭了，来敲门的人会变少——来的也不是人。');
    if (st.facilities.combat && st.turrets.length === 0) hints.push('战斗区域还空着，可以建造弓箭塔。');
    if (st.facilities.combat && !st.facilities.searchlight && st.night + 1 >= 8) hints.push('探照灯还没装，夜袭时能压低撞门伤害。');
    if (st.turrets.length && KN.turretTotalAmmo(st) === 0) hints.push('炮塔里没有弹药，天亮记得补货。');
    el('shop-hint').textContent = hints.join(' ');
  }

  function onBuy(id) {
    const r = KN.buy(st, id);
    if (!r.ok) { toast(r.reason); return; }
    toast('已获得：' + r.name);
    SFX.play('click', 640);
    renderHUD();
    renderShop();
    renderOwnerGroup();
    save();
  }

  function onRecruit(id) {
    const r = KN.recruit(st, id);
    if (!r.ok) { toast(r.reason); return; }
    toast(`${r.name} 加入了屋子。`);
    SFX.play('click', 720);
    renderHUD();
    renderResidents();
    renderShop();
    renderOwnerGroup();
    save();
  }

  /* ------------------------------------------------------------- 结局 */
  function renderOver() {
    const st2 = st;
    el('over-title').innerHTML = `你活到了第 <b>${st2.night}</b> 夜`;
    const rows = [
      ['庇护过的人', st2.stats.sheltered],
      ['击杀伪人', st2.stats.kills],
      ['杀错的人', st2.stats.wrongKills],
      ['判定正确率', Math.round((st2.stats.correct / Math.max(1, st2.stats.decisions)) * 100) + '%'],
      ['记忆里的脸', st2.memorial.length + ' 张']
    ];
    el('over-stats').innerHTML = rows.map(([k, v]) =>
      `<div class="over-stat"><span>${k}</span><b>${v}</b></div>`).join('');
    clearSave();
    showScreen('over');
  }

  /* ------------------------------------------------------------- 夜晚入口 */
  function beginNight() {
    ui.see = []; ui.hear = []; ui.tab = 'see'; ui.locked = true;
    showScreen('night');
    renderHUD();
    renderDots();
    renderEvidence();
    setDecisionEnabled(false);

    const b = st.broadcast;
    el('speech-who').textContent = '系统播报';
    el('speech-text').textContent = b.text + (b.warn ? '\n' + b.warn : '');
    el('speech-text').classList.add('faded');
    el('speech-text').classList.add('broadcast');
    el('speech-text').classList.toggle('long-broadcast', !!b.holdMs);
    el('vc-name').textContent = '——';
    el('vc-tag').textContent = '门外';
    el('vc-sub').textContent = '第 ' + st.night + ' 夜';
    el('art').innerHTML = Art.figure({ features: [] });

    SFX.play('click', 260);
    if (b.warnVisible || b.warn) {
      setTimeout(() => toast(b.warn || '第一个伪人从今晚开始。', b.holdMs || 2600), 600);
    }
    setTimeout(() => {
      if (!st) return;
      ui.locked = false;
      renderVisitor();
    }, b.holdMs || 2600);
  }

  function seedFromUrl() {
    try {
      const m = /[?&]seed=(\d+)/.exec(location.search);
      if (m) return Number(m[1]) >>> 0;
    } catch (e) {}
    return Date.now() % 100000;
  }

  function jumpFromUrl() {
    try {
      const m = /[?&]jump=(\d+)/.exec(location.search);
      if (!m) return 0;
      return Math.max(0, Math.min(7, Number(m[1])));
    } catch (e) { return 0; }
  }

  function startNew() {
    stopPaleTimer();
    el('pale-man').classList.remove('on', 'low');
    el('entity').classList.remove('on');
    SFX.init();
    SFX.ambience(true);
    ui.expTeam = [];
    ui.expMap = (D.EXPLORATION && D.EXPLORATION.maps && D.EXPLORATION.maps[0] && D.EXPLORATION.maps[0].id) || 'supermarket';
    st = KN.createRun(seedFromUrl());
    KN.startNight(st);

    /* 调试用：?jump=5 直接跳到第 5 夜（跳过中间结算，按夜数补一点金币） */
    const target = jumpFromUrl();
    if (target > 1) {
      while (st.night < target) {
        st.gold += 10;
        st.stats.nightsSurvived += 1;
        KN.startNight(st);
      }
    }

    save();
    beginNight();
  }

  function continueGame() {
    const s = loadSave();
    if (!s) { startNew(); return; }
    SFX.init();
    SFX.ambience(true);
    st = s;
    rememberHumans();
    if (st.phase === 'entity' && st.entity) {
      showEntity();
      return;
    }
    if (st.phase === 'pale_man' && st.paleMan) {
      /* 页面离开期间不推进倒计时：按存档里的剩余时间恢复 */
      if (st.paleMan.running) KN.paleManPause(st, st.paleMan.startedAt);
      showPaleMan();
      return;
    }
    if (st.phase === 'settle') {
      renderDawn(st.settle || (st.entity && st.entity.settle) || { night: st.night, sheltered: 0, killed: 0, wrong: 0, gold: 0, food: 0, humans: st.house.humans.length, correctRate: 0, events: [] });
      showScreen('dawn');
    } else {
      beginNight();
    }
  }

  function nextNight() {
    if (!st) return;
    el('entity').classList.remove('on');
    const r = KN.nextNight(st);
    if (r && r.paleMan === true) {
      save();
      showPaleMan();
      return;
    }
    save();
    beginNight();
  }

  /* ------------------------------------------------------------- 事件绑定 */
  function bind() {
    el('btn-start').addEventListener('click', startNew);
    el('btn-continue').addEventListener('click', continueGame);
    el('btn-next-night').addEventListener('click', nextNight);
    el('btn-restart').addEventListener('click', () => { clearSave(); startNew(); });
    const expWrap = el('dawn-expedition');
    if (expWrap) expWrap.addEventListener('click', e => {
      const member = e.target.closest('[data-exp-member]');
      if (member) {
        const id = member.dataset.expMember;
        const idx = ui.expTeam.indexOf(id);
        if (idx >= 0) {
          ui.expTeam.splice(idx, 1);
        } else {
          const info = KN.expeditionInfo(st);
          const map = (info.maps || []).find(m => m.id === ui.expMap) || (info.maps || [])[0];
          const maxTeam = map ? Math.min((D.EXPLORATION && D.EXPLORATION.teamMax) || 2, map.maxTeam || 2) : 2;
          if (ui.expTeam.length >= maxTeam) { toast(`最多派 ${maxTeam} 名队员`); return; }
          ui.expTeam.push(id);
        }
        renderExpedition();
        return;
      }
      const mapBtn = e.target.closest('[data-exp-map]');
      if (mapBtn && !mapBtn.disabled) {
        ui.expMap = mapBtn.dataset.expMap;
        ui.expTeam = [];
        const nextMap = (KN.expeditionInfo(st).maps || []).find(m => m.id === ui.expMap);
        ui.expPlan = nextMap && nextMap.plans && nextMap.plans[0] ? nextMap.plans[0].id : null;
        renderExpedition();
        return;
      }
      const planBtn = e.target.closest('[data-exp-plan]');
      if (planBtn) {
        ui.expPlan = planBtn.dataset.expPlan;
        renderExpedition();
        return;
      }
      const launch = e.target.closest('[data-exp-launch]');
      if (launch && !launch.disabled) onExpeditionLaunch();
    });

    const groupWrap = el('dawn-owner-group');
    if (groupWrap) groupWrap.addEventListener('click', e => {
      const filterBtn = e.target.closest('[data-group-filter]');
      if (filterBtn) {
        ui.groupFilter = filterBtn.dataset.groupFilter;
        renderOwnerGroup();
        return;
      }
      const actBtn = e.target.closest('[data-group-act]');
      if (actBtn && !actBtn.disabled) onGroupAction(actBtn.dataset.groupMsg, actBtn.dataset.groupAct);
    });

    const raidWrap = el('dawn-official-raid');
    if (raidWrap) raidWrap.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-raid-act]');
      if (actBtn && !actBtn.disabled) onOfficialRaidAct(actBtn.dataset.raidAct);
    });

    const resWrap = el('dawn-resistance');
    if (resWrap) resWrap.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-res-act]');
      if (actBtn && !actBtn.disabled) onResistanceAct(actBtn.dataset.resAct);
    });

    const comWrap = el('dawn-commune');
    if (comWrap) comWrap.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-com-act]');
      if (actBtn && !actBtn.disabled) onCommuneAct(actBtn.dataset.comAct);
    });

    const frontWrap = el('dawn-united-front');
    if (frontWrap) frontWrap.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-front-act]');
      if (actBtn && !actBtn.disabled) onUnitedFrontAct(actBtn.dataset.frontAct);
    });

    const nhWrap = el('dawn-new-humans');
    if (nhWrap) nhWrap.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-nh-act]');
      if (actBtn && !actBtn.disabled) onNewHumansAct(actBtn.dataset.nhAct);
    });

    el('btn-mute').addEventListener('click', () => {
      const on = SFX.toggle();
      el('btn-mute').classList.toggle('muted', !on);
      toast(on ? '声音已开' : '声音已关', 900);
    });

    qsa('#actions .act[data-slot]').forEach(btn => {
      btn.addEventListener('click', () => onObserve(btn.dataset.slot));
    });
    el('btn-talk').addEventListener('click', openSheet);
    el('sheet').addEventListener('click', e => { if (e.target === el('sheet')) closeSheet(); });
    el('q-list').addEventListener('click', e => {
      const b = e.target.closest('.q-item');
      if (b && !b.disabled) onAsk(b.dataset.q);
    });

    qsa('.ev-tab').forEach(t => t.addEventListener('click', () => {
      ui.tab = t.dataset.tab;
      renderEvidence();
    }));

    qsa('#decide .dec').forEach(btn => {
      const act = btn.dataset.act;
      if (act === 'shoot') {
        btn.addEventListener('pointerdown', e => {
          if (ui.locked || btn.disabled) return;
          e.preventDefault();
          ui.holding = true;
          ui.holdStart = performance.now();
          btn.classList.add('holding');
          const tick = () => {
            if (!ui.holding) return;
            const p = Math.min(100, (performance.now() - ui.holdStart) / 800 * 100);
            btn.style.setProperty('--p', p);
            if (p >= 100) {
              ui.holding = false;
              btn.classList.remove('holding');
              btn.style.setProperty('--p', 0);
              onDecide('shoot');
              return;
            }
            ui.holdRaf = requestAnimationFrame(tick);
          };
          tick();
        });
        const cancel = () => {
          if (!ui.holding) return;
          ui.holding = false;
          btn.classList.remove('holding');
          btn.style.setProperty('--p', 0);
          cancelAnimationFrame(ui.holdRaf);
          toast('手抖了。再长按一点。', 1100);
        };
        btn.addEventListener('pointerup', cancel);
        btn.addEventListener('pointercancel', cancel);
        btn.addEventListener('pointerleave', cancel);
      } else {
        btn.addEventListener('click', () => onDecide(act));
      }
    });

    el('art').addEventListener('click', backToDoor);

    el('shop-list').addEventListener('click', e => {
      const floor = e.target.closest('[data-floor-switch]');
      if (floor) {
        const r = KN.switchFloor(st, Number(floor.dataset.floorSwitch));
        if (!r.ok) { toast(r.reason); return; }
        toast(r.text);
        SFX.play('click', 640);
        renderResidents();
        renderShop();
        save();
        return;
      }
      const item = e.target.closest('[data-buy]');
      if (item) { onBuy(item.dataset.buy); return; }
      const rec = e.target.closest('[data-recruit]');
      if (rec) onRecruit(rec.dataset.recruit);
    });

    qsa('[data-resident-list]').forEach(list => {
      list.addEventListener('click', e => {
        const b = e.target.closest('[data-human]') || e.target.closest('[data-canon]');
        if (b) openResidentModal(b.dataset.human || b.dataset.canon);
      });
    });
    el('rm-job-buttons').addEventListener('click', e => {
      const b = e.target.closest('[data-assign]');
      if (b && !b.disabled) onAssign(b.dataset.assign, b.dataset.job);
    });
    const roomWrap = el('rm-room-buttons');
    if (roomWrap) roomWrap.addEventListener('click', e => {
      const b = e.target.closest('[data-room-assign]');
      if (b && !b.disabled) onAssignRoom(b.dataset.roomAssign, b.dataset.room);
    });
    const floorWrap = el('rm-floor-buttons');
    if (floorWrap) floorWrap.addEventListener('click', e => {
      const b = e.target.closest('[data-floor-move]');
      if (b && !b.disabled) onMoveFloor(b.dataset.floorMove, b.dataset.floor);
    });
    el('rm-close').addEventListener('click', closeResidentModal);
    el('resident-modal').addEventListener('click', e => {
      if (e.target === el('resident-modal')) closeResidentModal();
    });

    el('pm-open').addEventListener('click', openPaleManDoor);
    el('pm-options').addEventListener('click', e => {
      const b = e.target.closest('[data-pm-answer]');
      if (b) answerPaleMan(b.dataset.pmAnswer);
    });
    el('pm-continue').addEventListener('click', continueFromPaleMan);
    el('entity-suspects').addEventListener('click', e => {
      const ask = e.target.closest('[data-entity-ask]');
      if (ask && !ask.disabled) { onEntityAsk(ask.dataset.entityAsk); return; }
      const obs = e.target.closest('[data-entity-observe]');
      if (obs && !obs.disabled) { onEntityObserve(obs.dataset.entityObserve); return; }
      const b = e.target.closest('[data-entity-id]');
      if (b && !b.disabled) onEntityPick(b.dataset.entityId);
    });
    el('entity-continue').addEventListener('click', entityContinue);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pausePaleManIfNeeded();
        stopPaleTimer();
      } else if (st && st.phase === 'pale_man' && st.paleMan &&
                 !st.paleMan.resolved && !st.paleMan.opened &&
                 el('pale-man').classList.contains('on')) {
        startPaleTimer();
      }
    });
    window.addEventListener('pagehide', () => {
      pausePaleManIfNeeded();
      stopPaleTimer();
    });
    window.addEventListener('beforeunload', () => {
      pausePaleManIfNeeded();
      stopPaleTimer();
    });

    document.addEventListener('keydown', e => {
      if (!st || !el('screen-night').classList.contains('active')) return;
      if (st.phase === 'entity' || el('entity').classList.contains('on')) return;
      if (e.key === '1') onObserve('face');
      if (e.key === '2') onObserve('hand');
      if (e.key === '3') onObserve('feet');
      if (e.key === '4') onObserve('body');
      if (e.key === '5') onObserve('hall');
      if (e.key === 'q') openSheet();
      if (e.key === 'a') onDecide('open');
      if (e.key === 'r') onDecide('reject');
      if (e.key === 's') onDecide('shoot');
      if (e.key === 'Escape') { closeSheet(); closeResidentModal(); }
    });
  }

  /* ------------------------------------------------------------------ 启动 */
  function boot() {
    fit();
    bind();
    const s = loadSave();
    if (s) {
      el('btn-continue').classList.remove('hidden');
      el('cont-night').textContent = s.night;
    }
    showScreen('title');
  }

  boot();
})();
