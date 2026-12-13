// 兩台同步：Google 雲端硬碟「應用程式資料」區（drive.appdata；只有本網站讀得到、不會出現在雲端硬碟清單）裡的一個 live.json。
// 內容：{v:1, updatedAt, device, drafts:{'YYYY-MM-DD|M': 草稿}, running:{date,slot,k,rep,s,ref,untimed}|null, lastDone:{date,slot,k,stars,at}|null}
// 手機：草稿變動 debounce 400ms 寫一次，按開始／完成立即寫；平板：每 meta.tablet_poll_sec 秒讀一次。
// 權杖由 shared/auth.js 管，只在記憶體；這裡只在 localStorage 存裝置隨機 id。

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

/**
 * @param {{googleFetch:Function, onError?:Function, name?:string}} deps  name：檔名，預設 live.json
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
    chain = chain.then(() => writeNow(getObj())).catch(e => { if (deps.onError) deps.onError(e); });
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

  return { name: NAME, read, write: writeNow, schedule, now, flush, device: dev, get fileId() { return fileId; } };
}
