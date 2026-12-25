import { timed } from '../fixtures.mjs';
export default (row, { assert, CAL, TODAY }) => {
  row('開頁', '過時的對話自動順延到同時段空檔；自建的事不動', async u => {
    u.fake.db[CAL.ctx].push(timed('late', 0, '09:35', '09:50', '補寄附件', '① 測試專案｜乙案\n② 補寄'), timed('mine', 0, '09:30', '09:55', '自己記的事'));
    await u.click('#btn-rescan'); await u.p.idle();
    assert.ok(u.ev('late').start.dateTime > TODAY + 'T10:05', '沒有順延：' + u.ev('late').start.dateTime);
    assert.equal(u.ev('mine').start.dateTime, TODAY + 'T09:30:00+08:00');
  });
};
