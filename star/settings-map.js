// 星星管理室：把設定試算表各分頁的列（rowsToObjects 的結果）整理成 STAR 物件。
// 純函式、不碰畫面與網路，可在 node 測試。缺鍵或格式錯一律丟出 SettingsMapError，列出全部問題，不默默用預設值。
// 程式碼不含任何家庭資料：名字、日曆、步驟、價目、提醒文字與家規時刻全部來自擁有者私人的設定試算表。

export const VERSION = '12.31.0';
export const SPEC_VERSION = '1.50';
export const TABS = ['steps', 'prices', 'library', 'old_prices', 'situations', 'texts'];
export const TIERS = ['home', 'half', 'day'];
export const KINDS = { new: ['anchor', 'point', 'story', 'timed', 'untimed', 'wait'], old: ['anchor', 'point', 'story', 'step', 'legacy'] };
export const TEXT_KEYS = ['voice_start', 'voice_start_untimed', 'voice_half', 'voice_ref', 'tablet_idle', 'tablet_done', 'reminder_slot', 'reminder_settle', 'note_placeholder',
  // v12.2：暫停、駕駛艙語音與選步驟
  'pause_reasons', 'voice_pause', 'voice_resume', 'voice_done', 'voice_slot_done', 'kid_pick_hint', 'kid_picked', 'kid_wait_title'];
// v12.4.0：駕駛艙畫面會顯示的 texts，zhuyin 欄要填（一個中文字一個音節、空白分隔，{變數} 不算）；缺的列在 zyMissing，大人頁提醒，不擋載入
// kid_pause_reasons（選填，v12.4.1）：他自己暫停能選的原因（「、」分隔，可帶表情符號）
// kid_leave_cap（選填，v12.13.0）：早上過了離家時刻、計時畫面的「最多 {n} 顆星」那一行（沒填用內建通用說法）
// v12.14.0（選填）：label_today_old＝今天還沒到 effective_date 時管理室今天卡片上面的小標（{md}＝生效日 M/D，沒填用內建通用說法）；
// voice_story_rule＝晚上故事步驟記了有聽時平板講的一句（空白＝不講）
// kid_now_stars（選填，v12.26.0）：分級給星的日期，計時畫面「現在完成 {n} 顆星」那一行（沒填用內建通用說法）。
//   語音 voice_over_zero_m／voice_over_zero_n（現在完成是 0 顆時的鼓勵，早上／晚上）、voice_done_nostar（不給星的步驟完成時）也是選填
// v12.27.0（選填，沒填用內建通用說法）：voice_sleep_soon、voice_sleep_now＝平板熄燈前 5 分鐘與到點各唸一次（可用 {min}）；
//   mgr_adj_forever＝手機長期改時間時的提醒；mgr_voice_overplan＝手機推估來不及時唸的一句（可用 {min}）
//   meta overplan_say_min（選填，1 以上的整數，沒填＝1）＝會超過幾分以上手機才唸那一句；畫面變色與「會超過 N 分」照舊從 1 分起
// v12.29.1（選填，沒填用內建通用說法）：voice_sleep_late＝晚上不再提故事（v12.29.2 到了聽故事時刻，或記了沒聽）、還有沒好的步驟時每分鐘一句（可用 {n}）；voice_over_zero_sleep＝那時正在做的步驟已經 0 顆（可用 {step}）
// v12.29.0（選填，沒填就不顯示／不唸那一句，沒有內建說法）：kid_wear_today、kid_wear_tomorrow＝標了 wear 的步驟，計時畫面衣服上面那一行（可用 {lo}、{hi}）；
//   voice_wear_today、voice_wear_tomorrow、voice_wear_changed＝選到或開始那一步時唸的（可用 {lo}、{hi}、{say}）；衣服對照表在 wear 分頁，見 wear.js
// v12.31.0（選填，沒填用內建通用說法）：voice_kp_ask＝暫停滿 kid_pause_ask_min 分時平板唸一次（可用 {reason}、{step}）；mgr_voice_kpask＝同一刻手機唸的（可用 {step}）
// v12.30.0（選填，沒填用內建通用說法）：voice_cd_start、voice_cd_warn、voice_cd_stop＝倒數型步驟開始、剩幾分、時間到各唸一次（可用 {step}、{min}）
export const KID_TEXT_KEYS = ['kid_wait_title', 'tablet_idle', 'kid_pick_hint', 'kid_picked', 'pause_reasons', 'kid_pause_reasons', 'kid_leave_cap', 'kid_now_stars',
  'kid_wear_today', 'kid_wear_tomorrow'];
// v12.16.0（選填）：news_1–news_3＝等候步驟（steps news=1）時駕駛艙輪流顯示的新聞，每則一句話（text 欄；zhuyin 欄一字一音節）；
// news_1_art–news_3_art＝那一則的插圖（text 欄放 SVG 原始碼，同 steps art 只當 data: 圖片顯示）
export const NEWS_KEYS = ['news_1', 'news_2', 'news_3'];
// v12.18.0（選填）：駕駛艙週六結算畫面上的字（沒填用 tablet.js 內建的字與注音）；有填時 zhuyin 欄要對得上，對不上列進 zyMissing。
//   語音（settle_voice_*）不顯示、不用注音，也是選填。
export const SETTLE_TEXT_KEYS = ['settle_title', 'settle_go', 'settle_my_goal', 'settle_have', 'settle_left', 'settle_can', 'settle_ask', 'settle_btn_redeem', 'settle_btn_keep',
  'settle_btn_change', 'settle_sent', 'settle_wait_confirm', 'settle_saved', 'settle_done', 'settle_next', 'settle_nogoal', 'settle_pick_one', 'settle_noshelf', 'settle_noshelf_sub',
  'settle_pick_title', 'settle_pick_ok', 'settle_back', 'settle_cur_goal', 'settle_tier_empty', 'settle_this_week', 'settle_last_week', 'settle_cx', 'settle_ready'];
const HAN = /\p{Script=Han}/u;
/** 中文字數（{變數} 不算） */
export function hanCount(t) { return Array.from(String(t ?? '').replace(/\{\w+\}/g, '')).filter(c => HAN.test(c)).length; }
const sylCount = z => { const t = String(z ?? '').trim(); return t ? t.split(/\s+/).length : 0; };

export class SettingsMapError extends Error {
  constructor(problems) { super('星星管理室設定試算表缺少或寫錯：' + problems.join('；')); this.name = 'SettingsMapError'; this.problems = problems; }
}

const toBool = v => /^(true|yes|y|1|是|v|✓)$/i.test(String(v ?? '').trim());
const split = v => String(v ?? '').split(/[、,，]/).map(s => s.trim()).filter(Boolean);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 'H:MM' 或 'HH:MM' → 'HH:MM'；格式不對回 null。 */
export function normTime(s) {
  const m = String(s ?? '').trim().match(/^(\d{1,2})[:：](\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return String(+m[1]).padStart(2, '0') + ':' + m[2];
}
function validDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

/** 文字範本代換：{step}{min}{stars}{kid}{md}{slotname}{tag}{url} 等，沒給的鍵原樣留著。 */
export function fillText(tpl, vars) {
  return String(tpl ?? '').replace(/\{(\w+)\}/g, (all, k) => (vars && vars[k] != null ? String(vars[k]) : all));
}

const META_DATES = ['since', 'effective_date', 'new_ledger_start', 'first_settle', 'flow_time_since', 'old_wed_new', 'old_ledger_until'];
const META_TIMES = ['due_m', 'due_n', 'settle_at', 'open_m', 'open_n', 'old_line3', 'old_line2', 'old_wed_line3', 'old_wed_line2'];
const META_NUMS = ['old_ledger_carry', 'star_full', 'untimed_star', 'early_star', 'over_tolerance_min', 'screen_per_week', 'max_items_per_settle', 'shelf_per_tier', 'old_target_home', 'old_target_out', 'old_over2', 'old_slot_full', 'tablet_poll_sec',
  // v12.4.1（選填）：他自己在駕駛艙暫停，最長幾分（時間到自動繼續）、每一步幾次；沒填或 0＝不開放
  'kid_pause_max_min', 'kid_pause_per_step'];
const META_TEXT = ['timezone', 'kid_name', 'kid_calendar_id', 'kid_calendar_label', 'holiday_calendar_id', 'spec_doc_id', 'url_dashboard', 'url_schedule', 'url_self', 'report_project'];
// 可以留白或沒有的鍵（rehearsal_days 留白＝沒有演練日；price_tag 留白＝不顯示標記；library_owner 沒有＝誰都不能建立兌換庫）
// old_ledger_until（v12.7，選填）：新帳本開始後，舊星用舊價目留到這一天；沒填＝舊星在新帳本開始時結束
const META_OPTIONAL = ['rehearsal_days', 'price_tag', 'library_owner', 'kid_pause_max_min', 'kid_pause_per_step', 'old_ledger_until'];
export const META_KEYS = [...META_TEXT, ...META_DATES, ...META_TIMES, ...META_NUMS, ...META_OPTIONAL];

/** v12.8.0 guide 欄：「段名 分鐘|段名 分鐘」→ [{name, min, ms}]；格式不對回 null。
    v12.11.0：段長也可以直接寫秒，數字後面加 s 或「秒」（例「段名 20s」「段名 20秒」），ms 是整數毫秒、沒有小數分鐘的誤差；
    只寫數字（或加「分」）照舊是分鐘。段名可以是整句話（中間有空白也可以），最後一個空白後面的數字才是段長。
    v12.14.0：段名整個用方括號包起來是倒數段（例「[5、4、3、2、1] 5s」）：cd＝括號裡的字，駕駛艙從這段開始每秒唸一個（「、」「，」分段，同搬平板的倒數），不唸段名。 */
export function parseGuide(t) {
  const segs = String(t ?? '').split(/[|｜]/).map(x => x.trim()).filter(Boolean);
  if (!segs.length) return null;
  const out = [];
  for (const x of segs) {
    const m = x.match(/^(.+?)[\s\u3000]+(\d+(?:\.\d+)?)\s*(s|S|秒|分|分鐘)?$/);
    if (!m || !(+m[2] > 0) || !m[1].trim()) return null;
    const sec = m[3] === 's' || m[3] === 'S' || m[3] === '秒';
    const o = sec ? { name: m[1].trim(), min: +m[2] / 60, ms: Math.round(+m[2] * 1000) } : { name: m[1].trim(), min: +m[2], ms: +m[2] * 60000 };
    const cd = o.name.match(/^[\[［](.*[^\s\u3000].*)[\]］]$/); if (cd) { o.name = cd[1].trim(); o.cd = o.name; }
    out.push(o);
  }
  return out;
}

/** v12.17.0 steps days 的星期幾清單：「1,2,3,4」（0＝週日…6＝週六；半形逗號、全形逗號、頓號、空白都可分隔）→ 排好的數字陣列；不是清單回 null */
export function parseDayList(t) {
  const parts = String(t || '').trim().split(/[,，、\s]+/).filter(Boolean);
  if (!parts.length || !parts.every(x => /^[0-6]$/.test(x))) return null;
  return parts.map(Number).filter((n, i, a) => a.indexOf(n) === i).sort((a, b) => a - b);
}

/** v12.28.0 steps days 的放假日：holiday＝週六日與國定假日才有、school＝其他日子才有；可以跟星期幾清單一起填（例 1,2,3,4,school，兩個都要成立）
    → {kind, list（沒填清單＝null）}；沒有這兩個字、兩個都寫、重複或夾了別的字回 null */
export function parseDayKind(t) {
  const parts = String(t || '').trim().split(/[,，、\s]+/).filter(Boolean), w = parts.filter(x => x === 'holiday' || x === 'school'), rest = parts.filter(x => w.indexOf(x) < 0);
  if (w.length !== 1) return null; const list = rest.length ? parseDayList(rest.join(',')) : null;
  return rest.length && !list ? null : { kind: w[0], list };
}
/** v12.28.0 內建的步驟歌（steps music 的代碼 → 手機上顯示的歌名；檔案在 ../cockpit/a/music/<代碼>.mp3） */
export const STEP_SONGS = { w1: '泡泡圓舞曲', w2: '小鯨魚散步', w3: '星光水面' };

function mapStep(r, P) {
  const mode = String(r.mode || '').trim(), slot = String(r.slot || '').trim().toUpperCase(), kind = String(r.kind || '').trim();
  const where = `steps 分頁 ${mode || '?'}/${slot || '?'} 第 ${r.order || '?'} 列「${r.name || ''}」`;
  if (mode !== 'new' && mode !== 'old') { P.push(`${where} mode 要是 new 或 old`); return null; }
  if (slot !== 'M' && slot !== 'N') { P.push(`${where} slot 要是 M 或 N`); return null; }
  if (!r.name) { P.push(`${where} 沒有 name`); return null; }
  if (KINDS[mode].indexOf(kind) < 0) { P.push(`${where} kind「${kind}」不認得（${mode} 只能是 ${KINDS[mode].join('/')}）`); return null; }
  const num = (v, label, need) => {
    const t = String(v ?? '').trim();
    if (!t) { if (need) P.push(`${where} 缺 ${label}`); return null; }
    if (!/^\d+(\.\d+)?$/.test(t)) { P.push(`${where} ${label}「${t}」不是數字`); return null; }
    return +t;
  };
  const order = num(r.order, 'order', true);
  const days = String(r.days || '').trim();
  // v12.6.0：weekend＝只在週六日出現；v12.10.0：off＝新制停用（不出現在管理室、駕駛艙、滿分與漏記；舊紀錄照常顯示）
  // v12.17.0：也可以填星期幾清單（0＝週日…6＝週六，半形逗號、全形逗號、頓號或空白分隔，例如 1,2,3,4）：只在清單裡的星期出現（照真正的星期，不看當作週三）
  // v12.28.0：holiday＝放假日（週六日與國定假日）才有、school＝其他日子才有，可以跟星期幾清單一起填；dayKind＝這兩個字或空字串
  const dk = parseDayKind(days), dayList = dk ? dk.list : parseDayList(days), dayKind = dk ? dk.kind : '';
  if (days && days !== 'wed' && days !== 'home' && days !== 'weekend' && days !== 'off' && !dk && !dayList) P.push(`${where} days「${days}」只能留白、wed、home、weekend、off、holiday、school，或星期幾清單（0–6，例如 1,2,3,4；可以加 holiday 或 school）`);
  else if (dayKind && (mode !== 'new' || kind === 'anchor')) P.push(`${where} days 的 holiday、school 只能用在新制、起點以外的步驟`);
  else if (days === 'off' && kind === 'anchor') P.push(`${where} 起點（anchor）不能 days=off`);
  else if (dayList && kind === 'anchor') P.push(`${where} 起點（anchor）不能填星期幾清單`);
  const o = {
    mode, slot, order: order == null ? 0 : order, k: String(r.name).trim(), kind,
    ref: num(r.ref_min, 'ref_min', mode === 'new' && kind === 'timed'),
    refLabel: String(r.ref_label || '').trim(),
    refAlt: num(r.ref_alt_min, 'ref_alt_min', false),
    refAltLabel: String(r.ref_alt_label || '').trim(),
    days, dayList, dayKind, prevNight: toBool(r.prev_night), hint: String(r.hint || '').trim(),
    oldSkipMin: num(r.old_skip_min, 'old_skip_min', false),
    aliases: split(r.aliases).filter(a => a !== String(r.name).trim()),
    // v12.2（選填）：駕駛艙圖卡的圖示；after＝要等這一步做完（或沒做、前晚做好、大人代做、早醒先做）才輪到
    icon: String(r.icon || '').trim(), after: String(r.after || '').trim(),
    // v12.12.0：after 可以填兩個以上（「、」分隔），afters＝名稱清單；全部都好了才輪到（當天沒有的那幾步不擋）
    afters: split(r.after),
    // v12.3（選填）：art＝駕駛艙插圖的 SVG 原始碼（只當 data: 圖片顯示，不插進頁面）；zhuyin＝每個字一個音節、空白分隔
    art: String(r.art || '').trim(), zhuyin: String(r.zhuyin || '').trim().replace(/\s+/g, ' '),
    // v12.4.1（選填）：art_hue＝把插圖裡粉紅、紫的部分換成這個色相（0–1，例如 0.6 藍），形狀與明暗不變；空的不換
    artHue: /^(0(\.\d+)?|1(\.0+)?)$/.test(String(r.art_hue ?? '').trim()) ? +String(r.art_hue).trim() : null,
    // v12.5.0（選填）：checks＝驗收項目（「、」分隔）；手機頁面全部打勾才按得下完成
    checks: split(r.checks),
    // v12.8.0（選填）：music＝這一步計時時放哪一首背景音樂（1 或 2，留白＝計時畫面照舊不放）；
    // guide＝分段語音引導，「段名 分鐘|段名 分鐘|…」（分鐘可帶小數，例如 0.5；v12.11.0 也可寫秒，例如 20s），計時到每段開始時唸段名；留白＝不引導
    // v12.28.0：music 也可以列內建歌的代碼（STEP_SONGS），用逗號分開、放的順序照填的；最多再加一個 1 或 2＝都放不出來時的退路（例 2,w1,w2）。songs＝代碼清單
    music: null, songs: [], guide: null,
  };
  { const t = String(r.music ?? '').trim(), L = t.split(/[,，、\s]+/).filter(Boolean), n = L.filter(x => x === '1' || x === '2'), w = L.filter(x => n.indexOf(x) < 0);
    if (n.length > 1 || w.some((x, i) => !Object.prototype.hasOwnProperty.call(STEP_SONGS, x) || w.indexOf(x) !== i)) P.push(`${where} music「${t}」只能留白、1 或 2，或內建歌的代碼（${Object.keys(STEP_SONGS).join('、')}，用逗號分開、不能重複，可以再加一個 1 或 2）`);
    else { if (n.length) o.music = +n[0]; o.songs = w; } }
  { const t = String(r.guide ?? '').trim(); if (t) { const g = parseGuide(t); if (g) o.guide = g; else P.push(`${where} guide「${t}」要寫成「段名 分鐘|段名 分鐘」（分鐘是大於 0 的數字；寫秒在數字後加 s，例如「段名 20s」）`); } }
  // v12.8.2（選填）：minor＝1 表示小步驟（很快就好、不擋總結的那種）：駕駛艙在其他步驟都好了、只剩小步驟時自動跳到總結頁；留白或 0＝一般步驟（照舊）
  { const t = String(r.minor ?? '').trim(); o.minor = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} minor「${t}」只能留白、0 或 1`); }
  // v12.9.0（選填）：nudge＝計時開始後幾分鐘，駕駛艙問一句「進行中嗎」之類的話（分鐘可帶小數，例如 1.5，要大於 0）；留白＝不問。只對計時步驟有用
  { const t = String(r.nudge ?? '').trim(); o.nudge = null; if (t) { if (/^\d+(\.\d+)?$/.test(t) && +t > 0) o.nudge = +t; else P.push(`${where} nudge「${t}」要是大於 0 的分鐘數（可帶小數，例如 1.5），或留白`); } }
  // v12.10.0（選填）：star_max＝這一步最多幾顆（整數 >= 0；留白＝照 star_full）
  { const t = String(r.star_max ?? '').trim(); o.starMax = null; if (t) { if (/^\d+$/.test(t)) o.starMax = +t; else P.push(`${where} star_max「${t}」要是 0 以上的整數，或留白`); } }
  // v12.10.0（選填）：late＝1 表示晚歸模式也要做（算滿分與「還有 N 步」）；留白或 0＝晚歸時不算
  { const t = String(r.late ?? '').trim(); o.late = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} late「${t}」只能留白、0 或 1`); }
  // v12.10.0（選填）：deadline＝1 表示截止型（只能用在新制 untimed）：照完成時刻給星（meta dl_line3、dl_line2），駕駛艙不跑碼表
  { const t = String(r.deadline ?? '').trim(); o.deadline = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} deadline「${t}」只能留白、0 或 1`);
    else if (o.deadline && !(mode === 'new' && kind === 'untimed')) P.push(`${where} deadline=1 只能用在新制 untimed 的步驟`); }
  // v12.10.0（選填）：ends_on＝等候步驟（kind wait）在哪一步開始時自動結束（填同一格另一步的名稱）；留白＝計時步驟或截止型步驟開始就結束
  { const t = String(r.ends_on ?? '').trim(); o.endsOn = t; if (t && kind !== 'wait') P.push(`${where} ends_on 只能用在 kind wait 的步驟`); }
  // v12.10.1（選填）：proxy＝1 表示管理室「這一步的更多」裡有「大人代做」；留白或 0＝不出現（舊紀錄的大人代做照常顯示、給星不變）
  { const t = String(r.proxy ?? '').trim(); o.proxy = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} proxy「${t}」只能留白、0 或 1`); }
  // v12.11.0（選填）：move＝1 表示這一步要先把平板搬到別處：大人按開始後先「待命」，平板出現開始鈕，按了（或等太久自動）倒數後才真正開始計時；留白或 0＝照舊
  { const t = String(r.move ?? '').trim(); o.move = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} move「${t}」只能留白、0 或 1`);
    else if (o.move && !(mode === 'new' && (kind === 'timed' || kind === 'untimed'))) P.push(`${where} move=1 只能用在新制 timed 或 untimed 的步驟`); }
  // v12.11.0（選填）：repeat_sec＝計時中每隔幾秒唸一次 texts voice_repeat（至少 7 秒；暫停中不唸）；留白＝不唸
  { const t = String(r.repeat_sec ?? '').trim(); o.repeatSec = null; if (t) { if (/^\d+(\.\d+)?$/.test(t) && +t >= 7) o.repeatSec = +t; else P.push(`${where} repeat_sec「${t}」要是 7 以上的秒數，或留白`); } }
  // v12.12.0（選填）：repeat_text＝這一步自己的定時提醒句（「|」分隔多句，可用 {step}）；有填就只用它，沒填用 texts voice_repeat
  o.repeatText = String(r.repeat_text ?? '').split(/[|｜]/).map(x => x.trim()).filter(Boolean);
  // v12.21.0（選填）：done_text＝這一步完成時，駕駛艙在完成語音（texts voice_done）之後接著唸的句子（「|」分隔多句、輪流，可用 {step}）；留白＝照舊只唸完成語音
  o.doneText = String(r.done_text ?? '').split(/[|｜]/).map(x => x.trim()).filter(Boolean);
  // v12.26.0（選填）：pick_text＝他在平板選這一步時，接在 texts voice_picked 後面唸的句子（「|」分隔多句、輪流，可用 {step}）；他沒選、大人直接開始就接在開始語音後面唸一次
  o.pickText = String(r.pick_text ?? '').split(/[|｜]/).map(x => x.trim()).filter(Boolean);
  // v12.26.0（選填）：from、until＝這一列從哪天到哪天有效（YYYY-MM-DD，兩頭都算在內；留白＝不限）。同一步要改設定時，舊的一列填 until、另加一列填 from，舊日期的紀錄照舊的算；
  // arrive_by＝起點時刻（H:MM）晚於它的那一格沒有這一步（剛好那一分鐘算在內）。都只能用在新制、起點／終點／故事以外的步驟
  { const only = (k, v) => { if (v && (mode !== 'new' || kind === 'anchor' || kind === 'point' || kind === 'story')) { P.push(`${where} ${k} 只能用在新制的 timed、untimed、wait 步驟`); return null; } return v || null; };
    const day = k => { const t = String(r[k] ?? '').trim(); if (t && !validDate(t)) { P.push(`${where} ${k}「${t}」不是 YYYY-MM-DD 日期，或留白`); return null; } return only(k, t); };
    o.from = day('from'); o.until = day('until'); if (o.from && o.until && o.from > o.until) P.push(`${where} from「${o.from}」晚於 until「${o.until}」`);
    const t = String(r.arrive_by ?? '').trim(), v = normTime(t); if (t && !v) P.push(`${where} arrive_by「${t}」不是 H:MM 時刻，或留白`); o.arriveBy = only('arrive_by', v); }
  // v12.30.0（選填）：countdown＝倒數型（只能用在新制 timed）：駕駛艙的碼表從 ref_min 倒數到 0 就停，只在開始、剩這麼多分鐘、時間到各講一次；填 0＝中間不講；留白＝照舊往上數
  { const t = String(r.countdown ?? '').trim(); o.countdown = null; if (t) { if (!/^\d+(\.\d+)?$/.test(t)) P.push(`${where} countdown「${t}」要是 0 以上的分鐘數，或留白`);
    else if (!(mode === 'new' && kind === 'timed')) P.push(`${where} countdown 只能用在新制 timed 的步驟`);
    else if (o.ref != null && +t >= o.ref) P.push(`${where} countdown「${t}」要比 ref_min 小`);
    else o.countdown = +t; } }
  // v12.16.0（選填）：quiet＝1 表示安靜模式（只能用在新制 timed 或 untimed）：這一步計時中駕駛艙不唸計時進度類的提醒（過一半、快到、到參考時間、超時鼓勵、
  // 定時重複提醒、分段引導、問一句），也不放這一步的計時音樂；開始、暫停、繼續、完成與離家倒數照講，畫面與星數不變；留白或 0＝照舊
  { const t = String(r.quiet ?? '').trim(); o.quiet = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} quiet「${t}」只能留白、0 或 1`);
    else if (o.quiet && !(mode === 'new' && (kind === 'timed' || kind === 'untimed'))) P.push(`${where} quiet=1 只能用在新制 timed 或 untimed 的步驟`); }
  // v12.16.0（選填）：news＝1 表示這一步（只能用在 kind wait）等候時駕駛艙顯示新聞（texts news_1–news_3）；留白或 0＝照舊等候畫面
  { const t = String(r.news ?? '').trim(); o.news = t === '1'; if (t && t !== '1' && t !== '0') P.push(`${where} news「${t}」只能留白、0 或 1`);
    else if (o.news && kind !== 'wait') P.push(`${where} news=1 只能用在 kind wait 的步驟`); }
  // v12.29.0（選填）：wear＝today 或 tomorrow（只能用在新制 timed 或 untimed）：駕駛艙在這一步顯示與唸出照氣溫選好的一套衣服，看這一格當天或隔天的天氣；留白＝不顯示
  { const t = String(r.wear ?? '').trim(); o.wear = t === 'today' || t === 'tomorrow' ? t : ''; if (t && !o.wear) P.push(`${where} wear「${t}」只能留白、today 或 tomorrow`);
    else if (o.wear && !(mode === 'new' && (kind === 'timed' || kind === 'untimed'))) P.push(`${where} wear 只能用在新制 timed 或 untimed 的步驟`); }
  if (o.refAlt != null && !o.refAltLabel) P.push(`${where} 有 ref_alt_min 但沒有 ref_alt_label`);
  // 舊制旗標（v1.23 的 anchor/point/story/last/noskip/wed/home 由 kind 與 days 推出）
  o.anchor = kind === 'anchor'; o.point = kind === 'point'; o.story = kind === 'story';
  o.last = o.point; o.noskip = o.point; o.wed = days === 'wed'; o.home = days === 'home';
  o.legacy = kind === 'legacy';
  o.min = mode === 'old' ? o.ref : null; // 舊制「牆上標準分鐘」
  o.short = String(r.short || '').trim(); // 管理端步驟格的兩字短名（選填；v12.26.0 起放在這裡，跟著這一列的日期走）
  return o;
}
/** v12.26.0 兩列的有效日期（from～until）有沒有重疊 */
const overlap = (a, b) => (!a.until || !b.from || b.from <= a.until) && (!b.until || !a.from || a.from <= b.until);

/**
 * @param {object} raw { meta:{key:value}, steps:[...], prices:[...], library:[...], old_prices:[...], situations:[...], texts:[...] }
 */
export function buildStar(raw) {
  const P = [];
  const meta = Object.assign({}, raw.meta || {});
  const m = {};
  META_KEYS.forEach(k => { if (!(k in meta) && META_OPTIONAL.indexOf(k) < 0) P.push(`meta 分頁沒有 ${k}`); });
  META_TEXT.forEach(k => { if (k in meta && !String(meta[k]).trim()) P.push(`meta 分頁 ${k} 是空的`); m[k] = String(meta[k] ?? '').trim(); });
  META_DATES.forEach(k => { const v = String(meta[k] ?? '').trim(); if (k in meta && !(v === '' && META_OPTIONAL.indexOf(k) >= 0) && !validDate(v)) P.push(`meta 分頁 ${k}「${v}」不是 YYYY-MM-DD 日期`); m[k] = v; });
  META_TIMES.forEach(k => { const v = normTime(meta[k]); if (k in meta && !v) P.push(`meta 分頁 ${k}「${meta[k]}」不是 H:MM 時刻`); m[k] = v; });
  META_NUMS.forEach(k => { const t = String(meta[k] ?? '').trim(); if (k in meta && !(t === '' && META_OPTIONAL.indexOf(k) >= 0) && !/^\d+(\.\d+)?$/.test(t)) P.push(`meta 分頁 ${k}「${t}」不是數字`); m[k] = +t; });
  const rehearsal = split(meta.rehearsal_days);
  rehearsal.forEach(d => { if (!validDate(d)) P.push(`meta 分頁 rehearsal_days 的「${d}」不是 YYYY-MM-DD 日期`); });
  if (m.timezone && m.timezone !== 'Asia/Taipei') P.push('meta 分頁 timezone 目前只支援 Asia/Taipei');
  ['url_dashboard', 'url_schedule', 'url_self'].forEach(k => { if (m[k] && !/^https:\/\//.test(m[k])) P.push(`meta 分頁 ${k} 要是 https:// 開頭的網址`); });
  if (m.tablet_poll_sec != null && !(m.tablet_poll_sec >= 1)) P.push('meta 分頁 tablet_poll_sec 至少 1 秒');

  // ---- steps ----
  const steps = { new: { M: [], N: [] }, old: { M: [], N: [], legacyM: [], legacyN: [] } };
  const aliases = { new: { M: {}, N: {} }, old: { M: {}, N: {} } };
  (raw.steps || []).forEach(r => {
    const o = mapStep(r, P); if (!o) return;
    if (o.legacy) steps.old['legacy' + o.slot].push(o);
    else {
      const list = steps[o.mode][o.slot];
      if (list.some(x => x.k === o.k && overlap(x, o))) P.push(`steps 分頁 ${o.mode}/${o.slot} 的「${o.k}」重複${o.from || o.until || list.some(x => x.k === o.k && (x.from || x.until)) ? '（from、until 的日期不能重疊）' : ''}`);
      list.push(o);
    }
    o.aliases.forEach(a => { aliases[o.mode][o.slot][a] = o.k; });
  });
  ['new', 'old'].forEach(md => ['M', 'N'].forEach(sl => {
    const list = steps[md][sl].sort((a, b) => a.order - b.order);
    if (!list.length) { P.push(`steps 分頁沒有 ${md}/${sl} 的步驟`); return; }
    const anc = list.filter(o => o.anchor), pts = list.filter(o => o.point), sts = list.filter(o => o.story);
    if (anc.length !== 1) P.push(`steps 分頁 ${md}/${sl} 要剛好一個 anchor（現在 ${anc.length} 個）`);
    else if (list[0] !== anc[0]) P.push(`steps 分頁 ${md}/${sl} 的 anchor 要排第一`);
    if (pts.length !== 1) P.push(`steps 分頁 ${md}/${sl} 要剛好一個 point（現在 ${pts.length} 個）`);
    else if (list[list.length - 1] !== pts[0]) P.push(`steps 分頁 ${md}/${sl} 的 point 要排最後`);
    if (sts.length > 1) P.push(`steps 分頁 ${md}/${sl} 最多一個 story`);
    if (sl === 'M' && list.some(o => o.home)) P.push(`steps 分頁 ${md}/M 不能有 days=home（只有晚上分在家／外食）`);
    if (sl === 'N' && list.some(o => o.wed)) P.push(`steps 分頁 ${md}/N 不能有 days=wed`);
    // after、ends_on 只要名稱在這一格的步驟表裡；那一天沒有那一步（days、from／until、arrive_by）就不擋（engine blockedAll）
    list.forEach(o => o.afters.forEach(a => { if (a === o.k || !list.some(x => x.k === a)) P.push(`steps 分頁 ${md}/${sl} 的「${o.k}」after「${a}」不是同一格的步驟`); }));
    list.forEach(o => { if (o.endsOn && (o.endsOn === o.k || !list.some(x => x.k === o.endsOn))) P.push(`steps 分頁 ${md}/${sl} 的「${o.k}」ends_on「${o.endsOn}」不是同一格的步驟`); });
  }));
  ['M', 'N'].forEach(sl => steps.old['legacy' + sl].sort((a, b) => a.order - b.order));

  // ---- prices ----
  const prices = {};
  (raw.prices || []).forEach(r => {
    const t = String(r.tier || '').trim();
    if (TIERS.indexOf(t) < 0) { P.push(`prices 分頁 tier「${t}」只能是 ${TIERS.join('/')}`); return; }
    if (prices[t]) { P.push(`prices 分頁 tier「${t}」重複`); return; }
    if (!/^\d+$/.test(String(r.price || '').trim())) P.push(`prices 分頁 ${t} 的 price 不是整數`);
    if (!String(r.label || '').trim()) P.push(`prices 分頁 ${t} 沒有 label`);
    prices[t] = { tier: t, label: String(r.label || '').trim(), price: +r.price, icon: String(r.icon || '').trim(), zhuyin: String(r.zhuyin || '').trim().replace(/\s+/g, ' ') }; // v12.18.0 zhuyin（選填）：駕駛艙選目標畫面層名的注音
  });
  TIERS.forEach(t => { if (!prices[t]) P.push(`prices 分頁沒有 tier ${t}`); });

  // ---- library（項目 id＝tier-no，給之後可編輯的兌換庫用）----
  const library = [];
  (raw.library || []).forEach(r => {
    const t = String(r.tier || '').trim(), no = String(r.no || '').trim(), name = String(r.name || '').trim();
    if (TIERS.indexOf(t) < 0) { P.push(`library 分頁「${name}」tier「${t}」只能是 ${TIERS.join('/')}`); return; }
    if (!name) { P.push(`library 分頁 ${t} 第 ${no} 項沒有 name`); return; }
    const id = t + '-' + no;
    if (library.some(x => x.id === id)) { P.push(`library 分頁 ${id} 重複`); return; }
    library.push({ id, tier: t, no: +no || 0, name, detail: String(r.detail || '').trim(), who: String(r.who || '').trim(), onShelf: toBool(r.on_shelf), status: String(r.status || '').trim(), screen: toBool(r.screen),
      icon: String(r.icon || '').trim(), zhuyin: String(r.zhuyin || '').trim().replace(/\s+/g, ' ') }); // v12.18.0 icon、zhuyin（選填）：駕駛艙目標圓窗的圖與名稱注音
  });

  // ---- old_prices ----
  const oldPrices = (raw.old_prices || []).map(r => ({ n: +r.price, name: String(r.name || '').trim(), icon: String(r.icon || '').trim(), screen: toBool(r.screen) })).filter(q => q.name);
  oldPrices.forEach(q => { if (!(q.n >= 0)) P.push(`old_prices 分頁「${q.name}」price 不是數字`); });

  // ---- situations ----
  const situations = { M: [], N: [] };
  (raw.situations || []).forEach(r => {
    const sl = String(r.slot || '').trim().toUpperCase(), lb = String(r.label || '').trim();
    if (!situations[sl]) { P.push(`situations 分頁 slot「${r.slot}」只能是 M 或 N`); return; }
    if (lb && situations[sl].indexOf(lb) < 0) situations[sl].push(lb);
  });
  if (!situations.M.length || !situations.N.length) P.push('situations 分頁早上、晚上都要至少一個選項');

  // ---- texts ----
  const texts = {}, textsZy = {};
  (raw.texts || []).forEach(r => { if (r.key) { texts[String(r.key).trim()] = String(r.text ?? ''); textsZy[String(r.key).trim()] = String(r.zhuyin ?? '').trim().replace(/\s+/g, ' '); } });
  TEXT_KEYS.forEach(k => { if (!texts[k]) P.push(`texts 分頁沒有 ${k}`); });

  // ---- 駕駛艙注音檢查（v12.4.0）：圖卡與計時畫面會出現的步驟名稱、駕駛艙提示；不擋載入 ----
  const zyMissing = [];
  ['M', 'N'].forEach(sl => steps.new[sl].forEach(o => { if ((o.kind === 'timed' || o.kind === 'untimed' || o.kind === 'wait') && o.days !== 'off' && sylCount(o.zhuyin) !== hanCount(o.k)) zyMissing.push(`steps「${o.k}」`); })); // 同一步有好幾版時會重複，回傳時去掉
  KID_TEXT_KEYS.concat(SETTLE_TEXT_KEYS).forEach(k => { if (texts[k] && sylCount(textsZy[k]) !== hanCount(texts[k])) zyMissing.push(`texts「${k}」`); });
  // v12.16.0 等候步驟的新聞（texts news_1–news_3，選填）：有字才算一則，zhuyin 對不上也列進來
  NEWS_KEYS.forEach(k => { if (String(texts[k] ?? '').trim() && sylCount(textsZy[k]) !== hanCount(texts[k])) zyMissing.push(`texts「${k}」`); });
  // v12.16.0 STAR.news＝[{text, zhuyin, art}]，依 1、2、3 順序、略過沒字的；art（texts news_N_art 的 text 欄）是 SVG 原始碼，駕駛艙只當 data: 圖片顯示、不插進頁面
  const news = NEWS_KEYS.filter(k => String(texts[k] ?? '').trim()).map(k => ({ text: String(texts[k]).trim(), zhuyin: textsZy[k] || '', art: String(texts[k + '_art'] ?? '').trim() }));

  // ---- v12.10.0 選填時刻：晚歸模式、截止型步驟 ----
  const optTime = k => { const t = String(meta[k] ?? '').trim(); if (!t) return null; const v = normTime(t); if (!v) P.push(`meta 分頁 ${k}「${t}」不是 H:MM 時刻`); return v; };
  const lateExtraUntil = optTime('late_extra_until');
  // v12.27.0（選填）：sleep_n＝平日晚上熄燈睡覺的時刻（H:MM）；留白＝沒有熄燈這個功能（平板不唸、手機不顯示離熄燈幾分）
  const sleepAt = optTime('sleep_n');
  const dl = { line3: optTime('dl_line3'), line2: optTime('dl_line2') || normTime(meta.leave_m), stop: optTime('dl_stop'), warn: optTime('dl_warn') };
  // v12.14.0（選填）：dl_judge＝留白或 1 照完成時刻給星（同 v12.10.0）；0＝截止型步驟完成一律 untimed_star（到了 dl_stop 也不降星），
  // dl_warn、dl_stop 的語音、自動暫停與收尾時刻照舊（駕駛艙收尾時刻改顯示 dl_stop）；這時 dl_line3、dl_line2 不必填
  { const t = String(meta.dl_judge ?? '').trim(); dl.judge = t !== '0'; if (t && t !== '0' && t !== '1') P.push(`meta 分頁 dl_judge「${t}」只能留白、0 或 1`); }
  if (dl.judge && ['M', 'N'].some(sl => steps.new[sl].some(o => o.deadline))) {
    if (!dl.line3) P.push('有 deadline=1 的步驟，meta 分頁要有 dl_line3（之前完成拿滿分）');
    if (!dl.line2) P.push('有 deadline=1 的步驟，meta 分頁要有 dl_line2 或 leave_m（之前完成拿 2 顆）');
  }

  const move = optMove(meta, P);
  // v12.12.0（選填）：manager_poll_sec＝管理室讀 kid.json 的間隔秒數（預設 1，最少 0.5）；music_quiet_ratio＝平板音樂「小聲」是大聲的幾倍（預設 0.5，大於 0、最多 1）
  const optNum = (k, def, ok, msg) => { const t = String(meta[k] ?? '').trim(); if (!t) return def; if (/^\d+(\.\d+)?$/.test(t) && ok(+t)) return +t; P.push(`meta 分頁 ${k}「${t}」${msg}`); return def; };
  const managerPollSec = optNum('manager_poll_sec', 1, v => v >= 0.5, '要是 0.5 以上的秒數，或留白');
  const musicQuietRatio = optNum('music_quiet_ratio', 0.5, v => v > 0 && v <= 1, '要是大於 0、最多 1 的數字，或留白');
  // v12.16.0（選填）：news_sec＝等候步驟的新聞幾秒自動換下一則（預設 15，最少 5）。
  // v12.21.0 起駕駛艙不再自動換則（改成「下一則」按鈕），這個鍵沒有用了；照舊讀、照舊驗證（填了不會出錯），之後可從設定表拿掉
  const newsSec = optNum('news_sec', 15, v => v >= 5, '要是 5 以上的秒數，或留白');
  // v12.14.1（選填）：alert_repeat＝管理室提示音（他選了下一步、按了平板暫停、平板開始）一次響幾輪，每輪約 0.7 秒、震動跟著同樣輪數（1 到 10 的整數，留白＝4，約 2.8 秒）
  const alertRepeat = (() => { const t = String(meta.alert_repeat ?? '').trim(); if (!t) return 4; if (/^\d+$/.test(t) && +t >= 1 && +t <= 10) return +t; P.push(`meta 分頁 alert_repeat「${t}」要是 1 到 10 的整數，或留白`); return 4; })();
  // v12.27.0（選填）：overplan_say_min＝推估會超過目標時刻幾分以上，手機才唸 mgr_voice_overplan（1 以上的整數，留白＝1）；畫面不受影響
  const overSayMin = (() => { const t = String(meta.overplan_say_min ?? '').trim(); if (!t) return 1; if (/^\d+$/.test(t) && +t >= 1) return +t; P.push(`meta 分頁 overplan_say_min「${t}」要是 1 以上的整數，或留白`); return 1; })();
  // v12.13.0（選填）：leave_cap_m＝離家扣星的開關（v12.15.0 起：填 1 以上＝啟用，平日早上過了 leave_m 才完成的步驟照規則算完再扣一顆、最少留一顆；
  // 0 或留白＝不啟用；數值不再是上限，扣幾顆、最少留幾顆寫死在 engine.js。驗證照舊收 0 到 star_full 的整數）；
  // leave_cap_from＝從哪一天的格開始套用（YYYY-MM-DD；留白＝不限日期，已送出的格沒改過的步驟照說明寫的星數）
  // v12.31.0 leave_floor0_from（選填）＝從哪一天的格起可以扣到 0 顆（只有 1 顆的也扣）；留白＝照舊最少留 1 顆
  const leaveCap = (() => { const t = String(meta.leave_cap_m ?? '').trim(), f = String(meta.leave_cap_from ?? '').trim(), z = String(meta.leave_floor0_from ?? '').trim();
    if (f && !validDate(f)) P.push(`meta 分頁 leave_cap_from「${f}」不是 YYYY-MM-DD 日期，或留白`);
    if (z && !validDate(z)) P.push(`meta 分頁 leave_floor0_from「${z}」不是 YYYY-MM-DD 日期，或留白`);
    if (!t || t === '0') return null;
    if (!/^\d+$/.test(t) || !(+t <= m.star_full)) { P.push(`meta 分頁 leave_cap_m「${t}」要是 0 到 star_full 的整數，或留白`); return null; }
    if (!normTime(meta.leave_m)) { P.push('meta 分頁有 leave_cap_m，也要有 leave_m（H:MM）'); return null; }
    return { cap: +t, from: f && validDate(f) ? f : null, zeroFrom: z && validDate(z) ? z : null }; })();

  // v12.26.0（選填）：分級給星。over_band_from＝從哪一天的格開始（YYYY-MM-DD；留白＝不啟用），啟用時另外三個都要填：
  // 一級的寬限＝參考分鐘 × over_band_ratio，最少 over_band_min 分、最多 over_band_max 分（算法在 engine bandStars）。那天起不看 over_tolerance_min、也不看有沒有來叫
  const overBand = (() => { const f = String(meta.over_band_from ?? '').trim(); if (!f) return null;
    if (!validDate(f)) P.push(`meta 分頁 over_band_from「${f}」不是 YYYY-MM-DD 日期，或留白`);
    const num = k => { const t = String(meta[k] ?? '').trim(); if (/^\d+(\.\d+)?$/.test(t)) return +t; P.push(`meta 分頁有 over_band_from，${k}「${t}」要是數字`); return NaN; };
    const o = { from: f, ratio: num('over_band_ratio'), min: num('over_band_min'), max: num('over_band_max') };
    if (o.ratio === 0 && o.min === 0 || o.max === 0) P.push('meta 分頁 over_band_ratio、over_band_min 不能都是 0，over_band_max 要大於 0'); else if (o.min > o.max) P.push('meta 分頁 over_band_min 不能大於 over_band_max');
    return o; })();
  // v12.26.0（選填）：他在平板暫停、原因在 kid_pause_nocap（「、」分隔，去掉表情符號比）裡的，從 kid_pause_nocap_from 那天的格起不限時、不自動繼續；兩個都填才啟用
  const nocap = split(meta.kid_pause_nocap).map(x => x.replace(/[^\p{Script=Han}]/gu, '') || x), nocapFrom = String(meta.kid_pause_nocap_from ?? '').trim();
  if (nocapFrom && !validDate(nocapFrom)) P.push(`meta 分頁 kid_pause_nocap_from「${nocapFrom}」不是 YYYY-MM-DD 日期，或留白`);
  // v12.31.0（選填）：不限時的那些原因改成會問一句。kid_pause_ask_min＝暫停滿幾分提醒、kid_pause_ask_wait_min＝提醒後再等幾分（留白＝0）、
  // kid_pause_ask_from＝從哪天的格開始；前後兩個都填才啟用（算法在 engine kidAsk、kidEndMs）
  const askMinT = String(meta.kid_pause_ask_min ?? '').trim(), askWaitT = String(meta.kid_pause_ask_wait_min ?? '').trim(), askFrom = String(meta.kid_pause_ask_from ?? '').trim();
  if (askFrom && !validDate(askFrom)) P.push(`meta 分頁 kid_pause_ask_from「${askFrom}」不是 YYYY-MM-DD 日期，或留白`);
  if (askMinT && !(/^\d+(\.\d+)?$/.test(askMinT) && +askMinT > 0)) P.push(`meta 分頁 kid_pause_ask_min「${askMinT}」要是大於 0 的數字，或留白`);
  if (askWaitT && !/^\d+(\.\d+)?$/.test(askWaitT)) P.push(`meta 分頁 kid_pause_ask_wait_min「${askWaitT}」要是 0 以上的數字，或留白`);
  const askOn = !!(askFrom && validDate(askFrom) && +askMinT > 0);

  // 6-4（選填）：帳號與同步檔，見 parseAccess
  const access = parseAccess(meta, P);

  if (P.length) throw new SettingsMapError(P);

  return {
    version: VERSION, specVersion: SPEC_VERSION, schemaVersion: Number(meta.schema_version),
    tz: m.timezone, kidName: m.kid_name, kidCal: m.kid_calendar_id, kidCalLabel: m.kid_calendar_label, holCal: m.holiday_calendar_id,
    since: m.since, effective: m.effective_date, rehearsal, newLedgerStart: m.new_ledger_start, oldLedgerCarry: m.old_ledger_carry, oldLedgerUntil: m.old_ledger_until,
    due: { M: m.due_m, N: m.due_n }, settleAt: m.settle_at, open: { M: m.open_m, N: m.open_n },
    // v12.4.5（選填）：等待畫面音樂從幾點開始放（music_from_m／music_from_n，H:MM）；沒填照 open_m／open_n
    musicFrom: { M: normTime(meta.music_from_m) || m.open_m, N: normTime(meta.music_from_n) || m.open_n },
    // v12.5.0（選填）：平日早上離家倒數。leave_m＝離家時刻（H:MM，空白＝不顯示）；leave_bar_min＝提前幾分開始顯示（預設 30）；
    // leave_voice_min＝倒數開始後第幾分各講一次（「、」分隔，預設 15、20、25、27、29、30）
    // v12.6.0：早上離家與晚上故事各一組（_n 結尾是晚上）；沒填離家／故事時刻的那一格不顯示
    leave: (() => { const one = (at, bar, vs, defBar, defVs) => { at = normTime(at); if (!at) return null; const b = /^\d+$/.test(String(bar ?? '').trim()) ? +String(bar).trim() : defBar;
      const v = split(vs).filter(x => /^\d+$/.test(x)).map(Number); return { at, barMin: b || defBar, voiceMin: v.length ? v : defVs }; };
      const M = one(meta.leave_m, meta.leave_bar_min, meta.leave_voice_min, 30, [15, 20, 25, 27, 29, 30]), N = one(meta.leave_n, meta.leave_bar_min_n, meta.leave_voice_min_n, 15, [5, 10, 12, 14, 15]);
      return M || N ? { M, N } : null; })(),
    sleepAt, // v12.27.0 熄燈時刻
    firstSettle: m.first_settle, flowTimeSince: m.flow_time_since,
    starFull: m.star_full, untimedStar: m.untimed_star, earlyStar: m.early_star, overTol: m.over_tolerance_min,
    screenPerWeek: m.screen_per_week, maxItems: m.max_items_per_settle, shelfPerTier: m.shelf_per_tier, priceTag: String(meta.price_tag ?? '').trim(), libraryOwner: String(meta.library_owner ?? '').trim(),
    old: { wedNew: m.old_wed_new, line3: m.old_line3, line2: m.old_line2, wedLine3: m.old_wed_line3, wedLine2: m.old_wed_line2, targetHome: m.old_target_home, targetOut: m.old_target_out, over2: m.old_over2, slotFull: m.old_slot_full },
    tabletPollSec: m.tablet_poll_sec, specDocId: m.spec_doc_id,
    lateExtraUntil, dl: dl.line3 || !dl.judge ? dl : null,
    // v12.11.0（選填）：搬平板的待命。move_wait_sec＝等幾秒沒按就自動開始（預設 30）、move_warn_sec＝待命第幾秒提醒一次（預設 15）、
    // move_lead_sec＝按下（或自動）到真正開始計時的固定秒數（預設 8，給語音與倒數）
    move, managerPollSec, musicQuietRatio, leaveCap, alertRepeat, overSayMin, overBand,
    kidPause: { maxMin: m.kid_pause_max_min || 0, perStep: m.kid_pause_per_step || 0, reasons: split(texts.kid_pause_reasons), nocap, nocapFrom: nocap.length && nocapFrom ? nocapFrom : null, askMin: askOn ? +askMinT : 0, waitMin: askOn && +askWaitT > 0 ? +askWaitT : 0, askFrom: askOn ? askFrom : null },
    urls: { dashboard: m.url_dashboard, schedule: m.url_schedule, self: m.url_self },
    reportProject: m.report_project,
    files: access.files, accounts: access.accounts, picker: access.picker,
    steps, aliases, tiers: TIERS.slice(), prices, library, oldPrices, situations, texts, textsZy, zyMissing: [...new Set(zyMissing)],
    news, newsSec, // v12.16.0 等候步驟的新聞
    songNames: Object.assign({}, STEP_SONGS), // v12.28.0 內建的步驟歌：代碼 → 歌名
    meta,
  };
}

/**
 * 6-4（選填）帳號與同步檔的 meta 鍵。全部留白＝照舊（同步檔在各帳號的應用程式資料區、兌換庫照檔名找、不檢查登入帳號）。
 *   sync_live_id、sync_kid_id：兩台同步檔（live.json、kid.json）的雲端硬碟檔案 id，兩個要一起填
 *   music_ids、music2_ids：等待音樂、第二首兩組歌單的格子檔 id（「,」或「、」分隔，每組最多 MUSIC_SLOTS_MAX 個）
 *   sfx_ids：駕駛艙十個音效的格子檔 id，順序固定（../star/music-file.js 的 SFX；v12.24.0）
 *   library_id：兌換庫試算表 id；ticket_sheet_id：工單表 id（管理端回報問題用）
 *   allowed_admins：可以登入管理端的帳號（email，「,」分隔）；kid_account：駕駛艙要登入的帳號（一個 email）
 *   picker_api_key、picker_app_id：檔案選擇器（Google Picker）用的 API 金鑰與 Cloud 專案編號
 * 回傳 {files:{live,kid,music[],music2[],sfx[],library,ticket}, accounts:{admins[],kid}, picker:{apiKey,appId}}；格式錯的寫進 P。
 */
export const ACCESS_KEYS = ['sync_live_id', 'sync_kid_id', 'music_ids', 'music2_ids', 'sfx_ids', 'library_id', 'ticket_sheet_id', 'allowed_admins', 'kid_account', 'picker_api_key', 'picker_app_id'];
export const MUSIC_SLOTS_MAX = 10;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,}$/;
const EMAIL_RE = /^[^@\s,，、]+@[^@\s,，、]+\.[^@\s,，、]+$/;
export function parseAccess(meta, P) {
  P = P || [];
  const g = k => String((meta || {})[k] ?? '').trim();
  const id = k => { const v = g(k); if (v && !FILE_ID_RE.test(v)) { P.push(`meta 分頁 ${k}「${v}」不像雲端硬碟檔案 id`); return ''; } return v; };
  const ids = k => { const L = split(g(k)); L.forEach(v => { if (!FILE_ID_RE.test(v)) P.push(`meta 分頁 ${k} 的「${v}」不像雲端硬碟檔案 id`); });
    if (L.length > MUSIC_SLOTS_MAX) P.push(`meta 分頁 ${k} 最多 ${MUSIC_SLOTS_MAX} 個 id（現在 ${L.length} 個）`);
    return L.filter(v => FILE_ID_RE.test(v)).slice(0, MUSIC_SLOTS_MAX); };
  const files = { live: id('sync_live_id'), kid: id('sync_kid_id'), music: ids('music_ids'), music2: ids('music2_ids'), sfx: ids('sfx_ids'), library: id('library_id'), ticket: id('ticket_sheet_id') };
  if (!!files.live !== !!files.kid) P.push('meta 分頁 sync_live_id 與 sync_kid_id 要一起填（或都留白）');
  const all = [files.live, files.kid, files.library, files.ticket, ...files.music, ...files.music2, ...files.sfx].filter(Boolean);
  const dup = all.filter((v, i) => all.indexOf(v) !== i);
  if (dup.length) P.push(`meta 分頁同一個檔案 id 填在兩個地方：${[...new Set(dup)].join('、')}`);
  const admins = split(g('allowed_admins'));
  admins.forEach(v => { if (!EMAIL_RE.test(v)) P.push(`meta 分頁 allowed_admins 的「${v}」不是 email`); });
  const kid = g('kid_account');
  if (kid && !EMAIL_RE.test(kid)) P.push(`meta 分頁 kid_account「${kid}」不是一個 email`);
  if (kid && admins.some(a => a.toLowerCase() === kid.toLowerCase())) P.push('meta 分頁 kid_account 不能同時在 allowed_admins 裡');
  const apiKey = g('picker_api_key'), appId = g('picker_app_id');
  if (apiKey && !/^[A-Za-z0-9_-]{20,}$/.test(apiKey)) P.push('meta 分頁 picker_api_key 格式不對');
  if (appId && !/^\d{6,}$/.test(appId)) P.push(`meta 分頁 picker_app_id「${appId}」要是 Cloud 專案編號（一串數字）`);
  return { files, accounts: { admins: admins.filter(v => EMAIL_RE.test(v)), kid: kid && EMAIL_RE.test(kid) ? kid : '' }, picker: { apiKey, appId } };
}

/** v12.11.0 搬平板待命的秒數（meta 選填）。 */
function optMove(meta, P) {
  const one = (k, def, min) => { const t = String(meta[k] ?? '').trim(); if (!t) return def; if (/^\d+$/.test(t) && +t >= min) return +t; P.push(`meta 分頁 ${k}「${t}」要是 ${min} 以上的整數秒，或留白`); return def; };
  const o = { waitSec: one('move_wait_sec', 30, 1), warnSec: one('move_warn_sec', 15, 0), leadSec: one('move_lead_sec', 8, 0) };
  if (o.warnSec >= o.waitSec) o.warnSec = 0; // 提醒時刻不早於自動開始：不提醒
  return o;
}

/** 深凍結（window.STAR 用）。 */
export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach(k => deepFreeze(o[k])); }
  return o;
}
