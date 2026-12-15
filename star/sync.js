// 兩台同步：Google 雲端硬碟「應用程式資料」區（drive.appdata；只有本網站讀得到、不會出現在雲端硬碟清單）裡的一個 live.json。
// 內容：{v:1, updatedAt, device, drafts:{'YYYY-MM-DD|M': 草稿}, tomb:{'YYYY-MM-DD|M': 刪除時刻ms}, running:{date,slot,k,rep,s,ref,untimed}|null, lastDone:{date,slot,k,stars,at}|null}
// 手機：草稿變動 debounce 400ms 寫一次，按開始／完成立即寫；平板：每 meta.tablet_poll_sec 秒讀一次。
// 權杖由 shared/auth.js 管，只在記憶體；這裡只在 localStorage 存裝置隨機 id。
// v12.8.0：兩個以上大人頁不互蓋——寫入前先讀檔（readFirst），交給頁面合併後才寫；合併規則在下面的 mergeDraft／mergeDrafts：
//   草稿按鍵合併；新制草稿（sys:12）鍵內按步驟（k|rep）合併，同一步取 at 較新者，刪掉的步驟記在草稿的 sdel:{k|rep: ms}；
//   刪掉整份草稿改留 tomb（刪除時刻），合併時 tomb 不比草稿舊就刪；tomb 留 TOMB_KEEP_MS（3 天）後清掉。
//   開格子先建的空草稿 at:0（另記 seedAt），任何一台真的有內容的草稿都比它新。平板只讀 drafts，tomb 是另一個欄位，平板不看。

export const APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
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

export const TOMB_KEEP_MS = 3 * 24 * 3600 * 1000;
const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
const stepKey = st => st.k + '|' + (st.rep ? +st.rep : 1);
/** 跟 tomb 比的時刻：有內容用 at，開格子建的空草稿（at:0）用 seedAt */
export function draftTime(d) { return (d && (d.at || d.seedAt)) || 0; }
/** 同一格兩份草稿合併：整格欄位取 at 新者；新制草稿的步驟按 k|rep 合併、同一步取 at 新者，sdel 記的刪除不比步驟舊就刪。 */
export function mergeDraft(a, b) {
  if (!a) return b ? clone(b) : null;
  if (!b) return clone(a);
  const base = (b.at || 0) > (a.at || 0) ? b : a, other = base === a ? b : a, out = clone(base);
  out.at = Math.max(a.at || 0, b.at || 0);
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
 * @param {{googleFetch:Function, onError?:Function, name?:string, readFirst?:boolean, canWrite?:Function, onWritten?:Function}} deps  name：檔名，預設 live.json
 *   readFirst：寫入前先讀檔，getObj(檔案內容或 null) 拿到檔案再決定要寫什麼（大人頁合併用）
 *   canWrite：回 false 就不寫（例如權杖已失效或快到期，避免沒有手勢時跳登入視窗），當成登入失效交給 onError
 *   onWritten(body)：寫成功後呼叫
 */
export function makeSync(deps) {
  const gf = deps.googleFetch, S = [APPDATA_SCOPE];
  let fileId = null, timer = null, pending = null, chain = Promise.resolve();
  const dev = deviceId(), NAME = deps.name || LIVE_NAME, isLive = NAME === LIVE_NAME;

  async function findId() {
    const q = `name='${NAME}'`;
    const r = await gf(`${DRIVE}?spaces=appDataFolder&q=${enc(q)}&fields=${enc('files(id,name,modifiedTime)')}&pageSize=10`, S);
    const f = (r.files || [])[0];
    fileId = f ? f.id : null;
    return fileId;
  }
  /** 讀 live.json；還沒有就回 null。 */
  async function read() {
    if (!fileId) await findId();
    if (!fileId) return null;
    try {
      const r = await gf(`${DRIVE}/${enc(fileId)}?alt=media`, S);
      return r && typeof r === 'object' && r.v ? r : null;
    } catch (e) {
      if (e && e.status === 404) { fileId = null; return null; } // 檔案被刪了：下次寫入時重建
      throw e;
    }
  }
  async function writeNow(obj) {
    const body = Object.assign(isLive ? emptyLive() : {}, obj, { v: 1, updatedAt: new Date().toISOString(), device: dev });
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
  /** 依序寫（不讓兩次寫入交錯）；失敗交給 onError，不丟出。 */
  function enqueue(getObj) {
    chain = chain.then(async () => {
      if (deps.canWrite && !deps.canWrite()) { const e = new Error('not signed in'); e.name = 'AuthError'; e.code = 'not_signed_in'; throw e; }
      const remote = deps.readFirst ? await read() : undefined;
      const body = await writeNow(deps.readFirst ? getObj(remote) : getObj());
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

  return { name: NAME, read, write: writeNow, schedule, now, flush, mergeDrafts, mergeDraft, device: dev, get fileId() { return fileId; } };
}
