/* 星星管理室 v12 新制引擎（純函式，不碰畫面與網路；瀏覽器掛在 window.STAR_ENGINE，node 用 require 測試）。
   新制＝格的日期 >= meta.effective_date（或說明有「制度：v12」）。每步資料：
   {k 名稱, rep 第幾次, s 開始, e 完成, came 'yes'|'no', redo, busy, who, var 'alt', st null|'skip'|'prev'|'early'|'adult', starsOverride null|0-3, note, heard（故事）,
    pausedMs 已結束的暫停毫秒合計, pausedAt 正在暫停的開始（毫秒）, reasons 暫停原因（不重複）,
    sAt 開始的毫秒時刻, eAt 完成的毫秒時刻（v12.8.2：兩個都有、而且跟 s、e 的時:分對得上，給星的超時判斷就算到秒；否則照 s、e 整分鐘）,
    starsFixed、starsFixedSig（從日曆說明解析回來的「N顆」與當時的時刻／狀態指紋：重開已送出的格、那一步沒改過，星數就用說明寫的，不用整分鐘重算）,
    v12.10.0：segs 補做前的各段 [{s,e,sAt,eAt}]（s、e、sAt、eAt 是最後一段；pausedMs 是全部段的暫停合計）, hold 截止型步驟被別的步驟自動暫停的時刻（毫秒）,
    pkMs 選任務的毫秒（上一個步驟完成 → 他在平板選定或大人按開始）, mAt 起點、終點在進行中的時段記的毫秒}
   整格草稿 v12.10.0 另有 late（晚歸模式）；v12.11.0 asWed（當作週三，說明多一行 WED_LINE）。
   v12.12.0：after 可以有兩步以上（def.afters），全部都好了才開放；blockedAll 回還沒好的清單。
   v12.13.0：早上過了離家時刻才完成的步驟有星數上限（leaveCapOf；stepStars 第五個參數 at＝{slot, date} 才套用，
            cellScore、cellLines、kidTiles 自己會帶）；放假日由頁面用 setOffDays 告訴引擎。
   v12.14.0：meta dl_judge＝0 時截止型步驟完成一律 untimed_star（dlStars、maxOf）。
   v12.15.0：離家規則從「上限」改成「扣一顆」：過了離家時刻才照規則完成的步驟，照規則算完（超時、沒來叫、star_max）再扣 1 顆、最少留 1 顆
            （leaveCut；扣幾顆、最少留幾顆寫死在 LEAVE_MINUS、LEAVE_FLOOR），可與超時疊加；meta leave_cap_m 只當開關（1 以上＝啟用）。
   v12.17.0：steps days 可填星期幾清單（daySteps 照真正的星期篩；dayListOf）。
   v12.26.0：steps from／until（同一步可以有好幾版，照格的日期用哪一版）：stepsOn、defOf、nameTable、parseStepLine、parseCell 都要帶日期；
            steps arrive_by（起點晚於這個時刻，這一格就沒有這一步，tooLate）；meta over_band_* 分級給星（bandOf、bandStars；那天起取代 over_tolerance_min，也不看有沒有來叫）；
            star_max＝0 的步驟本來就不給星（r.noStar，不算超時、不算進「給星幾步」）；他在平板的暫停有的原因不限時（kidCapMs）。
   步驟名稱、參考分鐘、星數規則的數字全部來自設定（STAR），這裡只有通用邏輯。 */
(function (root) {
  'use strict';
  var SYS_LINE = '制度：v12', LATE_LINE = '晚歸', WED_LINE = '當作週三'; /* v12.11.0 不是週三、但照週三的步驟出清單的格（草稿 asWed） */
  var WHO = ['自己', '爸爸', '媽媽'];
  var DASH = '–';
  function pad(n) { return String(n).padStart(2, '0'); }
  function hm2m(s) { if (!s) return null; var p = String(s).split(':'); return +p[0] * 60 + (+p[1]); }
  function normHM(s) { var m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? pad(+m[1]) + ':' + m[2] : null; }
  function wdOf(date) { return new Date(date + 'T00:00:00Z').getUTCDay(); }
  function isNew(STAR, date, desc) { return date >= STAR.effective || /^\s*制度[：:]\s*v12\s*$/m.test(String(desc || '')); }

  /** 已記（有時刻、狀態或有聽）。 */
  function recorded(st) { return !!st && !!(st.s || st.e || st.st || st.heard); }
  /** v12.26.0 這一天有效的步驟列（steps from／until，兩頭都算在內；沒填＝不限）。date 沒給＝全部（只用在找起點、故事、終點，那幾種不分版本） */
  function stepsOn(STAR, slot, date) { return STAR.steps['new'][slot].filter(function (o) { return !date || ((!o.from || date >= o.from) && (!o.until || date <= o.until)); }); }
  /** v12.26.0 steps arrive_by：這一格的起點記得比它晚（同一分鐘不算晚；晚上的 0–4 點算過了午夜），這一步就不適用；沒記起點照常有 */
  function tooLate(STAR, slot, o, draft) {
    if (!o.arriveBy || !draft) return false;
    var anc = STAR.steps['new'][slot].filter(function (x) { return x.kind === 'anchor'; })[0], st = anc && firstOf(draft, anc.k);
    var n = function (hm) { var m = hm2m(normHM(hm)); return m != null && slot === 'N' && m < 300 ? m + 1440 : m; }, at = st ? n(st.e || st.s) : null;
    return at != null && at > n(o.arriveBy);
  }
  /** 當天這一格的步驟（週三才有 days=wed，試跑可「當作週三」；外食沒有 days=home）。
      v12.10.0：days=off 的步驟在新制停用，不出現；有給 draft 時，草稿（舊紀錄）裡已經記了的停用步驟照舊算進來（舊紀錄照常顯示、重送不掉行）。
      v12.17.0：days 是星期幾清單時，照真正的星期篩（「當作週三」不換算），不在清單的那天不出現；已記過的照 off 一樣算進來。
      v12.26.0：日期不在 from～until 的列一律不出現（記過的也不帶回來，才不會跟新的那一版並排）；arrive_by 要有 draft 才判斷，記過的留著。 */
  function daySteps(STAR, slot, date, mode, asWed, draft) {
    var w = asWed ? 3 : wdOf(date), real = wdOf(date);
    return stepsOn(STAR, slot, date).filter(function (o) { var L = dayListOf(o), had = !!draft && recorded(firstOf(draft, o.k));
      return (had || (o.days !== 'off' && !tooLate(STAR, slot, o, draft))) && (!L || L.indexOf(real) >= 0 || had) && (o.days !== 'wed' || w === 3) && (o.days !== 'home' || mode !== '外食') && (o.days !== 'weekend' || w === 0 || w === 6); });
  }
  /** v12.17.0 steps days 填星期幾清單（0＝週日…6＝週六）：回數字陣列，其他值回 null。設定整理時已放在 def.dayList，沒有就從 days 字串解析 */
  function dayListOf(o) {
    if (!o) return null; if (Array.isArray(o.dayList)) return o.dayList;
    var t = String(o.days || '').trim(); if (!t || !/^[0-6]([,，、\s]+[0-6])*$/.test(t)) return null;
    return t.split(/[,，、\s]+/).map(Number);
  }
  /** v12.10.0 單步星數上限（steps star_max；沒填回 null） */
  function capOf(def) { return def && def.starMax != null ? def.starMax : null; }
  /** 這一步滿分算幾顆（star_full，有 star_max 取小的） */
  function fullOf(STAR, def) { var c = capOf(def); return c != null ? Math.min(STAR.starFull, c) : STAR.starFull; }
  /** 這一步最多拿得到幾顆（駕駛艙長條用：計時與截止型照 star_full、其他不計時照 untimed_star，再套 star_max） */
  function maxOf(STAR, def) { var m = def && (def.kind === 'timed' || (def.deadline && dlJudge(STAR))) ? STAR.starFull : STAR.untimedStar, c = capOf(def); return c != null ? Math.min(m, c) : m; }
  /* v12.13.0 放假日判斷：頁面用 setOffDays(fn) 設，fn(date) 回 true＝放假（離家規則不套用）；沒設只看週末 */
  var OFF = null;
  function setOffDays(fn) { OFF = typeof fn === 'function' ? fn : null; }
  /** v12.13.0 這一格有沒有離家扣星：早上（M）、平日、不是放假、日期 >= meta leave_cap_from（沒填不限），而且 meta leave_m、leave_cap_m 都有。
      回 {at 離家時:分, cap}；沒有回 null。v12.15.0：cap 不再當上限用，只表示有啟用（扣幾顆看 leaveCut） */
  function leaveCapOf(STAR, slot, date) {
    var L = STAR.leaveCap, at = STAR.leave && STAR.leave.M && STAR.leave.M.at;
    if (!L || !L.cap || !at || slot !== 'M' || !date) return null;
    var w = wdOf(date); if (w === 0 || w === 6) return null;
    if (L.from && date < L.from) return null;
    if (OFF && OFF(date)) return null;
    return { at: normHM(at) || at, cap: L.cap };
  }
  /** v12.13.0 會被離家扣星影響的步驟：計時與不計時（截止型、等候、起點終點、故事不算） */
  function leaveCapDef(def) { return !!def && (def.kind === 'timed' || def.kind === 'untimed') && !def.deadline; }
  /** v12.13.0 完成時刻（時:分）過了離家時刻：離家那一分鐘內完成仍算準時，下一分鐘起才算過（跟截止型「到了就算」的界線不同） */
  function pastLeave(lc, e) { var m = hm2m(normHM(e)); return !!lc && m != null && m > hm2m(lc.at); }  /* 1A：離家那一分鐘內完成仍算準時，下一分鐘起才算過 */
  /** v12.15.0 過了離家時刻的扣星：扣 LEAVE_MINUS 顆、最少留 LEAVE_FLOOR 顆；本來就不到兩顆（1、0）或沒有星數的不動 */
  var LEAVE_MINUS = 1, LEAVE_FLOOR = 1;
  function leaveCut(stars) { if (stars == null) return null; return stars > LEAVE_FLOOR ? Math.max(LEAVE_FLOOR, stars - LEAVE_MINUS) : stars; }
  /** v12.10.0 截止型步驟：照完成時刻給星（meta dl_line3 之前 star_full、dl_line2 之前 2、之後 1；到了 dl_stop（大人收起來）一律 1）
      v12.14.0 meta dl_judge＝0（dl.judge false）：不看完成時刻，一律 untimed_star */
  function dlJudge(STAR) { return !(STAR.dl && STAR.dl.judge === false); }
  function dlStars(STAR, e) { var L = STAR.dl, m = hm2m(normHM(e)); if (!L || m == null || !dlJudge(STAR)) return STAR.untimedStar; if (L.stop && m >= hm2m(L.stop)) return 1; return m < hm2m(L.line3) ? STAR.starFull : m < hm2m(L.line2) ? 2 : 1; }
  /** v12.10.0 晚歸模式過了 late_extra_until（HH:MM）：駕駛艙只顯示 late=1 的步驟 */
  function lateCut(STAR, draft, hm) { return !!(draft && draft.late && STAR.lateExtraUntil && hm && hm >= STAR.lateExtraUntil); }
  /** 這一步在這一天的設定（v12.26.0 要帶格的日期；那天沒有這一步回 null） */
  function defOf(STAR, slot, k, date) { var a = stepsOn(STAR, slot, date); for (var i = 0; i < a.length; i++) if (a[i].k === k) return a[i]; return null; }
  function refOf(def, step) { return step && step['var'] === 'alt' && def.refAlt != null ? def.refAlt : def.ref; }
  /** 暫停合計（分，四捨五入）。 */
  function pauseMin(step) { return step ? Math.round((+step.pausedMs || 0) / 60000) : 0; }
  function span(s, e) { var d = hm2m(e) - hm2m(s); if (d < 0) d += 1440; return d; }
  function segsOf(step) { return step && Array.isArray(step.segs) ? step.segs.filter(function (g) { return g && g.s && g.e; }) : []; }
  /** 開始到完成的分鐘（跨午夜加 1440）；v12.10.0 補做過的加上前面各段（中間隔掉的不算）。 */
  function rawDur(step) { if (!step || !step.s || !step.e) return null; var d = span(step.s, step.e); segsOf(step).forEach(function (g) { d += span(g.s, g.e); }); return d; }
  /** 算星用的分鐘＝(完成 − 開始) − 暫停合計，最少 0（日曆說明與畫面顯示用，整分鐘）。 */
  function durOf(step) { var d = rawDur(step); return d == null ? null : Math.max(0, d - pauseMin(step)); }
  function isNum(v) { return v != null && v !== '' && typeof v !== 'boolean' && isFinite(+v); }
  /** 毫秒時刻 → 台北時:分（台北固定 UTC+8，沒有夏令時間）。 */
  function hmOfMs(ms) { var m = Math.floor(+ms / 60000) + 480; m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  /** 精確的實際毫秒＝(eAt − sAt) − pausedMs，最少 0；沒有 sAt／eAt、或跟 s、e 的時:分對不上（手動改過時刻）回 null。 */
  function exactMs(step) {
    if (!step || !step.s || !step.e || !isNum(step.sAt) || !isNum(step.eAt)) return null;
    var all = segsOf(step).concat([step]), sum = 0;
    for (var i = 0; i < all.length; i++) { var g = all[i]; if (!isNum(g.sAt) || !isNum(g.eAt) || hmOfMs(g.sAt) !== g.s || hmOfMs(g.eAt) !== g.e || +g.eAt < +g.sAt) return null; sum += +g.eAt - +g.sAt; }
    return Math.max(0, sum - (+step.pausedMs || 0));
  }
  /** v12.26.0 分級給星（meta over_band_*）：這一天有啟用回 {from, ratio, min, max}，沒有回 null */
  function bandOf(STAR, date) { var b = STAR.overBand; return b && date && date >= b.from ? b : null; }
  /** 超過參考＋容許：有精確時間算到秒（實際毫秒 > (參考＋容許) × 60000），否則照整分鐘。v12.26.0 分級給星的日期容許是 0。 */
  function overOf(STAR, step, dur, ref, date) {
    if (dur == null || ref == null) return false;
    var ms = exactMs(step), tol = bandOf(STAR, date) ? 0 : STAR.overTol;
    return ms != null ? ms > (ref + tol) * 60000 : dur > ref + tol;
  }
  /** v12.26.0 分級給星：一級的寬限＝參考 × ratio（min～max 分）；參考內滿分、多一級寬限內 2、兩級內 1、再久 0。star_max 1 以下的步驟不因時間扣 */
  function bandStars(STAR, b, def, step, r) {
    if (!r.over || (capOf(def) != null && capOf(def) <= 1)) return STAR.starFull;
    var ms = exactMs(step), t = ms != null ? ms : r.dur * 60000, g = Math.min(b.max, Math.max(b.min, r.ref * b.ratio)), end = function (n) { return Math.round((r.ref + n * g) * 60000); };
    return t <= end(1) ? Math.min(2, STAR.starFull) : t <= end(2) ? 1 : 0;
  }
  function repOf(step) { return step && step.rep ? +step.rep : 1; }
  /** 影響星數的欄位指紋（時刻、狀態、沒來叫、有漏補回、參考版本、暫停分鐘）。 */
  function fixSig(step) { var a = [step.s || '', step.e || '', step.st || '', step.came === 'no' ? 'no' : 'yes', step.redo ? 1 : 0, step['var'] === 'alt' ? 'alt' : '', pauseMin(step)], g = segsOf(step);
    if (g.length) a.push(g.map(function (x) { return x.s + '-' + x.e; }).join('+')); /* v12.10.0 補做的各段（沒補做的指紋不變） */
    return a.join('|'); }
  /** 說明寫的星數還能用：有 starsFixed、沒有這次重開後的精確時間（sAt／eAt）、指紋跟解析時一樣（大人沒改過時刻或狀態）。 */
  function fixedOk(step) { return !!step && isNum(step.starsFixed) && step.starsFixedSig != null && !isNum(step.sAt) && !isNum(step.eAt) && step.starsFixedSig === fixSig(step); }
  function nameOf(step) { return step.k + (repOf(step) > 1 ? '（第' + repOf(step) + '次）' : ''); }

  /**
   * 一步的星數。final=true 是送出時：缺時刻、沒狀態的記成「忘了記」0 顆。
   * 回傳 {stars:null|n, counts:是否算進滿分, state, dur, ref, over, overridden}
   * state：na（起點／終點／故事）、rep、prev、adult、skip、early、done、running（開始了還沒完成）、forgot、empty
   * v12.26.0 at 一定要給：date 決定分級給星，slot 決定離家規則（只給 date＝還不算離家扣星）；r.noStar＝這一步本來就不給星（star_max 0，沒有被大人改過星數）
   * v12.13.0 at＝{slot, date}：有給才套用離家規則；被它降星時 r.leaveCap＝true（v12.15.0 規則改成照規則算完再扣一顆、最少留一顆）
   */
  function stepStars(STAR, def, step, final, at) {
    var r = { stars: null, counts: false, state: 'na', dur: durOf(step), ref: def ? refOf(def, step) : null, over: false, overridden: false, noStar: false };
    if (!def || def.kind === 'anchor' || def.kind === 'point' || def.kind === 'story' || def.kind === 'wait') return r; /* v12.10.0 等候步驟不計星 */
    var date = at && at.date, band = bandOf(STAR, date), isOver = function () { return capOf(def) !== 0 && overOf(STAR, step, r.dur, r.ref, date); };
    if (step && repOf(step) >= 2) { r.state = 'rep'; r.over = isOver(); return r; }
    var st = step ? step.st : null;
    if (st === 'prev' || st === 'adult') { r.state = st; return r; }
    r.counts = true;
    if (st === 'skip') { r.state = 'skip'; r.stars = 0; }
    else if (st === 'early') { r.state = 'early'; r.stars = STAR.earlyStar; }
    else if (def.kind === 'timed') {
      if (step && step.s && step.e) {
        r.state = 'done'; r.over = isOver();
        r.stars = band ? bandStars(STAR, band, def, step, r) : step.came === 'no' ? 1 : r.over ? 2 : STAR.starFull; /* v12.10.0「有漏補回」不再影響星數（舊紀錄的星數由 starsFixed 保留） */
      } else if (step && step.s && !final) { r.state = 'running'; }
      else { r.state = final ? 'forgot' : 'empty'; r.stars = final ? 0 : null; }
    } else { /* untimed */
      if (step && step.e) { r.state = 'done'; r.stars = def.deadline && step.e !== '—' ? dlStars(STAR, step.e) : STAR.untimedStar; }
      else if (step && step.s && !final) { r.state = 'running'; }
      else { r.state = final ? 'forgot' : 'empty'; r.stars = final ? 0 : null; }
    }
    /* v12.10.0 單步星數上限：照規則算完取 min(星數, star_max) */
    if (r.stars != null && capOf(def) != null) r.stars = Math.min(r.stars, capOf(def));
    /* v12.13.0 早上過了離家時刻才完成（只有照規則完成的；早醒先做、沒做、前晚做好、大人代做不算）。
       v12.15.0 從取 min(星數, leave_cap_m) 改成照規則算完（超時、沒來叫、star_max）再扣一顆、最少留一顆（leaveCut），可與超時疊加 */
    var lc = at && r.state === 'done' && leaveCapDef(def) ? leaveCapOf(STAR, at.slot, at.date) : null, late = !!(lc && step && pastLeave(lc, step.e));
    if (late) { var cut = leaveCut(r.stars); if (cut !== r.stars) { r.stars = cut; r.leaveCap = true; } }
    /* 重開已送出的格：沒改過的步驟照日曆說明寫的「N顆」，不用整分鐘重算（說明只存時:分，秒級超時重算會不一樣） */
    if (r.stars != null && (r.state === 'done' || r.state === 'early') && fixedOk(step)) {
      var computed = r.stars; /* v12.15.0 改成說明的星數之前算出的星數（判斷扣星標記用） */
      r.stars = +step.starsFixed; r.fixed = true;
      /* v12.13.0 超時照說明的星數判斷；v12.15.0 過了離家時刻的已扣過一顆：1＝超時、2＝準時（滿分少一顆才算超時） */
      if (def.kind === 'timed' && r.state === 'done' && (band || step.came !== 'no') && !step.redo && capOf(def) == null) r.over = r.stars < (late ? STAR.starFull - 1 : STAR.starFull);
      if (r.leaveCap && r.stars !== computed) r.leaveCap = false;
    }
    if (step && step.starsOverride != null && step.starsOverride !== '' && r.stars != null) { r.stars = +step.starsOverride; r.overridden = true; r.leaveCap = false; }
    r.noStar = capOf(def) === 0 && !r.overridden;
    return r;
  }

  /** 第一筆（rep 1）的資料 */
  function firstOf(draft, k) { var a = (draft && draft.steps) || []; for (var i = 0; i < a.length; i++) if (a[i].k === k && repOf(a[i]) === 1) return a[i]; return null; }

  /** 整格：各步星數、總星、滿分（給星的步數 × star_full；不含 prev、adult、rep≥2、不在當天的步驟）。 */
  /* v12.10.0：滿分＝每個給星步驟的 star_full（有 star_max 取小的）加總；晚歸模式（draft.late）只有 late=1 的步驟算滿分，
     其他步驟做了照樣給星（加進總星、不加滿分，r.extra），沒做的不算、不記忘了記 */
  function cellScore(STAR, slot, date, draft, final) {
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft), total = 0, n = 0, full = 0, per = [], late = !!(draft && draft.late);
    defs.forEach(function (d) {
      var st = firstOf(draft, d.k), r = stepStars(STAR, d, st, final, { slot: slot, date: date });
      if (late && !d.late && r.counts) { r.counts = false; r.extra = true; if (r.state === 'forgot' || r.state === 'empty') { r.state = 'empty'; r.stars = null; } else if (r.stars != null) total += r.stars; }
      per.push({ def: d, step: st, r: r });
      if (r.counts) { n++; full += fullOf(STAR, d); if (r.stars != null) total += r.stars; }
    });
    var cnt = { star: 0, skip: 0, forgot: 0, empty: 0, prev: 0, adult: 0, early: 0, running: 0 };
    per.forEach(function (x) { var s = x.r.state; if (x.r.extra && x.r.stars == null) return; if ((s === 'done' || s === 'early') && !x.r.noStar) cnt.star++; if (cnt[s] != null) cnt[s]++; });
    return { total: total, full: full, steps: n, per: per, cnt: cnt };
  }

  /** 送出用的步驟順序：起點第一；記過的照記錄先後；沒記的插回它在步驟表上前一步的後面；故事、終點固定最後。 */
  function lineOrder(STAR, slot, date, draft) {
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft), byK = {};
    defs.forEach(function (d) { byK[d.k] = d; });
    var steps = ((draft && draft.steps) || []).filter(function (s) { return byK[s.k]; });
    var anc = defs.filter(function (d) { return d.kind === 'anchor'; }), tail = defs.filter(function (d) { return d.kind === 'story' || d.kind === 'point'; });
    var mid = steps.filter(function (s) { var k = byK[s.k].kind; return k === 'timed' || k === 'untimed' || (k === 'wait' && recorded(s)); }); /* v12.10.0 等候步驟記了才寫 */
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
    if (kind === 'wait') return nm + ' ' + (step.s && step.e ? step.s + DASH + step.e + '（' + durOf(step) + '分）' : step.s ? step.s + ' 起' : '忘了記') + w; /* v12.10.0 等候：只記時刻，不給星 */
    if (kind === 'story') return nm + ' ' + (step.heard ? '有聽' : step.st === 'skip' ? '沒聽' : '忘了記');
    var pm = pauseMin(step), pz = pm > 0 && step.reasons && step.reasons.length ? ' 暫停 ' + step.reasons.join('、') : '';
    var sg = segsOf(step).map(function (g) { return g.s + DASH + g.e + '＋'; }).join(''); /* v12.10.0 補做：各段用「＋」接起來 */
    var range = step.s && step.e ? sg + step.s + DASH + step.e + (pm > 0 ? '（暫停' + pm + '分，實際' + durOf(step) + '分）' : '（' + durOf(step) + '分）') : '';
    if (repOf(step) >= 2) return nm + ' ' + (range ? range + alt + pz + w : '忘了記');
    if (step.st === 'prev') return nm + ' 前晚做好';
    if (step.st === 'adult') return nm + ' 大人代做';
    if (step.st === 'skip') return nm + ' 沒做' + ovr;
    if (step.st === 'early') return nm + ' 早醒先做 ' + r.stars + '顆' + (r.overridden ? ' 改過' : '');
    if (!r || r.state === 'forgot' || r.state === 'empty' || r.state === 'running') return nm + ' 忘了記' + ovr;
    if (kind === 'untimed' && def.deadline && step.e && step.e !== '—') return nm + ' ' + (step.s ? step.s + DASH : '') + step.e + ' ' + r.stars + '顆' + w + (r.overridden ? ' 改過' : ''); /* v12.10.0 截止型：記完成時刻 */
    if (kind === 'untimed') return nm + ' ' + r.stars + '顆' + w + (r.overridden ? ' 改過' : '');
    return nm + ' ' + range + r.stars + '顆 ' + (step.came === 'no' ? '沒來叫' : '來叫') + (step.redo ? ' 有漏補回' : '') + (step.busy ? ' 大人沒空' : '') + alt + pz + w + (r.overridden ? ' 改過' : '');
  }

  /** 新制格的步驟行：第一行「制度：v12」，之後每步一行（送出時，沒記的寫「忘了記」）。一步都沒記就只寫制度行。 */
  function cellLines(STAR, slot, date, draft) {
    var lines = [SYS_LINE];
    if (draft && draft.late) lines.push(LATE_LINE); /* v12.10.0 晚歸模式 */
    if (draft && draft.asWed && wdOf(date) !== 3) lines.push(WED_LINE); /* v12.11.0 當作週三（重開已送出的格照這一行還原） */
    var any = ((draft && draft.steps) || []).length > 0;
    if (!any) return lines;
    lineOrder(STAR, slot, date, draft).forEach(function (s) {
      var d = defOf(STAR, slot, s.k, date); if (!d) return;
      if (s._empty && draft && draft.late && !d.late) return; /* 晚歸：不算的步驟沒做就不寫 */
      var r = stepStars(STAR, d, s._empty ? null : s, true, { slot: slot, date: date });
      lines.push(stepLine(STAR, d, s._empty ? { k: s.k, rep: 1 } : s, r));
    });
    return lines;
  }

  /** 認得的步驟名稱（含別名），長的先比。v12.26.0 只認那一天有效的（parseStepLine、parseCell 也要帶日期）。 */
  function nameTable(STAR, slot, date) {
    var t = [];
    stepsOn(STAR, slot, date).forEach(function (d) { t.push([d.k, d.k]); (d.aliases || []).forEach(function (a) { t.push([a, d.k]); }); });
    return t.sort(function (a, b) { return b[0].length - a[0].length; });
  }
  /** 一行 → 步驟資料；認不得回 null（由呼叫端保留成 legacy）。 */
  function parseStepLine(STAR, slot, line, table, date) {
    var t = String(line || '').trim(); if (!t) return null;
    table = table || nameTable(STAR, slot, date);
    var hit = null;
    for (var i = 0; i < table.length; i++) { var nm = table[i][0]; if (t.indexOf(nm) === 0 && (t.length === nm.length || /^[\s（]/.test(t.slice(nm.length)))) { hit = table[i]; break; } }
    if (!hit) return null;
    var def = defOf(STAR, slot, hit[1], date), rest = t.slice(hit[0].length), m;
    var o = { k: def.k, rep: 1, s: null, e: null, came: 'yes', redo: false, busy: false, who: null, 'var': null, st: null, starsOverride: null, note: '' };
    if ((m = rest.match(/^（第(\d+)次）/))) { o.rep = +m[1]; rest = rest.slice(m[0].length); }
    rest = rest.trim();
    if ((m = rest.match(/（暫停(\d+)分，實際\d+分）/))) { o.pausedMs = +m[1] * 60000; rest = rest.replace(m[0], ' '); }
    if ((m = rest.match(/(^|\s)暫停\s+([^＠\s]+)/))) { o.reasons = m[2].split('、').filter(Boolean); rest = rest.replace(m[0], ' '); }
    var RG = /(\d{1,2}:\d{2})\s*[–\-~]\s*(\d{1,2}:\d{2})((?:\s*[＋+]\s*\d{1,2}:\d{2}\s*[–\-~]\s*\d{1,2}:\d{2})*)/;
    if ((m = rest.match(RG))) { /* v12.10.0 補做「a–b＋c–d」：最後一段是 s、e，前面的放 segs */
      var pr = [[m[1], m[2]]], mm, re2 = /(\d{1,2}:\d{2})\s*[–\-~]\s*(\d{1,2}:\d{2})/g; while ((mm = re2.exec(m[3] || ''))) pr.push([mm[1], mm[2]]);
      var last = pr.pop(); o.s = normHM(last[0]); o.e = normHM(last[1]); if (pr.length) o.segs = pr.map(function (q) { return { s: normHM(q[0]), e: normHM(q[1]) }; }); }
    else if ((m = rest.match(/^(\d{1,2}:\d{2})\s*起/)) && def.kind === 'wait') { o.s = normHM(m[1]); }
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
  function parseCell(STAR, slot, lines, date) {
    var table = nameTable(STAR, slot, date), steps = [], legacy = [], seen = {}, late = false, asWed = false;
    (lines || []).forEach(function (l) {
      var t = String(l).trim(); if (!t) return;
      if (/^制度[：:]/.test(t)) return;
      if (t === LATE_LINE) { late = true; return; }
      if (t === WED_LINE) { asWed = true; return; }
      var o = parseStepLine(STAR, slot, t, table, date);
      if (!o) { legacy.push(l); return; }
      seen[o.k] = 1;
      if (o.forgot) return;
      delete o.forgot;
      steps.push(o);
    });
    var mode = '';
    if (slot === 'N' && Object.keys(seen).length) {
      var home = stepsOn(STAR, slot, date).filter(function (d) { return d.days === 'home' && !tooLate(STAR, slot, d, { steps: steps }); });
      mode = home.length && home.every(function (d) { return !seen[d.k]; }) ? '外食' : '在家';
    }
    var out = { steps: steps, legacy: legacy, mode: mode, late: late };
    if (asWed) out.asWed = true;
    return out;
  }

  /** 這一步算「好了」：完成，或沒做、前晚做好、大人代做、早醒先做（給 after 規則與駕駛艙用）。 */
  function settled(st) { return !!st && (!!st.e || ['skip', 'prev', 'adult', 'early'].indexOf(st.st) >= 0); }
  /** v12.12.0 after 欄的名稱清單（settings-map 的 afters；沒有就把 after 用「、」拆開） */
  function aftersOf(def) { if (!def) return []; if (Array.isArray(def.afters)) return def.afters; return String(def.after || '').split(/[、,，]/).map(function (x) { return x.trim(); }).filter(Boolean); }
  /** after 規則：after 清單裡當天有、而且還沒好的步驟名稱（照清單順序；當天沒有的略過）；都好了回空陣列。 */
  function blockedAll(STAR, slot, date, draft, def) {
    var list = aftersOf(def); if (!list.length) return [];
    var day = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft);
    return list.filter(function (k) {
      if (!day.some(function (d) { return d.k === k; })) return false;
      var a = firstOf(draft, k), ad = defOf(STAR, slot, k, date);
      if (ad && ad.kind === 'wait' && a && a.s) return false; /* v12.10.0 等候步驟開始了就不擋 */
      return !settled(a);
    });
  }
  /** 還沒好的第一步名稱；都好了（或沒有 after）回 null。 */
  function blockedBy(STAR, slot, date, draft, def) { var b = blockedAll(STAR, slot, date, draft, def); return b.length ? b[0] : null; }
  /** 駕駛艙的圖卡：pick 可選、locked 要等（after）、done 已好（照記錄先後）、running 正在做。 */
  /* v12.10.0：hm 有給、晚歸模式過了 late_extra_until 就只留 late=1 的步驟；截止型被別的步驟暫停（hold）時回到可選（held 列出） */
  function kidTiles(STAR, slot, date, draft, hm) {
    var cut = lateCut(STAR, draft, hm);
    var defs = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft).filter(function (d) { return (d.kind === 'timed' || d.kind === 'untimed') && (!cut || d.late); });
    var out = { pick: [], locked: [], done: [], running: null, held: [] };
    defs.forEach(function (d) {
      var st = firstOf(draft, d.k);
      if (settled(st)) return;
      if (st && st.s && !st.e && !st.st && st.hold) { out.held.push(d.k); out.pick.push(d); return; }
      if (st && st.s && !st.e && !st.st) { out.running = d; return; }
      var b = blockedAll(STAR, slot, date, draft, d);
      if (b.length) out.locked.push({ def: d, after: b[0], afters: b }); else out.pick.push(d);
    });
    var all = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft).filter(function (d) { return d.kind === 'timed' || d.kind === 'untimed'; });
    ((draft && draft.steps) || []).forEach(function (st) {
      if (repOf(st) !== 1 || !settled(st)) return;
      var d = all.filter(function (x) { return x.k === st.k; })[0]; if (!d) return;
      out.done.push({ def: d, step: st, r: stepStars(STAR, d, st, false, { slot: slot, date: date }) });
    });
    return out;
  }
  /** v12.26.0 他在平板的暫停最長幾毫秒：meta kid_pause_nocap 列的原因（去掉表情符號比），從 kid_pause_nocap_from 那天的格起不限時（Infinity）；其他照 kid_pause_max_min */
  function kidCapMs(STAR, date, reason) { var p = STAR.kidPause || {}, w = String(reason || ''), k = w.replace(/[^\p{Script=Han}]/gu, '') || w;
    return p.nocapFrom && date >= p.nocapFrom && p.nocap.indexOf(k) >= 0 ? Infinity : (+p.maxMin || 0) * 60000; }
  /** 這一天的這一格有沒有晚歸也要做的步驟（steps late=1） */
  function hasLate(STAR, slot, date) { return stepsOn(STAR, slot, date).some(function (o) { return o.late; }); }
  var api = { stepsOn: stepsOn, bandOf: bandOf, kidCapMs: kidCapMs, hasLate: hasLate, dayListOf: dayListOf, SYS_LINE: SYS_LINE, LATE_LINE: LATE_LINE, WED_LINE: WED_LINE, recorded: recorded, capOf: capOf, fullOf: fullOf, maxOf: maxOf, dlStars: dlStars, lateCut: lateCut, segsOf: segsOf, pauseMin: pauseMin, rawDur: rawDur, exactMs: exactMs, hmOfMs: hmOfMs, fixSig: fixSig, fixedOk: fixedOk, overOf: overOf, settled: settled, blockedBy: blockedBy, blockedAll: blockedAll, aftersOf: aftersOf, kidTiles: kidTiles, setOffDays: setOffDays, leaveCapOf: leaveCapOf, leaveCapDef: leaveCapDef, pastLeave: pastLeave, leaveCut: leaveCut, WHO: WHO, isNew: isNew, daySteps: daySteps, defOf: defOf, refOf: refOf, durOf: durOf, nameOf: nameOf, repOf: repOf,
    stepStars: stepStars, cellScore: cellScore, firstOf: firstOf, lineOrder: lineOrder, stepLine: stepLine, cellLines: cellLines, parseStepLine: parseStepLine, parseCell: parseCell, hm2m: hm2m, wdOf: wdOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.STAR_ENGINE = api;
})(this);
