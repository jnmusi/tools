// 找出一行字裡的藍色：色相 165–265 度算藍；暗紫（例 #1A151D，約 277 度）不算。
// 認得 #rgb、#rrggbb、#rrggbbaa、rgb()、hsl()、顏色名稱，以及圖檔網址裡用 %23 代替 # 的寫法。
const hue = (r, g, b) => { const x = Math.max(r, g, b), d = x - Math.min(r, g, b); if (d < 8 || d / x < .12) return -1; return 60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4); };
const blue = q => q > 165 && q < 265;
const NAMES = /(?<![\w-])(\w*blue|navy|cyan|\w*aqua\w*|teal|\w*turquoise|slategr[ae]y|lightslategr[ae]y|darkslategr[ae]y)(?![\w-])/gi;
export function blues(line) {
  const l = line.replace(/%23/gi, '#').replace(/%28/g, '(').replace(/%29/g, ')').replace(/%2c/gi, ','), out = [];
  for (const m of l.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi)) { const h = m[1].length < 6 ? [...m[1]].map(c => c + c).join('') : m[1]; if (blue(hue(...[0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16))))) out.push(m[0]); }
  for (const m of l.matchAll(/rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)/gi)) if (blue(hue(...m.slice(1, 4).map(x => /%/.test(x) ? parseFloat(x) * 2.55 : +x)))) out.push(m[0] + ')');
  for (const m of l.matchAll(/hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%/gi)) if (blue(+m[1] % 360) && +m[2] >= 12) out.push(m[0] + ')');
  for (const m of l.matchAll(NAMES)) out.push(m[0]);
  return out;
}
// 每次檢查都先拿這幾個試：左邊一定要抓到，右邊一定不能誤擋
export const MUST_CATCH = ['color:#4493f8', 'color:#38f', 'background:#0d1117', "url(\"data:image/svg+xml,%3Csvg stroke='%238a94a3'/%3E\")", 'rgb(20, 60, 200)', 'rgb(20 60 200 / .5)', 'hsl(210 60% 50%)', 'color:steelblue', 'border-color:navy'];
export const MUST_PASS = ['#1A151D', '#29212C', '#F4E6DA', '#355C38', '#BBC591', 'rgba(255,245,250,.07)', "stroke='%236E5A60'", '#D79BB6'];
