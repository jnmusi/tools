/* 拿首頁自己的資料檔。只拿同資料夾、列在 files.js 裡的；網址帶內容代號，sw.js 存過就不再下載 */
const V = new URL(import.meta.url).search,
  {FILES} = await import('./files.js' + V);

const url = name => {
  if (!FILES[name]) throw new Error('沒有這個檔：' + name);
  return new URL('./' + name + '?v=' + FILES[name], import.meta.url).href;
};
const get = async name => {
  const r = await fetch(url(name));
  if (!r.ok) throw new Error(name + ' ' + r.status);
  return r;
};
export const json = async name => (await get(name)).json();

/** 解開 .bin：gzip 裡是一個分量一個分量、位元組分開放的差值（house-split.py 的 pack） */
const KIND = {u1: [Uint8Array, 1], i1: [Int8Array, 1], u2: [Uint16Array, 2], u4: [Uint32Array, 4], f4: [Float32Array, 4]};
export async function bytes(name) {
  const r = await get(name);
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export function unpack(raw, arrays) {
  const out = {};
  let at = 0;
  for (const [name, kind, comps, n] of arrays) {
    const [T, w] = KIND[kind],
      buf = new ArrayBuffer(n * comps * w),
      u = new (w === 4 ? Uint32Array : w === 2 ? Uint16Array : Uint8Array)(buf);
    for (let c = 0; c < comps; c++) {
      for (let b = 0; b < w; b++) for (let i = 0, k = c; i < n; i++, k += comps) u[k] |= raw[at++] << (8 * b);
      for (let i = 1, k = c + comps; i < n; i++, k += comps) u[k] += u[k - comps];
    }
    out[name] = new T(buf);
  }
  return out;
}

/** 圖：先解好碼再交出去，畫上去時才不會頓一下 */
export async function image(name) {
  const i = new Image();
  i.src = url(name);
  await i.decode();
  return i;
}
