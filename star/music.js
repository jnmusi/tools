/* 星星駕駛艙 v12.4.1 等待畫面音樂（太空冒險版）：用 Web Audio 即時合成，不用音樂檔、沒有授權問題。
   原創小曲：老派線上冒險遊戲的部落味（木琴、太鼓、木鼓、木魚、沙鈴）加上科幻感（合成器琶音、長音墊底、回聲、星光叮聲、雷射掃音、合成主奏）；E 小調五聲為主，每分 118 拍，16 小節一輪（約 33 秒）。
   有上傳自己的音樂檔時（setFile，blob: 網址）改播那個檔、循環；檔播不了就退回合成版。
   只提供開始、停止、壓低（講話時）；什麼時候放由 tablet.js 決定。瀏覽器規定要先有使用者點擊，unlock() 在第一次點畫面時呼叫。
   v12.5.0：不再等點畫面才試著放；瀏覽器不准時 blocked＝true（tablet.js 顯示「點一下畫面」），點了再放。完成一步的歡呼與煙火聲（celebrate，程式合成）。
   v12.8.0：背景音樂音量降一半（語音不受影響）；第二首（泡泡版：G 大調、每分 100 拍、玩具鋼琴、烏克麗麗、泡泡聲），start(2) 放第二首，
   大人頁上傳的第二首檔（setFile(url, 2)）優先；完成音效換成上升琶音＋「噹噹！」和弦＋拉炮＋歡呼「耶」＋拍手。
   v12.12.0：setLevel(倍數)＝背景音樂（合成與自己的檔、兩首都算）整體大小聲，1＝原本、0.5＝一半；正在放就慢慢調過去。嗶聲與完成音效不受影響。
            歌單：setFile(url, n, {loop:false}) 放完不循環，放完時 playing 變 false、ended＝那一組（tablet.js 接著放下一首）；
            Playlist（純邏輯、可在 node 測）：每組洗牌後依序、整組放完重新洗牌，新一輪第一首不等於上一首（只有 1 首時例外），狀態存在給的 store（平板 localStorage）。
   v12.27.0：第三組＝步驟專用音樂（start(3)）：只有檔、循環、沒有合成版；放不出來就停，ok(3) 變 false，由 tablet.js 改放原本的。
   v12.28.0：第三組改成歌單，一首放完不循環（setFile 的 loop:false），由 tablet.js 接下一首；這支檔案的程式不變。 */
(function (root) {
'use strict';
var blocked = false, ctx = null, master = null, comp = null, echo = null, noiseBuf = null, timer = null, playing = false, step = 0, nextT = 0, ducked = false;
var BPM = 118, STEP = 60 / BPM / 2, LOOK = 0.15, VOL = 0.1, DUCK = 0.025; /* v12.8.0 音量減半（原 0.2／0.05） */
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
/* ---------- v12.8.0 第二首（泡泡版）：G 大調 I–vi–IV–V，每分 100 拍，16 小節一輪（約 38 秒）；玩具鋼琴主旋律、烏克麗麗刷弦、軟低音、彈指、泡泡聲 ---------- */
var STEP2 = 60 / 100 / 2;
var CH2 = { G: [43, [55, 59, 62, 67]], Em: [40, [52, 55, 59, 64]], C: [36, [48, 52, 55, 60]], D: [38, [50, 54, 57, 62]] };
var PROG2 = ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G'];
var MEL2 = [
  [67, null, 71, null, 74, 72, 71, null], [69, null, 67, null, 64, null, 67, null], [72, null, 76, null, 79, 76, 72, null], [74, null, null, 72, 71, null, 69, null],
  [67, 71, 74, 79, null, 78, 76, null], [74, null, 71, null, 67, null, 64, null], [64, 67, 72, null, 71, null, 69, null], [74, null, null, null, null, null, null, null],
  [79, null, 79, null, 76, null, 72, null], [78, null, 78, null, 74, null, 69, null], [79, 81, 83, null, 81, 79, 76, null], [76, null, 74, null, 71, null, 67, null],
  [72, 74, 76, null, 79, null, 76, null], [74, 76, 78, null, 81, null, 78, null], [79, null, 74, null, 71, null, 74, null], [79, null, null, null, null, null, null, null]];
/* 玩具鋼琴：正弦＋高泛音，短而亮 */
function toy(t, m, v) { var f = mtof(m), g = ctx.createGain(), g2 = ctx.createGain(); g.connect(master); g2.connect(master); env(g, t, 0.003, v, 0.42); env(g2, t, 0.002, v * 0.35, 0.12); osc('sine', f, t, 0.45, g); osc('sine', f * 4.01, t, 0.15, g2); }
/* 烏克麗麗刷弦：三角波撥弦，每根弦錯開幾毫秒 */
function uke(t, ms, v) { ms.forEach(function (m, i) { var g = ctx.createGain(), hp = ctx.createBiquadFilter(), tt = t + i * 0.012; hp.type = 'highpass'; hp.frequency.value = 220; hp.connect(g); g.connect(master); env(g, tt, 0.002, v, 0.22); osc('triangle', mtof(m), tt, 0.25, hp); }); }
function softBass(t, m) { var g = ctx.createGain(); g.connect(master); env(g, t, 0.02, 0.28, 0.5); osc('sine', mtof(m), t, 0.55, g); }
function snap(t, v) { var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 3; n.connect(bp); bp.connect(g); g.connect(master); env(g, t, 0.001, v, 0.04); n.start(t); n.stop(t + 0.06); }
/* 泡泡：正弦往上滑 */
function bubble(t, f0) { var g = ctx.createGain(), o = ctx.createOscillator(); g.connect(master); env(g, t, 0.004, 0.07, 0.08); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.6, t + 0.07); o.connect(g); o.start(t); o.stop(t + 0.12); }
function play2(i, t) {
  var bar = Math.floor(i / 8) % 16, s = i % 8, ch = CH2[PROG2[bar]], r = ch[1], secB = bar >= 8;
  if (s === 0 || s === 4) softBass(t, ch[0] + (s === 4 ? 7 : 0));
  if (s === 2 || s === 6) { uke(t, r, secB ? 0.07 : 0.055); snap(t, 0.12); }
  if (s === 3 || s === 7) uke(t, r.slice().reverse(), 0.035);
  var m = MEL2[bar][s]; if (m) toy(t, m, secB ? 0.2 : 0.17);
  if (s % 2 === 1 && ((i * 7 + bar * 3) % 5 === 0)) bubble(t + STEP2 * 0.3, 380 + ((i * 53) % 9) * 60);
  if (bar === 15 && s >= 4) bubble(t, 500 + s * 120);
}
var SONGS = { 1: { step: STEP, len: 128, play: function (i, t) { play(i, t); } }, 2: { step: STEP2, len: 128, play: function (i, t) { play2(i, t); } } };
var song = 1;
function sched() { var sg = SONGS[song]; while (nextT < ctx.currentTime + LOOK) { sg.play(step, nextT); step = (step + 1) % sg.len; nextT += sg.step; } }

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
var LEVEL = 1; /* v12.12.0 大小聲倍數 */
function target() { return (ducked ? DUCK : VOL) * LEVEL; }
function ftarget() { return (ducked ? FDUCK : FVOL) * LEVEL; }
/* 自己的音樂檔：HTML audio、循環；音量用淡入淡出（HTML audio 的音量是線性的，所以另一組大小）。v12.8.0 每一首各一個檔（1＝等待音樂、2＝第二首） */
var files = { 1: { el: null, ok: false }, 2: { el: null, ok: false }, 3: { el: null, ok: false } }, mode = '', FVOL = 0.2, FDUCK = 0.05; /* v12.8.0 音量減半（原 0.4／0.1） */
var endedN = 0; /* v12.12.0 剛放完的是哪一組（歌單用；start 時清掉） */
function setFile(url, n, opt) { var F = files[n === 2 || n === 3 ? n : 1]; try { var el = new Audio(); el.preload = 'auto'; el.loop = !(opt && opt.loop === false); el.volume = 0; el.src = url; F.el = el; F.ok = true; el.onerror = function () { if (F.el !== el) return; F.ok = false; if (mode === 'file' && files[song] === F) { playing = false; mode = ''; if (song !== 3) start(song); } };
  el.onended = function () { if (F.el !== el || mode !== 'file' || files[song] !== F || !playing) return; playing = false; mode = ''; endedN = song; }; } catch (e) { F.ok = false; } }
/* ---------- v12.12.0 歌單洗牌（純邏輯）：order＝這一輪的順序、pos＝已經拿到第幾首、last＝上一次拿的那一首；store＝{get(key), set(key, 字串)} ---------- */
function shuffle(ids, avoidFirst, rnd) { rnd = rnd || Math.random; var a = ids.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
  if (a.length > 1 && avoidFirst != null && a[0] === avoidFirst) { var k = 1 + Math.floor(rnd() * (a.length - 1)), u = a[0]; a[0] = a[k]; a[k] = u; } return a; }
function Playlist(key, store, rnd) { this.key = key; this.store = store; this.rnd = rnd; this.ids = []; this.order = []; this.pos = -1; this.last = null; this.played = null; }
Playlist.prototype.save = function () { try { if (this.store) this.store.set(this.key, JSON.stringify({ order: this.order, pos: this.pos, last: this.last, played: this.played })); } catch (e) {} };
/** 真的開始放這一首（平板先拿下一首預抓，拿了還沒放的不算放過） */
Playlist.prototype.markPlayed = function (id) { this.played = id; this.save(); };
/** 設定這一組有哪些歌（id）：記住的順序還是同一組歌就接著用，不然重新洗牌（第一首避開上一首） */
Playlist.prototype.setIds = function (ids) { var o = null; try { o = this.store ? JSON.parse(this.store.get(this.key) || 'null') : null; } catch (e) { o = null; }
  this.ids = ids.slice(); this.last = o && o.last != null ? o.last : null; this.played = o && o.played != null ? o.played : null;
  var same = !!o && Array.isArray(o.order) && o.order.length === ids.length && ids.every(function (x) { return o.order.indexOf(x) >= 0; });
  if (same) { this.order = o.order.slice(); var p = Math.floor(+o.pos); this.pos = isFinite(p) ? Math.min(Math.max(-1, p), this.order.length - 1) : -1;
    if (this.played != null && this.pos >= 0 && this.order[this.pos] !== this.played) { this.pos--; this.last = this.played; } } /* 上次拿了還沒放的那一首（預抓的）：這次先放它，「上一首」算真的放過的 */
  else { if (this.played != null) this.last = this.played; this.order = shuffle(ids, this.last, this.rnd); this.pos = -1; }
  this.save(); return this; };
/** 拿下一首（bad(id) 回 true 的跳過）；整輪拿完重新洗牌；全部都不行回 null */
Playlist.prototype.take = function (bad) { var n = this.order.length; if (!n) return null;
  for (var tries = 0; tries < n * 2 + 1; tries++) {
    if (this.pos + 1 >= this.order.length) { this.order = shuffle(this.ids, this.last, this.rnd); this.pos = -1;
      if (bad) { var ok = [], o = this.order; o.forEach(function (x, i) { if (!bad(x)) ok.push(i); }); /* 跳過失敗的以後，新一輪第一首也不等於上一首 */
        if (ok.length > 1 && o[ok[0]] === this.last) { var j = ok[1 + Math.floor((this.rnd || Math.random)() * (ok.length - 1))], t = o[ok[0]]; o[ok[0]] = o[j]; o[j] = t; } } }
    this.pos++; var id = this.order[this.pos];
    if (!bad || !bad(id)) { this.last = id; this.save(); return id; } }
  this.save(); return null; };
function fadeTo(el, v, sec, done) { clearInterval(el._fade); var from = el.volume, n = Math.max(1, Math.round(sec * 20)), i = 0;
  el._fade = setInterval(function () { i++; try { el.volume = Math.max(0, Math.min(1, from + (v - from) * i / n)); } catch (e) {} if (i >= n) { clearInterval(el._fade); if (done) done(); } }, 50); }
/* n：1＝等待音樂（預設）、2＝第二首；正在放另一首就先停掉再換 */
function start(n) {
  n = n === 2 || n === 3 ? n : 1; if (n === 3 && !files[3].ok) return; endedN = 0;
  if (playing && song === n) return;
  if (playing) stop(true);
  song = n; var F = files[n];
  if (F.ok && F.el) { var el = F.el; playing = true; mode = 'file'; blocked = false; var pr = el.play(); if (pr && pr.catch) pr.catch(function (e) { if (song !== n || mode !== 'file') return; playing = false; mode = ''; if (e && e.name === 'NotAllowedError') { blocked = true; return; } F.ok = false; if (n !== 3) start(n); }); fadeTo(el, ftarget(), 1.2); return; }
  if (!unlock()) return; if (ctx.state === 'suspended') blocked = true; playing = true; mode = 'synth'; step = 0; nextT = ctx.currentTime + 0.1;
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0.0001, ctx.currentTime); master.gain.exponentialRampToValueAtTime(target(), ctx.currentTime + 1.2);
  sched(); clearInterval(timer); timer = setInterval(sched, 25);
}
function stop(quick) {
  if (!playing) return; playing = false;
  if (mode === 'file') { mode = ''; var el = files[song].el; fadeTo(el, 0, quick ? 0.2 : 0.8, function () { try { el.pause(); } catch (e) {} }); return; }
  mode = ''; clearInterval(timer); timer = null;
  try { var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t); master.gain.exponentialRampToValueAtTime(0.0001, t + (quick ? 0.15 : 0.8)); } catch (e) {}
}
function duck(on) { ducked = !!on; retarget(0.25); }
function retarget(sec) { if (playing && mode === 'file') { fadeTo(files[song].el, ftarget(), sec); return; } if (!playing || !ctx) return; try { var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t); master.gain.exponentialRampToValueAtTime(target(), t + sec); } catch (e) {} }
function setLevel(v) { v = +v; if (!(v > 0)) v = 1; v = Math.min(1, v); if (v === LEVEL) return; LEVEL = v; retarget(0.6); }
/* v12.4.3 試播時先嗶一聲（直接接到喇叭，不經淡入），確認聲音通道是通的 */
function beep() { if (!unlock()) return false; try { var t = ctx.currentTime + 0.02, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.35); return true; } catch (e) { return false; } }
function nz(t, dur, type, f, q, peak, att, out) { var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
  b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05); return b; }
/* v12.8.0 完成一步（約 3 秒，直接接喇叭，不受背景音樂音量影響）：
   上升琶音（C 大調兩個八度往上衝）→「噹—噹！」大和弦＋鈸＋大鼓 → 三聲拉炮 → 一群小朋友喊「耶～」→ 一陣拍手 → 星光往下灑 */
function celebrate() { if (!unlock() || ctx.state !== 'running') return false; try {
  var t0 = ctx.currentTime + 0.05, out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.connect(out);
  /* 1. 上升琶音 */
  [72, 76, 79, 84, 88, 91, 96, 100].forEach(function (m, i) { var t = t0 + i * 0.06, g = ctx.createGain(); g.connect(lp); env(g, t, 0.004, 0.075, 0.28);
    osc('square', mtof(m), t, 0.3, g); var g2 = ctx.createGain(); g2.connect(out); env(g2, t, 0.002, 0.05, 0.35); osc('sine', mtof(m) * 2, t, 0.38, g2); });
  /* 2.「噹—噹！」：短的一下接長的大和弦（鋸齒波過會打開的低通，像銅管） */
  var tA = t0 + 0.5, tB = t0 + 0.68;
  [[tA, 0.12], [tB, 1.1]].forEach(function (h) { var t = h[0], dur = h[1], g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3800, t + 0.08); f.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.02); g.gain.setValueAtTime(0.1, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [60, 64, 67, 72, 76, 79].forEach(function (m) { osc('sawtooth', mtof(m), t, dur, f); osc('sawtooth', mtof(m) * 1.005, t, dur, f); }); });
  nz(tB, 1.3, 'highpass', 6500, 0.7, 0.22, 0.005, out); /* 鈸 */
  var k = ctx.createOscillator(), kg = ctx.createGain(); k.type = 'sine'; k.frequency.setValueAtTime(140, tB); k.frequency.exponentialRampToValueAtTime(45, tB + 0.3); kg.gain.setValueAtTime(0.7, tB); kg.gain.exponentialRampToValueAtTime(0.0001, tB + 0.4); k.connect(kg); kg.connect(out); k.start(tB); k.stop(tB + 0.45);
  /* 3. 拉炮：碰一聲＋一把紙花沙沙 */
  [0.62, 0.84, 1.05].forEach(function (d, i) { var t = t0 + d, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null, o2 = pan || out; if (pan) { pan.pan.value = [-0.6, 0.6, 0][i]; pan.connect(out); }
    nz(t, 0.12, 'bandpass', 1800, 0.8, 0.5, 0.002, o2); nz(t + 0.05, 0.5, 'highpass', 5000, 0.7, 0.06, 0.02, o2); });
  /* 4. 小朋友喊「耶～」：幾個人聲（鋸齒波過兩個共振峰），音高往上揚 */
  var tc = t0 + 0.75;
  [300, 340, 380, 420, 460, 520].forEach(function (p0, i) { var t = tc + i * 0.035 + Math.random() * 0.05, dur = 0.75 + Math.random() * 0.2, o = ctx.createOscillator(), vib = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(p0, t); o.frequency.linearRampToValueAtTime(p0 * 1.3, t + 0.22); o.frequency.linearRampToValueAtTime(p0 * 1.18, t + dur);
    vib.frequency.value = 6 + Math.random() * 2; vg.gain.value = p0 * 0.02; vib.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + 0.06); g.gain.setValueAtTime(0.045, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out);
    [[750, 480, 6], [1600, 2300, 8]].forEach(function (fm) { var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = fm[2]; bp.frequency.setValueAtTime(fm[0], t); bp.frequency.linearRampToValueAtTime(fm[1], t + dur * 0.8); o.connect(bp); bp.connect(g); });
    o.start(t); o.stop(t + dur + 0.05); vib.start(t); vib.stop(t + dur + 0.05); });
  nz(tc, 1.6, 'bandpass', 1200, 1.2, 0.09, 0.15, out); /* 後面一群人的歡呼底 */
  /* 5. 拍手：一群人亂拍，每下是兩個很短的雜訊 */
  for (var c = 0; c < 28; c++) { var tq = tc + 0.1 + Math.random() * 1.8, fq = 1100 + Math.random() * 900, v = 0.12 + Math.random() * 0.14;
    nz(tq, 0.035, 'bandpass', fq, 1.4, v, 0.001, out); nz(tq + 0.009, 0.05, 'bandpass', fq * 1.2, 1.4, v * 0.7, 0.001, out); }
  /* 6. 星光往下灑 */
  for (var q = 0; q < 10; q++) { var ts = t0 + 1.5 + q * 0.09, gs = ctx.createGain(); gs.connect(out); env(gs, ts, 0.002, 0.045, 0.5); osc('sine', mtof(103 - [0, 2, 4, 7, 9, 12, 14, 16, 19, 24][q]), ts, 0.55, gs); }
  return true; } catch (e) { return false; } }
function diag() { var F = files[1], el = files[song].el; return { ctx: ctx ? ctx.state : 'none', mode: mode || (F.ok ? 'file-ready' : 'synth-ready'), file: F.el ? (F.ok ? (F.el.readyState >= 2 ? 'ok' : 'loading') : 'error') : 'none',
  song: song, file2: files[2].el ? (files[2].ok ? 'ok' : 'error') : 'none', gain: mode === 'file' && el ? el.volume : master ? master.gain.value : 0, target: mode === 'file' ? ftarget() : target(), level: LEVEL }; }
root.KIDMUSIC = { unlock: function () { blocked = false; return unlock(); }, start: start, stop: stop, duck: duck, setLevel: setLevel, get level() { return LEVEL; }, setFile: setFile, beep: beep, celebrate: celebrate, diag: diag, ok: function (n) { return !!(files[n] && files[n].ok); }, get playing() { return playing; }, get ended() { return endedN; }, Playlist: Playlist, shuffle: shuffle, get source() { return mode; }, get song() { return song; }, get blocked() { return blocked || (mode === 'synth' && !!ctx && ctx.state === 'suspended'); } };
})(this);
