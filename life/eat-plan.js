/* 吃飯節奏：照順序吃的安排。只算，不碰畫面
   ---- 算法 ---- 用到的數字只有三個來源：報告（口數、每口嚼幾秒、順序）、設定（嚼幾秒、停幾秒）、他有幾分鐘
     一口多久 ＝ 送進嘴 3 秒（E.BITE，本來就有的）＋ 嚼 ＋ 停。嚼：設定的秒數；報告說這樣東西要嚼更久，就用報告的
     一段多久 ＝ 口數 × 一口多久；整餐 ＝ 每一段加起來。暫停不算在內
     時間不夠：照順序吃，吃到時間用完為止，後面的先不吃；吃了幾成 ＝ 吃到的口數 ÷ 全部口數
   難嚼程度（軟、普通、難嚼）只給人看，不自己換成秒數。這裡不看熱量，不說吃太多 */
'use strict';
(function () {
  var E = LIFE.eat;
  /* 品項 → 一段一段 [{ name, bites 幾口（null＝報告沒給，由他自己按下一樣）, chew 每口嚼幾秒, lvl, was 本來幾口（被縮短才有） }]；沒有任何一樣有口數就回 null，照舊只管一口一口 */
  E.segs = function (items, chew) {
    if (!(chew > 0) || !items.some(function (x) { return x.bites > 0; })) return null;
    return items.map(function (x, i) { return { x: x, i: i, o: x.order > 0 ? x.order : 1e6 }; }).sort(function (a, b) { return a.o - b.o || a.i - b.i; }).map(function (y) { var x = y.x; return { name: x.name, bites: x.bites > 0 ? Math.max(1, Math.round(x.bites * x.n)) : null, chew: Math.max(chew, x.chewSec || 0), lvl: x.chew || null }; });
  };
  E.biteMs = function (g, rest) { return E.cycle(g.chew, rest); };
  E.segMs = function (g, rest) { return g.bites === null ? 0 : g.bites * E.biteMs(g, rest); };
  E.planMs = function (S, rest) { return S.reduce(function (n, g) { return n + E.segMs(g, rest); }, 0); };
  E.planBites = function (S) { return S.reduce(function (n, g) { return n + (g.bites || 0); }, 0); };
  /* 只有 ms 這麼多時間：回 { segs, bites, all, pct }，pct 取到 5 */
  E.fit = function (S, rest, ms) {
    var left = ms, out = [], all = E.planBites(S);
    S.forEach(function (g) { if (g.bites === null) { if (left > 0) out.push(g); return; } var k = Math.min(g.bites, Math.max(0, Math.floor(left / E.biteMs(g, rest)))); left = k < g.bites ? 0 : left - E.segMs(g, rest); if (k || !out.length) out.push(k < g.bites ? Object.assign({}, g, { bites: Math.max(1, k), was: g.bites }) : g); });
    var n = E.planBites(out); return { segs: out, bites: n, all: all, pct: Math.min(95, Math.max(5, Math.round(n / all * 20) * 5)) };
  };
  E.tenths = function (pct) { return ['不到一', '一', '二', '三', '四', '五', '六', '七', '八', '九'][Math.min(9, Math.round(pct / 10))] + '成'; };
  /* 吃了 active 毫秒，現在在哪一段。jumps：他自己按了換下一樣或回上一樣 [{ at 那時吃了多久, seg, open 這段吃到他說好為止 }]
     回 { bites 吞下幾口, r 這一口過了多久, seg, segLeft 這一段還有幾口（null＝沒有口數）, over 排好的都吃完了, need 還要多久, more 還有幾口 } */
  E.walk = function (s, active) {
    var S = s.segs, J = [{ at: 0, seg: 0 }].concat(s.jumps || []).filter(function (j) { return j.at <= active; }), done = S.map(function () { return 0; }), i = 0, r = 0, open = false;
    J.forEach(function (j, n) {
      var left = (n + 1 < J.length ? J[n + 1].at : active) - j.at; i = j.seg; open = !!j.open;
      for (;;) { var g = S[i], ms = E.biteMs(g, s.rest), cap = open || g.bites === null || i === S.length - 1 ? Infinity : Math.max(0, g.bites - done[i]), k = Math.min(cap, Math.floor(left / ms)); done[i] += k; left -= k * ms; if (k < cap) break; i++; open = false; }
      r = left; if (n + 1 < J.length && r >= E.BITE + S[i].chew * 1000) done[i]++; /* 換的時候已經吞下去了 */
      if (i === S.length - 1 && S[i].bites !== null && !open) done[i] = Math.min(done[i], S[i].bites); /* 都吃完以後停住的那段時間不算口數，之後再換回去也一樣 */
    });
    var end = S[i], over = i === S.length - 1 && end.bites !== null && !open && done[i] >= end.bites; if (over) done[i] = end.bites; /* 排好的都吃完了：口數停在這裡，不跟著時間加 */
    var g = S[i], swallowed = !over && r >= E.BITE + g.chew * 1000 ? 1 : 0, now = g.bites === null || open ? 0 : Math.max(0, g.bites - done[i]), need = Math.max(0, now * E.biteMs(g, s.rest) - r), more = Math.max(0, now - swallowed);
    for (var q = i + 1; q < S.length; q++) { var b = Math.max(0, (S[q].bites || 0) - done[q]); need += b * E.biteMs(S[q], s.rest); more += b; }
    return { bites: done.reduce(function (n, x) { return n + x; }, 0) + swallowed, r: r, seg: i, done: done, segLeft: g.bites === null || open ? null : Math.max(0, now - swallowed), over: over, need: need, more: more, open: open };
  };
  /* 他自己記口數以後：照他按的次序走。T 是 s.tap（見 eat.js 的 E.tap）；這一樣的口數滿了，下一口就算下一樣的 */
  E.walkTaps = function (s, active) {
    var S = s.segs, T = s.tap, done = T.w.done.slice(), i = T.w.seg, open = !!T.w.open, last = T.at;
    T.L.map(function (x) { return { at: x }; }).concat((s.jumps || []).filter(function (j) { return j.at > T.at; })).filter(function (x) { return x.at <= active; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (x) {
      if (x.seg !== undefined) { i = x.seg; open = !!x.open; return; } if (!open && S[i].bites !== null && done[i] >= S[i].bites && i < S.length - 1) i++; done[i]++; last = x.at;
    });
    var g = S[i], r = active - last; return { bites: done.reduce(function (n, x) { return n + x; }, 0), r: r, seg: i, done: done, segLeft: g.bites === null || open ? null : Math.max(0, g.bites - done[i]), over: i === S.length - 1 && g.bites !== null && !open && done[i] >= g.bites && r >= E.BITE + g.chew * 1000, open: open };
  };
  /* 換到第 i 段；那一段本來就吃完了，就吃到他說好為止 */
  E.jump = function (i) {
    var s = E.now; if (!s || !s.segs || i < 0 || i >= s.segs.length) return; var a = E.at(s, Date.now()), g = s.segs[i];
    E.patch({ jumps: (s.jumps || []).concat({ at: a.active, seg: i, open: g.bites !== null && a.walk.done[i] >= g.bites }) });
  };
})();
