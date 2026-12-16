/* KNOCKNIGHT · 视觉层
 * 全部用内联 SVG 现场画：门缝剪影 / 五个观察特写
 * 只根据「可见特征」画细节，不泄露真值
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KNArt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    wall: '#0A0B0D',
    wall2: '#12151A',
    silk: '#1B1E23',
    silkLit: '#2C3036',
    edge: '#3A3F46',
    warm: '#E0B65E',
    bone: '#EAE4D6',
    pale: '#D6E6DA',
    blood: '#8B2A22',
    mud: '#4A3E2C'
  };

  let uid = 0;
  const nid = p => p + (++uid);

  /* 每个功能区一张 AI 插图（缺失/加载失败时回退到下方的手绘 SVG） */
  const ZONE_IMG = {
    face: 'assets/art/zone-face.png',
    hand: 'assets/art/zone-hand.png',
    feet: 'assets/art/zone-feet.png',
    body: 'assets/art/zone-body.png',
    hall: 'assets/art/zone-hall-empty.png'
  };

  /* ------------------------------------------------------------ 门缝剪影 */
  /* 底图用 AI 插图 assets/art/night-door.png；SVG 只叠加随线索变化的人形与细节 */
  function figure(v) {
    /* 原著角色：专属立绘，不再走随机访客剪影 */
    if (v && v.canon) {
      const artId = v.canonArt || v.canon;
      return `
<div class="kn-art kn-canon-figure">
  <img class="kn-art-bg" src="assets/art/night-door.png" alt="" draggable="false">
  <div class="kn-canon-glow"></div>
  <div class="kn-canon-frame">
    ${npcPortrait(artId)}
    <img class="kn-canon-img" src="assets/art/npc/canon-${artId}.png" alt="${v.name || ''}" draggable="false" onerror="this.style.display='none'">
  </div>
  <div class="kn-art-shade"></div>
  <div class="kn-portrait-scan"></div>
</div>`;
    }

    /* 已生成专属访客插图的角色，直接使用整幅立绘 */
    if (v && v.tag && v.tag.art) {
      return `
<div class="kn-art kn-portrait">
  <img class="kn-art-bg" src="assets/art/${v.tag.art}" alt="${v.tag.name}" draggable="false"
       onerror="this.onerror=null;this.src='assets/art/night-door.png'">
  <div class="kn-art-shade"></div>
  <div class="kn-portrait-scan"></div>
</div>`;
    }

    const has = id => v.features && v.features.includes(id);
    const teeth = has('teeth_perfect');
    const weapon = has('uses_weapon');
    const wound = has('has_wound');
    const muddy = has('muddy_shoes');
    const shadowWrong = has('shadow_wrong');
    const gapClip = nid('kn-gap');
    const glow = nid('kn-glow');
    const fgrad = nid('kn-fgrad');

    /* 人物：头、颈、大衣、两条垂着的手臂、小腿和鞋，站在楼梯上（约 284 高 / 视口 600） */
    const person = `
      <!-- 小腿与鞋 -->
      <path d="M398 384 L398 438 Q398 444 404 444 L412 444 L412 384 Z"/>
      <path d="M416 384 L416 444 L424 444 Q430 444 430 438 L430 384 Z"/>
      <ellipse cx="403" cy="446" rx="9.5" ry="4"/>
      <ellipse cx="425" cy="446" rx="9.5" ry="4"/>
      <!-- 大衣 -->
      <path d="M414 214
        C404 214 395 220 391 231
        C388 242 386 260 384 284
        C382 310 381 350 380 391
        L448 391
        C447 350 446 310 444 284
        C442 260 440 242 437 231
        C433 220 424 214 414 214 Z"/>
      <!-- 手臂（略微外张，和衣身留出空隙） -->
      <path d="M393 232 C382 258 375 298 373 330 L372 372"
            stroke-width="13" stroke-linecap="round" fill="none"/>
      <path d="M435 232 C446 258 453 298 455 330 L456 372"
            stroke-width="13" stroke-linecap="round" fill="none"/>
      <circle cx="372" cy="374" r="6.5"/>
      <circle cx="456" cy="374" r="6.5"/>
      <!-- 颈 -->
      <rect x="409" y="204" width="10" height="12" rx="3"/>
      <!-- 头（略长的脸型，头顶一点发形） -->
      <path d="M414 165
        C405 165 399 170 397 178
        C395 186 396 194 399 200
        C402 205 407 208 414 208
        C421 208 426 205 429 200
        C432 194 433 186 431 178
        C429 170 423 165 414 165 Z"/>
    `;

    return `
<div class="kn-art">
  <img class="kn-art-bg" src="assets/art/night-door.png" alt="" draggable="false">
  <svg class="kn-art-fg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <clipPath id="${gapClip}">
        <path d="M348 40 L468 40 L480 300 L490 520 L500 600 L312 600 L334 470 L340 300 Z"/>
      </clipPath>
      <linearGradient id="${fgrad}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#17120E"/>
        <stop offset=".4" stop-color="#090A0D"/>
        <stop offset="1" stop-color="#020304"/>
      </linearGradient>
      <filter id="${glow}" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="6"/>
      </filter>
    </defs>
    <g clip-path="url(#${gapClip})">
      <!-- 地上的影子 -->
      <ellipse cx="${shadowWrong ? 360 : 430}" cy="454" rx="46" ry="5.5" fill="#000" opacity=".5"/>

      <!-- 灯在背后勾出的暖色轮廓 -->
      <g fill="#D8A056" opacity=".2" filter="url(#${glow})">${person}</g>

      <!-- 门外的人形 -->
      <g class="kn-fig" fill="url(#${fgrad})" opacity=".98" stroke="url(#${fgrad})"
         stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${person}</g>

      <!-- 嘴里的牙（只露一条细线，正面不画五官） -->
      ${teeth
        ? `<g class="kn-teeth"><rect x="409.2" y="189.6" width="9.6" height="2.3" rx="1" fill="${C.pale}" opacity=".8"/>
             <line x1="412.4" y1="189.6" x2="412.4" y2="191.9" stroke="#07090D" stroke-width=".6"/>
             <line x1="415.6" y1="189.6" x2="415.6" y2="191.9" stroke="#07090D" stroke-width=".6"/></g>`
        : ''}

      <!-- 携带物 -->
      ${weapon ? `<g transform="rotate(-8 452 318)"><rect x="449" y="286" width="5" height="52" rx="2" fill="#59616A"/>
          <rect x="444" y="334" width="16" height="6" rx="2" fill="#6B737C"/></g>` : ''}
      <!-- 泥点 -->
      ${muddy ? `<g fill="${C.mud}" opacity=".85"><circle cx="394" cy="448" r="4.4"/><circle cx="406" cy="451" r="3.2"/>
          <circle cx="424" cy="448" r="4.4"/><circle cx="436" cy="451" r="3.2"/></g>` : ''}
      <!-- 伤口 -->
      ${wound ? `<path d="M392 276 q10 -7 19 2" stroke="${C.blood}" stroke-width="3.2" fill="none"
          stroke-linecap="round" opacity=".9"/>` : ''}
    </g>
  </svg>
</div>`;
  }

  /* ---------------------------------------------------------------- 特写 */
  function closeup(slot, v) {
    if (!v) return '';
    v = v.tag ? v : Object.assign({ hasCompanion: false, features: [] }, v);
    const has = id => v.features && v.features.includes(id);
    const clues = activeClues(slot, v);
    const hallFigure = slot === 'hall' && (v.hasCompanion || has('stare_at_you') || has('mirror_delay'));
    const src = slot === 'hall'
      ? (hallFigure ? 'assets/art/zone-hall-figure.png' : ZONE_IMG.hall)
      : ZONE_IMG[slot];
    if (!src) return closeupSvg(slot, v);

    try { root.__knLastVisitor = v; } catch (e) {}
    const cls = clues.map(id => 'is-' + id).join(' ');
    const copyLayer = slot === 'face' && has('copy_face')
      ? `<img class="kn-art-bg kn-face-copy" src="${src}" alt="" draggable="false">`
      : '';
    return `
<div class="kn-art kn-closeup ${cls}" data-variant="${slot}-${clues[0] || 'clean'}">
  <img class="kn-art-bg" src="${src}" alt="${slot}" draggable="false"
       onerror="this.onerror=null;window.KNArt&&window.KNArt.fallbackCloseup&&window.KNArt.fallbackCloseup(this.parentElement,'${slot}',window.__knLastVisitor)">
  ${copyLayer}
  <div class="kn-closeup-shade"></div>
  ${clueOverlay(slot, v)}
  <div class="kn-closeup-scan"></div>
  <div class="kn-clue-plate">
    <i></i><span>${CLUE_LABEL[clues[0]] || '未见异常'}</span>
  </div>
</div>`;
  }

  const CLUE_LABEL = {
    teeth_perfect: '牙齿洁白整齐',
    no_blink: '长时间不眨眼',
    copy_face: '半边脸对不上',
    nail_clean: '指甲过干净',
    cold_skin: '手背有寒气',
    muddy_shoes: '鞋底沾着泥',
    shadow_wrong: '影子方向不对',
    burn_black: '皮肤有烧伤黑块',
    has_wound: '身上有伤',
    uses_weapon: '藏着武器',
    stare_at_you: '视线钉在你身上',
    mirror_delay: '影子慢了一拍',
    hasCompanion: '身后还跟着人'
  };

  function activeClues(slot, v) {
    const has = id => v.features && v.features.includes(id);
    if (slot === 'face') return ['teeth_perfect', 'no_blink', 'copy_face'].filter(has);
    if (slot === 'hand') return ['nail_clean', 'cold_skin'].filter(has);
    if (slot === 'feet') return ['muddy_shoes', 'shadow_wrong'].filter(has);
    if (slot === 'body') return ['burn_black', 'has_wound', 'uses_weapon'].filter(has);
    if (slot === 'hall') {
      const list = ['hasCompanion', 'stare_at_you', 'mirror_delay'].filter(id => id === 'hasCompanion' ? v.hasCompanion : has(id));
      return list;
    }
    return [];
  }

  /* 按当前线索在底图上叠加专属视觉标记：同一张底图会变成不同的“图” */
  function clueOverlay(slot, v) {
    const parts = [];
    const has = id => v.features && v.features.includes(id);

    if (slot === 'face') {
      if (has('teeth_perfect')) {
        const f = nid('soft');
        parts.push(`
<defs><filter id="${f}" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur stdDeviation="1.2"/></filter></defs>
<g filter="url(#${f})">
  <ellipse cx="704" cy="704" rx="122" ry="48" fill="#170a07" opacity=".96"/>
  <path d="M591 694 Q704 664 817 694 Q806 722 704 730 Q602 722 591 694 Z" fill="#efe6d2" opacity=".97"/>
  <g stroke="#79664e" stroke-width="3" opacity=".55">
    ${[628, 656, 684, 712, 740, 768, 794].map(x => `<line x1="${x}" y1="672" x2="${x}" y2="730"/>`).join('')}
  </g>
  <path d="M600 710 Q704 742 808 710 Q792 768 704 778 Q618 768 600 710 Z" fill="#d6c6aa" opacity=".65"/>
  <path d="M620 682 Q704 666 790 682" stroke="#fffaf0" stroke-width="5" fill="none" opacity=".8" stroke-linecap="round"/>
</g>`);
      }
      if (has('no_blink')) {
        parts.push(`
<g class="kn-eyes-staring">
  <ellipse cx="548" cy="364" rx="78" ry="46" fill="#040506" opacity=".9"/>
  <ellipse cx="798" cy="358" rx="78" ry="46" fill="#040506" opacity=".9"/>
  <path d="M480 364 Q548 318 616 362 Q550 402 480 364 Z" fill="#d8d0b9" opacity=".95"/>
  <path d="M730 358 Q798 314 866 356 Q800 396 730 358 Z" fill="#d8d0b9" opacity=".95"/>
  <circle cx="550" cy="361" r="12" fill="#544636"/><circle cx="796" cy="355" r="12" fill="#544636"/>
  <circle cx="551" cy="361" r="4" fill="#050607"/><circle cx="795" cy="355" r="4" fill="#050607"/>
  <g stroke="#9b3b2d" stroke-width="2" opacity=".6" fill="none">
    <path d="M494 356 l30 7 m-14 -15 l12 22"/><path d="M850 350 l-26 6 m10 -14 l-10 22"/>
  </g>
  <ellipse cx="550" cy="330" rx="64" ry="16" fill="#e0b65e" opacity=".12"/>
  <ellipse cx="796" cy="324" rx="64" ry="16" fill="#e0b65e" opacity=".12"/>
</g>`);
      }
      if (has('copy_face')) {
        parts.push(`
<g class="kn-face-seam">
  <path d="M704 296 L696 360 L708 426 L699 502 L712 584 L700 652 L711 760 L702 846"
        stroke="#9ec2c6" stroke-width="3" fill="none" opacity=".72"/>
  <path d="M710 298 L702 360 L714 426 L705 502 L718 584 L706 652 L717 760 L708 846"
        stroke="#050607" stroke-width="2.4" fill="none" opacity=".85"/>
  <g stroke="#d5e3df" stroke-width="2" opacity=".45" fill="none">
    <path d="M722 336 q42 96 18 202"/><path d="M676 392 q-16 90 8 168"/>
  </g>
</g>`);
      }
    }

    if (slot === 'hand') {
      if (has('nail_clean')) {
        const nails = [[523, 330, -16], [610, 252, -6], [700, 220, 0], [772, 276, 14], [824, 474, 34]];
        parts.push(`
<g class="kn-clean-nails" opacity=".96">
  ${nails.map(([x, y, r]) => `
    <g transform="rotate(${r} ${x} ${y})">
      <ellipse cx="${x}" cy="${y}" rx="20" ry="30" fill="#e7dcc2" stroke="#fbf4e2" stroke-width="2.4"/>
      <path d="M${x - 10} ${y - 12} q8 -10 20 -8" stroke="#fffdf4" stroke-width="3" fill="none" opacity=".8" stroke-linecap="round"/>
      <path d="M${x - 14} ${y + 18} q14 8 28 0" stroke="#8e7d60" stroke-width="2" fill="none" opacity=".45"/>
    </g>`).join('')}
</g>`);
      }
      if (has('cold_skin')) {
        const f = nid('frost');
        parts.push(`
<defs><filter id="${f}"><feGaussianBlur stdDeviation="5"/></filter></defs>
<path d="M500 690 C494 520 508 352 562 286 C616 224 716 188 770 240 C828 296 842 420 858 514 C868 590 842 656 790 700 Z"
      fill="#8fc2d4" opacity=".2" style="mix-blend-mode:screen" filter="url(#${f})"/>
<g class="kn-frost" stroke="#d4eff3" stroke-width="2.2" fill="none" opacity=".8" stroke-linecap="round">
  ${frostStar(538, 292, 18)}${frostStar(612, 238, 16)}${frostStar(704, 206, 20)}${frostStar(774, 270, 16)}
  ${frostStar(826, 468, 15)}${frostStar(648, 560, 22)}${frostStar(566, 628, 17)}${frostStar(742, 648, 19)}
  <path d="M500 390 q60 -30 120 -8 M548 470 q54 -24 112 -4 M620 540 q44 -20 92 0"/>
</g>
<g fill="#e8fbff" opacity=".5">
  ${Array.from({ length: 22 }).map((_, i) => `<circle cx="${500 + (i * 73) % 370}" cy="${300 + (i * 97) % 370}" r="${1.4 + (i % 3) * .8}"/>`).join('')}
</g>`);
      }
    }

    if (slot === 'feet') {
      if (has('muddy_shoes')) {
        parts.push(`
<g class="kn-mud">
  <path d="M250 610 q70 -24 150 8 q58 24 80 78 l-22 36 q-74 -42 -152 -58 q-42 -10 -56 -64 Z" fill="#4d3b27" opacity=".62"/>
  <path d="M742 606 q80 -22 158 6 q58 20 96 70 l-28 40 q-86 -36 -166 -50 q-44 -8 -60 -66 Z" fill="#4d3b27" opacity=".62"/>
  <g fill="#6b5335" opacity=".8">
    <ellipse cx="310" cy="704" rx="44" ry="10"/><ellipse cx="432" cy="712" rx="30" ry="8"/>
    <ellipse cx="822" cy="706" rx="48" ry="11"/><ellipse cx="946" cy="716" rx="34" ry="8"/>
  </g>
  <g fill="#5c472f" opacity=".75">
    <ellipse cx="268" cy="820" rx="42" ry="15" transform="rotate(-18 268 820)"/>
    <ellipse cx="410" cy="872" rx="48" ry="17" transform="rotate(8 410 872)"/>
    <ellipse cx="760" cy="836" rx="44" ry="15" transform="rotate(14 760 836)"/>
    <ellipse cx="920" cy="892" rx="52" ry="18" transform="rotate(-8 920 892)"/>
  </g>
  <g fill="#70583a" opacity=".8">
    ${[[220, 760, 7], [480, 790, 6], [566, 742, 5], [704, 804, 8], [1020, 780, 6], [1120, 900, 9], [190, 900, 8], [540, 930, 5], [690, 910, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}
  </g>
</g>`);
      }
      if (has('shadow_wrong')) {
        parts.push(`
<g class="kn-wrong-shadow">
  <path d="M270 640 L420 670 L352 300 L214 322 Z" fill="#000" opacity=".74"/>
  <path d="M760 648 L950 690 L1016 318 L882 290 Z" fill="#000" opacity=".74"/>
  <path d="M300 610 L382 630 L336 356 L258 362 Z" fill="#090a0c" opacity=".9"/>
  <path d="M812 616 L904 638 L958 356 L884 338 Z" fill="#090a0c" opacity=".9"/>
  <g stroke="#6e5c42" stroke-width="2" opacity=".35" fill="none">
    <path d="M292 628 L238 330"/><path d="M790 640 L880 300"/>
  </g>
</g>`);
      }
    }

    if (slot === 'body') {
      if (has('burn_black')) {
        const f = nid('burn');
        parts.push(`
<defs><filter id="${f}" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur stdDeviation="3"/></filter></defs>
<g class="kn-burn">
  <path d="M470 290 q80 -70 170 -34 q40 18 36 70 q-4 60 -54 96 q-48 36 -96 12 q-62 -30 -56 -144 Z"
        fill="#1b120c" opacity=".92"/>
  <path d="M520 300 q50 -28 96 4 q24 20 14 58 q-12 44 -56 64 q-36 16 -64 -8 q-30 -28 -12 -78 q8 -24 22 -40 Z"
        fill="#2d1a10" opacity=".88"/>
  <g filter="url(#${f})" fill="#6e2a1c" opacity=".6">
    <path d="M500 320 q40 -24 78 -4 q26 14 48 -2 q20 54 -30 98 q-42 34 -82 6 q-34 -26 -14 -98 Z"/>
  </g>
  <g stroke="#6e2a1c" stroke-width="5" fill="none" opacity=".85" stroke-linecap="round">
    <path d="M498 326 q36 26 64 10 q22 -12 46 10"/>
    <path d="M528 384 q28 -18 56 4 q18 14 38 2"/>
    <path d="M548 298 q18 20 10 48"/>
  </g>
  <g fill="#050403" opacity=".85">
    <circle cx="514" cy="356" r="7"/><circle cx="580" cy="310" r="5"/>
    <circle cx="610" cy="398" r="6"/><circle cx="558" cy="432" r="5"/>
  </g>
</g>`);
      }
      if (has('has_wound')) {
        parts.push(`
<g class="kn-wound">
  <path d="M604 304 q72 -20 122 26 q34 34 10 112 l-18 132 q-56 24 -112 -6 l-14 -108 q-24 -94 12 -156 Z"
        fill="#4a1814" opacity=".62"/>
  <path d="M624 334 q54 -20 90 14 q26 26 8 94" stroke="#8f2118" stroke-width="13" fill="none" opacity=".82" stroke-linecap="round"/>
  <path d="M650 418 q-8 84 10 146 M690 438 q4 60 -4 118" stroke="#6d130f" stroke-width="7" fill="none" opacity=".68" stroke-linecap="round"/>
  <g stroke="#ab9c84" stroke-width="7" opacity=".75" fill="none">
    <path d="M612 346 q76 18 152 0"/><path d="M602 426 q70 22 138 0"/>
  </g>
  <path d="M626 322 q40 -12 74 10" stroke="#c9b8a0" stroke-width="4" fill="none" opacity=".5"/>
</g>`);
      }
      if (has('uses_weapon')) {
        const g = nid('blade');
        parts.push(`
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#d7dde2"/><stop offset=".45" stop-color="#7e878f"/>
  <stop offset="1" stop-color="#2b3036"/></linearGradient></defs>
<g class="kn-weapon" transform="rotate(-6 900 660)">
  <path d="M852 612 L1198 410 L1236 458 L890 668 Z" fill="url(#${g})" stroke="#20242a" stroke-width="4"/>
  <path d="M884 636 L1204 446" stroke="#eef2f4" stroke-width="5" opacity=".55"/>
  <rect x="786" y="598" width="82" height="86" rx="16" transform="rotate(38 827 641)" fill="#3b2a1e" stroke="#806347" stroke-width="4"/>
  <g stroke="#221a14" stroke-width="5" opacity=".7">
    <path d="M812 580 l46 58"/><path d="M836 566 l46 58"/>
  </g>
</g>`);
      }
    }

    if (slot === 'hall') {
      if (v.hasCompanion) {
        parts.push(`
<g class="kn-hall-companion">
  <ellipse cx="772" cy="500" rx="24" ry="29" fill="#090b0e" opacity=".92"/>
  <path d="M772 530 q-40 8 -46 74 l-4 112 l96 0 l-4 -112 q-4 -66 -42 -74 Z" fill="#090b0e" opacity=".92"/>
  <ellipse cx="784" cy="536" rx="20" ry="10" fill="#13161a" opacity=".8"/>
</g>`);
      }
      if (has('stare_at_you')) {
        const f = nid('stare');
        parts.push(`
<defs><filter id="${f}" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<g class="kn-hall-stare">
  <ellipse cx="628" cy="454" rx="12" ry="8" fill="#f4e8c8" filter="url(#${f})" opacity=".9"/>
  <ellipse cx="672" cy="454" rx="12" ry="8" fill="#f4e8c8" filter="url(#${f})" opacity=".9"/>
  <circle cx="628" cy="454" r="4.2" fill="#faf3df"/><circle cx="672" cy="454" r="4.2" fill="#faf3df"/>
  <circle cx="628" cy="454" r="1.8" fill="#06070a"/><circle cx="672" cy="454" r="1.8" fill="#06070a"/>
  <path d="M580 420 L676 386" stroke="#7a3a2d" stroke-width="3" opacity=".2"/>
</g>`);
      }
      if (has('mirror_delay')) {
        parts.push(`
<g class="kn-hall-mirror" opacity=".42">
  <g transform="translate(54 4)" fill="#9aa3a8" filter="url(#none)">
    <ellipse cx="646" cy="462" rx="26" ry="31"/>
    <path d="M646 494 q-42 8 -48 76 l-4 116 l104 0 l-4 -116 q-6 -68 -48 -76 Z"/>
  </g>
  <g stroke="#cfd7d9" stroke-width="1.6" opacity=".45" fill="none">
    <path d="M552 286 L724 286 L746 692 L534 692 Z"/>
    <path d="M590 286 L578 692"/><path d="M684 286 L696 692"/>
  </g>
</g>`);
      }
    }

    return parts.length
      ? `<svg class="kn-clue-overlay" viewBox="0 0 1280 1024" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${parts.join('')}</svg>`
      : '';
  }

  function frostStar(x, y, r) {
    const arms = [];
    for (let a = 0; a < 360; a += 60) {
      const rad = a * Math.PI / 180;
      const x2 = x + Math.cos(rad) * r;
      const y2 = y + Math.sin(rad) * r;
      arms.push(`<line x1="${x}" y1="${y}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`);
    }
    return arms.join('');
  }

  /* ------------------------------------------------------ 原著女性角色立绘 */
  const CANON_ART = {
    jiyaoyao: {
      bg1: '#2b2520', bg2: '#0b0908', hair: '#151217', hairHi: '#39303a',
      cloth: '#e6dfd2', cloth2: '#b6ac9c', skin: '#ecc9ad', skinSh: '#c9987d',
      eyes: '#35241f', lips: '#b66d62', accent: '#e0b65e', mode: 'soft',
      hairStyle: 'long', clothStyle: 'dress'
    },
    suxiaoya: {
      bg1: '#26211d', bg2: '#0b0908', hair: '#3b2a20', hairHi: '#6a4e39',
      cloth: '#cbbda7', cloth2: '#8f816d', skin: '#e8c2a6', skinSh: '#c29179',
      eyes: '#2f221d', lips: '#b27468', accent: '#d9a96c', mode: 'warm',
      hairStyle: 'bob', clothStyle: 'cardigan'
    },
    zhongyuqin: {
      bg1: '#2a1919', bg2: '#0c0809', hair: '#1a1415', hairHi: '#493237',
      cloth: '#6f2425', cloth2: '#3f1417', skin: '#e5bea3', skinSh: '#bf8e76',
      eyes: '#2a1d1c', lips: '#9f3b3b', accent: '#c98977', mode: 'mature',
      hairStyle: 'wavy', clothStyle: 'blazer'
    },
    qinjiangxue: {
      bg1: '#1b252c', bg2: '#080a0d', hair: '#101116', hairHi: '#38404a',
      cloth: '#26303a', cloth2: '#141a20', skin: '#e6c0a6', skinSh: '#bd8c74',
      eyes: '#202329', lips: '#ad7467', accent: '#7fa8bd', mode: 'sharp',
      hairStyle: 'ponytail', clothStyle: 'jacket'
    }
  };

  function npcPortrait(id) {
    const p = CANON_ART[id] || CANON_ART.jiyaoyao;
    const g = nid('npc');
    const hg = nid('hair');
    const hairBack = p.hairStyle === 'long'
      ? `<path d="M58 150 C34 196 38 270 48 320 L80 320 C68 268 66 214 80 166 Z" fill="url(#${hg})"/>
         <path d="M182 150 C206 196 202 270 192 320 L160 320 C172 268 174 214 160 166 Z" fill="url(#${hg})"/>`
      : p.hairStyle === 'bob'
        ? `<path d="M52 134 C40 188 46 224 72 238 L168 238 C194 224 200 188 188 134 Z" fill="url(#${hg})"/>`
        : p.hairStyle === 'wavy'
          ? `<path d="M48 136 C24 190 40 244 26 302 C58 326 84 306 78 268 C70 226 70 188 82 150 Z" fill="url(#${hg})"/>
             <path d="M192 136 C216 190 200 244 214 302 C182 326 156 306 162 268 C170 226 170 188 158 150 Z" fill="url(#${hg})"/>`
          : `<path d="M150 60 C196 34 228 70 224 122 C218 170 194 190 171 196 C178 152 168 104 150 60 Z" fill="url(#${hg})"/>`;

    const bangs = p.hairStyle === 'ponytail'
      ? `<path d="M62 120 C72 70 110 54 132 54 C162 54 190 78 194 122 C174 96 152 88 124 94 C98 100 80 106 62 120 Z" fill="url(#${hg})"/>
         <path d="M90 80 Q124 50 162 78" stroke="${p.hairHi}" stroke-width="6" fill="none" opacity=".55"/>`
      : p.hairStyle === 'wavy'
        ? `<path d="M58 124 C68 64 106 46 136 48 C174 50 194 86 190 132 C168 92 142 90 116 96 C92 102 76 110 58 124 Z" fill="url(#${hg})"/>
           <path d="M164 96 Q180 140 166 184" stroke="url(#${hg})" stroke-width="18" fill="none" stroke-linecap="round"/>`
        : p.hairStyle === 'bob'
          ? `<path d="M56 126 C66 68 104 50 128 50 C164 52 190 82 194 126 C172 96 150 94 124 100 C98 106 76 110 56 126 Z" fill="url(#${hg})"/>
             <path d="M58 132 C48 168 56 200 78 218 C68 190 70 160 78 136 Z" fill="url(#${hg})"/>
             <path d="M190 132 C200 168 192 200 170 218 C180 190 178 160 170 136 Z" fill="url(#${hg})"/>`
          : `<path d="M56 126 C64 64 102 44 132 46 C170 50 192 84 192 130 C174 100 154 94 128 98 C102 102 78 110 56 126 Z" fill="url(#${hg})"/>
             <path d="M70 120 C64 172 70 232 82 286 L100 286 C88 224 86 164 94 122 Z" fill="url(#${hg})"/>
             <path d="M180 120 C188 172 180 232 168 286 L150 286 C160 224 162 164 156 122 Z" fill="url(#${hg})"/>`;

    const cloth = p.clothStyle === 'dress'
      ? `<path d="M22 320 Q30 250 84 232 L156 232 Q210 250 218 320 Z" fill="${p.cloth}"/>
         <path d="M84 232 L120 268 L156 232" fill="none" stroke="${p.cloth2}" stroke-width="4"/>
         <path d="M104 232 L120 252 L136 232" fill="none" stroke="${p.cloth2}" stroke-width="3"/>`
      : p.clothStyle === 'cardigan'
        ? `<path d="M22 320 Q30 250 84 234 L156 234 Q210 250 218 320 Z" fill="${p.cloth}"/>
           <path d="M88 234 L120 292 L152 234" fill="#e7dccd" stroke="${p.cloth2}" stroke-width="4"/>
           <path d="M120 292 L120 320" stroke="${p.cloth2}" stroke-width="4"/>`
        : p.clothStyle === 'blazer'
          ? `<path d="M22 320 Q30 250 84 230 L156 230 Q210 250 218 320 Z" fill="${p.cloth}"/>
             <path d="M84 230 L120 294 L156 230 L176 252 L142 320 L98 320 L64 252 Z" fill="${p.cloth2}" opacity=".8"/>
             <path d="M96 232 L120 280 L144 232" fill="#e9dfd2" stroke="#b89a8b" stroke-width="3"/>`
          : `<path d="M22 320 Q30 252 84 230 L156 230 Q210 252 218 320 Z" fill="${p.cloth}"/>
             <path d="M84 230 L120 266 L156 230" fill="${p.cloth2}" stroke="#52616e" stroke-width="5"/>
             <path d="M74 258 L166 258 L182 320 L58 320 Z" fill="${p.cloth2}" opacity=".55"/>`;

    const eyeShape = p.mode === 'sharp'
      ? `<path d="M78 144 Q95 136 112 144 Q96 154 78 144 Z" fill="#f3eadb"/>
         <path d="M128 144 Q145 136 162 144 Q146 154 128 144 Z" fill="#f3eadb"/>
         <circle cx="96" cy="145" r="6.5" fill="${p.eyes}"/><circle cx="144" cy="145" r="6.5" fill="${p.eyes}"/>
         <circle cx="94" cy="143" r="1.8" fill="#fff" opacity=".75"/><circle cx="142" cy="143" r="1.8" fill="#fff" opacity=".75"/>
         <path d="M76 130 Q96 122 114 132" stroke="#241a18" stroke-width="4" fill="none" stroke-linecap="round"/>
         <path d="M126 132 Q144 122 164 130" stroke="#241a18" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : p.mode === 'mature'
        ? `<ellipse cx="95" cy="146" rx="15" ry="8" fill="#f1e4d4"/><ellipse cx="145" cy="146" rx="15" ry="8" fill="#f1e4d4"/>
           <circle cx="96" cy="146" r="6.8" fill="${p.eyes}"/><circle cx="144" cy="146" r="6.8" fill="${p.eyes}"/>
           <circle cx="94" cy="144" r="1.6" fill="#fff" opacity=".7"/><circle cx="142" cy="144" r="1.6" fill="#fff" opacity=".7"/>
           <path d="M78 132 Q95 124 112 132" stroke="#2a1d1b" stroke-width="3.6" fill="none" stroke-linecap="round"/>
           <path d="M128 132 Q145 124 162 132" stroke="#2a1d1b" stroke-width="3.6" fill="none" stroke-linecap="round"/>`
        : `<path d="M78 145 Q95 134 112 145 Q96 157 78 145 Z" fill="#f4ecdd"/>
           <path d="M128 145 Q145 134 162 145 Q146 157 128 145 Z" fill="#f4ecdd"/>
           <circle cx="96" cy="146" r="7.2" fill="${p.eyes}"/><circle cx="144" cy="146" r="7.2" fill="${p.eyes}"/>
           <circle cx="93" cy="144" r="2" fill="#fff" opacity=".82"/><circle cx="141" cy="144" r="2" fill="#fff" opacity=".82"/>
           <path d="M76 132 Q95 124 114 132" stroke="#3a2925" stroke-width="3.4" fill="none" stroke-linecap="round"/>
           <path d="M126 132 Q145 124 164 132" stroke="#3a2925" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;

    const mouth = p.mode === 'sharp'
      ? `<path d="M104 180 Q120 174 136 180" stroke="${p.lips}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
         <path d="M120 174 L120 182" stroke="${p.lips}" stroke-width="2" opacity=".7"/>`
      : p.mode === 'mature'
        ? `<path d="M102 180 Q120 194 138 180 Q120 184 102 180 Z" fill="${p.lips}"/>`
        : `<path d="M106 181 Q120 188 134 181" stroke="${p.lips}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;

    const extra = id === 'jiyaoyao'
      ? `<path d="M164 98 l7 -9 l7 9 l-7 9 Z" fill="${p.accent}" opacity=".85"/>
         <path d="M74 196 q8 12 20 4" stroke="${p.skinSh}" stroke-width="2" fill="none" opacity=".65"/>`
      : id === 'zhongyuqin'
        ? `<circle cx="180" cy="166" r="5" fill="${p.accent}"/><circle cx="60" cy="166" r="5" fill="${p.accent}"/>
           <path d="M160 90 q22 26 16 70" stroke="#7a2e2e" stroke-width="3" fill="none" opacity=".7"/>`
        : id === 'qinjiangxue'
          ? `<path d="M68 214 L184 214 L196 230 L56 230 Z" fill="#3a4752"/>
             <path d="M120 232 L144 232 L152 320 L130 320 Z" fill="#141a20" opacity=".75"/>
             <path d="M64 154 L58 172" stroke="${p.accent}" stroke-width="2.5" opacity=".6"/>`
          : `<path d="M60 100 Q120 70 180 100" stroke="${p.hairHi}" stroke-width="3" fill="none" opacity=".5"/>`;

    return `
<svg class="kn-npc-svg" viewBox="0 0 240 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${id}">
  <defs>
    <radialGradient id="${g}" cx="50%" cy="26%" r="88%">
      <stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/>
    </radialGradient>
    <linearGradient id="${hg}" x1="0" y1="0" x2=".6" y2="1">
      <stop offset="0" stop-color="${p.hairHi}"/><stop offset=".38" stop-color="${p.hair}"/>
      <stop offset="1" stop-color="#09090b"/>
    </linearGradient>
  </defs>
  <rect width="240" height="320" fill="url(#${g})"/>
  <circle cx="120" cy="124" r="112" fill="${p.accent}" opacity=".07"/>
  <g stroke="${p.accent}" stroke-width="1" opacity=".12" fill="none">
    <circle cx="120" cy="130" r="98"/><circle cx="120" cy="130" r="82"/>
  </g>
  ${hairBack}
  ${cloth}
  <path d="M104 210 L104 238 Q120 252 136 238 L136 210 Z" fill="${p.skinSh}"/>
  <path d="M120 54 C162 54 184 90 181 138 C178 184 154 218 120 218 C86 218 62 184 59 138 C56 90 78 54 120 54 Z"
        fill="${p.skin}" stroke="#3d2a23" stroke-width="2"/>
  <path d="M60 140 C64 186 86 212 120 218 C88 208 72 188 68 150 Z" fill="${p.skinSh}" opacity=".4"/>
  <path d="M150 60 C166 74 176 96 178 126" stroke="#fff3e1" stroke-width="3" fill="none" opacity=".22"/>
  ${bangs}
  ${eyeShape}
  <path d="M119 152 L116 164 Q120 168 126 164" stroke="${p.skinSh}" stroke-width="2" fill="none" opacity=".7"/>
  ${mouth}
  ${extra}
  <rect x="0" y="0" width="240" height="320" fill="none" stroke="#000" stroke-width="10" opacity=".22"/>
</svg>`;
  }

  function closeupSvg(slot, v) {
    if (!v) return '';
    v = v.tag ? v : Object.assign({ hasCompanion: false }, v);
    if (!v.features) v.features = [];
    const has = id => v.features && v.features.includes(id);
    if (slot === 'face') return face(v);
    if (slot === 'hand') return hand(v);
    if (slot === 'feet') return feet(v);
    if (slot === 'body') return bodyView(v);
    if (slot === 'hall') return hall(v);
    return '';
  }

  function fallbackCloseup(container, slot, v) {
    if (!container) return;
    container.innerHTML = closeupSvg(slot, v || { features: [], hasCompanion: false });
  }

  /* 视口统一 750×600，内容按此构图 */
  function face(v) {
    const teeth = v.features.includes('teeth_perfect');
    const noBlink = v.features.includes('no_blink');
    const copy = v.features.includes('copy_face');
    const g = nid('fg');
    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${g}" cx=".46" cy=".34" r=".72">
      <stop offset="0" stop-color="#23272D"/><stop offset=".62" stop-color="#101216"/>
      <stop offset="1" stop-color="#08090B"/>
    </radialGradient>
    <filter id="${g}n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/>
      <feColorMatrix type="saturate" values="0"/></filter>
  </defs>
  <rect width="750" height="600" fill="#08090B"/>
  <ellipse cx="375" cy="300" rx="420" ry="360" fill="url(#${g})"/>

  <!-- 头 -->
  <path d="M375 34 C512 34 566 140 566 286 C566 438 486 540 375 540 C264 540 184 438 184 286 C184 140 238 34 375 34 Z"
        fill="#2A2E35" stroke="#3B4149" stroke-width="2"/>
  <!-- 头发 -->
  <path d="M182 300 C186 118 274 26 375 26 C478 26 564 118 568 300 C548 196 492 140 375 140 C258 140 200 196 182 300 Z"
        fill="#0D1013"/>
  <!-- 眉 -->
  <path d="M242 218 q52 -20 96 -4" stroke="#12151A" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M412 216 q52 -18 96 4" stroke="#12151A" stroke-width="9" fill="none" stroke-linecap="round"/>
  <!-- 眼 -->
  <g>
    <ellipse cx="292" cy="272" rx="46" ry="${noBlink ? 26 : 19}" fill="#07080A"/>
    <ellipse cx="458" cy="272" rx="46" ry="${noBlink ? 26 : 19}" fill="#07080A"/>
    <circle cx="302" cy="272" r="${noBlink ? 3 : 7}" fill="#C7BEA2" opacity=".85"/>
    <circle cx="448" cy="272" r="${noBlink ? 3 : 7}" fill="#C7BEA2" opacity=".85"/>
    ${noBlink ? '' : `<path d="M246 258 q46 -22 92 -6" stroke="#121519" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>
      <path d="M412 252 q46 -16 92 6" stroke="#121519" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>`}
  </g>
  <!-- 鼻 -->
  <path d="M375 296 q-14 44 6 54" stroke="#1B1F24" stroke-width="7" fill="none" stroke-linecap="round"/>
  <!-- 嘴 -->
  <path d="M288 384 Q375 424 462 384 Q375 478 288 384 Z" fill="#0A0B0C"/>
  <!-- 牙 -->
  <g class="kn-teeth">
    ${teeth
      ? `<rect x="302" y="392" width="146" height="30" rx="4" fill="${C.pale}" opacity=".94"/>
         ${[1, 2, 3, 4].map(i => `<line x1="${302 + i * 29}" y1="392" x2="${302 + i * 29}" y2="422" stroke="#0A0B0C" stroke-width="3" opacity=".55"/>`).join('')}`
      : `<rect x="302" y="394" width="146" height="26" rx="4" fill="#B0A488" opacity=".62"/>
         <rect x="360" y="392" width="18" height="30" rx="2" fill="#0A0B0C" opacity=".85"/>
         <path d="M302 404 q74 12 146 0" stroke="#6E6247" stroke-width="3" fill="none" opacity=".5"/>`}
  </g>
  <!-- 复制错误：半边脸接缝 -->
  ${copy ? `<path d="M375 40 L375 540" stroke="#12161A" stroke-width="3" opacity=".55"/>
    <path d="M392 130 q26 60 24 140" stroke="#151A1F" stroke-width="4" fill="none" opacity=".6"/>` : ''}
  <!-- 皮肤颗粒 -->
  <rect width="750" height="600" filter="url(#${g}n)" opacity=".055" style="mix-blend-mode:overlay"/>
  <!-- 门缝遮罩：脸被门框压住边缘 -->
  <rect x="0" y="0" width="54" height="600" fill="#05060A"/>
  <rect x="696" y="0" width="54" height="600" fill="#05060A"/>
</svg>`;
  }

  function hand(v) {
    const clean = v.features.includes('nail_clean');
    const cold = v.features.includes('cold_skin');
    const g = nid('hg');
    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${g}" cx=".48" cy=".3" r=".78">
      <stop offset="0" stop-color="#262A31"/><stop offset="1" stop-color="#0A0C0F"/>
    </radialGradient>
  </defs>
  <rect width="750" height="600" fill="#090A0C"/>
  <ellipse cx="375" cy="300" rx="430" ry="330" fill="url(#${g})"/>

  <!-- 袖口 -->
  <path d="M232 600 L232 512 Q375 470 518 512 L518 600 Z" fill="#15181D" stroke="#2A2F36" stroke-width="2"/>

  <!-- 手掌 -->
  <path d="M262 530 L262 300 C262 236 306 202 362 200 L470 200 C520 200 546 232 546 272 L546 530 Z"
        fill="#2C3138" stroke="#3E444C" stroke-width="2.5"/>
  <!-- 四指 -->
  <g fill="#2C3138" stroke="#3E444C" stroke-width="2.5">
    <rect x="268" y="196" width="58" height="150" rx="29"/>
    <rect x="330" y="150" width="58" height="196" rx="29"/>
    <rect x="392" y="140" width="58" height="206" rx="29"/>
    <rect x="454" y="162" width="56" height="184" rx="28"/>
  </g>
  <!-- 拇指 -->
  <path d="M262 300 q-58 12 -72 74 q-12 56 26 74 q34 14 52 -20 L262 392 Z"
        fill="#2C3138" stroke="#3E444C" stroke-width="2.5" transform="translate(16,-24)"/>

  <!-- 指甲 -->
  <g>
    ${[[297, 216], [359, 172], [421, 162], [482, 182]].map(([x, y]) => `
      <ellipse cx="${x}" cy="${y}" rx="15" ry="19"
        fill="${clean ? '#DDD3BC' : '#A2936D'}" opacity=".92"/>
      ${clean ? '' : `<path d="M${x - 12} ${y + 2} q12 9 24 0" stroke="#181410" stroke-width="5" fill="none" opacity=".9"/>
        <circle cx="${x - 4}" cy="${y + 12}" r="2.6" fill="#0E0C08" opacity=".8"/>`}
    `).join('')}
  </g>
  <!-- 掌纹 / 关节 -->
  <path d="M280 380 q86 26 176 0" stroke="#191D22" stroke-width="4" fill="none" opacity=".9"/>
  <path d="M300 330 q70 18 150 4" stroke="#191D22" stroke-width="3" fill="none" opacity=".7"/>
  <!-- 冷 -->
  ${cold ? `<g opacity=".55" fill="none" stroke="#A8C6C6" stroke-width="2.4" stroke-linecap="round">
      <path d="M300 440 q16 -20 32 0 q16 -20 32 0"/>
      <path d="M386 480 q16 -20 32 0 q16 -20 32 0"/>
      <path d="M340 512 q14 -18 28 0"/>
    </g>` : ''}
  <!-- 门框压边 -->
  <rect x="0" y="0" width="60" height="600" fill="#05060A"/>
  <rect x="690" y="0" width="60" height="600" fill="#05060A"/>
</svg>`;
  }

  function feet(v) {
    const muddy = v.features.includes('muddy_shoes');
    const wrong = v.features.includes('shadow_wrong');
    const g = nid('eg');
    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${g}" cx=".5" cy=".2" r=".8">
      <stop offset="0" stop-color="#1A1E24"/><stop offset="1" stop-color="#08090B"/>
    </radialGradient>
  </defs>
  <rect width="750" height="600" fill="#08090B"/>
  <rect y="268" width="750" height="332" fill="#0E1115"/>
  <rect width="750" height="600" fill="url(#${g})" opacity=".9"/>

  <!-- 地砖透视 -->
  <g stroke="#1A1E24" stroke-width="2" fill="none">
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${375 + (i - 3) * 40} 268 L${i * 128} 600"/>`).join('')}
    ${[0, 1, 2, 3].map(i => `<line x1="0" y1="${340 + i * 78}" x2="750" y2="${340 + i * 78}"/>`).join('')}
  </g>

  <!-- 影子（方向与光相反；错误则朝同侧） -->
  <g fill="#000" opacity=".72">
    ${wrong
      ? `<path d="M250 512 L360 512 L300 380 L214 380 Z"/><path d="M400 512 L512 512 L500 384 L414 384 Z"/>`
      : `<path d="M250 512 L360 512 L214 404 L150 404 Z"/><path d="M400 512 L512 512 L600 408 L536 408 Z"/>`}
  </g>

  <!-- 鞋 -->
  <g fill="#242830" stroke="#3C424B" stroke-width="3">
    <path d="M196 470 q6 -96 84 -96 q78 0 84 96 q6 58 -84 58 q-90 0 -84 -58 Z"/>
    <path d="M386 470 q6 -96 84 -96 q78 0 84 96 q6 58 -84 58 q-90 0 -84 -58 Z"/>
  </g>
  <!-- 鞋头高光 -->
  <g fill="#333944" opacity=".8">
    <ellipse cx="280" cy="404" rx="52" ry="16"/>
    <ellipse cx="470" cy="404" rx="52" ry="16"/>
  </g>
  <!-- 鞋带 -->
  <g stroke="#4A5058" stroke-width="5" fill="none" stroke-linecap="round">
    <path d="M228 452 q52 -14 104 0"/><path d="M228 470 q52 -14 104 0"/>
    <path d="M418 452 q52 -14 104 0"/><path d="M418 470 q52 -14 104 0"/>
  </g>
  <!-- 泥 -->
  ${muddy ? `<g fill="${C.mud}" opacity=".88">
      <path d="M198 508 q82 22 164 0 q-6 30 -82 30 q-76 0 -82 -30 Z"/>
      <path d="M388 508 q82 22 164 0 q-6 30 -82 30 q-76 0 -82 -30 Z"/>
      <circle cx="168" cy="556" r="8"/><circle cx="292" cy="572" r="6"/><circle cx="562" cy="560" r="7"/>
    </g>` : ''}
  <!-- 门框压边 -->
  <rect x="0" y="0" width="58" height="600" fill="#05060A"/>
  <rect x="692" y="0" width="58" height="600" fill="#05060A"/>
</svg>`;
  }

  function bodyView(v) {
    const weapon = v.features.includes('uses_weapon');
    const wound = v.features.includes('has_wound');
    const g = nid('bg');
    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${g}" cx=".5" cy=".28" r=".8">
      <stop offset="0" stop-color="#1D2127"/><stop offset="1" stop-color="#08090B"/>
    </radialGradient>
  </defs>
  <rect width="750" height="600" fill="#08090B"/>
  <rect width="750" height="600" fill="url(#${g})"/>
  <ellipse cx="375" cy="566" rx="150" ry="22" fill="#000" opacity=".6"/>

  <!-- 全身（窄、瘦长） -->
  <g fill="#282D34" stroke="#3B414A" stroke-width="2">
    <ellipse cx="375" cy="104" rx="46" ry="56"/>
    <rect x="358" y="152" width="34" height="26" rx="6"/>
    <path d="M375 174 C330 180 310 218 306 288 L300 470 L450 470 L444 288 C440 218 420 180 375 174 Z"/>
    <rect x="326" y="452" width="42" height="130" rx="14"/>
    <rect x="382" y="452" width="42" height="130" rx="14"/>
  </g>
  <!-- 手臂 -->
  <g stroke="#282D34" stroke-width="26" stroke-linecap="round" fill="none">
    <path d="M316 224 L288 372"/><path d="M434 224 L462 372"/>
  </g>
  <!-- 手上东西 -->
  ${weapon
    ? `<g><rect x="452" y="330" width="12" height="120" rx="4" fill="#4B5158" transform="rotate(-10 458 390)"/>
        <rect x="446" y="430" width="30" height="14" rx="4" fill="#5C626A" transform="rotate(-10 461 437)"/></g>`
    : `<g fill="#2E333A" stroke="#3B414A" stroke-width="2">
        <ellipse cx="286" cy="382" rx="17" ry="22"/><ellipse cx="464" cy="382" rx="17" ry="22"/>
      </g>`}
  <!-- 伤口 -->
  ${wound ? `<g>
      <path d="M330 250 q26 -14 44 8" stroke="${C.blood}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M338 268 q8 54 -4 106" stroke="${C.blood}" stroke-width="11" opacity=".5" fill="none"/>
    </g>` : ''}
  <!-- 门框压边 -->
  <rect x="0" y="0" width="56" height="600" fill="#05060A"/>
  <rect x="694" y="0" width="56" height="600" fill="#05060A"/>
</svg>`;
  }

  function hall(v) {
    const two = v.hasCompanion;
    const g = nid('lg');
    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <radialGradient id="${g}" cx=".5" cy=".46" r=".62">
      <stop offset="0" stop-color="#1B2026"/><stop offset="1" stop-color="#06070A"/>
    </radialGradient>
  </defs>
  <rect width="750" height="600" fill="#06070A"/>
  <rect width="750" height="600" fill="url(#${g})"/>

  <!-- 走廊透视 -->
  <g stroke="#171B21" stroke-width="2" fill="none">
    <path d="M0 0 L296 232"/><path d="M750 0 L454 232"/>
    <path d="M0 600 L296 388"/><path d="M750 600 L454 388"/>
    <path d="M120 0 L330 232"/><path d="M630 0 L420 232"/>
    <path d="M120 600 L330 388"/><path d="M630 600 L420 388"/>
  </g>
  <!-- 尽头 -->
  <rect x="296" y="232" width="158" height="156" fill="#101419"/>
  <rect x="330" y="266" width="90" height="106" fill="#0B0E12" stroke="#242A31" stroke-width="2"/>
  <line x1="375" y1="266" x2="375" y2="372" stroke="#1A1F26" stroke-width="2"/>

  <!-- 地上一道光 -->
  <path d="M330 600 L420 600 L392 400 L358 400 Z" fill="${C.warm}" opacity=".09"/>

  <!-- 主影 -->
  <g fill="#1C2127">
    <ellipse cx="375" cy="288" rx="24" ry="29"/>
    <path d="M375 320 q-38 6 -42 70 l-4 84 l92 0 l-4 -84 q-4 -64 -42 -70 Z"/>
  </g>
  ${two ? `<g fill="#151A1F">
    <ellipse cx="434" cy="306" rx="18" ry="23"/>
    <path d="M434 332 q-30 6 -33 56 l-4 72 l74 0 l-4 -72 q-3 -50 -33 -56 Z"/>
    <path d="M412 402 q-6 26 6 40" stroke="#151A1F" stroke-width="8" fill="none"/>
  </g>` : ''}

  <!-- 声控灯 -->
  <g>
    <rect x="292" y="44" width="166" height="12" rx="6" fill="#242A31"/>
    <rect x="292" y="54" width="166" height="5" rx="2" fill="${C.warm}" opacity=".5"/>
    <path d="M300 58 L450 58 L470 200 L280 200 Z" fill="${C.warm}" opacity=".045"/>
  </g>
  <!-- 墙上的字 -->
  <g fill="#3A342A" opacity=".55" font-family="Songti SC, serif" font-size="26">
    <text x="120" y="330">别开门</text>
  </g>
  <!-- 门框压边 -->
  <rect x="0" y="0" width="56" height="600" fill="#05060A"/>
  <rect x="694" y="0" width="56" height="600" fill="#05060A"/>
</svg>`;
  }

  /* ------------------------------------------------------------ M3 动态实体立绘
   * 凌晨三点清查里的嫌疑人：坐起 / 呼吸 / 歪头 / 黑血 / 红血。
   * 只渲染已经暴露出来的线索，不提前画出未观察到的真值细节。
   */
  function entityPortrait(s) {
    const clueText = ((s && s.clues) || []).join(' ') + ' ' + ((s && s.hint) || '');
    const shown = !!(s && (s.observed || (s.asked || 0) > 0));
    const black = !!s && s.outcome === 'black';
    const red = !!s && s.outcome === 'red';
    const uncanny = !!s && s.kind === 'impostor' && (shown || black);
    const pinpoint = shown && /针尖|瞳孔/.test(clueText);
    const teeth = shown && /牙/.test(clueText);
    const g = nid('ent');
    const skin = uncanny ? '#d8d9cd' : '#d9b79e';
    const skinSh = uncanny ? '#a9ada3' : '#b88a72';
    const shirt = uncanny ? '#252b2d' : '#3a3e45';
    const cls = black ? 'black' : red ? 'red' : uncanny ? 'uncanny' : 'calm';

    const eyes = pinpoint
      ? `<circle cx="163" cy="86" r="2.1" fill="#050505"/>
         <circle cx="192" cy="86" r="2.1" fill="#050505"/>
         <circle cx="163" cy="86" r="5.6" fill="none" stroke="#efeee4" stroke-width="2"/>
         <circle cx="192" cy="86" r="5.6" fill="none" stroke="#efeee4" stroke-width="2"/>`
      : `<ellipse cx="163" cy="86" rx="5" ry="2.6" fill="#f1eee2"/>
         <ellipse cx="192" cy="86" rx="5" ry="2.6" fill="#f1eee2"/>
         <circle cx="163" cy="86" r="2" fill="#171717"/>
         <circle cx="192" cy="86" r="2" fill="#171717"/>`;

    const mouth = teeth
      ? `<rect x="160" y="104" width="34" height="8" rx="2.5" fill="#0b0b0b"/>
         <g fill="#f8f7ee">
           <rect x="162" y="105" width="5" height="5.5" rx="1"/>
           <rect x="168" y="105" width="5" height="5.5" rx="1"/>
           <rect x="174" y="105" width="5" height="5.5" rx="1"/>
           <rect x="180" y="105" width="5" height="5.5" rx="1"/>
           <rect x="186" y="105" width="5" height="5.5" rx="1"/>
         </g>`
      : `<path d="M166 108 Q177 114 188 107" stroke="#5a2c2c" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;

    const blood = black
      ? `<ellipse cx="180" cy="207" rx="92" ry="16" fill="#050505" opacity=".9"/>
         <path d="M150 118 Q145 150 152 178" stroke="#0a0a0a" stroke-width="5" fill="none" opacity=".85"/>
         <path d="M174 208 Q216 202 252 214" stroke="#3b3b3b" stroke-width="2" fill="none" opacity=".45"/>`
      : red
        ? `<ellipse cx="180" cy="207" rx="86" ry="15" fill="#7e1d18" opacity=".9"/>
           <path d="M146 112 Q142 148 150 176" stroke="#9a2a22" stroke-width="5" fill="none" opacity=".85"/>`
        : '';

    return `
<div class="entity-portrait entity-portrait-${cls}" data-entity-outcome="${cls}">
  <svg class="entity-svg" viewBox="0 0 360 230" role="img" aria-label="凌晨三点的嫌疑人">
    <defs>
      <radialGradient id="${g}bg" cx="50%" cy="42%" r="75%">
        <stop offset="0" stop-color="#2b2320"/>
        <stop offset=".62" stop-color="#121316"/>
        <stop offset="1" stop-color="#060708"/>
      </radialGradient>
      <linearGradient id="${g}bl" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2a2d31"/>
        <stop offset="1" stop-color="#111316"/>
      </linearGradient>
    </defs>
    <rect width="360" height="230" fill="url(#${g}bg)"/>
    <rect x="24" y="14" width="312" height="20" rx="3" fill="#1b1d21"/>
    <path d="M52 56 L308 56 L326 100 L34 100 Z" fill="url(#${g}bl)"/>
    <ellipse cx="180" cy="78" rx="78" ry="24" fill="#c9c2b5" opacity=".82"/>
    ${blood}
    <g class="entity-figure">
      <path d="M116 200 Q114 144 148 122 L212 122 Q246 144 244 200 Z" fill="${shirt}"/>
      <path d="M154 126 L154 104 L206 104 L206 126 Q180 142 154 126 Z" fill="${skinSh}"/>
      <g class="entity-head">
        <ellipse cx="180" cy="86" rx="33" ry="39" fill="${skin}"/>
        <path d="M146 82 Q148 42 180 42 Q212 42 214 82 Q198 60 180 62 Q162 60 146 82 Z" fill="#161313"/>
        <g class="entity-eyes">${eyes}</g>
        ${mouth}
      </g>
      <path d="M132 148 Q114 172 122 202" stroke="${skin}" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M228 148 Q246 172 238 202" stroke="${skin}" stroke-width="13" fill="none" stroke-linecap="round"/>
    </g>
    <path d="M38 198 Q180 172 322 198 L322 230 L38 230 Z" fill="#17191d" opacity=".96"/>
    <path d="M60 204 Q180 186 300 204" stroke="#30343a" stroke-width="2" fill="none" opacity=".7"/>
  </svg>
</div>`;
  }

  return { figure, closeup, fallbackCloseup, npcPortrait, entityPortrait, C };
});
