/* 成長管理室（manage/）資料核心：日曆讀寫、草稿與兩台同步、新制每步給星的動作、整格送出、免登、結算、兌換庫、提醒、讀平板。
   這一層照搬 ../star/app.js 的資料邏輯（同名函式、同樣的寫法），寫進日曆的說明與 live.json 的欄位跟現行管理室一模一樣，
   任務儀表板、行程管理器、現行 star/ 與駕駛艙（tablet.js）都讀得懂；畫面全部在 ./app.js。
   刻意的不同：新寫入的步驟一律記「來叫」、不記陪伴者（不寫「＠」）；「大人沒空」可以把完成時刻往前改（busyAt）。
   設定一律讀 window.STAR（boot.js 由私人設定試算表建好、已凍結）；這個檔只有通用邏輯，不含名字、步驟、價目、家規時刻。
   v13.1.0：live.json 多一個同步欄位 cur＝{date, slot, try}（這台正在記的那一格；開始、記起點、進出試跑、送出時更新），駕駛艙照它挑要顯示的格；
            「現在」頁以外打開的格（補登頁）一律不是進行中：不能開始計時、不寫 running、不記完成毫秒（eAt）；試跑中今天的真格也不是進行中；
            清除草稿一併清掉指向那一格的 running；running 比對加上試跑旗標；晚上的格記下在家吃／外食（草稿 modeSet）；讀不到同步檔時狀態列有「去選檔」。
   v13.3.0：週六加星（meta sat_bonus_name、sat_bonus_stars 兩個都合法才有）：日曆全天事件「C+<顆數> <名稱>」；算進帳本入帳（可兌換）與本週總數，
            不算進每格星數清單（滿分、得星率、連續達標、整格總結都不變）。結算卡的本週：結算前建立的 C+ 算進這次結算，結算後建立的不算（只進可用）；
            先後看事件建立時間（created，沒有再看說明的「登記」時刻），帳本同一天也照這個先後排。
   v13.4.0：存星目標＋平板週六結算申請（6-6）。
            ① live.json 改成合併寫入：從剛讀到的檔案出發、只蓋自己管的欄位（LIVE_OWN），不認得的欄位原樣留著（別的功能會加自己的欄位）。
            ② 目標（live.json goal＝{id,name,price,tier,at,by}）：不再只限一週，一直有效到兌換或換掉；進度看可用星數（含補回、C+）。
               沒有目標時存 {id:null,at,by}（記下清掉的時刻，平板舊的選擇不會又套回來）；舊格式（有 week）照讀、不看 week。
            ③ 給平板看的 live.json kidview（平板讀不到日曆與兌換庫）：{v:1,today,avail,settleWeek,settled,week,cx,tiers[],items[]}，
               日曆模型或兌換庫重算後內容變了才寫（at 是寫的時刻）。items 只放上架的、每層最多 meta shelf_per_tier 項。
            ④ 讀 kid.json 的 goalPick（他在平板選的目標，比 goal.at 新才套用，by:'kid'）與 req（他在平板按「換！」或「先存著」，{kind,id,at,week}）；
               申請顯示在週六結算卡與本週頁，開始結算先開預選好的確認頁；只有大人按確認才寫 S-n（writeSet）。
            ⑤ 結算寫成後寫 live.json kidAck＝{at,req,week,result:'redeemed'|'saved'|'declined',id,name,icon}；換掉的是目標那一項就清掉目標。
               那一週已經在別處結算（舊管理頁等）、平板的申請還掛著：照日曆的結算紀錄補寫 kidAck。
   v13.5.0：等候新聞（live.json news，格式與合併見 ../star/news.js）：RUN.news 由 ./news.js 改（newsEdit），寫入、讀檔時跟檔案的 news 合併
            （req／ok／off 按 id 聯集、pick 與 cats 取新的），兩台手機各自加的不會互蓋；其他欄位與合併寫入照舊。
   v13.5.1：候選勾選改按週存（news.picks，同一週取新的；舊格式 pick 照讀照寫），合併仍由 ../star/news.js mergeNews 做，這裡不變。
   v13.6.1：新帳本的上月剩餘併入本月、不歸零（新管理端原本沒帶 keepFrom，每月第一次結算後會把上月剩下的新星清掉；改成跟現行 star/ v12.15.1 一樣）。
   v13.7.0：一鍵「做完了」（nquick，開始與完成同一刻）10 秒內撤銷：整步回到還沒做（同 nundo），一併清掉指向它的 lastDone；一般計時步驟的撤銷照舊回到進行中。
            收尾送出（正式與試跑）一律清掉這一格的 running（含等候中的等候步驟），平板不會停在已送出那一格的等候畫面。
   v13.7.3：重新打開時剛才在試跑（mg-try）不再默默回到試跑，改設 UI.tryAsk 由畫面問；tryResumeGo＝回到試跑；
            tryPromote＝把今天的試跑轉成同一格的正式草稿（正式格沒有記錄、沒寫日曆、沒免登才轉；running／lastDone 一起改指正式格，計時接著算）。
   v13.7.4：晚歸可以在開始今晚時一起選：openCell(key,mode,late)、tryEnter(slot,wed,mode,late) 把晚歸帶進草稿（d.late）；
            草稿多 lateSet＝大人回答過「今天晚歸嗎？」；新動作 nlateset（是／不是）；nlate 也記 lateSet。
   v14.1.0：步驟設定都照那一格的日期拿（steps from／until，engine defOf 帶日期；kindOf、runningOf、waitingOf、markOf、askRun 改收那一格 {slot, date}）；
            不給星的步驟（star_max 0）不顯示 0 顆、不算超時與沒拿滿；平板暫停有的原因不限時（meta kid_pause_nocap），時間到不自動繼續，說明也照寫。
   v14.2.0：手機直接調步驟與時間（規則在 ../star/engine.js v12.27.0）。① 當天調整放草稿 adj（adjSet 改一項、記 adjAt；兩台同時改不同項目由 ../star/sync.js mergeAdj 合併），送出寫成說明的「今天調整：」那一行，讀回來照算；
            ② 長期調整放 live.json plan（RUN.plan，跟檔案合併的方式同新聞；歷史都留著），上次讀到的記在這台（star12-plan，跟舊大人頁共用）；
            ③ 新動作 nref／nrefx（改時間、改回）、noff／nback／nadd（今天不要、加回來、今天加）、ngoal（離家、聽故事、熄燈時刻）；不能改的原因由 adjWhy、goalWhy 給畫面寫；
            ④ slotOpen 改看現在的時刻（原本看上次重新整理時的時刻，頁面開著等到開放時刻按鈕不會亮）。
   v14.3.0：① 「改這一格」不再先存一份草稿：先照日曆的內容畫（UI.reo＝現在頁正在改的那一格），真的改了才存；沒改就離開什麼都不留。
            有改過的草稿不管內容一不一樣都留著（標在卡片上，要不要由大人按「更新日曆紀錄」或「放棄修改」），程式不自己刪。
            第一次存草稿時，沒動到的步驟記成上次刪除標記（送出）的時刻，另一支手機還沒同步的修改才不會被蓋掉（calBase）。
            ② 國定假日從 since 起載入（原本只有近 20 天），過去的格照當天放不放假拿步驟（steps days 的 holiday／school）；③ 步驟時間頁用的「下一個平日／假日」nextDay；
            ④ 音樂的選擇（live.json bgm）兩支手機同時改不同項目會合併（bgmMerge）。
*/
(function(){
'use strict';
var ST=window.STAR, GA=window.GAPI, SY=window.SYNC, LIB=window.LIBRARY, AUTH=window.STAR_AUTH, E=window.STAR_ENGINE, fillT=window.STAR_TEXT, ENV=window.MANAGE_ENV||{};
var CAL=ST.kidCal, HOL=ST.holCal, CAL_LBL=ST.kidCalLabel;
var SINCE=ST.since, DUE=ST.due, SET_AT=ST.settleAt, OPEN_FLOW=ST.open, EFF=ST.effective, NLS=ST.newLedgerStart;
/* 草稿與快取跟現行管理室共用同一組本機鍵（同一支手機兩頁看到的是同一份草稿）；試跑標記另用自己的鍵 */
var CACHE='star12-cache', FLOW_KEY='star12-flow', TOMB_KEY='star12-tomb', TRY_KEY='mg-try';
var PAGE_URL=ST.urls.self;
var REM_VER='v1.10';
var REM_RE=/^\s*(✓\s*)?(重複\s*)?(補登星數|補記結算)\s+(\d{2})\/(\d{2})\s*(早|晚|週)\s*$/;
var REHEARSAL={}; ST.rehearsal.forEach(function(d){REHEARSAL[d]=1});
var OFFD={}; E.setOffDays(function(d){ return !!OFFD[d]; });
var LCAP_TAG=ST.texts.leave_cap_tag||'過離家時刻';
function sStars(x,df,st,final){ var r=E.stepStars(ST,df,st,final,{slot:x.slot,date:x.date,draft:x.d}); if(r.noStar)r.stars=null; return r; } /* v14.1.0 本來就不給星的步驟（star_max 0）：畫面與平板都當成沒有星數，不寫 0 顆（日曆行照引擎寫，舊頁面讀得懂） */
/* 畫面掛的回呼（app.js 設定） */
var H={render:function(){}, toast:function(){}, status:function(){}, chime:function(){}, other:function(){}, tryChanged:function(){}};

/* ---------- 由設定推出步驟表與旗標（同現行管理室） ---------- */
function oldDef(o){ return {k:o.k,anchor:o.anchor,point:o.point,story:o.story,last:o.last,noskip:o.noskip,wed:o.wed,home:o.home,min:o.min,hint:o.hint}; }
var STEPS={M:ST.steps.old.M.map(oldDef),N:ST.steps.old.N.map(oldDef)};
var ALIAS={M:Object.assign({},ST.aliases.old.M),N:Object.assign({},ST.aliases.old.N)};
var SKIP_MIN={M:{},N:{}};
['M','N'].forEach(function(sl){ ST.steps.old[sl].concat(ST.steps.old['legacy'+sl]).forEach(function(o){ if(o.oldSkipMin)SKIP_MIN[sl][o.k]=o.oldSkipMin; }); });
var ANCHOR={}, LAST={}, AFTER={}, POINT={}, STORY={};
['old','new'].forEach(function(md){ ['M','N'].forEach(function(sl){ ST.steps[md][sl].forEach(function(o){ if(o.anchor)ANCHOR[o.k]=1; if(o.point){LAST[o.k]=1;POINT[o.k]=1;AFTER[o.k]=1;} if(o.story){AFTER[o.k]=1;STORY[o.k]=1;} }); }); });
function roleOf(md,sl,kind){ var a=ST.steps[md][sl].filter(function(o){return o.kind===kind})[0]; return a?a.k:''; }
var R_OLD={wake:roleOf('old','M','anchor'),out:roleOf('old','M','point'),arrive:roleOf('old','N','anchor'),sleep:roleOf('old','N','point'),story:roleOf('old','N','story')};
var R_NEW={wake:roleOf('new','M','anchor'),out:roleOf('new','M','point'),arrive:roleOf('new','N','anchor'),sleep:roleOf('new','N','point'),story:roleOf('new','N','story')};
var WEDK=(STEPS.M.filter(function(o){return o.wed})[0]||{}).k||'';
var HWL=WEDK.replace(/[（(].*$/,'')||'週三步驟';
var TIME_LBL={}; TIME_LBL[R_OLD.arrive]='arrive'; TIME_LBL['完成']='done'; TIME_LBL[R_OLD.wake]='wake'; TIME_LBL['開始'+HWL]='hw'; TIME_LBL['準備好']='ready'; TIME_LBL[R_OLD.out]='out';
var MED_N=5, MED_OVER=5;
var SITU=ST.situations;
var EX_REASONS=(ST.texts.exempt_reasons?ST.texts.exempt_reasons.split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean):['病假','事假','出遊','停課']), EXEMPT_RE=/^\s*免登\s*([MN])?\s*(.*)$/i;
/* v14.8.1 在家規矩（名稱只放設定表 meta confine_name，沒填就整塊不出現）：標題「<名稱> 到 MM/DD 原因」；結束日一律由起算日算 */
var GDN=(function(){ var v=(ST.meta||{}).confine_name, n=String(v==null?'':v).trim(); return !n||/[\r\n]/.test(n)?'':n; })();
var GD_RE=GDN?new RegExp('^\\s*'+GDN.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s+到\\s*\\d{1,2}\\/\\d{1,2})?(?:\\s+(.*))?$'):/(?!)/;
var CX_RE=/^\s*C\s*\+\s*(\d+)(?!\d)\s*(.*)$/i; /* v13.3.0 週六加星（C+N 名稱） */
var SATB=(function(){ var m=ST.meta||{}, nm=String(m.sat_bonus_name==null?'':m.sat_bonus_name).trim(), n=String(m.sat_bonus_stars==null?'':m.sat_bonus_stars).trim();
  if(!nm||/[\r\n]/.test(nm)||!/^\d+$/.test(n)||!(+n>0))return null; return {name:nm,stars:+n}; })();
var STAR_RE=/^\s*([MN])\s*\+\s*(\d+)\s*$/i, SET_RE=/^\s*S\s*-\s*(\d+)\s*(.*)$/i, BONUS_RE=/^\s*B\s*\+\s*(\d+)\s*(.*)$/i, BONUS_TAG=/[（(]\s*補回\s*(\d*)\s*[）)]/;
var WD=['日','一','二','三','四','五','六'];
function T(key,vars){ return fillT(ST.texts[key]||'',Object.assign({kid:ST.kidName},vars||{})); }

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return String(n).padStart(2,'0')}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function addDays(s,n){var d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return ymd(d)}
function wd(s){return new Date(s+'T00:00:00').getDay()}
function md(s){return s.slice(5,7)+'/'+s.slice(8,10)}
function nowTP(t){var p={};new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t==null?Date.now():t)).forEach(function(x){p[x.type]=x.value});return {date:p.year+'-'+p.month+'-'+p.day,hm:p.hour+':'+p.minute,sec:+p.second}}
function evDate(ev){var s=ev.start||{};if(s.date)return String(s.date).slice(0,10);if(s.dateTime)return String(s.dateTime).slice(0,10);return ''}
function nextMonth(mk){var y=+mk.slice(0,4),m=+mk.slice(5,7)+1;if(m>12){m=1;y++}return y+'-'+pad(m)}
function errText(e){return (e&&e.code?e.code+'｜':'')+(e&&e.message?e.message:String(e))}
function lsGet(){try{var s=localStorage.getItem(CACHE);return s?JSON.parse(s):null}catch(e){return null}}
function lsSet(v){try{localStorage.setItem(CACHE,JSON.stringify(v))}catch(e){}}
function isNewCell(date,desc){ return E.isNew(ST,date,desc); }

/* ---------- Google 日曆 ---------- */
async function call(tool,input){ try{ return (await GA.callTool('Google Calendar',tool,input)).payload; }catch(e){ if(e&&e.retryable){ await new Promise(function(r){setTimeout(r,900)}); return (await GA.callTool('Google Calendar',tool,input)).payload; } throw e; } }
async function createEv(input,recheck){ try{ return (await GA.callTool('Google Calendar','create_event',input)).payload; }catch(e){ if(!(e&&e.retryable))throw e;
  await new Promise(function(r){setTimeout(r,900)}); var hit=null; try{ hit=await recheck(); }catch(e2){ throw e; } if(hit)return hit;
  return (await GA.callTool('Google Calendar','create_event',input)).payload; } }
function dayEvents(d){ return call('list_events',{calendarId:CAL,startTime:d+'T00:00:00+08:00',endTime:addDays(d,1)+'T00:00:00+08:00',pageSize:50,timeZone:'Asia/Taipei'}).then(function(p){return (p&&p.events)||[]}); }
async function listAll(cal,start,end){ var out=[],tok=null,n=0; do{ var inp={calendarId:cal,startTime:start+'T00:00:00+08:00',endTime:end+'T00:00:00+08:00',pageSize:250,orderBy:'startTime',timeZone:'Asia/Taipei'}; if(tok)inp.pageToken=tok; var p=await call('list_events',inp); var evs=(p&&p.events)||[]; out=out.concat(evs); tok=(p&&p.nextPageToken)||null; n++; }while(tok&&n<8); return out; }
function slim(ev){var o={id:ev.id,summary:ev.summary||'',description:ev.description||'',start:ev.start,htmlLink:ev.htmlLink||''}; if(ev.created)o.created=ev.created; return o}
/* v13.3.0 事件建立的先後（毫秒）：日曆的 created；沒有就看說明的「登記 YYYY-MM-DD HH:MM」；都沒有回 null（還在寫入中的當作最新） */
function evAt(ev){ var t=Date.parse(ev&&ev.created||''); if(t)return t; var m=String(ev&&ev.description||'').match(/登記\s*(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})/); return m?Date.parse(m[1]+'T'+pad(+m[2])+':'+m[3]+':00+08:00')||null:null; }
function atKey(v){ return v==null?Infinity:v; }

/* ---------- 狀態 ---------- */
var S={events:[],holidays:[],at:''}, M=null, busy=false, UI={set:{},range:'4w',fkey:null};
var RUN={running:null,lastDone:null,lastSlotDone:null,musicOff:false,goal:null,wedNext:null,musicQuiet:false,remind:null,cur:null,kidview:null,kidAck:null,bgm:null,news:null,plan:null,goalLock:false,sumEnd:null}; /* v14.11.0 goalLock＝他在平板不能自己選、換目標；sumEnd＝{date, slot, at} 大人按了「結束回顧」（工單 SK-025） */
/* 連線狀態（狀態鈕與回條用） */
var NET={syncOkAt:0,lastBody:null,otherAt:0,otherDev:'',liveReadAt:0,kid:null,kidReadAt:0,kidErrAt:0,calAt:'',libAt:0,lastErr:''};

/* ---------- 草稿（localStorage 備份＋live.json；同現行管理室） ---------- */
function fdAll(){ try{ var v=localStorage.getItem(FLOW_KEY); return v?JSON.parse(v):{}; }catch(e){ return {}; } }
function fdGet(key){ return fdAll()[key]||null; }
function fdSave(a){ try{ localStorage.setItem(FLOW_KEY,JSON.stringify(a)); }catch(e){} }
function tombAll(){ try{ var v=localStorage.getItem(TOMB_KEY); return v?JSON.parse(v):{}; }catch(e){ return {}; } }
function tombSave(t){ try{ localStorage.setItem(TOMB_KEY,JSON.stringify(t)); }catch(e){} }
var RUN_F=['running','lastDone','lastSlotDone','musicOff','goal','wedNext','musicQuiet','remind','cur','kidview','kidAck','bgm','goalLock','sumEnd'], RUN_BASE={}, UNSYNC={}, unsyncSeq=0, sentSeq=0, SYNC_PEND=false, RESTORE_NEEDED=false, REVIVE={};
function runVal(f,v){ return f==='musicOff'||f==='musicQuiet'||f==='goalLock'?!!v:f==='remind'||f==='bgm'?(v&&typeof v==='object'&&Object.keys(v).length?v:null):f==='cur'?(v&&typeof v==='object'&&v.date&&v.slot?v:null):(v==null?null:v); }
function runSnap(o){ RUN_F.forEach(function(f){ RUN_BASE[f]=JSON.stringify(runVal(f,o[f])); }); }
function markDirty(key){ UNSYNC[key]=++unsyncSeq; }
function unTomb(o,loc){ if(!o||!o.tomb)return o; var t=null; Object.keys(REVIVE).forEach(function(k){ if(loc[k]&&o.tomb[k]!=null&&o.tomb[k]<(loc[k].at||loc[k].seedAt||0)){ t=t||Object.assign({},o.tomb); delete t[k]; } }); return t?Object.assign({},o,{tomb:t}):o; }
/* v14.3.0 bgm 一項一項合併：這台改過的項目（跟上次同步時不同）照這台，其他照檔案 */
function bgmMerge(base,loc,rem){ var b=JSON.parse(base||'null')||{}, l=loc||{}, r=rem||{}, o={}; Object.keys(Object.assign({},b,l,r)).forEach(function(k){ var v=JSON.stringify(l[k])===JSON.stringify(b[k])?r[k]:l[k]; if(v!==undefined)o[k]=v; }); return runVal('bgm',o); }
function liveObj(remote){ var loc=fdAll(), before=JSON.stringify([loc,RUN_F.map(function(f){return runVal(f,RUN[f])})]);
  noteOther(remote,loc);
  var m=SY.mergeDrafts(loc,tombAll(),remote==null?null:unTomb(remote,loc),Date.now()); fdSave(m.drafts); tombSave(m.tomb);
  if(remote)RUN_F.forEach(function(f){ if(JSON.stringify(runVal(f,RUN[f]))===RUN_BASE[f])RUN[f]=runVal(f,remote[f]); else if(f==='bgm')RUN.bgm=bgmMerge(RUN_BASE.bgm,RUN.bgm,remote.bgm); });
  if(JSON.stringify([m.drafts,RUN_F.map(function(f){return runVal(f,RUN[f])})])!==before)setTimeout(onMerged,0);
  sentSeq=unsyncSeq;
  /* v13.4.0 合併寫入：從檔案出發，自己管的欄位（LIVE_OWN）先拿掉再照這台的寫，不認得的欄位原樣留著 */
  var o={}; if(remote&&typeof remote==='object')Object.keys(remote).forEach(function(k){ if(LIVE_OWN.indexOf(k)<0)o[k]=remote[k]; });
  Object.assign(o,{drafts:m.drafts,tomb:m.tomb,running:RUN.running,lastDone:RUN.lastDone,lastSlotDone:RUN.lastSlotDone,musicOff:!!RUN.musicOff}); if(RUN.goal)o.goal=RUN.goal; if(RUN.kidview)o.kidview=RUN.kidview; if(RUN.kidAck)o.kidAck=RUN.kidAck; if(RUN.wedNext)o.wedNext=RUN.wedNext; if(RUN.musicQuiet)o.musicQuiet=true; if(RUN.goalLock)o.goalLock=true; if(RUN.sumEnd)o.sumEnd=RUN.sumEnd; if(runVal('bgm',RUN.bgm))o.bgm=RUN.bgm; /* v14.0.0 哪個主題改放原本的歌單 {c:'list'} */ if(runVal('remind',RUN.remind))o.remind=RUN.remind; o.cur=runVal('cur',RUN.cur); /* v13.1.0 這台正在記的那一格（舊版沒有這欄，駕駛艙照舊規則） */
  var od=offList(remote); if(od.length)o.off=od;
  var nw=newsMerge(RUN.news,remote&&remote.news); if(nw){ if(JSON.stringify(nw)!==JSON.stringify(RUN.news))setTimeout(H.render,0); RUN.news=nw; o.news=nw; } /* v13.5.0 等候新聞 */
  planGot(remote&&remote.plan); if(RUN.plan)o.plan=RUN.plan; /* v14.2.0 長期調整 */
  return JSON.parse(JSON.stringify(o)); } /* v14.6.2 交出去的是複本：暫停、繼續是直接改 RUN.running，寫入還在路上時改到同一份，寫成後會被當成已經同步，下一筆就拿檔案的舊狀態蓋回來（平板收不到暫停；工單 SK-016） */
/* v14.2.0 長期調整（live.json plan）：跟檔案的合併（engine mergePlan），變了就告訴引擎、記在這台、重算；setPlan 改一項：v＝null 改回設定表 */
var PLAN_KEY='star12-plan', PLAN_SIG='null';
function planGot(p){ var n=E.mergePlan(RUN.plan,p), sg=JSON.stringify(n); RUN.plan=n; if(sg===PLAN_SIG)return false; PLAN_SIG=sg; E.setPlan(n); try{ if(n)localStorage.setItem(PLAN_KEY,sg); else localStorage.removeItem(PLAN_KEY); }catch(e){} if(M)setTimeout(refresh,0); return true; }
function planBehind(f){ return !!RUN.plan&&JSON.stringify(RUN.plan)!==JSON.stringify(E.mergePlan(null,f&&f.plan)); }
function planPut(key,from,v){ planGot(E.planPut(RUN.plan,key,from,v,Date.now())); }
try{ planGot(JSON.parse(localStorage.getItem(PLAN_KEY)||'null')); }catch(e){}
/* 長期調整從哪一天的格起算：下一個還沒開始的格（今天那格有草稿、已登記、或早上已經過了晚上開放時刻，就從明天） */
function planFrom(slot){ var t=nowTP(), key=t.date+'|'+slot; return fdGet(key)||(M&&M.byKey[key])||(slot==='M'&&t.hm>=OPEN_FLOW.N)?addDays(t.date,1):t.date; }
/* v14.3.0 這一格下一個平日（kind school）或放假日（holiday）是哪一天，從長期調整開始算的那天起找；找不到就用那一天 */
function nextDay(slot,kind){ var f=planFrom(slot); for(var i=0,d=f;i<40;i++,d=addDays(d,1))if(E.freeDay(d)===(kind==='holiday'))return d; return f; }
function setPlan(key,v){ planPut(key,planFrom(key==='leave'||key.charAt(0)==='M'?'M':'N'),v); syncNow('plan'); H.render(); }
/* v13.5.0 等候新聞（live.json news）：跟檔案的合併（../star/news.js mergeNews）；改內容一律經 newsEdit */
function newsMerge(a,b){ var N=window.STAR_NEWS; return N?N.mergeNews(a,b):(b||a||null); }
function newsEdit(fn){ var N=window.STAR_NEWS; if(!N)return; var n=N.normNews(RUN.news); fn(n); RUN.news=n; syncNow('news'); H.render(); }
/* v13.4.0 這一頁管的 live.json 欄位（合併寫入時照這台的寫；其他欄位照檔案留著）；v、updatedAt、device 由 sync.js 蓋 */
var LIVE_OWN=['drafts','tomb','running','lastDone','lastSlotDone','musicOff','goal','wedNext','musicQuiet','remind','cur','off','kidview','kidAck','bgm','news','plan','goalLock','sumEnd','v','updatedAt','device'];
function offList(remote){ var ks=Object.keys(OFFD); if(!ks.length)return remote&&Array.isArray(remote.off)?remote.off:[]; var from=addDays(nowTP().date,-3); return ks.filter(function(d){ return d>=from; }).sort(); }
function onMerged(){ if(UI.try&&!fdGet(UI.try.key)){ tryLeave(); return; } if(UI.tryAsk&&!fdGet(UI.tryAsk.key)){ tryLeave(); return; } /* v13.7.3 別台結束了試跑：不用再問 */ H.render(); }
function stSig(st){ var o=Object.assign({},st); delete o.at; return JSON.stringify(o); }
function stampSteps(d,prev,now){ if(!d||d.sys!==12||!Array.isArray(d.steps))return; var pm={}, sd=Object.assign({},(prev&&prev.sdel)||{},d.sdel||{});
  ((prev&&prev.sys===12&&prev.steps)||[]).forEach(function(st){ pm[skey(st)]=st; });
  d.steps.forEach(function(st){ var k=skey(st), p=pm[k]; if(!p||stSig(st)!==stSig(p))st.at=Math.max(now,(p&&p.at||st.at||0)+1); else st.at=p.at||0; if(sd[k]!=null&&(st.at||0)>sd[k])delete sd[k]; });
  Object.keys(pm).forEach(function(k){ if(!d.steps.some(function(st){return skey(st)===k}))sd[k]=Math.max(now,(pm[k].at||0)+1); });
  Object.keys(sd).forEach(function(k){ if(now-sd[k]>SY_KEEP)delete sd[k]; });
  if(Object.keys(sd).length)d.sdel=sd; else delete d.sdel; }
var SY_KEEP=3*24*3600*1000;
/* v14.3.0 日曆上那一格當成「改之前」：還沒有草稿、第一次存時比對用，只有真的改到的步驟才算現在改的 */
function calBase(key,d){ var s=M&&M.byKey[key]; if(!d||d.sys!==12||!s||!s.isNew||fkParts(key).isTry)return null; var b=ndFromStar(s), t=+tombAll()[key]||0; b.steps.forEach(function(st){ st.at=t; }); return b; }
/* v14.6.1 今天的格在補登頁記的草稿：標 makeup，而且當成「送出過」的草稿存（submitted），平板不拿出來當今天的圖卡、「現在」頁也不當成進行中。
   已經在記的格（草稿本來就在、或 cur／running 指著它）不標；別台真的開始了，這台下一次存就拿掉標記 */
function going(key){ var kp=fkParts(key); return curIs(kp)||runCell(kp); }
function isMk(key,d){ d=d||fdGet(key); return !!d&&!!d.makeup&&!going(key); }
function started(key){ return !!fdGet(key)&&!isMk(key); }
function mkMark(key,d,was){ var kp=fkParts(key); if(kp.isTry||d.sys!==12)return; if(going(key)){ if(d.makeup){ delete d.makeup; delete d.submitted; } return; }
  if(d.makeup||(!was&&UI.pageKey===key&&kp.date===nowTP().date&&!(M&&M.byKey[key]))){ d.makeup=true; d.submitted=true; } }
function fdSet(key,d,now,floor){ mkMark(key,d,fdGet(key)); try{ var a=fdAll(), t=Math.max(Date.now(),((a[key]&&a[key].at)||0)+1,floor||0); stampSteps(d,a[key]||(floor?null:calBase(key,d)),t); d.at=t; delete d.seedAt; a[key]=d; fdSave(a); }catch(e){} markDirty(key); NET.actAt=Date.now(); if(now)SY.now(liveObj); else SY.schedule(liveObj); }
function fdSeed(key,d){ var a=fdAll(); if(a[key])return; d.at=0; d.seedAt=Date.now(); a[key]=d; fdSave(a); markDirty(key); NET.actAt=Date.now(); SY.now(liveObj); }
function fdDelOnly(keys){ var a=fdAll(), t=tombAll(), now=Date.now(); keys.forEach(function(k){ delete REVIVE[k]; var dt=a[k]?Math.max(a[k].at||a[k].seedAt||0,((a[k].steps)||[]).reduce(function(m,st){return Math.max(m,st.at||0)},0)):0; delete a[k]; t[k]=Math.max(now,dt+1); markDirty(k); }); fdSave(a); tombSave(t); }
function fdDel(key){ fdDelOnly([key]); SY.schedule(liveObj); }
function fdRestore(key,d){ var t=tombAll(), floor=(t[key]||0)+1; delete t[key]; tombSave(t); REVIVE[key]=1; fdSet(key,d,true,floor); }
function syncNow(tag){ markDirty(tag); NET.actAt=Date.now(); SY.now(liveObj); }
function renewRefresh(){ if(window.STAR_RENEW)window.STAR_RENEW.refresh(); }
window.STAR_SYNC_PENDING=function(){ return SYNC_PEND?Object.keys(UNSYNC).length:0; };
window.STAR_ON_SYNC_OK=function(body){ runSnap(body||{}); Object.keys(UNSYNC).forEach(function(k){ if(UNSYNC[k]<=sentSeq)delete UNSYNC[k]; }); NET.syncOkAt=Date.now(); NET.lastBody={updatedAt:body&&body.updatedAt,device:body&&body.device}; NET.lastErr=''; clearTimeout(retryT); retryT=null; retryN=0; if(SYNC_PEND){ SYNC_PEND=false; renewRefresh(); } H.render(); };
/* v14.2.0 沒寫成就自己再試（5、15、30 秒，之後每分鐘；網路一回來馬上試），寫成了才回到平常的定時讀；平常不多發請求 */
var retryT=null, retryN=0;
function retryNow(){ clearTimeout(retryT); retryT=null; if(Object.keys(UNSYNC).length&&tokenOk())SY.now(liveObj); }
function retryLater(){ clearTimeout(retryT); retryT=setTimeout(retryNow,[5,15,30][retryN]*1000||60000); retryN++; }
window.addEventListener('online',function(){ if(retryT){ retryN=0; retryNow(); } });
window.STAR_ON_SYNC_ERROR=function(e){ if(AUTH.isAuthLost(e)){ SYNC_PEND=true; renewRefresh(); H.render(); return; } NET.needPick=needPick(e); NET.lastErr=e&&e.code==='file_not_granted'?'同步檔還沒授權給這個帳號（'+(e.file||'')+'）：按「去選檔」選一次，草稿仍在這台':'兩台同步沒寫成（'+errText(e)+'），草稿仍在這台'; H.status(NET.lastErr,true,NET.needPick?'pick':''); retryLater(); };
/* v13.1.0 讀不到同步檔（沒選過檔、沒分享）：狀態列與連線狀態有「去選檔」 */
function needPick(e){ return !!e&&(e.code==='file_not_granted'||e.status===403||e.status===404); }
function tokenOk(){ var st=AUTH.getState(); return st.signedIn&&st.minutesLeft>=1; }
function pendingCount(){ return Object.keys(UNSYNC).length; }
function syncCatchUp(){ if(!tokenOk()){ if(SYNC_PEND||Object.keys(UNSYNC).length){ SYNC_PEND=true; } renewRefresh(); return; }
  if(RESTORE_NEEDED){ syncRestore().then(function(ch){ if(ch)H.render(); tryResume(); if(SYNC_PEND||Object.keys(UNSYNC).length)SY.now(liveObj); }); return; }
  if(SYNC_PEND||Object.keys(UNSYNC).length)SY.now(liveObj); }
window.STAR_ON_RENEWED=syncCatchUp;
AUTH.onChange(function(st){ if(st.signedIn&&SYNC_PEND)setTimeout(syncCatchUp,0); });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible')syncCatchUp(); else if(tokenOk())SY.flush(); });
async function syncRestore(){ var f=null; try{ f=await SY.read(); RESTORE_NEEDED=false; NET.liveReadAt=Date.now(); if(NET.needPick){ NET.needPick=false; NET.lastErr=''; } }catch(e){ if(AUTH.isAuthLost(e)){ RESTORE_NEEDED=true; SYNC_PEND=true; renewRefresh(); } else { NET.needPick=needPick(e); if(NET.needPick)NET.lastErr='讀不到兩台同步檔：'+errText(e); H.status('讀兩台同步檔失敗：'+errText(e),true,NET.needPick?'pick':''); } return false; }
  if(!f)return false; RUN.running=f.running||null; RUN.lastDone=f.lastDone||null; RUN.lastSlotDone=f.lastSlotDone||null; RUN.musicOff=!!f.musicOff; RUN.goal=f.goal||null; RUN.wedNext=f.wedNext||null; RUN.musicQuiet=!!f.musicQuiet; RUN.goalLock=!!f.goalLock; RUN.sumEnd=f.sumEnd||null; RUN.remind=runVal('remind',f.remind); RUN.cur=runVal('cur',f.cur); RUN.kidview=f.kidview||null; RUN.kidAck=f.kidAck||null; RUN.bgm=runVal('bgm',f.bgm); RUN.news=newsMerge(RUN.news,f.news); planGot(f.plan); runSnap(f);
  noteOther(f,null);
  var loc=fdAll(), m=SY.mergeDrafts(loc,tombAll(),f,Date.now()), changed=JSON.stringify(m.drafts)!==JSON.stringify(loc);
  fdSave(m.drafts); tombSave(m.tomb);
  if(JSON.stringify(m.drafts)!==JSON.stringify(f.drafts||{})||JSON.stringify(m.tomb)!==JSON.stringify(f.tomb||{})||planBehind(f)){ markDirty('_restore'); SY.schedule(liveObj); }
  return changed; }
/* 新管理端多做的：定時讀 live.json（meta live_poll_sec，預設 5 秒；只在這台沒有待寫的變動時讀），另一台手機改的內容跟上來、跳頂部通知。
   合併規則同寫入前的合併（mergeDrafts、RUN 欄位三方合併），只讀不寫；合併出來跟檔案不同（這台有新的）才排一次寫入。 */
var LIVE_POLL=(function(){ var t=String((ST.meta||{}).live_poll_sec||'').trim(); return /^\d+(\.\d+)?$/.test(t)&&+t>=2?+t:5; })(), livePollBusy=false, livePollT=null;
function noteOther(remote,locBefore){ if(!remote||!remote.device||remote.device===SY.device)return; var at=Date.parse(remote.updatedAt||'')||0; if(at>NET.otherAt){ NET.otherAt=at; NET.otherDev=remote.device; } }
function stepDesc(prev,st,x){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); if(!df)return ''; var nm=E.nameOf(st);
  if(st.e&&(!prev||!prev.e)){ var r=sStars(x,df,st,false); return (df.kind==='anchor'||df.kind==='point')?nm+' '+st.e:'完成 '+nm+(r.stars!=null?' ★'+r.stars:''); }
  if(st.heard&&(!prev||!prev.heard))return nm+' 有聽';
  if(st.st&&(!prev||prev.st!==st.st))return nm+' '+({skip:df.kind==='story'?'沒聽':'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st]||'');
  if(st.pausedAt&&(!prev||!prev.pausedAt))return '暫停 '+nm;
  if(!st.pausedAt&&prev&&prev.pausedAt&&!st.e)return '繼續 '+nm;
  if(st.s&&(!prev||!prev.s))return '開始 '+nm;
  if(st.mv&&(!prev||!prev.mv))return '開始 '+nm;
  return ''; }
function diffOther(before,after){ var out=[]; Object.keys(after||{}).forEach(function(key){ var a=after[key], b=(before||{})[key]; if(!a||a.sys!==12||!Array.isArray(a.steps))return; var kp=fkParts(key); if(kp.date!==nowTP().date)return; kp.d=a; if(b&&JSON.stringify(a.adj||null)!==JSON.stringify(b.adj||null))out.push({key:key,text:'改了今天的步驟或時刻',at:a.at||0}); /* v14.2.0 */
  var pm={}; ((b&&b.steps)||[]).forEach(function(st){ pm[skey(st)]=st; });
  a.steps.forEach(function(st){ var p=pm[skey(st)]; if(p&&stSig(p)===stSig(st))return; var t=stepDesc(p,st,kp); if(t)out.push({key:key,text:t,at:st.at||0}); }); });
  return out; }
async function pullLive(){ if(livePollBusy||!tokenOk()||Object.keys(UNSYNC).length)return; livePollBusy=true;
  try{ var f=await SY.read(); NET.liveReadAt=Date.now(); if(!f){ livePollBusy=false; return; }
    if(Object.keys(UNSYNC).length){ livePollBusy=false; return; } /* 讀的時候這台又改了：下次再說，寫入時會合併 */
    var from=f.device&&f.device!==SY.device, loc=fdAll(), beforeRun=JSON.stringify(RUN_F.map(function(k){return runVal(k,RUN[k])}));
    noteOther(f,loc);
    var m=SY.mergeDrafts(loc,tombAll(),f,Date.now());
    RUN_F.forEach(function(k){ if(JSON.stringify(runVal(k,RUN[k]))===RUN_BASE[k]){ RUN[k]=runVal(k,f[k]); RUN_BASE[k]=JSON.stringify(RUN[k]); } });
    var nwb=JSON.stringify(RUN.news); RUN.news=newsMerge(RUN.news,f.news); /* v13.5.0 等候新聞：這台有、檔案沒有的（照理不會，寫入時已合併）排一次寫入 */
    var pch=planGot(f.plan); /* v14.2.0 */
    var ch=JSON.stringify(m.drafts)!==JSON.stringify(loc)||JSON.stringify(RUN_F.map(function(k){return runVal(k,RUN[k])}))!==beforeRun||JSON.stringify(RUN.news)!==nwb||pch;
    if(from&&ch){ diffOther(loc,m.drafts).forEach(function(o){ H.other(o); }); }
    fdSave(m.drafts); tombSave(m.tomb);
    if(JSON.stringify(m.drafts)!==JSON.stringify(f.drafts||{})||JSON.stringify(m.tomb)!==JSON.stringify(f.tomb||{})||(RUN.news&&JSON.stringify(RUN.news)!==JSON.stringify(newsMerge(null,f.news)))||planBehind(f)){ markDirty('_pull'); SY.schedule(liveObj); }
    if(ch){ if((UI.try&&!fdGet(UI.try.key))||(UI.tryAsk&&!fdGet(UI.tryAsk.key))){ livePollBusy=false; tryLeave(); return; } H.render(); }
  }catch(e){ /* 讀不到：下次再讀；寫入失敗另外有提示。v13.1.0 沒授權（沒選過檔）時狀態列帶「去選檔」 */ if(needPick(e)&&!NET.needPick){ NET.needPick=true; NET.lastErr='讀不到兩台同步檔：'+errText(e); H.status(NET.lastErr,true,'pick'); } }
  livePollBusy=false; }
function livePoll(){ clearTimeout(livePollT); livePollT=setTimeout(livePoll,LIVE_POLL*1000); if(document.visibilityState==='visible')pullLive(); }

/* ---------- 解析（同現行管理室） ---------- */
function splitList(s){ return String(s||'').split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean); }
var MOODS=['有精神','普通','累'], ASKS=['有提','沒提'];
function obsClean(s){ return String(s||'').replace(/[｜|\n]+/g,'／').trim(); }
function obsParse(s){ var o={}; String(s||'').split(/[｜|]/).forEach(function(x){ x=x.trim(); var m;
  if((m=x.match(/^醒\s*(\d{1,2}:\d{2})$/))){ o.wake=m[1].padStart(5,'0'); o.wakeBy='self'; }
  else if((m=x.match(/^醒\s*(自己|叫醒)$/)))o.wakeBy=m[1]==='自己'?'self':'call';
  else if((m=x.match(/^精神\s*(有精神|普通|累)?\s*(?:（(.*)）)?$/))){ if(m[1])o.mood=m[1]; if(m[2])o.moodNote=m[2]; }
  else if((m=x.match(/^精神\s*(.+)$/)))o.moodNote=m[1];
  else if((m=x.match(/^反應\s*(.+)$/)))o.react=m[1];
  else if((m=x.match(/^提存\s*(.+)$/)))o.ask=m[1]; }); return o; }
function obsFromNote(n){ var o={}, m; n=String(n||'');
  if((m=n.match(/醒[：:]\s*(\d{1,2}:\d{2})/))){ o.wake=m[1].padStart(5,'0'); o.wakeBy='self'; }
  else if((m=n.match(/醒[：:]\s*(自己|叫醒)/)))o.wakeBy=m[1]==='自己'?'self':'call';
  if((m=n.match(/精神[：:]\s*([^｜|；;。]*)/))&&m[1].trim()){ var v=m[1].trim(); if(MOODS.indexOf(v)>=0)o.mood=v; else o.moodNote=v; }
  if((m=n.match(/反應[：:]\s*([^｜|；;]*)/))&&m[1].trim())o.react=m[1].trim();
  if((m=n.match(/提存[：:]\s*([^｜|；;。]*)/))&&m[1].trim())o.ask=m[1].trim();
  return o; }
function obsLine(o){ o=o||{}; var a=[]; if(o.wake)a.push('醒 '+o.wake); else if(o.wakeBy==='self')a.push('醒 自己'); else if(o.wakeBy==='call')a.push('醒 叫醒'); if(o.mood||o.moodNote)a.push('精神'+(o.mood?' '+o.mood:'')+(o.moodNote?(o.mood?'（'+obsClean(o.moodNote)+'）':' '+obsClean(o.moodNote)):'')); if(o.react)a.push('反應 '+obsClean(o.react)); if(o.ask)a.push('提存 '+obsClean(o.ask)); return a.length?'觀測：'+a.join('｜'):''; }
function obsMerge(line,note){ var o=Object.assign({},note), src={}; Object.keys(note).forEach(function(k){src[k]='備註'}); Object.keys(line).forEach(function(k){ o[k]=line[k]; src[k]='欄位'; }); o.src=src; return o; }
function obsText(o){ if(!o)return ''; var a=[]; if(o.wake)a.push('自己醒來 '+o.wake); else if(o.wakeBy==='self')a.push('自己醒來（沒記時刻）'); else if(o.wakeBy==='call')a.push('叫醒'); if(o.mood||o.moodNote)a.push('精神 '+(o.mood||'')+(o.moodNote?(o.mood?'（'+o.moodNote+'）':o.moodNote):'')); if(o.react)a.push('沒聽時的反應：'+o.react); if(o.ask)a.push('提存：'+o.ask); return a.join('｜'); }
function parseNote(desc,slot,date){ var o={tags:[],tmin:{},situ:[],note:'',time:{},legacy:[],flow:null,obsL:{},isNew:false,nsteps:null}, rest=[], al=slot?ALIAS[slot]:Object.assign({},ALIAS.N,ALIAS.M);
  String(desc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').split('\n').forEach(function(l){ var t=l.trim(); if(!t)return; var m;
    if((m=t.match(/^卡關[：:]\s*(.*)$/))){ splitList(m[1]).forEach(function(x){ var mm=x.match(/^(.*?)\s*(\d+)\s*分(?:鐘)?$/); var k=(mm?mm[1]:x).trim(); k=al[k]||k; if(o.tags.indexOf(k)<0)o.tags.push(k); if(mm)o.tmin[k]=+mm[2]; }); }
    else if((m=t.match(/^時間[：:]\s*(.*)$/))){ m[1].split(/[｜|]/).forEach(function(x){ x=x.trim(); var mm=x.match(/^(\S+?)\s*(\d{1,2}:\d{2})$/), lb;
        if(mm&&(lb=TIME_LBL[mm[1]]))o.time[lb]=mm[2].padStart(5,'0');
        else if((mm=x.match(/^(\S+?)\s*(\d+)\s*分$/))&&mm[1]===HWL)o.time.hwMin=+mm[2];
        else if(x==='在家'||x==='外食')o.time.mode=x; }); }
    else if((m=t.match(/^流程[：:]\s*(.*)$/))){ o.flow=[]; m[1].split(/[｜|]/).forEach(function(x){ var mm=x.trim().match(/^(\S+)\s+(.+)$/); if(!mm)return; var k=al[mm[1]]||mm[1], r=mm[2], tt=r.match(/(\d{1,2}):(\d{2})/), mn=r.match(/(\d+)\s*分/);
        var wm=r.match(/＠\s*(自己|爸爸|媽媽)/), who=wm?wm[1]:null, cl=/沒來叫/.test(r)?false:/來叫/.test(r)?true:null, bz=/大人沒空/.test(r), fo=null;
        if(/略|沒做|沒聽/.test(r))fo={k:k,t:null,skip:true}; else if(/有聽/.test(r))fo={k:k,t:null,heard:true,who:who}; else if(/忘/.test(r))fo={k:k,t:null,forgot:true,who:who}; else if(tt||mn)fo={k:k,t:tt?pad(+tt[1])+':'+tt[2]:null,mn:mn?+mn[1]:null,who:who};
        if(fo){ if(cl!==null)fo.call=cl; if(bz)fo.busy=true; o.flow.push(fo); } }); }
    else if((m=t.match(/^情況[：:]\s*(.*)$/)))o.situ=splitList(m[1]);
    else if((m=t.match(/^觀測[：:]\s*(.*)$/)))o.obsL=obsParse(m[1]);
    else if((m=t.match(/^備註[：:]\s*(.*)$/)))o.note=m[1];
    else if((m=t.match(/^選任務[：:]\s*(\d+)\s*分\s*(\d+)\s*秒$/)))o.pickMs=(+m[1]*60+(+m[2]))*1000;
    else rest.push(l); });
  if(slot&&date&&isNewCell(date,desc)){ var pc=E.parseCell(ST,slot,rest,date); o.isNew=true; o.nsteps=pc.steps; o.legacy=pc.legacy; if(pc.mode)o.time.mode=pc.mode; o.late=!!pc.late; if(pc.asWed)o.asWed=true; if(pc.adj)o.adj=pc.adj; }
  else o.legacy=rest;
  if(o.flow)o.time.skip=o.flow.filter(function(x){return x.skip}).map(function(x){return x.k});
  o.obs=obsMerge(o.obsL,obsFromNote(o.note));
  return o; }
function hm2m(s){ if(!s)return null; var p=s.split(':'); return +p[0]*60+(+p[1]); }
function skipDed(slot,skip){ var t=SKIP_MIN[slot]||{}, a=[], sum=0; (skip||[]).forEach(function(k){ if(t[k]){ a.push(k+' '+t[k]); sum+=t[k]; } }); return {sum:sum,list:a}; }
function m2hm(m){ return pad(Math.floor(m/60))+':'+pad(m%60); }
function timeEval(slot,date,tm){ tm=tm||{}; var dd=skipDed(slot,tm.skip), O=ST.old;
  if(slot==='N'){ var a=hm2m(tm.arrive), d=hm2m(tm.done); if(a==null||d==null)return null; var used=d-a; if(used<0)used+=1440; var base=tm.mode==='外食'?O.targetOut:O.targetHome, tgt=Math.max(0,base-dd.sum); var over=used-tgt; return {used:used,target:tgt,base:base,ded:dd,over:over,stars:over<=0?3:over<=O.over2?2:1,text:'用了 '+used+' 分（目標 '+tgt+(dd.sum?'，標準 '+base+' 扣沒做 '+dd.sum:'')+'，'+(over>0?'超時 '+over+' 分':'準時')+'）'}; }
  var isWed=wd(date)===3;
  var L3=hm2m(O.line3)-dd.sum, L2=hm2m(O.line2)-dd.sum;
  if(isWed&&date>=O.wedNew){ var hwm=tm.hwMin; if(hwm==null&&(tm.skip||[]).indexOf(WEDK)>=0)hwm=0; if(!tm.ready||hwm==null)return null; var jm=hm2m(tm.ready)-hwm, jt=m2hm(jm), o3=jm-L3; return {used:null,target:m2hm(L3),over:o3,judge:jt,hwm:hwm,ded:dd,l3:m2hm(L3),l2:m2hm(L2),stars:jm<=L3?3:jm<=L2?2:1,text:'準備好 '+tm.ready+' − '+HWL+' '+hwm+' 分 ＝ '+jt+'（3 顆線 '+m2hm(L3)+(dd.sum?'，扣沒做 '+dd.sum+' 分':'')+(o3>0?'，晚 '+o3+' 分':'')+'）'}; }
  if(isWed&&tm.hw){ var h=hm2m(tm.hw), o=h-hm2m(O.wedLine3); return {used:null,target:O.wedLine3,over:o,stars:h<=hm2m(O.wedLine3)?3:h<=hm2m(O.wedLine2)?2:1,text:'週三 '+tm.hw+' 開始'+HWL+'（3 顆線 '+O.wedLine3+(o>0?'，晚 '+o+' 分':'')+'）'}; }
  var rd=tm.ready||tm.out; if(rd){ var x=hm2m(rd), o2=x-L3; return {used:null,target:m2hm(L3),over:o2,ded:dd,l3:m2hm(L3),l2:m2hm(L2),stars:x<=L3?3:x<=L2?2:1,text:rd+' 準備好'+(tm.ready?'':'（'+R_OLD.out+'）')+'（3 顆線 '+m2hm(L3)+(dd.sum?'，扣沒做 '+dd.sum+' 分':'')+(o2>0?'，晚 '+o2+' 分':'')+'）'}; }
  return null; }
/* ---------- 舊制逐步流程（v1.23；生效日前的格） ---------- */
function flowSteps(slot,date,mode){ return STEPS[slot].filter(function(o){ return (!o.wed||wd(date)===3)&&(!o.home||mode!=='外食'); }); }
function dayOrder(slot,date,mode,order){ var def=flowSteps(slot,date,mode).map(function(o){return o.k}), anc=def.filter(function(k){return ANCHOR[k]});
  var out=(order||[]).filter(function(k,i,a){ return !ANCHOR[k]&&!LAST[k]&&a.indexOf(k)===i&&(def.indexOf(k)>=0||STEPS[slot].every(function(o){return o.k!==k})); });
  def.forEach(function(k,i){ if(ANCHOR[k]||LAST[k]||out.indexOf(k)>=0)return; var prev=null; for(var j=i-1;j>=0;j--){ if(out.indexOf(def[j])>=0){prev=def[j];break;} } out.splice(prev?out.indexOf(prev)+1:0,0,k); });
  return anc.concat(out,def.filter(function(k){return LAST[k]})); }
function flowCalc(slot,date,flow,mode,order){ var L=dayOrder(slot,date,mode,order||flow.map(function(f){return f.k}));
  var by={}; flow.forEach(function(f){by[f.k]=f}); var dur={}, src={}, merged=[], bad=[];
  flow.forEach(function(f){ if(f.mn!=null&&!f.skip&&!ANCHOR[f.k]&&!POINT[f.k]){ dur[f.k]=f.mn; src[f.k]='填'; } });
  var st=flow.filter(function(f){return f.t&&!f.skip}).sort(function(a,b){return a.t<b.t?-1:a.t>b.t?1:L.indexOf(a.k)-L.indexOf(b.k)});
  for(var i=1;i<st.length;i++){ var P=st[i-1], Tt=st[i], gap=hm2m(Tt.t)-hm2m(P.t), ip=L.indexOf(P.k), it=L.indexOf(Tt.k);
    var mem=[]; if(it>ip)L.slice(ip+1,it).forEach(function(k){ var f=by[k]; if(!(f&&(f.t||f.skip))&&!ANCHOR[k]&&!POINT[k])mem.push(k); }); if(!ANCHOR[Tt.k]&&!POINT[Tt.k])mem.push(Tt.k);
    var known=0, unk=[]; mem.forEach(function(k){ if(by[k]&&by[k].mn!=null)known+=by[k].mn; else unk.push(k); });
    var rest=gap-known; if(rest<0){ bad.push({ks:mem,gap:gap,known:known}); continue; }
    if(unk.length===1){ dur[unk[0]]=rest; src[unk[0]]=unk[0]===Tt.k?'算':'推'; }
    else if(unk.length>1)merged.push({ks:unk,total:rest,end:Tt.k}); }
  return {dur:dur,src:src,merged:merged,bad:bad,order:L}; }
function flowDur(flow,slot,date,mode){ return flowCalc(slot,date,flow,mode).dur; }
function flowTime(slot,date,flow,mode){ var g=function(k){ var f=flow.filter(function(x){return x.k===k&&x.t})[0]; return f?f.t:''; }, o={};
  if(slot==='M'){ if(g(R_OLD.wake))o.wake=g(R_OLD.wake); if(wd(date)===3&&date<ST.old.wedNew){ var hi=-1; flow.forEach(function(x,i){ if(x.k===WEDK)hi=i; }); if(hi>=0&&flow[hi].t){ for(var j=hi-1;j>=0;j--){ if(flow[j].skip)continue; if(flow[j].t)o.hw=flow[j].t; break; } } } if(g(R_OLD.out))o.out=g(R_OLD.out); var rs=flow.filter(function(x){return x.t&&!ANCHOR[x.k]&&!AFTER[x.k]}).map(function(x){return x.t}).sort(); if(rs.length)o.ready=rs[rs.length-1]; o.skip=flow.filter(function(x){return x.skip}).map(function(x){return x.k}); return o; }
  var ts=flow.filter(function(x){return x.t&&!ANCHOR[x.k]&&!AFTER[x.k]}).map(function(x){return x.t}).sort(); o.mode=mode||'在家'; if(g(R_OLD.arrive))o.arrive=g(R_OLD.arrive); if(g(R_OLD.sleep))o.sleep=g(R_OLD.sleep); if(ts.length)o.done=ts[ts.length-1]; o.skip=flow.filter(function(x){return x.skip}).map(function(x){return x.k}); return o; }
function flowLine(flow){ var a=flow.map(function(f){ var w=(f.who?'＠'+f.who:'')+(f.call===true?' 來叫':f.call===false?' 沒來叫':'')+(f.busy?' 大人沒空':''); if(f.skip)return f.k+(STORY[f.k]?' 沒聽':' 沒做'); if(f.heard)return f.k+' 有聽'+w; if(f.forgot)return f.k+' 忘了記'+w; if(f.t&&f.mn!=null)return f.k+' '+f.t+'（'+f.mn+'分）'+w; if(f.t)return f.k+' '+f.t+w; if(f.mn!=null)return f.k+' '+f.mn+'分'+w; return ''; }).filter(Boolean);
  return a.length?'流程：'+a.join('｜'):''; }
function stepStats(stars,skipDate,exSitu){ var o={M:{},N:{}}; stars.forEach(function(s){ if(!s.dur||s.date===skipDate)return; if(exSitu&&s.situ.length)return;
    Object.keys(s.dur).forEach(function(k){ var v=s.dur[k]; if(v<0||v>240)return; (o[s.slot][k]=o[s.slot][k]||[]).push(v); }); }); return o; }
function median(a){ var b=a.slice().sort(function(x,y){return x-y}), n=b.length; return n?(n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2):null; }
function stdFor(slot,k,stat){ var d=STEPS[slot].filter(function(o){return o.k===k})[0]; if(d&&d.min)return {min:d.min,src:'標準',line:d.min};
  var a=(stat&&stat[slot]&&stat[slot][k])||[]; if(a.length>=MED_N){ var md0=Math.round(median(a)); return {min:md0,src:'平常',line:md0+MED_OVER}; } return null; }
function overList(slot,dur,stat){ var out=[]; Object.keys(dur).forEach(function(k){ if(AFTER[k])return; var sd=stdFor(slot,k,stat); if(sd&&dur[k]>sd.line)out.push({k:k,over:dur[k]-sd.min,dur:dur[k],sd:sd}); }); return out; }
function fdFromStar(s){ var d={st:{},mn:{},who:{},whoDef:null,order:null,mode:(s&&s.time.mode)||'在家',n:null,tags:[],tmin:{},situ:[],note:'',sugOff:{},call:{},bz:{},obs:{},from:'event'};
  if(s){ (s.flow||[]).forEach(function(f){ if(f.skip)d.st[f.k]='略'; else if(f.heard)d.st[f.k]='聽'; else if(f.forgot)d.st[f.k]='忘'; else { if(f.t)d.st[f.k]=f.t; if(f.mn!=null)d.mn[f.k]=f.mn; } if(f.who)d.who[f.k]=f.who; if(f.call!=null)d.call[f.k]=f.call; if(f.busy)d.bz[f.k]=true; }); d.obs=Object.assign({},s.obsL||{}); if(s.flow&&s.flow.length)d.order=s.flow.map(function(f){return f.k}); d.tags=s.tags.slice(); d.tmin=Object.assign({},s.tmin); d.situ=s.situ.slice(); d.note=s.note||''; } return d; }
function flowArr(slot,date,d,fill){ var mn=d.mn||{}, keys=dayOrder(slot,date,d.mode,d.order), vis=flowSteps(slot,date,d.mode).map(function(o){return o.k});
  Object.keys(d.st).concat(Object.keys(mn)).forEach(function(k){ if(keys.indexOf(k)<0&&STEPS[slot].every(function(o){return o.k!==k}))keys.push(k); });
  var any=keys.some(function(k){ return (d.st[k]&&d.st[k]!=='忘')||mn[k]!=null; }), arr=[];
  keys.forEach(function(k){ var v=d.st[k]; if(v==='略')arr.push({k:k,t:null,skip:true}); else if(v==='聽')arr.push({k:k,t:null,heard:true}); else if(v&&v!=='忘'||mn[k]!=null)arr.push({k:k,t:v&&v!=='忘'?v:null,mn:mn[k]!=null?mn[k]:null}); else if((v==='忘'||fill&&any)&&vis.indexOf(k)>=0)arr.push({k:k,t:null,forgot:true}); });
  arr.forEach(function(f){ if(!f.skip&&!ANCHOR[f.k]){ var w=(d.who||{})[f.k]||(f.forgot?null:d.whoDef)||null; if(w)f.who=w; }
    if(!f.skip&&!ANCHOR[f.k]&&!AFTER[f.k]){ var cv=(d.call||{})[f.k]; if(cv===true||cv===false)f.call=cv; if((d.bz||{})[f.k])f.busy=true; } });
  return arr; }
function fdOrder(slot,date,d){ return dayOrder(slot,date,d.mode,d.order).filter(function(k){ return flowSteps(slot,date,d.mode).some(function(o){return o.k===k})||(STEPS[slot].every(function(o){return o.k!==k})&&d.st[k]); }); }
var HOURS={M:[4,5,6,7,8,9,10,11],N:[15,16,17,18,19,20,21,22,23,0]};
function slotOpen(date,slot){ var t=nowTP(); return date<t.date||(date===t.date&&t.hm>=OPEN_FLOW[slot]); } /* v14.2.0 看現在的時刻，不看上次重新整理的（M.hm） */
var REP_RE=/^(.+)（第(\d+)次）$/;
function repMerge(dur){ if(!dur)return dur; var o={}; Object.keys(dur).forEach(function(k){ var m=k.match(REP_RE), b=m?m[1]:k; o[b]=(o[b]||0)+dur[k]; }); return o; }
function newCellStats(slot,date,steps,mode,late,asWed,adj){ var dr={steps:steps||[],mode:mode||''}; if(adj)dr.adj=adj; if(late)dr.late=true; if(asWed)dr.asWed=true; var sc=E.cellScore(ST,slot,date,dr,true), dur={}, tags=[], tmin={};
  (steps||[]).forEach(function(st){ var dd=E.durOf(st); if(dd!=null)dur[st.k]=(dur[st.k]||0)+dd; });
  sc.per.forEach(function(x){ if(x.r.over&&x.r.dur!=null){ tags.push(x.def.k); tmin[x.def.k]=x.r.dur-x.r.ref; } });
  return {score:sc,dur:dur,tags:tags,tmin:tmin}; }
function newFull(slot,date){ return E.cellScore(ST,slot,date,{steps:[],mode:'在家'},true).full; }
function setLedger(x){ return x.book==='old'?'old':((x.sat||x.date)>=NLS?'new':'old'); }
function bookOf(s,st){ return (s&&s.isNew&&M&&M.keepOpen&&st&&st.book==='old')?'old':(s&&s.isNew?'new':'old'); }
function itemInfo(name){ var it=libItems().filter(function(q){return q.name===name})[0]; if(it){ var pr=ST.prices[it.tier]; return {name:name,n:pr?pr.price:null,icon:pr?pr.icon:'',lib:it}; }
  var op=ST.oldPrices.filter(function(q){return q.name===name})[0]; if(op)return {name:name,n:op.n,icon:op.icon,old:op}; return null; }
function libItems(){ return (LIB&&LIB.state&&LIB.state.items||[]).map(function(it){ var p=(UI.libPend||{})[it.id]; return p?Object.assign({},it,p):it; }).concat((UI.libAdd||[])); }
function shelfItems(){ return libItems().filter(function(it){ return it.onShelf&&it.status!=='刪除'&&it.status!=='已兌換'; }); }

function model(){
  var t=nowTP(), today=t.date;
  var stars=[], sets=[], bonuses=[], off={}, exempt={}, cx=[], ground=[];
  S.holidays.forEach(function(h){ if(/國定假日/.test(h.description||''))off[evDate(h)]=h.summary||'國定假日'; });
  OFFD=off;
  S.events.forEach(function(ev){ var d=evDate(ev), m;
    if((m=ev.summary.match(STAR_RE))){ var sl0=m[1].toUpperCase(), p=parseNote(ev.description,sl0,d);
      var o={id:ev.id,date:d,slot:sl0,n:+m[2],url:ev.htmlLink,desc:ev.description,tags:p.tags,tmin:p.tmin,time:p.time,situ:p.situ,note:p.note,obs:p.obs,obsL:p.obsL,legacy:p.legacy.join('\n'),flow:p.flow,isNew:p.isNew,nsteps:p.nsteps,late:!!p.late,pickMs:p.pickMs}; if(p.asWed)o.asWed=true; if(p.adj)o.adj=p.adj;
      if(p.isNew){ var ns=newCellStats(sl0,d,p.nsteps,p.time.mode,p.late,p.asWed,p.adj); o.score=ns.score; o.full=ns.score.full; o.dur=ns.dur; o.tags=ns.tags; o.tmin=ns.tmin; o.ev=null; }
      else { o.ev=timeEval(sl0,d,p.time); o.full=ST.old.slotFull; o.dur=p.flow?repMerge(flowDur(p.flow,sl0,d,p.time.mode)):null; }
      o.over=o.n>o.full; o.rn=Math.min(o.n,o.full);
      stars.push(o); }
    else if((m=ev.summary.match(EXEMPT_RE))){ var sl=m[1]?m[1].toUpperCase():''; var why=m[2].trim()||'免登'; (sl?[sl]:['M','N']).forEach(function(z){ exempt[d+'|'+z]={id:ev.id,reason:why,url:ev.htmlLink,whole:!sl}; }); }
    else if((m=ev.summary.match(GD_RE))){ ground.push({id:ev.id,date:d,end:groundEnd(d),reason:(m[1]||'').trim(),url:ev.htmlLink}); }
    else if((m=ev.summary.match(CX_RE))){ cx.push({id:ev.id,date:d,n:+m[1],name:m[2].trim(),url:ev.htmlLink,at:evAt(ev)}); }
    else if((m=ev.summary.match(BONUS_RE))){ bonuses.push({id:ev.id,date:d,n:+m[1],name:m[2].trim()||'補回',url:ev.htmlLink}); }
    else if((m=ev.summary.match(SET_RE))){ var rest=m[2].trim(); var bm=rest.match(BONUS_TAG); var q=bm?(bm[1]?+bm[1]:+m[1]):0; rest=rest.replace(BONUS_TAG,'').trim(); var items=rest?rest.split(/[＋+]/).map(function(x){return x.trim()}).filter(Boolean):[];
      var p2=parseNote(ev.description), sm=String(ev.description||'').match(/所屬週六\s*(\d{4}-\d{2}-\d{2})/);
      sets.push({id:ev.id,at:evAt(ev),book:/帳本：舊星/.test(ev.description||'')?'old':'',date:d,sat:sm?sm[1]:'',q:q,bonus:q>0,r:+m[1],items:items,delay:/延後/.test(rest),save:/儲存/.test(rest),url:ev.htmlLink,note:p2.note,obs:p2.obs}); } });
  var byKey={}; stars.forEach(function(s){ var k=s.date+'|'+s.slot; if(!byKey[k])byKey[k]=s; });
  /* v13.3.0 C+（L.cx）跟一般星數一樣入帳；同一天的 C+ 與結算照建立先後排（一般格的星數照舊排最前）；inclX＝until 當天的 C+ 也算（算結算當下可用用） */
  function sim(L,mk,carryIn,until,inclX){ var ev=[];
    L.stars.forEach(function(s){ if(s.date.slice(0,7)===mk&&(!until||s.date<until))ev.push({d:s.date,t:0,v:s.n,o:-Infinity}); });
    (L.cx||[]).forEach(function(c){ if(c.date.slice(0,7)===mk&&(!until||c.date<until||(inclX&&c.date===until)))ev.push({d:c.date,t:0,v:c.n,o:atKey(c.at)}); });
    L.sets.forEach(function(x){ if(x.date.slice(0,7)===mk&&(!until||x.date<until))ev.push({d:x.date,t:1,x:x,o:atKey(x.at)}); });
    ev.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:a.o<b.o?-1:a.o>b.o?1:a.t-b.t});
    var bal=0,carry=carryIn,open=carryIn>0,used=0,expired=0,earned=0,red=0,kept=false;
    if(L.keepFrom&&mk>=L.keepFrom){ bal=carryIn; carry=0; open=false; kept=carryIn>0; }
    ev.forEach(function(e){ if(!e.t){bal+=e.v;earned+=e.v;return;}
      var x=e.x; x.avail=bal+(open?carry:0); var rm=x.r-(x.q||0); var use=open?Math.min(carry,rm):0; carry-=use; used+=use; bal-=(rm-use); red+=rm; x.firstUse=open;
      if(open&&!x.delay){ expired=carry; carry=0; open=false; } x.after=bal+(open?carry:0); });
    return {kept:kept,earned:earned,carryIn:carryIn,used:used,expired:expired,open:open,carryLeft:open?carry:0,redeemed:red,remain:bal+(open?carry:0),bal:bal}; }
  function bonusOf(list,setsL){ var bTotal=list.reduce(function(n,b){return n+b.n},0), bUsed=0; setsL.filter(function(x){return x.q>0}).sort(function(a,b){return a.date<b.date?-1:1}).forEach(function(x){ x.bAvail=bTotal-bUsed; bUsed+=x.q; x.bAfter=bTotal-bUsed; });
    return {list:list,total:bTotal,used:bUsed,left:Math.max(0,bTotal-bUsed),state:!bTotal?'':!bUsed?'待處理':bUsed>=bTotal?'已兌換完':'部分兌換'}; }
  function ledger(name,startMk,endMk,carry0,stL,seL,boL,until,keepFrom,cxL){ var L={name:name,stars:stL,sets:seL,cx:cxL||[],months:{},bonus:bonusOf(boL,seL),keepFrom:keepFrom||''}, carry=carry0, mk=startMk;
    while(mk<=endMk){ var r=sim(L,mk,carry,until); L.months[mk]=r; carry=Math.max(0,r.remain); mk=nextMonth(mk); }
    L.last=L.months[endMk]||null; L.lastMk=endMk;
    L.availAt=function(d){ var k=d.slice(0,7); var ci=L.months[k]?L.months[k].carryIn:0; var r=sim(L,k,ci,d,true); return {avail:r.bal+(r.open?r.carryLeft:0),carryOpen:r.open,carryLeft:r.carryLeft,bal:r.bal}; };
    return L; }
  var cur=today.slice(0,7), nlsMk=NLS.slice(0,7), OLDU=ST.oldLedgerUntil||'', keep=!!OLDU&&today>=NLS, untilMk=OLDU.slice(0,7), oldEnd=today<NLS?cur:(keep?(cur<untilMk?cur:untilMk):addDays(NLS,-1).slice(0,7));
  var OLDL=ledger('old',SINCE.slice(0,7),oldEnd,0,stars.filter(function(s){return s.date<NLS}),sets.filter(function(x){return setLedger(x)==='old'}),bonuses.filter(function(b){return b.date<NLS}),keep?null:NLS,OLDU?nlsMk:'',cx.filter(function(c){return c.date<NLS}));
  var oldRemain=OLDL.last?OLDL.last.remain+OLDL.bonus.left:0;
  var NEWL=today>=NLS?ledger('new',nlsMk,cur,Math.max(0,Math.round(oldRemain*ST.oldLedgerCarry)),stars.filter(function(s){return s.date>=NLS}),sets.filter(function(x){return setLedger(x)==='new'}),bonuses.filter(function(b){return b.date>=NLS}),null,nlsMk,cx.filter(function(c){return c.date>=NLS})):null; /* v13.6.1 新帳本帶 keepFrom＝起算月份：上月剩餘併入本月、不歸零（同 ../star/app.js v12.15.1） */
  var oldLeft=OLDL.last?OLDL.last.remain+OLDL.bonus.left:0, keepOpen=keep&&today<=OLDU&&oldLeft>0;
  var LG=NEWL||OLDL;
  function ledgerFor(d){ return d>=NLS&&NEWL?NEWL:OLDL; }
  function due(d,slot){ var w=wd(d); if(REHEARSAL[d])return false; if(w===0||w===6)return false; if(off[d])return false; if(d<SINCE)return false; if(d>today)return false; if(d===today&&t.hm<DUE[slot])return false; return true; }
  var regDays=[]; for(var i=0;i<14;i++){ var dd=addDays(today,-i); if(dd<SINCE)break; var w=wd(dd); if((w===0||w===6)&&!REHEARSAL[dd])continue; regDays.push({date:dd,w:w,off:REHEARSAL[dd]?'':(off[dd]||''),rehearsal:!!REHEARSAL[dd],dueM:due(dd,'M'),dueN:due(dd,'N'),M:byKey[dd+'|M']||null,N:byKey[dd+'|N']||null,exM:exempt[dd+'|M']||null,exN:exempt[dd+'|N']||null}); }
  /* 新管理端：紀錄頁兩週表（含週末） */
  var days14=[]; for(var i2=0;i2<14;i2++){ var d2=addDays(today,-i2); if(d2<SINCE)break; var w2=wd(d2); days14.push({date:d2,w:w2,weekend:(w2===0||w2===6)&&!REHEARSAL[d2],off:REHEARSAL[d2]?'':(off[d2]||''),rehearsal:!!REHEARSAL[d2],dueM:due(d2,'M'),dueN:due(d2,'N'),M:byKey[d2+'|M']||null,N:byKey[d2+'|N']||null,exM:exempt[d2+'|M']||null,exN:exempt[d2+'|N']||null}); }
  var miss=0; regDays.forEach(function(x){ if(x.dueM&&!x.M&&!x.exM)miss++; if(x.dueN&&!x.N&&!x.exN)miss++; });
  var sats=[], first=ST.firstSettle, nextSat=addDays(today,(6-wd(today)+7)%7);
  for(var s=nextSat;s>=first;s=addDays(s,-7)){ var wk=0, wm=0, wn=0; for(var j=0;j<=6;j++){ var day=addDays(s,-j); /* v14.6.0 週日到週六，和「本週拿到的星」同一個範圍（原本只加週一到週五） */ var a=byKey[day+'|M'], b=byKey[day+'|N']; if(a){wk+=a.n;wm+=a.n} if(b){wk+=b.n;wn+=b.n} }
    var ws=winStart(s,off), nws=winStart(addDays(s,7),off); var rec=sets.filter(function(x){return x.sat?x.sat===s:(x.date>=ws&&x.date<nws)}); var firstOfMonth=s.slice(8,10)<='07';
    /* v13.3.0 這一週的 C+：還沒結算全部算進本週；已結算只算結算之前建立的（之後建立的只進可用，下次結算才用得到） */
    var setAt=rec.length?Math.min.apply(null,rec.map(function(x){return atKey(x.at)})):null, wx=0;
    cx.forEach(function(c){ if(c.date>=ws&&c.date<nws&&(setAt==null||atKey(c.at)<setAt))wx+=c.n; }); wk+=wx;
    var opts=[]; for(var od=ws;od<nws&&od<=today;od=addDays(od,1))opts.push(od);
    sats.push({date:s,ws:ws,nws:nws,opts:opts,defDate:opts.indexOf(today)>=0&&today<=s?today:(opts.indexOf(s)>=0?s:opts[opts.length-1]),week:wk,wx:wx,wm:wm,wn:wn,rec:rec,future:today<ws,firstOfMonth:firstOfMonth,isNew:s>=NLS}); }
  return {cx:cx,ground:ground,exempt:exempt,bonus:LG.bonus,stepStat:stepStats(stars,null,true),today:today,hm:t.hm,stars:stars,sets:sets,byKey:byKey,months:LG.months,cur:cur,regDays:regDays,days14:days14,miss:miss,sats:sats,off:off,
    OLDL:OLDL,NEWL:NEWL,LG:LG,ledgerFor:ledgerFor,keep:keep,keepOpen:keepOpen,oldLeft:oldLeft,oldUntil:OLDU,availAt:function(d,sat,book){ return (book==='old'?OLDL:ledgerFor(sat||d)).availAt(d); },bonusFor:function(sat,book){ return (book==='old'?OLDL:ledgerFor(sat)).bonus; }};
}
function obsSteps(s){ var r={n:0,yes:0,no:0,bz:0}; if(s.isNew){ (s.nsteps||[]).forEach(function(st){ var d=E.defOf(ST,s.slot,st.k,s.date); if(!d||(d.kind!=='timed')||!(st.s&&st.e))return; r.n++; if(st.came==='no')r.no++; else r.yes++; if(st.busy)r.bz++; }); return r; }
  (s.flow||[]).forEach(function(f){ if(f.call===true){r.n++;r.yes++;} else if(f.call===false){r.n++;r.no++;} if(f.busy)r.bz++; }); return r; }
function ledgerNow(L){ return L.months[L.lastMk]||{earned:0,carryIn:0,used:0,expired:0,open:false,carryLeft:0,redeemed:0,remain:0}; }

/* ---------- 舊制格（生效日前）：草稿與送出，寫法照舊 ---------- */
function curFD(key){ key=key||UI.fkey; var d=fdGet(key)||fdFromStar(M.byKey[key]); d.mn=d.mn||{}; d.who=d.who||{}; d.call=d.call||{}; d.bz=d.bz||{}; d.obs=d.obs||{}; d.sn=d.sn||{}; d.st=d.st||{}; d.tags=d.tags||[]; d.tmin=d.tmin||{}; d.situ=d.situ||[]; d.sugOff=d.sugOff||{}; return d; }
function saveFD(d,key){ d.from='local'; fdSet(key||UI.fkey,d); }
function flowFinal(slot,date,d,stat,fill){ var arr=flowArr(slot,date,d,fill), C=flowCalc(slot,date,arr,d.mode,d.order), ovs=overList(slot,C.dur,stat), sk={}; ovs.forEach(function(o){sk[o.k]=1});
  var keepOld=d.tags.filter(function(k){ return !sk[k]&&C.dur[k]==null; }), tags=[], tmin={};
  keepOld.forEach(function(k){ if(!d.sugOff[k]){ tags.push(k); if(d.tmin[k])tmin[k]=d.tmin[k]; } });
  ovs.forEach(function(o){ if(!d.sugOff[o.k]){ tags.push(o.k); tmin[o.k]=o.over; } });
  return {arr:arr,C:C,dur:C.dur,ovs:ovs,keepOld:keepOld,st:{tags:tags,tmin:tmin,situ:d.situ.slice(),note:noteJoin(d,arr),obs:obsFinal(slot,d,d.st[R_OLD.story]==='略'),time:(function(){ var tm=flowTime(slot,date,arr,d.mode); if(slot==='M'&&wd(date)===3&&C.dur[WEDK]!=null)tm.hwMin=C.dur[WEDK]; return tm; })(),flow:arr}}; }
function obsFinal(slot,d,noStory){ var o=d.obs||{}, r={}; if(slot==='M'){ if(o.wake)r.wake=o.wake; else if(o.selfWake||o.wakeBy==='self')r.wakeBy='self'; else if(o.wakeBy==='call')r.wakeBy='call'; if(o.mood)r.mood=o.mood; if(o.moodNote&&o.moodNote.trim())r.moodNote=o.moodNote.trim(); } else if(noStory&&o.react&&o.react.trim())r.react=o.react.trim(); return r; }
function noteJoin(d,arr){ var a=[]; if(d.note&&d.note.trim())a.push(d.note.trim()); var sn=d.sn||{}, ks=(arr||[]).map(function(f){return f.k}); Object.keys(sn).sort(function(x,y){return ks.indexOf(x)-ks.indexOf(y)}).forEach(function(k){ if(sn[k]&&sn[k].trim())a.push(k+'：'+sn[k].trim().replace(/[\n；]+/g,' ')); }); return a.join('；'); }
/* v14.2.0 當天選的離家時刻在 11 點以後：早上那格到 12 點多都還算進行中 */
function liveNow(date,slot,d){ var t=nowTP(), h=+t.hm.slice(0,2); if(date!==t.date)return false; return HOURS[slot].indexOf(h)>=0||(slot==='M'&&h===12&&!!d&&!!d.adj&&/^1[12]:/.test(d.adj.leave||'')); }
function refPlain(slot,date,tm){ var r=timeEval(slot,date,tm); if(!r)return null; var why, dl=r.ded&&r.ded.sum?r.ded.list.join('、'):'';
  if(slot==='N')why=R_OLD.arrive+' '+tm.arrive+'，做完 '+tm.done+'，用了 '+r.used+' 分（'+(tm.mode||'在家')+(dl?'標準 '+r.base+' 分，扣掉沒做的'+dl+'，改成 '+r.target+' 分':'目標 '+r.target+' 分')+(r.over>0?'，超過 '+r.over+' 分':'，沒超過')+'）';
  else { var lines=dl?'，'+dl.replace(/ \d+/g,'')+'沒做，3 顆線改 '+r.l3+'、2 顆線改 '+r.l2:'（'+ST.old.line3+' 前 3 顆、'+ST.old.line2+' 前 2 顆）';
    if(r.judge)why='準備好 '+tm.ready+'，扣掉'+HWL+' '+r.hwm+' 分'+(tm.hwMin==null?'（沒做以 0 分計）':'')+'，算 '+r.judge+lines;
    else why=(tm.ready||tm.out)+' 準備好'+lines; }
  return {stars:r.stars,why:why}; }
/* 舊制格的動作（a＝動作、k＝步驟、v＝值），對應現行管理室舊制面板的 frec／fnow／fskipset／fstory／fundo／fagain／fmin／fsitu／fsug／fpickn／fmode／fwakeby／fmood 等 */
function oldAct(key,a,k,v){ var fx=curFD(key), kp=key.split('|'), date=kp[0], slot=kp[1];
  var isD=function(q){ var w=fx.st[q]; return w==='略'||w==='聽'||(w&&w!=='忘')||fx.mn[q]!=null; };
  var place=function(q){ if(ANCHOR[q]||AFTER[q])return; var op=fdOrder(slot,date,fx), anc=op.filter(function(z){return ANCHOR[z]}), tail=op.filter(function(z){return LAST[z]}), rest=op.filter(function(z){return !ANCHOR[z]&&!LAST[z]&&z!==q}), last=-1; rest.forEach(function(z,i){ if(isD(z)&&!AFTER[z])last=i; }); var fa=rest.findIndex(function(z){return AFTER[z]}); if(fa>=0&&last+1>fa)last=fa-1; rest.splice(last+1,0,q); fx.order=anc.concat(rest,tail); };
  if(a==='time'){ if(v){ place(k); fx.st[k]=v; } else delete fx.st[k]; }
  else if(a==='now'){ place(k); fx.st[k]=nowTP().hm; }
  else if(a==='skip'){ fx.st[k]='略'; delete fx.mn[k]; delete fx.call[k]; delete fx.bz[k]; }
  else if(a==='heard'){ fx.st[k]=v?'聽':'略'; delete fx.mn[k]; }
  else if(a==='undo'){ if(fx.sn)delete fx.sn[k]; delete fx.st[k]; delete fx.mn[k]; delete fx.call[k]; delete fx.bz[k]; delete fx.who[k]; if(STORY[k]&&fx.obs)delete fx.obs.react; }
  else if(a==='again'){ var bm=k.match(REP_RE), base=bm?bm[1]:k, nn=2; while(fx.st[base+'（第'+nn+'次）']!=null||fx.mn[base+'（第'+nn+'次）']!=null)nn++; var nk=base+'（第'+nn+'次）'; fx.st[nk]=v||nowTP().hm; place(nk); }
  else if(a==='min'){ if(v===''||v==null)delete fx.mn[k]; else fx.mn[k]=+v; }
  else if(a==='busy'){ if(fx.bz[k])delete fx.bz[k]; else fx.bz[k]=true; }
  else if(a==='snote'){ if(String(v||'').trim())fx.sn[k]=v; else delete fx.sn[k]; }
  else if(a==='situ'){ var si=fx.situ.indexOf(v); if(si>=0)fx.situ.splice(si,1); else fx.situ.push(v); }
  else if(a==='sug'){ if(fx.sugOff[k])delete fx.sugOff[k]; else fx.sugOff[k]=1; }
  else if(a==='pickn')fx.n=+v;
  else if(a==='mode')fx.mode=v;
  else if(a==='note')fx.note=v;
  else if(a==='react')fx.obs.react=v;
  else if(a==='mood'){ fx.obs.mood=fx.obs.mood===v?'':v; if(!fx.obs.mood)delete fx.obs.mood; }
  else if(a==='moodn')fx.obs.moodNote=v;
  else if(a==='wakeby'){ if(v==='self'){ fx.obs.selfWake=true; fx.obs.wakeBy='self'; } else { delete fx.obs.wake; delete fx.obs.selfWake; fx.obs.wakeBy='call'; } }
  else if(a==='wake'){ fx.obs.wake=v; fx.obs.selfWake=true; fx.obs.wakeBy='self'; }
  saveFD(fx,key); return fx; }
function oldCtx(key){ var kp=key.split('|'), date=kp[0], slot=kp[1], d=curFD(key), stat=stepStats(M.stars,date,true), F=flowFinal(slot,date,d,stat), ref=refPlain(slot,date,F.st.time);
  var defs={}; flowSteps(slot,date,d.mode).forEach(function(o){defs[o.k]=o});
  return {key:key,date:date,slot:slot,d:d,F:F,ref:ref,ord:fdOrder(slot,date,d),defs:defs,s:M.byKey[key]||null,local:!!fdGet(key)}; }
async function writeFlow(key){ var date=key.split('|')[0], slot=key.split('|')[1], d=curFD(key); var F=flowFinal(slot,date,d,stepStats(M.stars,date,true),true);
  var s=M.byKey[key], ref=timeEval(slot,date,F.st.time), n=d.n!=null?d.n:ref?ref.stars:null;
  if(!s&&n==null){ H.status('先選星數再送出',true); return false; }
  var saved=JSON.parse(JSON.stringify(d)), lines=noteLines(F.st,slot);
  return writeCell(key,s?s.n:n,lines,saved,false); }

/* ---------- 新制每步給星（同現行管理室的新制面板邏輯） ---------- */
function skey(st){ return st.k+'|'+E.repOf(st); }
/* 新管理端：新寫入的步驟一律「來叫」、不記陪伴者 */
function newStep(k,rep){ return {k:k,rep:rep||1,s:null,e:null,came:'yes',redo:false,busy:false,who:null,'var':null,st:null,starsOverride:null,note:''}; }
function ndFromStar(s){ var d={sys:12,steps:s&&s.nsteps?JSON.parse(JSON.stringify(s.nsteps)):[],mode:(s&&s.time.mode)||'在家',whoDef:null,obs:Object.assign({},(s&&s.obsL)||{}),situ:s?s.situ.slice():[],note:s?s.note||'':'',from:'event'};
  if(s&&s.late)d.late=true; if(s&&s.pickMs!=null)d.pickFix=s.pickMs; if(s&&s.asWed)d.asWed=true; if(s&&s.adj)d.adj=JSON.parse(JSON.stringify(s.adj)); /* v14.2.0 */ return d; }
function wedFlag(key){ var kp=fkParts(key), w=RUN.wedNext; return !kp.isTry&&kp.slot==='M'&&wd(kp.date)!==3&&!!w&&w.date===kp.date&&!!w.on; }
function curND(key){ key=key||UI.fkey; var d=fdGet(key); if(!d||d.sys!==12)d=ndFromStar(fkParts(key).isTry?null:M.byKey[key]); if(fkParts(key).isTry){ d['try']=true; if(d.asWed==null)d.asWed=!!UI.tryWed; }
  else if(d.asWed==null&&!M.byKey[key]&&wedFlag(key))d.asWed=true; d.steps=d.steps||[]; d.obs=d.obs||{}; d.situ=d.situ||[]; d.mode=d.mode||'在家'; return d; }
function saveND(d,now){ d.from='local'; fdSet(UI.fkey,d,now); H.render(); }
function findSt(d,sk){ for(var i=0;i<d.steps.length;i++)if(skey(d.steps[i])===sk)return d.steps[i]; return null; }
/* 新管理端：這一格選了「另一版參考時間」（草稿 refVar），新建的步驟跟著帶 */
function ensureSt(d,k,rep){ var st=findSt(d,k+'|'+(rep||1)); if(!st){ st=newStep(k,rep); var kp=fkParts(UI.fkey), df=E.defOf(ST,kp.slot,k,kp.date); if(d.refVar==='alt'&&df&&df.refAlt!=null)st['var']='alt'; d.steps.push(st); } return st; }
function kindOf(x,k){ var df=E.defOf(ST,x.slot,k,x.date,x.d); return df?df.kind:''; }
function runningOf(d,x){ for(var i=0;i<d.steps.length;i++){ var st=d.steps[i], kd=kindOf(x,st.k); if((kd==='timed'||kd==='untimed')&&st.s&&!st.e&&!st.st&&!st.hold)return st; } return null; }
function waitingOf(d,x){ for(var i=0;i<d.steps.length;i++){ var st=d.steps[i]; if(kindOf(x,st.k)==='wait'&&st.s&&!st.e&&!st.st)return st; } return null; }
function isDl(x,k){ var df=E.defOf(ST,x.slot,k,x.date,x.d); return !!(df&&(df.deadline||df.countdown!=null)); } /* v14.10.0 倒數型跟截止型一樣讓路 */
function askRun(d,x,sk){ var ru=runningOf(d,x); return ru&&skey(ru)!==sk&&!isDl(x,ru.k)?ru:null; }
function autoYield(x,d,df,t0){ d.steps.forEach(function(q){ var qd=E.defOf(ST,x.slot,q.k,x.date,x.d); if(!qd||q.k===df.k||!q.s||q.e||q.st)return;
  if(qd.kind==='wait'&&(E.endsOn(qd,d)?qd.endsOn===df.k:(df.kind==='timed'||df.deadline))){ q.e=nowTP(t0).hm; q.eAt=t0; clearRunIf(x,q); }
  else if((qd.deadline||qd.countdown!=null)&&!q.hold){ if(q.pausedAt)nResume(x,q); q.hold=t0; clearRunIf(x,q); } }); }
function markOf(d,x){ var m=0, busy=false; d.steps.forEach(function(q){ var qd=E.defOf(ST,x.slot,q.k,x.date,x.d); if(!qd)return;
  [q.mAt,q.eAt,q.hold].forEach(function(v){ if(v&&+v>m)m=+v; }); E.segsOf(q).forEach(function(g){ if(g.eAt&&+g.eAt>m)m=+g.eAt; });
  if(q.s&&!q.e&&!q.st&&(qd.kind==='wait'||(qd.deadline&&!q.hold)))busy=true; }); return busy?null:(m||null); }
function pickMsOf(x,d,k,t0){ if(!x.live)return null; var b=markOf(d,x); if(!b||b>t0)return null; var at=(UI.kidPick===k&&UI.kidPickAt&&UI.kidPickAt>b&&UI.kidPickAt<=t0)?UI.kidPickAt:t0; return Math.max(0,at-b); }
function pickTotal(d){ var n=0, any=false; (d.steps||[]).forEach(function(q){ if(q.pkMs!=null){ any=true; n+=+q.pkMs||0; } }); return any?n:(d.pickFix!=null?+d.pickFix:null); }
function pickText(ms){ var t=Math.round(ms/1000); return Math.floor(t/60)+'分'+(t%60)+'秒'; }
function segNet(st){ return E.segsOf(st).reduce(function(n,g){ var dd=(g.sAt!=null&&g.eAt!=null)?(+g.eAt-+g.sAt):(((hm2m(g.e)-hm2m(g.s))+1440)%1440)*60000; return n+Math.max(0,dd-(+g.pms||0)); },0); }
function segPms(st){ return E.segsOf(st).reduce(function(n,g){ return n+(+g.pms||0); },0); }
function runPms(st){ return Math.max(0,(+st.pausedMs||0)-segPms(st)); }
function rangeText(st){ return E.segsOf(st).map(function(g){ return g.s+'–'+g.e+'＋'; }).join('')+st.s+'–'+st.e; }
function dlRun(x,st){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt).toISOString(),ref:null,untimed:true,paused:false,pausedAt:null,pausedMs:0,reason:'',dl:{stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}}; if(x.isTry)r['try']=true; return r; }
function waitRun(x,st){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt).toISOString(),ref:null,untimed:true,wait:true,paused:false,pausedAt:null,pausedMs:0,reason:''}; if(x.isTry)r['try']=true; return r; }
function isRecorded(st){ if(!st)return false; return !!(st.s||st.e||st.st||st.heard); }
function nowIso(){ return new Date().toISOString(); }
function fkParts(k){ var p=String(k||'').split('|'); return p[0]==='try'?{date:p[1],slot:p[2],isTry:true}:{date:p[0],slot:p[1],isTry:false}; }
function nctx(key){ key=key||UI.fkey; var kp=fkParts(key), date=kp.date, slot=kp.slot, d=curND(key), sc=E.cellScore(ST,slot,date,d,false), scF=E.cellScore(ST,slot,date,d,true);
  return {key:key,date:date,slot:slot,isTry:kp.isTry,s:kp.isTry?null:M.byKey[key],d:d,sc:sc,scF:scF,defs:E.daySteps(ST,slot,date,d.mode,d.asWed,d),live:kp.isTry?true:liveNow(date,slot,d)&&key===liveKey()&&UI.pageKey!==key,local:!!fdGet(key)}; }
var UNDO_MS=10000;
function checksOf(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); return x.live&&df&&df.checks&&df.checks.length&&E.repOf(st)<2?df.checks:[]; }
function checksOk(x,st){ var c=checksOf(x,st); return !c.length||(st.chk||[]).length>=c.length&&c.every(function(_,i){ return (st.chk||[]).indexOf(i)>=0; }); }
function runOfSt(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt-segNet(st)).toISOString(),ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:runPms(st),reason:'',kpd:(st.kpd||[]).slice()}; if(df.deadline)r.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)r['try']=true; return r; }
function canUnfin(x,st){ var ru=runningOf(x.d,x); return x.live&&!!st&&!!st.e&&!!st.sAt&&!st.st&&(!ru||ru===st); }
/* 剛完成的提示條（10 秒撤銷） */
function setFlash(text,sk,stars){ (UI.nflash=UI.nflash||{})[UI.fkey]={text:text,sk:sk||null,stars:stars,at:Date.now()}; }
var MV=ST.move||{waitSec:30,warnSec:15,leadSec:8}, MV_GRACE=4000;
function mvPending(st){ return !!(st&&st.mv&&!st.e&&!st.st&&(!st.sAt||Date.now()<+st.sAt)); }
/* v14.8.0 做到一半不做了：還沒做完的步驟（含計時中、暫停、待命；等候、故事、起點終點不算；晚歸只看晚歸也要做的，已經開始的照列） */
function restOf(x){ var d=x.d, out=[];
  x.defs.forEach(function(df){ if(df.kind!=='timed'&&df.kind!=='untimed')return; var st=findSt(d,df.k+'|1'); if(st&&(st.e||st.st))return; var on=!!(st&&(st.s||st.hold||st.mv)); if(d.late&&!df.late&&!on)return; out.push({k:df.k,rep:1,on:on}); });
  d.steps.forEach(function(st){ var kd=kindOf(x,st.k); if(E.repOf(st)>1&&(kd==='timed'||kd==='untimed')&&(st.s||st.mv)&&!st.e&&!st.st)out.push({k:st.k,rep:E.repOf(st),on:true}); });
  return out; }
function standbyOf(d){ for(var i=0;i<d.steps.length;i++){ var q=d.steps[i]; if(q.mv&&!q.s&&!q.e&&!q.st)return q; } return null; }
function mvAuto(st){ return +st.mv.at+MV.waitSec*1000; }
function mvRun(x,st,df){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:st.sAt?new Date(+st.sAt).toISOString():null,ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:0,reason:'',mv:{at:+st.mv.at,go:st.mv.go||null}};
  if(df.deadline)r.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)r['try']=true; return r; }
function mvCancel(x,d,st){ delete st.mv; clearRunIf(x,st); if(!isRecorded(st)&&!st.note){ var i=d.steps.indexOf(st); if(i>=0)d.steps.splice(i,1); } }
function mvDrop(x,d,sk){ d.steps.slice().forEach(function(q){ if(q.mv&&!q.s&&!q.e&&!q.st&&skey(q)!==sk)mvCancel(x,d,q); }); }
function nMoveWait(x,d,k,rep){ mvDrop(x,d,k+'|'+(rep||1)); var st=ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); var df=E.defOf(ST,x.slot,k,x.date,x.d), t0=Date.now(); unfix(st);
  var pk=pickMsOf(x,d,k,t0); autoYield(x,d,df,t0);
  st.s=null; delete st.sAt; st.e=null; delete st.eAt; st.st=null; st.pausedMs=0; st.pausedAt=null; st.reasons=[]; delete st.segs; delete st.hold; if(pk!=null)st.pkMs=pk; else delete st.pkMs; d.lastStartAt=t0; UI.kidPick=null; UI.kidPickAt=null;
  st.mv={at:t0,go:null}; RUN.running=mvRun(x,st,df); }
function mvApply(x,d,st,go,src){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d), start=go+MV.leadSec*1000; st.mv=Object.assign({},st.mv,{go:go,src:src}); st.sAt=start; st.s=nowTP(start).hm;
  if(!RUN.running||isRunOf(x,st))RUN.running=mvRun(x,st,df); }
function startStep(x,d,k,rep){ var df=E.defOf(ST,x.slot,k,x.date,x.d); if(df&&df.move&&x.live&&(df.kind==='timed'||df.kind==='untimed'))nMoveWait(x,d,k,rep); else nDoStart(x,d,k,rep); }
function nDoStart(x,d,k,rep){ mvDrop(x,d,''); var st=ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); var df=E.defOf(ST,x.slot,k,x.date,x.d); unfix(st); delete st.mv;
  var t0=Date.now(), pk=df.kind==='wait'?null:pickMsOf(x,d,k,t0);
  if(df.kind!=='wait')autoYield(x,d,df,t0);
  st.s=nowTP(t0).hm; st.sAt=t0; st.e=null; delete st.eAt; st.st=null; st.pausedMs=0; st.pausedAt=null; st.reasons=[]; delete st.segs; delete st.hold; if(pk!=null)st.pkMs=pk; else delete st.pkMs; d.lastStartAt=Date.now(); UI.kidPick=null; UI.kidPickAt=null;
  if(df.kind==='wait'){ if(!runningOf(d,x))RUN.running=waitRun(x,st); return; }
  RUN.running={date:x.date,slot:x.slot,k:k,rep:rep||1,s:nowIso(),ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:0,reason:''}; if(df.deadline)RUN.running.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)RUN.running['try']=true; }
function nPause(x,st,reason){ st.pausedAt=Date.now(); st.reasons=st.reasons||[]; if(st.reasons.indexOf(reason)<0)st.reasons.push(reason); st.pzReason=reason; if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=st.pausedAt; RUN.running.pausedMs=runPms(st); RUN.running.reason=reason; } }
/* v14.11.0 at＝繼續的時刻（會問一句的暫停到期時帶到期那一刻；沒給＝現在）；一併清掉「繼續暫停」的記號 kpx */
function nResume(x,st,at){ if(!st.pausedAt)return; st.pausedMs=(+st.pausedMs||0)+Math.max(0,(at||Date.now())-st.pausedAt); st.pausedAt=null; st.pzReason=''; if(st.kpo){ (st.kpd=st.kpd||[]).push(st.kpo); st.kpo=null; } delete st.kpb; delete st.kpx; if(isRunOf(x,st)){ RUN.running.paused=false; RUN.running.pausedAt=null; RUN.running.pausedMs=runPms(st); RUN.running.reason=''; RUN.running.kpo=null; RUN.running.kpd=(st.kpd||[]).slice(); delete RUN.running.kpb; delete RUN.running.kpx; } }
/* v14.11.0 會問一句的平板暫停（engine kidAsk；工單 SK-026）：這一步現在停的那一段 {id, 到期 end, 提醒 ask, a:{askMs, waitMs}}；不適用回 null */
function kpAskOf(x,st){ if(!st||!st.pausedAt||!st.kpo)return null; var reason=st.kpb&&st.kpb.id===st.kpo?st.kpb.reason:String(st.pzReason||'').replace(/^自己/,''), a=E.kidAsk(ST,x.date,reason); if(!a)return null;
  var end=E.kidEndMs(ST,x.date,{id:st.kpo,s:+st.pausedAt,reason:reason},st.kpx); return {id:st.kpo,end:end,ask:end-a.waitMs,a:a}; }
/* 大人按「繼續暫停」：從現在起再停一輪（滿幾分再問一次、再等一下） */
function nKpMore(x,st){ var ka=kpAskOf(x,st); if(!ka)return false; st.kpx={id:ka.id,until:Date.now()+ka.a.askMs+ka.a.waitMs}; if(isRunOf(x,st))RUN.running.kpx={id:st.kpx.id,until:st.kpx.until}; return true; }
function nKidPause(x,st,v){ var now=Date.now(), id='a'+now.toString(36)+Math.random().toString(36).slice(2,6);
  st.pausedAt=now; st.reasons=st.reasons||[]; if(st.reasons.indexOf(v)<0)st.reasons.push(v); st.pzReason=v; st.kpo=id;
  st.kpb={id:id,date:x.date,slot:x.slot,'try':!!x.isTry,k:st.k,rep:E.repOf(st),s:now,reason:v};
  if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=now; RUN.running.pausedMs=runPms(st); RUN.running.reason=v; RUN.running.kpo=id; RUN.running.kpb={id:id,reason:v,s:now}; } }
function kidPauseApply(x,d,kz){ var st=runningOf(d,x), cap=kz?E.kidCapMs(ST,x.date,kz.reason):0; if(!kz||!st||!cap||!st.sAt)return false;
  if(kz.date!==x.date||kz.slot!==x.slot||!!kz['try']!==!!x.isTry||kz.k!==st.k||(kz.rep||1)!==E.repOf(st)||!(kz.s>=st.sAt))return false;
  st.kpd=st.kpd||[]; if(st.kpd.indexOf(kz.id)>=0)return false;
  var now=Date.now(), dl=E.kidEndMs(ST,x.date,kz,st.kpx), end=kz.e?Math.min(kz.e,dl):(now>=dl?dl:null), why='自己'+String(kz.reason||'').replace(/[\s、]/g,''); /* v14.11.0 到期時刻照 engine kidEndMs（會問一句的暫停、大人按過繼續暫停） */
  var addWhy=function(){ st.reasons=st.reasons||[]; if(st.reasons.indexOf(why)<0)st.reasons.push(why); };
  if(!end){ if(st.kpo===kz.id)return false; if(st.pausedAt){ st.kpd.push(kz.id); return true; }
    st.pausedAt=kz.s; st.pzReason=why; st.kpo=kz.id; addWhy();
    if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=st.pausedAt; RUN.running.pausedMs=runPms(st); RUN.running.reason=why; RUN.running.kpo=kz.id; } return true; }
  if(st.kpo===kz.id&&st.pausedAt){ st.pausedMs=(+st.pausedMs||0)+Math.max(0,end-st.pausedAt); st.pausedAt=null; st.pzReason=''; st.kpo=null; delete st.kpb; delete st.kpx; }
  else if(!st.pausedAt){ st.pausedMs=(+st.pausedMs||0)+Math.max(0,end-kz.s); addWhy(); }
  st.kpd.push(kz.id);
  if(isRunOf(x,st)){ RUN.running.paused=!!st.pausedAt; RUN.running.pausedAt=st.pausedAt||null; RUN.running.pausedMs=runPms(st); if(!st.pausedAt)RUN.running.reason=''; RUN.running.kpo=st.kpo||null; RUN.running.kpd=st.kpd.slice(); if(!st.kpb)delete RUN.running.kpb; if(!st.kpx)delete RUN.running.kpx; }
  return true; }
function unfix(st){ if(st){ delete st.starsFixed; delete st.starsFixedSig; } }
/* v13.1.0：比對加上試跑旗標（試跑那格與今天的真格同日同時段，不能互相清掉或改到對方的 running） */
function runCell(x){ var r=RUN.running; return !!(r&&r.date===x.date&&r.slot===x.slot&&!!r['try']===!!x.isTry); }
function isRunOf(x,st){ return runCell(x)&&RUN.running.k===st.k&&(RUN.running.rep||1)===E.repOf(st); }
/* v14.10.0 倒數型被別的步驟暫停的那一段算暫停，接著倒數時剩下的時間不變 */
function unhold(st){ if(st.hold)st.pausedMs=(+st.pausedMs||0)+Math.max(0,Date.now()-st.hold); }
function nDoFinish(x,d,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); unfix(st); if(st.pausedAt)nResume(x,st); if(df.kind==='timed')unhold(st); delete st.hold; var t1=Date.now(); st.e=nowTP(t1).hm; st.eAt=t1; if(x.live&&st.sAt)UI.nundoF={fkey:UI.fkey,sk:skey(st),at:Date.now()};
  var r=sStars(x,df,st,false);
  if(isRunOf(x,st))RUN.running=null;
  RUN.lastDone={date:x.date,slot:x.slot,k:E.nameOf(st),stars:r.stars,at:nowIso(),rs:st.sAt?new Date(+st.sAt).toISOString():null}; if(x.isTry)RUN.lastDone['try']=true; }
function doneFlash(x,st){ var r=sStars(x,E.defOf(ST,x.slot,st.k,x.date,x.d),st,false); setFlash(E.nameOf(st),skey(st),r.stars); feed('你',E.nameOf(st)+(r.stars!=null?' ★'+r.stars:'')); }
function clearRunIf(x,st){ if(isRunOf(x,st))RUN.running=null; }
/* v13.1.0 這台正在記的那一格（live.json cur），駕駛艙照它挑格 */
function setCur(date,slot,isTry){ RUN.cur=date?{date:date,slot:slot,'try':!!isTry,at:Date.now()}:null; }
function curIs(kp){ var c=RUN.cur; return !!c&&c.date===kp.date&&c.slot===kp.slot&&!!c['try']===!!kp.isTry; }
var PAUSE_REASONS=String(ST.texts.pause_reasons||'').split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean);
var KPA_MIN=+((ST.kidPause||{}).maxMin)||0, KPA=KPA_MIN>0?((ST.kidPause||{}).reasons||[]).map(function(t){ return {t:t,v:t.replace(/[^\p{Script=Han}]/gu,'')||t}; }):null; if(KPA&&!KPA.length)KPA=null;
/* v14.1.0 「平板的暫停」說明：有的原因不限時（engine kidCapMs），不說會自動繼續 */
function kpaFree(date,v){ return E.kidCapMs(ST,date,v)===Infinity; }
function kpaAskTxt(date,v){ var a=E.kidAsk(ST,date,v); return a?'滿 '+mmTxt(a.askMs)+' 分提醒'+(a.waitMs?'，再 '+mmTxt(a.waitMs)+' 分':'')+'沒按「繼續暫停」就接著計時':''; }
function mmTxt(ms){ return String(Math.round(ms/6000)/10); }
function kpaNote(date){ var fr=KPA.filter(function(o){ return kpaFree(date,o.v); }).map(function(o){ return o.v; }), tail=(fr.length&&kpaAskTxt(date,fr[0]))||'不限時，按繼續才會繼續';
  return '平板同步顯示，'+(fr.length===KPA.length?tail:KPA_MIN+' 分後自動繼續'+(fr.length?'；'+fr.join('、')+tail:'')); }
function kpbNote(st){ return kpaFree(st.kpb.date,st.kpb.reason)?(kpaAskTxt(st.kpb.date,st.kpb.reason)||'不限時，按繼續才會繼續'):'最多 '+KPA_MIN+' 分'; }
/* 最近一行（誰幾點做了什麼） */
function feed(who,txt,at){ UI.feed={who:who,txt:txt,at:at||Date.now()}; }
/* 「現在」頁以外的地方也會用到：動作不在這一格時，暫時換到那一格 */
function withKey(key,fn){ var prev=UI.fkey; UI.fkey=key; try{ return fn(); } finally{ UI.fkey=prev; } }
/* 新制格的動作：對應現行管理室新制面板的 nClick（a＝動作、ds＝{k 'k|rep', v, i, n, f}）。需要確認時回 {ask:...}，畫面照它問。 */
/* v13.1.0：不是進行中的格（補登頁、試跑中的真格）不寫 running：動作若換了 running，退回原本的（清掉指向這一格的除外） */
function act(key,a,ds){ return withKey(key,function(){ var x0=nctx(), guard=!x0.live&&!x0.isTry, rb=guard?JSON.stringify(RUN.running):null;
  var r=act0(a,ds||{});
  if(guard&&JSON.stringify(RUN.running)!==rb&&RUN.running!=null){ RUN.running=JSON.parse(rb); }
  return r; }); }
function act0(a,ds){ var x=nctx(), d=x.d, sk=ds.k||'', st=sk?findSt(d,sk):null, pp=sk.split('|'), k=pp[0], rep=+pp[1]||1, now=false;
  if(d.submitted&&['ntrysubmit'].indexOf(a)<0)d.submitted=false;
  var afterAsk=function(act,kk,rr){ var df0=E.defOf(ST,x.slot,kk,x.date,x.d), by=E.blockedAll(ST,x.slot,x.date,d,df0).join('、'); if(by&&!(UI.afterOk||{})[UI.fkey+'|'+kk]&&!ds.force){ UI.nafter={key:UI.fkey,act:act,k:kk,rep:rr,by:by,ds:ds}; H.render(); return true; } return false; };
  if(a==='naftergo'){ var q0=UI.nafter; UI.nafter=null; if(!q0)return; (UI.afterOk=UI.afterOk||{})[UI.fkey+'|'+q0.k]=true; return act0(q0.act,Object.assign({},q0.ds,{k:q0.k+'|'+q0.rep})); }
  if(a==='nafterx'){ UI.nafter=null; H.render(); return; }
  if(a==='npausego'){ if(st&&!st.pausedAt){ nPause(x,st,ds.v); feed('你','暫停 '+E.nameOf(st)); } saveND(d,true); return; }
  if(a==='nresume'){ if(st){ nResume(x,st); feed('你','繼續 '+E.nameOf(st)); } saveND(d,true); return; }
  if(a==='nkpmore'){ if(st&&nKpMore(x,st))feed('你','繼續暫停 '+E.nameOf(st)); saveND(d,true); return; }
  if(a==='nkpause'){ if(st&&!st.pausedAt&&KPA&&x.live&&st.sAt&&!st.e){ nKidPause(x,st,ds.v); feed('你','平板暫停 '+E.nameOf(st)); } saveND(d,true); return; }
  if(a==='nswitch'){ var dfw=E.defOf(ST,x.slot,k,x.date,x.d); UI.nask=null; if(!x.live||!dfw||(dfw.kind!=='timed'&&dfw.kind!=='untimed')){ H.render(); return; } if(afterAsk('nswitch',k,rep))return;
    var rw=runningOf(d,x), was=rw?E.nameOf(rw):'', pk0=rw&&rw.pkMs!=null?rw.pkMs:null; if(rw&&skey(rw)!==k+'|'+rep){ clearRunIf(x,rw); d.steps.splice(d.steps.indexOf(rw),1); }
    nDoStart(x,d,k,rep); if(pk0!=null)findSt(d,k+'|'+rep).pkMs=pk0; if(UI.nflash)UI.nflash[UI.fkey]=null; saveND(d,true);
    H.toast('改記成「'+k+'」'+(was?'，「'+was+'」回到未做':'')); return; }
  if(a==='ntrysubmit'){ if(!x.isTry)return; d.submitted=true; if(curIs(x))setCur(null); if(runCell(x))RUN.running=null; /* v13.7.0 同正式送出 */ RUN.lastSlotDone={date:x.date,slot:x.slot,'try':true,at:nowIso(),sum:slotSummary(x,d)}; UI.trySent={key:UI.fkey,at:Date.now(),sum:RUN.lastSlotDone.sum}; saveND(d,true); return; }
  /* 起點、終點：記現在（正在進行的時段）或選時刻 */
  if(a==='nmark'){ var dfm=E.defOf(ST,x.slot,k,x.date,x.d); if(!dfm||!x.live)return; if(dfm.kind==='anchor')setCur(x.date,x.slot,x.isTry); var s0=ensureSt(d,k,1); s0.mAt=Date.now(); s0.e=nowTP(s0.mAt).hm; feed('你',k+' '+s0.e); saveND(d,false); return; }
  if(a==='nrec'){ var df=E.defOf(ST,x.slot,k,x.date,x.d); if(UI.nflash)UI.nflash[UI.fkey]=null;
    if(df.kind==='anchor'||df.kind==='point'){ var s1=ensureSt(d,k,1); if(x.live&&!s1.e){ s1.mAt=Date.now(); s1.e=nowTP(s1.mAt).hm; if(df.kind==='anchor')setCur(x.date,x.slot,x.isTry); } }
    else if(df.kind==='wait'){ if(x.live){ nDoStart(x,d,k,1); now=true; feed('你','開始 '+k); } }
    else if(df.kind==='story'){ ensureSt(d,k,1).heard=true; }
    else if(df.kind==='untimed'&&x.live){ if(afterAsk('nrec',k,1))return; var ru=askRun(d,x,k+'|1'); if(ru){ UI.nask={key:UI.fkey,k:k,rep:1,a:'nrec',ds:ds}; H.render(); return; } startStep(x,d,k,1); now=true; feed('你','開始 '+k); }
    saveND(d,now); return; }
  if(a==='nstart'){ var dfs=E.defOf(ST,x.slot,k,x.date,x.d); if(dfs&&dfs.kind!=='wait'&&afterAsk('nstart',k,rep))return; if(!x.live){ ensureSt(d,k,rep); saveND(d); return; }
    if(dfs&&dfs.kind==='wait'){ nDoStart(x,d,k,rep); feed('你','開始 '+k); saveND(d,true); return; }
    var ru2=askRun(d,x,sk); if(ru2){ UI.nask={key:UI.fkey,k:k,rep:rep,a:'nstart',ds:ds}; H.render(); return; }
    if(!curIs(x))setCur(x.date,x.slot,x.isTry); startStep(x,d,k,rep); feed('你','開始 '+k); saveND(d,true); return; }
  if(a==='nmvgo'){ if(st&&st.mv&&!st.mv.go&&!st.s&&x.live)mvApply(x,d,st,Date.now(),'adult'); saveND(d,true); return; }
  if(a==='nmvx'){ if(st&&st.mv&&mvPending(st)){ var cx=E.nameOf(st); if(st.s){ st.s=null; delete st.sAt; if(isRunOf(x,st))RUN.running=null; } mvCancel(x,d,st); H.toast('「'+cx+'」取消開始'); } saveND(d,true); return; }
  if(a==='nchk'){ if(!st)return; var ci=+ds.i, arr=st.chk=(st.chk||[]).slice(), at=arr.indexOf(ci); if(at>=0)arr.splice(at,1); else arr.push(ci); saveND(d); return; }
  if(a==='nchkall'){ if(!st)return; st.chk=checksOf(x,st).map(function(_,i){return i}); saveND(d); return; }
  if(a==='nunfin'){ if(!canUnfin(x,st)){ H.toast('這一步不能撤銷了'); H.render(); return; }
    /* v13.7.0 一鍵「做完了」（開始與完成同一刻）的撤銷：整步回到還沒做（同 nundo），不回到進行中 */
    if(UI.nundoF&&UI.nundoF.quick&&Date.now()-UI.nundoF.at<UNDO_MS&&UI.nundoF.fkey===UI.fkey&&UI.nundoF.sk===sk){ clearRunIf(x,st); d.steps.splice(d.steps.indexOf(st),1); if(RUN.lastDone&&RUN.lastDone.k===E.nameOf(st)&&RUN.lastDone.date===x.date&&RUN.lastDone.slot===x.slot&&!!RUN.lastDone['try']===!!x.isTry)RUN.lastDone=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null; feed('你','撤銷 '+E.nameOf(st)+'，改回還沒做'); saveND(d,true); return; }
    st.e=null; delete st.eAt; unfix(st); RUN.running=runOfSt(x,st); if(RUN.lastDone&&RUN.lastDone.k===E.nameOf(st)&&RUN.lastDone.date===x.date&&RUN.lastDone.slot===x.slot)RUN.lastDone=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null; feed('你','撤銷 '+E.nameOf(st)); saveND(d,true); return; }
  if(a==='nmakeup'){ if(!canUnfin(x,st)){ H.toast('這一步不能補做了'); H.render(); return; } var tm=Date.now(); unfix(st);
    st.segs=(st.segs||[]).concat([{s:st.s,e:st.e,sAt:st.sAt,eAt:st.eAt!=null?st.eAt:null,pms:runPms(st)}]); st.s=nowTP(tm).hm; st.sAt=tm; st.e=null; delete st.eAt; st.pausedAt=null; st.pzReason='';
    RUN.running=runOfSt(x,st); if(RUN.lastDone&&RUN.lastDone.k===E.nameOf(st)&&RUN.lastDone.date===x.date&&RUN.lastDone.slot===x.slot)RUN.lastDone=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null; feed('你','接著補做 '+E.nameOf(st)); saveND(d,true); return; }
  if(a==='ndlgo'){ if(!st||!st.hold||st.e)return; var rdl=runningOf(d,x); if(rdl){ H.toast('先完成「'+E.nameOf(rdl)+'」再繼續'); return; } var hdf=E.defOf(ST,x.slot,st.k,x.date,x.d); if(hdf&&hdf.kind==='timed')unhold(st); delete st.hold; if(x.live&&st.sAt)RUN.running=hdf&&hdf.kind==='timed'?runOfSt(x,st):dlRun(x,st); UI.kidPick=null; saveND(d,true); return; }
  /* v14.8.0 今晚（今早）到這裡：還沒做完的一次記「沒做」，做完的不動；故事不動，收尾時另外問 */
  if(a==='nendrest'){ if(!x.live)return; var rest=restOf(x), sb1=standbyOf(d); if(!rest.length)return; if(sb1)mvCancel(x,d,sb1);
    rest.forEach(function(q){ var s2=ensureSt(d,q.k,q.rep); unfix(s2); clearRunIf(x,s2); s2.st='skip'; s2.s=null; s2.e=null; s2.pausedAt=null; ['mv','hold','sAt','eAt','segs','kpb'].forEach(function(f){ delete s2[f]; }); });
    d.steps.forEach(function(q){ if(kindOf(x,q.k)==='wait'&&q.s&&!q.e&&!q.st){ var t2=Date.now(); q.e=nowTP(t2).hm; q.eAt=t2; } });
    if(runCell(x))RUN.running=null; UI.kidPick=null; UI.kidPickAt=null; UI.nask=null; UI.nafter=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null;
    feed('你','剩下 '+rest.length+' 步記沒做'); saveND(d,true); return; }
  if(a==='nlate'){ d.late=!d.late; d.lateSet=true; saveND(d,true); return; }
  /* v13.7.4「今天晚歸嗎？」是／不是（lateSet＝大人回答過，不再問） */
  if(a==='nlateset'){ if(ds.v==='1')d.late=true; else delete d.late; d.lateSet=true; saveND(d,true); return; }
  /* v14.2.0 改時間（v 分鐘；sc＝day 只管今天、ever 以後都照新的）、改回、今天不要、加回來、今天加、改時刻 */
  if(x.isTry&&(ds.sc==='ever'||(a==='nrefx'&&!(d.adj&&d.adj.ref&&d.adj.ref[k]!=null)))){ H.toast('試跑中只能改今天的'); H.render(); return {no:1}; }
  if(a==='nref'||a==='nrefx'){ var df1=E.defOf(ST,x.slot,k,x.date,d), w1=adjWhy(x,k), v1=E.normMin(ds.v); if(!df1||df1.kind!=='timed')return; if(w1){ H.toast(w1+'，不能改時間',null,'bad'); H.render(); return {no:w1}; }
    if(a==='nref'){ if(v1==null){ H.toast('分鐘要填 1 到 120',null,'bad'); return {no:1}; }
      if(ds.sc==='ever'){ planPut(x.slot+'|'+k,x.date,v1===sheetRef(x.slot,k,x.date)?null:v1); adjSet(d,'ref|'+k,null); } else adjSet(d,'ref|'+k,v1===baseRef(x,k)?null:v1); feed('你',k+(ds.sc==='ever'?' 以後 ':' 今天 ')+v1+' 分'); }
    else { if(d.adj&&d.adj.ref&&d.adj.ref[k]!=null)adjSet(d,'ref|'+k,null); else planPut(x.slot+'|'+k,x.date,null); feed('你',k+' 改回 '+E.defOf(ST,x.slot,k,x.date,d).ref+' 分'); }
    markDirty('plan'); saveND(d,true); return; }
  if(a==='noff'){ var df2=E.defOf(ST,x.slot,k,x.date,d), w2=adjWhy(x,k); if(!df2)return; if(w2){ H.toast(w2+'，不能拿掉',null,'bad'); H.render(); return; }
    if(UI.kidPick===k){ UI.kidPick=null; UI.kidPickAt=null; }
    if(df2.days==='wed'&&d.asWed&&wd(x.date)!==3&&x.defs.filter(function(q){ return q.days==='wed'; }).length===1)return act0('nwedtoday',{}); /* 用「今天照週三」加進來的，照原路拿掉 */
    adjSet(d,'add|'+k,null); if(E.daySteps(ST,x.slot,x.date,d.mode,d.asWed,d).some(function(q){ return q.k===k; }))adjSet(d,'off|'+k,1); feed('你','今天不要 '+k); saveND(d,true); return; }
  if(a==='nback'){ adjSet(d,'off|'+k,null); feed('你','加回 '+k); saveND(d,true); return; }
  if(a==='nadd'){ var df3=E.defOf(ST,x.slot,k,x.date); if(!df3||df3.days==='off')return; if(df3.days==='wed'&&x.slot==='M'&&!d.asWed&&wd(x.date)!==3){ feed('你','今天加 '+k); return act0('nwedtoday',{}); } /* 週三才有的：用現成的「今天照週三」 */
    adjSet(d,'off|'+k,null); if(!E.daySteps(ST,x.slot,x.date,d.mode,d.asWed,d).some(function(q){ return q.k===k; }))adjSet(d,'add|'+k,1); feed('你','今天加 '+k); saveND(d,true); return; }
  if(a==='ngoal'){ var g=ds.g, w3=goalWhy(x,g,ds.v); if(['leave','story','sleep'].indexOf(g)<0)return; if(w3){ H.toast(w3,null,'bad'); H.render(); return {no:w3}; } var fr=wd(x.date)===0||wd(x.date)===6||!!OFFD[x.date];
    if(ds.sc==='ever'&&ds.v&&ds.v!=='none'){ planPut(g,x.date,ds.v===sheetGoal(g)?null:ds.v); adjSet(d,g,fr?ds.v:null); markDirty('plan'); } /* 週末選「以後」：今天也照這個時刻，之後管平日 */
    else { adjSet(d,g,null); if(ds.v&&ds.v!==(goalNow(x,g)||'none'))adjSet(d,g,ds.v); }
    feed('你',({leave:'離家',story:'故事',sleep:'熄燈'})[g]+' '+(goalNow(x,g)||'不選')); saveND(d,true); return; }
  if(a==='nwednext'&&x.isTry){ if(x.slot!=='N')return; if(d.tryWedNext)delete d.tryWedNext; else d.tryWedNext=true; saveND(d,true); return; }
  if(a==='nwednext'){ if(x.isTry||x.slot!=='N')return; var nd=addDays(x.date,1), w0=RUN.wedNext, on=!(w0&&w0.date===nd&&w0.on), mk=nd+'|M', md0=fdGet(mk);
    RUN.wedNext=on?{date:nd,on:true,at:Date.now()}:null;
    if(md0&&md0.sys===12&&!md0.submitted&&!(md0.asWed&&!on&&wedRecorded({slot:'M',date:nd},md0))){ md0.asWed=on; fdSet(mk,md0,true); } else syncNow('_wed');
    H.render(); return; }
  if(a==='nwedtoday'){ if(x.slot!=='M'||wd(x.date)===3)return; if(d.asWed&&wedRecorded(x,d)){ H.toast('已經記了週三才有的步驟，先取消那一筆再改'); H.render(); return; }
    d.asWed=!d.asWed; if(x.isTry)UI.tryWed=d.asWed; else RUN.wedNext={date:x.date,on:d.asWed,at:Date.now()}; saveND(d,true); return; }
  if(a==='naskyes'){ var q=UI.nask; UI.nask=null; var ru3=runningOf(d,x); if(ru3&&!checksOk(x,ru3)){ H.toast('「'+E.nameOf(ru3)+'」的檢查還沒勾完'); UI.checkFor={key:UI.fkey,sk:skey(ru3),then:q}; H.render(); return; } if(ru3){ nDoFinish(x,d,ru3); doneFlash(x,ru3); } if(q&&q.a==='nquick'){ saveND(d,true); return act0('nquick',{k:q.k+'|1'}); } if(q){ startStep(x,d,q.k,q.rep); feed('你','開始 '+q.k); } saveND(d,true); return; }
  if(a==='naskno'){ UI.nask=null; H.render(); return; }
  if(a==='nfinish'&&kindOf(x,k)==='wait'){ st=st||ensureSt(d,k,rep); if(!x.live){ saveND(d); return; } var tw=Date.now(); st.e=nowTP(tw).hm; st.eAt=tw; clearRunIf(x,st); feed('你','結束 '+k); saveND(d,true); return; }
  if(a==='nfinish'){ st=st||ensureSt(d,k,rep); if(x.live&&!checksOk(x,st)){ H.render(); return {ask:'checks'}; } if(!x.live){ saveND(d); return; } nDoFinish(x,d,st); doneFlash(x,st); saveND(d,true); return; }
  /* 不計時步驟一鍵「做完了」：記開始再記完成（同一刻；日曆行只寫星數，跟按開始再按完成一樣） */
  if(a==='nquick'){ var dfq=E.defOf(ST,x.slot,k,x.date,x.d); if(!dfq||!x.live)return; if(afterAsk('nquick',k,1))return; var ru4=askRun(d,x,k+'|1'); if(ru4){ UI.nask={key:UI.fkey,k:k,rep:1,a:'nquick',ds:ds}; H.render(); return; }
    nDoStart(x,d,k,1); var sq=findSt(d,k+'|1'); if(!checksOk(x,sq)){ saveND(d,true); return {ask:'checks',sk:k+'|1'}; } nDoFinish(x,d,sq); if(UI.nundoF&&UI.nundoF.sk===skey(sq))UI.nundoF.quick=true; /* v13.7.0 撤銷時整步回到還沒做 */ doneFlash(x,sq); saveND(d,true); return; }
  if(a==='nnow'){ if(!x.live)return; st=st||ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); unfix(st); var tn=Date.now(); st[ds.f]=nowTP(tn).hm; if(ds.f==='e'){ var dfn=E.defOf(ST,x.slot,k,x.date,x.d); if(dfn.kind==='timed'||dfn.kind==='untimed'){ nDoFinish(x,d,st); now=true; } else if(dfn.kind==='anchor'||dfn.kind==='point')st.mAt=tn; } saveND(d,now); return; }
  if(!st&&['nbusy','nstat','nvar','nstar','nheard'].indexOf(a)>=0)st=ensureSt(d,k,rep);
  if(a==='nbusy')st.busy=!st.busy;
  if(a==='nstat'){ var v=ds.v||null; unfix(st); st.st=st.st===v?null:v; if(st.st){ clearRunIf(x,st); if(st.mv&&!st.s)delete st.mv; if(st.st!=='early'){ st.s=st.s&&st.e?st.s:null; } if(!st.s){ delete st.sAt; delete st.eAt; delete st.segs; } delete st.hold; } now=true; feed('你',E.nameOf(st)+' '+({skip:'沒做',prev:'前晚做好',adult:'大人代做'}[st.st]||'改回還沒做')); }
  if(a==='nvar')st['var']=st['var']==='alt'?null:'alt';
  if(a==='nstar'){ st.starsOverride=ds.n===''||ds.n==null?null:+ds.n; }
  if(a==='nheard'){ if(ds.v==='y'){ st.heard=true; st.st=null; } else { st.heard=false; st.st='skip'; } }
  if(a==='nagain'){ var mx=1; d.steps.forEach(function(q2){ if(q2.k===k&&E.repOf(q2)>mx)mx=E.repOf(q2); }); var nst=newStep(k,mx+1); if(st&&st['var'])nst['var']=st['var']; d.steps.push(nst); if(x.live&&!runningOf(d,x)){ nDoStart(x,d,k,mx+1); now=true; feed('你','再做一次 '+k); } UI.lastNew=skey(nst); }
  if(a==='nundo'){ if(st){ clearRunIf(x,st); d.steps.splice(d.steps.indexOf(st),1); now=true; feed('你',E.nameOf(st)+' 改回還沒做'); } }
  if(a==='nmode'){ d.mode=ds.v; d.modeSet=true; now=true; }
  if(a==='nwakeby'){ if(ds.v==='self'){ d.obs.selfWake=true; d.obs.wakeBy='self'; } else { delete d.obs.wake; delete d.obs.selfWake; d.obs.wakeBy='call'; } }
  if(a==='nmood'){ d.obs.mood=d.obs.mood===ds.v?'':ds.v; if(!d.obs.mood)delete d.obs.mood; }
  if(a==='nsitu'){ var v3=ds.v, si=d.situ.indexOf(v3); if(si>=0)d.situ.splice(si,1); else d.situ.push(v3); }
  /* 整格的「另一版參考時間」：這一格有 ref_alt 的步驟全部一起換（新管理端放在這一格的設定） */
  if(a==='nrefvar'){ d.refVar=d.refVar==='alt'?null:'alt'; if(!d.refVar)delete d.refVar; d.steps.forEach(function(q3){ var dq=E.defOf(ST,x.slot,q3.k,x.date,x.d); if(dq&&dq.refAlt!=null&&!q3.st){ unfix(q3); q3['var']=d.refVar||null; if(isRunOf(x,q3))RUN.running.ref=E.refOf(dq,q3); } }); now=true; }
  if(a==='nsendprep'){ var sb0=standbyOf(d); if(sb0)mvCancel(x,d,sb0); }
  if(a==='nsubmit'){ if(busy||x.isTry)return; var key=UI.fkey, sc=E.cellScore(ST,x.slot,x.date,d,true), saved=JSON.parse(JSON.stringify(d));
    if(x.date===M.today)RUN.lastSlotDone={date:x.date,slot:x.slot,'try':false,at:nowIso(),sum:slotSummary(x,d),hold:true}; if(curIs(x))setCur(null); /* v14.11.0 hold：平板的總結留到大人按「結束回顧」（sumEndNow） */
    if(runCell(x))RUN.running=null; /* v13.7.0 這一格的 running 一律清掉（含等候中的等候步驟；runningOf 不含等候步驟，原本會留著） */
    UI.sentAt=UI.sentAt||{}; UI.sentAt[key]=Date.now();
    return writeCell(key,sc.total,nLines(x.slot,x.date,d),saved,true); }
  saveND(d,now); }
/* 時刻選擇（對應 nChange 的 nth／ntm 選好時、分）：手動改時刻改回整分鐘算星 */
function setTime(key,sk,field,hm){ return withKey(key,function(){ var d=curND(), p=sk.split('|'), st=ensureSt(d,p[0],+p[1]||1);
  var x=nctx(), running=x.live&&field==='s'&&!!st.sAt&&!st.e&&!st.st&&isRunOf(x,st);
  if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); /* 補記的分鐘也在這時定下來 */
  st[field]=hm||null; unfix(st);
  if(running&&hm){ /* 新管理端：計時中改開始時刻，碼表照新的開始繼續走（開始的毫秒落在那一分鐘的 00 秒） */
    var nowMs=Date.now(), back=(hm2m(nowTP(nowMs).hm)-hm2m(hm)+1440)%1440, ms=Math.floor(nowMs/60000)*60000-back*60000; st.sAt=ms; RUN.running.s=new Date(ms-segNet(st)).toISOString(); delete st.eAt; delete st.mAt; saveND(d,true); return; }
  if(field==='s')delete st.sAt; delete st.eAt; delete st.mAt;
  if(field==='e'&&hm&&isRunOf(x,st))RUN.running=null;
  saveND(d,false); }); }
function setWake(key,hm){ return withKey(key,function(){ var d=curND(); d.obs.wake=hm; d.obs.selfWake=true; d.obs.wakeBy='self'; saveND(d); }); }
function setEarly(key,k,on){ return withKey(key,function(){ var d=curND(), st2=findSt(d,k+'|1'); if(on){ st2=st2||ensureSt(d,k,1); unfix(st2); st2.st='early'; st2.s=null; st2.e=null; delete st2.sAt; delete st2.eAt; } else if(st2){ if(st2.st==='early'){ st2.st=null; if(!st2.s&&!st2.e)d.steps.splice(d.steps.indexOf(st2),1); } } saveND(d); }); }
/* 文字欄（對應 nInput）：步驟備註、整格備註、沒聽的反應、精神一句 */
function setText(key,a,sk,v){ return withKey(key,function(){ var d=curND();
  if(a==='nsntext'){ var st=findSt(d,sk); if(!st){ var p=sk.split('|'); st=ensureSt(d,p[0],+p[1]||1); } st.note=v; }
  else if(a==='nnotec')d.note=v; else if(a==='nreact')d.obs.react=v; else if(a==='nmoodn')d.obs.moodNote=v; else return;
  d.from='local'; fdSet(UI.fkey,d); }); }
/* 大人沒空（新管理端）：他做完叫你、你晚一點才按完成。mins＝他幾分前叫的（0＝只記沒空，時間不改）；hm＝直接選的時刻。
   已完成的步驟：完成時刻往前改（有毫秒就一起往前，秒級判斷照舊）；計時中的步驟：用那個時刻完成。都標大人沒空，星數交 engine 重算。 */
function busyAt(key,sk,mins,hm){ return withKey(key,function(){ var x=nctx(), d=x.d, st=findSt(d,sk); if(!st)return; var df=E.defOf(ST,x.slot,st.k,x.date,x.d);
  st.busy=true; unfix(st);
  var running=!st.e&&!!st.s&&!st.st;
  if(running&&x.live){ if(!checksOk(x,st)&&checksOf(x,st).length)st.chk=checksOf(x,st).map(function(_,i){return i}); nDoFinish(x,d,st); }
  if((mins>0||hm)&&st.e&&st.e!=='—'){ var endMs=st.eAt!=null&&E.hmOfMs(+st.eAt)===st.e?+st.eAt:null, back;
    if(hm){ back=(hm2m(st.e)-hm2m(hm)+1440)%1440; if(back>720)back=0; } else back=mins;
    if(back>0){ if(endMs!=null){ var ne=endMs-back*60000; var floor=st.sAt!=null?+st.sAt+(+st.pausedMs||0):null; if(floor!=null&&ne<floor)ne=floor; st.eAt=ne; st.e=E.hmOfMs(ne); }
      else { var nm=hm2m(st.e)-back; if(st.s){ var sm=hm2m(st.s); if(((nm-sm+1440)%1440)>((hm2m(st.e)-sm+1440)%1440))nm=sm; } st.e=m2hm((nm+1440)%1440); delete st.eAt; } } }
  if(df&&(df.kind==='timed'||df.kind==='untimed')){ var r=sStars(x,df,st,false); setFlash(E.nameOf(st),skey(st),r.stars); }
  feed('你',E.nameOf(st)+' 大人沒空'+(st.e?' '+st.e:''));
  saveND(d,true); }); }
/* ---------- v14.2.0 手機直接調步驟與時間 ---------- */
/* 改一項當天調整（v＝null 拿掉那一項）；key 同 ../star/sync.js flatAdj：'ref|步驟'、'off|步驟'、'add|步驟'、leave、story、sleep */
function adjSet(d,key,v){ var o=SY.flatAdj(d.adj); if(v==null)delete o[key]; else o[key]=v; var a=SY.packAdj(o); if(a)d.adj=a; else delete d.adj; d.adjAt=Object.assign({},d.adjAt); d.adjAt[key]=Math.max(Date.now(),(+d.adjAt[key]||0)+1); }
/* 這一步為什麼不能改（空字串＝可以）：開始了、暫停中、記了都不行 */
function adjWhy(x,k){ var st=findSt(x.d,k+'|1'); if(!x.live)return '這一格現在不是進行中'; if(!st||!(isRecorded(st)||st.mv))return '';
  if(st.st)return '已經記了'; if(st.e)return '已經記了'; if(st.pausedAt||st.hold)return '暫停中'; return st.mv&&!st.s?'正在等平板開始':'計時中'; }
/* 長期值：這一步這一天不看當天調整的分鐘；設定表的分鐘 */
function baseRef(x,k){ var df=E.defOf(ST,x.slot,k,x.date); return df?df.ref:null; }
function sheetRef(slot,k,date){ var df=E.defOf(ST,slot,k,date); return df?(df.base||df).ref:null; }
function sheetGoal(g){ return g==='sleep'?ST.sleepAt||null:((ST.leave||{})[g==='leave'?'M':'N']||{}).at||null; }
function goalNow(x,g){ return E.goalAt(ST,g,x.date,x.d); }
/* 這個時刻為什麼不能改（空字串＝可以）。v＝'HH:MM'、'none'（今天不要）、''（改回原本）、null（只問能不能打開改） */
function goalWhy(x,g,v){ if(!x.live)return '這一格現在不是進行中'; var mm=g==='leave'?hm2m:E.nightMin, n=mm(nowTP().hm), cur=goalNow(x,g), to;
  if(g==='leave'&&cur&&n>=mm(cur))return cur+' 已經到了，不能再改'; if(v==null||v==='none')return '';
  if(v===''){ var a=Object.assign({},x.d.adj); delete a[g]; to=E.goalAt(ST,g,x.date,{adj:a}); if(!to)return ''; if(mm(to)<=n)return '原本的 '+to+' 已經過了'; return ''; }
  return mm(v)>n?'':'要選比現在晚的時刻'; }
function wedRecorded(x,d){ return d.steps.some(function(q){ var df=E.defOf(ST,x.slot,q.k,x.date,x.d); return df&&df.days==='wed'&&isRecorded(q); }); }

/* ---------- 總結、說明行、本週目標（同現行管理室） ---------- */
var MEET=0.8;
function slotSummary(x,d){ var sc=E.cellScore(ST,x.slot,x.date,d,true), over=[], ontime=0;
  sc.per.forEach(function(p){ if(p.r.state!=='done'||p.def.kind!=='timed'||p.r.noStar)return; if(p.r.over)over.push(p.def.k); else ontime++; });
  var met=sc.full>0&&sc.total/sc.full>=MEET, streak=0;
  if(met){ streak=1; for(var i=1;i<90;i++){ var dd=addDays(x.date,-i); if(dd<EFF)break; var w=wd(dd); if(w===0||w===6||(M&&M.off[dd]))continue; if(M&&M.exempt&&(M.exempt[dd+'|'+x.slot]||M.exempt[dd]))continue;
    var s0=M&&M.byKey[dd+'|'+x.slot]; if(!s0||!s0.isNew||!s0.full||s0.n/s0.full<MEET)break; streak++; } }
  var out={stars:sc.total,full:sc.full,over:over.slice(0,4),ontime:ontime,met:met,streak:streak};
  var pk=pickTotal(d); if(pk!=null)out.pick=pk;
  var g=goalOf(x.date); if(g){ var s0=M&&!x.isTry?M.byKey[x.date+'|'+x.slot]:null; out.goal={name:g.name,price:g.price,n:Math.max(0,availNow()-(s0?s0.n:0)+(x.isTry?0:sc.total)),avail:1}; } /* v13.4.0 目標進度看可用星數（含這一格；試跑不加） */
  return out; }
function nNoteJoin(d){ var a=[]; if(d.note&&d.note.trim())a.push(d.note.trim()); d.steps.forEach(function(st){ if(st.note&&st.note.trim())a.push(E.nameOf(st)+'：'+st.note.trim().replace(/[\n；]+/g,' ')); }); return a.join('；'); }
function nLines(slot,date,d){ var a=E.cellLines(ST,slot,date,d); var stry=E.firstOf(d,slot==='N'?R_NEW.story:''); var ob=obsFinal(slot,d,!!(stry&&stry.st==='skip'));
  var pk=pickTotal(d), pl=pk!=null?['選任務：'+pickText(pk)]:[];
  return a.concat(pl,noteLines({situ:d.situ,obs:ob,note:nNoteJoin(d)},slot)); }
function weekStart(d){ return addDays(d,-wd(d)); }
/* v13.4.0 目標一直有效到兌換或換掉（舊格式的 week 不看）；名稱、層、價錢照兌換庫與價目表現在的（項目不見了就用存的） */
function goalOf(){ var g=RUN.goal; if(!g||!g.id)return null; var it=libItems().filter(function(q){ return q.id===g.id; })[0], tier=it?it.tier:g.tier, pr=ST.prices[tier];
  return Object.assign({},g,{name:it?it.name:g.name,tier:tier,price:pr?pr.price:(+g.price||0),icon:it&&it.icon||'',gone:!it||it.status==='刪除'||it.status==='已兌換'}); }
/* v13.4.0 現在可用的星數（本月帳本剩餘＋補回剩餘；含 C+）：存星目標的進度看這個 */
function availNow(){ if(!M)return 0; var c=ledgerNow(M.LG); return c.remain+M.LG.bonus.left; }
function weekStars(ws,skipKey,extra){ var we=addDays(ws,6), n=0; ((M&&M.stars)||[]).forEach(function(s){ if(s.date>=ws&&s.date<=we&&s.date>=NLS&&(s.date+'|'+s.slot)!==skipKey)n+=s.n; }); return n+cxSum(ws,we)+(extra||0); }
/* v13.3.0 本週總數加上 C+（週六加星）；每格星數清單不含它 */
function cxSum(ws,we){ var n=0; ((M&&M.cx)||[]).forEach(function(c){ if(c.date>=ws&&c.date<=we&&c.date>=NLS)n+=c.n; }); return n; }
function noteLines(st,slot){ var a=[], tags=st.tags||[], tmin=st.tmin||{}, tm=st.time||{};
  if(tags.length)a.push('卡關：'+tags.map(function(k){return k+(tmin[k]?' '+tmin[k]+' 分':'')}).join('、'));
  var tp=[]; if(slot==='N'){ if(tm.arrive||tm.done){ tp.push(tm.mode||'在家'); if(tm.arrive)tp.push(R_OLD.arrive+' '+tm.arrive); if(tm.done)tp.push('完成 '+tm.done); } }
  else { if(tm.wake)tp.push(R_OLD.wake+' '+tm.wake); if(tm.hw)tp.push('開始'+HWL+' '+tm.hw); if(tm.hwMin!=null)tp.push(HWL+' '+tm.hwMin+' 分'); if(tm.ready)tp.push('準備好 '+tm.ready); if(tm.out)tp.push(R_OLD.out+' '+tm.out); }
  if(tp.length)a.push('時間：'+tp.join('｜'));
  if(st.flow&&st.flow.length){ var fl=flowLine(st.flow); if(fl)a.push(fl); }
  if(st.situ&&st.situ.length)a.push('情況：'+st.situ.join('、'));
  var ol=obsLine(st.obs); if(ol)a.push(ol);
  if(st.note&&st.note.trim())a.push('備註：'+st.note.trim().replace(/\n+/g,' '));
  return a; }

/* ---------- 寫入日曆（同現行管理室） ---------- */
function refresh(){ M=model(); kidviewSync(); H.render(); }
async function writeCell(key,n,lines,saved,isNewC){ if(UI.try||fkParts(key).isTry)return false; var date=key.split('|')[0], slot=key.split('|')[1], s=M.byKey[key], oldEv=null, pid='pending-'+key;
  var compose=function(desc){ var kp=parseNote(desc,slot,date).legacy.join('\n').trim(); return isNewC?lines.join('\n')+(kp?'\n'+kp:''):(kp?kp+(lines.length?'\n':''):'')+lines.join('\n'); };
  var title=slot+'+'+n;
  if(s){ for(var i=0;i<S.events.length;i++){ if(S.events[i].id===s.id){ oldEv=S.events[i]; var tmp=Object.assign({},oldEv); tmp.description=compose(oldEv.description); if(isNewC)tmp.summary=title; S.events[i]=tmp; break; } } }
  else S.events.push({id:pid,summary:title,description:lines.join('\n'),start:{date:date},htmlLink:''});
  busy=true; UI.writing=key; if(UI.reo===key)UI.reo=null; fdDel(key); refresh();
  H.status('寫入中…'+md(date)+' '+(isNewC||!s?title:slot+'+'+s.n)+' 已先記在畫面上，正在寫進'+CAL_LBL);
  try{
    if(s){ var fresh=await call('get_event',{calendarId:CAL,eventId:s.id}); var desc=compose(fresh.description);
      var inp={calendarId:CAL,eventId:s.id,description:desc,notificationLevel:'NONE'}; if(isNewC)inp.summary=title;
      var up=await call('update_event',inp);
      replaceEv(up&&up.id?up:Object.assign({},fresh,{description:desc}));
      H.status(''); H.toast('已更新 '+md(date)+' '+(isNewC?title:slot+'+'+s.n));
    } else {
      var same=function(evs){ return evs.filter(function(ev){var m=String(ev.summary||'').match(STAR_RE);return m&&m[1].toUpperCase()===slot&&evDate(ev)===date}); };
      var dup=same(await dayEvents(date));
      if(dup.length)throw {code:'exists',message:md(date)+' 已經有 '+dup[0].summary+'（可能是另一位大人剛登記）；草稿已退回，請按「重新讀取」後再送出，會改成更新說明'};
      var ci={calendarId:CAL,summary:title,startTime:date+'T00:00:00Z',endTime:addDays(date,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'};
      if(lines.length)ci.description=lines.join('\n');
      var cr=await createEv(ci,function(){ return dayEvents(date).then(function(evs){ return same(evs)[0]||null; }); }); if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新讀取」核對'};
      S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr));
      H.status(''); H.toast('已寫入日曆 '+md(date)+' '+title);
    }
    UI.writing=null; lsSet(S); busy=false; refresh(); if(!s)remind(true).catch(function(){});
    return true;
  }catch(e){
    if(s){ if(oldEv)replaceEv(oldEv); } else S.events=S.events.filter(function(q){return q.id!==pid});
    fdRestore(key,saved); UI.writing=null; busy=false; refresh();
    H.status('寫入失敗，已退回草稿：'+errText(e),true);
    return false;
  } finally { busy=false; } }
function replaceEv(ev){ var s=slim(ev); for(var i=0;i<S.events.length;i++){ if(S.events[i].id===s.id){S.events[i]=s;return;} } S.events.push(s); }
async function writeExempt(d,slot,reason){ if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } var sum='免登 '+(slot?slot+' ':'')+reason, pid='pending-ex-'+d+'-'+slot;
  S.events.push({id:pid,summary:sum,description:'',start:{date:d},htmlLink:''}); busy=true; refresh();
  H.status('寫入中…'+md(d)+' '+sum);
  try{ var same=function(evs){ return evs.filter(function(ev){var m=String(ev.summary||'').match(EXEMPT_RE); return m&&evDate(ev)===d&&(!m[1]||!slot||m[1].toUpperCase()===slot)}); };
    var dup=same(await dayEvents(d));
    if(dup.length){ var dm=String(dup[0].summary||'').match(EXEMPT_RE); throw {code:'exists',message:md(d)+' 已經有 '+dup[0].summary+((!slot&&dm&&dm[1])?'，'+(dm[1].toUpperCase()==='M'?'早上':'晚上')+'已免登，請改選「只這格」':'，請按「重新讀取」')}; }
    var cr=await createEv({calendarId:CAL,summary:sum,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'},function(){ return dayEvents(d).then(function(evs){ return same(evs)[0]||null; }); });
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新讀取」核對'};
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); busy=false; refresh(); remind(true).catch(function(){}); H.status(''); H.toast('已寫入免登 '+md(d)+' '+cr.summary); return true;
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); busy=false; refresh(); H.status('寫入失敗，已退回：'+errText(e),true); return false; } }
/* ---------- v14.8.0（工單 SK-018）在家規矩：只記宣布日與原因，不碰步驟與星數，平板不讀 ----------
   結束日＝下一個週末結束（週日）；週六、週日宣布的算到再下一個週末。同一天只記一筆。 */
function groundEnd(d){ var w=wd(d); return addDays(d,w===0?7:w===6?8:7-w); }
function groundWeekEnd(d){ return addDays(monday(d),6); }
function groundNow(){ var t=nowTP().date; return ((M&&M.ground)||[]).filter(function(g){ return g.date<=t&&t<=g.end; }).sort(function(a,b){ return a.end<b.end?1:a.end>b.end?-1:a.date<b.date?1:-1; })[0]||null; }
function gdSame(d){ return function(evs){ return evs.filter(function(ev){ return GD_RE.test(String(ev.summary||''))&&evDate(ev)===d; }); }; }
async function writeGround(d,reason){ if(!GDN)return false; if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } if(UI.gdBusy)return false;
  var t=nowTP(), end=groundEnd(d), why=String(reason||'').replace(/\s+/g,' ').trim(), sum=GDN+' 到 '+md(end)+(why?' '+why:''), desc=GDN+' '+d+' 到 '+end+'（步驟與星數照常）｜登記 '+t.date+' '+t.hm, pid='pending-gd-'+d;
  if(d>t.date)return false;
  UI.gdBusy=true; S.events.push({id:pid,summary:sum,description:desc,start:{date:d},htmlLink:''}); refresh(); H.status('寫入中…'+md(d)+' '+sum);
  try{ var dup=gdSame(d)(await dayEvents(d)); if(dup.length)throw {code:'exists',message:md(d)+' 已經記過「'+dup[0].summary+'」，請按「重新讀取」'};
    var cr=await createEv({calendarId:CAL,summary:sum,description:desc,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'},function(){ return dayEvents(d).then(function(evs){ return gdSame(d)(evs)[0]||null; }); });
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新讀取」核對'};
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); UI.gdBusy=false; refresh(); H.status(''); H.toast('已記'+GDN+'到 '+md(end)); return true;
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); UI.gdBusy=false; refresh(); H.status('寫入失敗，已退回：'+errText(e),true); return false; } }
async function groundUndo(id){ if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } if(UI.gdBusy)return false;
  var ev=S.events.filter(function(e){ return e.id===id; })[0]; if(!ev||!GD_RE.test(ev.summary)||String(id).indexOf('pending-')===0)return false;
  UI.gdBusy=true; S.events=S.events.filter(function(e){ return e.id!==id; }); refresh(); H.status('撤回中…'+ev.summary);
  try{ await remDel(id); }catch(e){ if(!(e&&(e.code==='not_found'||e.status===404||e.status===410))){ S.events.push(ev); UI.gdBusy=false; refresh(); H.status('撤回失敗，已退回：'+errText(e),true); return false; } }
  lsSet(S); UI.gdBusy=false; refresh(); H.status(''); H.toast('已撤回這筆'+GDN); return true; }
/* ---------- v13.3.0 週六加星（C+）：只在真正的星期六、設定兩個 meta 鍵都合法時；同一天只建一筆 ---------- */
function satBonusCfg(){ return SATB; }
function cxOn(d){ return ((M&&M.cx)||[]).filter(function(c){ return c.date===d; })[0]||null; }
function cxSame(d){ return function(evs){ return evs.filter(function(ev){ return CX_RE.test(String(ev.summary||''))&&evDate(ev)===d; }); }; }
async function satBonusAdd(){ if(!SATB)return false; if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } if(UI.cxBusy)return false;
  var t=nowTP(), d=t.date; if(wd(d)!==6)return false;
  if(cxOn(d)){ H.toast('今天已經加過了'); return true; }
  var sum='C+'+SATB.stars+' '+SATB.name, desc='成長管理室加星（算進本週與可用，不算滿分）｜登記 '+t.date+' '+t.hm, pid='pending-cx-'+d;
  UI.cxBusy=true; S.events.push({id:pid,summary:sum,description:desc,start:{date:d},htmlLink:'',created:new Date().toISOString()}); refresh();
  H.status('寫入中…'+md(d)+' '+sum);
  try{ var dup=cxSame(d)(await dayEvents(d));
    if(dup.length){ S.events=S.events.filter(function(e){return e.id!==pid}); dup.forEach(function(ev){ replaceEv(ev); }); lsSet(S); UI.cxBusy=false; refresh(); H.status(''); H.toast('今天已經加過了（'+dup[0].summary+'）'); return true; }
    var cr=await createEv({calendarId:CAL,summary:sum,description:desc,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'},function(){ return dayEvents(d).then(function(evs){ return cxSame(d)(evs)[0]||null; }); });
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新讀取」核對'};
    /* 兩支手機幾乎同時按：再讀一次，同一天有兩筆以上就只留最早建立的那筆（兩邊規則一樣，各自刪掉自己多建的） */
    try{ var all=cxSame(d)(await dayEvents(d)); if(all.length>1){ all.sort(function(a,b){ var x=atKey(evAt(a)), y=atKey(evAt(b)); return x<y?-1:x>y?1:(String(a.id)<String(b.id)?-1:1); });
      if(all[0].id!==cr.id){ await remDel(cr.id); S.events=S.events.filter(function(e){return e.id!==pid&&e.id!==cr.id}); replaceEv(all[0]); lsSet(S); UI.cxBusy=false; refresh(); H.status(''); H.toast('另一台剛加過了（'+all[0].summary+'）'); return true; } } }catch(e2){ /* 核對失敗不影響這一筆 */ }
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); UI.cxBusy=false; UI.cxAddAt={id:cr.id,at:Date.now()}; refresh(); H.status(''); H.toast('已加 '+SATB.stars+' 顆 '+SATB.name); return true;
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); UI.cxBusy=false; refresh(); H.status('寫入失敗，已退回：'+errText(e),true); return false; } }
async function satBonusUndo(id){ if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } if(UI.cxBusy)return false;
  var ev=S.events.filter(function(e){ return e.id===id; })[0]; if(!ev||String(id).indexOf('pending-')===0)return false;
  UI.cxBusy=true; S.events=S.events.filter(function(e){ return e.id!==id; }); UI.cxAddAt=null; refresh(); H.status('撤回中…'+ev.summary);
  try{ await remDel(id); lsSet(S); UI.cxBusy=false; refresh(); H.status(''); H.toast('已撤回 '+ev.summary); return true; }
  catch(e){ if(e&&(e.code==='not_found'||e.status===404||e.status===410)){ lsSet(S); UI.cxBusy=false; refresh(); H.status(''); return true; }
    S.events.push(ev); UI.cxBusy=false; refresh(); H.status('撤回失敗，已退回：'+errText(e),true); return false; } }
/* 結算（同現行管理室 writeSet）：st＝{mode, items, note, ask, date, book} */
function newSt(s){ return {mode:'',items:[],note:'',ask:'',date:s.defDate,book:(s.isNew&&M&&M.keepOpen)?'old':'new'}; }
function setSt(d){ var sat=M.sats.filter(function(x){return x.date===d})[0]; return UI.set[d]||(UI.set[d]=newSt(sat)); }
function dateLabel(d){ return md(d)+' 週'+WD[wd(d)]; }
function cardsFor(isNew){ if(!isNew)return ST.oldPrices.map(function(q,i){ return {id:'old-'+i,name:q.name,icon:q.icon,n:q.n,screen:q.screen,tier:''}; });
  return shelfItems().map(function(it){ var pr=ST.prices[it.tier]||{}; return {id:it.id,name:it.name,icon:pr.icon||'',n:pr.price,screen:it.screen,tier:it.tier,lib:true}; }); }
function checkSet(s,st,av){ if(!st.mode)return {ok:false};
  var bk=bookOf(s,st); if(bk==='old'&&s.isNew&&M.oldUntil&&(st.date||s.defDate)>M.oldUntil)return {ok:false,msg:'舊星用到 '+md(M.oldUntil)+'，這個結算日已經過了。'};
  var cOpen=av.carryOpen&&av.carryLeft>0, B=M.bonusFor(s.date,bk);
  if(st.mode==='delay')return {ok:true,total:0,exp:0,after:av.avail};
  if(st.mode==='save'){ var ex0=cOpen?av.carryLeft:0; return {ok:true,total:0,exp:ex0,after:av.avail-ex0,msg:ex0?'上月結轉 '+ex0+' 顆這次沒用到，存起來後會歸零，留下本月的 '+(av.avail-ex0)+' 顆。想留住結轉，改選「延後兌換」（延後不會清零，留到下次結算再用）。':''}; }
  var byId={}; cardsFor(bk!=='old').forEach(function(q){byId[q.id]=q}); var picks=st.items.map(function(i){return byId[i]}).filter(Boolean); if(!picks.length)return {ok:false};
  var total=picks.reduce(function(n,p){return n+p.n},0);
  if(picks.length>ST.maxItems)return {ok:false,msg:'一次最多換 '+ST.maxItems+' 項。'};
  if(picks.filter(function(p){return p.screen}).length>ST.screenPerWeek)return {ok:false,msg:'螢幕類每週最多兌換 '+ST.screenPerWeek+' 項。'};
  var cap=av.avail+B.left; if(total>cap)return {ok:false,msg:'共 '+total+' 顆，超過可用的 '+cap+' 顆（本月 '+av.avail+(B.left?'＋補回 '+B.left:'')+'）。'};
  var fromC=cOpen?Math.min(total,av.carryLeft):0; var fromB=Math.min(total-fromC,B.left); var exp=cOpen?av.carryLeft-fromC:0, after=av.avail-(total-fromB)-exp;
  var msg=fromB?(fromC?'先用上月結轉 '+fromC+' 顆，再':'先')+'扣補回 '+fromB+' 顆'+(total>fromC+fromB?'，不夠的 '+(total-fromC-fromB)+' 顆扣本月':'，本月星星不動')+'。':'';
  if(exp)msg+=(msg?' ':'')+'上月結轉還有 '+exp+' 顆這次沒用到，寫入後歸零。';
  return {ok:true,total:total,picks:picks,fromB:fromB,exp:exp,after:after,msg:msg}; }
async function writeSet(sd){ if(UI.try){ H.status('試跑中，不寫日曆；先結束試跑',true); return false; } var rq0=kidReq(sd), st=UI.set[sd]; /* v13.4.0 平板的申請：先記下（寫入中這一週就算已結算了） */ var sat=M.sats.filter(function(x){return x.date===sd})[0]; var d=st.date||sat.defDate; if(sat.opts.indexOf(d)<0)return false; var bk=bookOf(sat,st), av=M.availAt(d,sd,bk); var chk=checkSet(sat,st,av); if(!chk.ok)return false; var B=M.bonusFor(sd,bk);
  var r=chk.total||0, label=st.mode==='save'?'儲存累計':st.mode==='delay'?'延後兌換':chk.picks.map(function(p){return p.name}).join('＋');
  var libIds=st.mode==='redeem'?chk.picks.filter(function(p){return p.lib}).map(function(p){return p.id}):[];
  var q=chk.fromB||0, useB=q>0, rm=r-q, exp=chk.exp||0, after=av.avail-rm-exp; var lines=['本週 +'+sat.week+'｜可用 '+av.avail+(B.left?'（另有補回 '+B.left+'）':'')+'｜兌換 '+r+(useB?'（本月 '+rm+'＋補回 '+q+'）':'')+'｜剩餘 '+after+(B.left?'（補回剩 '+(B.left-q)+'）':'')];
  var t=nowTP(); lines.push('結算日 '+d+'（週'+WD[wd(d)]+'）｜所屬週六 '+sd+'｜登記 '+t.date+' '+t.hm);
  if(bk==='old'&&sat.isNew)lines.push('帳本：舊星（舊價目，用到 '+M.oldUntil+'）');
  if(st.mode!=='delay'&&av.carryOpen&&av.carryLeft){ var cu=st.mode==='redeem'?Math.min(av.carryLeft,rm):0;
    lines.push(!cu?'上月結轉 '+av.carryLeft+' 顆本次未使用，已歸零':exp?'上月結轉 '+av.carryLeft+' 顆於本次 '+cu+' 顆使用，其餘 '+exp+' 顆歸零':'上月結轉 '+av.carryLeft+' 顆於本次全數使用'); }
  lines.push('數字為登記當下帳本；之後補登結算日前的星數，以頁面帳本為準');
  if(st.ask)lines.push(obsLine({ask:st.ask}));
  if(st.note&&st.note.trim())lines.push('備註：'+st.note.trim());
  var sum='S-'+r+' '+label+(useB?'（補回 '+q+'）':''), pid='pending-set-'+sd, st0=st;
  S.events.push({id:pid,summary:sum,description:lines.join('\n'),start:{date:d},htmlLink:''}); delete UI.set[sd]; busy=true; refresh();
  H.status('寫入中…'+dateLabel(d)+' '+sum);
  try{
    var weekSet=function(){ return call('list_events',{calendarId:CAL,startTime:sat.ws+'T00:00:00+08:00',endTime:sat.nws+'T00:00:00+08:00',pageSize:50,timeZone:'Asia/Taipei'}).then(function(p){ return ((p&&p.events)||[]).filter(function(ev){return SET_RE.test(String(ev.summary||''))})[0]||null; }); };
    if(await weekSet())throw {code:'exists',message:md(sd)+' 這週已經有結算紀錄，請按「重新讀取」'};
    var cr=await createEv({calendarId:CAL,summary:sum,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,description:lines.join('\n'),notificationLevel:'NONE'},weekSet);
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新讀取」核對'};
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); busy=false;
    /* v13.4.0 回覆平板（kidAck）；換掉的是目標那一項就清掉目標 */
    var pk=st0.mode==='redeem'&&chk.picks?chk.picks[0]:null, pit=pk&&pk.lib?libItems().filter(function(q){ return q.id===pk.id; })[0]:null;
    RUN.kidAck=ackFrom(sat,rq0,st0.mode,pk?{id:pk.lib?pk.id:null,name:chk.picks.map(function(p){return p.name}).join('＋'),icon:pit&&pit.icon||''}:null);
    var g0=RUN.goal; if(st0.mode==='redeem'&&g0&&g0.id&&libIds.indexOf(g0.id)>=0)RUN.goal={id:null,at:nowIso(),by:'redeem'};
    syncNow('settle'); refresh(); remind(true).catch(function(){}); H.status(''); H.toast('已寫入結算 '+dateLabel(d)+' '+sum);
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); UI.set[sd]=st0; busy=false; refresh(); H.status('寫入失敗，已退回：'+errText(e),true); return false; }
  busy=false;
  if(libIds.length){ if(!LIB.state.exists){ H.status('獎勵清單還沒建立，沒有自動下架；建立後請到「獎勵」手動下架',true); return true; }
    libIds.forEach(function(id){ UI.libPend=UI.libPend||{}; UI.libPend[id]={status:'已兌換',onShelf:false}; }); H.render();
    try{ await LIB.markRedeemed(libIds); libIds.forEach(function(id){ delete UI.libPend[id]; }); H.render(); }
    catch(e){ libIds.forEach(function(id){ delete UI.libPend[id]; }); H.render(); H.status('獎勵清單沒更新，請到「獎勵」手動下架（'+errText(e)+'）',true); } }
  return true; }

/* ---------- 兌換庫（同現行管理室） ---------- */
function libPatch(id,patch,fn,done){ UI.libPend=UI.libPend||{}; UI.libPend[id]=Object.assign({},UI.libPend[id]||{},patch); UI.libErr=''; H.render();
  fn().then(function(){ delete UI.libPend[id]; kidviewSync(); H.render(); if(done)done(''); },function(e){ delete UI.libPend[id]; UI.libErr='獎勵沒寫成，已退回：'+errText(e); H.render(); if(done)done(errText(e)); }); }
async function libLoad(){ try{ await LIB.load(); UI.libLoadErr=''; NET.libAt=Date.now(); }catch(e){ UI.libLoadErr=errText(e); } kidviewSync(); H.render(); }
function libAction(a,id){ var it=libItems().filter(function(x){return x.id===id})[0]; if(!it||String(id).indexOf('tmp-')===0)return;
  if(a==='shelf')libPatch(id,{onShelf:!it.onShelf},function(){ return LIB.setShelf(id,!it.onShelf); });
  if(a==='del')libPatch(id,{status:'刪除',onShelf:false},function(){ return LIB.markStatus(id,'刪除'); });
  if(a==='restore')libPatch(id,{status:''},function(){ return LIB.markStatus(id,''); }); }
function libAdd(item,done){ if(!item.name){ UI.libErr='名稱必填'; H.render(); return; }
  var tmp=Object.assign({id:'tmp-'+Date.now()},item); UI.libAdd=(UI.libAdd||[]).concat([tmp]); UI.libErr=''; H.render();
  LIB.saveItem(item).then(function(){ UI.libAdd=UI.libAdd.filter(function(x){return x!==tmp}); kidviewSync(); H.render(); if(done)done('',false); },function(e){ UI.libAdd=UI.libAdd.filter(function(x){return x!==tmp}); UI.libErr=e&&e.saved?errText(e):'新增沒寫成，已退回：'+errText(e); H.render(); if(done)done(errText(e),!!(e&&e.saved)); }); }
/* v14.0.0 編輯一項（層級、名稱、內容、誰陪、螢幕類、圖示、注音） */
function libEdit(id,patch,done){ if(!patch.name){ UI.libErr='名稱必填'; H.render(); return; } libPatch(id,patch,function(){ return LIB.saveItem(Object.assign({id:id},patch)); },done); }
function libCreate(){ if(UI.libBusy)return; UI.libBusy=true; UI.libErr=''; H.render(); LIB.create().then(function(){ UI.libBusy=false; H.render(); H.toast('已建立獎勵清單'); },function(e){ UI.libBusy=false; UI.libErr='建立獎勵清單失敗：'+errText(e); H.render(); }); }

/* ---------- 試算、回顧（同現行管理室） ---------- */
function simTarget(){ var td=M.today, d=td; for(var i=0;i<14;i++){ d=addDays(td,i); if(wd(d)!==6)continue; var s=M.sats.filter(function(x){return x.date===d})[0]; if(s&&s.rec.length)continue; return {sat:d,s:s}; } return null; }
function simSlots(sat){ var out=[]; for(var d=addDays(sat,-5);d<sat;d=addDays(d,1)){ var w=wd(d); if(w===0||w===6||M.off[d]||d<SINCE)continue;
    ['M','N'].forEach(function(sl){ if(M.byKey[d+'|'+sl]||M.exempt[d+'|'+sl])return; out.push({d:d,sl:sl,full:isNewCell(d)?newFull(sl,d):ST.old.slotFull}); }); } return out; }
function pct(x){ return Math.round(Math.max(0,Math.min(1,x))*100)+'%'; }
function monday(d){ var w=wd(d); return addDays(d,-((w+6)%7)); }
function rangeStart(){ var days={'4w':28,'3m':91,'all':100000}[UI.range]; var start=addDays(M.today,-days+1); if(start<SINCE)start=SINCE; return monday(start); }
function weekRates(start){ var weeks=[]; for(var w=start;w<=M.today;w=addDays(w,7))weeks.push({w:w,M:{s:0,f:0,n:0},N:{s:0,f:0,n:0}});
  var idx={}; weeks.forEach(function(x,i){idx[x.w]=i});
  M.stars.forEach(function(s){ if(s.date<start||!s.full)return; if(!((wd(s.date)>=1&&wd(s.date)<=5)||REHEARSAL[s.date]))return; var x=weeks[idx[monday(s.date)]]; if(!x)return; var c=x[s.slot]; c.s+=s.rn; c.f+=s.full; c.n++; });
  return weeks; }
function overTop(start){ var m={}; M.stars.forEach(function(s){ if(s.date<start)return; s.tags.forEach(function(k){ var key=s.slot+'|'+k+'|'+(s.isNew?'n':'o'); if(!m[key])m[key]={k:k,slot:s.slot,old:!s.isNew,c:0,ms:0,mn:0}; var o=m[key]; o.c++; if(s.tmin[k]){o.ms+=s.tmin[k];o.mn++;} }); });
  return Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.c-a.c||(b.ms/(b.mn||1))-(a.ms/(a.mn||1))}).slice(0,5); }
function redeemCount(start){ var m={}, saves=0, delays=0, n=0; M.sets.forEach(function(x){ if(x.date<start)return; n++; if(x.save)saves++; if(x.delay)delays++; x.items.forEach(function(it){ if(/儲存|延後/.test(it))return; var pr=itemInfo(it); if(!m[it])m[it]={k:it,c:0,n:pr?pr.n:null,old:!!(pr&&pr.old)}; m[it].c++; }); });
  return {list:Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.c-a.c}),saves:saves,delays:delays,n:n}; }
/* 平板定時提醒（同現行管理室） */
var RM_OPTS=[['', '照設定表'],['0','關'],['20','20 秒'],['30','30 秒'],['60','1 分'],['120','2 分']], RM_DAYS=14, RM_HOT=2;
function remindKey(slot,k){ return slot+'|'+k; }
function remindStats(){ var from=addDays(M.today,-(RM_DAYS-1)), o={}; (M.stars||[]).forEach(function(s){ if(!s.isNew||!s.score||s.date<from||s.date>M.today)return;
  s.score.per.forEach(function(p){ if(!p.def||p.def.kind!=='timed'||p.r.state!=='done'||p.r.stars==null||p.r.noStar)return; var k=remindKey(s.slot,p.def.k), q=o[k]||(o[k]={done:0,miss:0}); q.done++; if(+p.r.stars<E.fullOf(ST,p.def))q.miss++; }); });
  return o; }
function remindSteps(slot){ var asWed=slot==='M'&&(wedFlag(M.today+'|M')||!!((fdGet(M.today+'|M')||{}).asWed)); return E.daySteps(ST,slot,M.today,'',asWed).filter(function(df){ return df.kind==='timed'; }); }
function setRemind(rk,rv){ var nr=Object.assign({},RUN.remind||{}); if(rv==='')delete nr[rk]; else nr[rk]=+rv; RUN.remind=Object.keys(nr).length?nr:null; syncNow('remind'); H.render(); }
function setRun(f,v){ RUN[f]=v; syncNow(f); H.render(); }
/* v14.11.0 平板的回顧（整格送出後的總結）還開著嗎：今天送出的正式格、還沒按過「結束回顧」；大人按了就記 sumEnd，平板讀到才收（工單 SK-025） */
function sumOpen(date,slot){ var l=RUN.lastSlotDone, e=RUN.sumEnd; if(!l||l['try']||l.date!==date||l.slot!==slot||l.date!==M.today)return false; return !!l.hold&&!(e&&e.of===l.at); } /* 比的是那一次送出的時刻（of），不比兩支手機的時鐘 */
function sumEndNow(date,slot){ if(!sumOpen(date,slot))return false; setRun('sumEnd',{date:date,slot:slot,of:RUN.lastSlotDone.at,at:nowIso()}); return true; }
/* v13.4.0 大人改目標（平時由他在平板週六結算時選）；清掉時存 {id:null}＋時刻 */
function setGoal(q,by){ RUN.goal=q?{id:q.id,name:q.name,price:q.n,tier:q.tier,at:nowIso(),by:by||'adult'}:{id:null,at:nowIso(),by:by||'adult'}; syncNow('goal'); kidviewSync(); H.render(); }

/* ---------- v13.4.0 平板週六結算：給平板看的 kidview、他選的目標、他的申請、回覆 ---------- */
/* 要結算的那一週＝今天以前最近的週六（週六到下週五）；平板看 settled 決定要不要顯示結算卡 */
function lastSatOf(td){ return addDays(td,-((wd(td)+1)%7)); }
function settleSat(){ if(!M)return null; var sd=lastSatOf(M.today); return M.sats.filter(function(x){ return x.date===sd; })[0]||null; }
function shelfView(){ var per=Math.max(1,+ST.shelfPerTier||3), out=[];
  ST.tiers.forEach(function(t){ shelfItems().filter(function(it){ return it.tier===t; }).slice(0,per).forEach(function(it){ out.push({id:it.id,name:it.name,tier:t,icon:it.icon||'',zy:it.zhuyin||''}); }); });
  return out; }
function kidviewObj(){ if(!M||!M.NEWL)return null; var s=settleSat();
  return {v:1,today:M.today,avail:availNow(),settleWeek:s?s.date:null,settled:s?!!s.rec.length:false,week:s?s.week:0,cx:s?(s.wx||0):0,
    tiers:ST.tiers.map(function(t){ var p=ST.prices[t]||{}; return {tier:t,label:p.label||'',price:+p.price||0,icon:p.icon||'',zy:p.zhuyin||''}; }),items:shelfView()}; }
var KV_SIG='';
/* 這台算出來的跟上次寫的不一樣才寫（兩台手機各寫各的，不互相追） */
function kidviewSync(){ try{ if(!M||!LIB||!LIB.state||!LIB.state.loaded)return; var o=kidviewObj(); if(!o)return; var sig=JSON.stringify(o); if(sig===KV_SIG)return; KV_SIG=sig;
  var cur=RUN.kidview?Object.assign({},RUN.kidview):null; if(cur)delete cur.at; if(cur&&JSON.stringify(cur)===sig)return;
  RUN.kidview=Object.assign(o,{at:nowIso()}); syncNow('kidview'); }catch(e){ console.error('kidview',e); } }
/* 他在平板送的申請（還沒回覆、而且是現在要結算的那一週）；sd 有給就只看那一週 */
function kidReq(sd){ var f=NET.kid, rq=f&&f.req; if(!rq||!rq.at||!rq.week||(rq.kind!=='redeem'&&rq.kind!=='save'))return null; if(sd&&rq.week!==sd)return null;
  var ak=RUN.kidAck; if(ak&&ak.req===rq.at)return null; var s=M&&M.sats.filter(function(x){ return x.date===rq.week; })[0]; if(!s||s.rec.length)return null;
  var it=libItems().filter(function(q){ return q.id===rq.id; })[0], pr=it?ST.prices[it.tier]:null;
  return Object.assign({},rq,{name:it?it.name:'',price:pr?pr.price:null,item:it||null}); }
/* 他在平板換了目標（最近一次；by:'kid' 才算）：給大人頁顯示「他把目標換成…」 */
function kidGoalNote(){ var g=RUN.goal; return g&&g.id&&g.by==='kid'?{prevName:g.prevName||''}:null; }
function ackFrom(s,rq,mode,pick){ var res=mode==='redeem'?'redeemed':mode==='save'?'saved':'declined', o={at:nowIso(),req:rq?rq.at:null,week:s.date,result:res,id:null,name:'',icon:''};
  if(res==='redeemed'&&pick){ o.id=pick.id||null; o.name=pick.name||''; o.icon=pick.icon||''; } return o; }
/* 讀到 kid.json：套用他選的目標；他的申請那一週已經結算（別處寫的）就補回覆 */
function kidSettle(f){ if(!M||!f)return; var ch=false;
  var gp=f.goalPick; if(gp&&gp.id&&gp.at){ var g=RUN.goal, gat=g&&g.at?Date.parse(g.at)||0:0, pat=Date.parse(gp.at)||0;
    if(pat>gat&&!RUN.goalLock){ /* v14.11.0 關掉「孩子可以自己選目標」時不套用 */ var q=cardsFor(true).filter(function(c){ return c.id===gp.id; })[0]; if(q){ var pg=goalOf(); RUN.goal={id:q.id,name:q.name,price:q.n,tier:q.tier,at:gp.at,by:'kid',prevName:pg&&pg.id!==q.id?pg.name:''}; ch=true; feed('平板','目標換成 '+q.name,pat); } } }
  var rq=f.req; if(rq&&rq.at&&rq.week&&!(RUN.kidAck&&RUN.kidAck.req===rq.at)){ var s=M.sats.filter(function(x){ return x.date===rq.week; })[0];
    if(s&&s.rec.length){ var x=s.rec[0], mode=x.save?'save':x.delay?'delay':'redeem', it=mode==='redeem'?libItems().filter(function(q){ return x.items.indexOf(q.name)>=0; })[0]:null;
      RUN.kidAck=ackFrom(s,rq,mode,it?{id:it.id,name:it.name,icon:it.icon}:{name:x.items.join('＋')}); ch=true; } }
  var rs=rq&&rq.at?rq.at:''; if(rs!==UI.kidReqSig){ UI.kidReqSig=rs; if(kidReq())H.chime('req','r|'+rs,Date.parse(rs)||0,{step:(kidReq()||{}).name||''}); H.render(); }
  if(ch){ syncNow('kid'); kidviewSync(); H.render(); } }

/* ---------- 漏登與結算提醒（同現行管理室） ---------- */
function winStart(sat,off){ var st=sat, d=addDays(sat,-1); while(off[d]){ st=d; d=addDays(d,-1); } return st; }
function tpAt(ms){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':00'; }
function remText(kind,d,slot){ if(kind==='set')return T('reminder_settle',{md:md(d),url:PAGE_URL+'#set'});
  return T('reminder_slot',{md:md(d),slotname:slot==='M'?'早上':'晚上',tag:slot+'+',url:PAGE_URL}); }
function remTitle(kind,d,slot){ return (kind==='set'?'補記結算 ':'補登星數 ')+md(d)+' '+(kind==='set'?'週':slot==='M'?'早':'晚'); }
var REM={warn:'',msg:''};
async function remDel(id){ var inp={calendarId:CAL,eventId:id,notificationLevel:'NONE'}; try{ return (await GA.callTool('Google Calendar','delete_event',inp)).payload; }catch(e){ if(!(e&&e.retryable))throw e;
  await new Promise(function(r){setTimeout(r,900)}); try{ return (await GA.callTool('Google Calendar','delete_event',inp)).payload; }catch(e2){ if(e2&&e2.code==='not_found')return {}; throw e2; } } }
function remOpen(ti,today){ return function(){ return listAll(CAL,today,addDays(today,2)).then(function(evs){ return evs.filter(function(ev){ var sm=String(ev.summary||''), m=sm.match(REM_RE); return m&&!m[1]&&sm.trim()===ti; })[0]||null; }); }; }
async function remind(quiet){
  if(UI.try)return '試跑中，不檢查提醒';
  var t=nowTP(), today=t.date, from=addDays(today,-6), to=addDays(today,1);
  var both=await Promise.all([listAll(CAL,addDays(from,-7),to),listAll(HOL,addDays(today,-20),addDays(today,9))]); var evs=both[0], off={};
  both[1].forEach(function(h){ if(/國定假日/.test(h.description||''))off[evDate(h)]=1; });
  var has={}, setDays=[], rems=[];
  evs.forEach(function(ev){ var sm=String(ev.summary||''), d=evDate(ev), m;
    if((m=sm.match(STAR_RE)))has[d+'|'+m[1].toUpperCase()]=1;
    else if((m=sm.match(EXEMPT_RE))){ if(m[1])has[d+'|'+m[1].toUpperCase()]=1; else {has[d+'|M']=1;has[d+'|N']=1;} }
    else if(SET_RE.test(sm))setDays.push(d);
    else if((m=sm.match(REM_RE)))rems.push({id:ev.id,title:sm.replace(/^\s*✓\s*(重複\s*)?/,'').trim(),closed:!!m[1],timed:!!(ev.start&&ev.start.dateTime),start:(ev.start&&(ev.start.dateTime||ev.start.date))||'',mmdd:m[4]+'/'+m[5],kind:m[3]==='補記結算'?'set':'star',slot:m[6]==='早'?'M':m[6]==='晚'?'N':''}); });
  function workday(d){ var w=wd(d); return w!==0&&w!==6&&!off[d]&&d>=SINCE&&!REHEARSAL[d]; }
  var need={}, inRange={};
  for(var d=from;d<=today;d=addDays(d,1)){
    if(workday(d))['M','N'].forEach(function(sl){ var ti=remTitle('star',d,sl); inRange[ti]=1; if((d<today||t.hm>=DUE[sl])&&!has[d+'|'+sl])need[ti]={kind:'star',d:d,slot:sl}; });
    if(wd(d)===6&&d>=SINCE){ var ws=winStart(d,off), ti2=remTitle('set',d,''); inRange[ti2]=1; var nws=winStart(addDays(d,7),off), dn=setDays.some(function(x){return x>=ws&&x<nws}); if((d<today||t.hm>=SET_AT)&&!dn)need[ti2]={kind:'set',d:d,slot:''}; } }
  var created=0, closed=0, dupN=0;
  for(var ti in need){ if(rems.some(function(r){return r.title===ti&&!r.closed}))continue; var n=need[ti];
    var st=Math.ceil((Date.now()+1000)/60000)*60000;
    await createEv({calendarId:CAL,summary:ti,startTime:tpAt(st),endTime:tpAt(st+15*60000),timeZone:'Asia/Taipei',description:remText(n.kind,n.d,n.slot),availability:'AVAILABILITY_FREE',overrideReminders:[{method:'popup',minutes:0}],notificationLevel:'NONE'},remOpen(ti,today)); created++; }
  var gone={};
  for(var i=0;i<rems.length;i++){ var r=rems[i]; if(!r.timed||!inRange[r.title])continue; if(!r.closed&&need[r.title])continue;
    await remDel(r.id); gone[r.id]=1; closed++; }
  { var again=(created?await listAll(CAL,from,to):evs).filter(function(ev){return !gone[ev.id]}), groups={};
    again.forEach(function(ev){ var sm=String(ev.summary||''), m=sm.match(REM_RE); if(!m||m[1]||!(ev.start&&ev.start.dateTime))return; (groups[sm.trim()]=groups[sm.trim()]||[]).push(ev); });
    for(var g in groups){ var arr=groups[g]; if(arr.length<2)continue; arr.sort(function(a,b){var x=(a.start&&a.start.dateTime)||'',y=(b.start&&b.start.dateTime)||'';return x<y?-1:x>y?1:String(a.id)<String(b.id)?-1:1});
      for(var k=1;k<arr.length;k++){ await remDel(arr[k].id); dupN++; } } }
  var open=Object.keys(need).length;
  REM.warn=dupN?'已刪除 '+dupN+' 筆重複提醒':'';
  var msg='星星提醒 '+REM_VER+'：'+(open?'待補 '+open+' 項':'沒有待補')+(created?'，新建 '+created:'')+(closed?'，刪除 '+closed:'')+(dupN?'｜'+REM.warn:'');
  REM.msg=msg; if(quiet&&(created||closed||dupN))H.toast(msg);
  return msg; }

/* ---------- 讀取 ---------- */
async function load(){ if(busy)return; busy=true; UI.loading=true; H.status('先檢查漏登與結算提醒…');
  var rmsg=''; try{ rmsg=await remind(false); }catch(e){ rmsg='提醒檢查失敗：'+errText(e); REM.msg=rmsg; }
  H.status('讀取'+CAL_LBL+'…');
  try{ var t=nowTP(), hf=addDays(t.date,-20); if(SINCE<hf)hf=SINCE; /* v14.3.0 放假日從 since 起都要知道，過去的格才拿得到對的步驟 */ var r=await Promise.all([listAll(CAL,addDays(t.date,-365),addDays(t.date,8)),listAll(HOL,hf,addDays(t.date,16))]);
    S.events=r[0].map(slim); S.holidays=r[1].map(function(h){return {summary:h.summary,description:h.description||'',start:h.start}}); S.at=t.date+' '+t.hm; lsSet(S);
    S.msg=S.events.length+' 筆'+CAL_LBL+'事件｜'+rmsg; NET.calAt=t.hm; busy=false; UI.loading=false; refresh(); if(/失敗/.test(rmsg))H.status(rmsg,true); else { H.status(''); if(/新建|刪除/.test(rmsg))H.toast(rmsg); }
  }catch(e){ busy=false; UI.loading=false; H.status('讀取失敗：'+errText(e)+'。確認已登入、'+CAL_LBL+'有分享給這個帳號後按「重新讀取」',true); }
  busy=false; UI.loading=false; }

/* ---------- 試跑（不寫日曆） ---------- */
function tryMark(v){ try{ if(v)localStorage.setItem(TRY_KEY,JSON.stringify(v)); else localStorage.removeItem(TRY_KEY); }catch(e){} }
function tryShow(v){ UI.try={slot:v.slot,date:v.date,key:v.key}; UI.trySent=null; H.tryChanged(); H.render(); }
/* v13.1.0：晚上的試跑先問在家吃／外食（mode），不再默默照在家；cur 指向試跑那格 */
function tryEnter(slot,wed,mode,late){ UI.tryWed=!!wed; var today=nowTP().date, key='try|'+today+'|'+slot, d=fdGet(key);
  if(!d||d.sys!==12)d=ndFromStar(null); var pn=slot==='M'?fdGet('try|'+addDays(today,-1)+'|N'):null; d.asWed=!!UI.tryWed||!!(pn&&pn.tryWedNext&&wd(today)!==3); d['try']=true;
  if(slot==='N'&&(mode==='在家'||mode==='外食')){ d.mode=mode; d.modeSet=true; }
  if(slot==='N'&&late!=null){ if(late)d.late=true; else delete d.late; d.lateSet=true; } /* v13.7.4 試跑開始時一起選晚歸 */
  delete d.submitted; setCur(today,slot,true);
  tryMark({slot:slot,date:today,key:key}); fdSet(key,d,true); tryShow({slot:slot,date:today,key:key}); }
/* v13.7.3 重新打開不再默默回到試跑：先問（UI.tryAsk＝{slot,date,key,n}；app.js 自動開「剛才在試跑」的抽屜），選了才回到試跑或結束試跑 */
function tryResume(){ if(UI.try||UI.tryAsk)return; var v=null; try{ v=JSON.parse(localStorage.getItem(TRY_KEY)||'null'); }catch(e){}
  if(!v||!v.key)return; var d=fdGet(v.key);
  if(v.date!==nowTP().date||!d||d.sys!==12){ tryMark(null); return; }
  UI.tryAsk={slot:v.slot,date:v.date,key:v.key,n:(d.steps||[]).filter(isRecorded).length}; H.render(); }
function tryResumeGo(){ var v=UI.tryAsk; UI.tryAsk=null; if(!v)return; var d=fdGet(v.key); if(!d||d.sys!==12||v.date!==nowTP().date){ tryMark(null); H.render(); return; }
  UI.tryWed=!!d.asWed; setCur(v.date,v.slot,true); syncNow('_cur'); tryShow(v); if(d.submitted)UI.trySent={key:v.key,at:Date.now()}; H.toast('回到試跑'); }
function tryLeave(){ tryMark(null); UI.try=null; UI.tryAsk=null; UI.trySent=null; H.tryChanged(); H.render(); }
function tryEnd(){ fdDelOnly(Object.keys(fdAll()).filter(function(k){ return /^try\|/.test(k); }));
  if(RUN.running&&RUN.running['try'])RUN.running=null; if(RUN.lastDone&&RUN.lastDone['try'])RUN.lastDone=null;
  tryLeave(); var rk=liveKey(), rd=rk?fdGet(rk):null, rp=fkParts(rk); if(rd&&!rd.submitted)setCur(rp.date,rp.slot,false); else if(!RUN.cur||RUN.cur['try'])setCur(null);
  syncNow('_try'); H.toast('已結束試跑，試跑草稿已清除'); }
/* v13.7.3 把這次試跑轉成正式：試跑那格（今天）照搬到同一格的正式草稿，計時中的那一步接著算；
   正式那格已寫日曆、免登、已有記錄（任何一台）、不是新制、早上的試跑過了晚上開放時刻、時段還沒開放 → 不轉，回傳原因（空字串＝轉好了） */
function tryPromoteWhy(){ var u=UI.try||UI.tryAsk; if(!u)return '現在不在試跑'; if(!M)return '資料還在讀取，等一下再按'; var kp=fkParts(u.key), rk=kp.date+'|'+kp.slot, nm=kp.slot==='M'?'今早':'今晚', td=fdGet(u.key), tn=nowTP(), rd=fdGet(rk);
  if(!kp.isTry||!td||td.sys!==12)return '找不到試跑的紀錄';
  if(td.submitted)return '這次試跑已經試跑送出了，不能轉成正式';
  if(kp.date!==tn.date||kp.date!==M.today)return '這次試跑不是今天的，不能轉成正式';
  if(!isNewCell(kp.date))return '今天不是新制的格，不能轉成正式';
  if(kp.slot==='M'&&tn.hm>=OPEN_FLOW.N)return '已經過了晚上開始的時刻，早上的試跑不能轉成正式';
  if(!slotOpen(kp.date,kp.slot))return OPEN_FLOW[kp.slot]+' 以後才能記正式的'+nm;
  if(M.byKey[rk])return '正式的'+nm+'已經寫進日曆了，不能轉';
  if(M.exempt[rk])return '正式的'+nm+'已經設成免登，不能轉';
  if(rd&&(rd.sys!==12||(rd.steps||[]).length||rd.submitted))return '正式的'+nm+'已經有記錄（可能是另一台記的），不能轉；請結束試跑，到正式的那格記';
  return ''; }
function tryPromote(){ var why=tryPromoteWhy(); if(why){ H.toast(why,null,'bad'); return false; }
  var u=UI.try||UI.tryAsk, kp=fkParts(u.key), rk=kp.date+'|'+kp.slot, same=function(o){ return !!o&&o['try']&&o.date===kp.date&&o.slot===kp.slot; };
  var d=JSON.parse(JSON.stringify(fdGet(u.key))); delete d['try']; delete d.tryWedNext; delete d.submitted; delete d.sdel; delete d.at; delete d.seedAt; d.from='local';
  (d.steps||[]).forEach(function(st){ delete st.at; if(st.kpb)st.kpb['try']=false; });
  /* 先改 RUN（送同步時照這台的寫）：計時中那一步改指正式格，接著算 */
  if(RUN.running&&RUN.running['try']){ if(same(RUN.running)){ RUN.running=Object.assign({},RUN.running); delete RUN.running['try']; } else RUN.running=null; }
  if(RUN.lastDone&&RUN.lastDone['try']){ if(same(RUN.lastDone)){ RUN.lastDone=Object.assign({},RUN.lastDone); delete RUN.lastDone['try']; } else RUN.lastDone=null; }
  if(RUN.lastSlotDone&&RUN.lastSlotDone['try'])RUN.lastSlotDone=null;
  setCur(kp.date,kp.slot,false); UI.nask=null; UI.nafter=null; UI.nundoF=null; UI.checkFor=null;
  fdDelOnly(Object.keys(fdAll()).filter(function(k){ return /^try\|/.test(k); }));
  fdRestore(rk,d); /* 正式格若曾被刪（墓碑）也接得回來；會馬上送同步 */
  tryLeave(); feed('你','試跑轉成正式的'+(kp.slot==='M'?'今早':'今晚')); H.toast('已轉成正式的'+(kp.slot==='M'?'今早':'今晚')+'，接著記；送出時才寫日曆'); return true; }

/* ---------- 「現在」頁看的那一格 ---------- */
/* 試跑中＝試跑那格；否則今天：有還沒送出的草稿（晚上優先）就是那格；過了晚上開放時刻是晚上；早上開放後、早上還沒登記是早上；其餘看下一格 */
function liveKey(){ if(UI.try)return UI.try.key; return realKey(); }
/* v13.1.0 不管試跑時「現在」頁會看的真格；todayLive＝今天正在進行的那一格（紀錄頁點它不開補登，改到「現在」頁） */
function todayLive(key){ var kp=fkParts(key); return !kp.isTry&&!!M&&kp.date===M.today&&key===realKey(); }
function realKey(){ if(!M)return null; var tn=nowTP(), td=tn.date, hm=tn.hm;
  var dN=fdGet(td+'|N'), dM=fdGet(td+'|M');
  if(dN&&!dN.submitted)return td+'|N'; if(dM&&!dM.submitted&&!M.byKey[td+'|M']&&hm<OPEN_FLOW.N)return td+'|M';
  if(hm>=OPEN_FLOW.N)return td+'|N';
  if(hm>=OPEN_FLOW.M&&!M.byKey[td+'|M']&&!M.exempt[td+'|M'])return td+'|M';
  if(hm>=OPEN_FLOW.M)return td+'|N';
  return td+'|M'; }
/* 開始今早／今晚：今天的新制格一打開就有草稿（駕駛艙才顯示圖卡）；空草稿 at:0，別台已經記的不會被蓋掉 */
/* v13.1.0：晚上要先選在家吃／外食（mode）才開格；草稿記 modeSet，cur 指向這一格 */
/* v13.7.4 late＝開格時一起選的晚歸（true／false＝回答過，記 lateSet；null＝沒選，不動） */
function openCell(key,mode,late){ withKey(key,function(){ var kp=fkParts(key), ms=kp.slot==='N'&&(mode==='在家'||mode==='外食'), ls=kp.slot==='N'&&late!=null; if(kp.slot==='N'&&!ms)return; if(!kp.isTry)setCur(kp.date,kp.slot,false);
  if(!kp.isTry&&isNewCell(kp.date)&&!M.byKey[key]&&!fdGet(key))fdSeed(key,Object.assign(ndFromStar(null),{from:'local'},wedFlag(key)?{asWed:true}:{},ms?{mode:mode,modeSet:true}:{},ls?(late?{late:true,lateSet:true}:{lateSet:true}):{}));
  else if(ms){ var d=curND(), ch=false; if(d.mode!==mode||!d.modeSet){ d.mode=mode; d.modeSet=true; ch=true; } if(ls&&(!!d.late!==!!late||!d.lateSet)){ if(late)d.late=true; else delete d.late; d.lateSet=true; ch=true; } if(ch)saveND(d,true); else syncNow('_cur'); }
  else syncNow('_cur'); }); H.render(); }
/* 改這一格（v14.3.0）：先照日曆的內容打開，真的改了才存成草稿（curND／curFD 沒有草稿時就拿日曆的）。離開時 leaveEdit */
function reopenCell(key){ if(M&&M.byKey[key])UI.reo=key; H.render(); }
function leaveEdit(){ UI.reo=null; }
/* 「現在」頁這一格要畫的內容：草稿（v14.6.1 補登到一半的不算）；沒有草稿、但按了「改這一格」就是日曆的內容；都沒有回 null */
function draftOf(key){ var d0=fdGet(key); return isMk(key,d0)?null:d0||(UI.reo===key&&M&&M.byKey[key]?curND(key):null); }
/* v13.1.0：清除草稿一併清掉指向那一格的 running 與 cur */
function clearDraft(key){ var kp=fkParts(key); if(runCell(kp))RUN.running=null; if(curIs(kp))setCur(null); if(UI.reo===key)UI.reo=null; fdDel(key); if(UI.nflash)delete UI.nflash[key]; H.render(); }
/* v13.1.0 選檔授權後重讀同步檔、補寫這台的變動 */
function retrySync(){ NET.needPick=false; NET.lastErr=''; H.status(''); return syncRestore().then(function(ch){ H.render(); markDirty('_pick'); SY.now(liveObj); return ch; }); }

/* ---------- 讀平板（kid.json；同現行管理室的 kidPoll，另讀心跳） ---------- */
var CHIME_FRESH=120000;
function hbMs(v){ if(v==null||v==='')return 0; if(typeof v==='number')return v; var n=+v; if(isFinite(n)&&n>1e12)return n; return Date.parse(v)||0; }
var kidPollT=null, kidPollBusy=false;
function kidPoll(){ clearTimeout(kidPollT); kidPollT=setTimeout(kidPoll,Math.max(0.5,+ST.managerPollSec||1)*1000);
  if(kidPollBusy||!M||!window.KIDFILE||!tokenOk())return; var lk=liveKey(); if(!lk)return; var kp=fkParts(lk);
  var watching=kp.date===M.today&&(kp.isTry||isNewCell(kp.date))&&(kp.isTry||started(lk));
  /* 沒有開著的格時放慢：每 10 秒讀一次（只為了心跳與錯誤） */
  if(!watching&&UI.tabDown)tabletWatch(false);
  if(!watching&&Date.now()-NET.kidReadAt<10000)return;
  kidPollBusy=true;
  window.KIDFILE.read().then(function(f){ kidPollBusy=false; NET.kidReadAt=Date.now(); var tg0=tabletGot(); NET.kid=f||null;
    var hb=f?hbMs(f.hb):0; NET.hb=hb;
    if(watching)withKey(lk,function(){ kidApply(f,kp,lk); });
    kidSettle(f); /* v13.4.0 */
    var ke=null, ea=f&&f.err?Date.parse(f.errAt)||0:0; if(ea&&Date.now()-ea<15*60000)ke={msg:String(f.err),hm:new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ea))};
    var keS=ke?ke.hm+ke.msg:'', keO=UI.kidErr?UI.kidErr.hm+UI.kidErr.msg:'';
    if(keS!==keO){ UI.kidErr=ke; H.render(); }
    tabletWatch(watching); if(tabletGot()!==tg0)H.render();
  }).catch(function(){ kidPollBusy=false; }); }
function kidApply(f,kp,lk){ var d=curND(), pick=null;
  var kme=function(o){ return !!o&&o.date===kp.date&&o.slot===kp.slot&&!!o['try']===kp.isTry; };
  var nm=function(k){ return k||''; };
  if(f&&kme(f.kpause)&&f.kpause.id&&!f.kpause.e)H.chime('kpause','k|'+f.kpause.id,+f.kpause.s||0,{step:nm(f.kpause.k)});
  if(f&&kme(f.kmove)&&+f.kmove.at>0)H.chime('move','m|'+f.kmove.at,+f.kmove.go||0,{step:nm(f.kmove.k)});
  var kx={date:kp.date,slot:kp.slot,isTry:kp.isTry,d:d}, kch=!!(f&&f.kpause&&kidPauseApply(kx,d,f.kpause)), rk=runningOf(d,kp);
  if(rk&&rk.kpb&&rk.kpo===rk.kpb.id&&Date.now()>=E.kidEndMs(ST,kp.date,rk.kpb,rk.kpx)&&kidPauseApply(kx,d,rk.kpb))kch=true;
  /* v14.11.0 會問一句的暫停：到提醒那一刻手機響一次（同一段每按一次「繼續暫停」再響一次）；到期還停著就從到期那一刻接著計時 */
  var ka=kpAskOf(kx,rk); if(ka){ if(Date.now()>=ka.end){ nResume(kx,rk,ka.end); feed('平板','暫停太久，接著計時 '+E.nameOf(rk)); kch=true; } else if(Date.now()>=ka.ask)H.chime('kpask','ka|'+ka.id+'|'+ka.end,ka.ask,{step:nm(rk.k)}); }
  if(kx.isTry||liveNow(kp.date,kp.slot,d)){ var sb=d.steps.filter(function(q){ return q.mv&&!q.e&&!q.st&&(!q.mv.go||q.mv.src==='auto'); })[0], km=f&&f.kmove;
    if(sb){ var au=mvAuto(sb), kgo=km&&km.date===kp.date&&km.slot===kp.slot&&!!km['try']===kp.isTry&&km.k===sb.k&&(km.rep||1)===E.repOf(sb)&&+km.at===+sb.mv.at&&+km.go>=+sb.mv.at?Math.min(+km.go,au):null;
      if(!sb.mv.go){ if(kgo){ mvApply(kx,d,sb,kgo,'kid'); kch=true; } else if(Date.now()>=au+MV_GRACE){ mvApply(kx,d,sb,au,'auto'); kch=true; H.chime('move','m|'+sb.mv.at,au,{step:sb.k}); } }
      else if(kgo&&kgo<+sb.mv.go&&!sb.pausedAt&&!(+sb.pausedMs>0)){ mvApply(kx,d,sb,kgo,'kid'); kch=true; } } }
  d.steps.forEach(function(q){ if(q.mv&&q.mv.go&&(q.mv.src==='kid'||q.mv.src==='auto'))H.chime('move','m|'+q.mv.at,+q.mv.go,{step:q.k}); });
  if(kch)saveND(d,true);
  var pat=null; if(f&&f.pick&&f.date===kp.date&&f.slot===kp.slot&&!!f['try']===kp.isTry&&(Date.parse(f.at)||0)>(d.lastStartAt||0)&&!runningOf(d,kp)&&(!d.adjAt||E.daySteps(ST,kp.slot,kp.date,d.mode,d.asWed,d).some(function(q){ return q.k===f.pick; }))){ /* v14.2.0 今天拿掉的步驟不算他選的 */ var fs0=findSt(d,f.pick+'|1'); if(!isRecorded(fs0)||(fs0.hold&&!fs0.e)){ pick=f.pick; pat=Date.parse(f.at)||null; } }
  UI.kidPickAt=pick?pat:null;
  if(pick&&pick!==UI.kidPick)feed('平板','選了 '+pick,pat||Date.now());
  if(pick)H.chime('pick','p|'+kp.date+'|'+kp.slot+'|'+(kp.isTry?1:0)+'|'+f.at+'|'+pick,pat||0,{step:pick});
  if(pick!==(UI.kidPick||null)){ UI.kidPick=pick; H.render(); } }
/* 平板沒回應：有心跳欄（hb）而且今天這格開著、心跳超過 meta tablet_timeout_sec（預設 120 秒）沒更新；同一次斷線只響一次 */
var TAB_TIMEOUT=(function(){ var t=String((ST.meta||{}).tablet_timeout_sec||'').trim(); return /^\d+$/.test(t)&&+t>=20?+t:120; })();
function tabletState(){ var hb=NET.hb||0; if(!hb)return {known:false}; var age=Math.max(0,Date.now()-hb); return {known:true,age:age,down:age>TAB_TIMEOUT*1000,seen:NET.kid?NET.kid.seen:null}; }
function tabletWatch(watching){ var t=tabletState(); var was=!!UI.tabDown; UI.tabDown=watching&&t.known&&t.down; if(UI.tabDown&&!was)H.chime('offline','o|'+(NET.hb||0),Date.now(),{}); if(UI.tabDown!==was)H.render(); }
/* 平板已收到：kid.json 的 seen（平板最後讀到的 live.json 更新時刻）不早於這台最後寫成的那一版 */
var SEEN_GRACE_MS=15000; // 剛寫入 15 秒內平板還沒讀到不算「還沒收到」（平板每 2 秒讀一次、送出後這裡每 10 秒讀一次 kid）
function tabletGot(){ var b=NET.lastBody, k=NET.kid; if(!b||!b.updatedAt||!k||k.seen==null)return null; var s=Date.parse(k.seen)||+k.seen||0, u=Date.parse(b.updatedAt)||0; if(s>=u)return true; return (Date.now()-u<SEEN_GRACE_MS)?null:false; }

/* ---------- 對外 ---------- */
function setHooks(h){ Object.assign(H,h||{}); }
function start(){ var c=lsGet(); if(c&&c.events){ S=c; try{ refresh(); H.status('先顯示上次讀取的資料（'+S.at+'）'); }catch(e){} }
  syncRestore().then(function(ch){ if(ch&&M)H.render(); }).finally(function(){ tryResume(); load(); libLoad(); kidPoll(); livePoll(); }); }
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ kidPollBusy=false; kidPoll(); pullLive(); } });

window.MG={
  ST:ST, E:E, R_NEW:R_NEW, R_OLD:R_OLD, SITU:SITU, EX_REASONS:EX_REASONS, MOODS:MOODS, ASKS:ASKS, WD:WD, PAUSE_REASONS:PAUSE_REASONS, KPA:KPA, kpaNote:kpaNote, kpbNote:kpbNote, kpAskOf:kpAskOf, MV:MV, UNDO_MS:UNDO_MS, LCAP_TAG:LCAP_TAG, RM_OPTS:RM_OPTS, RM_HOT:RM_HOT, RM_DAYS:RM_DAYS, CAL_LBL:CAL_LBL, STORY:STORY, ANCHOR:ANCHOR, LAST:LAST,
  get M(){ return M; }, get S(){ return S; }, RUN:RUN, UI:UI, NET:NET, REM:REM, get busy(){ return busy; },
  esc:esc, pad:pad, md:md, wd:wd, addDays:addDays, nowTP:nowTP, hm2m:hm2m, m2hm:m2hm, T:T, errText:errText, pct:pct,
  setHooks:setHooks, start:start, load:load, libLoad:libLoad, refresh:refresh, syncNow:syncNow, pendingCount:pendingCount, tokenOk:tokenOk,
  fdGet:fdGet, fkParts:fkParts, isNewCell:isNewCell, slotOpen:slotOpen, liveNow:liveNow, liveKey:liveKey, realKey:realKey, todayLive:todayLive, isMk:isMk, started:started, openCell:openCell, reopenCell:reopenCell, leaveEdit:leaveEdit, draftOf:draftOf, clearDraft:clearDraft, retrySync:retrySync,
  nctx:nctx, curND:curND, findSt:findSt, skey:skey, runningOf:runningOf, waitingOf:waitingOf, standbyOf:standbyOf, mvPending:mvPending, mvAuto:mvAuto, isRecorded:isRecorded, checksOf:checksOf, checksOk:checksOk, canUnfin:canUnfin, segNet:segNet, runPms:runPms, rangeText:rangeText, sStars:sStars, kidWaitFor:null,
  act:act, setTime:setTime, setWake:setWake, setEarly:setEarly, setText:setText, busyAt:busyAt, nLines:nLines, slotSummary:slotSummary, pickTotal:pickTotal, pickText:pickText, wedFlag:wedFlag, wedRecorded:wedRecorded,
  oldCtx:oldCtx, oldAct:oldAct, writeFlow:writeFlow, flowSteps:flowSteps, timeEval:timeEval,
  restOf:restOf, GDN:GDN, groundEnd:groundEnd, groundWeekEnd:groundWeekEnd, groundNow:groundNow, writeGround:writeGround, groundUndo:groundUndo, /* v14.8.0 */
  writeExempt:writeExempt, writeSet:writeSet, satBonusCfg:satBonusCfg, satBonusAdd:satBonusAdd, satBonusUndo:satBonusUndo, cxOn:cxOn, cxSum:cxSum, setSt:setSt, checkSet:checkSet, cardsFor:cardsFor, bookOf:bookOf, dateLabel:dateLabel, itemInfo:itemInfo, ledgerNow:ledgerNow, obsText:obsText, obsSteps:obsSteps, parseNote:parseNote,
  libItems:libItems, libAction:libAction, libAdd:libAdd, libEdit:libEdit, libCreate:libCreate,
  simTarget:simTarget, simSlots:simSlots, weekRates:weekRates, overTop:overTop, redeemCount:redeemCount, rangeStart:rangeStart, weekStart:weekStart, weekStars:weekStars, goalOf:goalOf, setGoal:setGoal, availNow:availNow, kidReq:kidReq, kidGoalNote:kidGoalNote, settleSat:settleSat, shelfView:shelfView, kidviewObj:kidviewObj, shelfItems:shelfItems,
  remindStats:remindStats, remindSteps:remindSteps, remindKey:remindKey, setRemind:setRemind, setRun:setRun, sumOpen:sumOpen, sumEndNow:sumEndNow,
  tryEnter:tryEnter, tryEnd:tryEnd, tryLeave:tryLeave, tryResumeGo:tryResumeGo, tryPromote:tryPromote, tryPromoteWhy:tryPromoteWhy, /* v13.7.3 */
  tabletState:tabletState, tabletGot:tabletGot, feed:feed, withKey:withKey, pullLive:pullLive,
  newsEdit:newsEdit,
  adjWhy:adjWhy, goalWhy:goalWhy, goalNow:goalNow, baseRef:baseRef, sheetRef:sheetRef, sheetGoal:sheetGoal, planFrom:planFrom, setPlan:setPlan, /* v14.2.0 */ nextDay:nextDay
};
})();
