/* 照片（第 4 步）。全站只有這個檔可以直接碰 Drive 的檔案端點；試算表仍然只走 LIFE.store（tests/checks/static.mjs 會查）。
   做法：照片先存這台（IndexedDB）→ 傳上 Drive → 傳成功才 LIFE.store.add 記一列。還沒傳的張數用 LIFE.outbox 登記，畫面會一起提醒 */
'use strict';
