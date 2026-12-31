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
   v12.27.0：手機直接調步驟與時間。① 當天的調整放草稿 adj＝{ref:{步驟:分鐘}, off:[步驟], add:[步驟], leave|story|sleep:'HH:MM'|'none'}（沒有的鍵不寫；改的時刻另記 adjAt，合併用，見 sync.js），
            送出時寫成說明一行「今天調整：…」（adjLine／parseAdj）；② 長期的調整放 live.json plan＝{'M|步驟'|'N|步驟'|leave|story|sleep:[{from 日期, v 值或 null（改回設定表）, at 改的時刻}]}，
            由頁面用 setPlan 告訴引擎；值照格的日期拿（planVal），過去的格照當時的算。先後：當天 > 長期 > 設定表。
            defOf、daySteps 有給 draft 就回調整過的那一份（同一步同一種調整回同一個物件）；步驟開始時就把用的分鐘定下來（fixMin 記 rm），之後的調整不改它；離家、聽故事、熄燈的時刻一律問 goalAt。推估來不及 planOver、熄燈前要不要講 sleepCue 也在這裡。沒有任何調整時結果跟 v12.26.0 一樣。
   v12.28.0：steps days 認得放假日：holiday＝週六日與國定假日才有、school＝其他日子才有，可以跟星期幾清單一起填（兩個都要成立；def.dayKind）；哪天放假照 setOffDays，「當作週三」不影響。
            平板要不要顯示一格的圖卡 kidShows；步驟自己的歌單 songList（順序、開關）與下一首 nextSong，手機與平板共用。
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
  /* ---------- v12.27.0 長期調整（live.json plan）與當天調整（草稿 adj） ---------- */
  var PLAN = null, GOALS = ['leave', 'story', 'sleep'], ADJ_LINE = '今天調整', GOAL_LBL = { leave: '離家', story: '故事', sleep: '熄燈' };
  var REF_MIN = 1, REF_MAX = 120;
  /** 分鐘：1–120、0.5 一格；不是數字回 null */
  function normMin(v) { if (v == null || v === '' || typeof v === 'boolean' || !isFinite(+v)) return null; return Math.min(REF_MAX, Math.max(REF_MIN, Math.round(+v * 2) / 2)); }
  /** 頁面讀到 live.json 就給（null＝沒有長期調整） */
  function setPlan(p) { PLAN = p && typeof p === 'object' && Object.keys(p).length ? p : null; }
  /** 這一項在這一天的長期值：from 不晚於那天的裡面最後改的一筆；沒有、或最後一筆是改回設定表，回 null。before（毫秒）有給就不看之後才改的 */
  function planVal(key, date, plan, before) {
    var L = (plan || PLAN || {})[key], best = null; if (!date || !Array.isArray(L)) return null;
    L.forEach(function (x) { if (x && x.from <= date && !(before != null && +x.at > before) && (!best || (+x.at || 0) > (+best.at || 0) || ((+x.at || 0) === (+best.at || 0) && x.from > best.from))) best = x; });
    return best && best.v != null ? best.v : null;
  }
  /** 兩份 plan 合併：每一項按 from 聯集、同一個 from 取後改的；歷史都留著。結果跟先後無關（鍵與日期都排過），都沒有回 null */
  function mergePlan(a, b) {
    var out = {}, ks = {}; [a, b].forEach(function (p) { if (p && typeof p === 'object') Object.keys(p).forEach(function (k) { if (Array.isArray(p[k])) ks[k] = 1; }); });
    Object.keys(ks).sort().forEach(function (k) { var by = {};
      [a, b].forEach(function (p) { ((p && Array.isArray(p[k]) && p[k]) || []).forEach(function (x) { if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.from)) return; var o = { from: x.from, v: x.v == null ? null : x.v, at: +x.at || 0 }, c = by[o.from];
        if (!c || o.at > c.at || (o.at === c.at && JSON.stringify(o.v) > JSON.stringify(c.v))) by[o.from] = o; }); });
      var L = Object.keys(by).sort().map(function (d) { return by[d]; }); if (L.length) out[k] = L; });
    return Object.keys(out).length ? out : null;
  }
  /** 加一筆長期調整（回新的 plan；改的時刻至少比這一項看過的新 1） */
  function planPut(plan, key, from, v, now) { var L = (plan && plan[key]) || [], at = L.reduce(function (m, x) { return Math.max(m, (+x.at || 0) + 1); }, +now || 0), add = {}; add[key] = [{ from: from, v: v == null ? null : v, at: at }]; return mergePlan(plan, add); }
  /* 調整過的步驟設定：複本，記著原本那一份（base）；同一步同一種調整永遠回同一個物件（頁面有拿物件比對的） */
  var CLONES = new WeakMap();
  function patched(o, p) { var b = o.base || o, m = CLONES.get(b), k = JSON.stringify(p); if (!m) CLONES.set(b, m = {}); return m[k] || (m[k] = Object.assign({}, b, p, { base: b })); }
  function adjOf(draft) { return (draft && draft.adj) || null; }
  function adjHas(draft, f, k) { var a = adjOf(draft); return !!(a && Array.isArray(a[f]) && a[f].indexOf(k) >= 0); }
  /** 今天加進來的（off 停用的不能加） */
  function addedIn(draft, o) { return o.days !== 'off' && adjHas(draft, 'add', o.k); }
  /** 今天拿掉的；已經記了、開始了、在等平板開始的照算（兩台同時改，記的那一邊算數） */
  function offIn(draft, k) { if (!adjHas(draft, 'off', k)) return false; var st = firstOf(draft, k); return !(recorded(st) || (st && st.mv)); }
  /** 照長期調整換分鐘；refBy＝哪一種調整改的 */
  function planDef(slot, o, date, before) { var v = PLAN && o.kind === 'timed' ? normMin(planVal(slot + '|' + o.k, date, null, before)) : null; return v == null || v === o.ref ? o : patched(o, { ref: v, refBy: 'plan' }); }
  /** 再照當天調整換分鐘（兩版參考時間都照今天選的）；晚歸的格加進來的步驟照算（late） */
  function dayDef(o, draft) {
    var a = adjOf(draft); if (!a) return o; var v = a.ref && o.kind === 'timed' ? minOf(a.ref[o.k]) : null, p = {};
    if (o.refBy) { p.ref = o.ref; p.refBy = o.refBy; }
    if (v != null) { p.ref = v; p.refBy = 'day'; if (o.refAlt != null) p.refAlt = v; }
    if (addedIn(draft, o)) { p.added = true; p.late = true; }
    return Object.keys(p).length && (v != null || p.added) ? patched(o, p) : o;
  }
  /** 日曆與草稿裡的分鐘：大於 0 的數字照原樣（設定表可以不到 1 分） */
  function minOf(v) { return v != null && v !== '' && isFinite(+v) && +v > 0 ? +v : null; }
  /* 開始那一刻的分鐘就是這一步的分鐘：跟設定表不同才記在步驟的 rm（fixMin），沒有 rm 就是照設定表。
     開始了、記了、在等平板開始的只看它，之後才改、或晚到的調整（當天、長期都一樣）不再影響它；整步重來才照新的 */
  function started(st) { return !!st && !!(st.s || st.e || st.mv); }
  function adjDef(o, draft) {
    var st = draft && o.kind === 'timed' ? firstOf(draft, o.k) : null; if (!started(st)) return dayDef(o, draft);
    var b = o.base || o, a = adjOf(draft), v = minOf(st.rm), p = {};
    if (v != null) { p.ref = v; p.refBy = a && a.ref && +a.ref[o.k] === v ? 'day' : o.refBy === 'plan' && o.ref === v ? 'plan' : 'day'; if (o.refAlt != null) p.refAlt = v; }
    if (addedIn(draft, o)) { p.added = true; p.late = true; }
    return Object.keys(p).length ? patched(b, p) : b;
  }
  /** 開始（或補記時刻）之前叫：把現在該用的分鐘記在步驟上；跟設定表一樣就不記 */
  function fixMin(STAR, slot, date, draft, st) {
    delete st.rm; if (repOf(st) > 1) return; var o = stepsOn(STAR, slot, date).filter(function (x) { return x.k === st.k; })[0]; if (!o || o.kind !== 'timed') return;
    var v = refOf(dayDef(o, draft), st); if (v !== refOf(o.base || o, st)) st.rm = v;
  }
  /** 記過的步驟只看日曆時會是幾分：設定表＋它開始之前改的長期調整（同一分鐘算之前） */
  function histRef(slot, o, date, st) { var t = st.s || st.e, m = hm2m(normHM(t)); return refOf(planDef(slot, o.base || o, date, m == null ? null : msOf(date, t) + 59999 + (slot === 'N' && m < 300 ? 864e5 : 0)), st); }
  /** v12.27.0 這一格的目標時刻：g＝leave 早上離家、story 晚上聽故事、sleep 熄燈；沒有回 null。
      當天選的（none＝不要）> 平日的長期值 > 平日的設定表（leave_m／leave_n／sleep_n）；週末與放假日當天沒選就沒有。設定表沒填 sleep_n＝沒有熄燈這個功能 */
  function goalAt(STAR, g, date, draft) {
    var a = adjOf(draft), L = g === 'sleep' ? null : STAR.leave && STAR.leave[g === 'leave' ? 'M' : 'N'], base = g === 'sleep' ? STAR.sleepAt : L && L.at;
    if (g === 'sleep' && !base) return null;
    if (a && a[g]) return a[g] === 'none' ? null : normHM(a[g]);
    if (!date || freeDay(date)) return null;
    return normHM(planVal(g, date)) || normHM(base) || null;
  }
  /** v12.28.0 這一天放假（週六、週日或國定假日） */
  function freeDay(date) { var w = wdOf(date); return w === 0 || w === 6 || !!(OFF && OFF(date)); }
  /** v12.28.0 steps days 的 holiday／school 合不合這一天（沒填都合） */
  function kindOn(o, date) { return !o.dayKind || freeDay(date) === (o.dayKind === 'holiday'); }
  /** 晚上的 0–4 點算過了午夜（比先後用） */
  function nightMin(hm) { var m = hm2m(normHM(hm)); return m != null && m < 300 ? m + 1440 : m; }
  /** v12.26.0 這一天有效的步驟列（steps from／until，兩頭都算在內；沒填＝不限）。date 沒給＝全部（只用在找起點、故事、終點，那幾種不分版本）。v12.27.0 分鐘照那一天的長期調整 */
  function stepsOn(STAR, slot, date) { var L = STAR.steps['new'][slot].filter(function (o) { return !date || ((!o.from || date >= o.from) && (!o.until || date <= o.until)); }); return PLAN && date ? L.map(function (o) { return planDef(slot, o, date); }) : L; }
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
      v12.26.0：日期不在 from～until 的列一律不出現（記過的也不帶回來，才不會跟新的那一版並排）；arrive_by 要有 draft 才判斷，記過的留著。
      v12.27.0：draft.adj 今天加的步驟不看星期、外食、起點太晚；今天拿掉的不出現（記過的留著）。
      v12.28.0：days 的 holiday／school 照那一天放不放假，記過的照星期清單一樣留著。 */
  function daySteps(STAR, slot, date, mode, asWed, draft) {
    var w = asWed ? 3 : wdOf(date), real = wdOf(date);
    return stepsOn(STAR, slot, date).filter(function (o) { if (addedIn(draft, o)) return true; if (offIn(draft, o.k)) return false; var L = dayListOf(o), had = !!draft && recorded(firstOf(draft, o.k));
      return (had || (o.days !== 'off' && !tooLate(STAR, slot, o, draft))) && (!L || L.indexOf(real) >= 0 || had) && (had || kindOn(o, date)) && (o.days !== 'wed' || w === 3) && (o.days !== 'home' || mode !== '外食') && (o.days !== 'weekend' || w === 0 || w === 6); }).map(function (o) { return adjDef(o, draft); });
  }
  /** v12.27.0 等候步驟等哪一步（steps ends_on）；那一步今天拿掉了就當沒填，等候才會結束 */
  function endsOn(o, draft) { return o && o.endsOn && !offIn(draft, o.endsOn) ? o.endsOn : ''; }
  /** v12.27.0 這個等候步驟今天不用等了：等它的（ends_on 那一步、after 有它的）今天都拿掉了 */
  function waitIdle(STAR, slot, date, draft, o) { if (!o || o.kind !== 'wait' || !adjOf(draft)) return false; var on = daySteps(STAR, slot, date, draft.mode, draft.asWed, draft).map(function (x) { return x.k; });
    var L = stepsOn(STAR, slot, date).filter(function (x) { return x.k === o.endsOn || aftersOf(x).indexOf(o.k) >= 0; }).map(function (x) { return x.k; }); return L.some(function (k) { return offIn(draft, k); }) && !L.some(function (k) { return on.indexOf(k) >= 0; }); }
  /** v12.27.0 今天拿掉的步驟（本來有、照表上的順序），給手機畫灰格 */
  function offSteps(STAR, slot, date, draft) { var a = adjOf(draft); if (!a || !a.off || !a.off.length) return []; var on = daySteps(STAR, slot, date, draft.mode, draft.asWed, draft).map(function (o) { return o.k; });
    return daySteps(STAR, slot, date, draft.mode, draft.asWed, Object.assign({}, draft, { adj: Object.assign({}, a, { off: [] }) })).filter(function (o) { return on.indexOf(o.k) < 0; }); }
  /** v12.27.0 今天可以加進來的步驟：這一格、那一天有效、今天沒有的（停用的、今天拿掉的不列） */
  function addable(STAR, slot, date, draft) { var on = daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft).map(function (o) { return o.k; });
    return stepsOn(STAR, slot, date).filter(function (o) { return (o.kind === 'timed' || o.kind === 'untimed' || o.kind === 'wait') && o.days !== 'off' && on.indexOf(o.k) < 0 && !adjHas(draft, 'off', o.k); }); }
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
      回 {at 離家時:分, cap}；沒有回 null。v12.15.0：cap 不再當上限用，只表示有啟用（扣幾顆看 leaveCut）。
      v12.27.0：時刻照 goalAt（當天選的 > 長期 > 設定表），所以週末與放假日當天選了就套、平日當天選不要就不套；要給 draft */
  function leaveCapOf(STAR, slot, date, draft) {
    var L = STAR.leaveCap;
    if (!L || !L.cap || slot !== 'M' || !date) return null;
    if (L.from && date < L.from) return null;
    var at = goalAt(STAR, 'leave', date, draft); return at ? { at: at, cap: L.cap, floor: L.zeroFrom && date >= L.zeroFrom ? 0 : LEAVE_FLOOR } : null;
  }
  /** v12.13.0 會被離家扣星影響的步驟：計時與不計時（截止型、等候、起點終點、故事不算） */
  function leaveCapDef(def) { return !!def && (def.kind === 'timed' || def.kind === 'untimed') && !def.deadline; }
  /** v12.13.0 完成時刻（時:分）過了離家時刻：離家那一分鐘內完成仍算準時，下一分鐘起才算過（跟截止型「到了就算」的界線不同） */
  function pastLeave(lc, e) { var m = hm2m(normHM(e)); return !!lc && m != null && m > hm2m(lc.at); }  /* 1A：離家那一分鐘內完成仍算準時，下一分鐘起才算過 */
  /** v12.15.0 過了離家時刻的扣星：扣 LEAVE_MINUS 顆、最少留 LEAVE_FLOOR 顆；本來就不到兩顆（1、0）或沒有星數的不動
      v12.31.0 floor＝最少留幾顆（leaveCapOf 回的 floor；meta leave_floor0_from 那天的格起是 0，可以扣到 0 顆，只有 1 顆的也扣）；沒給照 LEAVE_FLOOR */
  var LEAVE_MINUS = 1, LEAVE_FLOOR = 1;
  function leaveCut(stars, floor) { if (stars == null) return null; var f = floor == null ? LEAVE_FLOOR : +floor; return stars > f ? Math.max(f, stars - LEAVE_MINUS) : stars; }
  /** v12.10.0 截止型步驟：照完成時刻給星（meta dl_line3 之前 star_full、dl_line2 之前 2、之後 1；到了 dl_stop（大人收起來）一律 1）
      v12.14.0 meta dl_judge＝0（dl.judge false）：不看完成時刻，一律 untimed_star */
  function dlJudge(STAR) { return !(STAR.dl && STAR.dl.judge === false); }
  function dlStars(STAR, e) { var L = STAR.dl, m = hm2m(normHM(e)); if (!L || m == null || !dlJudge(STAR)) return STAR.untimedStar; if (L.stop && m >= hm2m(L.stop)) return 1; return m < hm2m(L.line3) ? STAR.starFull : m < hm2m(L.line2) ? 2 : 1; }
  /** v12.10.0 晚歸模式過了 late_extra_until（HH:MM）：駕駛艙只顯示 late=1 的步驟 */
  function lateCut(STAR, draft, hm) { return !!(draft && draft.late && STAR.lateExtraUntil && hm && hm >= STAR.lateExtraUntil); }
  /** 這一步在這一天的設定（v12.26.0 要帶格的日期；那天沒有這一步回 null）。v12.27.0 draft 有給就照那一格的當天調整 */
  function defOf(STAR, slot, k, date, draft) { var a = stepsOn(STAR, slot, date); for (var i = 0; i < a.length; i++) if (a[i].k === k) return adjDef(a[i], draft); return null; }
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
   * v12.26.0 at 一定要給：date 決定分級給星，slot 決定離家規則（只給 date＝還不算離家扣星），v12.27.0 draft＝那一格的草稿（離家時刻照當天調整）；r.noStar＝這一步本來就不給星（star_max 0，沒有被大人改過星數）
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
    var lc = at && r.state === 'done' && leaveCapDef(def) ? leaveCapOf(STAR, at.slot, at.date, at.draft) : null, late = !!(lc && step && pastLeave(lc, step.e));
    if (late) { var cut = leaveCut(r.stars, lc.floor); if (cut !== r.stars) { r.stars = cut; r.leaveCap = true; } }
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
      var st = firstOf(draft, d.k), r = stepStars(STAR, d, st, final, { slot: slot, date: date, draft: draft });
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
    var al = adjLine(STAR, slot, date, draft); if (al) lines.push(al); /* v12.27.0 今天調整 */
    var any = ((draft && draft.steps) || []).length > 0;
    if (!any) return lines;
    lineOrder(STAR, slot, date, draft).forEach(function (s) {
      var d = defOf(STAR, slot, s.k, date, draft); if (!d) return;
      if (s._empty && draft && draft.late && !d.late) return; /* 晚歸：不算的步驟沒做就不寫 */
      var r = stepStars(STAR, d, s._empty ? null : s, true, { slot: slot, date: date, draft: draft });
      lines.push(stepLine(STAR, d, s._empty ? { k: s.k, rep: 1 } : s, r));
    });
    return lines;
  }

  /** v12.27.0 當天調整寫成一行：「今天調整：時間 甲 12 分、乙 7.5 分｜不要 丙｜加 丁｜離家 8:10｜故事 不選」；沒有調整回空字串。
      拿掉或加的步驟跟在家／外食有關時多寫一段「晚餐 在家／外食」（讀回時不能再用有沒有那幾步來猜） */
  function adjLine(STAR, slot, date, draft) {
    var a = adjOf(draft) || {}, p = [], R = {}; Object.keys(a.ref || {}).forEach(function (k) { var v = minOf(a.ref[k]); if (v != null) R[k] = v; });
    /* 開始過的步驟寫真的用的分鐘：跟設定表加長期歷史算出來的不同才寫（晚到的調整沒有用到，不寫） */
    if (draft && draft.steps && draft.steps.length) stepsOn(STAR, slot, date).forEach(function (o) { var st = o.kind === 'timed' ? firstOf(draft, o.k) : null; if (!st || !(st.s || st.e)) return; var u = refOf(adjDef(o, draft), st); if (u !== histRef(slot, o, date, st)) R[o.k] = u; else delete R[o.k]; });
    var ks = Object.keys(R); if (ks.length) p.push('時間 ' + ks.map(function (k) { return k + ' ' + R[k] + ' 分'; }).join('、'));
    if (a.off && a.off.length) p.push('不要 ' + a.off.join('、')); if (a.add && a.add.length) p.push('加 ' + a.add.join('、'));
    GOALS.forEach(function (g) { if (a[g]) p.push(GOAL_LBL[g] + ' ' + (a[g] === 'none' ? '不選' : a[g])); });
    if (slot === 'N' && stepsOn(STAR, slot, date).some(function (o) { return o.days === 'home' && (adjHas(draft, 'off', o.k) || adjHas(draft, 'add', o.k)); })) p.push('晚餐 ' + (draft.mode === '外食' ? '外食' : '在家'));
    return p.length ? ADJ_LINE + '：' + p.join('｜') : '';
  }
  /** 讀回那一行：{adj, mode}；不是這一行回 null。步驟名稱照那一天的名稱表換成現在的名字（別名），不認得的照原文留著 */
  function parseAdj(STAR, slot, line, date) {
    var m = String(line || '').trim().match(/^今天調整[：:]\s*(.*)$/); if (!m) return null;
    var tb = {}, a = {}, mode = ''; nameTable(STAR, slot, date).forEach(function (t) { tb[t[0]] = t[1]; });
    var nm = function (x) { return tb[x] || x; }, list = function (t) { return t.split('、').map(function (x) { return x.trim(); }).filter(Boolean); };
    m[1].split('｜').forEach(function (seg) { seg = seg.trim(); var q = seg.match(/^(時間|不要|加|離家|故事|熄燈|晚餐)\s+(.+)$/); if (!q) return;
      if (q[1] === '時間') list(q[2]).forEach(function (x) { var y = x.match(/^(.*\S)\s+(\d+(?:\.\d+)?)\s*分$/), v = y ? minOf(y[2]) : null; if (v != null) (a.ref = a.ref || {})[nm(y[1])] = v; });
      else if (q[1] === '不要') a.off = list(q[2]).map(nm);
      else if (q[1] === '加') a.add = list(q[2]).map(nm);
      else if (q[1] === '晚餐') mode = q[2] === '外食' ? '外食' : '在家';
      else GOALS.forEach(function (g) { if (GOAL_LBL[g] === q[1]) { var v = q[2] === '不選' ? 'none' : normHM(q[2]); if (v) a[g] = v; } }); });
    return { adj: Object.keys(a).length ? a : null, mode: mode };
  }
  /** v12.27.0 還沒做的計時步驟參考分鐘合計（拿掉的、等候、不計時不算；晚歸只算晚歸也要做的）＋正在計時那一步剩下的（最少 0）。回 {min, n 幾步} */
  function planLeft(STAR, slot, date, draft, now) {
    var sum = 0, n = 0; daySteps(STAR, slot, date, draft && draft.mode, draft && draft.asWed, draft).forEach(function (d) {
      if (d.kind !== 'timed' || (draft && draft.late && !d.late)) return; var st = firstOf(draft, d.k), ref = refOf(d, st); if (settled(st) || ref == null) return; n++;
      if (st && st.s && st.sAt) { var el = (+st.pausedAt || now) - st.sAt - (+st.pausedMs || 0); segsOf(st).forEach(function (g) { el += isNum(g.sAt) && isNum(g.eAt) ? g.eAt - g.sAt : span(g.s, g.e) * 60000; }); sum += Math.max(0, ref - Math.max(0, el) / 60000); }
      else sum += ref; });
    return { min: sum, n: n };
  }
  /** v12.29.1 今晚的故事：'skip' 記了沒聽、'heard' 記了有聽、'gone' 到了聽故事時刻或熄燈時刻還沒記（v12.29.2 起看先到的那個；只管平板還提不提故事）、'' 還沒到。早上都是 '' */
  function storyState(STAR, slot, date, draft, now) {
    if (slot !== 'N') return '';
    var ks = stepsOn(STAR, 'N', date).filter(function (o) { return o.kind === 'story' && o.days !== 'off'; }), rec = '';
    ks.forEach(function (o) { var st = firstOf(draft || { steps: [] }, o.k); if (st && st.heard) rec = 'heard'; else if (st && st.st === 'skip' && !rec) rec = 'skip'; });
    if (rec) return rec;
    return ['story', 'sleep'].some(function (g) { var at = goalAt(STAR, g, date, draft); return !!at && now >= msOf(date, at) + (hm2m(at) < 300 ? 864e5 : 0); }) ? 'gone' : '';
  }
  /** v12.27.0 照參考時間做下去會超過目標時刻（早上離家／晚上聽故事）幾分：無條件進位；沒有目標、沒有還沒做的計時步驟、來得及都是 0 */
  function planOver(STAR, slot, date, draft, now) {
    var at = goalAt(STAR, slot === 'M' ? 'leave' : storyState(STAR, slot, date, draft, 0) === 'skip' ? 'sleep' : 'story', date, draft); if (!at) return 0; var L = planLeft(STAR, slot, date, draft, now); if (!L.n) return 0;
    return Math.max(0, Math.ceil((now + L.min * 60000 - msOf(date, at)) / 60000 - 1e-6));
  }
  /** v12.27.0 手機這一刻要不要唸「會超過」：這一格還沒唸過，而且超過的分鐘到了 meta overplan_say_min（沒填 1）。還沒到就不算唸過，到了那一刻才唸 */
  function overSay(STAR, over, said) { return !said && over > 0 && over >= (STAR.overSayMin || 1); }
  /** 台北那一天的時:分 → 毫秒 */
  function msOf(date, hm) { return Date.parse(date + 'T' + normHM(hm) + ':00+08:00'); }
  /** v12.27.0 平板熄燈前要不要講：now 在熄燈前 soonMin 分的那一分鐘回 'soon'、到點的那一分鐘回 'now'，其他回 null。
      條件：那一格開過（有 draft，送出後給最後看到的那一份）、終點還沒記、沒有步驟在計時或等候（busy）、沒有還沒做的步驟 */
  function sleepCue(STAR, date, draft, now, busy, soonMin) {
    var at = draft && !busy ? goalAt(STAR, 'sleep', date, draft) : null; if (!at) return null;
    var t = msOf(date, at), sm = (soonMin == null ? 5 : soonMin) * 60000, w = now >= t && now < t + 60000 ? 'now' : now >= t - sm && now < t - sm + 60000 ? 'soon' : null; if (!w) return null;
    var day = daySteps(STAR, 'N', date, draft.mode, draft.asWed, draft);
    if (day.some(function (d) { var st = firstOf(draft, d.k); if (d.kind === 'point') return !!st && !!(st.e || st.s || st.st); if (d.kind === 'wait') return !!st && !!st.s && !st.e && !st.st;
      return (d.kind === 'timed' || d.kind === 'untimed') && (!draft.late || d.late) && !settled(st); })) return null;
    return w;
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
    var table = nameTable(STAR, slot, date), steps = [], legacy = [], seen = {}, late = false, asWed = false, adj = null;
    (lines || []).forEach(function (l) {
      var t = String(l).trim(); if (!t) return;
      if (/^制度[：:]/.test(t)) return;
      if (t === LATE_LINE) { late = true; return; }
      if (t === WED_LINE) { asWed = true; return; }
      var pa = parseAdj(STAR, slot, t, date); if (pa) { adj = pa; return; } /* v12.27.0 今天調整 */
      var o = parseStepLine(STAR, slot, t, table, date);
      if (!o) { legacy.push(l); return; }
      seen[o.k] = 1;
      if (o.forgot) return;
      delete o.forgot;
      steps.push(o);
    });
    /* v12.27.0 每一步當時用的分鐘（同 fixMin）：說明有寫照說明，沒寫照設定表加當時的長期歷史 */
    var ar = (adj && adj.adj && adj.adj.ref) || {}; if (PLAN || Object.keys(ar).length) stepsOn(STAR, slot, date).forEach(function (o) { var st = o.kind === 'timed' ? firstOf({ steps: steps }, o.k) : null; if (!st || !(st.s || st.e)) return; var v = minOf(ar[o.k]); if (v == null) v = histRef(slot, o, date, st); if (v !== refOf(o.base || o, st)) st.rm = v; });
    var mode = '';
    if (slot === 'N' && Object.keys(seen).length) {
      var home = stepsOn(STAR, slot, date).filter(function (d) { return d.days === 'home' && !tooLate(STAR, slot, d, { steps: steps }); });
      mode = home.length && home.every(function (d) { return !seen[d.k]; }) ? '外食' : '在家';
    }
    var out = { steps: steps, legacy: legacy, mode: adj && adj.mode ? adj.mode : mode, late: late };
    if (asWed) out.asWed = true; if (adj && adj.adj) out.adj = adj.adj;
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
      out.done.push({ def: d, step: st, r: stepStars(STAR, d, st, false, { slot: slot, date: date, draft: draft }) });
    });
    return out;
  }
  /** v12.28.0 平板現在要不要顯示這一格的圖卡。sent＝這一格今天送出的毫秒（沒送出過 0）、nightSent＝今天晚上那格已經送出、run＝這一格正有步驟在平板上計時。
      送出後比草稿新、或晚上已經送出了的早上那格：不顯示。
      送出過的（大人又打開來改）：正在計時、或還有可以做的而且大人 KID_IDLE_MIN 分鐘內動過，才顯示。沒送出過的：還有可以做的就一直顯示，都做完了 KID_IDLE_MIN 分鐘沒有動作才收起來 */
  var KID_IDLE_MIN = 10;
  function kidShows(STAR, slot, date, draft, now, hm, sent, nightSent, run) {
    var at = +(draft.at || draft.seedAt) || 0; if ((sent && sent >= at) || (slot === 'M' && nightSent)) return false;
    var t = kidTiles(STAR, slot, date, draft, hm); var todo = t.pick.length + t.locked.length > 0, fresh = now - at < KID_IDLE_MIN * 60000; return !!run || (sent ? todo && fresh : todo || fresh);
  }
  /** v12.26.0 他在平板的暫停最長幾毫秒：meta kid_pause_nocap 列的原因（去掉表情符號比），從 kid_pause_nocap_from 那天的格起不限時（Infinity）；其他照 kid_pause_max_min */
  function kidCapMs(STAR, date, reason) { var p = STAR.kidPause || {}, w = String(reason || ''), k = w.replace(/[^\p{Script=Han}]/gu, '') || w;
    return p.nocapFrom && date >= p.nocapFrom && p.nocap.indexOf(k) >= 0 ? Infinity : (+p.maxMin || 0) * 60000; }
  /** v12.31.0 不限時的暫停改成「會問一句」：meta kid_pause_ask_min、kid_pause_ask_from 都填了，那天的格起，
      暫停滿 askMs 提醒一次，再過 waitMs 大人沒有按「繼續暫停」就接著計時。不適用回 null（照 kidCapMs） */
  function kidAsk(STAR, date, reason) { var p = STAR.kidPause || {};
    if (!p.askFrom || !(date >= p.askFrom) || !(+p.askMin > 0) || kidCapMs(STAR, date, reason) !== Infinity) return null;
    return { askMs: +p.askMin * 60000, waitMs: (+p.waitMin || 0) * 60000 }; }
  /** v12.31.0 這一段暫停最晚停到哪一刻（毫秒；不限時＝Infinity）：k＝{id, s 開始毫秒, reason}；
      kpx＝大人按「繼續暫停」記下的 {id, until}（同一段才算） */
  function kidEndMs(STAR, date, k, kpx) { var a = kidAsk(STAR, date, k.reason);
    if (!a) return +k.s + kidCapMs(STAR, date, k.reason);
    return kpx && kpx.id === k.id && +kpx.until > 0 ? +kpx.until : +k.s + a.askMs + a.waitMs; }
  /** v12.28.0 步驟的歌單：內建的（steps music 的代碼，照填的順序）在前、上傳的（ups＝[{id, createdTime, …}]）接在後面；
      conf＝live.json bgm['s|M或N|步驟']＝{order:[歌的 id], off:[關掉的內建歌]}，沒排過的照原順序接在排過的後面。
      回 [{id, key 帶上傳時間（同一格換過歌認得是新的）, up 上傳的那筆或 null, off 關掉了}] */
  function songList(def, ups, conf) {
    var c = conf && typeof conf === 'object' ? conf : {}, od = Array.isArray(c.order) ? c.order : [], no = Array.isArray(c.off) ? c.off : [], at = function (x) { var i = od.indexOf(x.id); return i < 0 ? od.length : i; };
    var L = ((def && def.songs) || []).map(function (k) { return { id: k, key: k, up: null, off: no.indexOf(k) >= 0 }; }).concat((ups || []).map(function (u) { return { id: u.id, key: u.id + '@' + (u.createdTime || ''), up: u, off: false }; }));
    return L.map(function (x, i) { return [at(x), i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (q) { return q[2]; });
  }
  /** v12.28.0 接在 last 後面的下一首（keys 照順序，放到最後再從頭）；ok(key) 回 false 的跳過，都不行回 '' */
  function nextSong(keys, last, ok) { var n = keys.length, at = keys.indexOf(last); for (var i = 1; i <= n; i++) { var k = keys[(at + i) % n]; if (!ok || ok(k)) return k; } return ''; }
  /** 這一天的這一格有沒有晚歸也要做的步驟（steps late=1） */
  function hasLate(STAR, slot, date) { return stepsOn(STAR, slot, date).some(function (o) { return o.late; }); }
  var api = { freeDay: freeDay, kindOn: kindOn, songList: songList, nextSong: nextSong, setPlan: setPlan, planVal: planVal, mergePlan: mergePlan, planPut: planPut, normMin: normMin, goalAt: goalAt, storyState: storyState, nightMin: nightMin, msOf: msOf, offSteps: offSteps, waitIdle: waitIdle, started: started, fixMin: fixMin, endsOn: endsOn, addable: addable, adjHas: adjHas, addedIn: addedIn, adjLine: adjLine, parseAdj: parseAdj, planLeft: planLeft, planOver: planOver, overSay: overSay, sleepCue: sleepCue, ADJ_LINE: ADJ_LINE,
    stepsOn: stepsOn, bandOf: bandOf, kidCapMs: kidCapMs, kidAsk: kidAsk, kidEndMs: kidEndMs, hasLate: hasLate, dayListOf: dayListOf, SYS_LINE: SYS_LINE, LATE_LINE: LATE_LINE, WED_LINE: WED_LINE, recorded: recorded, capOf: capOf, fullOf: fullOf, maxOf: maxOf, dlStars: dlStars, lateCut: lateCut, segsOf: segsOf, pauseMin: pauseMin, rawDur: rawDur, exactMs: exactMs, hmOfMs: hmOfMs, fixSig: fixSig, fixedOk: fixedOk, overOf: overOf, settled: settled, blockedBy: blockedBy, blockedAll: blockedAll, aftersOf: aftersOf, kidTiles: kidTiles, kidShows: kidShows, setOffDays: setOffDays, leaveCapOf: leaveCapOf, leaveCapDef: leaveCapDef, pastLeave: pastLeave, leaveCut: leaveCut, WHO: WHO, isNew: isNew, daySteps: daySteps, defOf: defOf, refOf: refOf, durOf: durOf, nameOf: nameOf, repOf: repOf,
    stepStars: stepStars, cellScore: cellScore, firstOf: firstOf, lineOrder: lineOrder, stepLine: stepLine, cellLines: cellLines, parseStepLine: parseStepLine, parseCell: parseCell, hm2m: hm2m, wdOf: wdOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.STAR_ENGINE = api;
})(this);
