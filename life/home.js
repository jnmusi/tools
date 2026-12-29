/* 首頁（第 4 步）：今日摘要、各項入口、今日紀錄。樣式放 log.css */
'use strict';
LIFE.page('home', { title: '今天', nav: '今天', icon: 'home', order: 10, tables: ['meals'],
  sub: function () { var d = LIFE.date(); return (+d.slice(5, 7)) + ' 月 ' + (+d.slice(8, 10)) + ' 日 週' + '日一二三四五六'[new Date().getDay()]; },
  render: function (el) { LIFE.put(el, LIFE.h('section', { class: 'cd' }, LIFE.h('h2', null, '記一筆'), LIFE.entryGrid())); } });
