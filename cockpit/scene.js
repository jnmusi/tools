/* 星星駕駛艙：三個地方的場景（走上山、山上的天文台、平穩航行），每週換一個，早上、晚上各有自己的收尾。在 ../star/tablet.js 之前載入（../cockpit/boot.js）。
   一張畫布墊在所有畫面後面，照 tablet.js 每 0.25 秒報來的狀態（sync）畫：
     等待（人站在起點）→ 當天進度（每做好一步往前一段；「沒做」照樣往前，那一段先不亮）→ 整格做完的收尾（finale，早晚各三支）。
   只管畫面與短音，不改計時、星數、同步。圖在 a/；故事的字在 stories.js；樣式在 kid.css（介面不用藍色，夜空可以）。
   進度：每一步記 {id, to, ok}，to＝上一步的位置＋剩下的路 ÷（還沒做的步數＋1），所以總步數變了也不倒退，全部做完一定走到底。記在這台的 localStorage，只留今天的。
   減少動態（系統設定）：不播動畫，直接停在結果。 */
(function (root) {
'use strict';
const W = 1920, H = 1080, A = document.currentScript.src.replace(/[^/]*$/, '') + 'a/', DAY = 864e5;
const BASE = '2026-12-28', ORDER = ['c', 'a', 'b']; /* 上線第一週的星期一，從走上山開始 */
const C = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), S = x => { x = C(x); return x * x * (3 - 2 * x); }, O = x => 1 - Math.pow(1 - C(x), 3), L = (a, b, t) => a + (b - a) * t, P = (t, a, b) => C((t - a) / (b - a)), TAU = Math.PI * 2;
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
let sd = 5; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, RR = (a, b) => a + R() * (b - a);

/* ---------- 畫布、圖層、光點 ---------- */
const cv = document.createElement('canvas'), g = cv.getContext('2d', { alpha: false }); cv.className = 'k-scene'; cv.setAttribute('aria-hidden', 'true');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let LK = 1; const LAY = []; /* LK＝中間圖層的解析度倍數；跟不上就降 */
const layer = () => { const o = {}; const set = () => { [o.c, o.x] = mk(Math.round(W * LK), Math.round(H * LK)); o.x.scale(LK, LK); }; set(); o.reset = set; LAY.push(o); return o; };
const wipe = o => { o.x.globalAlpha = 1; o.x.globalCompositeOperation = 'source-over'; o.x.clearRect(0, 0, W, H); return o.x; };
const put = (im, a = 1, c = g) => { if (a <= .003) return; c.globalAlpha = C(a); c.drawImage(im, 0, 0, W, H); c.globalAlpha = 1; };
const glow = (r, col, st) => { const [c, x] = mk(r * 2, r * 2), q = x.createRadialGradient(r, r, 0, r, r, r); st.forEach(([p, a]) => q.addColorStop(p, `rgba(${col},${a})`)); x.fillStyle = q; x.fillRect(0, 0, r * 2, r * 2); return c; };
const G = glow(128, '255,196,110', [[0, .9], [.08, .5], [.25, .16], [.55, .04], [1, 0]]), K = glow(32, '255,244,214', [[0, 1], [.28, .95], [.45, .35], [1, 0]]), KG = glow(48, '255,206,120', [[0, 1], [.2, 1], [.34, .5], [.6, .12], [1, 0]]), Sft = glow(256, '255,200,120', [[0, .5], [.3, .24], [.65, .06], [1, 0]]);
const sp = (im, x, y, r, a, c = g) => { if (a <= .004 || r <= 0) return; c.globalAlpha = C(a); c.drawImage(im, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
const star = (x, y, k, a, cr = 1) => { if (a <= .01) return; sp(G, x, y, 62 * k, .75 * a); sp(K, x, y, 8.5 * k, a); g.globalAlpha = .5 * a * cr;
  for (const [v, l] of [[0, 34], [1, 26]]) { const q = v ? g.createLinearGradient(0, y - l * k, 0, y + l * k) : g.createLinearGradient(x - l * k, 0, x + l * k, 0); q.addColorStop(0, 'rgba(255,226,170,0)'); q.addColorStop(.5, 'rgba(255,240,205,.9)'); q.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = q; v ? g.fillRect(x - .7, y - l * k, 1.4, 2 * l * k) : g.fillRect(x - l * k, y - .7, 2 * l * k, 1.4); } g.globalAlpha = 1; };
/* 收尾用的金色光點：今天幾顆星就幾個 */
const gold = (x, y, u, tw, k = 1) => { if (u <= 0) return; const p = Math.sin(C(u) * Math.PI); g.globalCompositeOperation = 'lighter'; sp(G, x, y, (26 + 30 * p) * k, (.32 + .4 * p) * O(u) * (.92 + .08 * Math.sin(tw))); g.globalCompositeOperation = 'source-over'; sp(KG, x, y, (24 + 7 * p) * k, O(u)); };
const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('圖載不到：' + n)); i.src = A + n + '.webp'; });

/* ---------- 進度小工具 ---------- */
const segOk = (sg, u) => { for (const q of sg) if (u <= q.to + 1e-6) return q.ok; return true; };
const okShare = (sg, u) => { let a = 0, n = 0; for (const q of sg) { const w = Math.max(0, Math.min(u, q.to) - a); if (q.ok) n += w; a = q.to; if (a >= u) break; } return u > 0 ? n / u : 1; };

/* ======================================================= 走上山 */
const PATH = [[280,898],[330,908],[358,909],[396,911],[452,914],[512,914],[584,904],[658,892],[728,880],[806,862],[874,850],[936,836],[994,820],[1050,804],[1088,790],[1132,770],[1097,756],[1090,734],[1058,720],[1078,702],[1108,697],[1158,684],[1212,672],[1256,662],[1296,652],[1332,635],[1290,611],[1234,592],[1193,563],[1190,542],[1218,527],[1264,509],[1313,500],[1368,493],[1414,482],[1443,467],[1487,457],[1516,442],[1582,443],[1619,436],[1653,426],[1695,408],[1732,390],[1756,372],[1748,348],[1721,331],[1731,306]];
const HOLES = [[782,267],[973,50],[1201,51],[854,375],[1177,231],[974,240],[1454,219],[1105,74],[1540,177],[829,130],[1578,85],[1342,142],[1712,89],[1855,172],[1352,66],[1007,304],[1815,16],[1451,71],[1273,45],[811,178],[1642,211],[1832,98],[1507,37],[1083,215],[1086,138],[1697,146],[1663,39]];
const near = (a, x, y) => a.slice().sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
const MOON = { x: 1192, y: 222, r: 150 }, MG = glow(256, '255,216,164', [[0, .55], [.25, .3], [.55, .09], [1, 0]]);
const hill = {
  files: ['c1', 'c2', 'cn', 'cm', 'kbody', 'kleg', 'klegb', 'moon', 'csky'], base: { M: '#341f33', N: '#1e1220' }, words: { M: 9.0, N: 8.6 }, end: { M: 11, N: 10.6 },
  init(I) {
    this.I = I; this.m = layer(); this.k = layer();
    const f = this.full = [...PATH.slice(0, -4).map(([x, y]) => [x, y + 5]), [1752, 376], [1757, 352], [1747, 327], [1734, 304]], fs = this.fs = [0];
    for (let i = 1; i < f.length; i++) fs.push(fs[i - 1] + Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]));
    this.tot = fs[fs.length - 1]; this.s0 = fs[31]; this.s1 = fs[4];
    /* 早上收尾：從第 31 盞燈走到山頂；腳步跟距離綁在一起，腳不會在地上滑 */
    const t0 = .35, t1 = 7.55, len = this.tot - this.s0, a = .07;
    this.dist = t => { const u = P(t, t0, t1); return this.s0 + len * (u < a ? u * u / (2 * a) : u > 1 - a ? 1 - a - (1 - u) ** 2 / (2 * a) : u - a / 2) / (1 - a); };
    const when = s => { let a = t0, b = t1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; this.dist(m) < s ? a = m : b = m; } return a; };
    this.lt = PATH.map((_, i) => i <= 31 ? -9 : when(fs[i] - 14)); this.t0 = t0; this.t1 = t1;
    this.door = [[452, 919], [396, 916], [330, 912], [262, 906], [205, 902], [124, 899]]; const ds = this.ds = [0]; for (let i = 1; i < this.door.length; i++) ds.push(ds[i - 1] + Math.hypot(this.door[i][0] - this.door[i - 1][0], this.door[i][1] - this.door[i - 1][1]));
    this.dim = ['kbody', 'kleg', 'klegb'].map(n => { const [c, x] = mk(175, 325); x.filter = 'brightness(.66) saturate(.85)'; x.drawImage(I[n], 0, 0); return c; });
  },
  on(p, d, s) { let i = 1; while (i < p.length - 1 && d[i] < s) i++; const f = C((s - d[i - 1]) / (d[i] - d[i - 1])); return [L(p[i - 1][0], p[i][0], f), L(p[i - 1][1], p[i][1], f)]; },
  pos(s) { let x = 0, y = 0; for (let k = -3; k <= 3; k++) { const [a, b] = this.on(this.full, this.fs, C(s + k * 7, 0, this.tot)); x += a; y += b; } return [x / 7, y / 7]; },
  dir(s) { let v = 0; for (let k = -4; k <= 4; k++) { const q = C(s + k * 6, 0, this.tot); v += this.pos(Math.min(this.tot, q + 5))[0] - this.pos(Math.max(0, q - 5))[0] >= -.6 ? 1 : -1; } return v / 9; },
  doll(x, y, h, face, ph, sw, night, al = 1) {
    if (al <= .01) return; const I = this.I, [bd, fr, bk] = night ? this.dim : [I.kbody, I.kleg, I.klegb], z = h / 560; face = Math.abs(face) < .16 ? .16 * (face < 0 ? -1 : 1) : face;
    g.save(); g.globalAlpha = al; g.translate(x, y); g.scale(z * face, z); g.translate(-196, -640 - Math.abs(Math.cos(ph)) * 9 * sw + (1 - Math.abs(Math.cos(ph))) * 0);
    const an = Math.sin(ph) * .5 * sw, lg = (im, px, a) => { g.save(); g.translate(px, 500); g.rotate(a); g.translate(-196, -500); g.drawImage(im, 0, 0, 350, 650); g.restore(); };
    lg(bk, 188, -an); lg(fr, 196, an); g.translate(190, 520); g.rotate(Math.sin(ph * 2) * .012 * sw + .03 * sw); g.translate(-190, -520); g.drawImage(bd, 0, 0, 350, 650); g.restore();
  },
  at(st) { return st.slot === 'M' ? st.u * this.s0 : this.tot - st.u * (this.tot - this.s1); },
  focus(st) { return st.t != null ? (st.slot === 'M' ? [1500, 420] : [L(330, 1080, S(P(st.t, 4.6, 8))), 620]) : [...this.pos(this.at(st)), .92]; },
  hot(st) { const [x, y] = this.pos(this.at(st)); return [x, y - (st.slot === 'M' ? 120 : 96)]; },
  lampU(i, slot) { return slot === 'M' ? this.fs[i] / this.s0 : (this.tot - this.fs[i]) / (this.tot - this.s1); },
  draw(st) {
    const { slot, u, t, tw, segs, n } = st, I = this.I, M = slot === 'M', fin = t != null, x = wipe(this.m), all = fin ? S(P(t, .3, 1.7)) : 0; let kx, ky, h, face, ph, sw, al = 1, lit, s;
    /* 每盞燈亮多少（0–1）：走到才亮；「沒做」那一段到收尾才一起亮 */
    s = this.at(st);
    const seg = i => { const q = this.lampU(i, slot); return q <= 0 || segOk(segs, q) ? 1 : all; };
    if (M) {
      if (fin) s = this.dist(t);
      lit = PATH.map((_, i) => i === 0 ? 1 : i <= 31 ? seg(i) * S((s - this.fs[i] + 26) / 44) : fin ? S(P(t, this.lt[i], this.lt[i] + 1.1)) : 0);
      [kx, ky] = this.pos(s); h = L(150, 106, C(s / this.s0)); if (fin) h = L(106, 88, C((s - this.s0) / (this.tot - this.s0)));
      face = this.dir(fin ? this.dist(Math.min(t, this.t1 - .12)) : s); sw = fin ? S(P(t, this.t0, this.t0 + .4)) * (1 - S(P(t, this.t1 - .25, this.t1 + .1))) : st.mv;
    } else {
      /* 晚上：由山頂走回家；最後走進門，窗戶亮了，燈由遠到近一盞盞去睡 */
      const out = i => fin ? 1 - S(P(t, 4.9 + (PATH.length - 1 - i) * .05, 5.7 + (PATH.length - 1 - i) * .05)) : 1;
      lit = PATH.map((_, i) => (i === 0 ? 0 : i === PATH.length - 1 ? 1 : i >= 4 ? seg(i) * S((this.fs[i] - s + 26) / 44) : fin ? S(P(t, .5 + (4 - i) * .5, 1.3 + (4 - i) * .5)) : 0) * out(i));
      if (fin) { const d = this.ds[this.ds.length - 1] * S(P(t, .25, 3.3)); [kx, ky] = this.on(this.door, this.ds, d); h = 94; face = -1; s = -d; sw = S(P(t, .25, .6)) * (1 - S(P(t, 3.0, 3.35))); al = 1 - S(P(t, 3.3, 3.8)); }
      else { [kx, ky] = this.pos(s); h = L(88, 94, u); face = -this.dir(s); sw = st.mv; }
    }
    if (sw <= 0) face = face < 0 ? -1 : 1; ph = s / (h * .25);
    put(M ? I.c1 : I.cn);
    const up = !M && fin ? S(P(t, 4.1, 10.6)) : 0; if (up > 0) this.moon(up, tw);
    /* 走過的地方亮起來：早上左邊整片跟著亮，晚上只有每盞燈四周 */
    x.fillStyle = '#000'; let e = -1;
    const end = fin ? S(P(t, 7.3, 9.3)) : 0;
    if (M && (u > 0 || fin)) { e = L(kx + (fin ? 130 : 170), 2380, end) - (fin ? 0 : 260 * (1 - S(u * 6))); const q = x.createLinearGradient(e - 540, 180, e, 0); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
    PATH.forEach(([a, b], i) => { const v = lit[i]; if (v > .01) { const q = x.createRadialGradient(a, b, 0, a, b, 74); q.addColorStop(0, `rgba(0,0,0,${v})`); q.addColorStop(.25, `rgba(0,0,0,${.85 * v})`); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(a - 74, b - 74, 148, 148); } });
    if (M) { x.globalCompositeOperation = 'destination-out'; PATH.forEach(([a, b], i) => { const v = 1 - lit[i]; if (v > .01 && a < e) { const q = x.createRadialGradient(a, b, 8, a, b, 24); q.addColorStop(0, `rgba(0,0,0,${v})`); q.addColorStop(.3, `rgba(0,0,0,${v * .9})`); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(a - 24, b - 24, 48, 48); } }); }
    x.globalCompositeOperation = 'source-in'; x.drawImage(M ? I.c2 : I.cm, 0, 0, W, H); g.drawImage(this.m.c, 0, 0, W, H);
    if (fin) {
      if (M) { g.globalCompositeOperation = 'lighter'; sp(Sft, 1735, 290, 430, .42 * end); g.globalCompositeOperation = 'source-over'; }
      else this.house(t, tw);
      const list = M ? near(HOLES, 1734, 230) : near(HOLES.filter(q => Math.hypot(q[0] - MOON.x, q[1] - MOON.y) > 190), 1300, 190).sort((p, q) => (p[0] < 930) - (q[0] < 930)) /* 避開月亮；左邊寫字的地方最後才放 */, gap = Math.min(.11, 2.2 / Math.max(1, n)), t0 = M ? 7.9 : 7.2; for (let i = 0; i < n; i++) { const [a, b] = list[i] || [700 + (i * 137) % 1150, 30 + (i * 53) % 240]; gold(a, b, P(t, t0 + i * gap, t0 + .8 + i * gap), tw * 1.5 + i, M ? 1 : .86); }
    }
    this.doll(kx, ky, h, face, sw > 0 ? ph : .55, Math.max(sw, 0), !M, al);
    g.globalCompositeOperation = 'lighter'; PATH.forEach(([a, b], i) => { const v = lit[i]; if (v <= .01) return; const p = v < 1 ? Math.sin(v * Math.PI) : 0, f = 1 + .05 * Math.sin(tw * 1.9 + i * 2.1); sp(G, a, b, (30 + 30 * p) * f, (.3 + .42 * p) * v * (M ? 1 : .9)); sp(K, a, b, 7.5, .42 * v); });
    sp(Sft, kx, ky - 10, 125, (M ? .21 : .16) * (1 - end) * al); g.globalCompositeOperation = 'source-over';
  },
  /* 晚上收尾的月亮：真的月球正面（NASA CGI Moon Kit 的色彩圖與高低圖算出來的），從山後面慢慢升起來（csky＝天空的範圍，山和小屋擋在前面），升上來時山坡跟著亮一點 */
  moon(q, tw) {
    const I = this.I, r = MOON.r * 1.1, y = L(724, MOON.y, q), k = wipe(this.k), br = .97 + .03 * Math.sin(tw * .9);
    k.globalCompositeOperation = 'lighter'; sp(MG, MOON.x, y, MOON.r * 4, .46 * q * br, k); sp(MG, MOON.x, y, MOON.r * 1.9, .5 * br * S(q * 6), k); k.globalCompositeOperation = 'source-over'; k.drawImage(I.moon, MOON.x - r, y - r, r * 2, r * 2);
    k.globalCompositeOperation = 'destination-in'; k.drawImage(I.csky, 0, 0, W, H); g.drawImage(this.k.c, 0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; sp(MG, MOON.x, 640, 1050, .17 * S(q)); g.globalCompositeOperation = 'source-over';
  },
  /* 小屋：門開一下讓他進去，再亮窗燈（圖裡的小屋沒有亮燈） */
  house(t, tw) {
    const k = 1.28, X = v => 22 + v * k, Y = v => 628 + v * k, d = S(P(t, 2.5, 3.1)) * (1 - S(P(t, 3.8, 4.3))), w = S(P(t, 4.1, 5.0)), f = .97 + .03 * Math.sin(tw * 1.3);
    if (d > 0) { const x0 = X(62), x1 = X(98), y0 = Y(140), y1 = 897, q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#ffd890'); q.addColorStop(1, '#e79a4a'); g.globalAlpha = d; g.fillStyle = q; g.fillRect(x0 + 2, y0 + 2, (x1 - x0 - 4) * d, y1 - y0 - 2); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; sp(Sft, (x0 + x1) / 2, y1 - 30, 170, .55 * d); g.globalCompositeOperation = 'source-over'; }
    if (w > 0) { g.globalAlpha = w * f; [[125, 131, 142.6, 147.4], [145.4, 131, 163, 147.4], [125, 150.6, 142.6, 167], [145.4, 150.6, 163, 167]].forEach(([a, b, c, e]) => { const q = g.createRadialGradient(X(144), Y(152), 2, X(144), Y(150), 42); q.addColorStop(0, '#fff0b8'); q.addColorStop(1, '#f2ad55'); g.fillStyle = q; g.fillRect(X(a) + .8, Y(b) + .8, (c - a) * k - 1.6, (e - b) * k - 1.6); }); g.globalAlpha = 1;
      g.globalCompositeOperation = 'lighter'; sp(G, X(144), Y(149), 120, .55 * w * f); sp(Sft, X(144), Y(149), 260, .5 * w * f); g.globalCompositeOperation = 'source-over'; }
  }
};

/* ======================================================= 山上的天文台 */
const BGS = [[249,63,1],[645,63,1],[1475,63,1],[974,96,1],[80,139,1],[1285,138,1],[1740,139,1],[793,199,1],[1561,231,1],[1850,290,1],[204,299,1],[619,298,1],[1343,350,1],[903,379,1],[413,408,1],[1680,410,1],[76,434,1],[1156,454,1],[703,480,1],[1888,488,0],[1461,506,1],[454,528,0],[992,548,0],[220,556,0]];
const SLIT = [[1234,802],[1235,772],[1243,738],[1256,714],[1275,695],[1307,687],[1306,701],[1288,726],[1277,762],[1273,800]]; /* 圓頂的開口 */
const DG = Math.PI / 180, PX = 980, PY = 352, TH = 24 * DG;
const dome = {
  files: ['a1', 'a2', 'an', 'ac', 'sky', 'pair'], base: { M: '#10283c', N: '#0b1029' }, words: { M: 7.4, N: 6.8 }, end: { M: 9.6, N: 8.8 },
  init(I) {
    this.I = I; this.m = layer(); this.s = layer();
    /* 真實的星圖：赤經赤緯換算；勺口兩顆往外延長約五倍就是北極星。仙后座（九月到二月的晚上）同一套換算 */
    const pl = (k, ra0, a0) => ([ra, de]) => ({ r: 2 * Math.tan((90 - de) / 2 * DG) / DG * k, a: (a0 + (ra - ra0) * 15) * DG });
    this.dip = { D: [[13.792,49.31],[13.399,54.93],[12.900,55.96],[12.257,57.03],[11.897,53.69],[11.031,56.38],[11.062,61.75]].map(pl(14.2, 11.062, 146)), Ln: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]], T: [.5,.86,1.22,1.58,1.94,2.3,2.66], tip: 6 };
    this.cas = { D: [[1.907,63.67],[1.430,60.235],[.945,60.717],[.675,56.537],[.153,59.15]].map(pl(18, .945, 163)), Ln: [[0,1],[1,2],[2,3],[3,4]], T: [.5,.9,1.3,1.7,2.1], tip: 2 };
    this.bg = BGS.map(([x, y, b]) => ({ r: Math.hypot(x - PX, y - PY), a: Math.atan2(PY - y, x - PX), k: b ? .55 : .34, f: RR(0, 6) })).filter(o => o.r > 70);
    this.faint = []; for (let i = 0; i < 120; i++) this.faint.push({ r: 60 + Math.sqrt(R()) * 960, a: RR(-.5, Math.PI + .5), w: RR(.6, 1.15), al: RR(.12, .34), c: R() < .3 });
  },
  xy: (o, w) => [PX + o.r * Math.cos(o.a + w), PY - o.r * Math.sin(o.a + w)],
  cons(st) { const m = +st.date.slice(5, 7); return st.slot === 'N' && (m < 3 || m > 8) ? this.cas : this.dip; },
  focus() { return [760, 330, .62]; },
  /* 今天連到哪裡：線畫到的那一點 */
  hot(st) { const D = this.cons(st).D, f1 = st.segs.length ? st.segs[0].to : 1, u = st.u, p = u <= f1 ? 1 : 1 + (u - f1) / Math.max(1e-6, 1 - f1) * (D.length - 1), k = Math.min(D.length - 1, Math.ceil(p - 1e-6) - 1), a = this.xy(D[Math.max(0, k - 1)], 0), b = this.xy(D[k], 0), e = k ? C(p - k) : 1; return [L(a[0], b[0], e), L(a[1], b[1], e)]; },
  /* 第一步一定找到第一顆，最後一步找到最後一顆；中間照比例 */
  starU(i, n, sg) { const f1 = sg.length ? sg[0].to : 1; return i === 0 ? f1 : f1 + (1 - f1) * i / (n - 1); },
  draw(st) {
    const { slot, u, t, tw, segs, n } = st, I = this.I, M = slot === 'M', fin = t != null, cs = this.cons(st), { D, Ln, T } = cs, N = D.length, xy = this.xy, free = this.bg.filter(o => !D.some(q => { const [x, y] = xy(q, 0), [X, Y] = xy(o, 0); return Math.hypot(x - X, y - Y) < 46; }));
    const f1 = segs.length ? segs[0].to : 1, p = u <= 0 ? 0 : u <= f1 ? u / f1 : 1 + (u - f1) / Math.max(1e-6, 1 - f1) * (N - 1), all = fin ? S(P(t, .2, 1.4)) : 0, okA = D.map((_, i) => segOk(segs, this.starU(i, N, segs) - 1e-4) ? 1 : L(.3, 1, all));
    /* 今天的金色光點：先算星座裡的，再從分散的星補滿；避開右上角寫字的地方 */
    const gl = D.slice(0, n), rest = Math.max(0, n - N);
    if (rest) { const c = free.filter(o => { const [x, y] = xy(o, M ? TH : 0); return x > 40 && x < 1880 && y > 24 && y < 620 && !(x > 1130 && y < 440); }).sort((a, b) => a.r - b.r); for (let i = c.length; i < rest; i++) c.push(this.ex ? this.ex[i] || (this.ex[i] = this.mkEx(i)) : (this.ex = {})[i] = this.mkEx(i)); for (let i = 0; i < rest; i++) gl.push(c[Math.round(i * (c.length - 1) / Math.max(1, rest - 1))]); }
    const gs = fin ? new Set(gl) : new Set();
    /* 底圖：早上天越來越亮；晚上圓頂慢慢關上 */
    let pr = 0;
    if (M) { put(I.a1); if (fin) { const q = S(P(t, 4.3, 8.2)); if (q > 0) { const x = wipe(this.m); x.drawImage(I.a2, 0, 0, W, H); x.globalCompositeOperation = 'destination-in'; const y = L(1500, -260, q), z = x.createLinearGradient(0, y - 420, 0, y + 120); z.addColorStop(0, 'rgba(0,0,0,0)'); z.addColorStop(1, '#000'); x.fillStyle = z; x.fillRect(0, 0, W, H); g.drawImage(this.m.c, 0, 0, W, H); }
        const tr = P(t, 4.15, 8.0); pr = tr * tr * tr * (tr * (tr * 6 - 15) + 10) + Math.max(0, Math.min(t, 40) - 7.6) * .012 * S((t - 7.6) / 1.2); } }
    else { put(I.an); if (fin) { const q = S(P(t, 4.1, 6.3)); if (q > 0) { const ed = L(676, 812, q); g.save(); g.beginPath(); g.rect(1222, 676, 96, ed - 676); g.clip(); g.beginPath(); SLIT.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.clip(); put(I.ac); g.restore(); put(I.ac, S(P(t, 4.6, 6.6))); } } }
    const x = wipe(this.s); x.globalCompositeOperation = 'lighter'; const w0 = TH * pr;
    if (pr > 0) { const op = S(P(t, 4.15, 5.4)), tl = (o, len, col, al, w) => { const h = -(o.a + w0), q = len * pr * DG; if (q < .004 || al * op <= .004) return; const z = x.createConicGradient(h, PX, PY), f = q / TAU; z.addColorStop(0, `rgba(${col},${al * op})`); z.addColorStop(f * .35, `rgba(${col},${al * op * .62})`); z.addColorStop(f, `rgba(${col},0)`); z.addColorStop(Math.min(1, f + .001), `rgba(${col},0)`); z.addColorStop(1, `rgba(${col},0)`); x.strokeStyle = z; x.lineWidth = w; x.beginPath(); x.arc(PX, PY, o.r, h, h + q); x.stroke(); };
      if (LK > .6) this.faint.forEach(o => tl(o, 46, o.c ? '188,208,255' : '255,236,208', o.al, o.w));
      free.forEach(o => { if (!gs.has(o)) tl(o, 44, '240,236,232', .5, 1.5); }); D.forEach(o => { if (!gs.has(o)) tl(o, 40, '240,236,232', .5, 2); }); gl.forEach(o => { tl(o, 40, '255,176,84', .22, 10); tl(o, 40, '255,204,122', 1, 3); }); }
    /* 星：先畫在天空層，讓山和天文台擋住 */
    const gu = i => M ? S(P(t, 4.3, 5.6)) : P(t, 5.0 + i * Math.min(.1, 1.6 / Math.max(1, n)), 5.8 + i * Math.min(.1, 1.6 / Math.max(1, n)));
    free.forEach(o => { const [X, Y] = xy(o, w0), b = .8 + .2 * Math.sin(tw * 1.6 + o.f), v = gs.has(o) ? S(gu(gl.indexOf(o))) : 0; sp(G, X, Y, L(16, M ? 34 : 40, v) * (o.k / .55), L(M ? .35 : .28, .66, v) * b, x); sp(K, X, Y, L(5.2, M ? 7 : 8.5, v) * (o.k / .55), b * (M ? 1 : L(.8, 1, v)), x); });
    if (gs.size) gl.forEach((o, i) => { if (o.x) { const [X, Y] = xy(o, w0), v = S(gu(i)); sp(G, X, Y, 38, .62 * v, x); sp(K, X, Y, 7, v, x); } });
    /* 連線 */
    x.lineCap = 'round'; const lf = fin ? 1 - .62 * S(P(t, 4.3, 6.4)) : 1;
    Ln.forEach(([i, j], q) => { const v = fin ? 1 : C(p - 1 - q); if (q === N - 1 ? !(fin || p >= N - .001) : v <= 0) return; const e = q === N - 1 ? 1 : v, a = okA[Math.max(i, j)] * lf, [x0, y0] = xy(D[i], w0), [x1, y1] = xy(D[j], w0); for (const [w, al] of [[7, .10], [1.8, .72]]) { x.strokeStyle = `rgba(255,226,168,${al * a})`; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(L(x0, x1, e), L(y0, y1, e)); x.stroke(); } });
    /* 做完一步：光點沿著線往前畫，到了那顆星亮一大下 */
    if (!fin && (st.mv > 0 || st.c != null)) { const [X, Y] = this.hot(st), v = st.c != null ? Math.pow(1 - C(st.c / 2.4), 2) : 0, m = st.mv > 0 ? Math.min(1, st.mv * 1.6) : 0; sp(G, X, Y, 46 * m + 190 * v, .95 * Math.max(m, v), x); sp(K, X, Y, 10 * m + 24 * v, Math.max(m, v), x); if (v > 0) star(X, Y, 1 + 2.6 * v, v, 1); }
    /* 指到北極星 */
    const f = fin ? S(P(t, 3.15, 3.95)) : 0, ff = fin ? 1 - S(P(t, 4.5, 5.6)) : 0;
    if (f > 0 && ff > 0) { const [x0, y0] = xy(D[cs.tip], w0), X = L(x0, PX, f), Y = L(y0, PY, f), z = x.createLinearGradient(x0, y0, X, Y); z.addColorStop(0, `rgba(255,226,168,${.14 * ff})`); z.addColorStop(1, `rgba(255,240,206,${.95 * ff})`); x.strokeStyle = z; x.lineWidth = 1.8; x.setLineDash([2, 9]); x.beginPath(); x.moveTo(x0, y0); x.lineTo(X, Y); x.stroke(); x.setLineDash([]); if (f < 1) sp(G, X, Y, 40, .9, x); }
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(I.sky, 0, 0, W, H);
    g.drawImage(this.s.c, 0, 0, W, H); g.globalCompositeOperation = 'lighter';
    D.forEach((o, i) => { const [X, Y] = xy(o, w0); if (fin) { const v = P(t, T[i], T[i] + .5), r = P(t, T[i], T[i] + 1.3), inN = i < n; star(X, Y, (1 + .8 * Math.sin(v * Math.PI)) * L(1, .8, S(P(t, 5, 7))) * (inN ? 1 : .72), okA[i] * (inN ? 1 : .8), .8); if (r > 0 && r < 1) { g.strokeStyle = `rgba(255,226,170,${.3 * (1 - r) ** 2})`; g.lineWidth = 1.3; g.beginPath(); g.arc(X, Y, 12 + 60 * O(r), 0, 7); g.stroke(); } }
      else { const v = C(p - i), pu = v > 0 && v < 1 ? Math.sin(v * Math.PI) : 0; if (i < p) { star(X, Y, (1 + .7 * pu) * O(v), okA[i] * (.94 + .06 * Math.sin(tw * 1.5 + i)), .8); } else sp(K, X, Y, 4.6, .42); } });
    const q = fin ? P(t, 3.9, 4.6) : 0; if (q > 0) { const br = .94 + .06 * Math.sin(tw * 1.3); sp(Sft, PX, PY, L(60, 210, O(q)), .5 * S(q) * br * (M ? 1 : .75)); star(PX, PY, (1.75 + .8 * Math.sin(q * Math.PI)) * O(q) * br, 1); const r = P(t, 3.95, 6.2); if (r < 1) { g.strokeStyle = `rgba(255,232,186,${.26 * (1 - r) ** 2})`; g.lineWidth = 1.4; g.beginPath(); g.arc(PX, PY, 20 + 230 * O(r), 0, 7); g.stroke(); } }
    if (M && fin) sp(Sft, 1050, 840, 330, .36 * S(P(t, 6, 8)));
    g.globalCompositeOperation = 'source-over'; if (!M) g.filter = 'brightness(.62)'; g.drawImage(I.pair, 1030, 752, 81.5, 128); g.filter = 'none';
  },
  mkEx(i) { const x = 90 + (i * 263) % 1200, y = 60 + (i * 149) % 480; return { x: 1, r: Math.hypot(x - PX, y - PY), a: Math.atan2(PY - y, x - PX), k: .5, f: i }; }
};

/* ======================================================= 平穩航行 */
const ship = {
  files: ['b1', 'b2', 'bn', 'bw', 'win', 'seat', 'seatn', 'earth'], base: { M: '#3a3128', N: '#1a1916' }, words: { M: 8.0, N: 6.8 }, end: { M: 10.4, N: 8.8 }, far: { x: 958.7, r: 513.4, top: 569.8 }, big: { x: 952, r: 1126.9, top: 514.4 }, KP: .8,
  init(I) {
    this.I = I; this.p = layer(); this.r = layer(); const b = this.big;
    const ends = [[214,330],[292,190],[356,452],[428,272],[500,508],[556,372],[606,214],[688,456],[800,428],[1014,440],[1118,456],[1236,408],[1318,232],[1392,480],[1462,322],[1556,180],[1628,414],[1712,292]];
    for (let i = 0; ends.length < 36 && i < 900; i++) { const x = RR(170, 1740), y = RR(80, 500); if (!(x > 620 && x < 1300 && y < 410) && y < b.top + b.r - Math.sqrt(b.r * b.r - (x - b.x) ** 2) - 40 && ends.every(e => Math.hypot(e[0] - x, e[1] - y) > 74)) ends.push([x, y]); }
    this.mt = ends.map(([x, y]) => { const sx = 952 + (x - 952) * RR(.58, .74) + RR(-22, 22), sy = b.top + b.r - Math.sqrt(b.r * b.r - (sx - b.x) ** 2) + 16, dx = x - sx, dy = y - sy; return { x, y, sx, sy, cx: sx + dx * RR(.12, .3), cy: sy + dy * RR(.66, .8), z: RR(.5, 1.05), v: RR(1.35, 1.95), tw: RR(0, 6), ln: Math.hypot(dx, dy) }; });
    const ord = [9,4,13,1,11,6,16,8,3,15,10,0,12,5,17,2,14,7]; for (let i = 18; i < ends.length; i++) ord.push(i); this.ord = ord;
  },
  focus() { return [1010, 640, .84]; },
  hot(st) { const q = this.geo(this.KP * st.u); return [q.x, q.top + 24]; },
  /* 往前飛的時候窗外的星拉成線；從地球上緣往四周散開 */
  rush(c, st) { if (!(st.mv > 0)) return; if (!this.rs) { this.rs = []; for (let i = 0; i < 90; i++) this.rs.push([RR(-Math.PI * 1.02, Math.PI * .02), RR(0, 1), RR(.5, 1.3)]); } c.lineCap = 'round'; this.rs.forEach(([a, f, w]) => { const q = (f + st.q * 1.5 * w) % 1, d = 130 + 1050 * q * q, ln = (20 + 230 * q) * st.mv, X = Math.cos(a), Y = Math.sin(a); c.strokeStyle = `rgba(255,236,206,${.62 * st.mv * S(q * 4) * (1 - S((q - .8) / .2))})`; c.lineWidth = .8 + 2.4 * q * w; c.beginPath(); c.moveTo(952 + X * d, 560 + Y * d * .62); c.lineTo(952 + X * (d + ln), 560 + Y * (d + ln) * .62); c.stroke(); }); },
  /* 儀表板：一步一顆燈，做好一步多亮一顆（「沒做」的那顆只亮一點點） */
  lamps(st) { const sg = st.segs, m = Math.max(sg.length, sg.length + (st.left || 0)); if (!m) return; const gap = Math.min(40, 420 / m), x0 = 960 - gap * (m - 1) / 2, last = sg.length - 1; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < m; i++) { const X = x0 + i * gap, Y = 921, on = i <= last && !(i === last && st.mv > 0) ? (sg[i].ok ? 1 : .3) : 0, v = i === last && st.c != null ? Math.pow(1 - C(st.c / 1.8), 2) : 0; sp(K, X, Y, 6, .16); if (on) { sp(G, X, Y, 26 + 70 * v, (.75 + .25 * v) * on); sp(K, X, Y, 7 + 5 * v, on); } } g.globalCompositeOperation = 'source-over'; },
  geo(k) { const a = this.far, b = this.big, r = Math.exp(L(Math.log(a.r), Math.log(b.r), k)), top = L(a.top, b.top, k); return { r, x: L(a.x, b.x, k), top, y: top + r }; },
  draw(st) {
    const { slot, u, t, tw, segs, n } = st, I = this.I, M = slot === 'M', fin = t != null, b = this.big, kp = this.KP * u, k = fin ? kp + (1 - kp) * S(P(t, .2, 3.1)) : kp, { r, x, top, y } = this.geo(k), px = wipe(this.p); if (!fin) this.rush(px, st);
    const ok = okShare(segs, u), rim = L(L(.32, 1, ok), 1, fin ? S(P(t, .2, 2)) : 0);
    put(M ? I.b1 : I.bw);
    /* 星球：暗面＋一圈薄薄的大氣光；「沒做」的那幾步金邊先不變亮 */
    const full = M ? S(P(t == null ? 0 : t, 4.2, 5.6)) : fin ? S(P(t, 2.7, 4.3)) : 0, on = 1; if (!M && full > 0) put(I.bn, full);
    if (!M || full < 1) { const q = px.createRadialGradient(x, y, r * .94, x, y, r + 90), e = r * .06; q.addColorStop(0, 'rgba(6,8,15,1)'); q.addColorStop(e / (e + 90) * .999, 'rgba(9,11,18,1)'); const m = M ? 1 : .62 * (1 - .75 * full); q.addColorStop(e / (e + 90), `rgba(226,160,86,${.34 * rim * m})`); q.addColorStop((e + 26) / (e + 90), `rgba(196,128,66,${.12 * rim * m})`); q.addColorStop(1, 'rgba(180,110,60,0)');
      px.fillStyle = q; px.beginPath(); px.arc(x, y, r + 90, 0, 7); px.fill(); px.fillStyle = 'rgb(7,9,16)'; px.beginPath(); px.arc(x, y, r * .945, 0, 7); px.fill(); /* 地球晚上的燈：NASA 的夜間地球圖算出來的，正中間是台灣；a/earth.webp 以半徑 1127 畫，跟著距離縮放 */ { const z = r / 1127; px.globalAlpha = (M ? .9 : 1) * L(.55, 1, ok); px.drawImage(I.earth, x - 990 * z, top, 1980 * z, 600 * z); px.globalAlpha = 1; } px.globalCompositeOperation = 'lighter';
      for (const [w, al] of [[9, .10], [4, .22], [1.6, .8]]) { px.lineWidth = w; const c = px.createLinearGradient(x - r * .8, 0, x + r * .8, 0), v = al * rim * (M ? 1 : .6 * (1 - .5 * full)); c.addColorStop(0, 'rgba(255,190,110,0)'); c.addColorStop(.5, `rgba(255,214,150,${v})`); c.addColorStop(1, 'rgba(255,190,110,0)'); px.strokeStyle = c; px.beginPath(); px.arc(x, y, r, -Math.PI * .92, -Math.PI * .08); px.stroke(); }
      px.globalCompositeOperation = 'destination-in'; px.globalAlpha = 1; px.drawImage(I.win, 0, 0, W, H); g.globalAlpha = on; g.drawImage(this.p.c, 0, 0, W, H); g.globalAlpha = 1; }
    if (M) { if (fin) this.dawn(t, x, y, r, tw, n); } else if (fin) {
      /* 船艙慢慢暗下來，窗外留著 */
      const d = S(P(t, 4.7, 7.2)); if (d > 0) { px.globalCompositeOperation = 'source-over'; px.clearRect(0, 0, W, H); px.fillStyle = '#060504'; px.fillRect(0, 0, W, H); px.globalCompositeOperation = 'destination-out'; px.drawImage(I.win, 0, 0, W, H); g.globalAlpha = .56 * d; g.drawImage(this.p.c, 0, 0, W, H); g.globalAlpha = 1; }
      const gap = Math.min(.11, 1.7 / Math.max(1, n)); g.globalCompositeOperation = 'lighter'; this.ord.slice(0, n).forEach((o, i) => { const q = P(t, 4.9 + i * gap, 5.8 + i * gap), m = this.mt[o]; if (q > 0) star(m.x, m.y, (.5 + .3 * m.z) * (1 + .7 * Math.sin(q * Math.PI)) * O(q) * (1 + .06 * Math.sin(tw * 1.6 + m.tw)), .95, .35); }); g.globalCompositeOperation = 'source-over'; }
    this.lamps(st);
    /* 坐在窗前的孩子與腳邊的書包 */
    const dk = !M && fin ? S(P(t, 4.7, 7.2)) : 0; g.globalAlpha = .42; g.save(); g.translate(1444, 1036); g.scale(1, .1); const q = g.createRadialGradient(0, 0, 10, 0, 0, 190); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-190, -190, 380, 380); g.restore(); g.globalAlpha = 1;
    if (dk) g.filter = `brightness(${1 - .4 * dk})`; g.drawImage(M ? I.seat : I.seatn, 1290, 612 + Math.sin(tw * .9) * .6, 287, 430); g.filter = 'none';
  },
  dawn(t, x, y, r, tw, n) {
    const b = this.big, I = this.I, rx = this.r, line = S(P(t, 2.5, 4.0)), rv = P(t, 3.7, 6.6);
    if (rv >= 1) put(I.b2); else if (rv > 0) { const q = wipe(rx); q.drawImage(I.b2, 0, 0, W, H); q.globalCompositeOperation = 'destination-in'; const e = L(60, 1500, Math.pow(S(rv), 1.25)), z = q.createRadialGradient(0, 0, 0, 0, 0, e); z.addColorStop(0, '#000'); z.addColorStop(L(.02, .45, S(rv * 1.6)), '#000'); z.addColorStop(L(.4, .75, S(rv * 1.6)), 'rgba(0,0,0,.42)'); z.addColorStop(1, 'rgba(0,0,0,0)'); q.save(); q.translate(b.x, b.top); q.scale(1.75, .7); q.fillStyle = z; q.fillRect(-W, -H * 2, W * 2, H * 4); q.restore(); g.globalAlpha = S(rv * 7); g.drawImage(rx.c, 0, 0, W, H); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'lighter';
    if (line > 0) { const f = 1 - .72 * S(P(t, 5, 6.6)), an = .74 * line, X = Math.sin(an) * r; for (const [w, al] of [[26, .05], [10, .14], [2.6, .95]]) { g.lineWidth = w; const c = g.createLinearGradient(x - X, 0, x + X, 0); c.addColorStop(0, 'rgba(255,214,150,0)'); c.addColorStop(.12, `rgba(255,206,136,${al * f * .7})`); c.addColorStop(.5, `rgba(255,246,222,${al * f})`); c.addColorStop(.88, `rgba(255,206,136,${al * f * .7})`); c.addColorStop(1, 'rgba(255,214,150,0)'); g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, -Math.PI / 2 - an, -Math.PI / 2 + an); g.stroke(); } }
    const sun = S(P(t, 3.4, 4.5)), sf = 1 - .5 * S(P(t, 5.2, 7.2)); if (sun > 0) { const pt = m => { sp(Sft, b.x, b.top + 4, L(300, 560, sun), .85 * sun * sf * m); sp(G, b.x, b.top + 6, L(150, 300, sun), .42 * sun * sun * sf * m); }; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(b.x + b.r, b.top + b.r); g.arc(b.x, b.top + b.r, b.r, 0, TAU); g.closePath(); g.clip('evenodd'); pt(1); g.restore(); g.save(); g.beginPath(); g.arc(b.x, b.top + b.r, b.r, 0, TAU); g.clip(); pt(.16); g.restore(); g.save(); g.translate(b.x, b.top); g.scale(2.6, 1); sp(K, 0, 0, 11 * sun, sun * sf); g.restore(); g.globalAlpha = .4 * sun * sf; g.save(); g.translate(b.x, b.top); g.scale(1, .012); g.drawImage(Sft, -760 * sun, -760 * sun, 1520 * sun, 1520 * sun); g.restore(); g.globalAlpha = 1; }
    const sw = P(t, 4.6, 6.4); if (sw > 0 && sw < 1) { g.save(); g.beginPath(); g.rect(110, 812, 1700, 120); g.clip(); g.translate(L(260, 1660, S(sw)), 868); g.scale(1, .16); sp(Sft, 0, 0, 420, .6 * Math.sin(sw * Math.PI)); g.restore(); }
    [934, 951, 968, 985].forEach((X, i) => { const v = P(t, 5 + i * .24, 5.5 + i * .24); if (v > 0) { sp(G, X, 881.5, 30 * (1 + .5 * Math.sin(v * Math.PI)), .8 * O(v)); sp(K, X, 881.5, 4.6, O(v)); g.save(); g.translate(X - 4, 1068); g.scale(.35, 1.3); sp(G, 0, 0, 26, .35 * O(v)); g.restore(); } });
    /* 流星從日出的地平線升起，拖著尾巴，停成今天的星 */
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(b.x + b.r, b.top + b.r); g.arc(b.x, b.top + b.r, b.r - 3, 0, TAU); g.closePath(); g.clip('evenodd'); const gap = Math.min(.14, 2.5 / Math.max(1, n)); this.ord.slice(0, n).forEach((o, i) => this.meteor(this.mt[o], 5 + i * gap + (i * 7 % 3) * .03, t, tw)); g.restore(); g.globalCompositeOperation = 'source-over';
  },
  meteor(o, t0, t, tw) {
    const u = P(t, t0, t0 + o.v); if (u <= 0) return; const bz = e => { const q = 1 - e; return [q * q * o.sx + 2 * q * e * o.cx + e * e * o.x, q * q * o.sy + 2 * q * e * o.cy + e * e * o.y]; }, z = o.z;
    if (u < 1) { const e = 1 - Math.pow(1 - u, 2.3), bk = Math.max(0, e - C(360 * (.6 + .4 * z) / o.ln, 0, .95) * Math.pow(1 - u, .75) - .004), m = 28, fade = S(u * 6); let pv = bz(bk); g.lineCap = 'butt';
      for (let i = 1; i <= m; i++) { const q = i / m, c = bz(L(bk, e, q)), al = Math.pow(q, 1.7) * fade * (1 - S((u - .8) / .2)), w = L(.4, 6.6 * z, q); g.strokeStyle = `rgba(255,${Math.round(L(150, 238, q))},${Math.round(L(70, 196, q))},${al * .9})`; g.lineWidth = w; g.beginPath(); g.moveTo(...pv); g.lineTo(...c); g.stroke(); if (i > m * .5) { g.strokeStyle = `rgba(255,190,110,${al * .13})`; g.lineWidth = w * 4; g.beginPath(); g.moveTo(...pv); g.lineTo(...c); g.stroke(); } pv = c; }
      const [x, y] = bz(e), fl = 1 - S(u); sp(G, x, y, (26 + 46 * fl) * z + 8, (.55 + .3 * fl) * fade); sp(K, x, y, (5.2 + 4 * fl) * z + 1.6, fade); }
    else star(o.x, o.y, (.42 + .34 * z) * (1 + .07 * Math.sin(tw * 1.7 + o.tw)), .95, .35);
  }
};
const PLACE = { c: hill, a: dome, b: ship };
/* 每做完一步的小慶祝（v12.24.0）：到定點後，這一步拿幾顆星就迸出幾顆金星；比整格做完的收尾小很多 */
const MOVE = { wait: 150, d: 1900, bright: 2050, say: 2950 }, CEL = 5.2; /* 毫秒：動畫開始、走多久、亮音、語音；CEL＝金星停留幾秒 */
function spark([x, y], c, n) {
  x = C(x, 260, W - 260); y = C(y, 225, H - 200); const out = 1 - S(P(c, CEL - .8, CEL)); g.globalCompositeOperation = 'lighter';
  sp(Sft, x, y, 430, Math.pow(1 - C(c / 2), 2)); for (const [d, R1] of [[0, 200], [.28, 300]]) { const rg = P(c, d, d + 1.1); if (rg > 0 && rg < 1) { g.strokeStyle = `rgba(255,226,170,${.6 * (1 - rg) ** 2})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 20 + R1 * O(rg), 0, TAU); g.stroke(); } }
  for (let i = 0; i < 48; i++) { const a = i * 2.399, q = C(c / (1 + (i % 5) * .2)); if (q >= 1) continue; const d = (120 + (i * 53) % 210) * O(q), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d + 90 * q * q; sp(G, X, Y, 20 * (1 - q), (1 - q) * .5); sp(K, X, Y, 6.5 * (1 - q) + 1, (1 - q) * .95); }
  /* 小金星：往外飛、停住閃一會兒，跟大金星（這一步拿到的）大小差很多，不會數錯 */
  for (let i = 0; i < 12; i++) { const q = P(c, .1 + i * .05, 1 + i * .05); if (q <= 0) continue; const a = -Math.PI * (.04 + .92 * i / 11), d = (190 + (i * 71) % 95) * O(q); star(x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * .8 + 12, (.5 + .25 * (i % 3) / 2) * O(q), out * (.55 + .4 * Math.sin(c * 4.2 + i * 1.7)), .5); }
  for (let i = 0; i < n; i++) { const q = P(c, i * .13, i * .13 + .6), sl = Math.min(132, 520 / Math.max(1, n)); if (q <= 0) continue; const X = x + (i - (n - 1) / 2) * sl * O(q), Y = y - (92 - 9 * Math.pow(i - (n - 1) / 2, 2)) * O(q) - 34 * Math.sin(q * Math.PI); star(X, Y, (2.3 + 1.5 * Math.sin(q * Math.PI)) * O(q) * (1 + .05 * Math.sin(c * 5 + i)), out, 1); }
  g.globalCompositeOperation = 'source-over'; }

/* ---------- 短音：大人上傳的十個音效檔（window.KIDSFX，../star/music-file.js 的 makeSfx）；哪個沒有就播下面程式合成的 ---------- */
const buf = {}; let sfxAsked = false, endSrc = null;
async function loadSfx() { const F = root.KIDSFX; if (sfxAsked || !F) return; sfxAsked = true; for (const k of F.keys) { try { const b = await F.load(k), x = audio(); if (b && x) buf[k] = await x.decodeAudioData(b); } catch (e) { console.error('音效檔讀不到，改用合成音：' + k, e); } } }
function play(k, rate = 1, v = 1) { const x = audio(); if (!x || x.state !== 'running' || !buf[k]) return null; const s = x.createBufferSource(), o = x.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; o.gain.value = v; s.connect(o); o.connect(x.destination); s.start(); return { s, o }; }
/* 整格收尾的音效：開始講話時轉小聲墊著，跳過或收起時淡出 */
function endFade(to, sec) { if (!endSrc) return; const x = audio(), p = endSrc.o.gain, t = x.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + sec); if (!to) { endSrc.s.stop(t + sec + .05); endSrc = null; } }
let ac = null; const audio = () => { try { ac = ac || new (root.AudioContext || root.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } };
document.addEventListener('pointerdown', audio, true);
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { a: [[1, 1, 1.5], [3.0, .16, .5], [5.4, .05, .2]], b: [[1, 1, 1.3], [2, .22, .9]], c: [[1, 1, .42], [3.93, .22, .13], [9.2, .05, .05]] }; /* 倍頻、音量、尾長：音樂盒、低而柔、木琴 */
function tone(p, m, at = 0, v = .2) { const x = audio(); if (!x || x.state !== 'running') return; const t = x.currentTime + .02 + at, out = x.createGain(); out.gain.value = v; out.connect(x.destination); NOTE[p].forEach(([k, a, d]) => { const o = x.createOscillator(), q = x.createGain(); o.type = 'sine'; o.frequency.value = mf(m) * k; q.gain.setValueAtTime(.0001, t); q.gain.exponentialRampToValueAtTime(a, t + (p === 'b' ? .09 : .005)); q.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(q); q.connect(out); o.start(t); o.stop(t + d + .05); }); }
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const stepTone = (p, i) => play('step-' + p, Math.pow(2, PENTA[i % 6] / 12)) || tone(p, (p === 'a' ? 79 : p === 'b' ? 55 : 72) + PENTA[i % 6], 0, p === 'b' ? .26 : .2);
const brightTone = (p, M) => play('bright', 1, M ? 1 : .6) || [0, 4, 7].forEach((k, i) => tone('a', (p === 'c' ? 84 : p === 'a' ? 88 : 79) + k, i * .06, M ? .11 : .07));
function endTones(p, slot, n) { endFade(0, .2); endSrc = play('end-' + p + slot); if (endSrc) return; const M = slot === 'M', v = M ? .13 : .075, b = M ? 0 : -5;
  if (p === 'c') { if (M) { for (let i = 0; i < 9; i++) tone('c', 60 + PENTA[i], .9 + i * .72, v); [72, 76, 79].forEach((m, i) => tone('a', m, 7.7 + i * .09, v)); } else { [67, 64, 62, 60].forEach((m, i) => tone('c', m + b, .6 + i * .8, v)); [60, 64, 67, 72].forEach((m, i) => tone('b', m + b, 4.9 + i * .9, v * 1.2)); } }
  if (p === 'a') { const q = M ? [.5,.86,1.22,1.58,1.94,2.3,2.66] : [.5,.9,1.3,1.7,2.1]; q.forEach((t, i) => tone('a', 72 + PENTA[i] + b, t, v)); [84, 88, 91].forEach((m, i) => tone('a', m + b, 3.95 + i * .1, v)); if (!M) tone('b', 48, 4.3, v * 1.4); }
  if (p === 'b') { [43, 50, 55].forEach((m, i) => tone('b', m, .4 + i * .9, v * 1.5)); if (M) { [60, 64, 67, 71].forEach((m, i) => tone('b', m, 3.7 + i * .1, v)); for (let i = 0; i < Math.min(n, 18); i++) tone('a', 79 + PENTA[i % 7], 5.4 + i * .14, .04); } else [55, 60, 64].forEach((m, i) => tone('b', m, 4.4 + i * .16, v)); } }

/* ---------- 狀態與播放 ---------- */
const st = { view: '', slot: 'M', date: '', u: 0, t: null, tw: 0, mv: 0, q: 0, c: null, cn: 0, left: 0, segs: [], n: 0 }, api = {}; let cel = null;
/* 完成語音等亮音之後才講；動畫沒有演（減少動態、撤銷後重報等）就 0.7 秒後直接講 */
function celStop() { if (cel) cel.tm.forEach(clearTimeout); cel = null; st.c = null; }
function celSay() { if (cel && cel.say) { const f = cel.say; cel.say = null; f(); } }
let tab = null, now = null, P0 = null, anim = null, fin = null, phase = '', cam = null, camA = null, raf = 0, last = 0, slow = 0, seen = 0, need = true, key = '', failed = false;
const weekNo = d => Math.floor((Date.parse(d + 'T00:00:00Z') - Date.parse(BASE + 'T00:00:00Z')) / DAY / 7), monday = d => { const t = Date.parse(d + 'T00:00:00Z'), w = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - w * DAY).toISOString().slice(0, 10); };
const placeOf = d => (root.KIDSCENE_PLACE || ORDER[((weekNo(d) % 3) + 3) % 3]);
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不了就只記在這一頁 */ } } };
const PK = 'star12-scene', SK = 'star12-story'; let PR = LS.get(PK);
const LOADED = {}; function want(p) { return LOADED[p] || (LOADED[p] = Promise.all(PLACE[p].files.map(load)).then(a => { const I = {}; PLACE[p].files.forEach((n, i) => I[n] = a[i]); PLACE[p].init(I); return PLACE[p]; })); }
/* 這一格做到哪：照 tablet.js 給的「好了的步驟」更新紀錄 */
function progress(k, done, left, date) {
  Object.keys(PR).forEach(q => { if (q.indexOf(date) < 0) delete PR[q]; }); let a = PR[k] || []; const ids = done.map(d => d.id);
  let b = a.filter(q => ids.indexOf(q.id) >= 0); if (b.length < a.length) { let last = 0; const m = done.length + left; b = b.map((q, i) => ({ id: q.id, ok: q.ok, to: last = last + (1 - last) / (m - i) })); }
  b.forEach(q => { q.ok = done[ids.indexOf(q.id)].ok; }); const fresh = done.filter(d => !b.some(q => q.id === d.id));
  fresh.forEach((d, i) => { const z = b.length ? b[b.length - 1].to : 0; b.push({ id: d.id, ok: d.ok, to: z + (1 - z) / (1 + left + fresh.length - 1 - i) }); });
  if (JSON.stringify(a) !== JSON.stringify(b)) { PR[k] = b; LS.set(PK, PR); } return b; }
function frame() { /* 鏡頭：平常整張鋪滿；選下一步時往上移，讓他走到哪裡看得見；直的手機只用上半部 */
  const vw = innerWidth, vh = innerHeight, tall = vw / vh < 1, [fx, fy, at] = now.focus(st), box = st.view === 'tiles' && document.getElementById('tb-tilebox'), top = box ? box.offsetTop : 0; let sc, x, y;
  if (tall) { const bh = vh * (st.view === 'tiles' ? C(top / vh, .2, .5) : st.t != null && phase === 'det' ? .3 : .56); sc = Math.max(bh / H, vw / W); x = C(vw / 2 - fx * sc, vw - W * sc, 0); y = Math.min(0, (bh - H * sc) * .7); if (st.view === 'tiles') { sc = Math.max(sc, vh * .42 / H); x = C(vw / 2 - fx * sc, vw - W * sc, 0); y = C(top * at - fy * sc, -H * sc * .5, 0); } }
  else { sc = Math.max(vw / W, vh / H); x = (vw - W * sc) / 2; y = (vh - H * sc) * .62; if (st.view === 'tiles') y = C(top * at - fy * sc, -.6 * H * sc, y); }
  return { sc, x, y, tall }; }
function size() { const q = Math.min(root.devicePixelRatio || 1, 2), w = Math.min(1920, Math.round(innerWidth * q)), k = w / innerWidth * (slow > 1 ? .7 : 1); cv.width = Math.round(innerWidth * k); cv.height = Math.round(innerHeight * k); cv._k = k; need = true; cam = null; }
function paint() {
  const k = cv._k, c = cam; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; const base = now.base[st.slot]; g.fillStyle = base; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(k * c.sc, 0, 0, k * c.sc, k * c.x, k * c.y); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); now.draw(st); if (st.c != null && st.t == null) spark(now.hot(st), st.c, st.cn); g.restore();
  if (c.y + H * c.sc < innerHeight - 1) { const h = c.tall ? 330 : 150, q = g.createLinearGradient(0, H - h, 0, H + 1); q.addColorStop(0, base + '00'); q.addColorStop(1, base); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = q; g.fillRect(-10, H - h, W + 20, h + 4); } }
function loop(ms) {
  raf = 0; if (!now || !st.view || document.hidden) return; ms = clock(); /* 不用 requestAnimationFrame 給的時刻，跟起點同一個時鐘 */
  const busy = anim || camA || (cel && cel.t0 != null) || (fin && st.t < now.end[st.slot]), gap = busy ? 0 : st.view === 'main' || st.view === 'settle' ? 1e9 : calm() ? 1e9 : 80;
  if (!need && ms - last < gap) { raf = gap > 1e8 ? 0 : requestAnimationFrame(loop); return; }
  const dt = Math.min(200, ms - last); last = ms; need = false; st.tw = calm() ? 0 : ms / 1000 % 3600; const p0 = performance.now();
  if (anim) { const q = C((ms - anim.t0) / anim.d), e = q * q * (3 - 2 * q); st.u = L(anim.a, anim.b, e); st.q = q; st.mv = Math.sin(Math.min(1, q * 1.02) * Math.PI) > .02 ? S(P(q, 0, .12)) * (1 - S(P(q, .86, 1))) : 0; if (q >= 1) { st.u = anim.b; st.mv = 0; anim = null; need = true; } }
  if (cel && cel.t0 != null) { const c = (ms - cel.t0) / 1000; st.c = c >= 0 ? c : null; if (c > CEL) { celSay(); celStop(); need = true; } }
  if (fin) { st.t = calm() ? 99 : (ms - fin.t0) / 1000; const w = now.words[st.slot]; if (phase === 'run' && st.t >= w) setPhase('words'); if (phase === 'words' && st.t >= w + 5.5) setPhase('det'); }
  const f = frame(); if (!cam || calm()) { cam = f; camA = null; } else if (camA) { const q = S((ms - camA.t0) / 900); cam = { sc: L(camA.a.sc, f.sc, q), x: L(camA.a.x, f.x, q), y: L(camA.a.y, f.y, q), tall: f.tall }; if (q >= 1) { camA = null; need = true; } } else cam = f;
  paint(); if (tab) tab.classList.add('k-ready');
  /* 連續畫太慢就降一級：先降中間圖層，再降整張畫布（秒數照時鐘走，不會變慢動作） */
  if (busy) { const c = performance.now() - p0; seen++; api.perf.n++; api.perf.ms += dt; api.perf.lv = slow; if ((c > 26 || dt > 48) && !root.__sceneClock) { if (++api._lag > 24 && slow < 2) { slow++; api._lag = 0; if (slow === 1) { LK = .6; LAY.forEach(o => o.reset()); } else { size(); } } } }
  raf = requestAnimationFrame(loop); }
function kick() { need = true; if (!raf && now) raf = requestAnimationFrame(loop); }
const clock = () => root.__sceneClock ? root.__sceneClock() : performance.now();
function setPhase(p) { if (phase === p) return; phase = p; const el = document.getElementById('tb-sum'); if (el) el.dataset.phase = p; if (cam && cam.tall) camA = { a: cam, t0: clock() }; if (p === 'words') endFade(.28, .35); if (p === 'words' && fin && fin.say) { const f = fin.say; fin.say = null; f(); } kick(); }
Object.assign(api, {
  _lag: 0, perf: { n: 0, ms: 0, lv: 0 }, state: st, place: placeOf,
  /** tablet.js 每次畫完報一次：{view, slot, date, key, done:[{id,ok}], left} */
  sync(o) {
    if (failed) return; loadSfx(); const p = placeOf(o.date);
    if (!tab) { tab = document.getElementById('tablet'); tab.insertBefore(cv, tab.firstChild); size(); addEventListener('resize', () => { size(); kick(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); }); }
    if (P0 !== p) { P0 = p; now = null; want(p).then(q => { if (P0 === p) { now = q; cam = null; kick(); } }, e => { console.error(e); failed = true; tab.classList.remove('k-ready'); tab.classList.add('k-off'); }); }
    const slot = fin ? fin.slot : o.slot; const v = o.view; if (tab.dataset.place !== p) tab.dataset.place = p; if (tab.dataset.slot !== slot) tab.dataset.slot = slot; if (tab.dataset.view !== v) tab.dataset.view = v; document.body.dataset.slot = slot;
    const ch = st.view !== v || st.slot !== slot; if (fin && v !== 'sum') { endFade(0, .6); fin = null; st.t = null; phase = ''; st.u = 0; }
    st.date = o.date; st.slot = slot; st.left = o.left || 0; if (cel && cel.t0 != null && v !== 'done') { celSay(); celStop(); }
    if (v !== 'sum') { const k = o.key || ''; if (!k) { st.segs = []; if (st.u || key) { st.u = 0; anim = null; } key = ''; }
      else { const sg = progress(k, o.done, o.left, o.date), to = sg.length ? sg[sg.length - 1].to : 0, had = key === k, from = had ? (anim ? anim.b : st.u) : to; st.segs = sg; key = k;
        if (Math.abs(to - from) > 1e-4) { if (had && to > from && !calm() && v !== 'main' && v !== 'settle') { anim = { a: st.u, b: to, t0: clock() + MOVE.wait, d: MOVE.d }; const ok = sg[sg.length - 1].ok; if (ok) stepTone(p, sg.length - 1);
            if (cel) { cel.tm.forEach(clearTimeout); if (ok && cel.n > 0) { cel.t0 = clock() + MOVE.bright; st.cn = cel.n; cel.tm = [setTimeout(() => brightTone(p, slot === 'M'), MOVE.bright), setTimeout(celSay, MOVE.say)]; } else cel.tm = [setTimeout(() => { celSay(); celStop(); }, 1000)]; } } else { if (to < from) celStop(); anim = null; st.u = to; } need = true; } else if (!had) { st.u = to; need = true; } } }
    if (ch) { if (st.view && cam) camA = { a: cam, t0: clock() }; st.view = v; kick(); } else if (need || !raf) kick(); },
  /** 一步做完（在 sync 之前呼叫）：n＝這一步拿幾顆星；say＝要唸的，等短音、動畫、亮音演完才叫它 */
  step(n, say) { celStop(); cel = { n: Math.min(5, Math.max(0, +n || 0)), say, t0: null, tm: [] }; cel.tm = [setTimeout(() => { celSay(); celStop(); }, 700)]; },
  /** 整格做完：x＝{slot, sum:{stars}}；say＝數字浮出來時要唸的（語音不蓋過音效）；quiet＝不演、直接到明細 */
  finale(x, say, quiet) {
    celStop();
    st.n = Math.max(0, +x.sum.stars || 0); if (fin && quiet) { kick(); return; } if (failed) { if (say && !quiet) say(); setPhase('det'); return; }
    if (!st.segs.length || key !== x.key) st.segs = PR[x.key] || []; anim = null; st.u = 1; if (st.segs.length) st.segs = st.segs.map((q, i, a) => i === a.length - 1 ? { id: q.id, ok: q.ok, to: 1 } : q);
    st.slot = x.slot; phase = ''; fin = { slot: x.slot, t0: clock() - (quiet || calm() ? 99e3 : 0), say: quiet ? null : say }; st.t = quiet ? 99 : 0; setPhase('run'); if (quiet) setPhase('det'); else if (!calm()) endTones(P0, x.slot, st.n); kick(); },
  /** 點總結頁：還在演→跳到數字；數字→明細；明細→回 false，讓 tablet.js 收起 */
  /** v12.31.0 留著的總結：在明細點一下回去看數字（幾秒後自己回明細）；不在明細回 false */
  back() { if (failed || !fin || phase !== 'det') return false; const w = now ? now.words[st.slot] : 0; fin.t0 = clock() - w * 1000; fin.say = null; phase = ''; setPhase('words'); kick(); return true; },
  tap() { if (failed || !fin || phase === 'det') return false; const w = now ? now.words[st.slot] : 0; if (phase === 'run') { endFade(0, .4); fin.t0 = clock() - w * 1000; } else setPhase('det'); kick(); return true; },
  /** 故事：每個地方早晚各一句，回 {t, z, first}。first＝這一週這個時段還沒用過（或第一次用就是今天），平板會自己唸一次 */
  story(date, slot) { const a = root.KIDSTORY[placeOf(date)][slot], f = LS.get(SK)[monday(date) + '|' + slot]; return { t: a[0], z: a[1], first: !f || f === date }; },
  used(date, slot) { const a = LS.get(SK), k = monday(date) + '|' + slot; if (a[k]) return; const b = {}; b[k] = date; Object.keys(a).forEach(q => { if (q.slice(0, 10) >= monday(date)) b[q] = a[q]; }); LS.set(SK, b); },
  /** 檢查與錄影用：直接畫某一刻 */
  still(p, o) { return want(p).then(q => { now = q; if (!cv._k) size(); P0 = p; Object.assign(st, { view: 'sum', date: '2026-12-28', segs: [], n: 18, u: 0, t: null, tw: 0, mv: 0 }, o); cam = frame(); paint(); return cv.toDataURL('image/jpeg', .92); }); }
});
Object.defineProperty(api, 'on', { get: () => !failed }); /* 圖載不到＝false，tablet.js 退回原本的畫面 */
root.KIDSCENE = api;
})(window);
