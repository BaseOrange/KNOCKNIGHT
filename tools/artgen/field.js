/* KNOCKNIGHT artgen · 高度场 + 光照内核 */
(function (global) {
  'use strict';
  const F = Math.floor;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixRGB = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  function hex(h) {
    const n = parseInt(String(h).replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hash2(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - F(n);
  }
  function vnoise(x, y) {
    const xi = F(x), yi = F(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi);
    const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  function fbm(x, y, oct) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2.02; a *= 0.5; }
    return s;
  }

  /* 高度体：cx cy rx ry rot z(n 正=凸 负=凹) n power material feather */
  function buildField(W, H, blobs, baseColor) {
    const pos = new Float32Array(W * H);
    const col = new Float32Array(W * H * 3);
    const base = hex(baseColor || '#93806a');
    for (let i = 0; i < W * H; i++) { col[i * 3] = base[0]; col[i * 3 + 1] = base[1]; col[i * 3 + 2] = base[2]; }

    for (let bi = 0; bi < blobs.length; bi++) {
      const b = blobs[bi];
      const op = b.op || 'add';
      if (op === 'paint') continue;
      const rx = b.rx != null ? b.rx : b.r;
      const ry = b.ry != null ? b.ry : (b.r != null ? b.r : rx);
      if (!rx || !ry) continue;
      const rot = b.rot || 0, cos = Math.cos(-rot), sin = Math.sin(-rot);
      const pad = Math.max(rx, ry) * 1.05 + 2;
      const x0 = Math.max(0, F(b.cx - pad)), x1 = Math.min(W - 1, Math.ceil(b.cx + pad));
      const y0 = Math.max(0, F(b.cy - pad)), y1 = Math.min(H - 1, Math.ceil(b.cy + pad));
      const z = b.z == null ? 1 : b.z;
      const power = b.power == null ? 0.5 : b.power;
      const n = b.n || 2;
      for (let y = y0; y <= y1; y++) {
        const dy0 = y + 0.5 - b.cy;
        for (let x = x0; x <= x1; x++) {
          const dx0 = x + 0.5 - b.cx;
          const u = dx0 * cos - dy0 * sin;
          const v = dx0 * sin + dy0 * cos;
          let q;
          if (n === 2) q = 1 - (u / rx) * (u / rx) - (v / ry) * (v / ry);
          else q = 1 - Math.pow(Math.abs(u / rx), n) - Math.pow(Math.abs(v / ry), n);
          if (q <= 0) continue;
          const qs = q * q * (3 - 2 * q);
          const h = Math.abs(z) * Math.pow(qs, power);
          const i = y * W + x;
          if (op === 'sub') pos[i] -= h * 0.85;
          else if (op === 'base') { if (h > pos[i]) pos[i] = h; }
          else pos[i] += h;
        }
      }
    }

    /* 着色：软边混色 */
    for (let bi = 0; bi < blobs.length; bi++) {
      const b = blobs[bi];
      if ((b.op || 'add') !== 'paint' || !b.color) continue;
      const rx = b.rx != null ? b.rx : b.r, ry = b.ry != null ? b.ry : (b.r != null ? b.r : rx);
      const pad = Math.max(rx, ry) * 1.03 + 2;
      const x0 = Math.max(0, F(b.cx - pad)), x1 = Math.min(W - 1, Math.ceil(b.cx + pad));
      const y0 = Math.max(0, F(b.cy - pad)), y1 = Math.min(H - 1, Math.ceil(b.cy + pad));
      const c = hex(b.color);
      const soft = b.soft == null ? 0.25 : b.soft;
      const alpha = b.alpha == null ? 1 : b.alpha;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = (x + 0.5 - b.cx) / rx, v = (y + 0.5 - b.cy) / ry;
          const q = 1 - u * u - v * v;
          if (q <= 0) continue;
          const w = smooth(0, soft, q) * alpha;
          if (w <= 0.002) continue;
          const i = (y * W + x) * 3;
          col[i] = lerp(col[i], c[0], w);
          col[i + 1] = lerp(col[i + 1], c[1], w);
          col[i + 2] = lerp(col[i + 2], c[2], w);
        }
      }
    }

    for (let i = 0; i < W * H; i++) pos[i] = Math.tanh(pos[i] * 1.15);
    return { pos, col };
  }

  function shade(W, H, field, o) {
    let pos = field.pos; const fcol = field.col;
    if (o.wrinkle) {
      const hp = new Float32Array(W * H);
      const wr = o.wrinkle, sc = o.wrinkleScale || 1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const fine = fbm(x * 0.11 * sc, y * 0.2 * sc, 3) - 0.5;
        const broad = fbm(x * 0.018 * sc, y * 0.05 * sc, 4) - 0.5;
        hp[i] = pos[i] + (fine * 0.55 + broad) * wr;
      }
      pos = hp;
    }
    const img = new Uint8ClampedArray(W * H * 4);
    const n3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const l1 = n3(o.keyDir || [0.2, 0.9, 0.55]);
    const l2 = n3(o.fillDir || [-0.6, -0.2, 0.9]);
    const hv = n3([l1[0], l1[1], l1[2] + 1]);
    const K = o.relief == null ? 6 : o.relief;
    const shadowC = hex(o.shadowCol || '#0b1016');
    const midC = hex(o.midCol || '#7d6750');
    const hiC = hex(o.hiCol || '#f0d7a4');
    const albedo = (o.albedo || []).map(hex);
    const grain = o.grain == null ? 0.05 : o.grain;
    const mottle = o.mottle || 0, pore = o.pore || 0;
    const shin = o.shininess || 18, rimP = o.rimPower || 3.2, rimA = o.rim == null ? 0.4 : o.rim;
    const vx = o.vignette == null ? 0.55 : o.vignette;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const hC = pos[i];
        const hL = pos[y * W + Math.max(0, x - 1)];
        const hR = pos[y * W + Math.min(W - 1, x + 1)];
        const hU = pos[Math.max(0, y - 1) * W + x];
        const hD = pos[Math.min(H - 1, y + 1) * W + x];
        let nx = (hL - hR) * K, ny = (hU - hD) * K, nz = 1;
        const nl = Math.hypot(nx, ny, nz);
        nx /= nl; ny /= nl; nz /= nl;
        const d1 = Math.max(0, nx * l1[0] + ny * l1[1] + nz * l1[2]);
        const d2 = Math.max(0, nx * l2[0] + ny * l2[1] + nz * l2[2]);
        const sp = Math.pow(Math.max(0, nx * hv[0] + ny * hv[1] + nz * hv[2]), shin);
        const rim = Math.pow(1 - clamp(nz, 0, 1), rimP) * rimA;
        const ao = clamp(0.4 + 0.6 * smooth(-0.02, 0.14, hC), 0, 1);
        const a = [fcol[i * 3], fcol[i * 3 + 1], fcol[i * 3 + 2]];
        let lum = (d1 * 0.95 + d2 * 0.2 + rim) * ao;
        const mot = mottle ? (fbm(x * 0.05, y * 0.05, 3) - 0.5) * mottle : 0;
        const por = pore ? (hash2(x * 1.7, y * 1.7) - 0.5) * pore : 0;
        lum = clamp(lum + mot + por, 0, 2.4);
        if (o.falloff) {
          const fy = y / H;
          lum *= lerp(o.falloff[1], o.falloff[0], smooth(0, 1, fy));
        }
        let col = lum < 0.36 ? mixRGB(shadowC, midC, lum / 0.36) : mixRGB(midC, hiC, smooth(0.36, 1, lum));
        col = [col[0] * (a[0] / 140), col[1] * (a[1] / 130), col[2] * (a[2] / 120)];
        col[0] += sp * 200 * (a[0] / 255 + 0.2);
        col[1] += sp * 175 * (a[1] / 255 + 0.18);
        col[2] += sp * 135 * (a[2] / 255 + 0.15);
        const dx = (x / W - 0.5) * 2, dy = (y / H - 0.5) * 2;
        const vg = 1 - vx * Math.pow(Math.min(1, Math.hypot(dx, dy * 0.92) * 0.92), 2.1);
        col = [col[0] * vg, col[1] * vg, col[2] * vg];
        if (grain) {
          const g = (hash2(x * 1.13 + y * 0.71, y * 1.37 - x * 0.43) - 0.5) * grain * 255;
          col = [col[0] + g, col[1] + g, col[2] + g];
        }
        img[i * 4] = col[0]; img[i * 4 + 1] = col[1]; img[i * 4 + 2] = col[2]; img[i * 4 + 3] = 255;
      }
    }
    return img;
  }

  global.ArtField = { buildField, shade, hex, fbm, hash2, clamp, lerp, smooth, mixRGB };
})(window);
