/* 吃飯節奏：秒數、分鐘、提示音與震動的設定（第 3 步）。值存進試算表的設定；沒設定過的格子是空的，不自己補數字 */
'use strict';
(function (h) {
  var ROWS = [['pace.chew_sec', '每一口嚼幾秒', 's', 1, 120, '每一口大約嚼幾秒'], ['pace.rest_sec', '放下餐具停幾秒', 's', 0, 120, '每一口吞下後放下餐具停幾秒'], ['pace.default_min', '一餐預設幾分鐘', 'min', 1, 180, '一餐預設幾分鐘']];
  var SW = [['pace.sound_enabled', '提示音', '用餐提示音開關'], ['pace.vibration_enabled', '震動', '用餐震動開關']];
  LIFE.eat.settings = function () {
    var can = 'vibrate' in navigator, F = ROWS.map(function (r) { return LIFE.num({ label: r[1], unit: r[2] === 's' ? '秒' : '分鐘', min: r[3], max: r[4], step: 1, required: true, value: LIFE.cfg(r[0]), width: '5em' }); }), G = SW.map(function (r) { return LIFE.toggle({ label: r[1], value: LIFE.cfg(r[0]) === true }); });
    var s = LIFE.sheet({ title: '節奏設定', sub: '下一餐開始照新的來。提示音和震動平常不開，想要再開', body: [h('div', { class: 'eat-set' }, ROWS.map(function (r, i) { return h('div', { class: 'eat-line' }, h('span', null, r[1]), F[i]); }), G), can ? null : h('p', { class: 'm' }, '這台裝置不能震動，換手機才會有。')],
      foot: [LIFE.btn('試聽', function () { LIFE.beep('go'); if (G[1].get()) LIFE.buzz(120); }, '', 'sound'), LIFE.btn('存起來', function (e) {
        var wait = [], b = e.currentTarget, ok = false; b.disabled = true; LIFE.save(function () {
          var V = F.map(function (f) { return f.get(); }).concat(G.map(function (g) { return g.get(); })); /* 全部看過沒問題才存，不會只存一半 */
          ROWS.concat(SW).forEach(function (r, i) { var num = i < ROWS.length; if ((num ? LIFE.cfg(r[0]) : LIFE.cfg(r[0]) === true) !== V[i]) wait.push(LIFE.setCfg(r[0], V[i], null, { value_type: num ? 'integer' : 'boolean', unit: num ? r[2] : null, description: num ? r[5] : r[2] })); }); ok = true;
        }, { say: '設定存好了' });
        if (!ok) { b.disabled = false; return; }
        setTimeout(s.close, 400); /* 面板晚一點收：連按的第二下還落在停用的按鈕上，不會點到底下 */
        if (wait.length) Promise.all(wait).then(function () { if (!LIFE.eat.now) LIFE.refresh(); }).catch(console.warn);
      }, 'p')] });
  };
})(LIFE.h);
