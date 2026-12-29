// Google 登入（Google Identity Services token client）共用模組。
// 原則：純前端、不含密鑰；存取權杖只放在這個模組的變數裡（記憶體），
// 不寫 localStorage / sessionStorage / cookie；重新整理頁面就要重新登入。
import { CLIENT_ID } from './config.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const REFRESH_MARGIN_MS = 5 * 60 * 1000; // 剩 5 分鐘內視為將過期

let accessToken = null;
let expiresAt = 0;
const granted = new Set();
let gisPromise = null;
let refreshTimer = null;
// 預設 true（漸進授權：保留先前已同意的範圍）；signIn(scopes, { includeGrantedScopes:false }) 可只要這次指定的範圍（平板用）
let includeGranted = true;
const listeners = new Set();
// 帳號提示（login_hint）：瀏覽器登了多個 Google 帳號時，續期不再跳「選擇帳號」（續登，會議網頁版第 3 步）。
// 值由各頁讀設定試算表後給（calendars 分頁 personal 的 calendar_id，即本人 Gmail），程式碼不放；只在記憶體。
let loginHint = '';

export class AuthError extends Error {
  constructor(message, type) { super(message); this.name = 'AuthError'; this.type = type || 'auth'; }
}

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.onload = () => (window.google?.accounts?.oauth2 ? resolve() : reject(new AuthError('Google 登入元件載入後找不到 oauth2', 'gis_load')));
      s.onerror = () => { gisPromise = null; reject(new AuthError('無法載入 Google 登入元件（網路或被擋）', 'gis_load')); };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

function emit() {
  const st = getState();
  listeners.forEach(fn => { try { fn(st); } catch (e) { console.error(e); } });
}

/** 訂閱登入狀態變化；回傳取消訂閱的函式。 */
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function getState() {
  const ms = accessToken ? Math.max(0, expiresAt - Date.now()) : 0;
  const signedIn = !!accessToken && ms > 0;
  // expired：這個分頁登入過（還記得同意過的範圍）但權杖已過期或被撤銷。續期只要點一下（prompt:''），不用重新登入（續登，會議網頁版第 3 步）
  return { signedIn, expired: !signedIn && granted.size > 0, minutesLeft: Math.floor(ms / 60000), scopes: [...granted] };
}

// 一次取權杖：每次建一個新的 token client，callback 只服務這一次請求。
function requestToken(scopes, prompt) {
  return loadGis().then(() => new Promise((resolve, reject) => {
    const want = [...new Set([...granted, ...scopes])];
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: want.join(' '),
      include_granted_scopes: includeGranted, // 預設 true：漸進授權，保留先前已同意的範圍
      ...(loginHint ? { login_hint: loginHint } : {}),
      callback: resp => {
        if (resp.error) { reject(new AuthError(`Google 拒絕授權：${resp.error}${resp.error_description ? '（' + resp.error_description + '）' : ''}`, resp.error)); return; }
        // 使用者可能在細項同意畫面取消勾選部分權限。到期換新時 scopes 是空的，改核對先前同意過的那幾項：
        // Google 的 hasGrantedAllScopes 沒給要核對的權限時一律回 false，會誤報「沒有勾選全部」。
        const need = scopes.length ? scopes : [...granted];
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(resp, ...need)) {
          reject(new AuthError('登入時沒有勾選全部需要的權限，請重新登入並全部勾選', 'scope_missing'));
          return;
        }
        accessToken = resp.access_token;
        expiresAt = Date.now() + Number(resp.expires_in || 3600) * 1000;
        String(resp.scope || '').split(/\s+/).filter(Boolean).forEach(s => granted.add(s));
        scheduleRefresh();
        emit();
        resolve(accessToken);
      },
      error_callback: err => {
        // popup_failed_to_open：沒有使用者手勢時瀏覽器擋了彈出視窗；popup_closed：使用者關掉
        reject(new AuthError(`登入視窗沒有完成（${err?.type || 'unknown'}）`, err?.type || 'popup'));
      },
    });
    client.requestAccessToken(prompt === undefined ? {} : { prompt });
  }));
}

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  const wait = Math.max(10_000, expiresAt - Date.now() - REFRESH_MARGIN_MS);
  refreshTimer = setTimeout(async () => {
    try { await requestToken([], ''); }
    catch (e) { emit(); } // 靜默重取失敗：狀態轉為「需要點一下重新登入」，由頁面決定怎麼提示
  }, wait);
}

/** 使用者按「用 Google 登入」時呼叫（必須在點擊事件裡呼叫，才不會被擋彈出視窗）。 */
// 第一次登入用 GIS 預設（select_account），有多個 Google 帳號時讓使用者選對帳號。
// opts.includeGrantedScopes:false＝權杖只含這次指定的範圍（之後的續期也照這個設定）；不給 opts 時行為與原本相同。
// 這個分頁登入過（granted 還在，含 401 後權杖被清掉的情況）就用 prompt:''，不跳選帳號畫面（續登）。
export function signIn(scopes, opts) {
  if (opts && opts.includeGrantedScopes === false) includeGranted = false;
  return requestToken(scopes, accessToken || granted.size ? '' : undefined);
}

/**
 * 取得有效權杖。還有 5 分鐘以上就直接給；將過期或缺範圍時用 prompt:'' 靜默重取
 * （缺範圍時 Google 會跳同意畫面，這就是漸進授權）。
 */
export async function getToken(scopes = []) {
  const missing = scopes.filter(s => !granted.has(s));
  if (accessToken && !missing.length && expiresAt - Date.now() > REFRESH_MARGIN_MS) return accessToken;
  // 快到期但還能用：照用，續期交給排好的背景重取（背景重取沒有使用者點擊，可能被瀏覽器擋）
  if (accessToken && !missing.length && expiresAt - Date.now() > 30_000) return accessToken;
  if (!accessToken && !granted.size) throw new AuthError('尚未登入', 'not_signed_in');
  return requestToken(missing, '');
}

/** 設定帳號提示（讀完設定後呼叫）；格式不像信箱就不用。 */
export function setLoginHint(email) {
  loginHint = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || '')) ? String(email) : '';
}

/** 登出：撤銷權杖並清掉記憶體。 */
export function signOut() {
  const t = accessToken;
  accessToken = null; expiresAt = 0; granted.clear(); clearTimeout(refreshTimer); loginHint = '';
  emit();
  if (t && window.google?.accounts?.oauth2) {
    return new Promise(res => window.google.accounts.oauth2.revoke(t, () => res()));
  }
  return Promise.resolve();
}

export class ApiError extends Error {
  constructor(status, message, url) { super(message); this.name = 'ApiError'; this.status = status; this.url = url; }
}

/** 帶權杖呼叫 Google API；非 2xx 丟出 ApiError（含狀態碼與 Google 回的訊息）。 */
export async function googleFetch(url, scopes = [], init = {}) {
  const token = await getToken(scopes);
  const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    let msg = res.statusText || '';
    try { const j = await res.json(); msg = j?.error?.message || msg; } catch { /* 非 JSON */ }
    if (res.status === 401) { accessToken = null; expiresAt = 0; clearTimeout(refreshTimer); emit(); } // 權杖被撤銷或過期：清掉，點一下續期（續登）
    throw new ApiError(res.status, msg, url);
  }
  if (res.status === 204) return {}; // DELETE 沒有內容
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}
