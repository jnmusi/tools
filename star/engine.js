/* 星星管理室 v12 新制引擎（純函式，不碰畫面與網路；瀏覽器掛在 window.STAR_ENGINE，node 用 require 測試）。
   新制＝格的日期 >= meta.effective_date（或說明有「制度：v12」）。每步資料：
   {k 名稱, rep 第幾次, s 開始, e 完成, came 'yes'|'no', redo, busy, who, var 'alt', st null|'skip'|'prev'|'early'|'adult', starsOverride null|0-3, note, heard（故事）,
    pausedMs 已結束的暫停毫秒合計, pausedAt 正在暫停的開始（毫秒）, reasons 暫停原因（不重複）,
    sAt 開始的毫秒時刻, eAt 完成的毫秒時刻（v12.8.2：兩個都有、而且跟 s、e 的時:分對得上，給星的超時判斷就算到秒；否則照 s、e 整分鐘）,
    starsFixed、starsFixedSig（從日曆說明解析回來的「N顆」與當時的時刻／狀態指紋：重開已送出的格、那一步沒改過，星數就用說明寫的，不用整分鐘重算）}
   步驟名稱、參考分鐘、星數規則的數字全部來自設定（STAR），這裡只有通用邏輯。 */
(function (root) {
  'use strict';
  var SYS_LINE = '制度：v12';
  var WHO = ['自己', '爸爸', '媽媽'];
  var DASH = '–';
  function pad(n) { return String(n).padStart(2, '0'); }
  function hm2m(s) { if (!s) return null; var p = String(s).split(':'); return +p[0] * 60 + (+p[1]); }
  function normHM(s) { var m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? pad(+m[1]) + ':' + m[2] : null; }
  function wdOf(date) { return new Date(date + 'T00:00:00Z').getUTCDay(); }
  function isNew(STAR, date, desc) { return date >= STAR.effective || /^\s*制度[：:]\s*v12\s*$/m.test(String(desc || '')); }

  /** 當天這一格的步驟（週三才有 days=wed，試跑可「當作週三」；外食沒有 days=home）。 */
  function daySteps(STAR, slot, date, mode, asWed) {
    var w = asWed ? 3 : wdOf(date);
    return STAR.steps['new'][slot].filter(function (o) { return (o.days !== 'wed' || w === 3) && (o.days !== 'home' || mode !== '外食') && (o.days !== 'weekend' || w === 0 || w === 6); });
  }
  function defOf(STAR, slot, k) { var a = STAR.steps['new'][slot]; for (var i = 0; i < a.length; i++) if (a[i].k === k) return a[i]; return null; }
  function refOf(def, step) { return step && step['var'] === 'alt' && def.refAlt != null ? def.refAlt : def.ref; }
  /** 暫停合計（分，四捨五入）。 */
  function pauseMin(step) { return step ? Math.round((+step.pausedMs || 0) / 60000) : 0; }
  /** 開始到完成的分鐘（跨午夜加 1440）。 */
  function rawDur(step) { if (!step || !step.s || !step.e) return null; var d = hm2m(step.e) - hm2m(step.s); if (d < 0) d += 1440; return d; }
  /** 算星用的分鐘＝(完成 − 開始) − 暫停合計，最少 0（日曆說明與畫面顯示用，整分鐘）。 */
  function durOf(step) { var d = rawDur(step); return d == null ? null : Math.max(0, d - pauseMin(step)); }
  function isNum(v) { return v != null && v !== '' && typeof v !== 'boolean' && isFinite(+v); }
  /** 毫秒時刻 → 台北時:分（台北固定 UTC+8，沒有夏令時間）。 */
  function hmOfMs(ms) { var m = Math.floor(+ms / 60000) + 480; m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  /** 精確的實際毫秒＝(eAt − sAt) − pausedMs，最少 0；沒有 sAt／eAt、或跟 s、e 的時:分對不上（手動改過時刻）回 null。 */
  function exactMs(step) {
    if (!step || !step.s || !step.e || !isNum(step.sAt) || !isNum(step.eAt)) return null;
    if (hmOfMs(step.sAt) !== step.s || hmOfMs(step.eAt) !== step.e || +step.eAt < +step.sAt) return null;
    return Math.max(0, +step.eAt - +step.sAt - (+step.pausedMs || 0));
  }
  /** 超過參考＋容許：有精確時間算到秒（實際毫秒 > (參考＋容許) × 60000），否則照整分鐘。 */
  function overOf(STAR, step, dur, ref) {
    if (dur == null || ref == null) return false;
    var ms = exactMs(step);
    return ms != null ? ms > (ref + STAR.overTol) * 60000 : dur > ref + STAR.overTol;
  }
  function repOf(step) { return step && step.rep ? +step.rep : 1; }
  /** 影響星數的欄位指紋（時刻、狀態、沒來叫、有漏補回、參考版本、暫停分鐘）。 */
  function fixSig(step) { return [step.s || '', step.e || '', step.st || '', step.came === 'no' ? 'no' : 'yes', step.redo ? 1 : 0, step['var'] === 'alt' ? 'alt' : '', pauseMin(step)].join('|'); }
  /** 說明寫的星數還能用：有 starsFixed、沒有這次重開後的精確時間（sAt／eAt）、指紋跟解析時一樣（大人沒改過時刻或狀態）。 */
  function fixedOk(step) { return !!step && isNum(step.starsFixed) && step.starsFixedSig != null && !isNum(step.sAt) && !isNum(step.eAt) && step.starsFixedSig === fixSig(step); }
  function nameOf(step) { return step.k + (repOf(step) > 1 ? '（第' + repOf(step) + '次）' : ''); }

  /**
   * 一步的星數。final=true 是送出時：缺時刻、沒狀態的記成「忘了記」0 顆。
   * 回傳 {stars:null|n, counts:是否算進滿分, state, dur, ref, over, overridden}
   * state：na（起點／終點／故事）、rep、prev、adult、skip、early、done、running（開始了還沒完成）、forgot、empty
   */
  function stepStars(STAR, def, step, final) {
    var r = { stars: null, counts: false, state: 'na', dur: durOf(step), ref: def ? refOf(def, step) : null, over: false, overridden: false };
    if (!def || def.kind === 'anchor' || def.kind === 'point' || def.kind === 'story') return r;
    if (step && repOf(step) >= 2) { r.state = 'rep'; r.over = overOf(STAR, step, r.dur, r.ref); return r; }
    var st = step ? step.st : null;
    if (st === 'prev' || st === 'adult') { r.state = st; return r; }
    r.counts = true;
    if (st === 'skip') { r.state = 'skip'; r.stars = 0; }
    else if (st === 'early') { r.state = 'early'; r.stars = STAR.earlyStar; }
    else if (def.kind === 'timed') {
      if (step && step.s && step.e) {
        r.state = 'done'; r.over = overOf(STAR, step, r.dur, r.ref);
        r.stars = step.came === 'no' ? 1 : (r.over || step.redo) ? 2 : STAR.starFull;
      } else if (step && step.s && !final) { r.state = 'running'; }
      else { r.state = final ? 'forgot' : 'empty'; r.stars = final ? 0 : null; }
    } else { /* untimed */
      if (step && step.e) { r.state = 'done'; r.stars = STAR.untimedStar; }
      else if (step && step.s && !final) { r.state = 'running'; }
      else { r.state = final ? 'forgot' : 'empty'; r.stars = final ? 0 : null; }
    }
    /* 重開已送出的格：沒改過的步驟照日曆說明寫的「N顆」，不用整分鐘重算（說明只存時:分，秒級超時重算會不一樣） */
    if (r.stars != null && (r.state === 'done' || r.state === 'early') && fixedOk(step)) {
      r.stars = +step.starsFixed; r.fixed = true;
      if (def.kind === 'timed' && r.state === 'done' && step.came !== 'no' && !step.redo) r.over = r.stars < STAR.starFull;
    }
    if (step && step.starsOverride != null && step.starsOverride !== '' && r.stars != null) { r.stars = +step.starsOverride; r.overridden = true; }
    return r;
  }

  /** 第一筆（rep 1）的資料 */
  function firstOf(draft, k) { var a = (draft && draft.steps) || []; for (var i = 0; i < a.length; i++) if (a[i].k === k && repOf(a[i]) === 1) return a[i]; return null; }

  /** 整格：各步星數、總星、滿分（給星的步數 × star_full；不含 prev、adult、rep≥2、不在當天的步驟）。 */
  function cellScore(STAR, slot, date, draft, final) {
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed), total = 0, n = 0, per = [];
    defs.forEach(function (d) {
      var st = firstOf(draft, d.k), r = stepStars(STAR, d, st, final);
      per.push({ def: d, step: st, r: r });
      if (r.counts) { n++; if (r.stars != null) total += r.stars; }
    });
    var cnt = { star: 0, skip: 0, forgot: 0, empty: 0, prev: 0, adult: 0, early: 0, running: 0 };
    per.forEach(function (x) { var s = x.r.state; if (s === 'done' || s === 'early') cnt.star++; if (cnt[s] != null) cnt[s]++; });
    return { total: total, full: n * STAR.starFull, steps: n, per: per, cnt: cnt };
  }

  /** 送出用的步驟順序：起點第一；記過的照記錄先後；沒記的插回它在步驟表上前一步的後面；故事、終點固定最後。 */
  function lineOrder(STAR, slot, date, draft) {
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed), byK = {};
    defs.forEach(function (d) { byK[d.k] = d; });
    var steps = ((draft && draft.steps) || []).filter(function (s) { return byK[s.k]; });
    var anc = defs.filter(function (d) { return d.kind === 'anchor'; }), tail = defs.filter(function (d) { return d.kind === 'story' || d.kind === 'point'; });
    var mid = steps.filter(function (s) { var k = byK[s.k].kind; return k === 'timed' || k === 'untimed'; });
    defs.forEach(function (d, i) {
      if (d.kind !== 'timed' && d.kind !== 'untimed') return;
      if (mid.some(function (s) { return s.k === d.k; })) return;
      var at = -1;
      for (var j = i - 1; j >= 0 && at < 0; j--) { for (var q = mid.length - 1; q >= 0; q--) if (mid[q].k === defs[j].k) { at = q; break; } }
      mid.splice(at + 1, 0, { k: d.k, rep: 1, _empty: true });
    });
    var out = [];
    anc.forEach(function (d) { out.push(firstOf(draft, d.k) || { k: d.k, rep: 1, _empty: true }); });
    mid.forEach(function (s) { out.push(s); });
    tail.forEach(function (d) { out.push(firstOf(draft, d.k) || { k: d.k, rep: 1, _empty: true }); });
    return out;
  }

  /** 一步的一行（規格 4.5）。 */
  function stepLine(STAR, def, step, r) {
    var nm = nameOf(step), kind = def.kind, w = WHO.indexOf(step.who) >= 0 ? '＠' + step.who : '';
    var alt = step['var'] === 'alt' && def.refAltLabel ? ' ' + def.refAltLabel : '';
    var ovr = r && r.overridden ? ' ' + r.stars + '顆 改過' : '';
    if (kind === 'anchor' || kind === 'point') return nm + ' ' + (step.e || step.s || '忘了記');
    if (kind === 'story') return nm + ' ' + (step.heard ? '有聽' : step.st === 'skip' ? '沒聽' : '忘了記');
    var pm = pauseMin(step), pz = pm > 0 && step.reasons && step.reasons.length ? ' 暫停 ' + step.reasons.join('、') : '';
    var range = step.s && step.e ? step.s + DASH + step.e + (pm > 0 ? '（暫停' + pm + '分，實際' + durOf(step) + '分）' : '（' + durOf(step) + '分）') : '';
    if (repOf(step) >= 2) return nm + ' ' + (range ? range + alt + pz + w : '忘了記');
    if (step.st === 'prev') return nm + ' 前晚做好';
    if (step.st === 'adult') return nm + ' 大人代做';
    if (step.st === 'skip') return nm + ' 沒做' + ovr;
    if (step.st === 'early') return nm + ' 早醒先做 ' + r.stars + '顆' + (r.overridden ? ' 改過' : '');
    if (!r || r.state === 'forgot' || r.state === 'empty' || r.state === 'running') return nm + ' 忘了記' + ovr;
    if (kind === 'untimed') return nm + ' ' + r.stars + '顆' + w + (r.overridden ? ' 改過' : '');
    return nm + ' ' + range + r.stars + '顆 ' + (step.came === 'no' ? '沒來叫' : '來叫') + (step.redo ? ' 有漏補回' : '') + (step.busy ? ' 大人沒空' : '') + alt + pz + w + (r.overridden ? ' 改過' : '');
  }

  /** 新制格的步驟行：第一行「制度：v12」，之後每步一行（送出時，沒記的寫「忘了記」）。一步都沒記就只寫制度行。 */
  function cellLines(STAR, slot, date, draft) {
    var lines = [SYS_LINE];
    var any = ((draft && draft.steps) || []).length > 0;
    if (!any) return lines;
    lineOrder(STAR, slot, date, draft).forEach(function (s) {
      var d = defOf(STAR, slot, s.k); if (!d) return;
      var r = stepStars(STAR, d, s._empty ? null : s, true);
      lines.push(stepLine(STAR, d, s._empty ? { k: s.k, rep: 1 } : s, r));
    });
    return lines;
  }

  /** 認得的步驟名稱（含別名），長的先比。 */
  function nameTable(STAR, slot) {
    var t = [];
    STAR.steps['new'][slot].forEach(function (d) { t.push([d.k, d.k]); (d.aliases || []).forEach(function (a) { t.push([a, d.k]); }); });
    return t.sort(function (a, b) { return b[0].length - a[0].length; });
  }
  /** 一行 → 步驟資料；認不得回 null（由呼叫端保留成 legacy）。 */
  function parseStepLine(STAR, slot, line, table) {
    var t = String(line || '').trim(); if (!t) return null;
    table = table || nameTable(STAR, slot);
    var hit = null;
    for (var i = 0; i < table.length; i++) { var nm = table[i][0]; if (t.indexOf(nm) === 0 && (t.length === nm.length || /^[\s（]/.test(t.slice(nm.length)))) { hit = table[i]; break; } }
    if (!hit) return null;
    var def = defOf(STAR, slot, hit[1]), rest = t.slice(hit[0].length), m;
    var o = { k: def.k, rep: 1, s: null, e: null, came: 'yes', redo: false, busy: false, who: null, 'var': null, st: null, starsOverride: null, note: '' };
    if ((m = rest.match(/^（第(\d+)次）/))) { o.rep = +m[1]; rest = rest.slice(m[0].length); }
    rest = rest.trim();
    if ((m = rest.match(/（暫停(\d+)分，實際\d+分）/))) { o.pausedMs = +m[1] * 60000; rest = rest.replace(m[0], ' '); }
    if ((m = rest.match(/(^|\s)暫停\s+([^＠\s]+)/))) { o.reasons = m[2].split('、').filter(Boolean); rest = rest.replace(m[0], ' '); }
    if ((m = rest.match(/(\d{1,2}:\d{2})\s*[–\-~]\s*(\d{1,2}:\d{2})/))) { o.s = normHM(m[1]); o.e = normHM(m[2]); }
    else if ((m = rest.match(/^(\d{1,2}:\d{2})\b/))) { o.e = normHM(m[1]); }
    if (/沒來叫/.test(rest)) o.came = 'no';
    if (/有漏補回/.test(rest)) o.redo = true;
    if (/大人沒空/.test(rest)) o.busy = true;
    if ((m = rest.match(/＠\s*(自己|爸爸|媽媽)/))) o.who = m[1];
    if (def.refAltLabel && new RegExp('(^|\\s)' + def.refAltLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[\\s＠])').test(rest)) o['var'] = 'alt';
    if (/前晚做好/.test(rest)) o.st = 'prev';
    else if (/大人代做/.test(rest)) o.st = 'adult';
    else if (/早醒先做/.test(rest)) o.st = 'early';
    else if (/沒做/.test(rest)) o.st = 'skip';
    if (def.kind === 'story') { if (/有聽/.test(rest)) o.heard = true; else if (/沒聽/.test(rest)) o.st = 'skip'; }
    if (/改過/.test(rest) && (m = rest.match(/(\d+)顆/))) o.starsOverride = +m[1];
    o.forgot = /忘了記/.test(rest) && !o.s && !o.e && !o.st && !o.heard;
    if (def.kind === 'untimed' && !o.st && !o.forgot && /\d+顆/.test(rest)) o.e = o.e || '—';
    if (o.rep === 1 && !o.forgot && o.starsOverride == null && (!o.st || o.st === 'early') && (m = rest.match(/(\d+)顆/))) { o.starsFixed = +m[1]; o.starsFixedSig = fixSig(o); }
    return o;
  }
  /**
   * 解析新制格的說明行（已排除 情況／觀測／備註／卡關／時間／流程 行）：回傳 {steps 草稿步驟, legacy 認不得的行, mode}
   * 「忘了記」的步驟不放進草稿（重開面板時顯示在還沒記）。
   */
  function parseCell(STAR, slot, lines) {
    var table = nameTable(STAR, slot), steps = [], legacy = [], seen = {};
    (lines || []).forEach(function (l) {
      var t = String(l).trim(); if (!t) return;
      if (/^制度[：:]/.test(t)) return;
      var o = parseStepLine(STAR, slot, t, table);
      if (!o) { legacy.push(l); return; }
      seen[o.k] = 1;
      if (o.forgot) return;
      delete o.forgot;
      steps.push(o);
    });
    var mode = '';
    if (slot === 'N' && Object.keys(seen).length) {
      var home = STAR.steps['new'].N.filter(function (d) { return d.days === 'home'; });
      mode = home.length && home.every(function (d) { return !seen[d.k]; }) ? '外食' : '在家';
    }
    return { steps: steps, legacy: legacy, mode: mode };
  }

  /** 這一步算「好了」：完成，或沒做、前晚做好、大人代做、早醒先做（給 after 規則與駕駛艙用）。 */
  function settled(st) { return !!st && (!!st.e || ['skip', 'prev', 'adult', 'early'].indexOf(st.st) >= 0); }
  /** after 規則：這一步的 after 步驟當天有、而且還沒好 → 回傳那一步的名稱；否則回 null。 */
  function blockedBy(STAR, slot, date, draft, def) {
    if (!def || !def.after) return null;
    var day = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed);
    if (!day.some(function (d) { return d.k === def.after; })) return null;
    return settled(firstOf(draft, def.after)) ? null : def.after;
  }
  /** 駕駛艙的圖卡：pick 可選、locked 要等（after）、done 已好（照記錄先後）、running 正在做。 */
  function kidTiles(STAR, slot, date, draft) {
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed).filter(function (d) { return d.kind === 'timed' || d.kind === 'untimed'; });
    var out = { pick: [], locked: [], done: [], running: null };
    defs.forEach(function (d) {
      var st = firstOf(draft, d.k);
      if (settled(st)) return;
      if (st && st.s && !st.e && !st.st) { out.running = d; return; }
      var b = blockedBy(STAR, slot, date, draft, d);
      if (b) out.locked.push({ def: d, after: b }); else out.pick.push(d);
    });
    ((draft && draft.steps) || []).forEach(function (st) {
      if (repOf(st) !== 1 || !settled(st)) return;
      var d = defs.filter(function (x) { return x.k === st.k; })[0]; if (!d) return;
      out.done.push({ def: d, step: st, r: stepStars(STAR, d, st, false) });
    });
    return out;
  }
  var api = { SYS_LINE: SYS_LINE, pauseMin: pauseMin, rawDur: rawDur, exactMs: exactMs, hmOfMs: hmOfMs, fixSig: fixSig, fixedOk: fixedOk, overOf: overOf, settled: settled, blockedBy: blockedBy, kidTiles: kidTiles, WHO: WHO, isNew: isNew, daySteps: daySteps, defOf: defOf, refOf: refOf, durOf: durOf, nameOf: nameOf, repOf: repOf,
    stepStars: stepStars, cellScore: cellScore, firstOf: firstOf, lineOrder: lineOrder, stepLine: stepLine, cellLines: cellLines, parseStepLine: parseStepLine, parseCell: parseCell, hm2m: hm2m, wdOf: wdOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.STAR_ENGINE = api;
})(this);
