/* 兩頁都要用的算法（規格書第四節），只算不畫、不碰畫面 */
'use strict';
LIFE.rules = {};
/* 一天吃了多少：傳進當天有效的 meals。energy、protein 沒有任何一餐填就是 null；atLeast＝有餐點沒填齊，畫面要寫「至少」 */
LIFE.rules.dayTotal = function (meals) {
  var o = { count: meals.length, energy: null, protein: null, energyAtLeast: false, proteinAtLeast: false };
  meals.forEach(function (m) {
    if (m.energy_kcal === null) o.energyAtLeast = true; else o.energy = (o.energy || 0) + m.energy_kcal;
    if (m.protein_g === null) o.proteinAtLeast = true; else o.protein = (o.protein || 0) + m.protein_g;
    if (m.is_nutrition_complete === false) o.energyAtLeast = o.proteinAtLeast = true;
  });
  return o;
};
/* 品項（端上來的總量）＋吃了幾成 → 餐點表的三個欄。items：[{energy_kcal, protein_g}]，已乘份量 */
LIFE.rules.mealNumbers = function (items, eatenPct) {
  var p = (eatenPct === null || eatenPct === undefined ? 100 : eatenPct) / 100, full = true;
  var sum = function (k) { var has = items.filter(function (i) { return i[k] !== null && i[k] !== undefined; }); if (has.length < items.length) full = false; return has.length ? Math.round(has.reduce(function (n, i) { return n + i[k]; }, 0) * p * 10) / 10 : null; };
  var e = sum('energy_kcal'), g = sum('protein_g');
  return { energy_kcal: e, protein_g: g, is_nutrition_complete: items.length ? full : null };
};
/* 同一個時刻記了兩次（兩個入口各記一次）只算較早的一筆；早晚用最初那一列的寫入時間比 */
LIFE.rules.doses = function (logs) {
  var best = new Map(), out = [];
  logs.forEach(function (r) {
    if (!r.schedule_code || !r.scheduled_at) { out.push(r); return; }
    var k = r.schedule_code + '|' + Date.parse(r.scheduled_at), b = best.get(k);
    if (!b || Date.parse(r._created_at) < Date.parse(b._created_at)) best.set(k, r);
  });
  return out.concat(Array.from(best.values())).sort(function (a, b) { return Date.parse(a.occurred_at) - Date.parse(b.occurred_at); });
};
/* 某一天該吃的，照時刻排。logs 要含隔天的：過了午夜才吃，看的是應吃時刻的日期。
   回 [{ code, supp, at:Date, dose, label, log（吃了才有）, late（過了時刻還沒吃） }] */
LIFE.rules.dayDoses = function (date, supplements, schedule, logs, now) {
  var eaten = new Map(); LIFE.rules.doses(logs).forEach(function (r) { if (r.schedule_code && r.scheduled_at) eaten.set(r.schedule_code + '|' + r.scheduled_at.slice(0, 10), r); });
  return schedule.map(function (s) {
    var supp = supplements.find(function (x) { return x.supplement_code === s.supplement_code; }); if (!supp) return null;
    var at = LIFE.at(date, s.dose_time), log = eaten.get(s.schedule_code + '|' + date) || null;
    return { code: s.schedule_code, supp: supp, at: at, dose: s.dose_count, label: s.time_label, log: log, late: !log && at.getTime() < (now === undefined ? Date.now() : now) };
  }).filter(Boolean).sort(function (a, b) { return a.at - b.at || (a.supp.sort_order || 0) - (b.supp.sort_order || 0); });
};
/* 剩幾顆；沒有盤點過回 null，不推算。logs 要從盤點時刻讀起 */
LIFE.rules.stock = function (supp, logs) {
  if (supp.stock_count === null || !supp.stock_counted_at) return null;
  var from = Date.parse(supp.stock_counted_at);
  return supp.stock_count - LIFE.rules.doses(logs).filter(function (r) { return r.supplement_code === supp.supplement_code && Date.parse(r.occurred_at) >= from; }).reduce(function (n, r) { return n + (r.dose_count || 0); }, 0);
};
