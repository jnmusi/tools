/* 早晚復健的算法：今天做哪一套、哪個級別、下一段怎麼調。只算不畫、不碰畫面，也不碰試算表。
   動作、課表、說明都由外面從試算表傳進來，這裡只有代號與升降的規則。
   級別由低到高：rest 休息、recovery 只做恢復、lighter 減量、normal 照常 */
'use strict';
LIFE.rehab = (function () {
  var ORDER = ['rest', 'recovery', 'lighter', 'normal'], NAMES = { '休息': 'rest', '只做恢復': 'recovery', '減量': 'lighter', '照常': 'normal' }, STALE_H = 8;
  var lower = function (a, b) { return ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b; }, step = function (l, n) { return ORDER[Math.max(0, Math.min(3, ORDER.indexOf(l) + n))]; };
  /* 手錶那一列 → 級別。不是今天的、超過 8 小時的、認不得的都不拿來用：只做恢復，並回報原因 */
  var fromWatch = function (row, today, now) {
    if (!row || row.local_date !== today) return { level: 'recovery', why: 'none' }; if (!NAMES[row.readiness_level]) return { level: 'recovery', why: 'unknown' };
    return now - Date.parse(row.occurred_at) > STALE_H * 36e5 ? { level: 'recovery', why: 'stale' } : { level: NAMES[row.readiness_level], why: null };
  };
  /* s：{ tight 緊痛 0–10, symptom 有沒有頭暈等症狀, feeling 'same'|'better'|'worse', treated 今天做過外部治療 }。升只升一級，治療日、緊痛與症狀的上限最後才套，升級蓋不過去 */
  var level = function (w, s) {
    var t = s.tight === null || s.tight === undefined ? 0 : s.tight, l = w.level, why = w.why ? [w.why] : [], cap = function (c, k) { if (lower(l, c) !== l) { l = c; why.push(k); } };
    if (s.feeling === 'worse' && l !== 'rest') { l = step(l, -1); why.push('worse'); } if (s.feeling === 'better' && !s.symptom && t < 4 && !w.why && l !== 'normal') { l = step(l, 1); why.push('better'); }
    if (t === 3) cap('lighter', 'tight'); if (t >= 4) cap('recovery', 'tight'); if (s.treated) cap('recovery', 'treated'); if (t >= 7) cap('rest', 'tight'); if (s.symptom) cap('rest', 'symptom');
    return { level: l, why: why };
  };
  /* 今天預設哪一套。week[0–6]（週日是 0）：{ morning, evening, manual 有徒手治療, neck 有頸部治療 }；off：{ morning, evening } 徒手治療沒去或結束時改做的。
     went：{ manual, neck } 只有明確按「沒有」（false）才算沒去；done：同樣兩項，已經整個結束。change：課表上那天晚上要換掉或補上的段落 */
  var base = function (day, slot, o) {
    var d = o.week[day], went = o.went || {}, done = o.done || {}, noM = !!d.manual && (done.manual || went.manual === false), noN = !!d.neck && (done.neck || went.neck === false), off = noM && d.off || {};
    if (o.pick) return { mode: o.pick, change: null, picked: true }; if (slot === 'morning') return { mode: off.morning || d.morning, change: null, picked: false };
    return { mode: off.evening || d.evening, change: noN ? d.neckOff || null : d.neck ? d.neckOn || null : null, picked: false };
  };
  /* 換段：replace 把某個動作換成別的幾段；append 接在最後。只有照常級才有這些段落，其他級別不動 */
  var change = function (segs, c) { if (!c) return segs; var out = []; segs.forEach(function (s) { if (c.replace && s.move === c.replace) c.segs.forEach(function (x) { out.push(x); }); else out.push(s); }); return c.append ? out.concat(c.segs) : out; };
  /* 流程表找一套：模式＋級別要剛好對到，對不到就回 null，不拿別套頂替 */
  var flow = function (flows, mode, lv) { return flows.find(function (f) { return f.mode === mode && f.level === lv; }) || null; };
  var worst = function (keys, order) { return order.find(function (k) { return keys.includes(k); }) || null; };
  return { ORDER: ORDER, fromWatch: fromWatch, level: level, base: base, change: change, flow: flow, worst: worst };
})();
