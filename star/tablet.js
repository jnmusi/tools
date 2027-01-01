/* 星星管理室 v12 平板畫面（星星駕駛艙 /tools/cockpit/ 載入）。四種畫面：
   等待（大人還沒開格：下一格還沒做的步驟像小星球在星空裡慢慢飄）→ 圖卡（大人開了今天的格、沒在計時：他選下一步）
   → 計時（大圖、注音名稱、mm:ss 與「參考 N 分」，暫停時停住）→ 完成（tablet_done 10 秒）。
   每 meta.tablet_poll_sec 秒讀 live.json（只讀）；他選的下一步只寫 kid.json，不碰 live.json。不顯示當天累計星數。
   插圖來自設定試算表 steps.art（SVG 原始碼），只用 <img src="data:..."> 顯示；含 script、事件屬性或外部連結的一律不用，改用 icon，再沒有用 ⭐。
   語音（zh-TW）：開始、過一半、到參考時間（都照扣掉暫停的實際時間，暫停中不講）、暫停、繼續、完成幾顆、整格完成。兩台時鐘差不處理。
   v12.4.0：畫面上每個中文字都帶注音（window.ZY）；計時時鐘外圍一圈進度環，到參考時間剛好填滿，超過停在滿格換顏色、不出聲，不計時的步驟不顯示；
   錯誤只顯示「連不上，請找爸爸媽媽（S1）」，原文寫到主控台與 kid.json 的 err（大人頁今天的新制面板顯示）。
   v12.4.1：等待畫面音樂（window.KIDMUSIC）：等待畫面、下一格還有沒做的步驟、過了該格開放時刻（meta open_m／open_n）才放，每次最多 10 分鐘，點畫面再放，右下靜音鈕；
   他自己暫停（meta kid_pause_max_min／kid_pause_per_step、texts kid_pause_reasons）：平板先停住並寫 kid.json 的 kpause，手機頁面讀到才真的扣時間；
   手機套用的進度看 running.kpo（套用中）／kpd（已扣完），平板只在手機還沒扣時自己扣，不重複。
   v12.4.2：等待畫面時鐘連點三下試播音樂 30 秒（不看時段與靜音）。
   v12.4.3：試播時先嗶一聲、講一句語音，底部顯示診斷行（只有英數字）；他點圖卡選一步時唸出來（texts voice_picked，預設只唸步驟名稱）。
   v12.4.4：試播改成連點三下開始、再連點三下停止，沒停最多 10 分鐘（同平常上限）。
   v12.4.5：等待畫面音樂的開始時刻改看 meta music_from_m／music_from_n（沒填照開放時刻）；平板放一整夜、登入過期跳出「點一下繼續」時音樂照樣放。
   v12.5.0：音樂不再等點畫面才放（瀏覽器不准才顯示「點一下畫面」），圖卡畫面也放；計時畫面左半邊是碼表、插圖移到右邊；
   完成時講「N 顆星」後接歡呼與煙火聲（KIDMUSIC.celebrate）和煙火動畫；手機撤銷完成時回到計時畫面；
   平日早上離家倒數（meta leave_m／leave_bar_min／leave_voice_min）：每個畫面底部一條倒數條、背景越來越紅、到點各講一次，手機記了離家那步就收起來。
   v12.6.1：計時畫面碼表往中間靠（兩欄左右留白、碼表在左欄置中）；參考時間顯示「分鐘」；圖卡畫面背景也有流星；要等的圖卡把「🔒 某某之後」改成貼在卡片上緣的小標，不再多佔一行（離家倒數條出現、卡片變矮時不會擠出框）。
   v12.6.0：等待畫面拿掉飄浮的步驟圖，改成鮮豔流星不定時劃過；音樂開關改由管理室控制（live.json 的 musicOff），平板不放靜音鈕；
   他按暫停時語音提示（texts voice_kid_pause）；晚上故事倒數（meta leave_n 等，記了故事那步或終點就收起來）；
   整格送出時顯示總結頁（lastSlotDone.sum：幾顆星、準時幾步、哪幾步下次可以快一點、連續達標幾天），語音與歡呼，點一下或 60 秒後收起。
   v12.8.0：提醒語音每句有三到四種說法（texts 可用「|」分隔自己的說法，只有一種時補內建的），隨機但不連續重複；
   參考時間前 1 分鐘、前 10 秒各提醒一次（參考不到 2 分鐘只提醒前 10 秒）；超過參考時間後照引擎的給星界線，還有兩顆星以上每 1 分鐘鼓勵一次、只剩一顆星每 30 秒一次；
   幾句相隔不到 7 秒時只講比較重要的（開始＞到參考時間＞分段引導＞前 10 秒＞過一半＞前 1 分鐘＞鼓勵）；
   steps 的 guide 欄（段名 分鐘|…）計時到每段開始時唸段名；steps 的 music 欄（1／2）這一步計時時放那一首背景音樂，沒填照舊不放；
   離家／故事倒數的語音後面加「還有 N 步」（N＝這一格還沒好的計時與不計時步驟）。
   v12.9.1：早上的過時提醒過了 leave_m 滿 LATE_M_MAX_MIN 分鐘就停（晚上不變）。
   v12.10.2：截止型畫面的收尾時刻改顯示 meta dl_line3（語音不變：開始一次、dl_warn 與 dl_stop 各一次）。
   v12.11.0：搬平板再開始（steps move=1，running.mv＝{at 大人按開始的時刻, go 開始鈕按下或自動的時刻}）：計時還沒開始，畫面先出現大開始鈕並唸 texts voice_move；
            待命第 meta move_warn_sec 秒唸 voice_move_warn；他按開始鈕（寫 kid.json 的 kmove）或滿 move_wait_sec 秒自動，唸 voice_move_go，
            再照 voice_countdown（預設「5、4、3、2、1，開始」，以「、」「，」分段）在開始前每秒唸一段，最後一段剛好在真正開始的時刻；
            真正開始＝go＋move_lead_sec 秒（手機照同一個算法寫 running.s，平板在手機還沒寫之前自己先算），之後的提醒都從真正開始起算，不再唸開始那句。
            定時重複提醒（steps repeat_sec）：計時中每隔這麼多秒唸一句 texts voice_repeat（可用「|」寫多種說法），比 nudge 重要、比其他提醒都不重要；
            參考時間不滿 1 分鐘時畫面與語音的 {min} 改說「N 秒」；分段引導的段長可寫秒（settings-map 的 ms）；
            texts 有寫 voice_guide_first／voice_guide_next 時只用那幾種說法（不補內建的「換」「接下來」）。
   v12.12.0：鎖住的圖卡更暗全灰，小標列出 after 裡還沒好的步驟（兩步以上一步一行、用「、」接，三步以上只列前兩步加「等」）；
            定時提醒句先用 steps repeat_text（只用填的那幾句），沒填照 texts voice_repeat；間隔先看管理室提醒設定（live.json remind，0＝不提醒），沒設定照 repeat_sec，
            正在計時時設定改了就照新間隔重排（已經過了的不補講）；live.json musicQuiet＝true 時等待與計時音樂乘 meta music_quiet_ratio（預設 0.5），語音與完成音效不變。
   v12.13.0：平日早上過了離家時刻（meta leave_m）、這一格有啟用離家規則（meta leave_cap_m）時，計時畫面參考那一行下面多一行「最多 N 顆星」
            （texts kid_leave_cap，可用 {n}；沒填用內建通用說法）；截止型、等候、第二次以上的步驟不顯示。
            完成的語音與畫面照手機算好的星數（lastDone.stars）；放假日讀 live.json 的 off（手機寫的），放假不套用。
   v12.14.0：分段引導的倒數段（guide 段名整個用方括號包起來，例「[5、4、3、2、1] 5s」）從那段開始每秒唸一個（同搬平板倒數的分段）；
            晚上故事步驟記了有聽時講一次 texts voice_story_rule（空白不講）；截止型 meta dl_judge=0 時收尾時刻顯示 dl_stop。
   v12.15.0：離家規則改成「照規則算完再扣一顆、最少留一顆」（engine leaveCut），可與超時疊加：那一行的 N＝現在完成會拿幾顆
            （計時步驟照碼表與沒來叫算出星數再扣一顆；不計時步驟 untimed_star 扣一顆），扣之前就只有一顆（沒來叫、star_max 1）不顯示；
            超時鼓勵的「只剩一顆每 30 秒」也算進扣星（projStars）。
            平板心跳：kid.json 多兩欄 hb（平板最後一次輪詢的時刻，ISO 字串）、seen（平板最後一次讀到的 live.json 的 updatedAt，讀到空檔為 null），
            給管理端顯示「平板已收到」「平板沒回應」。每次輪詢（成功或失敗；權杖失效那次不算）都更新並寫一次 kid.json；
            同一次輪詢已經因為別的事寫過就不另寫；上一筆 kid.json 還沒寫完時這次心跳跳過（不排隊），選步驟、暫停、開始、錯誤照舊一定寫，也帶最新的 hb、seen。
   v12.16.0：安靜模式（steps quiet=1，新制 timed／untimed）：這一步計時中不唸計時進度類的語音——過一半、前 1 分鐘、前 10 秒、到參考時間、超時鼓勵（含只剩一顆每 30 秒）、
            定時重複提醒、分段引導（含倒數段）、問一句（nudge），截止型的 dl_warn／dl_stop 兩句也算進度類不唸；也不放這一步的計時音樂（steps music）。
            照講：開始、暫停、繼續、完成幾顆星、整格完成與總結、他選了哪一步、他按暫停、搬平板待命與倒數、離家／故事倒數與過了時間的「還有 N 步」、故事規則那句。
            畫面（碼表、進度環、離家那一行）與星數（engine.js）都不變。
            等候步驟的新聞（steps news=1 的 kind wait、STAR.news 至少一則〔texts news_1–news_3〕）：等候中原本的圖、名稱與「等候中」換成新聞區——
            上緣一行小字（這一步的名稱・等候中）、一則一張插圖（texts news_N_art，同 steps art 只當 data: 圖片）＋一句話加注音，底部小圓點表示第幾則；
            每 meta news_sec 秒（預設 15）自動換下一則，點一下也換（v12.21.0 起改成「下一則」按鈕，見下）；只有一則時不換、不顯示圓點；不唸新聞。等候結束就回到原本畫面。
            新聞區在計時畫面（#tb-main）裡、不是蓋在最上層，登入過期的「點一下繼續」、底部錯誤行、離家倒數條照舊在它上面。
   v12.10.0：等候步驟（running.wait）顯示等候畫面：圖、名稱、「等候中」，不跑碼表與進度環、不講話；
            截止型步驟（running.dl）顯示「某某中」與收尾時刻，不跑碼表與進度環、不講一般提醒，只在 meta dl_warn 講一次 voice_dl_warn、dl_stop 講一次 voice_dl_stop；
            被別的步驟暫停的截止型步驟回到圖卡（小標「繼續」）；晚歸模式（草稿 late）過了 meta late_extra_until 只顯示 late=1 的步驟，「還有 N 步」只算 late=1；
            終點停用（days=off）時倒數條在 0 步也收起；總結頁加「選任務 N 分 M 秒」與本週目標（lastSlotDone.sum.pick／goal）；補做時（同一步又在計時）收起完成畫面。
   v12.9.0：開始後幾分鐘問一句（steps 的 nudge 欄，分鐘）：只有計時步驟、沒在暫停時講，句子照提醒語音的輪用方式（texts voice_nudge 可自訂）；
            跟別的提醒相隔不到 GAP 時讓給別的提醒（優先級最低）。
            過了時間的提醒：早上過了 leave_m、晚上過了 leave_n 以後，這一格還有沒好的步驟就每 60 秒講一句還有幾步（texts voice_leave_late／voice_story_late），
            一直講到 0 步、送出、或記了終點（晚上記了故事那步或終點）為止（倒數條照舊到點 30 分後收起，提醒不跟著停）；暫停中不講；7 秒內剛講過或馬上要講步驟提醒就延到那句後 7 秒。
   v12.8.2：總結頁改成慶祝風格（明亮底色、彩帶、大字「完成了！」），加每一步拿幾顆星的橫向長條（步驟資料來自平板讀過的 live.json 草稿），
   以及和上一次同一格（上一次早上／晚上）比總星數（比上次少時不顯示比較）；上一次的總星數記在這台平板的 localStorage（SUM_HIST_KEY），沒有就只顯示這次；試跑不比、不記。
   steps 的 minor 欄＝1 的小步驟（很快就好、不擋總結的那種）：其他步驟都好了、只剩小步驟時，那一步的完成畫面之後自動跳到總結頁（每一格一次）；沒填 minor 照舊。
   v12.16.1：挑要顯示的格時先看 live.json 的 cur（手機正在記的那一格），沒有或那一格不在了照舊規則；畫面不變。
            他按暫停時那一句（texts voice_kid_pause）程式裡的預設改成不含步驟名稱的通用說法；原本的句子放設定試算表 texts。
   v12.18.0：週六結算與存星目標（6-6）。資料都來自 live.json（管理室寫）：kidview（可用星數、要結算的那一週與星數、價目三層、上架的項目）、goal、kidAck。
            等待畫面：要結算的那一週還沒結算（週六起到結算完，大人可以晚幾天結）時左右並排——左邊標題、時鐘、等大人按開始，右邊結算卡
            （🌟、週六結算、目標名稱、一行狀態、點這裡 ›；不放數字）；其他時候右上角小牌子（目標名稱＋進度條，不寫數字；沒有目標寫「還沒選目標」）。
            結算畫面：上排 ‹ 回去｜週六結算｜這週 ★N（有週六加星時小字「含週六加 N」，字可由 texts settle_cx 改）；左邊圓窗（目標的圖：兌換庫 icon 欄，沒有用 🎁），
            右邊一欄靠左：我的目標：名稱／進度條＋「已存 A／P 顆　還差 N 顆」或「可以換了！」／一句問題或狀態／按鈕。達成時「換！」「先存著」，下一排「換目標」。
            選目標畫面：每層一行層名（圖示、名稱 · 價錢 顆）＋最多 3 張上架項目卡，右上「就選這個」。進度一律看可用星數（跨週累積），不是這週的。
            他選的目標、他的申請（換／先存著）寫 kid.json 的 goalPick＝{id,at}、req＝{kind,id,at,week}，每次寫 kid.json（含心跳）都帶著；
            開機從讀到的 kid.json 接回來，讀到之前不送新申請。管理室回覆（live.json kidAck.req＝申請的 at）才清掉申請，顯示換好了或先存著；
            換好了的那一次播寶箱打開動畫（約 3 秒：寶箱晃、開蓋、星星噴出、目標的圖升起，再出現「換好了！」與名稱；同一次回覆只播一次，記在這台的 localStorage；
            減少動態時直接顯示結果）。畫面上的字與語音都可由設定試算表 texts 的 settle_* 改（沒填用內建的字與注音）。
            一句一行：放不下就縮字（最多縮到 85%，且不小於 1316×689 時的 30px，選目標畫面 24px），data-fit 標的元素才縮。
   v12.19.0：等候新聞。等候步驟的新聞改看大人在管理室核可或勾選的（window.STAR_NEWS＝../star/news.js：設定表 news 分頁＋live.json news，
            timeline 取三則、新的放第一）；news 分頁開機讀一次、之後每 10 分鐘、live.json 的 news 變了（最快 30 秒一次）再讀；
            算出來一則都沒有（沒有分頁、讀不到、都下架了）就照舊放 texts news_1–news_3。畫面、換則、圓點都不變。
   v12.25.0：① 三個主題各一首背景音樂（見 themeTick）；② 新聞改每天三則（../star/news.js），週末與放假日的等待畫面多一顆「今天的新聞」。
   v12.19.1：每週的候選看那一週自己的勾選（live.json news.picks，見 ../star/news.js 開頭）；這支檔案的程式不變。
   v12.21.0：① 只剩小步驟時自己跳過總結的格記在這台的 localStorage（star12-autosum，只留今天的）：同一格的正式送出（lastSlotDone）來了，
            不管自己跳的總結頁還開著或已收起、平板有沒有重開，都只安靜換成正式數字（收起了就安靜地再打開），不講話、不放煙火（原本補講的本週目標那一句也不講）。
            ② 等候步驟的新聞不再每 news_sec 秒自動換、點畫面也不換；兩則以上時底部圓點旁有「下一則」按鈕，最後一則再按回到第一則（meta news_sec 照讀、不再使用）。
            ③ steps done_text（選填）：這一步完成時，在完成語音（voice_done）之後接著唸（排在後面、不打斷；「|」分隔多句輪流，可用 {step}），唸完才歡呼；留白照舊。
            ④ live.json 的 running 所在那一格，在它開始之後已經送出（lastSlotDone.at 比 running 開始晚）：不顯示那個 running（舊版管理室送出時沒清掉等候步驟）。
   v12.26.0：① 步驟設定照那一格的日期拿（steps from／until，defOf 帶日期；下一格的步驟與「還有 N 步」也看草稿裡記的起點，steps arrive_by）。
            ② 分級給星（meta over_band_*，算法在 engine）：那天起計時畫面參考下面多一行「現在完成幾顆星」（texts kid_now_stars，可用 {n}；過了離家時刻那一行 kid_leave_cap 出現時只顯示它；star_max 1 以下不顯示）；
            超時鼓勵只有剛好 1 顆每 30 秒，0 顆改唸 texts voice_over_zero_m／voice_over_zero_n（早上／晚上），最多每 1 分鐘一次。
            ③ steps pick_text：他點這一步的圖卡時接在 voice_picked 後面唸；他沒點過、大人直接開始，就接在開始那句後面唸一次（每一格每一步一次）。
            ④ 他在平板的暫停：meta kid_pause_nocap 的原因不限時，不倒數、不自動繼續。平板在暫停中重新整理，繼續鈕會回來（照 kid.json 的 kpause 或 running.kpo 接回）。
            ⑤ 不給星的步驟（star_max 0）：完成唸 texts voice_done_nostar，畫面、完成列、總結都不寫 0 顆。照時間算到 0 顆的一般步驟照樣寫 0。
   v12.27.0：手機直接調步驟與時間，平板只讀。① 圖卡、還有幾步、計時、給星照草稿的當天調整 adj 與 live.json 的長期調整 plan（算法在 engine）；他選的那一步被拿掉就清掉選擇。
            ② 離家、聽故事的倒數、過時提醒、扣星那一行都問 engine goalAt：週末與放假日大人當天選了才有，平日當天選不要就沒有；時刻改了，到點的話照新的時刻再講。
            ③ 熄燈（meta sleep_n）：前 5 分鐘與到點各講一次（texts voice_sleep_soon／voice_sleep_now），條件在 engine sleepCue；晚上那格送出後草稿會刪，所以最後看到的那一份記在這台（star12-night，只留今天的）。
            ④ 步驟專用音樂（管理端「背景音樂」上傳，place＝'s|M或N|步驟'）：計時那一步時先放它，一直循環到做完；先抓好、還沒抓到就照原本的，放不出來也退回原本的。
   v12.28.0：① 送出後大人又打開來改、或步驟都做完放著的格，不再一直佔著圖卡畫面（openCell、engine kidShows）；晚上送出後不會跳回早上那格。
            ② steps days 的 holiday／school 照 live.json 的 off 算（算法在 engine；手機開格時同一次就寫 off，不會先畫錯一版）。
            ③ 步驟的歌改成歌單（內建的 ../cockpit/a/music/w1.mp3 等＋上傳的，順序與開關看 live.json bgm['s|M或N|步驟']）：接著上次那首的下一首放、一首放完接下一首，
               抓不到的跳過；開始時還沒抓好就先放原本的，抓好了等這一首放完才換。
   v12.29.0：steps wear（today／tomorrow）：計時畫面參考時間下面多一塊「照氣溫選好的一套衣服」（計時、不計時、搬平板待命、截止型都有），選到或開始那一步時接在 pick_text 後面唸一次。
            氣溫由平板直接向 Open-Meteo 查，對照表在設定表 wear 分頁，一天只選定一套、差很多才換（算法在 ./wear.js；window.STAR_WEAR）。沒有那一天的資料就整塊不顯示、不唸。
   v12.29.1：過了熄燈時刻、或大人記了今晚沒聽故事，就不再提聽故事（engine storyState）：故事倒數條收起；每分鐘的「還有 N 步」照講到做完或送出，改唸 texts voice_sleep_late；
            正在做的那一步已經 0 顆時改唸 voice_over_zero_sleep。兩句都選填，沒填用內建說法。
   v12.29.2：界線提前到聽故事時刻（和熄燈時刻看先到的）：到點只講那一句「聽故事時間到了」，倒數條多留 1 分鐘就收起，之後都不提故事；texts voice_story_late 不再用。
   v12.30.0：倒數型步驟（steps countdown）：碼表從參考時間倒數到 0:00 就停住，下面換成「時間到，請大人來看」；只在開始、剩 countdown 分、時間到各講一次（texts voice_cd_start／voice_cd_warn／voice_cd_stop），
            過一半、前 1 分、定時提醒、超時鼓勵都不講。早上還沒倒數完就到了收尾時刻（meta dl_stop）也講一次。完成照舊由大人在手機按。
   v12.31.0（工單 SK-025～SK-027）：① 整格的總結：新管理端送出的正式格（lastSlotDone.hold）留到大人按「結束回顧」（live.json sumEnd.of＝那一次送出的時刻）才收，
            手機開始記別的格、有步驟在計時、換日也收；他點畫面只在數字和明細之間翻。試跑與平板自己跳的總結照舊 60／75 秒。
            ② 送出那一刻上一步的完成畫面還在演：等它演完才進總結（sumWaitTick）；收尾演到一半換成正式數字時，那一句照講。
            ③ 會問一句的暫停（engine kidAsk；meta kid_pause_ask_min／_wait_min／_from）：滿幾分唸一次 texts voice_kp_ask，再過一下大人沒有按「繼續暫停」（running.kpx）
            就到期：平板的碼表從到期那一刻接著走，結束由手機記（running.kpd），平板不寫結束時刻。
            ④ live.json goalLock：選目標、換目標的鈕與選目標頁收起來，目標牌與進度照舊。
            ⑤ 過了離家時刻可以扣到 0 顆（engine leaveCapOf 的 floor；meta leave_floor0_from）：「最多 N 顆星」那一行 N 可以是 0。
   v12.31.1（工單 SK-030）：goalLock 時週六結算卡與「上週的週六結算還沒做」那一句只在週六當天出現，週日到週五回到目標小牌子；沒關時照舊留到結算完。 */
(function(){
'use strict';
var ST=window.STAR, SY=window.SYNC, KF=window.KIDFILE, AUTH=window.STAR_AUTH, fillT=window.STAR_TEXT, E=window.STAR_ENGINE, ZY=window.ZY, MU=window.KIDMUSIC||null, SC=window.KIDSCENE||null; /* v12.23.0 場景（../cockpit/scene.js）：沒載入時畫面與行為照舊 */
var KP=ST.kidPause||{maxMin:0,perStep:0,reasons:[]}, KP_ON=KP.maxMin>0&&KP.perStep>0&&KP.reasons.length>0, MUSIC_MAX=10*60000, MUTE_KEY='star12-music-mute';
var $=function(id){return document.getElementById(id)};
var POLL=Math.max(1,+ST.tabletPollSec||2)*1000, DONE_MS=10000;
var S={goalPick:null,req:null,kidBaseRead:false,kidPend:false,stView:null,stSel:null,stAt:0,result:null,stSig:'',cardSig:'',chipSig:'',stSpoke:{},animUntil:0,fitWant:false,running:null,cell:null,live:null,pick:null,pickCell:null,lastDoneKey:null,slotDoneKey:null,lastDone:null,first:true,spoken:{},doneUntil:0,doneTry:false,authLost:false,unlocked:false,lastRead:'',err:'',timer:null,tilesSig:'',floatSig:'',mainSig:'',doneSig:'',view:'',refSig:'',hintSig:'',waitSig:'',footSig:'',ringSig:'',kpick:null,kerr:null,kerrSent:0,kp:null,kpUsed:{},kpPicking:null,kpSig:'',mute:false,mus:{at:0,capped:false},waitN:0,waitSlot:'',seen:{},majorLeft:{},autoDone:{},pendSum:null,rawRun:null,mvGo:{},mvSpoken:{},kmv:null};
S.mute=false; /* v12.6.0 由管理室控制（live.json musicOff） */
function isOff(d){ var o=S.live&&S.live.off; return Array.isArray(o)&&o.indexOf(d)>=0; }
E.setOffDays(isOff); /* v12.13.0 放假日（手機寫進 live.json） */
var T_DEFAULT={voice_picked:'{step}',voice_leave:'還有 {min} 分鐘就要出門了。',voice_leave_now:'出門時間到了！',voice_story_leave:'還有 {min} 分鐘就要聽故事了。',voice_story_now:'聽故事時間到了！',voice_kid_pause:'要暫停嗎？一次只能暫停一下。',voice_slot_sum:'你拿到 {stars} 顆星！',voice_streak:'連續 {days} 天達標，太厲害了！',voice_try_more:'明天再加油！'};
T_DEFAULT.voice_done_nostar='{step}完成！'; /* v12.26.0 不給星的步驟 */
T_DEFAULT.voice_kp_ask='暫停比較久了，好了就按繼續。'; /* v12.31.0 暫停滿幾分問一句（可用 {reason}、{step}） */
T_DEFAULT.voice_dl_warn='快要收尾了，準備收拾。'; T_DEFAULT.voice_dl_stop='時間到，收起來。'; /* v12.10.0 截止型步驟的兩句（texts 可自訂） */
T_DEFAULT.voice_sleep_soon='再 {min} 分鐘就要熄燈睡覺了。'; T_DEFAULT.voice_sleep_now='熄燈睡覺的時間到了。'; /* v12.27.0 */
T_DEFAULT.voice_cd_start='{step}，{min} 分鐘，開始。'; T_DEFAULT.voice_cd_warn='還有 {min} 分鐘。'; T_DEFAULT.voice_cd_stop='時間到，停下來，請大人來看。'; /* v12.30.0 倒數型步驟 */
/* v12.11.0 搬平板再開始的幾句（texts 可自訂） */
T_DEFAULT.voice_move='請大人幫忙把平板搬過去，好了就按開始。'; T_DEFAULT.voice_move_warn='再不按就要自動開始了。'; T_DEFAULT.voice_move_go='{step}，準備開始。'; T_DEFAULT.voice_countdown='5、4、3、2、1，開始';
function T(key,vars){ return fillT(ST.texts[key]||T_DEFAULT[key]||'',Object.assign({kid:ST.kidName},vars||{})); }
/* v12.8.0 提醒語音的多種說法：設定試算表 texts 的那一列可用「|」分隔幾種說法；不到三種時補下面內建的（湊到四種），輪用時隨機但不連續重複同一句 */
var VAR={
  voice_start:['開始{step}，參考時間 {min} 分鐘。','{step}開始！參考 {min} 分鐘，加油。','準備好了嗎？{step}開始，參考 {min} 分鐘。'],
  voice_start_untimed:['開始{step}。','{step}開始！','現在開始{step}。'],
  voice_half:['{step}過一半了，繼續加油。','已經過一半了，保持速度。','一半的時間過去了，你做得很好。'],
  voice_ref:['參考時間到了，{step}快完成了嗎？','{step}的參考時間到了。','時間到了，看看{step}還差多少。'],
  voice_pre1:['{step}還剩一分鐘。','再一分鐘就到參考時間了。','最後一分鐘，加快一點點。','剩下一分鐘，加油！'],
  voice_pre10:['還剩十秒！','最後十秒，衝啊！','十秒倒數，快完成了！','只剩十秒了！'],
  voice_over:['還可以繼續努力，加油一下！','再加把勁，快完成了！','加油加油，你可以的！','動作再快一點點，加油！'],
  voice_over_low:['不要放棄，做完還是很棒！','加油，把它完成吧！','再努力一下，快好了！','繼續加油，馬上就完成了！'],
  voice_guide_first:['現在{seg}{time}。','先{seg}{time}。','第一個，{seg}{time}。'],
  voice_guide_next:['換{seg}{time}。','接下來{seg}{time}。','現在換{seg}{time}。','下一個，{seg}{time}。'],
  voice_steps_left:['還有 {n} 步，加油！','剩下 {n} 步，加油！','再 {n} 步就完成了，加油！'],
  voice_leave:['還有 {min} 分鐘就要出門了。','再 {min} 分鐘出門。','距離出門還有 {min} 分鐘。'],
  voice_leave_now:['出門時間到了！','要出門了！','時間到，出門了！'],
  voice_story_leave:['還有 {min} 分鐘就要聽故事了。','再 {min} 分鐘就可以聽故事了。','距離聽故事還有 {min} 分鐘。'],
  voice_story_now:['聽故事時間到了！','可以聽故事了！','時間到，來聽故事吧！'],
  /* v12.9.0 開始後幾分鐘問一句（steps nudge）：確認他已經動起來 */
  voice_nudge:['{step}開始了嗎？','{step}做到哪裡了？加油！','動起來，{step}進行中嗎？','先專心{step}，等一下再玩。'],
  /* v12.9.0 過了離家／故事時間，還有沒好的步驟時每分鐘一句 */
  voice_leave_late:['出門時間過了，還有 {n} 步，加油！','已經過了出門時間，剩下 {n} 步，快一點！','趕快完成最後 {n} 步，我們要出門了！'],
  /* v12.10.0 總結頁的本週目標（有選目標才講）：{n} 這週已有幾顆、{m} 還差幾顆 */
  voice_goal_left:['已經存了 {n} 顆星，離目標還差 {m} 顆。','目標還差 {m} 顆，現在有 {n} 顆星，加油！','存了 {n} 顆星了，再 {m} 顆就達到目標。'], /* v12.18.0 進度看可用星數（跨週） */
  voice_goal_met:['恭喜！目標達成了！','太棒了，目標的星星存夠了！','星星夠了，目標達成，恭喜你！'] };
VAR.voice_repeat=['{step}，專心做。','記得專心{step}。','{step}，繼續加油。']; /* v12.11.0 定時重複提醒（steps repeat_sec） */
VAR.voice_over_zero_m=VAR.voice_over_zero_n=['加油，把{step}做完。','慢慢來，{step}做完就好。','還差一點，把{step}做完。']; /* v12.26.0 現在完成是 0 顆 */
/* v12.29.1 晚上不再提故事（v12.29.2 到了聽故事時刻，或記了沒聽） */
VAR.voice_sleep_late=['還有 {n} 步，做完就可以準備睡覺了！','剩下 {n} 步，加油！','再 {n} 步就好了，加油！'];
VAR.voice_over_zero_sleep=['{step}還沒好，做完就可以準備睡覺。','加油，把{step}做完。','慢慢來，{step}做完就好。'];
/* v12.11.0 texts 有寫就只用寫的那幾種說法、不補內建的（分段引導可以整句照唸） */
var NO_PAD={voice_guide_first:1,voice_guide_next:1,voice_over_zero_m:1,voice_over_zero_n:1,voice_over_zero_sleep:1,voice_sleep_late:1};
var LASTV={};
function vPool(key){ var p=String(ST.texts[key]||'').split(/[|｜]/).map(function(x){return x.trim()}).filter(Boolean);
  if(p.length<3&&!(p.length&&NO_PAD[key]))(VAR[key]||[]).forEach(function(x){ if(p.length<4&&p.indexOf(x)<0)p.push(x); });
  if(!p.length&&T_DEFAULT[key])p=[T_DEFAULT[key]]; return p; }
function TV(key,vars){ var p=vPool(key), i=0; if(p.length>1){ do{ i=Math.floor(Math.random()*p.length); }while(p[i]===LASTV[key]); } LASTV[key]=p[i]; return fillT(secTpl(p[i]||'',vars),Object.assign({kid:ST.kidName},vars||{})); }
/* v12.11.0 參考時間不滿 1 分鐘：{min}（連同後面的「分鐘」「分」）改說「N 秒」 */
function refSec(min){ return +min>0&&+min<1?Math.round(+min*60):0; }
function secTpl(t,vars){ var sc=vars?refSec(vars.min):0; return sc?String(t).replace(/\{min\}\s*(分鐘|分)?/g,sc+' 秒'):t; }
function pad(n){ return String(n).padStart(2,'0'); }
function tpParts(){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value}); return p; }
function todayTP(){ var p=tpParts(); return p.year+'-'+p.month+'-'+p.day; }
function hmTP(){ var p=tpParts(); return p.hour+':'+p.minute; }
function stepName(r){ return r.k+((+r.rep||1)>1?'（第'+r.rep+'次）':''); }
function defOf(slot,k,date){ return E.defOf(ST,slot,String(k).replace(/（第\d+次）$/,''),date); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]}); }
/* 扣掉暫停的實際經過毫秒；暫停中停在暫停那一刻 */
function actualMs(r,now){ return Math.max(0,(r.paused&&r.pausedAt?+r.pausedAt:now)-Date.parse(r.s)-(+r.pausedMs||0)); }

/* ---------- 插圖：只收單純的 SVG；用 data: 圖片顯示，腳本不會執行 ---------- */
function safeArt(a){ a=String(a||'').trim(); if(/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(a))return a; if(!/^<svg[\s>]/i.test(a))return ''; if(/<script|<foreignObject|\son\w+\s*=|javascript:/i.test(a))return ''; if(/(?:xlink:)?href\s*=\s*["']?(?!#)/i.test(a))return ''; return a; }
/* v12.4.1 插圖換色：steps 的 art_hue 有值時，把粉紅、紫的像素換成那個色相（飽和度、明暗不變），開機時算一次 */
var ARTC={};
function hueArt(src,hue){ if(ARTC[src+'|'+hue]!==undefined)return; ARTC[src+'|'+hue]=null; var img=new Image();
  img.onload=function(){ try{ var c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight; var g=c.getContext('2d'); g.drawImage(img,0,0);
    var d=g.getImageData(0,0,c.width,c.height), p=d.data, i6=Math.floor(hue*6)%6, f=hue*6-Math.floor(hue*6);
    for(var i=0;i<p.length;i+=4){ if(p[i+3]<8)continue; var R=p[i]/255,G=p[i+1]/255,B=p[i+2]/255,mx=Math.max(R,G,B),mn=Math.min(R,G,B),dd=mx-mn; if(!dd)continue;
      var H=(mx===R?((G-B)/dd+6)%6:mx===G?(B-R)/dd+2:(R-G)/dd+4)/6, Sv=dd/mx; if(!((H>0.66||H<0.025)&&Sv>0.05))continue;
      var V=mx, pp=V*(1-Sv), q=V*(1-f*Sv), t=V*(1-(1-f)*Sv), o=[[V,t,pp],[q,V,pp],[pp,V,t],[pp,q,V],[t,pp,V],[V,pp,q]][i6];
      p[i]=Math.round(o[0]*255); p[i+1]=Math.round(o[1]*255); p[i+2]=Math.round(o[2]*255); }
    g.putImageData(d,0,0); ARTC[src+'|'+hue]=c.toDataURL('image/png'); S.tilesSig=''; S.floatSig=''; S.mainSig=''; render(); }catch(e){} };
  img.src=/^data:image\//.test(src)?src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(src); }
function artHtml(df,cls){ var a=df?safeArt(df.art):''; if(a&&df.artHue!=null){ var hc=ARTC[a+'|'+df.artHue]; if(hc)a=hc; else hueArt(a,df.artHue); } if(a)return '<img class="art'+(cls?' '+cls:'')+'" alt="" draggable="false" src="'+(/^data:image\//.test(a)?a:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(a))+'">';
  return '<span class="art emo'+(cls?' '+cls:'')+'" aria-hidden="true">'+esc(df&&df.icon?df.icon:'⭐')+'</span>'; }
/* ---------- 注音（v12.4.0 改由 window.ZY 統一畫）：步驟名稱用 steps 的 zhuyin 欄；設定試算表的提示用 texts 的 zhuyin 欄 ---------- */
function stepSeg(k,df){ df=df||null; return ZY.seg(k,df&&df.zhuyin); }
function nameHtml(name,df,rep){ var sg=stepSeg(name,df), plain=sg.h.indexOf('class="zc"')<0&&ZY.count(name)>0;
  var tail=rep>1?'<span class="zrep">'+ZY.join(['（','第',' '+rep+' ','次','）'])+'</span>':'';
  return '<span class="zname'+(plain?' plain':'')+'" data-step="'+esc(name)+'" role="text" aria-label="'+esc(name)+(rep>1?'（第'+rep+'次）':'')+'">'+sg.h+tail+'</span>'; }
function TZ(key,vars){ var t=ST.texts[key]||''; return ZY.tpl(t,(ST.textsZy||{})[key]||'',Object.assign(/\{kid\}/.test(t)?{kid:ZY.seg(ST.kidName,'')}:{},vars||{})); }
function reasonSeg(r){ if(/^自己/.test(r))return kidReasonSeg(r.slice(2)); var m=ZY.listSegs(ST.texts.pause_reasons,(ST.textsZy||{}).pause_reasons); return m[r]||ZY.seg(r,''); }
/* 他自己暫停的原因：texts kid_pause_reasons（可帶表情符號）；記錄用的原因只留中文字 */
var KPR=(function(){ var m=ZY.listSegs(ST.texts.kid_pause_reasons||'',(ST.textsZy||{}).kid_pause_reasons), out={}; Object.keys(m).forEach(function(t){ out[t.replace(/[^\p{Script=Han}]/gu,'')]=m[t]; }); return out; })();
function kidReasonSeg(plain){ return KPR[plain]||ZY.seg(plain,''); }
function setHtml(el,key,html){ if(S[key]===html)return; S[key]=html; el.innerHTML=html; }

/* ---------- 語音：選 zh-TW 的聲音，沒有就任一 zh，再沒有用預設；utterance.lang 一律 zh-TW ---------- */
function pickVoice(){ try{ var vs=window.speechSynthesis.getVoices()||[], norm=function(v){return String(v.lang||'').replace('_','-');};
  return vs.filter(function(v){return /^zh-TW/i.test(norm(v))})[0]||vs.filter(function(v){return /^zh/i.test(norm(v))})[0]||null; }catch(e){ return null; } }
function speak(text,after){ if(text){ S.lastSpeakAt=Date.now(); S.sayN=(S.sayN||0)+1; } var fired=false, go=function(){ if(fired)return; fired=true; if(after)try{ after(); }catch(e){} };
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){ go(); return; } try{ var u=new SpeechSynthesisUtterance(text); u.lang='zh-TW'; var v=pickVoice(); if(v)u.voice=v;
  u.onend=u.onerror=function(){ if(MU&&text&&!window.speechSynthesis.speaking)MU.duck(false); go(); }; if(MU&&text)MU.duck(true);
  if(after)setTimeout(go,Math.max(2500,String(text).length*350)); /* 有的平板不回 onend：最多等這麼久就接下去 */
  window.speechSynthesis.speak(u); }catch(e){ go(); } }
/* v12.29.3 他按按鈕才唸的句子（圖卡、暫停、結算選項）：連按同一個，唸完以前（至少 3 秒、最多等 15 秒）不再唸；
   換按另一個就停掉前一個、只唸新的。前面或中間有別的語音（完成幾顆星、倒數等）時不停，照舊排在後面 */
var TAP_MIN=3000, TAP_MAX=15000;
function synthBusy(){ var y=window.speechSynthesis; return !!(y&&(y.speaking||y.pending)); }
function tapSame(key){ var t=S.tap, d=t?Date.now()-t.at:0; return !!t&&t.key===key&&d>=0&&(d<TAP_MIN||(d<TAP_MAX&&t.n===S.sayN&&synthBusy())); }
function tapSay(key,say){ if(tapSame(key))return false; var t=S.tap, busy=synthBusy(), own=busy&&!!t&&t.own&&t.n===S.sayN;
  if(own){ window.speechSynthesis.cancel(); if(t.wear)S.wearSaid=t.wear; } /* 衣服那句被停掉就當作還沒唸 */
  var wear=Object.assign({},S.wearSaid); say(); S.tap={key:key,at:Date.now(),n:S.sayN,own:own||!busy,wear:wear}; return true; }
/* iOS／Android 要使用者手勢才放行語音：登入後第一次點擊先講一個空字串 */
document.addEventListener('click',function(){ if(MU&&MU.blocked)MU.unlock(); if(S.unlocked)return; S.unlocked=true; speak(''); if(MU)MU.unlock(); render(); },true);

/* ---------- 螢幕保持亮 ---------- */
async function keepAwake(){ try{ if(navigator.wakeLock&&document.visibilityState==='visible')await navigator.wakeLock.request('screen'); }catch(e){} }
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ keepAwake(); if(!S.authLost)poll(); } else if(MU)MU.stop(); });

/* ---------- 他自己暫停（v12.4.1） ---------- */
function runKey(r){ return [r.date,r.slot,r.k,r.rep||1,r.s].join('|'); }
function kpFor(r){ var k=S.kp; return k&&r&&k.date===r.date&&k.slot===r.slot&&k.k===r.k&&(k.rep||1)===(r.rep||1)&&k.rs===r.s?k:null; }
function kpCap(k){ return E.kidCapMs(ST,k.date,k.reason); } /* v12.26.0 這次暫停最長幾毫秒（不限時＝Infinity） */
/* v12.31.0 會問一句的暫停（engine kidAsk；meta kid_pause_ask_*）：滿幾分講一句，再過一下大人沒有按「繼續暫停」（running.kpx）就到期。
   到期由手機記（running.kpd 有這一段才算結束），平板不寫結束時刻，只照到期時刻先讓碼表接著走（kpE）；還沒讀到同步檔以前不自己判斷到期 */
function kpAsk(k){ return k?E.kidAsk(ST,k.date,k.reason):null; }
function kpEnd(k,r){ return E.kidEndMs(ST,k.date,k,r&&r.kpx); }
function kpE(k,r,now){ if(k.e)return k.e; if(!kpAsk(k)||S.first)return null; var d=kpEnd(k,r); return now>=d?d:null; }
function kpActive(r,now){ var k=kpFor(r); return k&&!k.e&&now<kpEnd(k,r)?k:null; }
function kpAskTick(now){ var r=S.running, k=r?kpFor(r):null, a=k&&!k.e?kpAsk(k):null; if(!a||S.first||(r.kpd||[]).indexOf(k.id)>=0)return;
  var end=kpEnd(k,r), at=end-a.waitMs, key=k.id+'|'+end; if(now<at||S.kpAsked===key)return; S.kpAsked=key; if(now-at<60000)speak(T('voice_kp_ask',{reason:k.reason,step:stepName(r)})); }
/* 這一步實際經過的毫秒：照手機的暫停（actualMs），再扣掉手機還沒扣到的他自己暫停 */
function elMs(r,now){ var k=kpFor(r), e=k?kpE(k,r,now):null;
  if(!k||(r.kpd||[]).indexOf(k.id)>=0)return actualMs(r,now);
  if(r.paused&&r.kpo===k.id)return e?Math.max(0,now-Date.parse(r.s)-(+r.pausedMs||0)-(e-(+r.pausedAt||k.s))):actualMs(r,now);
  if(r.paused)return actualMs(r,now);
  return e?Math.max(0,actualMs(r,now)-(e-k.s)):actualMs(r,Math.min(now,k.s)); }
function pausedEff(r,now){ var k=kpFor(r); if(kpActive(r,now))return true; if(r.paused&&k&&r.kpo===k.id&&kpE(k,r,now))return false; return !!r.paused; }
function kpHtml(r,now){ if(!KP_ON||!r)return ''; var rk=runKey(r), k=kpActive(r,now);
  if(k)return '<button type="button" class="kpbtn go" data-kp="resume" aria-label="繼續">'+ZY.fixed('繼續')+'</button>';
  if(r.paused)return '';
  if(S.kpPicking===rk)return KP.reasons.map(function(t){ var pl=t.replace(/[^\p{Script=Han}]/gu,''), sg=KPR[pl]||ZY.seg(t,''); return '<button type="button" class="kpbtn" data-kp="go" data-v="'+esc(pl)+'" aria-label="'+esc(pl)+'">'+ZY.join([{t:t,h:sg.h}])+'</button>'; }).join('')+'<button type="button" class="kpbtn no" data-kp="no" aria-label="不用了">'+ZY.fixed('不用了')+'</button>';
  if((S.kpUsed[rk]||0)>=KP.perStep)return '';
  return '<button type="button" class="kpbtn" data-kp="open" aria-label="暫停">'+ZY.fixed('暫停')+'</button>'; }
function kpTick(now){ var k=S.kp; if(k&&!k.e&&now>=k.s+kpCap(k)){ k.e=k.s+kpCap(k); writeKid(); } }
/* v12.8.2 管理室幫他按的暫停（running.kpb）：照他自己按的一樣顯示「暫停中（原因）還有 m:ss」與繼續鈕，不算他的次數；
   手機已經按繼續（running.kpd 有這一段）就收起來，並在 kid.json 記結束時刻。
   v12.26.0 他自己按的（running.kpo、沒有 kpb）也接得回來：平板重新整理、或大人改了開始時刻之後，繼續鈕才還在 */
function kpSync(r){ if(!r)return; var b=r.kpb||(r.kpo?{id:r.kpo,reason:String(r.reason||'').replace(/^自己/,''),s:r.pausedAt}:null), same=!!(b&&S.kp&&S.kp.id===b.id);
  if(b&&r.paused&&r.kpo===b.id&&(r.kpd||[]).indexOf(b.id)<0&&!(same&&kpFor(r))){ S.kp={id:b.id,date:r.date,slot:r.slot,'try':!!r['try'],k:r.k,rep:r.rep||1,rs:r.s,reason:b.reason,s:+b.s,e:same?S.kp.e:null}; S.kpPicking=null; }
  var k=kpFor(r); if(k&&!k.e&&(r.kpd||[]).indexOf(k.id)>=0){ k.e=Math.min(Date.now(),k.s+kpCap(k)); writeKid(); }
  if(k&&!k.e&&!r.kpb)S.kpUsed[runKey(r)]=Math.max(1,S.kpUsed[runKey(r)]||0); }

/* ---------- 語音時機：每一步只講一次（鍵＝date|slot|k|rep|s） ----------
   v12.8.0：開始時排好這一步的提醒（過一半、前 1 分鐘、前 10 秒、到參考時間、分段引導），相隔不到 GAP 的只留比較重要的；超過參考時間後另外依星數鼓勵。 */
var GAP=7000, PRI={cd_stop:8,cd_warn:7,ref:6,guide:5,pre10:4,half:3,pre1:2,repeat:1.5,nudge:1}; /* v12.11.0 repeat（定時重複提醒）只比 nudge 重要 */
var REPEAT_SPAN=3*3600000; /* 重複提醒排到開始後 3 小時（步驟結束就不講） */
function segMs(x){ return x.ms!=null?x.ms:x.min*60000; } /* v12.11.0 段長（毫秒；寫秒的段沒有小數分鐘的誤差） */ /* v12.9.0 nudge（開始後幾分鐘問一句）最不重要，撞到別句就不講 */
function guideOf(df){ return df&&df.guide&&df.guide.length?df.guide:null; }
/* v12.16.0 安靜模式（steps quiet=1）：這一步計時中不唸計時進度類的語音、不放計時音樂 */
function quietOf(r,df){ return !!(r&&!r.wait&&df&&df.quiet); }
/* v12.30.0 倒數型步驟：剩幾毫秒（不會小於 0） */
function cdOf(r,df){ return !!(r&&!r.wait&&!r.dl&&!r.untimed&&r.ref&&df&&df.countdown!=null); }
function cdLeft(r,now){ return Math.max(0,r.ref*60000-elMs(r,now)); }
function cuePlan(r,df){ if(cdOf(r,df)){ var ce=r.ref*60000, cw=ce-df.countdown*60000; return (df.countdown>0&&cw>0?[{t:cw,kind:'cd_warn'}]:[]).concat([{t:ce,kind:'cd_stop'}]); }
  if(quietOf(r,df))return []; /* v12.16.0 安靜模式：過一半、前 1 分、前 10 秒、到參考時間、分段引導、定時提醒、問一句都不排 */ var c=[], g=guideOf(df), refMs=(!r.untimed&&r.ref)?r.ref*60000:0, ok=[{t:0,kind:'start'}];
  if(refMs){ c.push({t:refMs,kind:'ref'},{t:refMs/2,kind:'half'}); if(refMs>10000)c.push({t:refMs-10000,kind:'pre10'}); if(refMs>=120000)c.push({t:refMs-60000,kind:'pre1'}); }
  if(g){ var acc=0; g.forEach(function(x,i){ if(!x.cd)c.push({t:acc,kind:'guide',i:i}); acc+=segMs(x); }); } /* v12.14.0 倒數段不唸段名，由 cdVoice 每秒唸一個 */
  var rs=repSecOf(r,df); if(rs>0&&df&&(df.kind==='timed'||df.kind==='untimed')){ var rp=rs*1000; for(var tr=rp;tr<=REPEAT_SPAN;tr+=rp)c.push({t:tr,kind:'repeat'}); } /* v12.11.0；v12.12.0 管理室提醒設定可蓋過 */
  if(!r.untimed&&df&&df.kind==='timed'&&df.nudge>0)c.push({t:df.nudge*60000,kind:'nudge'}); /* v12.9.0 只有計時步驟；暫停中 voiceTick 不講 */
  c.sort(function(a,b){ return PRI[b.kind]-PRI[a.kind]||a.t-b.t; }).forEach(function(x){ if((x.kind==='guide'&&x.i===0)||!ok.some(function(y){ return Math.abs(y.t-x.t)<GAP; }))ok.push(x); }); /* 第一段緊接在開始後面講 */
  return ok.filter(function(x){ return x.kind!=='start'; }).sort(function(a,b){ return a.t-b.t||PRI[b.kind]-PRI[a.kind]; }); }
/* v12.12.0 定時提醒的間隔（秒）：管理室「提醒設定」（live.json 的 remind，鍵＝早晚|步驟名稱，0＝這步不提醒）蓋過 steps repeat_sec；沒設定照 repeat_sec */
function repSecOf(r,df){ var m=S.live&&S.live.remind, k=r&&(r.slot+'|'+r.k); if(m&&typeof m==='object'&&k&&Object.prototype.hasOwnProperty.call(m,k)&&isFinite(+m[k]))return Math.max(0,+m[k]); return df&&df.repeatSec>0?df.repeatSec:0; }
/* 幾句輪流、不連續重複同一句 */
function rot(p,key){ var i=0; if(p.length>1){ do{ i=Math.floor(Math.random()*p.length); }while(p[i]===LASTV[key]); } return LASTV[key]=p[i]; }
/* v12.12.0 定時提醒的句子：steps repeat_text 有填就只用它（輪流、不連續重複同一句），沒填照 texts voice_repeat（不到三種補內建的） */
function repeatLine(r,df){ var p=df&&df.repeatText&&df.repeatText.length?df.repeatText:null, vars={step:stepName(r),min:r.ref}; if(!p)return TV('voice_repeat',vars);
  return fillT(secTpl(rot(p,'repeat|'+r.slot+'|'+r.k),vars),Object.assign({kid:ST.kidName},vars)); }
/* v12.21.0 完成後接著唸的句子：steps done_text（「|」分隔多句、輪流不連續重複，可用 {step}）；沒填回空字串（照舊只唸完成語音） */
function doneLine(ld){ var df=ld&&defOf(ld.slot,ld.k,ld.date), p=df&&df.doneText&&df.doneText.length?df.doneText:null; if(!p)return '';
  return fillT(rot(p,'done|'+ld.slot+'|'+df.k),{kid:ST.kidName,step:ld.k}); }
/* v12.26.0 steps pick_text：again＝他點圖卡（每次點都唸）；不是的話（大人開始這一步）這一格這一步唸過就不再唸 */
S.pickSaid={};
function pickSay(c,df,again){ pickTextSay(c,df,again); wearSay(c,df); } /* v12.29.0 衣服那一句跟 pick_text 分開記 */
function pickTextSay(c,df,again){ var p=df&&df.pickText&&df.pickText.length?df.pickText:null; if(!p)return; var key=[c.date,c.slot,c['try']?1:0,df.k].join('|'); if(!again&&S.pickSaid[key])return;
  S.pickSaid[key]=1; speak(fillT(rot(p,'pick|'+key),{kid:ST.kidName,step:df.k})); }
/* ---------- v12.29.0 天氣與衣服（./wear.js；沒設定、沒有 wear 分頁、沒有步驟標 wear 就完全不動作） ----------
   S.wr.table：undefined＝還沒讀到、null＝不啟用（沒有分頁或寫錯）、陣列＝對照表；data＝最近一次成功的預報；picks＝每個穿著日期的選定。
   先讀分頁再查氣溫（沒有分頁就不連 Open-Meteo）；氣溫每 60 分鐘查一次，失敗 10 分鐘後再試、先用上一次的（超過 12 小時不用）。代碼：W1 分頁讀不到、W2 氣溫查不到、W3 分頁寫錯（W0 在 boot.js：meta 寫錯） */
var WR=window.STAR_WEAR||null, WR_DATA='star12-wear-data', WR_PICK='star12-wear-picks', WR_EVERY=60*60000, WR_RETRY=10*60000;
var WR_ON=!!(WR&&WR.conf)&&['M','N'].some(function(sl){ return ST.steps['new'][sl].some(function(o){ return !!o.wear&&o.days!=='off'; }); });
S.wr={table:undefined,tried:false,tBusy:false,tNext:0,data:null,fBusy:false,fNext:0,picks:{}}; S.wearSaid={};
function wrStore(k,v){ try{ if(v===undefined)return localStorage.getItem(k); localStorage.setItem(k,JSON.stringify(v)); }catch(e){} return null; }
if(WR_ON){ S.wr.data=WR.parseData(wrStore(WR_DATA),WR.conf); S.wr.picks=WR.parsePicks(wrStore(WR_PICK),todayTP()); }
function wrTick(now){ var w=S.wr; if(!WR_ON||w.table===null)return;
  if(w.table===undefined&&!w.tBusy&&!S.authLost&&now>=w.tNext){ w.tBusy=true; w.tNext=now+WR_RETRY;
    WR.read().then(function(rows){ var t=rows?WR.parseTable(rows):null; if(t&&t.problems.length)console.error('衣服對照表寫錯，先整張不用（W3）：'+t.problems.join('；')); w.table=t&&!t.problems.length?t.list:null; },function(e){ console.error('讀不到衣服對照表（W1）',e); })
      .then(function(){ w.tBusy=false; w.tried=true; }); }
  if(w.tried&&w.table!==null&&!w.fBusy&&now>=w.fNext){ w.fBusy=true; w.fNext=now+WR_RETRY;
    WR.load().then(function(d){ w.data=d; w.fNext=Date.now()+WR_EVERY; wrStore(WR_DATA,d); },function(e){ console.error('查不到天氣（W2）',e); }).then(function(){ w.fBusy=false; }); } }
/* 這一格這一步現在該穿什麼（沒有回 null）；第一次用到就記成那一天的選定，試跑只看不記 */
function wearOf(c,df){ var w=S.wr; if(!WR_ON||!c||!df||!df.wear||w.table===null)return null; var d=WR.dateOf(df.wear,c.date);
  var o=WR.decide({date:d,temps:WR.dayTemps(w.data,d,WR.conf,Date.now()),saved:w.picks[d]||null,list:w.table||null,keep:WR.conf.keep,today:df.wear==='today'});
  if(o&&o.save&&!c['try']){ w.picks=WR.putPick(w.picks,o.save,todayTP()); wrStore(WR_PICK,w.picks); } return o; }
/* 唸一次：同一格同一步只唸一次；還沒有資料或沒填句子時不算唸過，開始時再補 */
function wearSay(c,df){ if(!WR_ON||!df||!df.wear)return; var key=[c.date,c.slot,c['try']?1:0,df.k].join('|'); if(S.wearSaid[key])return; var o=wearOf(c,df); if(!o)return;
  var v={lo:o.lo,hi:o.hi,say:o.set.say,step:df.k}, t=(df.wear==='today'&&o.changed?TV('voice_wear_changed',v):'')||TV('voice_wear_'+df.wear,v); if(!t.trim())return; S.wearSaid[key]=1; speak(t); }
var WEAR_EL=(function(){ var d=document.createElement('div'), rf=$('tb-ref'); d.className='tb-wear'; d.id='tb-wear'; d.hidden=true; rf.parentNode.insertBefore(d,rf.nextSibling); return d; })();
function wearHtml(o,key){ var s=o.set, one=function(t,z){ return '<span class="wr-c">'+ZY.html(t,z)+'</span>'; };
  return '<div class="wr-t">'+(ST.texts[key]?TZ(key,{lo:o.lo,hi:o.hi}):'')+'<span class="wr-src">Open-Meteo</span></div><div class="wr-s">'+(s.icon?'<span class="wr-i" aria-hidden="true">'+esc(s.icon)+'</span>':'')+'<span class="wr-cs">'+one(s.top,s.topZy)+one(s.bottom,s.bottomZy)+'</span></div>'; }
function wearRender(r){ var df=r&&!r.wait?defOf(r.slot,r.k,r.date):null, o=df?wearOf(r,df):null; if(WEAR_EL.hidden===!!o){ WEAR_EL.hidden=!o; $('tb-main').classList.toggle('haswear',!!o); $('tb-main').classList.remove('wr1','wr2'); S.fitSig=''; }
  if(o)setHtml(WEAR_EL,'wearSig',wearHtml(o,'kid_wear_'+df.wear)); }
function segTime(ms){ var s=Math.round(ms/1000), m=Math.floor(s/60), sec=s%60; return m<1?'':'，'+m+' 分'+(sec?' '+sec+' 秒':'鐘'); } /* 不到 1 分鐘的段只唸段名 */
function guideLine(g,i){ return TV(i?'voice_guide_next':'voice_guide_first',{seg:g[i].name,time:segTime(segMs(g[i]))}); }
function cueText(c,r,df){ if(c.kind==='cd_warn'||c.kind==='cd_stop')return T('voice_'+c.kind,{step:stepName(r),min:c.kind==='cd_warn'?df.countdown:r.ref}); return c.kind==='guide'?guideLine(df.guide,c.i):c.kind==='repeat'?repeatLine(r,df):TV('voice_'+c.kind,{step:stepName(r),min:r.ref}); }
/* 這一步的草稿（拿大人在手機上按的「沒來叫」等，給引擎算現在完成會拿幾顆星） */
function draftOfRun(r){ var d=null; Object.keys((S.live&&S.live.drafts)||{}).forEach(function(k){ var c=cellOf(S.live,k); if(c.date===r.date&&c.slot===r.slot&&c['try']===!!r['try']&&c.d&&(!d||(c.d.at||0)>(d.at||0)))d=c.d; }); return d; }
/* v12.8.2：帶 sAt、eAt（0 到碼表毫秒），引擎照秒判斷超時，跟管理室按完成時算的一樣 */
/* v12.15.0 projRaw＝照碼表算、還沒算離家扣星的星數；projStars＝過了離家時刻再扣一顆（engine leaveCut） */
function projRaw(r,df,el){ if(!df||df.kind!=='timed')return null; var d=draftOfRun(r), st=null;
  ((d&&d.steps)||[]).forEach(function(x){ if(x.k===r.k&&E.repOf(x)===(+r.rep||1))st=x; });
  if(r.ref!=null&&r.ref!==df.ref)df=Object.assign({},df,{ref:+r.ref,refAlt:null}); /* v12.27.0 分鐘照手機開始那一刻寫的（當天調整過也對） */
  return E.stepStars(ST,df,{k:r.k,rep:1,s:E.hmOfMs(0),e:E.hmOfMs(el),sAt:0,eAt:el,came:st&&st.came==='no'?'no':'yes','var':st?st['var']:null,pausedMs:0},false,{date:r.date}).stars; } /* 只給日期、不給時段：離家扣星在 projStars 才算 */
function projStars(r,df,el){ var n=projRaw(r,df,el), lc=n!=null?leaveOn(r,df,Date.now()):null; return lc?E.leaveCut(n,lc.floor):n; }
function lowCap(df){ var c=E.capOf(df); return c!=null&&c<=1; } /* star_max 0 或 1：不因時間扣星 */
/* v12.26.0 分級給星的日期：現在完成拿幾顆（計時步驟、第一次、star_max 不是 0 或 1）；不適用回 null */
function nowStars(r,df,el){ return df&&df.kind==='timed'&&!((+r.rep||1)>1)&&!lowCap(df)&&E.bandOf(ST,r.date)?projStars(r,df,el):null; }
function nowHtml(n){ return ST.texts.kid_now_stars?TZ('kid_now_stars',{n:n}):ZY.join(['現在完成',' '+n+' ','顆','星']); }
/* v12.29.1 今晚不再提故事：記了沒聽，或到了聽故事時刻（v12.29.2） */
function noStory(slot,date,d,now){ var s=E.storyState(ST,slot,date,d,now); return s==='skip'||s==='gone'; }
/* 超過參考時間後的鼓勵：兩顆星以上每 1 分鐘、只剩一顆每 30 秒（v12.10.0 star_max 1 以下的步驟照一般）；v12.26.0 現在完成是 0 顆換一種說法、每 1 分鐘 */
function encOf(r,df,el){ var ps=projStars(r,df,el), zero=ps===0&&!lowCap(df), low=ps===1&&!lowCap(df); return {zero:zero,iv:low?30000:60000,key:zero?(r.slot==='M'?'voice_over_zero_m':noStory(r.slot,r.date,draftOfRun(r),Date.now())?'voice_over_zero_sleep':'voice_over_zero_n'):low?'voice_over_low':'voice_over'}; }
/* v12.26.0 不給星的步驟（star_max 0，大人沒有改過星數） */
function noStarDone(ld){ var df=defOf(ld.slot,ld.k,ld.date); return !!df&&E.capOf(df)===0&&!(+ld.stars>0); }
/* v12.15.0 這一步適用離家規則、而且已經過了離家時刻（離家那一分鐘內完成仍算準時，下一分鐘起才算過；同 engine pastLeave） */
/* v12.31.0 回離家設定（lc.floor＝最少留幾顆，那天起可以扣到 0 的話是 0）或 null */
function leaveOn(r,df,now){ if(!r||r.wait||r.dl||(+r.rep||1)>1)return null; var lc=E.leaveCapOf(ST,r.slot,r.date,draftOfRun(r)); if(!lc||!E.leaveCapDef(df))return null;
  return now>=Date.parse(r.date+'T'+lc.at+':00+08:00')+60000?lc:null; }
/* v12.13.0 過了離家時刻、這一步現在完成最多幾顆（不適用回 0）。
   v12.15.0 n＝現在完成會拿幾顆（計時步驟照碼表 el 毫秒算、不計時步驟照 maxOf，再扣一顆）；扣之前就不到兩顆（不會真的扣）回 0
   v12.31.0 不適用改回 null（可以扣到 0 的日子，0 也是要顯示的數字）：扣之前的星數要比最少留的多才算會被扣 */
function capNow(r,now,el){ if(!r)return null; var df=defOf(r.slot,r.k,r.date), lc=leaveOn(r,df,now); if(!lc)return null;
  var pre=df.kind==='timed'?projRaw(r,df,el):E.maxOf(ST,df); return pre!=null&&pre>lc.floor?E.leaveCut(pre,lc.floor):null; }
function capHtml(n){ return ST.texts.kid_leave_cap?TZ('kid_leave_cap',{n:n}):ZY.join(['現在最多',' '+n+' ','顆','星']); }
/* v12.10.0 截止型：開始講一次，之後只在 dl_warn、dl_stop 各講一次（每一格每一步一次，到點後 1 分鐘內） */
S.dlSpoken={};
function dlVoice(r,now){ var key=runKey(r); if(!S.spoken[key]){ S.spoken[key]={plan:[],done:{},dl:1}; speak(TV('voice_start_untimed',{step:stepName(r)})); pickSay(r,defOf(r.slot,r.k,r.date)); return; }
  ['warn','stop'].forEach(function(w){ var hm=r.dl[w]; if(!hm)return; var t=Date.parse(r.date+'T'+hm+':00+08:00'), k=[r.date,r.slot,r['try']?1:0,r.k,w].join('|');
    if(now>=t&&now<t+60000&&!S.dlSpoken[k]){ S.dlSpoken[k]=1; if(!quietOf(r,defOf(r.slot,r.k,r.date)))speak(T(w==='warn'?'voice_dl_warn':'voice_dl_stop',{step:stepName(r)})); } }); } /* v12.16.0 安靜模式不唸收尾兩句（開始照講） */
/* ---------- v12.11.0 搬平板再開始（running.mv） ----------
   待命：手機按了開始、計時還沒開始；go＝開始鈕按下（這台記的 S.mvGo 或手機寫的 mv.go）或待命滿 move_wait_sec 秒；真正開始＝go＋move_lead_sec 秒。
   手機寫了 running.s 就照手機的（兩邊算法一樣，正常會是同一刻）。回傳的 running 帶 _mv（只在這台，不寫回）。 */
var MV=ST.move||{waitSec:30,warnSec:15,leadSec:8};
function mvKey(r){ return [r.date,r.slot,r.k,r.rep||1,r.mv.at].join('|'); }
function effRun(r,now){ if(!r||!r.mv||!(+r.mv.at>0))return r; var at=+r.mv.at, key=mvKey(r), go=+r.mv.go||S.mvGo[key]||null, auto=at+MV.waitSec*1000;
  if(!go&&now>=auto)go=auto;
  var start=r.s?Date.parse(r.s):go?go+MV.leadSec*1000:null;
  return Object.assign({},r,{s:start?new Date(start).toISOString():null,_mv:{key:key,at:at,go:go,start:start||Infinity,auto:auto,phase:start==null?'wait':now<start?'lead':'run'}}); }
function cdToks(t){ return String(t||'').split(/[、，,]/).map(function(x){ return x.trim(); }).filter(Boolean); } /* v12.14.0 分段引導的倒數段也用 */
function mvToks(){ return cdToks(T('voice_countdown')); }
/* v12.14.0 分段引導的倒數段（guide 段名寫成 [5、4、3、2、1]）：從這段開始每秒唸一個（照扣掉暫停的經過時間；已經過了 1.5 秒以上的不補唸） */
function cdVoice(sp,g,el){ if(!g)return; var acc=0; sp.cd=sp.cd||{}; g.forEach(function(x,gi){ if(x.cd){ cdToks(x.cd).forEach(function(tk,i){ var tt=acc+i*1000, k=gi+'|'+i; if(!sp.cd[k]&&el>=tt){ sp.cd[k]=1; if(el<tt+1500)speak(tk); } }); } acc+=segMs(x); }); }
function mvVoice(r,now){ var m=r._mv, sp=S.mvSpoken[m.key]||(S.mvSpoken[m.key]={}), step=stepName(r);
  if(!sp.intro){ sp.intro=1; if(m.phase==='wait'&&now<m.at+Math.max(3000,MV.warnSec*1000)){ speak(T('voice_move',{step:step})); pickSay(r,defOf(r.slot,r.k,r.date)); } } /* 平板中途重開就不補講 */
  if(m.phase==='wait'){ var wt=m.at+MV.warnSec*1000; if(MV.warnSec>0&&!sp.warn&&now>=wt){ sp.warn=1; if(now<wt+3000)speak(T('voice_move_warn',{step:step})); } return; }
  var tk=mvToks(), n=tk.length;
  if(!sp.go){ sp.go=1; sp.warn=1; if(now<m.start-(n-1)*1000-500)speak(T('voice_move_go',{step:step})); }
  for(var i=0;i<n;i++){ var tt=m.start-(n-1-i)*1000; if(!sp['t'+i]&&now>=tt){ sp['t'+i]=1; if(now<tt+1500)speak(tk[i]); } } }
/* 他按了開始鈕：這台馬上照這一刻算，並寫 kid.json 的 kmove 給手機 */
function mvPress(){ var r=S.running, now=Date.now(); if(!r||!r._mv||r._mv.phase!=='wait')return; S.mvGo[r._mv.key]=now;
  S.kmv={date:r.date,slot:r.slot,'try':!!r['try'],k:r.k,rep:r.rep||1,at:r._mv.at,go:now}; writeKid(); S.running=effRun(S.rawRun,now); tick(); }
function mvSub(m,now){ var left=Math.max(0,Math.ceil((m.auto-now)/1000)); return ZY.join(['還有',' '+left+' ','秒','自動開始']); }
function mvHtml(r,now){ var m=r._mv;
  if(m.phase==='wait')return '<button type="button" class="mvgo" id="tb-mvgo" aria-label="開始">'+ZY.fixed('開始')+'</button><span class="dsub" id="tb-mvsub"></span>';
  var n=Math.ceil((m.start-now)/1000); return n<=mvToks().length-1&&n>=1?'<span class="mvn">'+n+'</span>':'<span class="dtxt">'+ZY.fixed('準備')+'</span>'; }
/* v12.30.0 早上的倒數型步驟：還沒倒數完就到了收尾時刻（meta dl_stop），也講一次 voice_dl_stop */
function cdStopVoice(r,df,now){ var hm=r.slot==='M'&&cdOf(r,df)&&ST.dl&&ST.dl.stop; if(!hm||!cdLeft(r,now))return false; var t=Date.parse(r.date+'T'+hm+':00+08:00'), k=[r.date,r.slot,r['try']?1:0,r.k,'stop'].join('|');
  if(now<t||now>=t+60000||S.dlSpoken[k])return false; S.dlSpoken[k]=1; speak(T('voice_dl_stop',{step:stepName(r)})); return true; }
function voiceTick(now){ var r=S.running; if(!r)return; if(r._mv&&now<r._mv.start+2000)mvVoice(r,now); if(r._mv&&r._mv.phase!=='run')return; if(r.wait)return; if(r.dl){ dlVoice(r,now); return; } var key=runKey(r), el=elMs(r,now), pz=pausedEff(r,now), sp=S.spoken[key], df=defOf(r.slot,r.k,r.date);
  var rps=repSecOf(r,df); /* v12.12.0 提醒設定改了：照新的間隔重排（已經過了的不補講，下一次照新頻率） */
  if(!sp||sp.ref!==r.ref||sp.rps!==rps){ var first=!sp, keepEnc=!first&&sp.ref===r.ref?sp.encAt:0; sp=S.spoken[key]={ref:r.ref,rps:rps,plan:cuePlan(r,df),done:{},paused:first?pz:sp.paused,encAt:keepEnc};
    sp.plan.forEach(function(c,i){ if(c.t<=el)sp.done[i]=1; }); /* 已經過了的不補講 */
    if(!first)return;
    if(!r.mv&&el<15000){ speak(r.untimed?TV('voice_start_untimed',{step:stepName(r)}):cdOf(r,df)?T('voice_cd_start',{step:stepName(r),min:r.ref}):TV('voice_start',{step:stepName(r),min:r.ref})); if(now-Date.parse(r.s)<15000)pickSay(r,df); } /* v12.11.0 搬平板的步驟倒數已經說了開始；v12.22.3 已經過 15 秒才拿到這次計時（補做、撤銷、平板重開）不再說開始，語音引導從當下那段接著 */
    var g=guideOf(df); if(g&&!pz&&!quietOf(r,df)){ var acc=0; for(var i=0;i<g.length;i++){ if(el<acc+segMs(g[i])){ if(el-acc<15000&&!g[i].cd)speak(guideLine(g,i)); break; } acc+=segMs(g[i]); } } /* 這一段剛開始就接著唸（倒數段由 cdVoice 唸） */
    return; }
  if(pz!==sp.paused){ sp.paused=pz; speak(T(pz?'voice_pause':'voice_resume',{step:stepName(r)})); return; }
  if(pz)return;
  if(cdStopVoice(r,df,now))return;
  if(quietOf(r,df))return; /* v12.16.0 安靜模式：分段引導的倒數段、提醒、超時鼓勵都不唸（開始、暫停、繼續在上面照講） */
  cdVoice(sp,guideOf(df),el); /* v12.14.0 */
  var due=null; sp.plan.forEach(function(c,i){ if(!sp.done[i]&&c.t<=el){ sp.done[i]=1; if(!due||c.t>due.t||(c.t===due.t&&PRI[c.kind]>PRI[due.kind]))due=c; } }); /* 一次到好幾句（平板睡著過）只講最後一句 */
  if(due){ speak(cueText(due,r,df)); return; }
  if(r.untimed||!r.ref||cdOf(r,df))return; /* v12.30.0 倒數型到 0 就停，沒有超時鼓勵 */
  var refMs=r.ref*60000; if(el<refMs)return; if(!sp.encAt)sp.encAt=refMs;
  var en=encOf(r,df,el), iv=en.iv;
  if(el<sp.encAt+iv)return; var near=now-(S.lastSpeakAt||0)<GAP||sp.plan.some(function(c,i){ return !sp.done[i]&&c.t-el<GAP; }); if(en.zero&&near)return; /* v12.26.0 0 顆那一句等空檔再講，不略過（定時提醒每 30 秒一句的步驟，整分鐘永遠撞在一起） */
  sp.encAt=en.zero||el-sp.encAt>=iv*2?el:sp.encAt+iv;
  if(near)return; /* 剛講過或馬上要講別的：這次略過 */
  speak(TV(en.key,{step:stepName(r)})); }

/* ---------- 今天開著的格：live.json 有今天的新制草稿（含試跑）、還沒送出 ---------- */
function cellOf(f,k){ var p=k.split('|'), isTry=p[0]==='try'; return {key:k,date:isTry?p[1]:p[0],slot:isTry?p[2]:p[1],'try':isTry,d:f.drafts[k]}; }
/* v12.8.0：大人頁開格子先建的空草稿 at 是 0、另記 seedAt（才不會蓋掉別台的內容）；這裡比新舊時用 seedAt 補上。live.json 的 tomb（刪除標記）是另一個欄位，這裡不看 */
function dAt(d){ return (d&&(d.at||d.seedAt))||0; }
/* v12.16.1：手機（管理端 v13.1.0 起）在 live.json 寫 cur＝{date, slot, try}（正在記的那一格）：那一格的草稿在、還沒送出就顯示它；
   沒有 cur 或那一格不在了，照舊規則（今天還沒送出的草稿裡最新的一格），舊版手機照常。
   v12.28.0 該不該顯示問 engine kidShows：送出後大人又打開來改的，正在計時或 10 分鐘內動過、還有可做的才顯示；今天送出過哪幾格記在這台（sentOf），lastSlotDone 換成別格也還認得 */
var SENT_KEY='star12-sent';
function sentOf(f){ var o={}, td=todayTP(), sd=f&&f.lastSlotDone, k, was; try{ was=localStorage.getItem(SENT_KEY); o=JSON.parse(was||'{}')||{}; }catch(e){} if(o.day!==td)o={day:td};
  if(sd&&sd.date===td){ k=sumKey(sd); o[k]=Math.max(+o[k]||0,Date.parse(sd.at)||0); } try{ if(JSON.stringify(o)!==was&&Object.keys(o).length>1)localStorage.setItem(SENT_KEY,JSON.stringify(o)); }catch(e){} return o; }
function openCell(f){ var today=todayTP(), now=Date.now(), hm=hmTP(), best=null, cur=f&&f.cur, r=S.running, sent=sentOf(f);
  var ok=function(c){ var d=c.d; return c.date===today&&!!d&&d.sys===12&&!d.submitted&&E.kidShows(ST,c.slot,c.date,d,now,hm,sent[c.key],!c['try']&&sent[today+'|N'],!!r&&r.date===c.date&&r.slot===c.slot&&!!r['try']===c['try']); };
  if(cur&&cur.date&&cur.slot){ var ck=(cur['try']?'try|':'')+cur.date+'|'+cur.slot; if(f.drafts&&f.drafts[ck]){ var cc=cellOf(f,ck); if(ok(cc))return cc; } }
  Object.keys((f&&f.drafts)||{}).forEach(function(k){ var c=cellOf(f,k);
    if(!ok(c))return;
    if(!best||dAt(c.d)>dAt(best.d))best=c; });
  return best; }
/* 等待畫面要飄的步驟：下一格（12 點前早上，之後晚上）還沒做的；晚上起點還沒記之前不知道在家或外食，先都放；週末沒草稿就只有星空 */
function nextSlotSteps(f){ var p=tpParts(), date=p.year+'-'+p.month+'-'+p.day, slot=+p.hour<12?'M':'N', d=null, w=new Date(date+'T00:00:00Z').getUTCDay();
  Object.keys((f&&f.drafts)||{}).forEach(function(k){ var c=cellOf(f,k); if(c.date===date&&c.slot===slot&&c.d&&c.d.sys===12&&(!d||dAt(c.d)>dAt(d)))d=c.d; });
  if(!d&&(w===0||w===6)&&(ST.rehearsal||[]).indexOf(date)<0)return {slot:slot,steps:[]};
  var dr=d||{steps:[],mode:''}; if(slot==='N'&&!E.settled(E.firstOf(dr,R_ANCHOR('N'))))dr=Object.assign({},dr,{mode:''});
  return {slot:slot,steps:E.daySteps(ST,slot,date,dr.mode,dr.asWed,dr).filter(function(df){ return (df.kind==='timed'||df.kind==='untimed')&&!E.settled(E.firstOf(dr,df.k)); })}; }
function R_ANCHOR(slot){ var a=ST.steps['new'][slot].filter(function(o){return o.kind==='anchor'})[0]; return a?a.k:''; }
function writePick(k){ if(!KF||!S.cell)return; var c=S.cell; S.kpick={date:c.date,slot:c.slot,'try':c['try'],pick:k||null,at:new Date().toISOString()}; writeKid(); }
/* kid.json＝他選的下一步＋最近一次錯誤（大人頁今天的新制面板顯示）；錯誤同一則一分鐘最多寫一次
   v12.15.0 每筆都帶心跳 hb、seen；hb＝true 是心跳：上一筆還沒寫完（S.kidW＞0）就跳過，不排隊。S.pollWrote＝這次輪詢已經寫過。
   心跳不改其他欄位的意思：平板開機後還沒有別的事要寫之前，心跳照開機時讀到的 kid.json（S.kidBase）帶著選步驟、暫停、開始鈕，不會把它們蓋成空的；
   開機那次還沒讀到之前不寫心跳；第一筆事件寫入起照舊只寫這台自己的狀態（同 v12.14.1） */
S.kidW=0; S.hb=null; S.seenV=null; S.pollWrote=false; S.kidBase=undefined;
if(KF&&KF.read)KF.read().then(function(f){ if(S.kidBase===undefined)S.kidBase=f&&typeof f==='object'?f:null; kidRestore(f); },function(){ if(S.kidBase===undefined)S.kidBase=null; kidRestore(null); }); else { S.kidBase=null; kidRestore(null); }
/* v12.18.0 開機讀到的 kid.json：接回他選的目標與還沒回覆的申請；讀到之前要寫的事件先記著，讀到再寫（才不會把它們蓋成空的） */
function kidRestore(f){ if(S.kidBaseRead)return; f=f&&typeof f==='object'?f:null; if(!S.goalPick&&f&&f.goalPick&&f.goalPick.id&&f.goalPick.at)S.goalPick={id:String(f.goalPick.id),at:String(f.goalPick.at)};
  if(!S.req&&f&&f.req&&f.req.at&&f.req.id&&(f.req.kind==='redeem'||f.req.kind==='save'))S.req={kind:f.req.kind,id:String(f.req.id),at:String(f.req.at),week:String(f.req.week||'')};
  /* v12.26.0 暫停也接回來（還沒結束的才有繼續鈕；已經按了繼續、手機還沒扣的也不會漏扣）；過了上限的當場算結束 */
  var fk=f&&f.kpause; if(fk&&fk.id&&fk.s){ if(!S.kp)S.kp=Object.assign({},fk); else if(S.kp.id===fk.id&&!S.kp.e)S.kp.e=fk.e||null; if(!S.kp.e&&Date.now()>=S.kp.s+kpCap(S.kp))S.kp.e=S.kp.s+kpCap(S.kp); }
  S.kidBaseRead=true; if(S.kidPend){ S.kidPend=false; writeKid(); } }
function kidKeep(){ var b=S.kidBase, o={}; if(!b)return o; if(!S.kpick)['date','slot','try','pick','at'].forEach(function(k){ if(k in b)o[k]=b[k]; }); if(!S.kp&&b.kpause)o.kpause=b.kpause; if(!S.kmv&&b.kmove)o.kmove=b.kmove; return o; }
function writeKid(hb){ if(!KF)return; if(!S.kidBaseRead){ if(!hb)S.kidPend=true; return; } if(hb&&(S.kidW>0||S.kidBase===undefined))return; S.pollWrote=true; if(!hb)S.kidBase=null;
  var o=Object.assign({date:null,slot:null,'try':false,pick:null,at:null},S.kpick||{},S.kerr?{err:S.kerr.code+'：'+S.kerr.msg,errAt:S.kerr.at}:{err:null,errAt:null},{kpause:S.kp?Object.assign({},S.kp):null},S.kmv?{kmove:Object.assign({},S.kmv)}:{},kidKeep(),{hb:S.hb,seen:S.seenV},
    {goalPick:S.goalPick?Object.assign({},S.goalPick):null,req:S.req?Object.assign({},S.req):null}); /* v12.18.0 他選的目標與申請：每一筆都帶（心跳也帶） */
  S.kidW++; var done=function(){ S.kidW=Math.max(0,S.kidW-1); }, p=KF.now(function(){ return o; }); if(p&&p.then)p.then(done,done); else done(); }
function reportErr(code,msg){ var now=Date.now(), same=S.kerr&&S.kerr.code===code&&S.kerr.msg===msg; S.kerr={code:code,msg:String(msg).slice(0,300),at:same?S.kerr.at:new Date(now).toISOString()}; if(same&&now-S.kerrSent<60000)return; S.kerrSent=now; writeKid(); }

/* ---------- 畫面 ---------- */
function show(view){ if(S.view===view)return; var from=S.view; S.view=view; ['wait','tiles','main','sum','settle'].forEach(function(v){ var el=$('tb-'+v); if(el)el.hidden=v!==view; });
  if(view==='tiles'&&from==='wait'){ var g=$('tb-tilebox'); g.classList.remove('settle'); void g.offsetWidth; g.classList.add('settle'); } /* 從飄著的星球落進圖卡 */ }
function tilesHtml(c){ var t=E.kidTiles(ST,c.slot,c.date,c.d,hmTP()), i=0, n=t.pick.length+t.locked.length;
  var tile=function(df,cls,extra){ return '<button type="button" class="tile'+cls+(n>8?' row':'')+'" data-k="'+esc(df.k)+'" style="--i:'+(i++)+'"'+(cls.indexOf('locked')>=0?' disabled aria-disabled="true"':'')+'><span class="port">'+(cls.indexOf('locked')>=0?'<span class="art emo" aria-hidden="true">🔒</span>':artHtml(df))+'</span>'+nameHtml(df.k,df,1)+(extra||'')+'</button>'; };
  var h='<div class="tgrid'+(n>6?' many':'')+'" id="tb-grid">'+t.pick.map(function(df){ var hd=t.held.indexOf(df.k)>=0; return tile(df,(S.pick===df.k?' picked':'')+(hd?' held':''),hd?'<span class="tl">'+ZY.fixed('繼續')+'</span>':''); }).join('')+t.locked.map(function(x){ return tile(x.def,' locked'); }).join('')+'</div>';
  h+='<div class="tdone" id="tb-strip">'+t.done.map(function(x){ return '<span class="dn" data-k="'+esc(x.def.k)+'"><span class="port sm">'+artHtml(x.def)+'</span><span class="ds">'+(x.r.noStar?(x.r.state==='skip'?'–':'✓'):x.r.stars!=null?'★'+x.r.stars:'✓')+'</span></span>'; }).join('')+'</div>';
  return {html:h,pick:t.pick}; }
/* v12.23.1 還不能選的圖示換成鎖，不寫要等哪一步（2026-12-26：畫面太凌亂） */
function floatsHtml(list){ return list.map(function(df,i){ return '<span class="fl" style="--i:'+i+';--x:'+((i*37+11)%84+4)+'%;--y:'+((i*53+23)%68+12)+'%;--d:'+(16+(i*7)%11)+'s" data-k="'+esc(df.k)+'"><span class="port">'+artHtml(df)+'</span></span>'; }).join(''); }
/* ---------- v12.16.0 等候步驟的新聞（steps news=1、STAR.news 至少一則）：在 #tb-main 裡換掉圖、名稱與「等候中」，不蓋住最上層的東西、不唸 ---------- */
var NEWS_EL=(function(){ var d=document.createElement('div'); d.className='tb-news'; d.id='tb-news'; d.hidden=true; $('tb-main').appendChild(d); return d; })();
function newsOf(r){ if(!r||!r.wait)return null; var df=defOf(r.slot,r.k,r.date), L=newsList(); return df&&df.news&&L.length?L:null; }
/* v12.19.0 等候新聞：管理室核可／勾選的三則（S.nw.list），一則都沒有就照舊 texts news_1–news_3（ST.news） */
var NWS=window.STAR_NEWS||null, NW_EVERY=10*60000, NW_FORCE_GAP=30000;
S.nw={items:null,at:0,tryAt:0,busy:false,sig:null,list:[],calcAt:0};
function newsList(){ return S.nw.list.length?S.nw.list:(ST.news||[]); }
function nwLoad(force){ var now=Date.now(); if(!NWS||!NWS.read||S.nw.busy||S.authLost)return; if(now-S.nw.tryAt<(force?NW_FORCE_GAP:NW_EVERY))return;
  S.nw.busy=true; S.nw.tryAt=now; NWS.read().then(function(r){ S.nw.items=r.items||[]; },function(e){ console.error('讀不到新聞分頁（N1）',e); })
    .then(function(){ S.nw.busy=false; S.nw.at=Date.now(); nwCalc(true); render(); }); }
function nwCalc(force){ var now=Date.now(); if(!force&&now-S.nw.calcAt<30000)return; S.nw.calcAt=now; var L=[];
  if(NWS&&S.nw.items&&S.nw.items.length){ try{ L=NWS.timeline(S.nw.items,S.live&&S.live.news,now,NWS.conf).map(function(x){ return {text:x.item.text,zhuyin:x.item.zhuyin,art:x.item.art}; }); }catch(e){ console.error('新聞算不出來（N2）',e); L=[]; } }
  S.nw.list=L; }
function artSrc(a){ return /^data:image\//.test(a)?a:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(a); }
function newsZy(it){ return ZY.tpl(it.text,it.zhuyin,/\{kid\}/.test(it.text)?{kid:ZY.seg(ST.kidName,'')}:{},'nwz'); }
/* 一次一則：v12.21.0 起不自動換、點畫面也不換，只有「下一則」按鈕換（兩則以上才有按鈕與圓點；最後一則再按回到第一則）；
   S.news＝{key 這一次等候, i 第幾則, at 換到這一則的時刻} */
function newsRender(r,df,L,now){ var key=runKey(r), N=S.news; if(!N||N.key!==key)N=S.news={key:key,i:0,at:now};
  if(N.i>=L.length)N.i=0;
  var it=L[N.i], a=safeArt(it.art);
  setHtml(NEWS_EL,'newsSig','<div class="nw-top">'+ZY.join([stepSeg(r.k,df),'・','等候中'])+'</div>'
    +'<div class="nw-body">'+(a?'<img class="nw-art" alt="" draggable="false" src="'+artSrc(a)+'">':'')+'<p class="nw-txt">'+newsZy(it)+'</p></div>'
    +(L.length>1?'<div class="nw-foot"><div class="nw-dots" aria-hidden="true">'+L.map(function(x,i){ return '<i'+(i===N.i?' class="on"':'')+'></i>'; }).join('')+'</div>'
      +'<button type="button" class="nw-next" data-nw-next="1">'+ZY.fixed('下一則')+'</button></div>':'')); }
/* v12.25.0 週末與放假日沒有「等候」那一步：等待畫面多一顆「今天的新聞」，按了整頁看同樣的三則，看完按「看完了」。
   大人開了格、開始計時、換到別的畫面、或 10 分鐘沒碰就收起來。只有這裡算出來的三則（管理端那邊的）才顯示，不拿 texts 的舊新聞 */
var NWO=(function(){ var d=document.createElement('div'); d.className='tb-news nw-over'; d.id='tb-nwo'; d.hidden=true; $('tablet').appendChild(d); var b=document.createElement('button'); b.type='button'; b.className='nw-btn'; b.id='tb-nwb'; b.hidden=true; $('tb-wait').appendChild(b); return {el:d,btn:b,on:false,i:0,at:0,sig:''}; })();
function nwoFree(){ var d=todayTP(), w=new Date(d+'T00:00:00Z').getUTCDay(); return w===0||w===6||isOff(d); }
function nwoRender(now){ var L=S.nw.list, can=S.view==='wait'&&nwoFree()&&L.length>0; if(NWO.btn.hidden===can){ NWO.btn.hidden=!can; if(can&&!NWO.btn.firstChild)NWO.btn.innerHTML=ZY.fixed('今天的新聞'); }
  if(NWO.on&&(!can||now-NWO.at>10*60000))NWO.on=false; if(NWO.el.hidden===NWO.on)NWO.el.hidden=!NWO.on; if(!NWO.on)return;
  if(NWO.i>=L.length)NWO.i=0; var it=L[NWO.i], a=safeArt(it.art);
  setHtml(NWO.el,'nwoSig','<div class="nw-body">'+(a?'<img class="nw-art" alt="" draggable="false" src="'+artSrc(a)+'">':'')+'<p class="nw-txt">'+newsZy(it)+'</p></div>'
    +'<div class="nw-foot"><button type="button" class="nw-next nw-done" data-nw="x">'+ZY.fixed('看完了')+'</button>'+(L.length>1?'<div class="nw-dots" aria-hidden="true">'+L.map(function(x,i){ return '<i'+(i===NWO.i?' class="on"':'')+'></i>'; }).join('')+'</div><button type="button" class="nw-next" data-nw="n">'+ZY.fixed('下一則')+'</button>':'')+'</div>'); }
NWO.btn.addEventListener('click',function(){ NWO.on=true; NWO.i=0; NWO.at=Date.now(); nwoRender(NWO.at); });
NWO.el.addEventListener('click',function(e){ NWO.at=Date.now(); var b=e.target&&e.target.closest?e.target.closest('[data-nw]'):null; if(!b)return; if(b.dataset.nw==='x')NWO.on=false; else NWO.i=(NWO.i+1)%Math.max(1,S.nw.list.length); nwoRender(NWO.at); });
/* v12.21.0 他按「下一則」：換下一則，最後一則再按回到第一則（新聞區的內容會整個重畫，所以掛在新聞區上用事件委派） */
NEWS_EL.addEventListener('click',function(e){ var b=e.target&&e.target.closest?e.target.closest('[data-nw-next]'):null; if(!b)return;
  var L=newsOf(S.running), N=S.news; if(!L||!N||L.length<2||S.doneUntil>Date.now())return; N.i=(N.i+1)%L.length; N.at=Date.now(); render(); });
function render(){ var now=Date.now(), r=S.running, showDone=S.doneUntil>now;
  if(!r&&!showDone&&S.sumUntil>now&&S.slotSum){ show('sum'); setHtml($('tb-sum'),'sumSig',sumHtml(S.slotSum)); setHtml($('tb-kp'),'kpSig',''); renderFoot(now); return; }
  /* v12.18.0 週六結算與選目標：大人開了格、在計時或閒置太久就收起來 */
  if(S.stView&&(r||showDone||S.cell||now-S.stAt>ST_IDLE_MS))stClose();
  if(S.stView){ show('settle'); stRender(now); $('tb-try').hidden=true; setHtml($('tb-kp'),'kpSig',''); $('kid-mute').hidden=true; renderFoot(now); return; }
  $('tb-try').hidden=!((r&&r['try'])||(showDone&&S.doneTry)||(!r&&S.cell&&S.cell['try']));
  if(!(r&&!showDone&&r._mv&&r._mv.phase!=='run'))$('tb-main').classList.remove('ismv');
  if(showDone||r){ show('main'); var step=$('tb-step'), clk=$('tb-clock'), ref=$('tb-ref'), dn=$('tb-done'), ic=$('tb-icon'), sig;
    var nwL=showDone?null:newsOf(r); $('tb-main').classList.toggle('isnews',!!nwL); NEWS_EL.hidden=!nwL; /* v12.16.0 等候步驟的新聞 */
    if(WR_ON)wearRender(showDone?null:r); /* v12.29.0 */
    if(showDone){ var ld=S.lastDone, dd=defOf(ld.slot,ld.k,ld.date), ns=ld.stars==null||noStarDone(ld); sig='d|'+JSON.stringify(ld);
      if(S.mainSig!==sig){ S.mainSig=sig; ic.innerHTML=artHtml(dd,'big'); step.innerHTML=nameHtml(ld.k,dd,1); step.setAttribute('data-step',ld.k); dn.innerHTML='<span class="dtxt">'+(ns?ZY.fixed('完成'):ZY.join([ld.stars+' ','顆','星']))+'</span>'+(!ns?'<span class="dstars">'+'★'.repeat(Math.max(0,+ld.stars))+'</span>':''); }
      dn.hidden=false; $('tb-ring').hidden=true; ref.hidden=true; $('tb-main').classList.remove('isdl'); $('tb-main').classList.add('isdone'); }
    else if(r._mv&&r._mv.phase!=='run'){ /* v12.11.0 搬平板待命與倒數：圖、名稱、大開始鈕（倒數時換成數字），沒有碼表 */
      var dfm=defOf(r.slot,r.k,r.date); sig='m|'+r._mv.key+'|'+mvHtml(r,now); $('tb-main').classList.remove('isdone'); $('tb-main').classList.remove('paused'); $('tb-main').classList.add('isdl'); $('tb-main').classList.add('ismv');
      if(S.mainSig!==sig){ S.mainSig=sig; S.mvSubSig=''; ic.innerHTML=artHtml(dfm,'big'); step.innerHTML=nameHtml(r.k,dfm,+r.rep||1); step.setAttribute('data-step',stepName(r)); dn.innerHTML=mvHtml(r,now); }
      if($('tb-mvsub'))setHtml($('tb-mvsub'),'mvSubSig',mvSub(r._mv,now));
      dn.hidden=false; $('tb-ring').hidden=true; ref.hidden=true; setHtml($('tb-kp'),'kpSig',''); }
    else if(r.wait||r.dl){ /* v12.10.0 等候、截止型：圖、名稱、一行狀態（截止型加收尾時刻），沒有碼表與進度環 */
      var dfw=defOf(r.slot,r.k,r.date), wsg=r.wait?'w':'d', dle=r.dl&&ST.dl&&(ST.dl.judge===false?ST.dl.stop||ST.dl.line3:ST.dl.line3)||''; /* v12.10.2 收尾時刻顯示 meta dl_line3（語音照舊看 running.dl）；v12.14.0 dl_judge=0 顯示 dl_stop */ sig='x|'+wsg+'|'+r.k+'|'+(r.rep||1)+'|'+r.s+'|'+dle; $('tb-main').classList.remove('isdone'); $('tb-main').classList.remove('paused'); $('tb-main').classList.add('isdl');
      if(S.mainSig!==sig){ S.mainSig=sig; ic.innerHTML=artHtml(dfw,'big'); step.innerHTML=nameHtml(r.k,dfw,+r.rep||1); step.setAttribute('data-step',stepName(r));
        dn.innerHTML=r.wait?'<span class="dtxt">'+ZY.fixed('等候中')+'</span>':'<span class="dtxt">'+ZY.join([stepSeg(r.k,dfw),'中'])+'</span>'+(dle?'<span class="dsub">'+ZY.join(['收尾',' '+String(dle).replace(/^0/,'')])+'</span>':''); }
      dn.hidden=false; $('tb-ring').hidden=true; ref.hidden=true; setHtml($('tb-kp'),'kpSig','');
      if(nwL)newsRender(r,dfw,nwL,now); }
    else { $('tb-main').classList.remove('isdone'); $('tb-main').classList.remove('isdl'); var df=defOf(r.slot,r.k,r.date), el=Math.floor(elMs(r,now)/1000), pz=pausedEff(r,now), kpa=kpActive(r,now), kk=kpFor(r), kidPz=kpa||(r.paused&&kk&&r.kpo===kk.id&&!kk.e); sig='r|'+r.k+'|'+(r.rep||1)+'|'+r.s;
      if(S.mainSig!==sig){ S.mainSig=sig; ic.innerHTML=artHtml(df,'big'); step.innerHTML=nameHtml(r.k,df,+r.rep||1); step.setAttribute('data-step',stepName(r)); }
      dn.hidden=true; $('tb-ring').hidden=false; var cdn=cdOf(r,df), sh=cdn?Math.ceil(cdLeft(r,now)/1000):el; /* v12.30.0 */ clk.textContent=Math.floor(sh/60)+':'+pad(sh%60); clk.classList.toggle('over',!cdn&&!r.untimed&&!!r.ref&&el>r.ref*60); clk.classList.toggle('paused',pz);
      ringDraw(r,now);
      var lcap=capNow(r,now,elMs(r,now)); /* v12.13.0 過了離家時刻：參考下面一行最多幾顆（v12.15.0 現在完成會拿幾顆，帶碼表毫秒） */
      var nst=lcap!=null?null:nowStars(r,df,elMs(r,now)); /* v12.26.0 現在完成拿幾顆（上面那一行出現時只顯示它） */
      ref.hidden=!(pz||(!r.untimed&&r.ref)||lcap!=null);
      var kcap=kidPz?kpCap(kk):0, left=kidPz?Math.max(0,Math.ceil((kk.s+kcap-now)/1000)):0;
      setHtml(ref,'refSig',kidPz?ZY.join(['暫停中','（',kidReasonSeg(kk.reason),'）'].concat(kcap===Infinity?[]:[' ','還有',' '+Math.floor(left/60)+':'+pad(left%60)])):pz?ZY.join(['暫停中'].concat(r.reason?['（',reasonSeg(r.reason),'）']:[])):(cdn?ZY.fixed(sh>0?'剩下的時間':'時間到，請大人來看'):!r.untimed&&r.ref?(refSec(r.ref)?ZY.join(['參考 ',refSec(r.ref)+' ','秒']):ZY.join(['參考 ',r.ref+' ','分鐘'])):'')+(lcap!=null||nst!=null?'<span class="rcap">'+(lcap!=null?capHtml(lcap):nowHtml(nst))+'</span>':'')); $('tb-main').classList.toggle('paused',pz);
      setHtml($('tb-kp'),'kpSig',kpHtml(r,now)); } }
  else if(S.cell){ show('tiles'); var tl=tilesHtml(S.cell);
    if(S.pick&&!tl.pick.some(function(df){return df.k===S.pick}))S.pick=null;
    setHtml($('tb-hint'),'hintSig',S.pick?TZ('kid_picked',{step:stepSeg(S.pick,defOf(S.cell.slot,S.pick,S.cell.date))}):TZ('kid_pick_hint'));
    if(tl.html!==S.tilesSig){ S.tilesSig=tl.html; $('tb-tilebox').innerHTML=tl.html; } }
  if(!r||showDone)setHtml($('tb-kp'),'kpSig','');
  if(!r){ S.kpPicking=null; }
  if(showDone||r||S.cell){ S.waitN=0; }
  else { show('wait'); setHtml($('tb-wtitle'),'waitSig',TZ('kid_wait_title')); $('tb-wclock').textContent=hmTP(); if(!S.wsubSet){ S.wsubSet=1; $('tb-wsub').innerHTML=TZ('tablet_idle'); }
    var ns=nextSlotSteps(S.live), fs=ns.slot+'|'+ns.steps.map(function(d){return d.k}).join(',');
    if(fs!==S.floatSig){ S.floatSig=fs; $('tb-floats').innerHTML=''; } /* v12.6.0 不再飄步驟圖，改流星（meteorTick） */
    S.waitN=ns.steps.length; S.waitSlot=ns.slot; waitSettle(now); }
  var mb=$('kid-mute'), canMusic=!!MU&&musicWanted(); mb.hidden=true; mb.textContent=S.mute?'🔇':'🔊'; mb.classList.toggle('off',S.mute);
  renderFoot(now); }
function renderFoot(now){
  setHtml($('tb-foot'),'footSig',(S.preview>now?'<span class="fnum">'+esc(diagLine())+'</span><span class="fsep"></span>':'')+((MU&&MU.blocked)||(!S.unlocked&&!(MU&&MU.playing))?ZY.fixed('點一下畫面，就有聲音')+'<span class="fsep"></span>':'')+(S.lastRead?'<span class="fnum">↻ '+S.lastRead+'</span>':'')+(S.err?'<span class="fsep"></span>'+ZY.fixed('連不上，請找爸爸媽媽')+'<span class="fnum">（'+S.err+'）</span>':'')); }
/* 進度環：扣掉暫停的經過時間／參考時間，到參考時間剛好填滿；超過停在滿格換顏色；不計時或沒有參考時間的步驟不顯示 */
function ringDraw(r,now){ var ring=$('tb-ring'), fg=$('tb-rfg'), on=!r.untimed&&!!r.ref, ms=elMs(r,now), pz=pausedEff(r,now), p=on?Math.min(1,ms/(r.ref*60000)):0, over=on&&ms>r.ref*60000&&!cdOf(r,defOf(r.slot,r.k,r.date));
  var sig=(on?1:0)+'|'+Math.round(p*1000)+'|'+(over?1:0)+'|'+(pz?1:0); if(S.ringSig===sig)return; S.ringSig=sig;
  ring.classList.toggle('nor',!on); ring.classList.toggle('over',over); ring.classList.toggle('paused',pz); fg.setAttribute('stroke-dasharray',(p*100).toFixed(1)+' 100'); }
/* ---------- 等待畫面音樂（v12.4.1） ---------- */
function musicWanted(){ return (S.view==='wait'&&S.waitN>0&&afterOpen(S.waitSlot))||(S.view==='tiles'&&!!S.cell); } /* v12.5.0 圖卡畫面也放 */
function afterOpen(slot){ var o=(ST.musicFrom&&ST.musicFrom[slot])||(ST.open&&ST.open[slot]); return !o||hmTP()>=o; }
/* v12.8.0 計時畫面：steps 的 music 欄有填（1／2）才放那一首，暫停中停；沒填照舊不放 */
var STEP_MUSIC_MAX=40*60000;
function musicSong(now){ var r=S.running; if(S.view==='main'){ if(!r||S.doneUntil>now||(r._mv&&r._mv.phase!=='run'))return 0; var df=defOf(r.slot,r.k,r.date); return df&&(df.music||df.songs.length)&&!df.quiet&&!pausedEff(r,now)?(smPick(r)?3:df.music||0):0; } /* v12.16.0 安靜模式不放 */ return musicWanted()?1:0; }
function musicTick(now){ if(!MU)return;
  if(S.preview>now&&S.view==='wait'){ if(!MU.playing){ plStart(1); MU.start(1); S.mus.at=now; } return; } /* 試播中：不看時段與靜音 */
  if(S.preview){ S.preview=0; MU.stop(); S.mus.at=0; return; }
  var song=document.visibilityState==='visible'?musicSong(now):0, cx=song?(S.view==='main'?'s|'+runKey(S.running):'w'):''; /* v12.4.5：登入過期（點一下繼續）時照樣放；v12.5.0 不等點畫面，瀏覽器不准時等他點 */
  if(song===3&&MU.playing&&MU.song!==3&&MU.source==='file'&&S.mus.atCx===cx)song=MU.song; /* v12.28.0 這一步已經先放了原本的歌：放完這一首再換 */
  if(cx!==S.mus.cx){ S.mus.cx=cx; S.mus.capped=false; S.mus.fresh=true; } /* v12.12.0 fresh＝又開始放（換畫面或換步驟）：歌單有下一首就換 */
  if(!song){ if(MU.playing)MU.stop(); S.mus.capped=false; return; }
  if(S.mute){ if(MU.playing)MU.stop(); return; }
  if(MU.playing&&MU.song===song&&!(S.mus.fresh&&plHasNext(song))&&!(song===3&&SM.run!==runKey(S.running))){ S.mus.fresh=false; if(now-S.mus.at>(S.view==='main'?STEP_MUSIC_MAX:MUSIC_MAX)){ MU.stop(); S.mus.capped=true; } return; }
  S.mus.fresh=false;
  var swap=MU.playing&&S.mus.atCx===cx; /* v12.27.0 同一步裡換成專用的那首：40 分上限接著算 */
  if(MU.playing)MU.stop(true);
  if(!S.mus.capped&&!MU.blocked){ var cont=MU.ended===song||(!!MU.ended&&S.mus.atCx===cx); if(song===3)smStart(S.running); else plStart(song); MU.start(song); if(!cont&&!swap){ S.mus.at=now; S.mus.atCx=cx; } } } /* v12.12.0 一首放完接下一首：不重算 10 分鐘上限 */
/* ---------- v12.27.0 步驟專用音樂；v12.28.0 改成歌單（engine songList／nextSong）：接著上次放過的下一首，記在這台（SONG_KEY）。
   只先抓「下一首」：正在計時的、開著的格還沒做的、沒開格時下一格的步驟，一次一首；抓不到的每分鐘再試、先跳過，放不出來的這次不再用；用不到的就放掉 ---------- */
var SONG_KEY='star12-songs', SM={up:{},url:{},bad:{},dead:{},load:'',cur:'',run:''};
function smLast(p,v){ var o={}; try{ o=JSON.parse(localStorage.getItem(SONG_KEY)||'{}')||{}; if(v){ o[p]=v; localStorage.setItem(SONG_KEY,JSON.stringify(o)); } }catch(e){} return o[p]||''; }
function smUps(){ if(TH.up)SM.up=TH.up; return SM.up; } /* 重讀清單的那一下先用原來的，正在放的不會被切斷 */
function smPlace(slot,k){ return 's|'+slot+'|'+k; }
function smKeys(slot,k,date){ var p=smPlace(slot,k), df=defOf(slot,k,date); return df&&(df.music||df.songs.length)&&!df.quiet?E.songList(df,smUps()[p],((S.live&&S.live.bgm)||{})[p]).filter(function(x){ return !x.off; }).map(function(x){ return x.key; }):[]; }
/* 現在能放的下一首（抓好了、放得出來的）；都沒有回空字串 */
function smPick(r){ if(SM.cur&&!MU.ok(3))SM.dead[SM.cur]=1; return E.nextSong(smKeys(r.slot,r.k,r.date),smLast(smPlace(r.slot,r.k)),function(q){ return !!SM.url[q]&&!SM.dead[q]; }); }
function smStart(r){ var run=runKey(r), q; if(SM.run===run&&SM.cur&&MU.ended!==3&&!SM.dead[SM.cur])return; /* 暫停後繼續：接著放同一首 */
  q=smPick(r); if(!q)return; SM.cur=q; SM.run=run; MU.setFile(SM.url[q],3,{loop:false}); smLast(smPlace(r.slot,r.k),q); }
function smWant(){ if(!MU||!window.KIDMUSICFILE||!TH.up)return; var L=[], c=S.cell, r=S.running, now=Date.now(), keep={}, d=todayTP(), sl=+tpParts().hour<12?'M':'N', add=function(slot,k,date){ var q=E.nextSong(smKeys(slot,k,date),smLast(smPlace(slot,k)),function(x){ return !SM.dead[x]&&!(now-(SM.bad[x]||0)<60000); }); if(q){ keep[q]=1; L.push(q); } };
  if(r)add(r.slot,r.k,r.date); if(c)E.daySteps(ST,c.slot,c.date,c.d.mode,c.d.asWed,c.d).forEach(function(o){ if(!E.settled(E.firstOf(c.d,o.k)))add(c.slot,o.k,c.date); }); else if(!r)E.daySteps(ST,sl,d,'',false).forEach(function(o){ add(sl,o.k,d); });
  Object.keys(SM.url).forEach(function(q){ if(q!==SM.cur&&!keep[q]){ URL.revokeObjectURL(SM.url[q]); delete SM.url[q]; } });
  if(SM.load)return; var q=L.filter(function(x){ return !SM.url[x]; })[0]; if(!q)return; SM.load=q;
  (q.indexOf('@')<0?fileUrl(q):window.KIDMUSICFILE.placeUrl(q.split('@')[0])).then(function(u){ SM.url[q]=u; },function(e){ console.error('步驟音樂下載失敗，先跳過這一首',e); SM.bad[q]=Date.now(); }).then(function(){ SM.load=''; }); }
$('kid-mute').addEventListener('click',function(e){ e.stopPropagation(); S.mute=!S.mute; try{ localStorage.setItem(MUTE_KEY,S.mute?'1':'0'); }catch(x){} if(!S.mute){ S.mus.capped=false; if(MU)MU.unlock(); } render(); });
$('tb-wait').addEventListener('click',function(){ if(S.mus.capped){ S.mus.capped=false; } });
$('tb-tiles').addEventListener('click',function(){ if(S.mus.capped){ S.mus.capped=false; } },true);
/* v12.4.2 試播：等待畫面的時鐘連點三下，不管時段先放 30 秒（大人測試用，平板上不顯示任何字） */
var tapN=0, tapT=0;
$('tb-wclock').addEventListener('click',function(){ var now=Date.now(); tapN=now-tapT<700?tapN+1:1; tapT=now; if(tapN<3||!MU)return; tapN=0; if(S.preview>now){ S.preview=1; return; } /* 試播中再連點三下：停 */
  MU.unlock(); MU.beep(); speak('語音測試'); S.preview=now+MUSIC_MAX; S.mus.capped=false; if(!MU.playing){ plStart(1); MU.start(1); } S.mus.at=now; });
/* v12.4.3 試播期間底部多一行診斷（只有英數字）：版本、音樂來源、聲音通道狀態、平板有沒有中文語音 */
function diagLine(){ var d=MU?MU.diag():{ctx:'-',mode:'-',file:'-'}, vs=[]; try{ vs=window.speechSynthesis?window.speechSynthesis.getVoices():[]; }catch(e){} var zh=vs.filter(function(v){return /^zh/i.test(String(v.lang||'').replace('_','-'))}).length;
  return '♪ v'+(ST.version||'')+' · '+d.mode+' · audio '+d.ctx+' · file '+d.file+(d.file2&&d.file2!=='none'?' · file2 '+d.file2:'')+' · tts zh '+zh+'/'+vs.length+(window.speechSynthesis?'':' · no tts'); }
/* ---------- v12.5.0 平日早上離家倒數 ---------- */
/* v12.9.0 late＝過了時間的提醒用：只看已經到點的格（晚上優先），不受到點 30 分後收起倒數條的限制。
   v12.9.1 早上過時提醒最多講多久：過了 leave_m 滿這麼多分鐘就不再講（晚上沒有這個上限） */
var LATE_M_MAX_MIN=60;
/* v12.27.0 時刻問 engine goalAt（當天選的 > 長期 > 設定表；v12.24.2 起週末與放假日沒有，當天選了才有）；提前幾分顯示、第幾分講照設定表，沒填 leave_m／leave_n 用這裡的 */
var LEAVE_DEF={M:{barMin:30,voiceMin:[15,20,25,27,29,30]},N:{barMin:15,voiceMin:[5,10,12,14,15]}};
function leaveState(now,late){ if(!S.live)return null; var p=tpParts(), date=p.year+'-'+p.month+'-'+p.day;
  var out=null; (late?['N','M']:['M','N']).forEach(function(slot){ if(out)return;
    var d=null; Object.keys(S.live.drafts||{}).forEach(function(k){ var c=cellOf(S.live,k); if(c.date===date&&c.slot===slot&&c.d&&c.d.sys===12&&(!d||dAt(c.d)>dAt(d)))d=c.d; });
    if(!d||d.submitted)return;
    var at=E.goalAt(ST,slot==='M'?'leave':'story',date,d), L=at&&Object.assign({},LEAVE_DEF[slot],(ST.leave||{})[slot],{at:at}); if(!L)return;
    var ends=ST.steps['new'][slot].filter(function(o){ return o.days!=='off'&&(slot==='M'?o.kind==='point':(o.kind==='story'||o.kind==='point')); }); /* v12.10.0 停用的終點不算 */
    if(ends.some(function(o){ var st=E.firstOf(d,o.k); if(late&&o.kind==='story'&&st&&st.st==='skip')return false; return st&&(st.e||st.heard||st.st); }))return;
    if(ST.steps['new'][slot].some(function(o){ return o.kind==='point'&&o.days==='off'; })&&stepsLeft(slot,date,d)===0)return; /* 終點停用：0 步就收起 */
    var atMs=Date.parse(date+'T'+L.at+':00+08:00'), from=atMs-L.barMin*60000; if(!late&&!(now>=atMs&&now<atMs+60000)&&noStory(slot,date,d,now))return; /* v12.29.2 到點那一句講完就收起，過時提醒照講 */
    if(late?(now<atMs||(slot==='M'&&now>=atMs+LATE_M_MAX_MIN*60000)):(now<from||now>atMs+30*60000))return;
    out={slot:slot,L:L,date:date,d:d,from:from,at:atMs,left:atMs-now,p:Math.min(1,(now-from)/(L.barMin*60000)),label:L.at.replace(/^0/,'')}; });
  return out; }
/* v12.8.0 這一格還沒好的步驟數（計時與不計時；晚上還不知道在家或外食時都算） */
function stepsLeft(slot,date,d){ var dr=d||{steps:[],mode:''}; if(slot==='N'&&!E.settled(E.firstOf(dr,R_ANCHOR('N'))))dr=Object.assign({},dr,{mode:''});
  return E.daySteps(ST,slot,date,dr.mode,dr.asWed,dr).filter(function(df){ return (df.kind==='timed'||df.kind==='untimed')&&(!dr.late||df.late)&&!E.settled(E.firstOf(dr,df.k)); }).length; } /* v12.10.0 晚歸只算 late=1 */
function leaveTick(now){ var ls=leaveState(now), bar=$('tb-leave'), red=$('tb-red'); if(!bar)return;
  lateTick(leaveState(now,true),now);
  var tb=$('tablet'); if(!ls){ bar.hidden=true; red.style.opacity=0; if(tb)tb.classList.remove('hasleave'); return; }
  bar.hidden=false; if(tb)tb.classList.add('hasleave'); red.style.opacity=(0.08+ls.p*0.5).toFixed(3);
  var min=Math.max(0,Math.ceil(ls.left/60000)), sig=ls.left>0?'l'+min:'now'; if(S.leaveSig!==ls.slot+sig+ls.label){ S.leaveSig=ls.slot+sig+ls.label; $('tb-ltxt').innerHTML=ls.left>0?ZY.join(['還有',' '+min+' ',ls.slot==='M'?'分鐘出門':'分鐘聽故事'])+'<span class="fnum"> （'+esc(ls.label)+'）</span>':ZY.fixed(ls.slot==='M'?'出門時間到了':'聽故事時間到了'); }
  $('tb-lfill').style.width=((1-ls.p)*100).toFixed(2)+'%'; bar.classList.toggle('late',ls.left<=0); bar.classList.toggle('warn',ls.left>0&&ls.left<=5*60000);
  ls.L.voiceMin.forEach(function(m){ var t=ls.from+m*60000, key=ls.date+'|'+ls.slot+'|'+ls.L.at+'|'+m; if(now>=t&&now<t+60000&&!S.leaveSpoken[key]){ S.leaveSpoken[key]=1; var rest=ls.L.barMin-m, n=rest>0?stepsLeft(ls.slot,ls.date,ls.d):0; speak(rest>0?TV(ls.slot==='M'?'voice_leave':'voice_story_leave',{min:rest})+(n>0?' '+TV('voice_steps_left',{n:n}):''):TV(ls.slot==='M'?'voice_leave_now':'voice_story_now')); } });
}
S.leaveSpoken={};
/* v12.9.0 過了時間的提醒：到點後每 60 秒一句「還有 N 步」（N 同 stepsLeft）；送出、記了終點（晚上故事有聽或終點；v12.29.1 記沒聽照講）或 N＝0 就不講。
   這一格有步驟在暫停（大人或他自己按的）不講；7 秒內剛講過任何一句、或這一步的提醒／超時鼓勵 7 秒內要講，就延到那句講完後 7 秒 */
var LATE_MS=60000;
function stepSpeechIn(now){ var r=S.running; if(!r||pausedEff(r,now))return Infinity; var sp=S.spoken[runKey(r)]; if(!sp)return Infinity; var el=elMs(r,now), best=Infinity;
  sp.plan.forEach(function(c,i){ if(!sp.done[i]&&c.t>=el)best=Math.min(best,c.t-el); });
  if(!r.untimed&&r.ref&&sp.encAt&&el>=r.ref*60000){ best=Math.min(best,Math.max(0,sp.encAt+encOf(r,defOf(r.slot,r.k,r.date),el).iv-el)); }
  return best; }
function lateTick(ls,now){ if(!ls||ls.left>0)return; var key=ls.date+'|'+ls.slot+'|'+ls.L.at, L=S.late; if(!L||L.key!==key)L=S.late={key:key,next:ls.at+LATE_MS};
  if(now<L.next)return;
  var n=stepsLeft(ls.slot,ls.date,ls.d); if(n<=0)return;
  var r=S.running; if(r&&r.date===ls.date&&r.slot===ls.slot&&pausedEff(r,now))return;
  if(now-(S.lastSpeakAt||0)<GAP){ L.next=(S.lastSpeakAt||0)+GAP; return; }
  var up=stepSpeechIn(now); if(up<GAP){ L.next=now+up+GAP; return; }
  speak(TV(ls.slot==='M'?'voice_leave_late':'voice_sleep_late',{n:n})); L.next=now+LATE_MS; }
/* ---------- v12.27.0 熄燈前 5 分鐘與到點各講一次 ---------- */
var NIGHT_KEY='star12-night', SLEEP_SOON=5; S.night=null; S.sleepSaid={};
if(ST.sleepAt)try{ S.night=JSON.parse(localStorage.getItem(NIGHT_KEY)||'null'); }catch(e){}
/* 今天晚上那一格最後看到的草稿：正式送出後草稿刪了還留著，被清掉的、試跑結束的不留 */
function nightPoll(f){ if(!ST.sleepAt)return; var td=todayTP(), best=null, n=S.night, sd=f&&f.lastSlotDone; Object.keys((f&&f.drafts)||{}).forEach(function(k){ var c=cellOf(f,k); if(c.date===td&&c.slot==='N'&&c.d&&c.d.sys===12&&(!best||dAt(c.d)>dAt(best.d)))best=c; });
  var x=best?{key:best.key,date:td,d:best.d}:n&&n.date===td&&n.key.indexOf('try|')!==0&&sd&&sd.date===td&&sd.slot==='N'&&!sd['try']?n:null, sg=JSON.stringify(x); if(sg===JSON.stringify(n))return; S.night=x; try{ if(x)localStorage.setItem(NIGHT_KEY,sg); else localStorage.removeItem(NIGHT_KEY); }catch(e){} }
function sleepTick(now){ var n=S.night; if(!n||S.authLost||!S.live||n.date!==todayTP())return; var w=E.sleepCue(ST,n.date,n.d,now,!!S.running,SLEEP_SOON); if(!w)return;
  var key=n.date+'|'+E.goalAt(ST,'sleep',n.date,n.d)+'|'+w; if(S.sleepSaid[key])return; S.sleepSaid[key]=1; speak(TV(w==='soon'?'voice_sleep_soon':'voice_sleep_now',{min:SLEEP_SOON})); }
/* ---------- v12.5.0 完成的煙火動畫（canvas，約 4 秒） ---------- */
var FW_C=['#ffd23f','#3ee8ff','#ff8a1f','#9cff7a','#ff6bd6','#ffffff'];
function fwStart(stars){ var cv=$('tb-fw'); if(!cv)return; var n=Math.max(2,Math.min(5,(+stars||0)+2)), now=Date.now(); S.fw={t0:now,bursts:[]};
  for(var i=0;i<n;i++)S.fw.bursts.push({t:now+250+i*520,x:0.18+Math.random()*0.64,y:0.18+Math.random()*0.35,c:FW_C[i%FW_C.length],parts:null}); }
function fwTick(now){ var cv=$('tb-fw'), f=S.fw; if(!cv)return; if(!f||now-f.t0>6000||(S.view!=='main'&&S.view!=='sum')){ if(cv.width){ cv.width=0; cv.hidden=true; } if(f&&now-f.t0>6000)S.fw=null; return; }
  cv.hidden=false; var W=window.innerWidth, H=window.innerHeight; if(cv.width!==W){ cv.width=W; cv.height=H; } var g=cv.getContext('2d'); g.clearRect(0,0,W,H); g.globalCompositeOperation='lighter';
  f.bursts.forEach(function(b){ var dt=(now-b.t)/1000; if(dt<0){ var rise=1+dt/0.25; if(rise>0){ g.fillStyle=b.c; g.beginPath(); g.arc(b.x*W,H-(H-b.y*H)*rise,3,0,7); g.fill(); } return; }
    if(!b.parts){ b.parts=[]; for(var k=0;k<90;k++){ var a=Math.random()*Math.PI*2, v=(0.25+Math.random()*0.75)*Math.min(W,H)*0.42; b.parts.push([Math.cos(a)*v,Math.sin(a)*v]); } }
    if(dt>2.4)return; var al=Math.max(0,1-dt/2.4); g.fillStyle=b.c; g.globalAlpha=al;
    b.parts.forEach(function(q){ var x=b.x*W+q[0]*dt*(1-dt*0.18), y=b.y*H+q[1]*dt*(1-dt*0.18)+120*dt*dt; g.beginPath(); g.arc(x,y,4,0,7); g.fill(); }); g.globalAlpha=1; });
  g.globalCompositeOperation='source-over'; }
/* ---------- v12.6.0 整格總結頁；v12.8.2 慶祝風格、每一步幾顆星的長條、和上一次同一格比 ---------- */
var MEET=0.8, SUM_HIST_KEY='star12-sum-hist', CF_C=['#ffe14d','#3ee8ff','#ff5fa2','#9cff7a','#ffffff','#ff8a1f','#b38cff'];
/* 上一次的總星數：只記在這台平板（{'YYYY-MM-DD|M': {stars, full}}，留最近 40 筆）；試跑不記 */
function sumHist(){ try{ var o=JSON.parse(localStorage.getItem(SUM_HIST_KEY)||'{}'); return o&&typeof o==='object'?o:{}; }catch(e){ return {}; } }
function sumRecord(date,slot,stars,full){ if(!date||(slot!=='M'&&slot!=='N')||stars==null)return; try{ var h=sumHist(); h[date+'|'+slot]={stars:+stars||0,full:+full||0};
  Object.keys(h).sort().slice(0,-40).forEach(function(k){ delete h[k]; }); localStorage.setItem(SUM_HIST_KEY,JSON.stringify(h)); }catch(e){} }
function sumPrev(date,slot){ var h=sumHist(), best=null; Object.keys(h).forEach(function(k){ var p=k.split('|'); if(p[1]===slot&&p[0]<date&&(!best||p[0]>best))best=p[0]; }); return best&&h[best+'|'+slot]?{date:best,stars:+h[best+'|'+slot].stars||0}:null; }
/* 每一步的星數（給星的步驟；還沒做的小步驟不列）；長條滿格＝這一步最多拿得到的星數 */
function barsOf(slot,date,d,final){ if(!d)return null; var out=[];
  E.cellScore(ST,slot,date,d,final).per.forEach(function(p){ if((!p.r.counts&&!p.r.extra)||p.r.stars==null||p.r.noStar)return; out.push({k:p.def.k,stars:+p.r.stars||0,max:Math.max(1,E.maxOf(ST,p.def)||1,+p.r.stars||0)}); });
  return out.length?out:null; }
/* 只剩小步驟時平板自己算的總結（跟大人頁 slotSummary 同算法；還沒做的小步驟不算進滿分；連續天數平板不知道，不顯示） */
function localSum(slot,date,d){ var full=0, tot=0, over=[], ontime=0, pk=null;
  E.cellScore(ST,slot,date,d,false).per.forEach(function(p){ if(p.r.stars==null||(!p.r.counts&&!p.r.extra)||p.r.noStar)return; if(p.r.counts)full+=E.fullOf(ST,p.def); tot+=+p.r.stars||0; if(p.r.state==='done'&&p.def.kind==='timed'){ if(p.r.over)over.push(p.def.k); else ontime++; } });
  ((d&&d.steps)||[]).forEach(function(q){ if(q.pkMs!=null)pk=(pk||0)+(+q.pkMs||0); });
  var o={stars:tot,full:full,over:over.slice(0,4),ontime:ontime,met:full>0&&tot/full>=MEET,streak:0}; if(pk!=null)o.pick=pk; return o; }
function confHtml(){ var h=''; for(var i=0;i<56;i++)h+='<i class="cf" style="--x:'+(Math.random()*100).toFixed(1)+'%;--c:'+CF_C[i%CF_C.length]+';--dl:'+(-Math.random()*5).toFixed(2)+'s;--du:'+(3+Math.random()*2.6).toFixed(2)+'s;--sw:'+((Math.random()*2-1)*10).toFixed(1)+'vw;--rt:'+(Math.random()*1080-540|0)+'deg;--w:'+(9+Math.random()*10|0)+'px'+(i%3===0?';--rd:50%':'')+'"></i>';
  return '<div class="sm-conf" aria-hidden="true">'+h+'</div>'; }
function barCls(b){ var q=b.stars/b.max; return q>=1?'s3':q>=0.5?'s2':q>0?'s1':'s0'; }
function sumHtml(x){ var m=x.sum, sl=x.slot==='M'?'早上':'晚上', stars=+m.stars||0, L='', R='';
  L+='<div class="sm-head"><div class="sm-rays" aria-hidden="true"></div><div class="sm-title">'+ZY.join(['完成了','！'])+'</div><div class="sm-sub">'+ZY.join(x.auto?['今天',sl]:['今天',sl,'全部完成'])+'</div></div>';
  L+='<div class="sm-stars"><span class="sm-n">'+stars+'</span><span class="sm-f">／'+(+m.full||0)+'</span> '+ZY.join(['顆','星'])+'</div>';
  L+='<div class="sm-cheer">'+ZY.fixed(m.met?'太棒了':'明天再加油')+'</div>';
  if(m.met&&m.streak>=2)L+='<div class="sm-streak">🔥 '+ZY.join(['連續',' '+m.streak+' ','天達標'])+'</div>';
  /* 和上次比：比上次多或一樣才顯示；比上次少整個不顯示（版面同沒有上一次） */
  if(x.prev&&stars>=x.prev.stars){ var pv=x.prev.stars, mx=Math.max(1,pv,stars), dd=stars-pv, row=function(lb,cls,v){ return '<div class="cmp-row"><span class="cmp-l">'+ZY.fixed(lb)+'</span><span class="cmp-t"><span class="cmp-f '+cls+'" style="--p:'+(v/mx*100).toFixed(1)+'%"></span></span><span class="cmp-v">'+v+'</span></div>'; };
    L+='<div class="sm-cmp">'+row('上次','prev',pv)+row('這次','now',stars)+'<div class="cmp-d'+(dd>0?' up':'')+'">'+(dd>0?ZY.join(['比上次多',' '+dd+' ','顆','星'])+' 🎉':ZY.fixed('跟上次一樣'))+'</div></div>'; }
  var ovl=SCON()&&x.bars?(m.over||[]):[], isOv=function(k){ return ovl.indexOf(k)>=0; }; /* v12.23.1 想再快一點的步驟標在長條前面，不另外列名字（十一步也放得下） */
  if(x.bars)R+='<div class="sm-chart'+(x.bars.length>7?' many':'')+'">'+x.bars.map(function(b,i){ return '<div class="sb-row'+(isOv(b.k)?' slow':'')+'" style="--i:'+i+'"><span class="sb-name">'+(isOv(b.k)?'<i class="sm-dot"></i>':'')+nameHtml(b.k,defOf(x.slot,b.k,x.date),1)+'</span><span class="sb-t"><span class="sb-f '+barCls(b)+'" style="--p:'+(b.stars/b.max*100).toFixed(1)+'%"></span></span><span class="sb-v">'+b.stars+'<b>★</b></span></div>'; }).join('')+'</div>';
  if(SCON()&&m.ontime&&m.pick!=null)R+='<div class="sm-two">';
  if(m.ontime)R+='<div class="sm-line">⭐ '+ZY.join(['準時完成',' '+m.ontime+' ','步'])+'</div>';
  if(m.pick!=null){ var ps0=Math.round(+m.pick/1000); R+='<div class="sm-line sm-pick">🧭 '+ZY.join(['選任務',' '+Math.floor(ps0/60)+' ','分',' '+(ps0%60)+' ','秒'])+'</div>'; } /* v12.10.0 */
  if(SCON()&&m.ontime&&m.pick!=null)R+='</div>'; /* v12.23.1 準時幾步與選任務排同一行 */
  if(m.goal&&m.goal.price>0){ var gl=Math.max(0,m.goal.price-(+m.goal.n||0)), av=!!m.goal.avail; R+='<div class="sm-line sm-goal'+(gl<=0?' ok':'')+'">'+(gl<=0?'🎉 '+ZY.join(['恭喜','！',av?'目標達成了':'本週目標達成了']):'🎯 '+ZY.join([av?'已存':'本週已有',' '+(+m.goal.n||0)+' ','顆','，','離目標還差',' '+gl+' ','顆']))+'</div>'; } /* v12.10.0 本週目標放右欄（長條下面）；v12.18.0 管理室 v13.4.0 起 goal.avail＝1：進度看可用星數 */
  if(ovl.length)R+='<div class="sm-line sm-over"><i class="sm-dot"></i>'+ZY.fixed('下次可以再快一點')+'</div>';
  else if((m.over||[]).length)R+='<div class="sm-line sm-over">🚀 '+ZY.join(['下次可以再快一點','：'].concat(m.over.reduce(function(a,k,i){ if(i)a.push('、'); a.push(stepSeg(k,defOf(x.slot,k,x.date))); return a; },[])))+'</div>';
  if(SCON()){ var wd='<div class="sm-words"><div class="sw-t">'+ZY.join(['今天',sl,'，','完成了'])+'</div><div class="sw-n"><b>'+stars+'</b><span>／'+(+m.full||0)+' '+ZY.join(['顆','星'])+'</span></div>'+(x.prev&&stars>x.prev.stars?'<div class="sw-c">'+ZY.join(['比上次多',' '+(stars-x.prev.stars)+' ','顆','星'])+'</div>':'')+'</div>';
    var ne=function(h){ return h.replace(/\s?[⭐🧭🎯🚀🎉🔥]\uFE0F?\s?/gu,''); }; L=ne(L); R=ne(R); return wd+'<div class="sm-grid'+(R?'':' one')+'"><div class="sm-left">'+L+'</div>'+(R?'<div class="sm-right">'+R+'</div>':'')+'</div>'; } /* v12.23.0 */
  return (x.conf||'')+'<div class="sm-grid'+(R?'':' one')+'"><div class="sm-left">'+L+'</div>'+(R?'<div class="sm-right">'+R+'</div>':'')+'</div>'; }
/* v12.10.0 本週目標那一句（sum.goal 有才講；平板自己跳的總結沒有目標資料，不講） */
function goalVoice(sm){ var g=sm&&sm.goal; if(!g||!(g.price>0))return ''; var n=+g.n||0, m=Math.max(0,g.price-n); return ' '+(m<=0?TV('voice_goal_met'):TV('voice_goal_left',{n:n,m:m})); }
/* 顯示總結頁：quiet＝平板自己跳的總結還在畫面上、大人接著送出，只換成正式的數字，不再講一次 */
function showSum(x,quiet){ var now=Date.now();
  x.prev=x['try']?null:sumPrev(x.date,x.slot); if(!x['try'])sumRecord(x.date,x.slot,x.sum.stars,x.sum.full);
  x.conf=quiet&&S.slotSum&&S.slotSum.conf?S.slotSum.conf:confHtml(); S.slotSum=x; S.sumUntil=x.hold?Infinity:now+(SCON()?75000:60000); S.doneUntil=0; S.pendSum=null; /* v12.31.0 x.hold：留到大人按「結束回顧」（sumHoldCheck） */
  if(x.auto)autoSumSet(sumKey(x),true); /* v12.21.0 記下這一格已經自己跳過總結 */
  if(quiet){ if(SCON())SC.finale({slot:x.slot,key:sumKey(x),sum:x.sum},null,true); return; } /* v12.21.0 同一格自己跳過總結、正式送出時只換成正式數字：不講話、不放煙火（v12.10.0 原本會補講本週目標那一句） */
  var sm=x.sum, line=T('voice_slot_done',{slotname:x.slot==='M'?'早上':'晚上'})+' '+T('voice_slot_sum',{stars:sm.stars})+(sm.met&&sm.streak>=2?' '+T('voice_streak',{days:sm.streak}):'')+(sm.met?'':' '+T('voice_try_more'))+goalVoice(sm);
  if(SCON()){ SC.finale({slot:x.slot,key:sumKey(x),sum:sm},function(){ var y=S.slotSum; if(y&&sumKey(y)===sumKey(x))speak(line); }); return; } /* v12.31.0 收尾還在演、大人就送出（總結換成正式那一份）：那一句照講，不再因為換了一份就不講 */ /* v12.23.0 數字浮出來時才講，不蓋過音效；慶祝由場景演 */
  fwStart(5); speak(line,function(){ if(MU)MU.celebrate(); }); }
/* v12.21.0 平板自己跳過總結的格，記在這台的 localStorage（AUTO_SUM_KEY：{'[try|]日期|時段': 跳的毫秒}，只留今天的；試跑那格的草稿不見了就刪）：
   同一格的正式送出（lastSlotDone）來了，不管自己跳的總結頁還開著或已經收起來，都只安靜地換成正式數字，不再講話、不放煙火；平板中途重開也一樣 */
var AUTO_SUM_KEY='star12-autosum';
function sumKey(x){ return (x['try']?'try|':'')+x.date+'|'+x.slot; }
function autoSumAll(){ try{ var o=JSON.parse(localStorage.getItem(AUTO_SUM_KEY)||'{}'); return o&&typeof o==='object'&&!Array.isArray(o)?o:{}; }catch(e){ return {}; } }
function autoSumHas(key){ return !!autoSumAll()[key]; }
function autoSumSave(o){ try{ localStorage.setItem(AUTO_SUM_KEY,JSON.stringify(o)); }catch(e){} }
function autoSumSet(key,on){ var o=autoSumAll(), td=todayTP(); Object.keys(o).forEach(function(k){ if(cellOf({drafts:{}},k).date!==td)delete o[k]; }); if(on)o[key]=Date.now(); else delete o[key]; autoSumSave(o); }
function autoSumGc(fd){ var o=autoSumAll(), ch=false, td=todayTP(); Object.keys(o).forEach(function(k){ var c=cellOf({drafts:{}},k); if(c.date!==td||(c['try']&&!fd[k])){ delete o[k]; ch=true; } }); if(ch)autoSumSave(o); }
/* v12.8.2 只剩小步驟（steps minor=1）：上一次讀還有別的步驟沒好、這次只剩小步驟 → 那一步的完成畫面之後跳總結（每一格一次） */
var HAS_MINOR=['M','N'].some(function(sl){ return ST.steps['new'][sl].some(function(o){ return !!o.minor; }); });
function leftOf(c){ var t=E.kidTiles(ST,c.slot,c.date,c.d,hmTP()), a=t.pick.concat(t.locked.map(function(x){ return x.def; })); if(t.running)a.push(t.running); return {n:a.length,major:a.filter(function(df){ return !df.minor; }).length}; }
function autoCheck(){ var c=S.cell; if(!HAS_MINOR||!c)return; var lf=leftOf(c), was=S.majorLeft[c.key]; S.majorLeft[c.key]=lf.major;
  if(!(was>0)||lf.major>0||!lf.n||S.autoDone[c.key]||autoSumHas(c.key))return;
  S.autoDone[c.key]=1; S.pendSum={key:c.key,at:Date.now()}; }
/* v12.31.0 整格送出那一刻，上一步的完成畫面（短音、往前走、迸星星、講幾顆星）還在演：先讓它演完再進總結（工單 SK-025 補充；原本一送出就切掉） */
function sumWaitTick(now){ var w=S.sumWait; if(!w||S.doneUntil>now)return; S.sumWait=null; showSum(w.x,w.quiet); }
/* v12.31.0 留著的總結什麼時候收：大人按了「結束回顧」（live.json sumEnd.of＝那一次送出的時刻）、手機開始記別的格（cur 換了）、有步驟在計時、或換日 */
function sumClose(){ S.sumUntil=0; S.slotSum=null; S.sumSig=''; }
function sumHoldCheck(f){ var x=S.slotSum; if(!x||!x.hold)return; var e=f&&f.sumEnd, c=JSON.stringify((f&&f.cur)||null); if(x.cur0===undefined)x.cur0=c;
  if((e&&e.of&&e.of===x.sdAt)||(c!=='null'&&c!==x.cur0)||S.running||todayTP()!==x.date)sumClose(); }
function pendTick(now){ sumWaitTick(now); var p=S.pendSum; if(!p)return; if(now-p.at>15*60000){ S.pendSum=null; return; } if(S.doneUntil>now||S.running||S.authLost)return;
  S.pendSum=null; var d=S.live&&S.live.drafts?S.live.drafts[p.key]:null; if(!d||d.submitted)return; var c=cellOf(S.live,p.key); if(leftOf(c).major>0)return;
  showSum({date:c.date,slot:c.slot,'try':c['try'],sum:localSum(c.slot,c.date,d),bars:barsOf(c.slot,c.date,d,false),auto:true}); }
$('tb-sum').addEventListener('click',function(){ if(SCON()&&SC.tap())return; if(S.slotSum&&S.slotSum.hold){ if(SCON()&&SC.back)SC.back(); return; } /* v12.31.0 留著的總結他收不掉：在明細點一下回去看數字，過幾秒又回明細 */ sumClose(); tick(); });
/* ---------- v12.6.0 等待畫面的流星 ---------- */
var MET_NEXT=0;
function meteorTick(now){ if(SCON()||(S.view!=='wait'&&S.view!=='tiles')||now<MET_NEXT)return; MET_NEXT=now+700+Math.random()*1600; var box=$(S.view==='tiles'?'tb-meteors2':'tb-meteors'); if(!box)return; /* v12.6.1 圖卡畫面也有流星 */
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var m=document.createElement('i'), hue=[48,190,28,300,130,0][Math.floor(Math.random()*6)];
  m.className='met'; m.style.cssText='left:'+(35+Math.random()*70)+'%;top:'+(-8+Math.random()*40)+'%;--h:'+hue+';--d:'+(1.1+Math.random()*1.2).toFixed(2)+'s;--len:'+(90+Math.random()*160|0)+'px';
  m.addEventListener('animationend',function(){ m.remove(); }); box.appendChild(m); }
/* ---------- v12.5.0 名稱排一行放不下就縮字（圖卡、提示、計時與完成畫面的步驟名稱） ----------
   v12.23.1 縮到 min 還放不下就折成兩行（注音才不會小到看不清楚）：有標點斷在標點後；有「和、與、或、的」斷在那裡；都沒有就對半 */
function kids(el){ return Array.prototype.slice.call(el.children); }
function unfold(el){ if(!el.classList.contains('two'))return; kids(el).forEach(function(l){ while(l.firstChild)el.insertBefore(l.firstChild,l); l.remove(); }); el.classList.remove('two'); }
function foldAt(ch){ var n=ch.length, i, k; for(i=0;i<n-1;i++)if(/[？，。！）]\s*$/.test(ch[i])&&n-i-1>=2)return i+1;
  for(i=1;i<n;i++)if(/^[和與跟及或的]$/.test(ch[i])){ k=i+1; if(k>=2&&n-k>=2)return k; if(i>=2&&n-i>=2)return i; }
  return Math.ceil(n/2); }
function fold(el){ unfold(el); var c=kids(el); if(c.length<3)return false; var at=foldAt(c.map(function(e){ var z=e.querySelector('.zch'); return z?z.textContent:e.textContent; }));
  [c.slice(0,at),c.slice(at)].forEach(function(p){ var l=document.createElement('span'); l.className='zl'; p.forEach(function(e){ l.appendChild(e); }); el.appendChild(l); }); el.classList.add('two'); return true; }
function innerWOf(box){ var cs=getComputedStyle(box), w=box.clientWidth-parseFloat(cs.paddingLeft||0)-parseFloat(cs.paddingRight||0); return w; }
/* 內容真正的寬度：置中的字超出時兩邊都會跑出去，scrollWidth 只算得到右邊那一半 */
function textW(el){ var c=kids(el); if(!c.length)return el.scrollWidth; if(el.classList.contains('two'))return Math.max.apply(null,c.map(function(l){ return l.offsetWidth; })); var a=c[0], b=c[c.length-1]; return Math.max(el.scrollWidth,b.offsetLeft+b.offsetWidth-a.offsetLeft); }
/* min：一行縮到比這個小就折兩行（0＝只縮不折）；回傳有沒有折 */
function fitOne(el,box,min,avail){ if(!el||!box)return false; unfold(el); el.style.fontSize=''; if(avail==null)avail=innerWOf(box); if(!(avail>0))return false;
  var w=textW(el), fs=parseFloat(getComputedStyle(el).fontSize), two=false, to=function(){ el.style.fontSize=Math.max(10,fs*avail/w*0.97).toFixed(1)+'px'; };
  if(w<=avail)return false;
  if(min&&fs*avail/w*0.97<min&&fold(el)){ two=true; fs=parseFloat(getComputedStyle(el).fontSize); w=textW(el); }
  if(w>avail)to(); return two; }
/* 一張紙卡：八張以內圖示在上、名稱在下；九張以上（row）圖示在左、名稱在右。同一個畫面的排法都一樣 */
function fitTile(t,min){ var nm=t.querySelector('.zname'), pt=t.querySelector('.port'); fitOne(nm,t,min.name,t.classList.contains('row')?innerWOf(t)-pt.offsetWidth-(parseFloat(getComputedStyle(t).columnGap)||0):null); }
/* v12.29.0 衣服那一塊：兩件排得下就同一行，排不下上下疊（stack），還是太寬就兩件一起縮（大小一樣）；整個畫面太高就依序加 wr1、wr2（暫停選原因、有倒數條時） */
function wearRow(){ var t=WEAR_EL.querySelector('.wr-t'), z=t.querySelector('.zt'), c=WEAR_EL.querySelector('.wr-s'), cs=c.querySelector('.wr-cs'), ic=c.querySelector('.wr-i');
  if(z)fitOne(z,t,0,innerWOf(t)-t.querySelector('.wr-src').offsetWidth-(parseFloat(getComputedStyle(t).columnGap)||0));
  /* 字是置中的，超出時兩邊各跑一半，所以直接比字寬與格子內寬（容許小數進位的 1.5 px），不看 scrollWidth；圖示不管填幾個，最寬 3 個字，才不會擠到字 */
  var pic=function(){ if(!ic)return; ic.style.fontSize=''; var w=ic.offsetWidth, em=parseFloat(getComputedStyle(c).fontSize), f=parseFloat(getComputedStyle(ic).fontSize); if(w>em*3)ic.style.fontSize=(f*3/w).toFixed(2)+'em'; };
  var over=function(){ return kids(cs).some(function(x){ return x.firstChild.getBoundingClientRect().width>innerWOf(x)+1.5; })||cs.offsetWidth+(ic?ic.offsetWidth+(parseFloat(getComputedStyle(c).columnGap)||0):0)>c.clientWidth+1; };
  c.style.fontSize=''; c.classList.remove('stack'); pic(); if(over()){ c.classList.add('stack'); pic(); }
  var fs=parseFloat(getComputedStyle(c).fontSize); while(fs>12&&over()){ fs*=0.96; c.style.fontSize=fs.toFixed(1)+'px'; } c.dataset.fitted='1'; }
function fitWear(){ if(WEAR_EL.hidden||!WEAR_EL.offsetParent)return; var m=$('tb-main'), tb=$('tablet'), step=$('tb-step');
  ['','wr1','wr2'].every(function(k){ m.classList.toggle('wr1',!!k); m.classList.toggle('wr2',k==='wr2'); fitOne(step.querySelector('.zname'),step); wearRow(); var cs=getComputedStyle(tb); return m.scrollHeight>tb.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-8; }); }
function fitAll(){ var st=$('tb-step'), h=$('tb-hint'), rf=$('tb-ref'), tall=window.innerHeight>window.innerWidth, u=tall?Math.min(window.innerWidth/390,window.innerHeight/844):Math.min(window.innerWidth/1316,window.innerHeight/689);
  var min=tall?{name:15.5*u,hint:24*u,ref:20*u}:{name:25.6*u,hint:34*u,ref:30*u}; /* 平板 25.6 px 的字，注音是 14 px */
  var list=[[st.querySelector('.zname'),st],[h.querySelector('.zt'),h,min.hint],[rf.querySelector('.zt'),rf,min.ref]], tiles=Array.prototype.slice.call(document.querySelectorAll('#tb-tilebox .tile'));
  Array.prototype.forEach.call(document.querySelectorAll('#tb-sum .sb-name'),function(b){ list.push([b.querySelector('.zname'),b]); }); /* v12.8.2 總結頁長條的步驟名稱 */
  var sig=[S.view,window.innerWidth,window.innerHeight,$('tablet').className,WEAR_EL.hidden?'':$('tb-kp').childElementCount+'|'+S.refSig].join('|'), fresh=list.concat(tiles.map(function(t){ return [t.querySelector('.zname'),t]; }),[[WEAR_EL.querySelector('.wr-s'),WEAR_EL]]).some(function(p){ return p[0]&&!p[0].dataset.fitted&&p[1].offsetParent; }); /* 內容重畫過（插圖換色等）就重算 */
  if(S.fitSig===sig&&!fresh)return; S.fitSig=sig;
  list.forEach(function(p){ if(p[0]&&p[1].offsetParent){ var dot=p[1].querySelector('.sm-dot'); fitOne(p[0],p[1],p[2]||0,dot?innerWOf(p[1])-dot.offsetWidth-(parseFloat(getComputedStyle(p[1]).columnGap)||0):null); p[0].dataset.fitted='1'; } });
  tiles.forEach(function(t){ if(t.offsetParent){ fitTile(t,min); t.querySelector('.zname').dataset.fitted='1'; } }); fitWear(); }
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',function(){ S.fitSig=''; S.fitWant=true; }); /* 字體晚到，寬度會變，重算 */
window.addEventListener('resize',function(){ S.fitSig=''; S.fitWant=true; });
/* ---------- v12.23.0 場景：每次畫完把現在的狀態報給 ../cockpit/scene.js（做好幾步、還有幾步、哪幾步「沒做」） ---------- */
function SCON(){ return !!(SC&&SC.on); }
var DAYW={};
function sceneTick(now){ if(!SCON())return; var c=S.cell, r=S.running, today=todayTP(), slot=c?c.slot:r?r.slot:(S.waitSlot||(+tpParts().hour<12?'M':'N')), o={view:S.view==='main'&&S.doneUntil>now?'done':S.view,slot:slot,date:today,key:'',done:[],left:0};
  if(!c&&(r||S.doneUntil>now)){ var src=r||S.lastDone, k0=(src&&src['try']?'try|':'')+today+'|'+(src?src.slot:slot), d0=S.live&&S.live.drafts?S.live.drafts[k0]:null; if(src)o.slot=src.slot; if(d0)c=cellOf(S.live,k0); }
  if(c&&c.date===today){ var t=E.kidTiles(ST,c.slot,c.date,c.d,hmTP()); o.key=c.key; o.slot=c.slot; o.done=t.done.map(function(x){ return {id:x.def.k,ok:x.r.state!=='skip'&&x.step.st!=='skip'}; }); o.left=t.pick.length+t.locked.length+(t.running?1:0); if(!c['try'])SC.used(today,c.slot); }
  SC.sync(o);
  if(S.view==='wait'){ var sl=S.waitSlot||slot, s=SC.story(today,sl), sg=today+'|'+sl+'|'+s.first+'|'+s.t; if(S.storySig!==sg){ S.storySig=sg; $('tb-story').innerHTML=ZY.html(s.t,s.z); Array.prototype.forEach.call($('tb-story').querySelectorAll('.zp'),function(z){ var b=z.previousElementSibling; if(!b||!/^[，。、！？]/.test(z.textContent))return; var n=document.createElement('span'); n.className='k-nb'; b.parentNode.insertBefore(n,b); n.appendChild(b); n.appendChild(z); if(z.textContent==='，'){ var br=document.createElement('i'); br.className='k-br'; n.parentNode.insertBefore(br,n.nextSibling); } }); /* 標點跟著前一個字，不落在行首；逗號後換行 */ }
    /* 這一週第一次：到了放音樂的時刻、聽得到聲音時自己講一次（一天一個時段一次）；點故事可以再聽 */
    var dk=today+'|'+sl; if(s.first&&S.waitN>0&&S.unlocked&&!S.authLost&&afterOpen(sl)&&!DAYW[dk]&&!storySaid(dk)&&now-(S.lastSpeakAt||0)>4000){ DAYW[dk]=1; storySaid(dk,true); speak(s.t); } } }
function storySaid(k,on){ var K='star12-story-said'; try{ if(on)localStorage.setItem(K,k); return localStorage.getItem(K)===k; }catch(e){ return !!DAYW[k]; } }
if(SC){ var stEl=document.createElement('button'); stEl.type='button'; stEl.className='tb-story'; stEl.id='tb-story'; $('tb-wl').appendChild(stEl); stEl.addEventListener('click',function(){ if(window.speechSynthesis&&window.speechSynthesis.speaking)return; speak(SC.story(todayTP(),S.waitSlot||'M').t); }); }
function tick(){ var now=Date.now(); if(S.rawRun&&S.rawRun.mv)S.running=effRun(S.rawRun,now); kpTick(now); kpAskTick(now); voiceTick(now); pendTick(now); render(); nwoRender(now); fitAll(); if(S.fitWant){ S.fitWant=false; fitData($('tablet')); } themeTick(false); musicTick(now); leaveTick(now); sleepTick(now); fwTick(now); meteorTick(now); sceneTick(now); wrTick(now); }
setInterval(tick,250);
/* 他點圖卡：選下一步（大人按開始前都可以換）；只寫 kid.json */
/* 他自己暫停：暫停 → 選原因（或不用了）→ 繼續；時間到自動繼續 */
$('tb-kp').addEventListener('click',function(e){ var b=e.target.closest('[data-kp]'), r=S.running; if(!b||!r)return; var a=b.dataset.kp, rk=runKey(r), now=Date.now();
  if(a==='open'&&!r.paused&&(S.kpUsed[rk]||0)<KP.perStep){ S.kpPicking=rk; tapSay('kp|'+rk,function(){ speak(T('voice_kid_pause')); }); }
  else if(a==='no')S.kpPicking=null;
  else if(a==='go'&&S.kpPicking===rk&&!r.paused){ S.kpPicking=null; S.kpUsed[rk]=(S.kpUsed[rk]||0)+1; S.kp={id:now.toString(36)+Math.random().toString(36).slice(2,6),date:r.date,slot:r.slot,'try':!!r['try'],k:r.k,rep:r.rep||1,rs:r.s,reason:b.dataset.v,s:now,e:null}; writeKid(); }
  else if(a==='resume'){ var k=kpActive(r,now); if(k){ k.e=now; writeKid(); } }
  tick(); });
$('tb-main').addEventListener('click',function(e){ if(e.target.closest('.mvgo'))mvPress(); });
$('tb-tiles').addEventListener('click',function(e){ var b=e.target.closest('.tile'); if(!b||b.disabled||!S.cell)return; var tk='tile|'+S.cell.key+'|'+b.dataset.k; if(S.pick===b.dataset.k&&S.pickCell===S.cell.key&&tapSame(tk))return; /* v12.29.3 連按同一張：不重唸也不重寫 */
  S.pick=b.dataset.k; S.pickCell=S.cell.key; writePick(S.pick); tapSay(tk,function(){ speak(T('voice_picked',{step:S.pick})); pickSay(S.cell,defOf(S.cell.slot,S.pick,S.cell.date),true); }); render(); });

/* ---------- v12.18.0 週六結算與存星目標（6-6） ----------
   live.json：kidview（管理室算好：avail 可用、settleWeek 要結算的週六、settled、week 那一週星數、cx 週六加星、tiers 三層、items 上架項目）、goal、kidAck。
   kid.json：goalPick、req（見 writeKid）。畫面字：texts settle_*（沒填用下面 SDEF 的字與注音）；語音：texts settle_voice_*（沒填用 T_DEFAULT）。 */
var ST_IDLE_MS=5*60000, ACK_KEY='star12-ack-shown', CHEST_MS=3300;
var SDEF={settle_title:['週六結算','ㄓㄡ ㄌㄧㄡˋ ㄐㄧㄝˊ ㄙㄨㄢˋ'],settle_go:['點這裡','ㄉㄧㄢˇ ㄓㄜˋ ㄌㄧˇ'],settle_my_goal:['我的目標：','ㄨㄛˇ ˙ㄉㄜ ㄇㄨˋ ㄅㄧㄠ'],
  settle_have:['已存 {have}／{price} 顆','ㄧˇ ㄘㄨㄣˊ ㄎㄜ'],settle_left:['還差 {n} 顆','ㄏㄞˊ ㄔㄚˋ ㄎㄜ'],settle_can:['可以換了！','ㄎㄜˇ ㄧˇ ㄏㄨㄢˋ ˙ㄌㄜ'],settle_ready:['可以換了','ㄎㄜˇ ㄧˇ ㄏㄨㄢˋ ˙ㄌㄜ'],
  settle_ask:['目標達成了，要現在換嗎？','ㄇㄨˋ ㄅㄧㄠ ㄉㄚˊ ㄔㄥˊ ˙ㄌㄜ ㄧㄠˋ ㄒㄧㄢˋ ㄗㄞˋ ㄏㄨㄢˋ ˙ㄇㄚ'],settle_btn_redeem:['換！','ㄏㄨㄢˋ'],settle_btn_keep:['先存著','ㄒㄧㄢ ㄘㄨㄣˊ ˙ㄓㄜ'],
  settle_btn_change:['換目標','ㄏㄨㄢˋ ㄇㄨˋ ㄅㄧㄠ'],settle_sent:['送出了，等爸媽確認','ㄙㄨㄥˋ ㄔㄨ ˙ㄌㄜ ㄉㄥˇ ㄅㄚˋ ㄇㄚ ㄑㄩㄝˋ ㄖㄣˋ'],settle_wait_confirm:['等爸媽確認','ㄉㄥˇ ㄅㄚˋ ㄇㄚ ㄑㄩㄝˋ ㄖㄣˋ'],
  settle_saved:['這週先存著','ㄓㄜˋ ㄓㄡ ㄒㄧㄢ ㄘㄨㄣˊ ˙ㄓㄜ'],settle_done:['換好了！','ㄏㄨㄢˋ ㄏㄠˇ ˙ㄌㄜ'],settle_next:['選下一個目標','ㄒㄩㄢˇ ㄒㄧㄚˋ ㄧ ˙ㄍㄜ ㄇㄨˋ ㄅㄧㄠ'],
  settle_nogoal:['還沒選目標','ㄏㄞˊ ㄇㄟˊ ㄒㄩㄢˇ ㄇㄨˋ ㄅㄧㄠ'],settle_pick_one:['選一個目標','ㄒㄩㄢˇ ㄧ ˙ㄍㄜ ㄇㄨˋ ㄅㄧㄠ'],settle_noshelf:['還沒有可以選的目標','ㄏㄞˊ ㄇㄟˊ ㄧㄡˇ ㄎㄜˇ ㄧˇ ㄒㄩㄢˇ ˙ㄉㄜ ㄇㄨˋ ㄅㄧㄠ'],
  settle_noshelf_sub:['等爸爸媽媽準備好','ㄉㄥˇ ㄅㄚˋ ˙ㄅㄚ ㄇㄚ ˙ㄇㄚ ㄓㄨㄣˇ ㄅㄟˋ ㄏㄠˇ'],settle_pick_title:['想存哪一個？','ㄒㄧㄤˇ ㄘㄨㄣˊ ㄋㄚˇ ㄧ ˙ㄍㄜ'],settle_pick_ok:['就選這個','ㄐㄧㄡˋ ㄒㄩㄢˇ ㄓㄜˋ ˙ㄍㄜ'],
  settle_back:['回去','ㄏㄨㄟˊ ㄑㄩˋ'],settle_cur_goal:['現在的目標','ㄒㄧㄢˋ ㄗㄞˋ ˙ㄉㄜ ㄇㄨˋ ㄅㄧㄠ'],settle_tier_empty:['這一層還沒上架','ㄓㄜˋ ㄧ ㄘㄥˊ ㄏㄞˊ ㄇㄟˊ ㄕㄤˋ ㄐㄧㄚˋ'],
  settle_this_week:['這週','ㄓㄜˋ ㄓㄡ'],settle_last_week:['上週','ㄕㄤˋ ㄓㄡ'],settle_cx:['含週六加 {n}','ㄏㄢˊ ㄓㄡ ㄌㄧㄡˋ ㄐㄧㄚ']};
Object.assign(T_DEFAULT,{settle_voice_wait:'今天是週六結算日，可以看看你的目標。',settle_voice_wait_late:'上週的週六結算還沒做，可以看看你的目標。',settle_voice_week:'{wk}拿了 {n} 顆。',
  settle_voice_met:'目標達成了，要現在換嗎？',settle_voice_left:'已經存了 {have} 顆，還差 {left} 顆。',settle_voice_nogoal:'還沒有目標，選一個想存的吧。',settle_voice_noshelf:'還沒有可以選的目標，等爸爸媽媽準備好。',
  settle_voice_sent:'送出了，等爸媽確認。',settle_voice_saved:'這週先存著。',settle_voice_done:'換好了！',settle_voice_pick:'想存哪一個？選好按就選這個。',settle_voice_picked:'{item}'});
/* 畫面上的一句：texts 有填用 texts（zhuyin 欄），沒填用內建的字與注音 */
function SX(key,vars,cls){ var t=ST.texts[key]; return t?ZY.tpl(t,(ST.textsZy||{})[key]||'',vars||{},cls):ZY.tpl(SDEF[key][0],SDEF[key][1],vars||{},cls); }
function SXt(key,vars){ return fillT(ST.texts[key]||SDEF[key][0],vars||{}); }
/** 目標圓窗的圖：兌換庫那一項的 icon 欄（表情符號），沒有就統一用 🎁。改這裡就換掉全部（等待卡、小牌子、結算畫面、換好了） */
function goalPic(item){ return item&&item.icon?item.icon:'🎁'; }
function kvOf(){ var k=S.live&&S.live.kidview; return k&&k.v===1&&Array.isArray(k.tiers)?k:null; }
function tierOf(t){ var kv=kvOf(); return kv?kv.tiers.filter(function(x){ return x.tier===t; })[0]||null:null; }
function priceOf(t){ var x=tierOf(t); return x?+x.price||0:0; }
function shelfOf(t){ var kv=kvOf(); return kv?(kv.items||[]).filter(function(i){ return i.tier===t; }).slice(0,3):[]; }
function shelfN(){ var kv=kvOf(); return kv?(kv.items||[]).length:0; }
function itemOf(id){ var kv=kvOf(); return kv?(kv.items||[]).filter(function(i){ return i.id===id; })[0]||null:null; }
/* 現在的目標：這台選了、比 live.json 的 goal 新就用這台的（管理室還沒套用前也看得到）；舊格式的 week 不看 */
function goalNow(){ var g=S.live&&S.live.goal, gp=S.goalPick, gat=g&&g.at?Date.parse(g.at)||0:0;
  if(gp&&gp.id&&(Date.parse(gp.at)||0)>gat){ return itemOf(gp.id); }
  if(g&&g.id){ var it=itemOf(g.id); return it||{id:String(g.id),name:String(g.name||''),tier:String(g.tier||''),icon:'',zy:''}; } return null; }
function availOf(){ var kv=kvOf(); return kv?Math.max(0,+kv.avail||0):0; }
function leftOf2(g){ return Math.max(0,priceOf(g.tier)-availOf()); }
function pctOf(g){ var p=priceOf(g.tier); return p>0?Math.min(100,Math.round(availOf()/p*100)):100; }
function dayDiff(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000); }
/* 週六起到那一週結算完（最多到下週五）顯示結算卡；v12.31.1 大人關掉「孩子可以自己選目標」時只在週六當天顯示，過了週六不再追上週的（工單 SK-030） */
function settleOpen(){ var kv=kvOf(), td=todayTP(); if(!kv||!kv.settleWeek||kv.settled)return false; var dd=dayDiff(kv.settleWeek,td); return dd>=0&&dd<(goalLock()?1:7); }
function itemName(it,cls){ return ZY.html(it.name,it.zy||'',cls); }
function portH(emo,cls){ return '<span class="port'+(cls?' '+cls:'')+'"><span class="art emo">'+esc(emo)+'</span></span>'; }
/* v12.31.0 大人在管理室關掉「孩子可以自己選目標」（live.json goalLock）：目標牌與進度照舊，選目標、換目標的鈕與選目標頁都收起來 */
function goalLock(){ return !!(S.live&&S.live.goalLock); }
function pkBtn(cls,inner,dis){ return goalLock()?'':stBtn('pick',cls,inner,dis); }
function stBtn(act,cls,inner,dis){ return '<button type="button" class="kpbtn '+cls+'" data-st="'+act+'"'+(dis?' disabled':'')+'>'+inner+'</button>'; }
function stLine(cls,inner){ return '<div class="'+cls+'" data-fit>'+inner+'</div>'; }
var SKY_H='<div class="sky" aria-hidden="true">'+'<i></i>'.repeat(14)+'</div>';
/* ---- 等待畫面：週六結算卡或平日小牌子 ---- */
function waitCardStatus(g){ var r=S.result;
  if(r)return r.kind==='redeemed'?SX('settle_done'):SX('settle_saved');
  if(S.req&&S.req.kind==='redeem')return SX('settle_wait_confirm');
  if(S.req&&S.req.kind==='save')return SX('settle_saved');
  if(!g)return SX('settle_nogoal');
  return ''; } /* 週六大卡不放數字，點進結算畫面才看得到 */
function waitSettle(now){ var w=$('tb-wait'), sd=settleOpen(), kv=kvOf(), g=goalNow(), card='', chip='';
  w.classList.toggle('sat2',sd); ['tb-wtitle','tb-wsub'].forEach(function(id){ var el=$(id); if(sd)el.setAttribute('data-fit',''); else { el.removeAttribute('data-fit'); el.style.fontSize=''; } });
  if(sd){ var st=waitCardStatus(g), gi=g||null;
    card='<button type="button" class="st-card" data-st="open">'+portH('🌟')+'<span class="st-cl st-ct" data-fit>'+SX('settle_title')+'</span>'
      +(gi?'<span class="st-cl st-cg" data-fit><span class="ico">'+esc(goalPic(gi))+'</span>'+itemName(gi)+'</span>':'')
      +(st?'<span class="st-cl st-cs" data-fit>'+st+'</span>':'')+'<span class="st-cl st-go" data-fit>'+SX('settle_go')+' ›</span></button>';
    var vk=kv.settleWeek+'|'+todayTP(); if(!S.stSpoke[vk]){ S.stSpoke[vk]=1; speak(T(todayTP()===kv.settleWeek?'settle_voice_wait':'settle_voice_wait_late')); } }
  else if(kv&&g)chip='<div class="st-chip" role="img" aria-label="'+esc(g.name)+'">'+portH(goalPic(g))+'<span>'+itemName(g)+'<span class="st-mini"><i style="width:'+pctOf(g)+'%"></i></span></span></div>';
  else if(kv)chip='<div class="st-chip">'+portH('🎯')+SX('settle_nogoal')+'</div>';
  var ch1=S.cardSig!==card, ch2=S.chipSig!==chip; setHtml($('tb-stcard'),'cardSig',card); setHtml($('tb-chip'),'chipSig',chip);
  if(ch1||ch2||S.wsat!==sd){ S.wsat=sd; fitData(w); } }
/* ---- 結算畫面 ---- */
function weekLine(){ var kv=kvOf(), late=todayTP()!==kv.settleWeek, cx=+kv.cx||0;
  return '<div class="st-week" data-fit>'+SX(late?'settle_last_week':'settle_this_week')+'<span class="zp"> ★'+(+kv.week||0)+'</span>'+(cx?'<span class="st-wx">'+SX('settle_cx',{n:cx})+'</span>':'')+'</div>'; }
function goalBlock(g){ var p=priceOf(g.tier), m=leftOf2(g);
  return '<div class="st-goal" data-fit data-fit-stack><span class="st-lab">'+SX('settle_my_goal')+'</span><span class="st-name">'+itemName(g)+'</span></div>'
    +'<div class="st-prog"><div class="st-track"><i style="width:'+pctOf(g)+'%"></i></div><div class="st-nums" data-fit>'+SX('settle_have',{have:availOf(),price:p})
    +'<span class="'+(m?'st-left':'st-ok')+'">'+(m?SX('settle_left',{n:m}):SX('settle_can'))+'</span></div></div>'; }
function chestHtml(pic){ var b=''; for(var i=0;i<12;i++){ var a=i/12*Math.PI*2, d=14+(i%3)*5; b+='<i style="--dx:'+(Math.cos(a)*d).toFixed(1)+'vh;--dy:'+(Math.sin(a)*d-6).toFixed(1)+'vh;--dl:'+(0.95+(i%4)*0.06).toFixed(2)+'s">★</i>'; }
  return '<span class="port big chestp"><span class="chest" aria-hidden="true"><svg viewBox="0 0 120 100" class="chest-svg"><g class="chest-base"><rect x="14" y="50" width="92" height="40" rx="6" fill="#b8682a" stroke="#6e3a12" stroke-width="3"/><rect x="14" y="62" width="92" height="7" fill="#ffd23f" stroke="#8a5a00" stroke-width="1.5"/><rect x="52" y="54" width="16" height="20" rx="3" fill="#ffd23f" stroke="#8a5a00" stroke-width="2"/><circle cx="60" cy="63" r="2.6" fill="#6e3a12"/></g>'
    +'<g class="chest-lid"><path d="M14 52 L14 38 Q14 18 60 18 Q106 18 106 38 L106 52 Z" fill="#cf7e33" stroke="#6e3a12" stroke-width="3"/><rect x="14" y="42" width="92" height="7" fill="#ffd23f" stroke="#8a5a00" stroke-width="1.5"/></g></svg>'
    +'<span class="chest-glow"></span><span class="chest-burst">'+b+'</span><span class="art emo chest-item">'+esc(pic)+'</span></span></span>'; }
function stState(){ var g=goalNow(), r=S.result, open=settleOpen(), kv=kvOf(), wk=SXt(todayTP()!==(kv&&kv.settleWeek)?'settle_last_week':'settle_this_week'), wkv=T('settle_voice_week',{wk:wk,n:(kv&&+kv.week)||0}), ro=!S.kidBaseRead;
  if(r&&r.kind==='redeemed'){ var it={id:r.id,name:r.name||'',icon:r.icon||'',zy:(itemOf(r.id)||{}).zy||''};
    return {done:true,item:it,pic:goalPic(it),right:stLine('st-msg big',SX('settle_done'))+stLine('st-goal','<span class="st-name">'+itemName(it)+'</span>')+(g||!shelfN()?'':'<div class="st-btns">'+pkBtn('',SX('settle_next'))+'</div>'),v:T('settle_voice_done')}; }
  if(r)return {pic:g?goalPic(g):'🎯',right:(g?goalBlock(g):'')+stLine('st-msg calm',SX('settle_saved'))+(g||!shelfN()?'':'<div class="st-btns">'+pkBtn('sec',SX('settle_pick_one'))+'</div>'),v:T('settle_voice_saved')};
  if(S.req&&S.req.kind==='redeem'&&g)return {pic:goalPic(g),right:goalBlock(g)+stLine('st-msg',SX('settle_sent')),v:T('settle_voice_sent')};
  if(S.req&&S.req.kind==='save'&&g)return {pic:goalPic(g),right:goalBlock(g)+stLine('st-msg calm',SX('settle_saved'))+'<div class="st-btns">'+pkBtn('sec',SX('settle_btn_change'),ro)+'</div>',v:T('settle_voice_saved')};
  if(!g&&!shelfN())return {pic:'🎯',right:stLine('st-msg calm',SX('settle_noshelf'))+stLine('st-sub',SX('settle_noshelf_sub')),v:wkv+T('settle_voice_noshelf')};
  if(!g&&goalLock())return {pic:'🎯',right:stLine('st-name solo',SX('settle_nogoal'))+stLine('st-sub',SX('settle_noshelf_sub')),v:wkv+T('settle_voice_noshelf')}; /* v12.31.0 大人關掉自己選目標：等爸媽選 */
  if(!g)return {pic:'🎯',right:stLine('st-name solo',SX('settle_nogoal'))+'<div class="st-btns">'+pkBtn('go',SX('settle_pick_one'),ro)+'</div>',v:wkv+T('settle_voice_nogoal')};
  if(!leftOf2(g)&&open)return {pic:goalPic(g),right:goalBlock(g)+stLine('st-ask',SX('settle_ask'))+'<div class="st-btns">'+stBtn('redeem','go',SX('settle_btn_redeem'),ro)+stBtn('keep','sec',SX('settle_btn_keep'),ro)+'</div>'
    +'<div class="st-btns alt">'+pkBtn('no',SX('settle_btn_change'),ro)+'</div>',v:wkv+T('settle_voice_met')};
  return {pic:goalPic(g),right:goalBlock(g)+'<div class="st-btns">'+pkBtn('sec',SX('settle_btn_change'),ro)+'</div>',v:wkv+T('settle_voice_left',{have:availOf(),left:leftOf2(g)})}; }
function confOnce(){ if(!S.result.conf)S.result.conf=confHtml(); return S.result.conf; }
function reduceMotion(){ try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function ackShown(){ try{ return localStorage.getItem(ACK_KEY)||''; }catch(e){ return ''; } }
function stSettleHtml(now){ var x=stState(), kv=kvOf(), anim=false;
  if(x.done&&S.result.at&&ackShown()!==S.result.at){ try{ localStorage.setItem(ACK_KEY,S.result.at); }catch(e){} if(!reduceMotion())S.animUntil=now+CHEST_MS; } /* 同一次回覆只播一次（重開不重播） */
  anim=x.done&&S.animUntil>now;
  var h='<div class="st-view'+(anim?' chesting':'')+'">'+(x.done?confOnce():'')+SKY_H;
  h+='<div class="st-top">'+stBtn('back','no','‹ '+SX('settle_back'))+'<div class="st-title">'+SX('settle_title')+'</div>'+(x.done||!kv||!kv.settleWeek?'<span></span>':weekLine())+'</div>';
  h+='<div class="st-main">'+(anim?chestHtml(x.pic):portH(x.pic,'big'))+'<div class="st-right">'+x.right+'</div></div></div>';
  return {h:h,v:x.v}; }
function stPickHtml(){ var g=goalNow(), sel=S.stSel, can=!!sel&&!(g&&g.id===sel)&&S.kidBaseRead, av=availOf();
  var h='<div class="st-view st-pick">'+SKY_H+'<div class="st-top">'+stBtn('pickback','no','‹ '+SX('settle_back'))+'<div class="st-title">'+SX('settle_pick_title')+'</div>'+stBtn('pickok','go',SX('settle_pick_ok'),!can)+'</div><div class="st-rows">';
  ((kvOf()||{}).tiers||[]).forEach(function(t){ var list=shelfOf(t.tier);
    h+='<section class="st-tblk"><div class="st-th" data-fit="24">'+portH(t.icon||'⭐')+ZY.html(t.label,t.zy||'')+'<span class="st-dot">·</span><span class="st-tp">'+ZY.join([(+t.price||0)+' ','顆'])+'</span></div><div class="st-cards">';
    if(!list.length)h+='<div class="st-empty">'+SX('settle_tier_empty')+'</div>';
    list.forEach(function(i){ var m=Math.max(0,(+t.price||0)-av);
      h+='<button type="button" class="st-it'+(sel===i.id?' on':'')+'" data-st="sel" data-v="'+esc(i.id)+'"><span class="st-in" data-fit="24">'+itemName(i)+'</span>'
        +'<span class="st-ir" data-fit="24"><span class="st-il'+(m?'':' ok')+'">'+(m?SX('settle_left',{n:m}):SX('settle_ready'))+'</span></span>'
        +(g&&g.id===i.id?'<span class="st-ib" data-fit="24"><span class="st-badge">'+SX('settle_cur_goal')+'</span></span>':'')+'</button>'; });
    h+='</div></section>'; });
  return h+'</div></div>'; }
function stRender(now){ if(S.stView==='pick'&&goalLock()){ S.stView='settle'; S.stSel=null; S.stVoice=''; } var el=$('tb-settle'), o=S.stView==='pick'?{h:stPickHtml(),v:''}:stSettleHtml(now);
  if(S.stSig!==o.h){ S.stSig=o.h; el.innerHTML=o.h; fitData(el); }
  if(o.v&&S.stVoice!==o.v){ S.stVoice=o.v; speak(o.v); } }
function stOpen(view){ S.stView=view||'settle'; S.stAt=Date.now(); if(S.stView==='pick'){ var g=goalNow(); S.stSel=g?g.id:null; S.stVoice=''; speak(T('settle_voice_pick')); S.stVoice='pick'; } else S.stVoice=''; render(); }
function stClose(){ S.stView=null; S.stSel=null; S.result=null; S.animUntil=0; S.stSig=''; S.stVoice=''; }
/* 他按的鈕（等待畫面的結算卡、結算畫面、選目標畫面） */
function stAct(a,v){ var now=Date.now(), g=goalNow(), kv=kvOf(); S.stAt=now;
  if(a==='open'){ stOpen('settle'); return; }
  if(a==='back'){ stClose(); render(); return; }
  if(goalLock()&&(a==='pick'||a==='sel'||a==='pickok'))return; /* v12.31.0 */
  if(a==='pick'){ stOpen('pick'); return; }
  if(a==='pickback'){ S.stView='settle'; S.stVoice=''; render(); return; }
  if(a==='sel'){ S.stSel=v; var it=itemOf(v); if(it)tapSay('goal|'+v,function(){ speak(T('settle_voice_picked',{item:it.name})); }); render(); return; }
  if(!S.kidBaseRead)return; /* 還沒讀到這台之前的 kid.json：不送新的選擇與申請 */
  if(a==='pickok'&&S.stSel&&!(g&&g.id===S.stSel)&&itemOf(S.stSel)){ S.goalPick={id:S.stSel,at:new Date(Math.max(now,(Date.parse((S.live&&S.live.goal&&S.live.goal.at)||'')||0)+1)).toISOString()};
    if(S.req&&S.req.kind==='save')S.req=null; S.result=null; S.stView='settle'; S.stVoice=''; writeKid(); render(); return; }
  if((a==='redeem'||a==='keep')&&g&&settleOpen()&&!S.req){ S.req={kind:a==='redeem'?'redeem':'save',id:g.id,at:new Date(now).toISOString(),week:kv.settleWeek}; S.stVoice=''; writeKid(); render(); return; } }
$('tablet').addEventListener('click',function(e){ var b=e.target.closest('[data-st]'); if(!b||b.disabled)return; e.stopPropagation(); stAct(b.getAttribute('data-st'),b.getAttribute('data-v')||''); });
/* 每次讀 live.json：管理室回覆了這台的申請 → 清掉申請、顯示結果（換好了的那次播寶箱）；過期的申請（已經是下一週）丟掉 */
function settlePoll(f){ var ak=f&&f.kidAck, kv=kvOf();
  if(S.req&&ak&&ak.req&&ak.req===S.req.at){ S.req=null; S.result={kind:ak.result==='redeemed'?'redeemed':'saved',id:ak.id||null,name:String(ak.name||''),icon:String(ak.icon||''),at:String(ak.at||''),week:ak.week};
    writeKid(); if(!S.cell&&!(f&&f.running)){ S.stView='settle'; S.stAt=Date.now(); S.stVoice=''; } }
  else if(S.req&&kv&&kv.settleWeek&&S.req.week&&S.req.week<kv.settleWeek){ S.req=null; writeKid(); } }
/* 一句一行：放不下就縮字（最多縮到 85%，且不小於 1316×689 時的 data-fit 值，預設 30px）；data-fit-stack 先試著把標籤放到上一行 */
function fitData(root){ if(!root)return; var u=Math.min(window.innerWidth/1316,window.innerHeight/689);
  Array.prototype.forEach.call(root.querySelectorAll('[data-fit]'),function(el){ if(!el.offsetParent)return;
    el.style.fontSize=''; el.classList.remove('stack'); var d=parseFloat(getComputedStyle(el).fontSize);
    var floor=Math.min(d,Math.max(d*0.85,(parseFloat(el.getAttribute('data-fit'))||30)*u)), fs=d;
    while(el.scrollWidth>el.clientWidth+1&&fs>floor){ fs=Math.max(floor,fs*0.97); el.style.fontSize=fs+'px'; }
    if(el.scrollWidth>el.clientWidth+1&&el.hasAttribute('data-fit-stack')){ el.classList.add('stack'); el.style.fontSize=''; fs=d; while(el.scrollWidth>el.clientWidth+1&&fs>floor){ fs=Math.max(floor,fs*0.97); el.style.fontSize=fs+'px'; } }
    if(el.scrollWidth>el.clientWidth+1)el.setAttribute('data-fit-over','1'); else el.removeAttribute('data-fit-over'); }); }
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){ S.fitWant=true; });

/* ---------- 讀 live.json ---------- */
async function poll(){ clearTimeout(S.timer); if(S.authLost)return;
  try{ var f=await SY.read(); S.hb=new Date().toISOString(); S.seenV=(f&&f.updatedAt)||null; S.pollWrote=false; /* v12.15.0 心跳：這次輪詢的時刻與讀到的版本，之後這次輪詢的寫入都會帶 */
    S.err=''; S.live=f; E.setPlan(E.mergePlan(null,f&&f.plan)); /* v12.27.0 長期調整 */ if(S.kerr){ S.kerr=null; S.kerrSent=0; writeKid(); }
    settlePoll(f); /* v12.18.0 管理室的回覆（kidAck） */
    { var nsg=JSON.stringify((f&&f.news)||null); if(nsg!==S.nw.sig){ var nf=S.nw.sig!==null; S.nw.sig=nsg; nwCalc(true); if(nf)nwLoad(true); } nwLoad(false); nwCalc(false); } /* v12.19.0 等候新聞 */
    var fd=(f&&f.drafts)||{}, td=todayTP(); Object.keys(fd).forEach(function(k){ if(fd[k]&&fd[k].sys===12)S.seen[k]=fd[k]; }); /* v12.8.2 記住讀過的草稿：送出後草稿刪了，總結頁的長條照這裡算 */
    Object.keys(S.seen).forEach(function(k){ if(!fd[k]&&cellOf({drafts:{}},k).date!==td)delete S.seen[k]; });
    autoSumGc(fd); /* v12.21.0 */
    var t=new Date(); S.lastRead=pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds());
    var prevRun=S.running;
    S.running=f&&f.running?f.running:null;
    if(S.running&&S.running.date!==todayTP())S.running=null; /* 前一天沒按完成留下的，不顯示 */
    { var sd0=f&&f.lastSlotDone, r0=S.running; if(r0&&sd0&&sd0.date===r0.date&&sd0.slot===r0.slot&&!!sd0['try']===!!r0['try']){ var sa=Date.parse(sd0.at||'')||0, rs0=Date.parse(r0.s||'')||(r0.mv&&+r0.mv.at)||0; if(sa&&rs0&&sa>rs0)S.running=null; } } /* v12.21.0 這一格在這個 running 開始之後已經送出：留下的 running 不顯示（舊版管理室送出時沒清掉等候步驟） */
    S.rawRun=S.running; S.running=effRun(S.rawRun,Date.now()); /* v12.11.0 搬平板待命 */
    if(S.running&&!prevRun&&S.pick){ S.pick=null; writePick(null); } /* 大人開始了：他選的清掉 */
    kpSync(S.running);
    S.cell=openCell(f);
    storyRuleTick(f); /* v12.14.0 */
    if(!S.cell||S.cell.key!==S.pickCell){ S.pick=null; S.pickCell=S.cell?S.cell.key:null; }
    if(S.pick&&S.cell.d.adjAt&&!E.daySteps(ST,S.cell.slot,S.cell.date,S.cell.d.mode,S.cell.d.asWed,S.cell.d).some(function(o){ return o.k===S.pick; })){ S.pick=null; writePick(null); } /* v12.27.0 他選的那一步今天拿掉了 */
    nightPoll(f); smWant();
    autoCheck();
    var ld=f&&f.lastDone?f.lastDone:null, lk=ld?JSON.stringify(ld):null;
    if(!S.first&&lk&&lk!==S.lastDoneKey){ S.lastDone=ld; S.doneTry=!!ld['try']; S.doneUntil=Date.now()+DONE_MS; if(!SCON())fwStart(ld.stars);
      var cel=function(){ if(MU&&!SCON()&&S.doneUntil>Date.now())MU.celebrate(); }, dtx=doneLine(ld), ns=noStarDone(ld), dv=T(ns?'voice_done_nostar':'voice_done',{step:ld.k,stars:ld.stars}); /* v12.26.0 不給星的步驟不說幾顆 */ /* v12.21.0 steps done_text：完成語音之後接著唸（排在後面、不打斷），唸完才歡呼 */
      if(SCON()&&(ns||ld.stars!=null))SC.step(ns?0:ld.stars,function(){ if(S.lastDoneKey===lk&&S.doneUntil>Date.now())speak(dv,dtx?function(){ speak(dtx); }:null); }); /* v12.24.0 短音、動畫、亮音之後才講 */
      else if(ns||ld.stars!=null)speak(dv,dtx?function(){ speak(dtx,cel); }:cel); else if(dtx)speak(dtx,function(){ if(MU&&!SCON())MU.celebrate(); }); else if(MU&&!SCON())MU.celebrate(); }
    if(S.running&&S.lastDone&&S.doneUntil>Date.now()&&((S.lastDone.rs&&S.running.s===S.lastDone.rs)||(S.running.date===S.lastDone.date&&S.running.slot===S.lastDone.slot&&stepName(S.running)===S.lastDone.k&&!S.running.wait))){ S.doneUntil=0; S.fw=null; S.mainSig=''; } /* 手機撤銷完成或補做（v12.10.0）：回到計時 */
    if(!ld&&S.doneTry){ S.doneUntil=0; S.doneTry=false; } /* 結束試跑清掉了，也不再顯示試跑的完成 */
    S.lastDoneKey=lk;
    var sd=f&&f.lastSlotDone?f.lastSlotDone:null, sk=sd?JSON.stringify(sd):null;
    S.mute=!!(f&&f.musicOff);
    if(MU&&MU.setLevel)MU.setLevel(f&&f.musicQuiet?(+ST.musicQuietRatio||0.5):1); /* v12.12.0 管理室的大聲／小聲（等待與計時音樂；語音、完成音效不變） */
    if(S.first&&sd&&sd.sum&&!sd['try'])sumRecord(sd.date,sd.slot,sd.sum.stars,sd.sum.full); /* v12.8.2 開機時看到的最近一次送出也記下來，給下一次比 */
    if(!S.first&&sk&&sk!==S.slotDoneKey&&sd.date===todayTP()){ var sm=sd.sum||null, sdk=sumKey({date:sd.date,slot:sd.slot,'try':!!sd['try']}), hadAuto=autoSumHas(sdk); if(hadAuto)autoSumSet(sdk,false); /* v12.21.0 這一格自己跳過總結：安靜換數字（用掉這個記號） */
      if(sm){ var ss=S.slotSum, quiet=hadAuto||!!(ss&&ss.auto&&S.sumUntil>Date.now()&&ss.date===sd.date&&ss.slot===sd.slot&&!!ss['try']===!!sd['try']);
        var xs={date:sd.date,slot:sd.slot,'try':!!sd['try'],sum:sm,bars:barsOf(sd.slot,sd.date,S.seen[(sd['try']?'try|':'')+sd.date+'|'+sd.slot],true),hold:!!sd.hold&&!sd['try'],sdAt:String(sd.at||'')};
        if(S.doneUntil>Date.now()){ S.sumWait={x:xs,quiet:quiet}; S.pendSum=null; } else { S.sumWait=null; showSum(xs,quiet); } } /* v12.31.0 完成畫面還在演就等它演完（sumWaitTick）；hold＝新管理端送出的正式格，留到大人按結束 */
      else if(!hadAuto)speak(T('voice_slot_done',{slotname:sd.slot==='M'?'早上':'晚上'})); }
    S.slotDoneKey=sk; S.first=false; sumHoldCheck(f); tick();
  }catch(e){
    if(AUTH.isAuthLost(e)){ authLost(); return; }
    S.hb=new Date().toISOString(); S.pollWrote=false; /* v12.15.0 讀失敗也算一次心跳（seen 留上一次成功讀到的） */
    var em=e&&e.message?e.message:String(e); console.error('讀不到同步檔（S1）',e); S.err='S1'; reportErr('S1','讀不到同步檔（'+em+'）');
    render(); }
  if(!S.pollWrote)writeKid(true); /* v12.15.0 這次輪詢還沒寫過 kid.json：寫一次心跳（上一筆還沒寫完就跳過） */
  S.timer=setTimeout(poll,POLL); }
/* v12.14.0 晚上的故事步驟（kind=story）記了「有聽」時講一次 texts voice_story_rule（可用「|」寫幾種說法；空白＝不講，沒有內建句子）。
   故事步驟沒有開始事件，平板看得到的最近時機是今天晚上草稿裡那一步從沒聽到變成有聽（手機按記錄或「有聽」）；
   這台第一次讀到時已經是有聽的（平板中途重開）不講，同一格只講一次 */
S.storyHeard={}; S.storySaid={};
function storyRuleTick(f){ var fd=(f&&f.drafts)||{}, td=todayTP(), ks=ST.steps['new'].N.filter(function(o){ return o.kind==='story'; }).map(function(o){ return o.k; }); if(!ks.length)return;
  Object.keys(fd).forEach(function(k){ var c=cellOf(f,k); if(c.date!==td||c.slot!=='N'||!c.d||c.d.sys!==12)return;
    var on=ks.some(function(sk){ var st=E.firstOf(c.d,sk); return !!(st&&st.heard); }), was=S.storyHeard[k]; S.storyHeard[k]=on;
    if(on&&was===false&&!S.storySaid[k]){ S.storySaid[k]=1; var t=TV('voice_story_rule'); if(String(t||'').trim())speak(t); } }); }
/* 權杖失效：全螢幕「點一下繼續」，點了重新登入再繼續輪詢 */
function authLost(){ S.authLost=true; clearTimeout(S.timer); var c=$('tb-cover'); c.hidden=false; c.innerHTML=ZY.fixed('點一下繼續'); }
$('tb-cover').addEventListener('click',async function(){ var c=$('tb-cover'); c.innerHTML=ZY.fixed('正在登入…');
  try{ await AUTH.relogin(); S.authLost=false; c.hidden=true; keepAwake(); poll(); }
  catch(e){ console.error('重新登入沒有完成（L1）',e); c.innerHTML=ZY.fixed('點一下繼續')+'<span class="fnum">（L1）</span>'; } });

keepAwake(); render(); poll();
/* ---------- v12.12.0 背景音樂歌單（等待音樂一組、第二首一組）：大人頁上傳的歌單洗牌後依序放，整組放完重新洗牌、新一輪第一首不等於上一首；
   不一次下載全部：放目前這首、背景先抓下一首；抓失敗就跳過、改抓下一首；整組都失敗或沒有檔就照舊播合成版。
   每次開始放（進等待畫面、步驟開始計時、試播）就換下一首（plStart），一首放完也接著放下一首。洗牌狀態記在這台平板的 localStorage（star12-pl1／star12-pl2） ---------- */
var PLS={get:function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },set:function(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }};
var PL={};
function plInit(n,api){ if(!MU||!api||!api.tracks||!MU.Playlist)return; var g=PL[n]={n:n,api:api,pl:new MU.Playlist('star12-pl'+n,PLS),ids:[],queued:null,cur:null,ready:{},bad:{},loading:null,any:false};
  plBase(g); }
function plBase(g){ var n=g.n; g.api.tracks().then(function(ts){ g.base=(ts||[]).map(function(t){ return t.id; }); },function(e){ g.base=[]; console.error('歌單讀取失敗（'+n+'）',e); }).then(function(){ themeTick(true); }); }
/* v12.25.0 主題曲：三個地方（SC.place：c／a／b）各一首，等待與計時都放它。大人上傳的優先（../star/music-file.js placed）→ 內建的 ../cockpit/a/music/<地方>.mp3；
   管理端把某個地方改成「原本的歌單」（live.json bgm[地方]='list'）就放歌單。抓不到主題曲時也退回歌單，再不行放合成版。換週、換設定、管理端換歌（bgm.rev 變了）時換 */
var TH={up:null,rev:null,sig:'',at:0}, TH_DIR=(document.currentScript&&document.currentScript.src||location.href).replace(/star\/tablet\.js.*$/,'')+'cockpit/a/music/';
function themeId(){ var p=SC&&SC.place?SC.place(todayTP()):'', b=S.live&&S.live.bgm; if(!p||(b&&b[p]==='list'))return ''; var u=TH.up&&TH.up[p]; return u?'up-'+u.id+'@'+u.createdTime:'def-'+p; } /* 帶上傳時間：同一格換過歌也認得是新的 */
function fileUrl(k){ return fetch(TH_DIR+k+'.mp3').then(function(r){ if(!r.ok)throw new Error('內建音樂 '+r.status); return r.blob(); }).then(function(b){ return URL.createObjectURL(b); }); }
function plUrl(g,id){ if(id.indexOf('def-')===0)return fileUrl(id.slice(4));
  if(id.indexOf('up-')===0)return window.KIDMUSICFILE.placeUrl(id.slice(3).split('@')[0]);
  return g.api.trackUrl(id); }
function themeTick(force){ var now=Date.now(); if(!force&&now-TH.at<2000)return; TH.at=now; if(!TH.up)return;
  if(S.live){ var rv=String((S.live.bgm||{}).rev||''); if(TH.rev==null)TH.rev=rv; else if(TH.rev!==rv){ TH.rev=rv; [1,2].forEach(function(n){ if(PL[n]){ PL[n].bad={}; plBase(PL[n]); } }); themeLoad(); return; } } /* 管理端剛換過歌：重讀一次，不用重新登入 */
   var id=themeId(), df=id&&'def-'+SC.place(todayTP());
  [1,2].forEach(function(n){ var g=PL[n]; if(!g||!g.base)return; var want=id&&!g.bad[id]?[id]:id&&!g.bad[df]?[df]:g.base, sig=want.join(); if(sig===g.sig)return; g.sig=sig; g.ids=want; g.pl.setIds(want); g.queued=null; plQueue(g); S.mus.fresh=true; }); }
function themeLoad(){ var F=window.KIDMUSICFILE; TH.up=null; (F&&F.placed?F.placed():Promise.resolve({})).then(function(o){ TH.up=o||{}; },function(e){ console.error('主題曲清單讀取失敗，先放內建的',e); TH.up={}; }).then(function(){ themeTick(true); }); }
function plQueue(g){ if(!g.queued||g.bad[g.queued]){ g.queued=g.pl.take(function(id){ return !!g.bad[id]; }); } if(g.queued)plFetch(g); }
function plFetch(g){ var id=g.queued; if(!id||g.ready[id]||g.loading===id)return; g.loading=id;
  plUrl(g,id).then(function(u){ if(g.loading===id)g.loading=null; g.ready[id]=u; if(!g.any){ g.any=true; if(MU.playing&&MU.song===g.n&&MU.source==='synth')MU.stop(); } }) /* 第一首抓好時正在放合成版：停掉，下一輪開始放就換成檔 */
    .catch(function(e){ if(g.loading===id)g.loading=null; console.error('音樂下載失敗，跳過這一首',e); g.bad[id]=1; if(/^(def|up)-/.test(id))plRetry(g,id); if(g.queued===id){ g.queued=null; themeTick(true); if(!g.queued)plQueue(g); } }); }
/* 主題曲抓不到（剛醒來還沒連上網路）：每分鐘在背景再抓，抓到才換，正在放的不打斷 */
function plRetry(g,id){ setTimeout(function(){ if(!g.bad[id])return; if(id!==themeId()&&id!=='def-'+(SC&&SC.place?SC.place(todayTP()):'')){ delete g.bad[id]; return; } plUrl(g,id).then(function(u){ g.ready[id]=u; g.any=true; delete g.bad[id]; themeTick(true); },function(){ plRetry(g,id); }); },60000); }
function plHasNext(n){ var g=PL[n]; return !!(g&&g.queued&&g.ready[g.queued]); }
/* 開始放第 n 組之前：下一首抓好了就換成它（放完不循環），再背景抓下一首；還沒抓好就照目前的（第一次是合成版） */
function plStart(n){ var g=PL[n]; if(!g||!g.queued||!g.ready[g.queued])return; var id=g.queued, u=g.ready[id], prev=g.cur;
  MU.setFile(u,n,{loop:false}); g.cur=id; g.pl.markPlayed(id); S.plCur=S.plCur||{}; S.plCur[n]=id;
  if(prev&&prev!==id&&g.ready[prev]){ var pu=g.ready[prev]; delete g.ready[prev]; setTimeout(function(){ try{ URL.revokeObjectURL(pu); }catch(e){} },5000); }
  g.queued=null; plQueue(g); }
if(MU&&window.KIDMUSICFILE){ themeLoad(); plInit(1,window.KIDMUSICFILE);
  /* v12.8.0：有步驟要放第二首時才讀第二組 */
  if(window.KIDMUSICFILE.song2&&['M','N'].some(function(sl){ return ST.steps['new'][sl].some(function(o){ return o.music===2; }); }))plInit(2,window.KIDMUSICFILE.song2); }
window.STAR_TABLET={ state:S, poll:poll, safeArt:safeArt, nameHtml:nameHtml, zyMissing:ZY.missing, pl:PL, theme:TH, nwo:NWO, sm:SM, wear:S.wr, goalPic:goalPic, goalNow:goalNow, settleOpen:settleOpen, fitData:fitData, stAct:stAct };
})();
