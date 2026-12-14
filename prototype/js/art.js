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

  /* ------------------------------------------------------------ 门缝剪影 */
  function figure(v) {
    const has = id => v.features && v.features.includes(id);
    const teeth = has('teeth_perfect');
    const weapon = has('uses_weapon');
    const wound = has('has_wound');
    const muddy = has('muddy_shoes');
    const shadowWrong = has('shadow_wrong');
    const slitGrad = nid('slitg');
    const slitClip = nid('slitc');
    const body = nid('body');
    const glow = nid('glow');
    const fade = nid('fade');
    const doorL = nid('dl');
    const doorR = nid('dr');
    const figGrad = nid('fgr');

    /* 人物：头顶 54，脚出画。门缝 309..441 */
    const person = `
      <ellipse cx="374" cy="120" rx="50" ry="56"/>
      <rect x="355" y="166" width="40" height="40" rx="10"/>
      <path d="M375 192 C334 198 306 232 296 300 L290 470 L470 470 L464 300 C454 232 426 198 375 192 Z"/>
      <path d="M298 258 C282 312 278 366 282 412" stroke-width="26" stroke-linecap="round" fill="none"/>
      <path d="M452 258 C468 312 472 366 468 412" stroke-width="26" stroke-linecap="round" fill="none"/>
      <rect x="324" y="452" width="38" height="148" rx="13"/>
      <rect x="392" y="452" width="38" height="148" rx="13"/>
    `;

    return `
<svg class="kn-svg" viewBox="0 0 750 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="${slitGrad}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".34"/>
      <stop offset=".45" stop-color="${C.warm}" stop-opacity=".18"/>
      <stop offset=".9" stop-color="${C.warm}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${glow}" cx=".5" cy=".38" r=".6">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".12"/>
      <stop offset=".7" stop-color="${C.warm}" stop-opacity=".035"/>
      <stop offset="1" stop-color="${C.warm}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="1"/>
      <stop offset=".78" stop-color="#fff" stop-opacity="1"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="${body}m"><rect width="750" height="600" fill="url(#${fade})"/></mask>
    <linearGradient id="${doorL}" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0" stop-color="#14120E"/><stop offset=".28" stop-color="#0A0908"/>
      <stop offset="1" stop-color="#030303"/>
    </linearGradient>
    <linearGradient id="${figGrad}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#333A45"/>
      <stop offset=".16" stop-color="#232830"/>
      <stop offset=".5" stop-color="#161920"/>
      <stop offset=".84" stop-color="#232830"/>
      <stop offset="1" stop-color="#333A45"/>
    </linearGradient>
    <linearGradient id="${doorR}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0F0E0B"/><stop offset=".3" stop-color="#080807"/>
      <stop offset="1" stop-color="#030303"/>
    </linearGradient>
    <clipPath id="${slitClip}"><rect x="309" y="0" width="132" height="600"/></clipPath>
    <g id="${body}">${person}</g>
  </defs>

  <rect width="750" height="600" fill="${C.wall}"/>
  <rect width="750" height="600" fill="url(#${glow})"/>

  <!-- 地面 -->
  <rect y="560" width="750" height="40" fill="#07080A"/>
  <line x1="0" y1="560" x2="750" y2="560" stroke="${C.edge}" stroke-opacity=".28"/>

  <!-- 影子 -->
  <ellipse cx="${shadowWrong ? 226 : 375}" cy="572" rx="${shadowWrong ? 150 : 118}" ry="20"
    fill="#000" opacity=".72"/>

  <!-- 门外暗部的人形 -->
  <g fill="#0B0D12" stroke="#13161C" stroke-width="2" class="kn-fig" mask="url(#${body}m)">
    <use href="#${body}"/>
  </g>

  <!-- 门板与门缝 -->
  <rect x="0" y="0" width="309" height="600" fill="url(#${doorL})"/>
  <rect x="441" y="0" width="309" height="600" fill="url(#${doorR})"/>
  <!-- 木纹 -->
  <g stroke="#E0B65E" stroke-opacity=".028" stroke-width="2">
    <line x1="46" y1="0" x2="52" y2="600"/><line x1="112" y1="0" x2="107" y2="600"/>
    <line x1="180" y1="0" x2="186" y2="600"/><line x1="246" y1="0" x2="241" y2="600"/>
    <line x1="520" y1="0" x2="514" y2="600"/><line x1="588" y1="0" x2="594" y2="600"/>
    <line x1="658" y1="0" x2="652" y2="600"/><line x1="712" y1="0" x2="718" y2="600"/>
  </g>
  <!-- 刮痕 -->
  <g stroke="#E0B65E" stroke-opacity=".06" stroke-linecap="round">
    <line x1="60" y1="300" x2="150" y2="326" stroke-width="1.4"/>
    <line x1="588" y1="470" x2="656" y2="446" stroke-width="1.2"/>
  </g>
  <rect x="303" y="0" width="6" height="600" fill="${C.warm}" opacity=".07"/>
  <rect x="441" y="0" width="6" height="600" fill="${C.warm}" opacity=".05"/>
  <line x1="309" y1="0" x2="309" y2="600" stroke="${C.warm}" stroke-opacity=".30"/>
  <line x1="441" y1="0" x2="441" y2="600" stroke="${C.warm}" stroke-opacity=".18"/>

  <!-- 门缝照亮的部分 -->
  <g clip-path="url(#${slitClip})">
    <rect x="309" y="0" width="132" height="600" fill="url(#${slitGrad})" opacity=".42"/>
    <g class="kn-fig" mask="url(#${body}m)">
      <use href="#${body}" fill="#0A0C10"/>
      <use href="#${body}" fill="none" stroke="#4B5361" stroke-width="1.6" stroke-opacity=".28"/>
    </g>
    <!-- 脸上一点点回暖的光，让五官浮出来 -->
    <ellipse cx="375" cy="122" rx="44" ry="50" fill="#161A20" opacity=".9" mask="url(#${body}m)"/>
    <!-- 头顶的暗，压出帽檐一样的阴影 -->
    <ellipse cx="375" cy="72" rx="50" ry="26" fill="#000" opacity=".55" mask="url(#${body}m)"/>
    <!-- 五官 -->
    <g>
      <ellipse cx="357" cy="112" rx="7.6" ry="4.2" fill="#04050A"/>
      <ellipse cx="391" cy="114" rx="7.2" ry="3.9" fill="#04050A"/>
      <circle cx="358" cy="111" r="1.3" fill="#D6C8A6" opacity=".5"/>
      <circle cx="392" cy="113" r="1.2" fill="#D6C8A6" opacity=".44"/>
      <path d="M375 130 q-5 11 3 13" stroke="#12151A" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M347 100 q12 -3 21 1" stroke="#0E1116" stroke-width="2.8" fill="none" stroke-linecap="round" opacity=".9"/>
      <path d="M382 102 q11 -4 20 -1" stroke="#0E1116" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".85"/>
      <!-- 嘴 -->
      <rect x="362" y="141" width="26" height="6" rx="3" fill="#08090C"/>
      ${teeth
        ? `<g class="kn-teeth"><rect x="363" y="141.6" width="24" height="4.8" rx="1.6" fill="${C.pale}" opacity=".9"/>
             <line x1="371" y1="141.6" x2="371" y2="146.4" stroke="#08090C" stroke-width="1" opacity=".55"/>
             <line x1="379" y1="141.6" x2="379" y2="146.4" stroke="#08090C" stroke-width="1" opacity=".55"/></g>`
        : `<g class="kn-teeth"><rect x="363" y="142" width="24" height="4.2" rx="1.6" fill="#9E9478" opacity=".4"/></g>`}
    </g>
    <!-- 携带物 -->
    ${weapon ? `<rect x="462" y="300" width="10" height="86" rx="3" fill="${C.edge}" transform="rotate(-13 467 343)"/>` : ''}
    <!-- 泥点 -->
    ${muddy ? `<g fill="${C.mud}" opacity=".8"><rect x="316" y="470" width="48" height="10" rx="3"/><rect x="388" y="470" width="46" height="9" rx="3"/><circle cx="340" cy="512" r="4"/><circle cx="412" cy="534" r="4.5"/></g>` : ''}
    <!-- 伤口 -->
    ${wound ? `<path d="M330 300 q20 -12 34 4" stroke="${C.blood}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>` : ''}
  </g>
</svg>`;
  }

  /* ---------------------------------------------------------------- 特写 */
  function closeup(slot, v) {
    const has = id => v.features && v.features.includes(id);
    if (slot === 'face') return face(v);
    if (slot === 'hand') return hand(v);
    if (slot === 'feet') return feet(v);
    if (slot === 'body') return bodyView(v);
    if (slot === 'hall') return hall(v);
    return '';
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

  return { figure, closeup, C };
});
