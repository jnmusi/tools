// 檔案選擇器（Google Picker）共用模組：讓這個帳號用 drive.file 範圍取得「指定那幾個檔」的使用權。
// drive.file 只看得到本網站建立的檔與使用者在選擇器裡選過的檔；別人建立、分享過來的同步檔，要在這裡選一次才讀寫得到（每個帳號一次）。
// API 金鑰與 Cloud 專案編號從設定試算表 meta（picker_api_key、picker_app_id）讀，程式碼不放。權杖照舊只在 shared/auth.js 的記憶體。
// 頁面的 CSP 要允許：script-src https://apis.google.com；frame-src https://docs.google.com https://drive.google.com；
//   style-src／img-src 的 Google 網域見 setup/index.html。
import { getToken } from './auth.js';

export const PICKER_SCOPE = 'https://www.googleapis.com/auth/drive.file';
// 同步檔（json）、音樂格子（固定 octet-stream）、兌換庫與工單表（試算表）
export const PICKER_MIME = ['application/json', 'application/octet-stream', 'application/vnd.google-apps.spreadsheet'];
const API_SRC = 'https://apis.google.com/js/api.js';
let loading = null;

export class PickerError extends Error { constructor(m, code) { super(m); this.name = 'PickerError'; this.code = code || 'picker'; } }

/** 載入 Picker（只載一次）。 */
export function loadPicker() {
  if (window.google && window.google.picker) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const done = () => window.gapi.load('picker', { callback: resolve, onerror: () => { loading = null; reject(new PickerError('檔案選擇器載入失敗', 'load')); } });
      if (window.gapi && window.gapi.load) { done(); return; }
      const s = document.createElement('script');
      s.src = API_SRC; s.async = true;
      s.onload = () => (window.gapi && window.gapi.load ? done() : reject(new PickerError('檔案選擇器載入後找不到 gapi', 'load')));
      s.onerror = () => { loading = null; reject(new PickerError('無法載入檔案選擇器（網路或被擋）', 'load')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/**
 * 開檔案選擇器，只列出 fileIds 那幾個檔（這個帳號看得到的才會出現），可複選。
 * @param {object} o
 * @param {string[]} o.fileIds   要選的檔案 id
 * @param {string}   o.apiKey    meta picker_api_key
 * @param {string}   o.appId     meta picker_app_id（Cloud 專案編號）
 * @param {string}   [o.title]   選擇器標題
 * @param {string[]} [o.mimeTypes] 預設 PICKER_MIME
 * @returns {Promise<{action:'picked'|'cancel', docs:{id:string,name:string,mimeType:string}[]}>}
 */
export async function pickFiles(o) {
  if (!o || !o.apiKey || !o.appId) throw new PickerError('設定試算表 meta 還沒有 picker_api_key 或 picker_app_id', 'config');
  const ids = (o.fileIds || []).map(String).filter(Boolean);
  if (!ids.length) throw new PickerError('沒有要選的檔', 'empty');
  const token = await getToken([PICKER_SCOPE]);
  await loadPicker();
  const P = window.google.picker;
  return new Promise(resolve => {
    const view = new P.DocsView(P.ViewId.DOCS)
      .setFileIds(ids.join(','))
      .setMimeTypes((o.mimeTypes || PICKER_MIME).join(','))
      .setIncludeFolders(false)
      .setSelectFolderEnabled(false)
      .setMode(P.DocsViewMode.LIST);
    const picker = new P.PickerBuilder()
      .addView(view)
      .enableFeature(P.Feature.MULTISELECT_ENABLED)
      .enableFeature(P.Feature.NAV_HIDDEN)
      .setMaxItems(ids.length)
      .setOAuthToken(token)
      .setDeveloperKey(o.apiKey)
      .setAppId(String(o.appId))
      .setOrigin(location.protocol + '//' + location.host)
      .setLocale('zh-TW')
      .setTitle(o.title || '選取要使用的檔案')
      .setCallback(data => {
        const act = data[P.Response.ACTION];
        if (act === P.Action.PICKED) {
          const docs = (data[P.Response.DOCUMENTS] || []).map(d => ({ id: String(d[P.Document.ID] || ''), name: String(d[P.Document.NAME] || ''), mimeType: String(d[P.Document.MIME_TYPE] || '') }));
          resolve({ action: 'picked', docs });
        } else if (act === P.Action.CANCEL) resolve({ action: 'cancel', docs: [] });
      })
      .build();
    picker.setVisible(true);
  });
}
