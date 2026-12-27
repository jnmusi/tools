// 兩台同步：Google 雲端硬碟「應用程式資料」區（drive.appdata；只有本網站讀得到、不會出現在雲端硬碟清單）裡的一個 live.json。
// 內容：{v:1, updatedAt, device, drafts:{'YYYY-MM-DD|M': 草稿}, tomb:{'YYYY-MM-DD|M': 刪除時刻ms}, running:{date,slot,k,rep,s,ref,untimed}|null, lastDone:{date,slot,k,stars,at}|null}
// 手機：草稿變動 debounce 400ms 寫一次，按開始／完成立即寫；平板：每 meta.tablet_poll_sec 秒讀一次。
// 權杖由 shared/auth.js 管，只在記憶體；這裡只在 localStorage 存裝置隨機 id。
// v12.8.0：兩個以上大人頁不互蓋——寫入前先讀檔（readFirst），交給頁面合併後才寫；合併規則在下面的 mergeDraft／mergeDrafts：
//   草稿按鍵合併；新制草稿（sys:12）鍵內按步驟（k|rep）合併，同一步取 at 較新者，刪掉的步驟記在草稿的 sdel:{k|rep: ms}；
//   刪掉整份草稿改留 tomb（刪除時刻），合併時 tomb 不比草稿舊就刪；tomb 留 TOMB_KEEP_MS（3 天）後清掉。
//   開格子先建的空草稿 at:0（另記 seedAt），任何一台真的有內容的草稿都比它新。平板只讀 drafts，tomb 是另一個欄位，平板不看。

// 6-4 帳號與同步：設定試算表 meta 有 sync_live_id／sync_kid_id 時，改讀寫雲端硬碟裡那兩個固定 id 的普通檔
//   （deps.fileId；範圍 drive.file，每個帳號第一次用設定頁的檔案選擇器選過檔才讀得到）；沒填就照舊用應用程式資料區（下面的 findId 那一套）。
//   固定 id 模式寫 live.json（readFirst）時多一道版本檢查：讀檔前記下檔案 version，合併完、寫入前再看一次，變了就重讀重合併（最多 3 次）。
//   Drive API v3 沒有文件化的條件寫入（If-Match），這道檢查只能把「讀到寫」之間的空窗縮到一次請求，不是原子操作。
export const APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=' + encodeURIComponent('user(emailAddress)');
const WRITE_TRIES = 3;
export const LIVE_NAME = 'live.json';
// v12.2：駕駛艙只寫自己的 kid.json（{v:1, date, slot, try, pick, at, device}），不碰 live.json
export const KID_NAME = 'kid.json';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const DEVICE_KEY = 'star12-device';
const enc = encodeURIComponent;

export function deviceId() {
  try {
    let d = localStorage.getItem(DEVICE_KEY);
    if (!d) { d = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem(DEVICE_KEY, d); }
    return d;
  } catch (e) { return 'nostore'; }
}

export function emptyLive() { return { v: 1, updatedAt: '', device: '', drafts: {}, running: null, lastDone: null }; }

// v12.27.0：草稿的當天調整 adj 按項目合併（每一步的分鐘、每一步的不要／加、三個時刻各算一項），改的時刻在 adjAt（{'ref|步驟': ms, 'off|步驟': ms, 'add|步驟': ms, leave: ms, …}）；同一項取後改的，拿掉的項目只留時刻。
export const TOMB_KEEP_MS = 3 * 24 * 3600 * 1000;
const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
const stepKey = st => st.k + '|' + (st.rep ? +st.rep : 1);
/** 跟 tomb 比的時刻：有內容用 at，開格子建的空草稿（at:0）用 seedAt */
export function draftTime(d) { return (d && (d.at || d.seedAt)) || 0; }
/** v12.27.0 當天調整攤成一項一項：{'ref|步驟': 分鐘, 'off|步驟': 1, 'add|步驟': 1, leave: 'HH:MM', …} */
export function flatAdj(a) {
  const o = {}; if (!a) return o;
  Object.keys(a.ref || {}).forEach(k => { o['ref|' + k] = a.ref[k]; });
  ['off', 'add'].forEach(f => (a[f] || []).forEach(k => { o[f + '|' + k] = 1; }));
  ['leave', 'story', 'sleep'].forEach(g => { if (a[g]) o[g] = a[g]; });
  return o;
}
/** 攤開的再收回 adj；一項都沒有回 null */
export function packAdj(o) {
  const a = {};
  Object.keys(o).forEach(k => { const i = k.indexOf('|'), f = i < 0 ? k : k.slice(0, i), n = k.slice(i + 1);
    if (i < 0) a[f] = o[k]; else if (f === 'ref') (a.ref = a.ref || {})[n] = o[k]; else (a[f] = a[f] || []).push(n); });
  return Object.keys(a).length ? a : null;
}
/** base、other 兩份草稿的當天調整合進 out：同一項取 adjAt 新的，一樣新照 base。兩份都沒調整過就不動 */
function mergeAdj(out, base, other) {
  if (!base.adj && !base.adjAt && !other.adj && !other.adjAt) return;
  const A = flatAdj(base.adj), B = flatAdj(other.adj), ta = base.adjAt || {}, tb = other.adjAt || {}, o = {}, at = {};
  new Set([A, B, ta, tb].flatMap(Object.keys)).forEach(k => { const x = +ta[k] || 0, y = +tb[k] || 0, src = y > x ? B : A; if (k in src) o[k] = src[k]; if (x || y) at[k] = Math.max(x, y); });
  const a = packAdj(o); if (a) out.adj = a; else delete out.adj;
  if (Object.keys(at).length) out.adjAt = at;
}
/** 同一格兩份草稿合併：整格欄位取 at 新者；新制草稿的步驟按 k|rep 合併、同一步取 at 新者，sdel 記的刪除不比步驟舊就刪。 */
export function mergeDraft(a, b) {
  if (!a) return b ? clone(b) : null;
  if (!b) return clone(a);
  const base = (b.at || 0) > (a.at || 0) ? b : a, other = base === a ? b : a, out = clone(base);
  out.at = Math.max(a.at || 0, b.at || 0);
  mergeAdj(out, base, other);
  if (a.sys !== 12 || b.sys !== 12 || !Array.isArray(a.steps) || !Array.isArray(b.steps)) return out;
  const sdel = Object.assign({}, other.sdel || {});
  Object.keys(base.sdel || {}).forEach(k => { if (!(sdel[k] >= base.sdel[k])) sdel[k] = base.sdel[k]; });
  const pick = new Map();
  [base.steps, other.steps].forEach(list => list.forEach(st => { const k = stepKey(st), cur = pick.get(k); if (!cur || (st.at || 0) > (cur.at || 0)) pick.set(k, st); }));
  out.steps = [...pick.entries()].filter(([k, st]) => !(sdel[k] != null && sdel[k] >= (st.at || 0))).map(([, st]) => clone(st));
  if (Object.keys(sdel).length) out.sdel = sdel; else delete out.sdel;
  return out;
}
/**
 * 本機草稿＋本機 tomb 與檔案（remote，可為 null）合併。回傳 {drafts, tomb}（新物件，不改傳入的）。
 * 檔案沒有 tomb 欄位（舊版寫的）時沿用舊規則：本機有、檔案沒有、而且不比檔案 updatedAt 新的草稿視為別台刪了。
 */
export function mergeDrafts(loc, locTomb, remote, now) {
  const rd = (remote && remote.drafts) || {}, rt = (remote && remote.tomb) || {};
  const legacy = !!remote && !remote.tomb, fAt = remote ? Date.parse(remote.updatedAt || '') || 0 : 0, t = now == null ? Date.now() : now;
  const tomb = {}, drafts = {};
  [locTomb || {}, rt].forEach(src => Object.keys(src).forEach(k => { const v = +src[k] || 0; if (t - v <= TOMB_KEEP_MS && !(tomb[k] >= v)) tomb[k] = v; }));
  const keys = new Set([...Object.keys(loc || {}), ...Object.keys(rd)]);
  keys.forEach(k => {
    let a = (loc || {})[k] || null; const b = rd[k] || null;
    if (legacy && a && !b && draftTime(a) <= fAt) a = null;
    const m = mergeDraft(a, b);
    if (!m) return;
    if (tomb[k] != null && tomb[k] >= draftTime(m)) return;
    drafts[k] = m;
  });
  return { drafts, tomb };
}


/**
 * @param {{googleFetch:Function, onError?:Function, name?:string, readFirst?:boolean, canWrite?:Function, onWritten?:Function, fileId?:string}} deps  name：檔名，預設 live.json
 *   readFirst：寫入前先讀檔，getObj(檔案內容或 null) 拿到檔案再決定要寫什麼（大人頁合併用）
 *   canWrite：回 false 就不寫（例如權杖已失效或快到期，避免沒有手勢時跳登入視窗），當成登入失效交給 onError
 *   onWritten(body)：寫成功後呼叫
 *   fileId（6-4）：固定檔案 id（meta sync_live_id／sync_kid_id）；有給就不找檔、不建檔，範圍改 drive.file；沒給＝應用程式資料區（同 v12.14.1）
 */
export function makeSync(deps) {
  const gf = deps.googleFetch, FIXED = deps.fileId ? String(deps.fileId) : '', S = [FIXED ? FILE_SCOPE : APPDATA_SCOPE];
  let fileId = FIXED || null, timer = null, pending = null, chain = Promise.resolve();
  const dev = deviceId(), NAME = deps.name || LIVE_NAME, isLive = NAME === LIVE_NAME;

  async function findId() {
    if (FIXED) return (fileId = FIXED);
    const q = `name='${NAME}'`;
    const r = await gf(`${DRIVE}?spaces=appDataFolder&q=${enc(q)}&fields=${enc('files(id,name,modifiedTime)')}&pageSize=10`, S);
    const f = (r.files || [])[0];
    fileId = f ? f.id : null;
    return fileId;
  }
  /** 讀 live.json；還沒有就回 null。固定 id 模式讀不到（404：沒選過檔或沒分享）丟出 code=file_not_granted，不當成沒有檔。 */
  async function read() {
    if (!fileId) await findId();
    if (!fileId) return null;
    try {
      const r = await gf(`${DRIVE}/${enc(fileId)}?alt=media`, S);
      return r && typeof r === 'object' && r.v ? r : null;
    } catch (e) {
      if (e && e.status === 404) { if (FIXED) throw notGranted(NAME, e); fileId = null; return null; } // 檔案被刪了：下次寫入時重建
      throw e;
    }
  }
  /** 固定 id 模式：檔案的 version（雲端硬碟每次變動都加一） */
  async function version() {
    try { const r = await gf(`${DRIVE}/${enc(FIXED)}?fields=version`, S); return String(r.version ?? ''); }
    catch (e) { if (e && e.status === 404) throw notGranted(NAME, e); throw e; }
  }
  async function writeNow(obj) {
    const body = Object.assign(isLive ? emptyLive() : {}, obj, { v: 1, updatedAt: new Date().toISOString(), device: dev });
    if (FIXED) {
      try { await gf(`${UPLOAD}/${enc(FIXED)}?uploadType=media`, S, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { if (e && e.status === 404) throw notGranted(NAME, e); throw e; }
      return body;
    }
    if (!fileId) await findId();
    if (!fileId) {
      const b = 'star' + Math.random().toString(36).slice(2);
      const meta = { name: NAME, parents: ['appDataFolder'], mimeType: 'application/json' };
      const payload = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(body)}\r\n--${b}--`;
      const r = await gf(`${UPLOAD}?uploadType=multipart&fields=id`, S, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: payload });
      fileId = r.id || null;
    } else {
      try {
        await gf(`${UPLOAD}/${enc(fileId)}?uploadType=media`, S, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      } catch (e) {
        if (e && e.status === 404) { fileId = null; return writeNow(obj); }
        throw e;
      }
    }
    return body;
  }
  /** 固定 id＋readFirst：讀前記 version、寫前再看一次，變了（另一位大人剛寫過）就重讀重合併；試滿 WRITE_TRIES 次照最後一次合併的寫。 */
  async function readMergeWrite(getObj) {
    let body = null;
    for (let i = 0; i < WRITE_TRIES; i++) {
      const v0 = await version();
      const obj = getObj(await read());
      if (i < WRITE_TRIES - 1 && (await version()) !== v0) continue;
      body = await writeNow(obj);
      break;
    }
    return body;
  }
  /** 依序寫（不讓兩次寫入交錯）；失敗交給 onError，不丟出。 */
  function enqueue(getObj) {
    chain = chain.then(async () => {
      if (deps.canWrite && !deps.canWrite()) { const e = new Error('not signed in'); e.name = 'AuthError'; e.code = 'not_signed_in'; throw e; }
      let body;
      if (FIXED && deps.readFirst) body = await readMergeWrite(getObj);
      else {
        const remote = deps.readFirst ? await read() : undefined;
        body = await writeNow(deps.readFirst ? getObj(remote) : getObj());
      }
      if (deps.onWritten) deps.onWritten(body);
    }).catch(e => { if (deps.onError) deps.onError(e); });
    return chain;
  }
  /** 草稿變動：debounce 400ms。getObj 在真正寫入時才呼叫，拿最新的內容。 */
  function schedule(getObj, ms) {
    pending = getObj; clearTimeout(timer);
    timer = setTimeout(() => { const g = pending; pending = null; enqueue(g); }, ms == null ? 400 : ms);
  }
  /** 按開始、完成：立即寫（取消等待中的 debounce，內容一樣是最新的）。 */
  function now(getObj) { clearTimeout(timer); pending = null; return enqueue(getObj); }
  function flush() { if (pending) { const g = pending; pending = null; clearTimeout(timer); return enqueue(g); } return chain; }

  return { name: NAME, read, write: writeNow, schedule, now, flush, mergeDrafts, mergeDraft, flatAdj, packAdj, device: dev, mode: FIXED ? 'file' : 'appdata', get fileId() { return fileId; } };
}

/** 固定 id 的檔讀不到：這個帳號沒在設定頁選過這個檔，或檔案沒分享給這個帳號。 */
function notGranted(name, cause) {
  const e = new Error(`這個帳號還不能使用「${name}」：請先到設定頁選檔（或請建立者把檔分享給這個帳號）`);
  e.name = 'FileAccessError'; e.code = 'file_not_granted'; e.status = cause && cause.status; e.file = name;
  return e;
}

/** 6-4 登入帳號的 email（Drive about.get；drive.appdata 或 drive.file 範圍都讀得到，不另要權限）。只在記憶體，不存。 */
export async function accountEmail(googleFetch, scope) {
  const r = await googleFetch(ABOUT, [scope || FILE_SCOPE]);
  return String((r && r.user && r.user.emailAddress) || '').trim();
}
/** 帳號在不在清單裡（大小寫不分）；清單空的＝不限制。 */
export function accountAllowed(email, list) {
  const L = (list || []).map(x => String(x || '').trim().toLowerCase()).filter(Boolean);
  if (!L.length) return true;
  return L.indexOf(String(email || '').trim().toLowerCase()) >= 0;
}
/**
 * 6-4 檢查固定 id 的檔這個帳號讀不讀得到（每個檔一次 files.get，只要 id、名稱、能不能改）。
 * @param {Object<string,string|string[]>} ids  {live:'…', kid:'…', music:['…'], …}；空的略過
 * @returns {Promise<{ok:boolean, missing:string[], files:Object<string,{id:string,name:string,canEdit:boolean}>}>} missing＝讀不到的角色（例 live、music.2）
 */
export async function probeFiles(googleFetch, ids) {
  const missing = [], files = {};
  const jobs = [];
  Object.keys(ids || {}).forEach(role => {
    const v = ids[role];
    (Array.isArray(v) ? v.map((id, i) => [role + '.' + (i + 1), id]) : [[role, v]]).forEach(([r, id]) => { if (id) jobs.push([r, String(id)]); });
  });
  for (const [r, id] of jobs) {
    try {
      const f = await googleFetch(`${DRIVE}/${enc(id)}?fields=${enc('id,name,mimeType,capabilities(canEdit)')}`, [FILE_SCOPE]);
      files[r] = { id, name: String(f.name || ''), mimeType: String(f.mimeType || ''), canEdit: !!(f.capabilities && f.capabilities.canEdit) };
    } catch (e) {
      if (e && (e.status === 404 || e.status === 403)) missing.push(r); else throw e;
    }
  }
  return { ok: !missing.length, missing, files };
}
