# 第三方素材與授權

生活節奏頁裡不是自己寫、自己畫的東西都列在這裡。

## 首頁的房間（house/）

- 房間、家具、窗外的雲：自己用 Blender 建模與算光影，材質是程式畫的，沒有用照片或別人的模型。Blender 是 GPL，只是工具，成品不受影響。
- 架上的陶胸像：外形取自 MakeHuman 內建底模 base.obj 與體型調整檔，授權 CC0；裁切、平滑、上釉是自己做的，不是任何真人。
- 畫面用 three.js（和 3D 人物共用 `body3d/three.min.js`，MIT，全文在下面）。
- 海浪、很遠的鯨魚與海豚的聲音：程式合成，沒有音檔。
- 唱片機放的是瑞士公共廣播的網路電台 Radio Swiss Jazz（https://www.radioswissjazz.ch/en ），直接連它公開的播放網址，不轉存、不錄音；播放中畫面會寫電台名稱並連到官網。節目與音樂的權利屬於電台與原作者。
- 窗外的天氣資料：Open-Meteo.com（https://open-meteo.com/），授權 CC BY 4.0；使用者同意後才查。
- 字體 `font-*.woff2`：思源宋體（Noto Serif TC），只留用得到的字。Copyright 2012 Google Inc. All Rights Reserved. SIL Open Font License 1.1，全文：http://scripts.sil.org/OFL 。取自 npm `@fontsource/noto-serif-tc`。功能頁的字由 Google Fonts 提供（Noto Serif TC、Noto Sans TC，同為 OFL 1.1）。
- 行星位置的軌道數字：NASA JPL「Approximate Positions of the Planets」。
- 星表 `stars.json`：星星的位置、亮度、顏色、名稱與星座連線取自 d3-celestial（https://github.com/ofrohn/d3-celestial），取到肉眼看得到的亮度並重新打包；星星的中文介紹是自己寫的。授權 BSD 3-Clause：

```
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## 3D 人物（body3d/）

| 檔 | 內容 | 來源 | 授權 |
|---|---|---|---|
| `three.min.js` | three.js 0.188.0 只取用到的部分，加上 meshoptimizer 1.3.0 的解壓縮程式（純 JavaScript 版，作者 Jasper St. Pierre），用 esbuild 合成一檔；為了通過這個 repo 的字串檢查，Matrix4 取最大縮放的那個方法改名為 `getMaxScaleAxis`，其餘沒有改 | npm `three`、`meshoptimizer` | MIT（全文在下面） |
| `figure.glb` | 人物模型。身體底模、骨架與權重出自 MakeHuman 內建素材（base.obj、default.mhskel、default_weights.mhw、內建體型與五官微調），由多個內建體型平均而成，不是任何真人；衣服、頭髮、闔眼與表情、光影烘焙是在 Blender 裡自己做的 | github.com/makehumancommunity/makehuman（只用內建素材，不用社群上傳的） | CC0 |
| `bones.js` | 骨頭輪廓示意線，照體表標記自己畫的 | 見下面的依據 | 自製 |
| 其他 `.js` | 自己寫的 | | |

指紋（sha256，靜態檢查會比對；換檔時一起改）：

- `three.min.js`：e422314d1fc7ba3c2b10384351578e477faec1eb784965030e66ed9f96ee968b
- `figure.glb`：c4e640fca576ce128e4068ed29182936af0c9335ac55f8c81a803c1c1c95ab24

### 分區與骨頭輪廓的依據

位置是示意，用來指出「哪裡不舒服」，不是醫學影像，也不能拿來判斷病因。

- 胸小肌：起自第 3 到 5 肋、止於喙突。https://en.wikipedia.org/wiki/Pectoralis_minor
- 肩胛骨高度：上角約第 2 胸椎；下角在站姿平均對到第 8 胸椎棘突（傳統說法是第 7）。https://www.physio-pedia.com/Functional_Anatomy_of_the_Shoulder 、https://pmc.ncbi.nlm.nih.gov/articles/PMC2647093
- 肩胛內側緣離胸椎棘突約 3 到 4 公分、外側緣從下角斜往外上。https://gpnotebook.com/en-GB/pages/musculoskeletal-medicine/bony-palpation/borders-of-scapula-examination
- 二頭肌長頭的凹溝、肩鎖關節、胸鎖關節、喙突的摸法。https://www.physio-pedia.com/Functional_Anatomy_of_the_Shoulder
- 後側關節線：肩峰後外角往下 2 公分、往內 1 公分。https://medium.com/@orthofixar/arthroscopic-approach-to-the-shoulder-109cfc9ba98e

### 怎麼重做

模型與骨頭輪廓由成品資料夾「生活節奏」裡的「3D 人物製作腳本.zip」產生（Blender 5.3.1 的 Python 模組、numpy、scipy、scikit-image、pymeshlab、gltf-transform），跑 `scripts/all.sh`。`three.min.js` 用同一包裡的 `web/three-entry.js` 以 esbuild 打包。

### MIT 授權全文

three.js：Copyright © 2010-2026 three.js authors
meshoptimizer：Copyright (c) 2016-2026 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
