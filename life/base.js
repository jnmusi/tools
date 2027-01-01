/* 共用的小工具：畫節點、日期與數字的寫法、設定、圖示、明暗。頁面程式都掛在 LIFE 底下 */
'use strict';
var LIFE = { env: window.LIFE_ENV, store: window.LIFE_ENV.store, demo: window.LIFE_ENV.demo };

/* 畫節點：LIFE.h('div', {class:'cd', onclick:fn}, '字', 子節點, 元件（有 .el 的）, [陣列], null)。文字一律當文字放，不會變成標籤 */
LIFE.h = function (tag, props) {
  var el = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
  Object.keys(props || {}).forEach(function (k) {
    var v = props[k]; if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  LIFE.put(el, kids); return el;
};
LIFE.put = function (el, kids) { [].concat(kids).forEach(function (c) { if (Array.isArray(c)) LIFE.put(el, c); else if (c && c.el) el.append(c.el); else if (c !== null && c !== undefined && c !== false) el.append(c); }); return el; };
LIFE.fill = function (el) { el.textContent = ''; return LIFE.put(el, Array.prototype.slice.call(arguments, 1)); };
LIFE.ICONS = { home: '<path d="M4 11.5L12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', eat: '<path d="M7 4v7.5M4.5 4v4a2.5 2.5 0 0 0 5 0V4M7 11.5V20M16.5 13V4c-2 .8-3.2 3-3.2 6 0 2 1.2 3 3.2 3zM16.5 13v7"/>', plus: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7"/>', minus: '<path d="M5 12h14"/>', chev: '<path d="M7 10l5 5 5-5"/>', back: '<path d="M14.5 6l-6 6 6 6"/>',
  meal: '<path d="M4 12h16a8 8 0 0 1-5 7.4V20H9v-.6A8 8 0 0 1 4 12zM9 8.5c0-1.5 1.2-1.5 1.2-3M13.5 8.5c0-1.5 1.2-1.5 1.2-3"/>', supp: '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M9.7 9.3l4.6 5.4"/>', water: '<path d="M12 4c3.5 4.2 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.8 5.5-10z"/>', body: '<circle cx="12" cy="6" r="2.5"/><path d="M5 11.5h14M12 11v5M12 16l-3 5M12 16l3 5"/>', stretch: '<circle cx="12" cy="7.5" r="2.3"/><path d="M5 4l7 7.5L19 4M12 11.5V16l-3 5M12 16l3 5"/>', nap: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5 7.5 7.5 0 1 0 19 14.5zM15 4.5h4l-4 4.5h4"/>',
  play: '<path d="M8 5.5l10 6.5-10 6.5z"/>', pause: '<path d="M8.5 6v12M15.5 6v12"/>', stop: '<path d="M7 7h10v10H7z"/>', sound: '<path d="M4 10v4h3.5L12 18V6L7.5 10zM15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>', mute: '<path d="M4 10v4h3.5L12 18V6L7.5 10zM16 10l4 4M20 10l-4 4"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18zM12 15.5v-4M12 9.5h.01"/>', edit: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>' };
LIFE.icon = function (k) { var t = document.createElement('template'); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (LIFE.ICONS[k] || '') + '</svg>'; return t.content.firstChild; };

/* ---- 日期與時間 ---- */
LIFE.p2 = function (n) { return String(n).padStart(2, '0'); };
LIFE.date = function (t) { var d = t === undefined ? new Date() : new Date(t); return d.getFullYear() + '-' + LIFE.p2(d.getMonth() + 1) + '-' + LIFE.p2(d.getDate()); };
LIFE.hm = function (t) { var d = t === undefined ? new Date() : new Date(t); return LIFE.p2(d.getHours()) + ':' + LIFE.p2(d.getMinutes()); };
/* 某一天的某個時刻 → Date */
LIFE.at = function (date, hm) { var a = date.split('-').map(Number), b = hm.split(':').map(Number); return new Date(a[0], a[1] - 1, a[2], b[0], b[1]); };
LIFE.addDays = function (date, n) { var a = date.split('-').map(Number); return LIFE.date(new Date(a[0], a[1] - 1, a[2] + n)); };
LIFE.dayName = function (date) { var n = Math.round((LIFE.at(date, '12:00') - LIFE.at(LIFE.date(), '12:00')) / 864e5); return n === 0 ? '今天' : n === -1 ? '昨天' : n === 1 ? '明天' : (+date.slice(5, 7)) + '/' + (+date.slice(8, 10)) + ' 週' + '日一二三四五六'[LIFE.at(date, '12:00').getDay()]; };
/* 分鐘 → 1 小時 30 分；秒數 → 3:05 */
LIFE.mins = function (m) { m = Math.round(m); var h = Math.floor(m / 60), x = m % 60; return [h ? h + ' 小時' : '', x || !h ? x + ' 分' : ''].filter(Boolean).join(' '); };
LIFE.clock = function (ms) { var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + LIFE.p2(m) : m) + ':' + LIFE.p2(s % 60); };
/* 數字：最多一位小數、千分位；沒有值給「—」 */
LIFE.fmt = function (n) { return n === null || n === undefined || isNaN(n) ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-US'); };

/* ---- 設定：值都在試算表。沒有設定時回 null，畫面照「沒設定」處理，不自己補數字 ---- */
LIFE.settings = [];
LIFE.val = function (r) { var v = r.setting_value; if (v === null || v === '') return null; if (r.value_type === 'boolean') return /^true$/i.test(v); if (r.value_type === 'integer' || r.value_type === 'number') { var n = Number(v); return isFinite(n) ? n : null; } return v; };
LIFE.cfg = function (key, code) { var r = LIFE.settings.find(function (x) { return x.setting_key === key && (x.option_code || '') === (code || ''); }); return r ? LIFE.val(r) : null; };
/* 清單類：[{code, value, unit}]，照排序 */
LIFE.cfgList = function (key) { return LIFE.settings.filter(function (x) { return x.setting_key === key; }).map(function (x) { return { code: x.option_code, value: LIFE.val(x), unit: x.unit }; }).filter(function (x) { return x.value !== null; }); };
/* 改設定＝同名稱再新增一列。型別、單位、說明照原本那一列；原本沒有這個設定時由 extra 給 { value_type, unit, description } */
LIFE.setCfg = function (key, value, code, extra) {
  var r = LIFE.settings.find(function (x) { return x.setting_key === key && (x.option_code || '') === (code || ''); }) || extra;
  if (!r || !r.value_type) throw new Error('沒有這個設定：' + key);
  LIFE.store.add('settings', { setting_key: key, option_code: code || null, value_type: r.value_type, setting_value: value === null || value === undefined ? null : String(value), unit: r.unit, sort_order: r.sort_order, description: r.description });
  return LIFE.loadCfg();
};
LIFE.loadCfg = function (fresh) { return LIFE.store.read('settings', { fresh: fresh }).then(function (d) { LIFE.settings = d.settings; }); };

/* ---- 記在這台裝置的小東西（進行到一半的一餐、午休到點時刻等）。假資料模式分開放 ---- */
LIFE.keep = function (key, v) { var k = 'life-' + (LIFE.demo ? 'demo-' : '') + key, S = LIFE.demo ? sessionStorage : localStorage; try { if (v === undefined) return JSON.parse(S.getItem(k)); if (v === null) S.removeItem(k); else S.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };

/* ---- 明暗：預設跟著窗外，和首頁的房間同一個判斷（house/index.js 的 modeOf）：白天與傍晚淺、夜裡深，不看裝置的深色模式。明確選了淺色或深色就照選的 ---- */
LIFE.outside = function (t) { var n = (t === undefined ? new Date() : new Date(t)).getHours(); return n >= 6 && n < 16 ? 0 : n >= 16 && n < 19 ? 1 : 2; };
LIFE.THEME = 'life-theme';
LIFE.theme = function (t) { if (document.documentElement.dataset.theme === t) return; document.documentElement.dataset.theme = t; document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { if (!m.dataset.o) m.dataset.o = m.content; m.content = t === 'dark' ? '#26272A' : m.dataset.o; }); };
LIFE.themeNow = function () { try { return localStorage.getItem(LIFE.THEME) || ''; } catch (e) { return ''; } };
LIFE.setTheme = function (t) { try { if (t) localStorage.setItem(LIFE.THEME, t); else localStorage.removeItem(LIFE.THEME); } catch (e) { /* 這次有效就好 */ } LIFE.theme(t || (LIFE.outside() === 2 ? 'dark' : 'light')); };
LIFE.setTheme(LIFE.themeNow());
setInterval(function () { if (!LIFE.themeNow()) LIFE.theme(LIFE.outside() === 2 ? 'dark' : 'light'); }, 30000); /* 天黑了跟著暗下來 */
