/* 保健品（第 4 步）：今天該吃的、吃了幾次、逾期、剩量與盤點、近 31 天補記。樣式放 log.css */
'use strict';
(function (h) {
  var G = LIFE.log, T = ['supplements', 'supplement_schedule', 'supplement_logs'], n = function (v) { return LIFE.fmt(v) + ' 顆'; }, PART = [['am', '早'], ['noon', '午'], ['pm', '晚']], part = function (t) { var x = t.getHours(); return x < 11 ? 'am' : x < 16 ? 'noon' : 'pm'; };
  var add = function (x, t, dose) { return LIFE.store.add('supplement_logs', { supplement_code: x.supp.supplement_code, supplement_name: x.supp.supplement_name, schedule_code: x.code, scheduled_at: x.at, dose_count: dose === undefined ? x.dose : dose, occurred_at: t }); };
  var open = function () {
    var date = LIFE.date(), view = 'day', gulp = '', real = false, d = null, just = '', when = 0, had = 0, body = h('div', { class: 'log-supp' }), off = G.listen(function () { draw(); });
    var off2 = LIFE.store.onStatus(function (q) { if (had && !q.pending && body.querySelector('.rw em')) draw(); had = q.pending; }); /* 送完了，把「還沒送出」拿掉 */
    var s = LIFE.sheet({ title: '保健品', wide: true, body: body, onclose: function () { off(); off2(); } });
    /* 按下就鎖住這一列，連點不會記兩筆 */
    var log = function (x, t, dose) { if (x.busy) return; x.busy = true; var r = LIFE.save(function () { return add(x, t, dose); }); /* 不另外跳一句話：格子自己會變，也不蓋住別格 */ if (r) { just = gulp = r.id; when = Date.now(); LIFE.buzz([14, 50, 24]); G.tell(); } else x.busy = false; };
    var back = function (r) { if (LIFE.save(function () { G.drop('supplement_logs', [r]); return true; }, { say: '已復原' })) G.tell(); };
    /* 點一列：今天的記現在；補以前的，記應吃的時刻，或上面選「現在吃的」 */
    var tap = function (x) { log(x, date === LIFE.date() || real ? new Date() : x.at); };
    var at = function (x) {
      var past = x.at.getTime() <= Date.now(), w = LIFE.when(past ? { value: x.at } : { label: '時刻' }), dose = LIFE.stepper({ label: '顆數', value: x.dose, min: .5, max: 20, step: .5, show: n });
      var q = LIFE.sheet({ title: x.supp.supplement_name, sub: '應吃 ' + G.stamp(x.at), body: [LIFE.field('什麼時候吃的', w), LIFE.field('吃了幾顆', dose)], foot: [LIFE.btn('記下', function () { var t; try { t = w.get(); } catch (e) { LIFE.toast(e.message, { bad: true }); return; } q.close(); log(x, t, dose.get()); }, 'p')] });
    };
    /* 藥盒的一格：一種一格，點一下就是吃掉。吃過的是空格加勾、過了時刻的有黃框、還沒到的蓋著（還是可以先吃） */
    var cell = function (x) {
      var today = date === LIFE.date(), k = d.supplements.findIndex(function (p) { return p.supplement_code === x.supp.supplement_code; }), act = x.log && x.log.id === gulp, pic = !x.log || act ? LIFE.art.pills(k, x.dose) : null; if (act) { pic.classList.add('art-gulp'); gulp = ''; }
      return h('div', { class: 'log-do' + (x.log ? ' done' : x.late ? ' late' : ' wait') + (act ? ' act' : ''), 'data-dose': x.code }, h('button', { type: 'button', class: 'log-tk', onclick: function () { if (!x.log) tap(x); else if (x.log.id !== just || Date.now() - when > 700) G.open('supplement_logs', x.log); } },
        h('span', { class: 'log-well' }, pic, x.log ? h('i', { class: 'log-ck' }, LIFE.icon('ok')) : null), h('b', null, x.supp.supplement_name), h('small', null, [n(x.dose), x.label].filter(Boolean).join('・')),
        h('span', { class: 'rt' }, x.log ? (LIFE.date(x.log.occurred_at) === date ? '' : LIFE.dayName(LIFE.date(x.log.occurred_at)) + ' ') + LIFE.hm(x.log.occurred_at) + ' 吃了' : LIFE.hm(x.at) + (x.late ? (today ? ' 逾期' : ' 沒記到') : ' 還沒到'))),
      x.log ? (x.log.id === just ? LIFE.btn('復原', function () { back(x.log); }, 's') : null) : LIFE.btn('改時刻', function () { at(x); }, 't s')); /* 面板開著時底下那句話按不到，所以復原放在格子裡 */
    };
    var day = function () {
      var today = LIFE.date(), days = []; for (var i = 0; i <= 31; i++) days.push({ value: LIFE.addDays(today, -i), label: LIFE.dayName(LIFE.addDays(today, -i)) });
      var L = LIFE.rules.dayDoses(date, d.supplements, d.supplement_schedule, d.supplement_logs), ate = L.filter(function (x) { return x.log; }).length, late = L.filter(function (x) { return x.late; }).length;
      var more = d.supplement_logs.filter(function (r) { return r.local_date === date && !L.some(function (x) { return x.log && x.log.id === r.id; }) && !r.schedule_code; });
      var yes = LIFE.addDays(today, -1), first = L.length && date === today && L[0].at.getTime() > Date.now() ? LIFE.rules.dayDoses(yes, d.supplements, d.supplement_schedule, d.supplement_logs).filter(function (x) { return !x.log; }).length : 0;
      return [h('div', { class: 'log-sh' }, h('p', { class: 'log-n', role: 'status' }, h('b', null, ate + '/' + L.length), ' 次已吃', late ? h('em', null, late + ' 次' + (date === today ? '過了時刻還沒吃' : '沒有記到')) : null), LIFE.select({ label: '哪一天', value: date, options: days, onchange: function (v) { date = v; real = false; draw(); } })),
        first ? h('button', { type: 'button', class: 'log-tip', onclick: function () { date = yes; real = true; draw(); } }, '昨天還有 ' + first + ' 次沒吃，現在補記', LIFE.icon('chev')) : null,
        date === today ? null : LIFE.seg({ label: '補記的時刻', value: real, options: [{ value: false, label: '照應吃的時刻記' }, { value: true, label: '現在才吃' }], onchange: function (v) { real = v; } }),
        L.length ? h('div', { class: 'log-case' }, PART.map(function (P) { var C = L.filter(function (x) { return part(x.at) === P[0]; }); return C.length ? h('section', { 'aria-label': P[1] }, h('h3', null, LIFE.art.sky(P[0]), P[1]), h('div', { class: 'log-cells' }, C.map(cell))) : null; })) : LIFE.empty(d.supplements.length ? '服用時刻表是空的。' : '保健品清單是空的，在「生活數據」填好後按「更多」裡的重新讀取。'),
        more.length ? h('div', { class: 'rows' }, h('p', { class: 'm' }, '時刻表以外多吃的'), more.map(function (r) { return LIFE.row({ dot: 'g', time: LIFE.hm(r.occurred_at), name: r.supplement_name, right: n(r.dose_count), pending: r._pending, onclick: function () { G.open('supplement_logs', r); } }); })) : null];
    };
    var stock = function () {
      return [h('p', { class: 'm mt0' }, '點一項可以重新盤點，之後每吃一次自動扣。瓶子裡是剩下的量，滿的是一盒或盤點時的數量；虛線的還沒盤點過。'), d.supplements.length ? h('div', { class: 'rows' }, d.supplements.map(function (p) {
        var v = LIFE.rules.stock(p, d.supplement_logs), low = v !== null && p.low_stock_count !== null && v <= p.low_stock_count;
        var row = LIFE.row({ name: p.supplement_name, sub: v === null ? '還沒盤點過' : LIFE.dayName(LIFE.date(p.stock_counted_at)) + '盤點 ' + n(p.stock_count) + (v < 0 ? '，吃的比盤點的多，請重新數' : low ? '，該補貨了' : ''), right: v === null ? '去盤點' : '剩 ' + n(Math.max(0, v)), pending: p._pending, onclick: function () { count(p, v); } });
        row.prepend(LIFE.art.bottle(v === null ? null : v / Math.max(p.units_per_box || 0, p.stock_count, v, 1), low)); return row;
      })) : LIFE.empty('保健品清單是空的。')];
    };
    var count = function (p, v) {
      var num = LIFE.num({ label: '現在有幾顆', unit: '顆', min: 0, step: 1, required: true, width: '5.5em' }), extra = LIFE.stepper({ label: '多吃的顆數', value: 1, min: .5, max: 20, step: .5, show: n });
      var q = LIFE.sheet({ title: p.supplement_name, sub: v === null ? '還沒盤點過' : '算起來剩 ' + n(Math.max(0, v)), body: [LIFE.field('現在手上總共有幾顆', h('div', { class: 'log-ln' }, num.el, LIFE.btn('存盤點', function () {
        /* 改清單＝同代號整列再新增一列，其他欄照抄 */
        var row = {}; Object.keys(LIFE.env.tables.supplements.cols).forEach(function (k) { row[k] = p[k]; });
        if (LIFE.save(function () { return LIFE.store.add('supplements', Object.assign(row, { stock_count: num.get(), stock_counted_at: new Date() })); }, { say: '盤點好了', sheet: q })) G.tell();
      }, 'p')), '把開過的和沒開的都算進去' + (p.units_per_box ? '，一盒 ' + n(p.units_per_box) : '')),
        LIFE.field('時刻表以外多吃了一次', h('div', { class: 'log-ln' }, extra.el, LIFE.btn('記下', function () { if (LIFE.save(function () { return LIFE.store.add('supplement_logs', { supplement_code: p.supplement_code, supplement_name: p.supplement_name, dose_count: extra.get() }); }, { say: '記下了：' + p.supplement_name, sheet: q })) G.tell(); })))] });
    };
    var draw = async function () {
      if (!s.el.open) return; try { d = await LIFE.store.read(T); } catch (e) { LIFE.fill(body, LIFE.empty('讀不到保健品清單：' + e.message, LIFE.btn('再讀一次', draw, 'p'))); return; }
      var keep = body.scrollTop; LIFE.fill(body, LIFE.seg({ label: '看哪一種', value: view, options: [{ value: 'day', label: '服用' }, { value: 'stock', label: '剩量' }], onchange: function (v) { view = v; draw(); } }), view === 'day' ? day() : stock()); body.scrollTop = keep;
    };
    draw();
  };
  var edit = function (r) {
    var dose = LIFE.stepper({ label: '顆數', value: r.dose_count, min: .5, max: 20, step: .5, show: n });
    G.form({ table: 'supplement_logs', title: r.supplement_name, edit: r, whenLabel: '什麼時候吃的', sub: r.scheduled_at ? '應吃 ' + G.stamp(r.scheduled_at) : '時刻表以外多吃的', fields: [LIFE.field('吃了幾顆', dose)], data: function () { return { dose_count: dose.get() }; } });
  };
  G.kind('supplement_logs', { cat: 'supp', dot: 'g', label: '保健品', name: function (r) { return r.supplement_name; }, right: function (r) { return n(r.dose_count); }, sub: function (r) { return !r.scheduled_at ? '時刻表以外' : '應吃 ' + (LIFE.date(r.scheduled_at) === r.local_date ? '' : LIFE.dayName(LIFE.date(r.scheduled_at)) + ' ') + LIFE.hm(r.scheduled_at); },
    more: function (r) { return [['應吃時刻', r.scheduled_at ? G.stamp(r.scheduled_at) : '時刻表以外'], ['顆數', n(r.dose_count)]]; }, edit: edit });
  LIFE.entry({ id: 'supp', name: '保健品', icon: 'supp', order: 20, open: open });
})(LIFE.h);
