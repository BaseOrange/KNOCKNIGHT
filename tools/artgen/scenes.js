/* KNOCKNIGHT artgen · 场景定义 */
(function () {
  'use strict';
  const A = window.ArtField;

  const C_SKIN = '#93806a', C_HAIR = '#0d0a08', C_BROW = '#171009',
        C_WHITE = '#a2957c', C_IRIS = '#1c1108', C_LIP = '#4a2d28';

  /* ---- 通用头部框架，脸的"骨"：所有变体共用 ---- */
  function faceBlobs(v) {
    v = v || {};
    const cy = v.cy || 268;
    const B = [];
    /* 肩与颈（base 撑住画面底部） */
    B.push({ cx: 375, cy: 700, rx: 330, ry: 300, z: 0.7, op: 'add' });
    B.push({ cx: 375, cy: 588, rx: 104, ry: 96, z: 0.5, op: 'add' });
    /* 颅骨（唯一的 base，脸的地基） */
    B.push({ cx: 375, cy: cy - 10, rx: 156, ry: 206, z: 0.60, op: 'base', power: 0.46 });
    /* 下颌、颧、额 */
    B.push({ cx: 375, cy: cy + 128, rx: 104, ry: 108, z: 0.10, power: 0.6 });
    B.push({ cx: 276, cy: cy + 62, rx: 44, ry: 64, z: 0.12 });
    B.push({ cx: 474, cy: cy + 62, rx: 44, ry: 64, z: 0.12 });
    B.push({ cx: 375, cy: cy - 74, rx: 132, ry: 84, z: 0.09 });
    /* 太阳穴、颊侧凹陷 */
    B.push({ cx: 212, cy: cy + 30, rx: 40, ry: 56, z: 0.10, op: 'sub' });
    B.push({ cx: 538, cy: cy + 30, rx: 40, ry: 56, z: 0.10, op: 'sub' });
    B.push({ cx: 268, cy: cy + 118, rx: 52, ry: 44, z: 0.05, op: 'sub' });
    B.push({ cx: 482, cy: cy + 118, rx: 52, ry: 44, z: 0.05, op: 'sub' });
    /* 眉弓 */
    B.push({ cx: 292, cy: cy - 46, rx: 66, ry: 20, z: 0.11 });
    B.push({ cx: 458, cy: cy - 46, rx: 66, ry: 20, z: 0.11 });
    /* 眼窝 */
    B.push({ cx: 312, cy: cy - 4, rx: 60, ry: 36, z: 0.10, op: 'sub' });
    B.push({ cx: 438, cy: cy - 4, rx: 60, ry: 36, z: 0.10, op: 'sub' });
    /* 眼球：低凸 + 眼白 */
    B.push({ cx: 312, cy: cy - 4, r: 26, z: 0.14, power: 0.45 });
    B.push({ cx: 438, cy: cy - 4, r: 26, z: 0.14, power: 0.45 });
    B.push({ cx: 312, cy: cy - 4, r: 26, color: C_WHITE, op: 'paint', soft: 0.14 });
    B.push({ cx: 438, cy: cy - 4, r: 26, color: C_WHITE, op: 'paint', soft: 0.14 });
    /* 虹膜与瞳孔 */
    B.push({ cx: v.eyeOff ? 314 + v.eyeOff : 316, cy: cy - 2, r: 11, color: C_IRIS, op: 'paint', soft: 0.18 });
    B.push({ cx: v.eyeOff ? 436 - v.eyeOff : 434, cy: cy - 2, r: 11, color: C_IRIS, op: 'paint', soft: 0.18 });
    B.push({ cx: 316, cy: cy - 2, r: 5, color: '#080605', op: 'paint', soft: 0.2 });
    B.push({ cx: 434, cy: cy - 2, r: 5, color: '#080605', op: 'paint', soft: 0.2 });
    /* 眼睑遮罩 */
    B.push({ cx: 312, cy: cy - 30, rx: 44, ry: 30, color: C_SKIN, op: 'paint', soft: 0.55, alpha: 0.9 });
    B.push({ cx: 438, cy: cy - 30, rx: 44, ry: 30, color: C_SKIN, op: 'paint', soft: 0.55, alpha: 0.9 });
    B.push({ cx: 312, cy: cy + 26, rx: 40, ry: 24, color: C_SKIN, op: 'paint', soft: 0.55, alpha: 0.9 });
    B.push({ cx: 438, cy: cy + 26, rx: 40, ry: 24, color: C_SKIN, op: 'paint', soft: 0.55, alpha: 0.9 });
    /* 上眼睑：压住眼球上缘 */
    B.push({ cx: 296, cy: cy - 30, rx: 40, ry: 10, z: 0.05, op: 'sub' });
    B.push({ cx: 454, cy: cy - 30, rx: 40, ry: 10, z: 0.05, op: 'sub' });
    B.push({ cx: 312, cy: cy - 26, rx: 38, ry: 10, color: C_BROW, op: 'paint', soft: 0.5 });
    B.push({ cx: 438, cy: cy - 26, rx: 38, ry: 10, color: C_BROW, op: 'paint', soft: 0.5 });
    /* 鼻：一体式 */
    B.push({ cx: 375, cy: cy + 24, rx: 17, ry: 76, z: 0.17, power: 0.62 });
    B.push({ cx: 375, cy: cy + 100, rx: 28, ry: 26, z: 0.22, power: 0.62 });
    B.push({ cx: 351, cy: cy + 106, rx: 17, ry: 13, z: 0.10, power: 0.75 });
    B.push({ cx: 399, cy: cy + 106, rx: 17, ry: 13, z: 0.10, power: 0.75 });
    B.push({ cx: 358, cy: cy + 110, rx: 7, ry: 5, z: 0.07, op: 'sub' });
    B.push({ cx: 392, cy: cy + 110, rx: 7, ry: 5, z: 0.07, op: 'sub' });
    B.push({ cx: 375, cy: cy + 112, rx: 16, ry: 5, z: 0.06, op: 'sub' });

    /* 唇 */
    B.push({ cx: 375, cy: cy + 156, rx: 58, ry: 13, z: 0.12, power: 0.62 });
    B.push({ cx: 375, cy: cy + 180, rx: 50, ry: 12, z: 0.10, power: 0.62 });
    B.push({ cx: 375, cy: cy + 168, rx: 60, ry: 4, z: 0.09, op: 'sub' });
    B.push({ cx: 375, cy: cy + 157, rx: 56, ry: 12, color: C_LIP, op: 'paint' });
    B.push({ cx: 375, cy: cy + 181, rx: 48, ry: 11, color: C_LIP, op: 'paint' });
    /* 下巴 */
    B.push({ cx: 375, cy: cy + 212, rx: 44, ry: 32, z: 0.08 });
    /* 耳 */
    B.push({ cx: 202, cy: cy + 26, rx: 18, ry: 42, z: 0.22 });
    B.push({ cx: 548, cy: cy + 26, rx: 18, ry: 42, z: 0.22 });
    B.push({ cx: 204, cy: cy + 26, rx: 9, ry: 30, z: 0.14, op: 'sub' });
    B.push({ cx: 546, cy: cy + 26, rx: 9, ry: 30, z: 0.14, op: 'sub' });
    /* 发：穹顶 + 发际线以上着色 */
    B.push({ cx: 375, cy: cy - 132, rx: 174, ry: 124, z: 0.14 });
    B.push({ cx: 375, cy: cy - 152, rx: 172, ry: 118, color: C_HAIR, op: 'paint', soft: 0.3 });
    B.push({ cx: 375, cy: cy - 46, rx: 176, ry: 94, z: 0.30, op: 'sub' });
    /* 眉毛、额纹着色 */
    B.push({ cx: 310, cy: cy - 46, rx: 56, ry: 8, color: C_BROW, op: 'paint', soft: 0.5 });
    B.push({ cx: 440, cy: cy - 46, rx: 56, ry: 8, color: C_BROW, op: 'paint', soft: 0.5 });
    return B;
  }

  const LIGHT_DOOR = { keyDir: [0.06, 0.96, 0.42], fillDir: [-0.72, -0.28, 0.62], rim: 0.5, rimPower: 3.0 };

  const SCENES = {
    face_door: {
      w: 750, h: 600,
      build: () => faceBlobs({}),
      light: Object.assign({}, LIGHT_DOOR, {
        relief: 11.5, albedo: ALBEDO, shadowCol: '#05070b', midCol: '#453f36', hiCol: '#cfbf9c', falloff: [0.9, 0.22],
        grain: 0.06, mottle: 0.07, pore: 0.04, shininess: 26, vignette: 0.66, wrinkle: 0.05
      })
    }
  };

  window.ART_SCENES = SCENES;
})();
