/* 星星駕駛艙 v12.4.1 等待畫面音樂（太空冒險版）：用 Web Audio 即時合成，不用音樂檔、沒有授權問題。
   原創小曲：老派線上冒險遊戲的部落味（木琴、太鼓、木鼓、木魚、沙鈴）加上科幻感（合成器琶音、長音墊底、回聲、星光叮聲、雷射掃音、合成主奏）；E 小調五聲為主，每分 118 拍，16 小節一輪（約 33 秒）。
   有上傳自己的音樂檔時（setFile，blob: 網址）改播那個檔、循環；檔播不了就退回合成版。
   只提供開始、停止、壓低（講話時）；什麼時候放由 tablet.js 決定。瀏覽器規定要先有使用者點擊，unlock() 在第一次點畫面時呼叫。
   v12.5.0：不再等點畫面才試著放；瀏覽器不准時 blocked＝true（tablet.js 顯示「點一下畫面」），點了再放。完成一步的歡呼與煙火聲（celebrate，程式合成）。 */
(function (root) {
'use strict';
var blocked = false, ctx = null, master = null, comp = null, echo = null, noiseBuf = null, timer = null, playing = false, step = 0, nextT = 0, ducked = false;
var BPM = 118, STEP = 60 / BPM / 2, LOOK = 0.15, VOL = 0.2, DUCK = 0.05;
var mtof = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
/* 和弦（每小節一個）：根音與分解和弦；E 小調五聲為主，i–VII–VI–VII 的冒險進行 */
var CH = { Em: [40, [52, 55, 59, 64]], D: [38, [50, 54, 57, 62]], C: [36, [48, 52, 55, 60]], G: [43, [55, 59, 62, 67]], Am: [45, [57, 60, 64, 69]] };
var PROG = ['Em', 'Em', 'D', 'D', 'C', 'C', 'D', 'D', 'C', 'D', 'Em', 'G', 'Am', 'C', 'D', 'D'];
/* A 段：木琴主旋律（每小節 8 個八分音符，null＝休止），往上跳的四度、五度帶出出發的感覺 */
var MEL = [
  [64, null, 67, 69, 71, null, 74, 71], [69, 67, 64, null, 67, null, 69, null],
  [62, null, 69, 71, 74, null, 76, 74], [71, 69, 67, null, 69, null, null, null],
  [67, null, 72, 71, 67, null, 64, null], [64, 67, 72, 76, 79, null, 76, null],
  [74, null, 74, 76, 74, 71, 69, null], [71, null, null, null, 69, 71, 74, 76]];
/* B 段：吹管英雄主題 [起拍, 音, 長度（八分音符數）]，最後兩小節一路往上衝回 A 段 */
var FLUTE = [
  [[0, 79, 6], [6, 76, 2]], [[0, 74, 4], [4, 76, 2], [6, 79, 2]], [[0, 83, 6], [6, 81, 2]], [[0, 79, 8]],
  [[0, 81, 4], [4, 79, 2], [6, 76, 2]], [[0, 79, 4], [4, 76, 2], [6, 72, 2]], [[0, 74, 2], [2, 76, 2], [4, 79, 2], [6, 81, 2]], [[0, 83, 4], [4, 81, 2], [6, 79, 2]]];
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, dur, dest) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
function marimba(t, m, v) {
  var f = mtof(m), g = ctx.createGain(), g2 = ctx.createGain(), d = m < 60 ? 0.8 : 0.5;
  g.connect(master); g2.connect(master); env(g, t, 0.004, v, d); env(g2, t, 0.002, v * 0.22, 0.09);
  osc('sine', f, t, d, g); osc('sine', f * 3.93, t, 0.12, g2);
}
function flute(t, m, len) {
  var f = mtof(m), dur = len * STEP, g = ctx.createGain(), lp = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vg = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(g); g.connect(master);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.07); g.gain.setValueAtTime(0.13, t + Math.max(0.08, dur - 0.12)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(echo); var o1 = osc('square', f, t, dur, lp), o2 = osc('triangle', f * 2, t, dur, lp); lp.frequency.value = 1900;
  vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.007, t + 0.25); vib.connect(vg); vg.connect(o1.frequency); vib.start(t); vib.stop(t + dur + 0.05);
  var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2; n.connect(bp); bp.connect(ng); ng.connect(master); env(ng, t, 0.03, 0.025, 0.2); n.start(t); n.stop(t + 0.3);
}
/* 號角：鋸齒波過低通，和弦長音，B 段每小節第一拍 */
function horn(t, ms, len, v) { var g = ctx.createGain(), lp = ctx.createBiquadFilter(), dur = len * STEP; lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1500, t + 0.12); lp.connect(g); g.connect(master);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v, t + Math.max(0.06, dur - 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  ms.forEach(function (m) { osc('sawtooth', mtof(m), t, dur, lp); osc('sawtooth', mtof(m) * 1.004, t, dur, lp); }); }
/* 大鼓（太鼓感）：低頻、長一點的尾巴 */
function taiko(t, v) { var g = ctx.createGain(), o = ctx.createOscillator(); g.connect(master); env(g, t, 0.003, v, 0.6); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.3); o.connect(g); o.start(t); o.stop(t + 0.7); shakerHit(t, v * 0.25, 1800); }
function shakerHit(t, v, f) { var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; n.connect(bp); bp.connect(g); g.connect(master); env(g, t, 0.002, v, 0.05); n.start(t); n.stop(t + 0.08); }
/* 科幻：長音墊底（兩個略為走音的鋸齒波，低通慢慢打開） */
function pad(t, ms, len) { var g = ctx.createGain(), lp = ctx.createBiquadFilter(), dur = len * STEP; lp.type = 'lowpass'; lp.Q.value = 4; lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(1600, t + dur * 0.6); lp.frequency.linearRampToValueAtTime(600, t + dur); lp.connect(g); g.connect(master);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.4); g.gain.setValueAtTime(0.03, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
  ms.forEach(function (m) { osc('sawtooth', mtof(m) * 0.997, t, dur + 0.1, lp); osc('sawtooth', mtof(m) * 1.003, t, dur + 0.1, lp); }); }
/* 科幻：十六分音符琶音（方波、短、送進回聲） */
function arp(t, m, v) { var g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = mtof(m) * 2; bp.Q.value = 1.2; bp.connect(g); g.connect(master); g.connect(echo); env(g, t, 0.003, v, 0.09); osc('square', mtof(m), t, 0.1, bp); }
/* 科幻：星光叮聲（高音正弦，長尾，送進回聲） */
function sparkle(t, m) { var g = ctx.createGain(); g.connect(master); g.connect(echo); env(g, t, 0.002, 0.07, 0.9); osc('sine', mtof(m), t, 1, g); osc('sine', mtof(m) * 2.76, t, 0.3, g); }
/* 科幻：雷射掃音（過門用） */
function zap(t) { var g = ctx.createGain(), o = ctx.createOscillator(); g.connect(master); g.connect(echo); env(g, t, 0.005, 0.05, 0.28); o.type = 'sine'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.28); o.connect(g); o.start(t); o.stop(t + 0.35); }
function bass(t, m) { var g = ctx.createGain(); g.connect(master); env(g, t, 0.01, 0.32, 0.45); osc('triangle', mtof(m), t, 0.5, g); osc('sine', mtof(m), t, 0.5, g); }
function logdrum(t, hi, v) {
  var g = ctx.createGain(), o = ctx.createOscillator(), f0 = hi ? 260 : 150; g.connect(master); env(g, t, 0.003, v, hi ? 0.16 : 0.32);
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.14); o.connect(g); o.start(t); o.stop(t + 0.4);
}
function woodblock(t, v) { var g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 6; bp.connect(g); g.connect(master); env(g, t, 0.001, v, 0.06); osc('triangle', 1100, t, 0.08, bp); }
function shaker(t, v) { var n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; hp.type = 'highpass'; hp.frequency.value = 5500; n.connect(hp); hp.connect(g); g.connect(master); env(g, t, 0.005, v, 0.05); n.start(t); n.stop(t + 0.08); }

function play(i, t) {
  var bar = Math.floor(i / 8) % 16, s = i % 8, ch = CH[PROG[bar]], secB = bar >= 8, r = ch[1];
  if (s === 0) bass(t, ch[0]); if (s === 3) bass(t, ch[0]); if (s === 4) bass(t, ch[0] + 7);
  if (s === 0) taiko(t, 0.62); if (s === 3 || s === 4) logdrum(t, false, 0.42); if (s === 6) logdrum(t, true, 0.3);
  if (s === 2 || s === 5) woodblock(t, 0.13); shaker(t, s % 2 ? 0.06 : 0.03);
  if (bar % 4 === 3 && s >= 4) logdrum(t, s < 6, 0.32 + 0.06 * (s - 4)); /* 每四小節一個鼓的過門 */
  if (bar === 15 && s >= 6) taiko(t, 0.5);
  marimba(t, [r[0], r[2], r[3], r[2], r[0], r[2], r[3], r[1]][s] + (secB ? 0 : -12) + 12, secB ? 0.12 : 0.1); /* 一直往前推的分解和弦 */
  if (s === 0 && bar % 2 === 0) pad(t, [r[0] + 12, r[1] + 12, r[2] + 12], 16); /* 兩小節一個長音墊底 */
  var ar = [r[0], r[1], r[2], r[3]].map(function (x) { return x + 24; }), ai = (s * 2) % 4; arp(t, ar[ai], secB ? 0.05 : 0.035); arp(t + STEP / 2, ar[(ai + 1) % 4] + (s === 7 ? 12 : 0), secB ? 0.04 : 0.028);
  if (s === 7 && bar % 2 === 1) sparkle(t, r[3] + 24);
  if (bar % 4 === 3 && s === 7) zap(t + STEP / 2);
  if (!secB) { var m = MEL[bar][s]; if (m) marimba(t, m, 0.34); }
  else {
    if (s === 0) horn(t, [r[1] + 12, r[2] + 12, r[3] + 12], 6, 0.045);
    FLUTE[bar - 8].forEach(function (n) { if (n[0] === s) flute(t, n[1], n[2]); });
  }
}
function sched() { while (nextT < ctx.currentTime + LOOK) { play(step, nextT); step = (step + 1) % 128; nextT += STEP; } }

function unlock() {
  try {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
      ctx = new AC(); comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.0001; master.connect(comp); comp.connect(ctx.destination);
      /* 回聲：附點八分音符的延遲，回授裡過低通，讓合成器聲音有太空感 */
      echo = ctx.createGain(); echo.gain.value = 0.32; var dl = ctx.createDelay(1), fb = ctx.createGain(), lpf = ctx.createBiquadFilter(); dl.delayTime.value = STEP * 1.5; fb.gain.value = 0.38; lpf.type = 'lowpass'; lpf.frequency.value = 2600;
      echo.connect(dl); dl.connect(lpf); lpf.connect(fb); fb.connect(dl); lpf.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') { var pr = ctx.resume(); if (pr && pr.then) pr.then(function () { if (ctx.state === 'running') blocked = false; }).catch(function () {}); }
    return true;
  } catch (e) { return false; }
}
function target() { return ducked ? DUCK : VOL; }
/* 自己的音樂檔：HTML audio、循環；音量用淡入淡出（HTML audio 的音量是線性的，所以另一組大小） */
var fileEl = null, fileOk = false, mode = '', fadeT = null, FVOL = 0.4, FDUCK = 0.1;
function setFile(url) { try { fileEl = new Audio(); fileEl.preload = 'auto'; fileEl.loop = true; fileEl.volume = 0; fileEl.src = url; fileOk = true; fileEl.onerror = function () { fileOk = false; if (mode === 'file') { playing = false; mode = ''; start(); } }; } catch (e) { fileOk = false; } }
function fadeTo(v, sec, done) { clearInterval(fadeT); var from = fileEl.volume, n = Math.max(1, Math.round(sec * 20)), i = 0;
  fadeT = setInterval(function () { i++; try { fileEl.volume = Math.max(0, Math.min(1, from + (v - from) * i / n)); } catch (e) {} if (i >= n) { clearInterval(fadeT); if (done) done(); } }, 50); }
function start() {
  if (playing) return;
  if (fileOk && fileEl) { playing = true; mode = 'file'; blocked = false; var pr = fileEl.play(); if (pr && pr.catch) pr.catch(function (e) { playing = false; mode = ''; if (e && e.name === 'NotAllowedError') { blocked = true; return; } fileOk = false; start(); }); fadeTo(ducked ? FDUCK : FVOL, 1.2); return; }
  if (!unlock()) return; if (ctx.state === 'suspended') blocked = true; playing = true; mode = 'synth'; step = 0; nextT = ctx.currentTime + 0.1;
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0.0001, ctx.currentTime); master.gain.exponentialRampToValueAtTime(target(), ctx.currentTime + 1.2);
  sched(); timer = setInterval(sched, 25);
}
function stop() {
  if (!playing) return; playing = false;
  if (mode === 'file') { mode = ''; fadeTo(0, 0.8, function () { try { fileEl.pause(); } catch (e) {} }); return; }
  mode = ''; clearInterval(timer); timer = null;
  try { var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t); master.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); } catch (e) {}
}
function duck(on) { ducked = !!on; if (playing && mode === 'file') { fadeTo(ducked ? FDUCK : FVOL, 0.25); return; } if (!playing || !ctx) return; try { var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t); master.gain.exponentialRampToValueAtTime(target(), t + 0.25); } catch (e) {} }
/* v12.4.3 試播時先嗶一聲（直接接到喇叭，不經淡入），確認聲音通道是通的 */
function beep() { if (!unlock()) return false; try { var t = ctx.currentTime + 0.02, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.35); return true; } catch (e) { return false; } }
/* v12.5.0 完成一步：煙火（咻—碰—劈哩啪啦）＋歡呼（多層濾波雜訊模擬人群），全長約 3.5 秒；直接接喇叭，不受等待音樂音量影響 */
function nz(t, dur, type, f, q, peak, att, out) { var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
  b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05); return b; }
function celebrate() { if (!unlock() || ctx.state !== 'running') return false; try {
  var t0 = ctx.currentTime + 0.05, out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  /* v12.6.0 勝利小號：G4–C5–E5（三連音）、G5 長一點、再 E5–G5、最後 C6 大和弦，接著才放煙火與歡呼 */
  var fan = [[67, 0, .12], [72, .13, .12], [76, .26, .12], [79, .39, .3], [76, .72, .12], [79, .85, .12], [84, 1.0, .9]], br = ctx.createBiquadFilter(); br.type = 'lowpass'; br.frequency.value = 3200; br.connect(out);
  fan.forEach(function (n) { [0, 7].forEach(function (det) { var o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + n[1]; o.type = det ? 'square' : 'sawtooth'; o.frequency.value = mtof(n[0]) * (det ? 1.003 : 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(det ? 0.05 : 0.09, t + 0.02); g.gain.setValueAtTime(det ? 0.05 : 0.09, t + n[2] * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + n[2] + 0.08); o.connect(g); g.connect(br); o.start(t); o.stop(t + n[2] + 0.1); }); });
  [72, 76, 79].forEach(function (m) { var o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + 1.0; o.type = 'triangle'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); o.connect(g); g.connect(br); o.start(t); o.stop(t + 1.25); });
  /* 叮叮叮上行的亮點聲 */
  for (var q = 0; q < 8; q++) { var tq = t0 + 1.05 + q * 0.07, oq = ctx.createOscillator(), gq = ctx.createGain(); oq.type = 'sine'; oq.frequency.value = mtof(84 + [0, 4, 7, 12, 16, 19, 24, 28][q]); gq.gain.setValueAtTime(0.0001, tq); gq.gain.exponentialRampToValueAtTime(0.06, tq + 0.01); gq.gain.exponentialRampToValueAtTime(0.0001, tq + 0.35); oq.connect(gq); gq.connect(out); oq.start(tq); oq.stop(tq + 0.4); }
  t0 += 0.9;
  [0, 0.45, 0.85, 1.3].forEach(function (d, i) { var t = t0 + d, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, o2 = pan || out; if (pan) { pan.pan.value = [-0.5, 0.5, 0, -0.2][i]; pan.connect(out); }
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(2400 + i * 300, t + 0.45); /* 咻 */
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48); o.connect(g); g.connect(o2); o.start(t); o.stop(t + 0.5);
    var tb = t + 0.5; nz(tb, 0.9, 'lowpass', 900, 0.7, 0.9, 0.01, o2); /* 碰 */
    var k = ctx.createOscillator(), kg = ctx.createGain(); k.type = 'sine'; k.frequency.setValueAtTime(120, tb); k.frequency.exponentialRampToValueAtTime(40, tb + 0.4); kg.gain.setValueAtTime(0.6, tb); kg.gain.exponentialRampToValueAtTime(0.0001, tb + 0.5); k.connect(kg); kg.connect(o2); k.start(tb); k.stop(tb + 0.55);
    for (var c = 0; c < 26; c++) nz(tb + 0.25 + Math.random() * 1.3, 0.04, 'highpass', 3000 + Math.random() * 4000, 1, 0.12 + Math.random() * 0.15, 0.003, o2); /* 劈哩啪啦 */ });
  var tc = t0 + 0.3; [[500, 0.3], [900, 0.28], [1400, 0.22], [2300, 0.14], [3200, 0.08]].forEach(function (f) { /* 歡呼：幾層人聲頻帶的雜訊，起伏像一群人喊 */
    var b = nz(tc, 3.6, 'bandpass', f[0], 2.5, f[1], 0.3, out); var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 3 + Math.random() * 4; lg.gain.value = f[0] * 0.18; l.connect(lg); lg.connect(b.frequency); l.start(tc); l.stop(tc + 3.1); });
  for (var w = 0; w < 10; w++) { var tw = tc + 0.1 + Math.random() * 2.2, wo = ctx.createOscillator(), wg = ctx.createGain(), f0 = 600 + Math.random() * 500; /* 零星幾聲「喔～」 */
    wo.type = 'sawtooth'; wo.frequency.setValueAtTime(f0, tw); wo.frequency.linearRampToValueAtTime(f0 * 1.35, tw + 0.18); wo.frequency.linearRampToValueAtTime(f0 * 1.1, tw + 0.6);
    var wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1100; wf.Q.value = 1.5; wg.gain.setValueAtTime(0.0001, tw); wg.gain.exponentialRampToValueAtTime(0.035, tw + 0.08); wg.gain.exponentialRampToValueAtTime(0.0001, tw + 0.7);
    wo.connect(wf); wf.connect(wg); wg.connect(out); wo.start(tw); wo.stop(tw + 0.75); }
  return true; } catch (e) { return false; } }
function diag() { return { ctx: ctx ? ctx.state : 'none', mode: mode || (fileOk ? 'file-ready' : 'synth-ready'), file: fileEl ? (fileOk ? (fileEl.readyState >= 2 ? 'ok' : 'loading') : 'error') : 'none' }; }
root.KIDMUSIC = { unlock: function () { blocked = false; return unlock(); }, start: start, stop: stop, duck: duck, setFile: setFile, beep: beep, celebrate: celebrate, diag: diag, get playing() { return playing; }, get source() { return mode; }, get blocked() { return blocked || (mode === 'synth' && !!ctx && ctx.state === 'suspended'); } };
})(this);
