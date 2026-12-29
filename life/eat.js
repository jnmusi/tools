/* 吃飯節奏（第 3 步）：開吃前的畫面。選餐放 eat-pick.js、用餐中放 eat-run.js、秒數等設定放 eat-set.js，樣式放 eat.css */
'use strict';
LIFE.page('eat', { title: '吃飯節奏', nav: '吃飯', icon: 'eat', order: 20, tables: ['meals', 'foods', 'meal_pace'],
  render: function (el) { LIFE.put(el, LIFE.empty('這一頁還在做。')); } });
