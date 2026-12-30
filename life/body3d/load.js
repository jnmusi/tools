/* 拿模型檔。整個 body3d/ 只有這裡連網路，而且只拿同一個資料夾裡的模型（靜態檢查會看） */
export const model = async v => { const r = await fetch('./body3d/figure.glb' + v); if (!r.ok) throw new Error('模型讀不到（' + r.status + '）'); return r.arrayBuffer(); };
