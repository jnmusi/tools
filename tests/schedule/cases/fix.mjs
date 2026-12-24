// 維修開場白：版號要是線上真正的版號、告訴修的人原始碼在哪，其餘各行與按鈕行為不變。
// 複製出來的文字已轉半形（halfW），所以這裡比對的是半形標點。
const DONE = ['開頭只讀:行程管理 規格;其他文件與頁面原始碼要讀之前先說為什麼。', '只做這件事,目標或標準不清楚先問;改頁面與規格依原則第六節,發布前先說明改動等我確認;做完結案。'];

export default (row, { assert, TODAY }) => {
  const press = async u => {
    await u.click('#btn-fix');
    const r = await u.page.evaluate(() => ({ log: window.__opened, v: window.SCHEDULE_VERSION, spec: window.SCHEDULE_SPEC, doc: S.urls.specDoc, max: PREFILL_MAX, page: location.origin + location.pathname, w: innerWidth }));
    const copy = r.log.filter(x => x.startsWith('copy ')); assert.equal(copy.length, 1, '應該只複製一次');
    return { ...r, text: copy[0].slice(5), link: (r.log.find(x => x.startsWith('link ')) || '').slice(5) };
  };
  // 整段逐行比對：少一行、多一行、換順序都會被抓到
  const same = (r, device, errs) => {
    const md = TODAY.slice(5).replace('-', '/');
    assert.match(r.v, /^\d+\.\d+\.\d+$/); assert.match(r.spec, /^\d+\.\d+$/); assert.doesNotMatch(r.text, /3\.91/);
    const L = r.text.split('\n'), seeing = L.splice(8, 1)[0];
    assert.match(seeing, new RegExp('^正在看:' + TODAY + ' 週.\\(今天\\) \\| 畫面:一般$'));
    assert.deepEqual(L, ['指定對話名稱:維修行程管理器 ' + md, '上游:行程管理器 | 回報到:無', '要做的一件事:修行程管理器的這個問題:', '(在這裡補:看到什麼、原本預期什麼;有截圖一併貼上)', '現場(頁面自動帶入):',
      `頁面:行程管理器 GitHub 版 v${r.v} ${r.page}`, `規格:行程管理 規格(ID ${r.doc};頁面對應 v${r.spec})`,
      '原始碼:repo jnmusi/tools 的 schedule/,各檔第 1 行寫了它管什麼,先看 boot.js 的載入清單找對應的檔;版本號只改 version.js,改版說明寫 CHANGELOG.md;推送前跑 tests/ 裡的檢查。',
      `裝置:${device},寬 ${r.w}px`, '最近錯誤:' + errs, ...DONE]);
  };

  row('維修', '電腦：開場白帶線上版號、規格版號與原始碼位置，並預填開新對話', async u => {
    const r = await press(u); same(r, '電腦', '無');
    assert.equal(new URL(r.link).searchParams.get('q'), r.text, '預填的和複製的要一樣');
    assert.match(await u.text('#fixbox'), /開場白已複製也已預填/);
  });
  row('維修', '手機：開場白內容相同，按鈕換成開專案、不預填', async u => {
    const r = await press(u); same(r, '手機', '無'); assert.equal(r.link, '');
    assert.match(await u.page.evaluate(() => document.getElementById('fixgo').href), /^https:\/\/claude\.ai\/project\/[^?]+$/);
    assert.match(await u.text('#fixbox'), /開場白已複製；按上方按鈕開專案/);
  }, { mobile: true });
  // 頁面自己最多留 3 筆、每筆 200 字；這裡直接塞 5 筆全中文，比實際會發生的更長
  row('維修', '最近錯誤有 5 筆長訊息：全部帶到，網址仍在預填上限內', async u => {
    const msg = '測'.repeat(200);
    await u.page.evaluate(m => localStorage.setItem(ERR_KEY, JSON.stringify([1, 2, 3, 4, 5].map(n => ({ t: Date.now() - n, at: '10:0' + n, k: '掃描', m })))), msg);
    const r = await press(u); same(r, '電腦', [1, 2, 3, 4, 5].map(n => `10:0${n} 掃描:${msg}`).join(';'));
    assert.ok(r.link.length <= r.max, '網址 ' + r.link.length + ' 字元，超過 ' + r.max);
    assert.equal(new URL(r.link).searchParams.get('q'), r.text);
  });
};
