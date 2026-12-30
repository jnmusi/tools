// 全站共用設定：只放 OAuth 用戶端 ID 與設定試算表 id，不放任何個人資料。
// 兩個值由擁有者部署前填入；OAuth 用戶端 ID 本來就會出現在網頁，不是密鑰。
export const CLIENT_ID = '637862917731-6lgva1i816evbp9c2d0ep1atu6jpic0g.apps.googleusercontent.com';
export const SETTINGS_SHEET_ID = '1KqjqMy-c_ugk81Pqm4cbp9vSjz_ZtVh1LrbqVw0W6wI';
// 星星管理室的設定試算表（沒權限的人讀不到；id 公開無妨）
export const STAR_SETTINGS_SHEET_ID = '1e4sSiRKm1_R6VLlaCYmwRt27tt8XUorncY7zoBqlqP4';
// 投資模擬的設定試算表（規則數字、漲跌機率、兩個資料檔的 id；沒權限的人讀不到）
export const MONEY_SETTINGS_SHEET_ID = '1yIHc1dqokgaVXOWwcCJqAt1wO50V3Kng1J3x4qDrcD4';
// 生活節奏的試算表「生活數據」（紀錄、清單、設定都在裡面；沒權限的人讀不到）
export const LIFE_SHEET_ID = '1XVJemCAnZ_LAIdBfvk7WxAPFdHdUyg7sd9WqQ7MZyr8';
// 手錶小程式寫的舊表：生活節奏頁只讀它的一個分頁，不寫
export const WATCH_SHEET_ID = '1HdEDn5BWWh9NRBKj7wY-KVSk5HdanbxlG-wC3Tn_68k';

// 設定試算表 meta 分頁 schema_version 必須等於這個值，否則停下來報錯。
export const SCHEMA_VERSION = 1;

export function isConfigured() {
  return !CLIENT_ID.startsWith('REPLACE_') && !SETTINGS_SHEET_ID.startsWith('REPLACE_');
}
