/* KNOCKNIGHT · 声音
 * 全部现场合成（WebAudio），不依赖任何音频文件
 */
(function (root) {
  'use strict';
  let ctx = null;
  let master = null;
  let enabled = true;
  let drone = null;

  function init() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function knock(force) {
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const at = t + i * (0.24 + Math.random() * 0.05);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.14);
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = 240 + Math.random() * 60;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime((force || 0.5) * 0.8, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      src.connect(bp).connect(g).connect(master);
      src.start(at);
      src.stop(at + 0.2);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(96, at);
      osc.frequency.exponentialRampToValueAtTime(52, at + 0.12);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, at);
      og.gain.linearRampToValueAtTime(0.5, at + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      osc.connect(og).connect(master);
      osc.start(at);
      osc.stop(at + 0.24);
    }
  }

  function click(freq, dur, vol) {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.05));
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + (dur || 0.05) + 0.02);
  }

  function door() {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.9);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.8);
    bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    src.connect(bp).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.9);
  }

  function gun() {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(lp).connect(g).connect(master);
    src.start(t);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.7, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(og).connect(master);
    o.start(t);
    o.stop(t + 0.32);
  }

  function heartbeat() {
    const t = ctx.currentTime;
    [0, 0.16].forEach((off, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(60, t + off);
      o.frequency.exponentialRampToValueAtTime(38, t + off + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.linearRampToValueAtTime(i ? 0.22 : 0.3, t + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.2);
      o.connect(g).connect(master);
      o.start(t + off);
      o.stop(t + off + 0.24);
    });
  }

  function dawn() {
    const t = ctx.currentTime;
    [196, 147, 98].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.linearRampToValueAtTime(0.08, t + i * 0.12 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 1.6);
      o.connect(g).connect(master);
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 1.7);
    });
  }

  function omen() {
    const t = ctx.currentTime;
    [46, 69, 92.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 0.94, t + 4.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 170;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.09, t + 0.25);
      g.gain.setValueAtTime(i === 0 ? 0.16 : 0.09, t + 3.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);
      o.connect(lp).connect(g).connect(master);
      o.start(t);
      o.stop(t + 4.5);
    });
    knock(0.75);
  }

  function ambience(on) {
    if (!ctx) return;
    if (on && !drone) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 42;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = 42.7;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 200;
      o.connect(lp); o2.connect(lp);
      lp.connect(g).connect(master);
      o.start(); o2.start();
      drone = { o, o2, g };
    } else if (!on && drone) {
      drone.o.stop(); drone.o2.stop();
      drone = null;
    }
  }

  const PLAY = { knock, door, gun, click, heartbeat, dawn, omen };

  function play(name, arg) {
    if (!enabled) return;
    if (!init()) return;
    if (name === 'click') return click(arg || 320, 0.04, 0.05);
    if (PLAY[name]) PLAY[name]();
  }

  function toggle() {
    enabled = !enabled;
    if (master) master.gain.value = enabled ? 0.9 : 0;
    return enabled;
  }

  root.KNSFX = { init, play, toggle, ambience, isEnabled: () => enabled };
})(typeof self !== 'undefined' ? self : this);
