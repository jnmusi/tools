/* 共用元件。會回傳值的元件都是同一個樣子：{ el 放進畫面的節點, get() 取值, set(v) 改值 }；填錯時 get() 丟出看得懂的錯誤，LIFE.save 會接住 */
'use strict';
(function (h) {
  var lay = function () { return document.getElementById('lay'); };

  /* ---- 頁面與入口的登記（畫面由 app.js 擺） ---- */
  LIFE.pages = {}; LIFE.entries = [];
  /* LIFE.page('eat', { title, nav:'吃飯', icon, order, tables:[要讀的表], render(el, arg), leave(), still() }) */
  LIFE.page = function (id, def) { LIFE.pages[id] = def; };
  /* LIFE.entry({ id:'water', name:'喝水', icon:'water', order:20, open(arg) })：首頁和「記一筆」都從這裡列 */
  LIFE.entry = function (def) { LIFE.entries.push(def); LIFE.entries.sort(function (a, b) { return a.order - b.order; }); };
  LIFE.open = function (id, arg) { var e = LIFE.entries.find(function (x) { return x.id === id; }); if (e) e.open(arg); };

  /* ---- 按鈕 ---- LIFE.btn('存', fn, 'p')：p 主要、t 文字、s 小、w 滿寬、d 作廢類 */
  LIFE.btn = function (text, fn, cls, icon) { return h('button', { type: 'button', class: 'b' + (cls ? ' ' + cls : ''), onclick: fn }, icon ? LIFE.icon(icon) : null, text); };
  LIFE.icBtn = function (icon, label, fn) { return h('button', { type: 'button', class: 'ic', 'aria-label': label, title: label, onclick: fn }, LIFE.icon(icon)); };

  /* ---- 面板：手機從底下升起，平板與電腦在中間。返回鍵、Esc、點外面、✕ 都能關 ----
     paper:true 是整張的紙頁（paper.js），樣子和吃飯頁同一套；接著開下一張時背景不動
     var s = LIFE.sheet({ title, sub, body:節點或陣列, foot:[按鈕], wide:true, onclose:fn, stay:true（點外面不關） });  s.close()  s.body.replaceChildren(...) */
  LIFE.sheet = function (o) {
    var body = h('div', { class: 'sb' }, o.body), foot = o.foot ? h('div', { class: 'sf' }, o.foot) : null, down = null;
    var el = h('dialog', { class: 'sheet' + (o.paper ? ' pap' : o.wide ? ' wide' : ''), 'aria-label': o.title, onclose: function () { el.remove(); if (o.paper) LIFE.pa.free(); if (o.onclose) o.onclose(); },
      onpointerdown: function (e) { down = e.target; }, onclick: function (e) { if (e.target === el && down === el && !o.stay) el.close(); } },
    h('div', { class: 'sw' }, h('header', null, h('div', null, h('h2', { tabindex: '-1', autofocus: true }, o.title), o.sub ? h('p', { class: 'm' }, o.sub) : null), LIFE.icBtn('x', '關閉', function () { el.close(); })), body, foot));
    if (o.paper) LIFE.pa.hold(el, !o.stay); lay().append(el); el.showModal();
    return { el: el, body: body, foot: foot, close: function () { if (el.open) el.close(); } };
  };
  /* 問一句：LIFE.ask({ title, text, ok:'作廢', no:'留著', danger:true }).then(function(yes){}) */
  LIFE.ask = function (o) {
    return new Promise(function (res) {
      var yes = false, el = h('dialog', { class: 'ask', role: 'alertdialog', 'aria-label': o.title, onclose: function () { el.remove(); res(yes); } }, h('h2', null, o.title), o.text ? h('p', null, o.text) : null,
        h('div', { class: 'sf' }, LIFE.btn(o.no || '取消', function () { el.close(); }), LIFE.btn(o.ok || '好', function () { yes = true; el.close(); }, o.danger ? 'd' : 'p')));
      lay().append(el); el.showModal();
    });
  };
  /* 底下的一句話：LIFE.toast('記下了')；LIFE.toast('沒有存', { bad:true })；LIFE.toast('記下了', { act:'復原', fn:fn }) */
  var tid = null;
  LIFE.toast = function (text, o) {
    o = o || {}; var t = document.getElementById('toast'); clearTimeout(tid);
    var hide = function () { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); t.hidden = true; };
    LIFE.fill(t, h('span', { class: o.bad ? 'bad' : '' }, text), o.act ? h('button', { type: 'button', onclick: function () { hide(); o.fn(); } }, o.act) : null);
    t.hidden = false; if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
    tid = setTimeout(hide, o.act ? 7000 : 3500);
  };
  /* 存一筆：fn 裡叫 store.add／correct（馬上存進這台）。成功就收面板、說一聲、重畫；失敗把原因說出來，面板留著。
     LIFE.save(function(){ return LIFE.store.add('water_logs', { amount_ml: 250 }); }, { say:'喝水 250 cc', sheet:s, undo:function(row){ LIFE.store.correct('water_logs', row.id, { void:true }); } }) */
  LIFE.save = function (fn, o) {
    o = o || {}; var row;
    try { row = fn(); } catch (e) { LIFE.toast(e.message || '沒有存成', { bad: true }); return undefined; }
    if (o.sheet) o.sheet.close();
    if (o.say) LIFE.toast(o.say, o.undo ? { act: '復原', fn: function () { LIFE.save(function () { return o.undo(row); }, { say: '已復原' }); } } : null);
    LIFE.refresh(); return row;
  };

  /* ---- 表單 ---- */
  LIFE.field = function (label, c, hint) { return h('div', { class: 'fd' }, h('span', { class: 'fl' }, label), c && c.el ? c.el : c, hint ? h('small', { class: 'm' }, hint) : null); };
  /* 下拉：寬度照選到的字。options 是 [{ value, label }] 或字串 */
  LIFE.select = function (o) {
    var L = o.options.map(function (x) { return typeof x === 'object' ? x : { value: x, label: x }; });
    var el = h('select', { class: 'inp', 'aria-label': o.label, onchange: function () { if (o.onchange) o.onchange(get()); } }, L.map(function (x, i) { return h('option', { value: String(i) }, x.label); }));
    var get = function () { return L[el.value] ? L[el.value].value : null; }, set = function (v) { el.value = String(Math.max(0, L.findIndex(function (x) { return x.value === v; }))); };
    set(o.value); return { el: el, get: get, set: set };
  };
  /* 數字：空的是 null。LIFE.num({ label:'熱量', unit:'大卡', min, max, step, value, width:'5em', required }) */
  LIFE.num = function (o) {
    var i = h('input', { type: 'number', inputmode: o.step && o.step < 1 ? 'decimal' : 'numeric', class: 'inp', 'aria-label': o.label, min: o.min, max: o.max, step: o.step || 'any', placeholder: o.placeholder, style: 'width:' + (o.width || '6em'), oninput: function () { if (o.onchange) { var v; try { v = get(); } catch (e) { return; } o.onchange(v); } } });
    var get = function () {
      var s = i.value.trim(), n = Number(s); if (i.validity.badInput) throw new Error((o.label || '這一格') + '要填數字');
      if (!s) { if (o.required) throw new Error((o.label || '這一格') + '還沒填'); return null; }
      if (!isFinite(n) || (o.min !== undefined && n < o.min) || (o.max !== undefined && n > o.max)) throw new Error((o.label || '數字') + (o.max !== undefined ? '要在 ' + (o.min || 0) + ' 到 ' + o.max + ' 之間' : '不能小於 ' + (o.min || 0)));
      if (o.step && o.step >= 1 && !Number.isInteger(n)) throw new Error((o.label || '數字') + '要是整數');
      return n;
    }, set = function (v) { i.value = v === null || v === undefined ? '' : String(v); };
    set(o.value); return { el: h('label', { class: 'nu' }, i, o.unit ? h('span', null, o.unit) : null), get: get, set: set, input: i };
  };
  /* 加減：LIFE.stepper({ label:'份量', value:1, min:0.5, max:10, step:0.5, show:function(v){ return v+' 份'; }, onchange }) */
  LIFE.stepper = function (o) {
    var v = o.value, st = o.step || 1, out = h('output', null), a = LIFE.icBtn('minus', '減少' + (o.label || ''), function () { set(v - st, true); }), b = LIFE.icBtn('plus', '增加' + (o.label || ''), function () { set(v + st, true); });
    var set = function (n, tell) { n = Math.round(n / st) * st; n = Math.round(n * 1000) / 1000; if (o.min !== undefined) n = Math.max(o.min, n); if (o.max !== undefined) n = Math.min(o.max, n); v = n; out.textContent = o.show ? o.show(v) : LIFE.fmt(v); a.disabled = o.min !== undefined && v <= o.min; b.disabled = o.max !== undefined && v >= o.max; if (tell && o.onchange) o.onchange(v); };
    set(v); return { el: h('div', { class: 'stp', role: 'group', 'aria-label': o.label }, a, out, b), get: function () { return v; }, set: set };
  };
  /* 選項鈕：單選回值，multi 回陣列；也拿來當分類篩選。LIFE.chips({ label, options:[{ value, label, dot:'a', note:'3' }], value, multi, none:true（再按一次取消）, scroll:true（一行橫滑）, onchange }) */
  LIFE.chips = function (o) {
    var L = o.options.map(function (x) { return typeof x === 'object' ? x : { value: x, label: String(x) }; }), v = o.multi ? (o.value || []).slice() : o.value === undefined ? null : o.value;
    var on = function (x) { return o.multi ? v.includes(x.value) : v === x.value; };
    var B = L.map(function (x) { return h('button', { type: 'button', class: 'chp', onclick: function () { if (o.multi) v = on(x) ? v.filter(function (y) { return y !== x.value; }) : v.concat([x.value]); else v = on(x) && o.none ? null : x.value; draw(); if (o.onchange) o.onchange(o.multi ? v.slice() : v); } }, x.dot ? h('i', { class: 'dot c-' + x.dot }) : null, x.label, x.note !== undefined ? h('small', null, x.note) : null); });
    var draw = function () { L.forEach(function (x, i) { B[i].setAttribute('aria-pressed', String(on(x))); }); };
    draw(); return { el: h('div', { class: 'chs' + (o.scroll ? ' one' : '') + (o.grid ? ' gr' : ''), style: o.grid ? '--n:' + o.grid : null, role: 'group', 'aria-label': o.label }, B), get: function () { return o.multi ? v.slice() : v; }, set: function (n) { v = n; draw(); } };
  };
  /* 分段切換（兩到四個、字短） */
  LIFE.seg = function (o) { var c = LIFE.chips(o); c.el.className = 'vs'; return c; };
  LIFE.toggle = function (o) { var i = h('input', { type: 'checkbox', role: 'switch', checked: !!o.value, onchange: function () { if (o.onchange) o.onchange(i.checked); } }); return { el: h('label', { class: 'tg' }, h('span', null, o.label), i), get: function () { return i.checked; }, set: function (v) { i.checked = !!v; } }; };
  LIFE.text = function (o) { var i = h(o.lines ? 'textarea' : 'input', { class: 'inp wd', 'aria-label': o.label, placeholder: o.placeholder, value: o.value || '', rows: o.lines, type: o.lines ? null : 'text' }); return { el: i, get: function () { var s = i.value.trim(); if (!s && o.required) throw new Error((o.label || '這一格') + '還沒填'); return s || null; }, set: function (v) { i.value = v || ''; } }; };
  LIFE.time = function (o) { var i = h('input', { type: 'time', class: 'inp', 'aria-label': o.label, value: o.value || '', onchange: function () { if (o.onchange) o.onchange(i.value); } }); return { el: i, get: function () { if (!i.value) throw new Error((o.label || '時刻') + '還沒填'); return i.value; }, set: function (v) { i.value = v || ''; } }; };
  /* 什麼時候：平常就是「現在」，按「改時刻」才出現日期（近 31 天）與時刻。get() 回 Date；改到還沒到的時刻會丟錯
     LIFE.when({ value:Date（要改舊的一筆時給）, days:31, label:'時刻' }) */
  LIFE.when = function (o) {
    o = o || {}; var today = LIFE.date(), days = [], el = h('div', { class: 'wn' }), d, t, open = !!o.value; for (var i = 0; i <= (o.days || 31); i++) days.push(LIFE.addDays(today, -i));
    var build = function (v) { var dv = LIFE.date(v); if (!days.includes(dv)) days.push(dv); d = LIFE.select({ label: '日期', value: dv, options: days.map(function (x) { return { value: x, label: LIFE.dayName(x) }; }) }); t = LIFE.time({ label: o.label || '時刻', value: LIFE.hm(v) }); };
    var draw = function () { if (!open) { LIFE.fill(el, h('b', null, '現在'), LIFE.btn('改時刻', function () { open = true; build(Date.now()); draw(); }, 's')); return; } LIFE.fill(el, d.el, t.el, o.value ? null : LIFE.btn('改回現在', function () { open = false; draw(); }, 't s')); };
    if (open) build(o.value); draw();
    return { el: el, changed: function () { return open; }, get: function () {
      if (!open) return new Date(); var x = LIFE.at(d.get(), t.get());
      if (o.value && LIFE.date(o.value) === d.get() && LIFE.hm(o.value) === t.get()) return new Date(o.value); /* 沒動就連秒數都照舊 */
      if (x.getTime() > Date.now()) throw new Error('這個時刻還沒到'); return x;
    }, set: function (v) { open = true; build(v); draw(); } };
  };

  /* ---- 清單的一列：LIFE.row({ dot:'a', time:'10:05', name, sub, right, pending, onclick }) ---- */
  LIFE.row = function (o) { return h(o.onclick ? 'button' : 'div', { class: 'rw', type: o.onclick ? 'button' : null, onclick: o.onclick }, o.time ? h('time', null, o.time) : null, o.dot ? h('i', { class: 'dot c-' + o.dot }) : null, h('span', { class: 'x' }, h('b', null, o.name), o.sub || o.pending ? h('small', null, o.sub, o.pending ? h('em', null, (o.sub ? '・' : '') + '還沒送出') : null) : null), o.right ? h('span', { class: 'rt' }, o.right) : null); };
  LIFE.empty = function (text, btn) { return h('div', { class: 'emp' }, h('p', null, text), btn); };
  /* 進行中的事（午休倒數、吃到一半）在每一頁最上面放一條：LIFE.live('nap', { text:'午休到 13:20', go:fn })；結束給 null */
  LIFE.lives = {}; LIFE.live = function (id, o) { if (o) LIFE.lives[id] = o; else delete LIFE.lives[id]; LIFE.fill(document.getElementById('live'), Object.keys(LIFE.lives).map(function (k) { var x = LIFE.lives[k]; return h('button', { type: 'button', class: 'lv', 'data-live': k, onclick: x.go }, h('i'), h('span', null, x.text), LIFE.icon('chev')); })); };
})(LIFE.h);
