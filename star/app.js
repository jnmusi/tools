/* 星星管理室 GitHub 版 v12.18.0（規格 v1.24）頁面程式：Claude 版 v1.23 的 IIFE 移植＋新制。
   設定一律讀 window.STAR（boot.js 由私人設定試算表建好、已凍結）；這個檔只有通用邏輯，不含名字、步驟、價目、家規時刻。
   日曆讀寫走 window.GAPI（Calendar REST 轉接層），兩台同步走 window.SYNC（Drive 應用程式資料區），兌換庫走 window.LIBRARY。
   舊制格（日期 < effective_date）的記錄、解析與參考星數照 v1.23；新制格每步給星（star/engine.js）。
   v12.12.0：after 可填兩步以上、提醒設定頁（live.json remind）、平板音樂大小聲（live.json musicQuiet）、提示音與震動、讀 kid.json 改 manager_poll_sec（預設 1 秒）、
            他選的步驟前面有等候步驟時下一步先帶等候、試跑中也顯示照週三排的勾選、背景音樂兩組歌單（新增多首、刪單首）。
   v12.13.0：平日早上過了離家時刻（meta leave_m）才完成的步驟套用離家規則（engine stepStars 帶 {slot,date}；v12.15.0 起照規則算完再扣一顆、最少留一顆，可與超時疊加，meta leave_cap_m 只當開關）；
            被它降星時現在這一步卡、已記摘要、完成那一行標 texts leave_cap_tag；放假日（假日日曆的國定假日）不套用，寫進 live.json 的 off 給平板。
   v12.14.0：今天還沒到 meta effective_date 時，今天卡片上面加小標（texts label_today_old，{md}＝生效日 M/D）。
   v12.14.1：管理室提示音改成三個音一組、響 meta alert_repeat 輪（預設 4 輪、每輪約 0.7 秒），音量加大不破音；震動跟著同樣輪數。
   v12.15.1：新帳本的上月剩餘併入本月、不歸零（與舊星保留期間同樣走 keepFrom）；後批訂好結轉規則前照此。
   v12.16.0：管理室不變（版本字樣）；駕駛艙安靜模式與等候步驟的新聞見 tablet.js 開頭。
   v12.16.1：管理室不變（版本字樣）；駕駛艙挑格先看 live.json 的 cur，見 tablet.js 開頭。
   v12.17.0：steps days 可填星期幾清單（engine daySteps 照真正的星期篩），這個檔不變（版本字樣）。
   v12.18.0：寫 live.json 改成合併寫入（liveObj 從剛讀到的檔案出發，只蓋這一頁管的欄位），新管理端與駕駛艙加的欄位不會被洗掉；其他不變。
   v12.22.1：⋯ 選單拿掉舊的「回報問題（複製）」與它的處理程式（已由新管理端 manage/ 的工單取代）；只為它存在的 VER、SPEC_VER、SPEC_URL 一起拿掉（ST.reportProject 管理端工單還在用，留著）。
   v12.26.0：步驟設定都照那一格的日期拿（steps from／until；kindOf、runningOf、markOf、askRun 改收那一格 {slot, date}）；不給星的步驟（star_max 0）不顯示 0 顆、不算超時與沒拿滿；
            平板暫停有的原因不限時（meta kid_pause_nocap），時間到不自動繼續。分級給星（meta over_band_*）全在 engine。
   v12.27.0：手機直接調步驟與時間（在成長管理室改，這一頁沒有操作畫面）：草稿的當天調整 adj、日曆的「今天調整：」那一行、live.json 的長期調整 plan 都照著算，
            寫檔、草稿、日曆時原樣留著（engine defOf、daySteps、stepStars 帶草稿）。
   v12.28.0：steps days 的 holiday／school 全在 engine；國定假日改從 since 起載入，過去的格才拿得到對的步驟。 */
(function(){
'use strict';
var ST=window.STAR, GA=window.GAPI, SY=window.SYNC, LIB=window.LIBRARY, AUTH=window.STAR_AUTH, E=window.STAR_ENGINE, fillT=window.STAR_TEXT;
var CAL=ST.kidCal, HOL=ST.holCal, CAL_LBL=ST.kidCalLabel;
var SINCE=ST.since, DUE=ST.due, SET_AT=ST.settleAt, OPEN_FLOW=ST.open, EFF=ST.effective, NLS=ST.newLedgerStart;
var CACHE='star12-cache', FLOW_KEY='star12-flow', TAB_KEY='star12-tab', TOMB_KEY='star12-tomb', TRY_KEY='star12-try';
var PAGE_URL=ST.urls.self;
var REM_VER='v1.10';
var REM_RE=/^\s*(✓\s*)?(重複\s*)?(補登星數|補記結算)\s+(\d{2})\/(\d{2})\s*(早|晚|週)\s*$/;
var REHEARSAL={}; ST.rehearsal.forEach(function(d){REHEARSAL[d]=1});
/* v12.13.0 放假日（model() 由假日日曆填）：離家上限不套用；engine 用 setOffDays 查 */
var OFFD={}; E.setOffDays(function(d){ return !!OFFD[d]; });
var LCAP_TAG=ST.texts.leave_cap_tag||'過離家時刻';
/* v12.13.0 一步的星數（帶這一格的 slot、date，才套離家上限） */
function sStars(x,df,st,final){ var r=E.stepStars(ST,df,st,final,{slot:x.slot,date:x.date,draft:x.d}); if(r.noStar)r.stars=null; return r; } /* v12.26.0 本來就不給星的步驟（star_max 0）：畫面與平板都當成沒有星數，不寫 0 顆（日曆行照引擎寫，舊頁面讀得懂） */
function capTxt(r){ return r&&r.leaveCap?' '+LCAP_TAG:''; }
function capBadge(r){ return r&&r.leaveCap?' <span class="badge lcap">'+esc(LCAP_TAG)+'</span>':''; }

/* ---------- 由設定推出 v1.23 的步驟表與旗標 ---------- */
/* 舊制：STEPS（不含 legacy 合併名）、ALIAS、SKIP_MIN；新制別名另表。起點／終點／故事由 kind 推出，不寫死名稱 */
function oldDef(o){ return {k:o.k,anchor:o.anchor,point:o.point,story:o.story,last:o.last,noskip:o.noskip,wed:o.wed,home:o.home,min:o.min,hint:o.hint}; }
var STEPS={M:ST.steps.old.M.map(oldDef),N:ST.steps.old.N.map(oldDef)};
var ALIAS={M:Object.assign({},ST.aliases.old.M),N:Object.assign({},ST.aliases.old.N)};
var ALIAS_NEW={M:Object.assign({},ST.aliases['new'].M),N:Object.assign({},ST.aliases['new'].N)};
var SKIP_MIN={M:{},N:{}};
['M','N'].forEach(function(sl){ ST.steps.old[sl].concat(ST.steps.old['legacy'+sl]).forEach(function(o){ if(o.oldSkipMin)SKIP_MIN[sl][o.k]=o.oldSkipMin; }); });
var ANCHOR={}, LAST={}, AFTER={}, POINT={}, STORY={};
['old','new'].forEach(function(md){ ['M','N'].forEach(function(sl){ ST.steps[md][sl].forEach(function(o){ if(o.anchor)ANCHOR[o.k]=1; if(o.point){LAST[o.k]=1;POINT[o.k]=1;AFTER[o.k]=1;} if(o.story){AFTER[o.k]=1;STORY[o.k]=1;} }); }); });
function roleOf(md,sl,kind){ var a=ST.steps[md][sl].filter(function(o){return o.kind===kind})[0]; return a?a.k:''; }
/* 角色名稱（給時間行、摘要用）：wake＝早上起點、out＝早上終點、arrive＝晚上起點、sleep＝晚上終點、story＝晚上故事、hw＝週三步驟 */
var R_OLD={wake:roleOf('old','M','anchor'),out:roleOf('old','M','point'),arrive:roleOf('old','N','anchor'),sleep:roleOf('old','N','point'),story:roleOf('old','N','story')};
var R_NEW={wake:roleOf('new','M','anchor'),out:roleOf('new','M','point'),arrive:roleOf('new','N','anchor'),sleep:roleOf('new','N','point'),story:roleOf('new','N','story')};
/* v12.10.0 有 late=1 的步驟才顯示晚歸切換 */
var WEDK=(STEPS.M.filter(function(o){return o.wed})[0]||{}).k||'';
var HWL=WEDK.replace(/[（(].*$/,'')||'週三步驟'; /* 時間行的週三分鐘標籤＝週三步驟名去掉括號 */
var TIME_LBL={}; TIME_LBL[R_OLD.arrive]='arrive'; TIME_LBL['完成']='done'; TIME_LBL[R_OLD.wake]='wake'; TIME_LBL['開始'+HWL]='hw'; TIME_LBL['準備好']='ready'; TIME_LBL[R_OLD.out]='out';
var WHO=['自己','爸爸','媽媽'], WHO_LBL={'自己':'自己做','爸爸':'爸爸陪','媽媽':'媽媽陪'};
var MED_N=5, MED_OVER=5;
var SITU=ST.situations;
/* 免登原因：設定 texts 有 exempt_reasons（「、」分隔）就用；沒有就用四個常用原因，另可自填 */
var EX_REASONS=(ST.texts.exempt_reasons?ST.texts.exempt_reasons.split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean):['病假','事假','出遊','停課']), EXEMPT_RE=/^\s*免登\s*([MN])?\s*(.*)$/i;
var STAR_RE=/^\s*([MN])\s*\+\s*(\d+)\s*$/i, SET_RE=/^\s*S\s*-\s*(\d+)\s*(.*)$/i, BONUS_RE=/^\s*B\s*\+\s*(\d+)\s*(.*)$/i, BONUS_TAG=/[（(]\s*補回\s*(\d*)\s*[）)]/;
var WD=['日','一','二','三','四','五','六'];
function T(key,vars){ return fillT(ST.texts[key]||'',Object.assign({kid:ST.kidName},vars||{})); }

var $=function(id){return document.getElementById(id)};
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
/* 狀態列（同行程管理器）：平常收起，讀取中、寫入中、失敗或紅字才出現；點「截至」看最近一次讀取與提醒結果 */
var stOpen=false;
function stQuiet(){ var el=$('status'), n=el.closest('.stline'), must=/class="err"|寫入中|讀取|先檢查|失敗/.test(el.innerHTML); if(n)n.classList.toggle('quiet',!must&&!stOpen); var b=$('stamp'); if(b)b.setAttribute('aria-expanded',(must||stOpen)?'true':'false'); }
function status(html){ $('status').innerHTML=html||(stOpen&&S.msg?'<span>'+esc(S.msg)+'</span>':''); stQuiet(); }
var toastT=null; function toast(html){ var el=$('toast'); if(!el)return; el.innerHTML=html; el.hidden=false; clearTimeout(toastT); toastT=setTimeout(function(){el.hidden=true},4000); }
function done(html){ status(''); toast(html); }
function lsGet(){try{var s=localStorage.getItem(CACHE);return s?JSON.parse(s):null}catch(e){return null}}
function lsSet(v){try{localStorage.setItem(CACHE,JSON.stringify(v))}catch(e){}}
function isNewCell(date,desc){ return E.isNew(ST,date,desc); }

/* ---------- Google 日曆（REST 轉接層，介面同 Claude 版連接器） ---------- */
async function call(tool,input){ try{ return (await GA.callTool('Google Calendar',tool,input)).payload; }catch(e){ if(e&&e.retryable){ await new Promise(function(r){setTimeout(r,900)}); return (await GA.callTool('Google Calendar',tool,input)).payload; } throw e; } }
/* 新建事件不走 call 的自動重試：5xx／429／網路錯誤時日曆可能其實已寫入。先照原本的查重條件重查（recheck 回傳查到的事件或 null），
   查到就當作已寫入、不再送；查不到才再送一次。重查本身失敗就照原錯誤退回，不冒險再送。 */
async function createEv(input,recheck){ try{ return (await GA.callTool('Google Calendar','create_event',input)).payload; }catch(e){ if(!(e&&e.retryable))throw e;
  await new Promise(function(r){setTimeout(r,900)}); var hit=null; try{ hit=await recheck(); }catch(e2){ throw e; } if(hit)return hit;
  return (await GA.callTool('Google Calendar','create_event',input)).payload; } }
function dayEvents(d){ return call('list_events',{calendarId:CAL,startTime:d+'T00:00:00+08:00',endTime:addDays(d,1)+'T00:00:00+08:00',pageSize:50,timeZone:'Asia/Taipei'}).then(function(p){return (p&&p.events)||[]}); }
async function listAll(cal,start,end){ var out=[],tok=null,n=0; do{ var inp={calendarId:cal,startTime:start+'T00:00:00+08:00',endTime:end+'T00:00:00+08:00',pageSize:250,orderBy:'startTime',timeZone:'Asia/Taipei'}; if(tok)inp.pageToken=tok; var p=await call('list_events',inp); var evs=(p&&p.events)||[]; out=out.concat(evs); tok=(p&&p.nextPageToken)||null; n++; }while(tok&&n<8); return out; }
function slim(ev){return {id:ev.id,summary:ev.summary||'',description:ev.description||'',start:ev.start,htmlLink:ev.htmlLink||''}}

/* ---------- 狀態 ---------- */
var S={events:[],holidays:[],at:''}, M=null, busy=false, UI={set:{},range:'all',fkey:null,exSitu:true};
/* 兩台同步：手機寫 live.json（草稿、正在計時、剛完成），平板讀 */
var RUN={running:null,lastDone:null,lastSlotDone:null,musicOff:false,goal:null,wedNext:null,musicQuiet:false,remind:null}; /* v12.10.0 goal＝本週目標（live.json 的 goal，有選才寫）；
   v12.11.0 wedNext＝某天早上照週三的步驟出清單（{date 那天早上, on, at}；晚上那格勾的是隔天、早上那格勾的是當天；有才寫）
   v12.12.0 musicQuiet＝平板音樂小聲（true 才寫）；remind＝提醒設定 {'M|步驟名稱': 秒數}（0＝這步不提醒；沒有的步驟照 steps repeat_sec；有設定才寫） */

/* ---------- 草稿（localStorage 備份＋live.json） ---------- */
function fdAll(){ try{ var v=localStorage.getItem(FLOW_KEY); return v?JSON.parse(v):{}; }catch(e){ return {}; } }
function fdGet(key){ return fdAll()[key]||null; }
/* v12.8.0 兩個以上大人頁不互蓋：寫 live.json 前先讀檔，草稿按鍵、新制草稿再按步驟合併（sync.js 的 mergeDrafts）；
   刪除留 tomb（star12-tomb，鍵→刪除時刻）；running／lastDone／lastSlotDone／musicOff 三方合併：這台從上次同步後沒改過就跟檔案，改過就用這台的。 */
function fdSave(a){ try{ localStorage.setItem(FLOW_KEY,JSON.stringify(a)); }catch(e){} }
function tombAll(){ try{ var v=localStorage.getItem(TOMB_KEY); return v?JSON.parse(v):{}; }catch(e){ return {}; } }
function tombSave(t){ try{ localStorage.setItem(TOMB_KEY,JSON.stringify(t)); }catch(e){} }
var RUN_F=['running','lastDone','lastSlotDone','musicOff','goal','wedNext','musicQuiet','remind'], RUN_BASE={}, UNSYNC={}, unsyncSeq=0, sentSeq=0, SYNC_PEND=false, RESTORE_NEEDED=false, REVIVE={};
function runVal(f,v){ return f==='musicOff'||f==='musicQuiet'?!!v:f==='remind'?(v&&typeof v==='object'&&Object.keys(v).length?v:null):(v==null?null:v); }
function runSnap(o){ RUN_F.forEach(function(f){ RUN_BASE[f]=JSON.stringify(runVal(f,o[f])); }); }
function markDirty(key){ UNSYNC[key]=++unsyncSeq; }
function unTomb(o,loc){ if(!o||!o.tomb)return o; var t=null; Object.keys(REVIVE).forEach(function(k){ if(loc[k]&&o.tomb[k]!=null&&o.tomb[k]<(loc[k].at||loc[k].seedAt||0)){ t=t||Object.assign({},o.tomb); delete t[k]; } }); return t?Object.assign({},o,{tomb:t}):o; }
function liveObj(remote){ var loc=fdAll(), before=JSON.stringify([loc,RUN_F.map(function(f){return runVal(f,RUN[f])})]);
  var m=SY.mergeDrafts(loc,tombAll(),remote==null?null:unTomb(remote,loc),Date.now()); fdSave(m.drafts); tombSave(m.tomb);
  planGot(remote); if(remote)RUN_F.forEach(function(f){ if(JSON.stringify(runVal(f,RUN[f]))===RUN_BASE[f])RUN[f]=runVal(f,remote[f]); });
  if(JSON.stringify([m.drafts,RUN_F.map(function(f){return runVal(f,RUN[f])})])!==before)setTimeout(onMerged,0);
  sentSeq=unsyncSeq;
  /* v12.18.0 合併寫入：從檔案出發，這一頁管的欄位（LIVE_OWN）照這台的寫，不認得的欄位（cur、kidview、kidAck 與之後別的功能加的）原樣留著 */
  var o={}; if(remote&&typeof remote==='object')Object.keys(remote).forEach(function(k){ if(LIVE_OWN.indexOf(k)<0)o[k]=remote[k]; });
  Object.assign(o,{drafts:m.drafts,tomb:m.tomb,running:RUN.running,lastDone:RUN.lastDone,lastSlotDone:RUN.lastSlotDone,musicOff:!!RUN.musicOff}); if(RUN.goal)o.goal=RUN.goal; if(RUN.wedNext)o.wedNext=RUN.wedNext; if(RUN.musicQuiet)o.musicQuiet=true; if(runVal('remind',RUN.remind))o.remind=RUN.remind;
  var od=offList(remote); if(od.length)o.off=od; return o; }
var LIVE_OWN=['drafts','tomb','running','lastDone','lastSlotDone','musicOff','goal','wedNext','musicQuiet','remind','off','v','updatedAt','device'];
/* v12.27.0 長期調整（live.json plan）由成長管理室改，這一頁只讀來算（不在 LIVE_OWN，寫檔時原樣留著）；上次讀到的記在這台（兩個大人頁共用），開頁馬上照它算 */
var PLAN_KEY='star12-plan', PLAN_SIG='';
function planGot(f){ if(!f)return; var p=E.mergePlan(null,f.plan), sg=JSON.stringify(p); if(sg===PLAN_SIG)return; PLAN_SIG=sg; E.setPlan(p); try{ if(p)localStorage.setItem(PLAN_KEY,sg); else localStorage.removeItem(PLAN_KEY); }catch(e){} if(M)setTimeout(renderAll,0); }
try{ planGot({plan:JSON.parse(localStorage.getItem(PLAN_KEY)||'null')}); }catch(e){}
/* v12.13.0 給平板的放假日（前 3 天到之後；還沒讀到假日日曆時照檔案原本的） */
function offList(remote){ var ks=Object.keys(OFFD); if(!ks.length)return remote&&Array.isArray(remote.off)?remote.off:[]; var from=addDays(nowTP().date,-3); return ks.filter(function(d){ return d>=from; }).sort(); }
/* 合併後別台的內容進來了：重畫（試跑中的草稿被別台結束掉就跟著離開試跑） */
function onMerged(){ if(UI.try&&!fdGet(UI.try.key)){ tryLeave(); return; } if(M)renderReg(); if(UI.remindOpen)renderRemind(); }
/* 草稿：每一步記 at（這台最後改它的時刻），拿掉的步驟記在 sdel；開格子建的空草稿 at:0（fdSeed），不會蓋掉別台已經記的。
   改、刪的時刻至少比看到的那一版新 1 ms（兩台時鐘不準時，看過再改的仍然算新的） */
function stSig(st){ var o=Object.assign({},st); delete o.at; return JSON.stringify(o); }
function stampSteps(d,prev,now){ if(!d||d.sys!==12||!Array.isArray(d.steps))return; var pm={}, sd=Object.assign({},(prev&&prev.sdel)||{},d.sdel||{});
  ((prev&&prev.sys===12&&prev.steps)||[]).forEach(function(st){ pm[skey(st)]=st; });
  d.steps.forEach(function(st){ var k=skey(st), p=pm[k]; if(!p||stSig(st)!==stSig(p))st.at=Math.max(now,(p&&p.at||st.at||0)+1); else st.at=p.at||0; if(sd[k]!=null&&(st.at||0)>sd[k])delete sd[k]; });
  Object.keys(pm).forEach(function(k){ if(!d.steps.some(function(st){return skey(st)===k}))sd[k]=Math.max(now,(pm[k].at||0)+1); });
  Object.keys(sd).forEach(function(k){ if(now-sd[k]>SY_KEEP)delete sd[k]; });
  if(Object.keys(sd).length)d.sdel=sd; else delete d.sdel; }
var SY_KEEP=3*24*3600*1000;
function fdSet(key,d,now,floor){ try{ var a=fdAll(), t=Math.max(Date.now(),((a[key]&&a[key].at)||0)+1,floor||0); stampSteps(d,a[key],t); d.at=t; delete d.seedAt; a[key]=d; fdSave(a); }catch(e){} markDirty(key); if(now)SY.now(liveObj); else SY.schedule(liveObj); }
function fdSeed(key,d){ var a=fdAll(); if(a[key])return; d.at=0; d.seedAt=Date.now(); a[key]=d; fdSave(a); markDirty(key); SY.now(liveObj); }
function fdDelOnly(keys){ var a=fdAll(), t=tombAll(), now=Date.now(); keys.forEach(function(k){ delete REVIVE[k]; var dt=a[k]?Math.max(a[k].at||a[k].seedAt||0,((a[k].steps)||[]).reduce(function(m,st){return Math.max(m,st.at||0)},0)):0; delete a[k]; t[k]=Math.max(now,dt+1); markDirty(k); }); fdSave(a); tombSave(t); }
function fdDel(key){ fdDelOnly([key]); SY.schedule(liveObj); }
/* 送出失敗退回草稿：送出時已刪草稿、留了 tomb（也可能已寫進 live.json）。先拿掉這一格的 tomb，草稿的 at 再比那筆 tomb 至少新 1 ms，
   合併時一定贏過它（就算兩台時鐘不準、或同一毫秒）；liveObj 寫檔時也拿掉檔案裡這一格比草稿舊的 tomb（REVIVE）。 */
function fdRestore(key,d){ var t=tombAll(), floor=(t[key]||0)+1; delete t[key]; tombSave(t); REVIVE[key]=1; fdSet(key,d,true,floor); }
function syncNow(tag){ markDirty(tag); SY.now(liveObj); }
/* 同步因登入失效沒寫成：記下待補，頁首黃條顯示「有 N 筆還沒同步」；續期成功或回到前景（權杖還有效）就補寫 */
function renewRefresh(){ if(window.STAR_RENEW)window.STAR_RENEW.refresh(); }
window.STAR_SYNC_PENDING=function(){ return SYNC_PEND?Object.keys(UNSYNC).length:0; };
window.STAR_ON_SYNC_OK=function(body){ runSnap(body||{}); Object.keys(UNSYNC).forEach(function(k){ if(UNSYNC[k]<=sentSeq)delete UNSYNC[k]; }); if(SYNC_PEND){ SYNC_PEND=false; renewRefresh(); } };
window.STAR_ON_SYNC_ERROR=function(e){ if(AUTH.isAuthLost(e)){ SYNC_PEND=true; renewRefresh(); return; } var el=$('status'); if(el&&!/同步/.test(el.textContent))el.insertAdjacentHTML('beforeend','<span class="err">兩台同步沒寫成（'+esc(errText(e))+'），草稿仍在這台</span>'); };
function tokenOk(){ var st=AUTH.getState(); return st.signedIn&&st.minutesLeft>=1; }
function syncCatchUp(){ if(!tokenOk()){ if(SYNC_PEND||Object.keys(UNSYNC).length){ SYNC_PEND=true; } renewRefresh(); return; }
  if(RESTORE_NEEDED){ syncRestore().then(function(ch){ if(ch&&M)renderReg(); tryResume(); if(SYNC_PEND||Object.keys(UNSYNC).length)SY.now(liveObj); }); return; }
  if(SYNC_PEND||Object.keys(UNSYNC).length)SY.now(liveObj); }
window.STAR_ON_RENEWED=syncCatchUp;
/* 背景自動續期成功（沒有經過黃條）也補寫 */
AUTH.onChange(function(st){ if(st.signedIn&&SYNC_PEND)setTimeout(syncCatchUp,0); });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible')syncCatchUp(); else if(tokenOk())SY.flush(); });
/* 開頁時先讀 live.json，與本機草稿合併（同寫入前的合併）；本機有檔案沒有的（例如上次沒寫成），合併後補寫 */
async function syncRestore(){ var f=null; try{ f=await SY.read(); RESTORE_NEEDED=false; }catch(e){ if(AUTH.isAuthLost(e)){ RESTORE_NEEDED=true; SYNC_PEND=true; renewRefresh(); } else status('<span class="err">讀兩台同步檔失敗：'+esc(errText(e))+'</span>'); return false; }
  if(!f)return false; planGot(f); RUN.running=f.running||null; RUN.lastDone=f.lastDone||null; RUN.lastSlotDone=f.lastSlotDone||null; RUN.musicOff=!!f.musicOff; RUN.goal=f.goal||null; RUN.wedNext=f.wedNext||null; RUN.musicQuiet=!!f.musicQuiet; RUN.remind=runVal('remind',f.remind); runSnap(f);
  var loc=fdAll(), m=SY.mergeDrafts(loc,tombAll(),f,Date.now()), changed=JSON.stringify(m.drafts)!==JSON.stringify(loc);
  fdSave(m.drafts); tombSave(m.tomb);
  if(JSON.stringify(m.drafts)!==JSON.stringify(f.drafts||{})||JSON.stringify(m.tomb)!==JSON.stringify(f.tomb||{})){ markDirty('_restore'); SY.schedule(liveObj); }
  return changed; }

/* ---------- 解析 ---------- */
function splitList(s){ return String(s||'').split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean); }
/* 觀測（v1.17）：說明一行「觀測：醒 HH:MM｜精神 累（一句）｜反應 文字｜提存 有提」；備註裡手記的「反應：」「醒：」「精神：」「提存：」也認 */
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
function obsText(o){ if(!o)return ''; var a=[]; if(o.wake)a.push('自己醒來 '+o.wake); else if(o.wakeBy==='self')a.push('自己醒來（沒記時刻）'); else if(o.wakeBy==='call')a.push('叫醒'); if(o.mood||o.moodNote)a.push('精神 '+(o.mood||'')+(o.moodNote?(o.mood?'（'+o.moodNote+'）':o.moodNote):'')); if(o.react)a.push('故事沒聽時的反應：'+o.react); if(o.ask)a.push('提存：'+o.ask); return a.join('｜'); }
/* slot、date 有給時：新制格的步驟行交給 engine 解析，認不得的行保留為 legacy（更新時原樣寫回） */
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
    else if((m=t.match(/^選任務[：:]\s*(\d+)\s*分\s*(\d+)\s*秒$/)))o.pickMs=(+m[1]*60+(+m[2]))*1000; /* v12.10.0 選任務時間 */
    else rest.push(l); });
  if(slot&&date&&isNewCell(date,desc)){ var pc=E.parseCell(ST,slot,rest,date); o.isNew=true; o.nsteps=pc.steps; o.legacy=pc.legacy; if(pc.mode)o.time.mode=pc.mode; o.late=!!pc.late; if(pc.asWed)o.asWed=true; if(pc.adj)o.adj=pc.adj; }
  else o.legacy=rest;
  if(o.flow)o.time.skip=o.flow.filter(function(x){return x.skip}).map(function(x){return x.k});
  o.obs=obsMerge(o.obsL,obsFromNote(o.note));
  return o; }
function hm2m(s){ if(!s)return null; var p=s.split(':'); return +p[0]*60+(+p[1]); }
/* v1.21 暫行：沒做的步驟扣掉的分鐘（設定 steps 分頁 old_skip_min）。晚上從目標分鐘扣，早上與週三把 3、2 顆線往前移；忘了記不扣 */
function skipDed(slot,skip){ var t=SKIP_MIN[slot]||{}, a=[], sum=0; (skip||[]).forEach(function(k){ if(t[k]){ a.push(k+' '+t[k]); sum+=t[k]; } }); return {sum:sum,list:a}; }
function m2hm(m){ return pad(Math.floor(m/60))+':'+pad(m%60); }
/* 舊制：依時間算出 v11 判準（只當參考，星數仍由大人宣布）；線與目標分鐘來自設定 meta old_* */
function timeEval(slot,date,tm){ tm=tm||{}; var dd=skipDed(slot,tm.skip), O=ST.old;
  if(slot==='N'){ var a=hm2m(tm.arrive), d=hm2m(tm.done); if(a==null||d==null)return null; var used=d-a; if(used<0)used+=1440; var base=tm.mode==='外食'?O.targetOut:O.targetHome, tgt=Math.max(0,base-dd.sum); var over=used-tgt; return {used:used,target:tgt,base:base,ded:dd,over:over,stars:over<=0?3:over<=O.over2?2:1,text:'用了 '+used+' 分（目標 '+tgt+(dd.sum?'，標準 '+base+' 扣沒做 '+dd.sum:'')+'，'+(over>0?'超時 '+over+' 分':'準時')+'）'}; }
  var isWed=wd(date)===3;
  var L3=hm2m(O.line3)-dd.sum, L2=hm2m(O.line2)-dd.sum;
  if(isWed&&date>=O.wedNew){ var hwm=tm.hwMin; if(hwm==null&&(tm.skip||[]).indexOf(WEDK)>=0)hwm=0; if(!tm.ready||hwm==null)return null; var jm=hm2m(tm.ready)-hwm, jt=m2hm(jm), o3=jm-L3; return {used:null,target:m2hm(L3),over:o3,judge:jt,hwm:hwm,ded:dd,l3:m2hm(L3),l2:m2hm(L2),stars:jm<=L3?3:jm<=L2?2:1,text:'準備好 '+tm.ready+' − '+HWL+' '+hwm+' 分 ＝ '+jt+'（3 顆線 '+m2hm(L3)+(dd.sum?'，扣沒做 '+dd.sum+' 分':'')+(o3>0?'，晚 '+o3+' 分':'')+'）'}; }
  if(isWed&&tm.hw){ var h=hm2m(tm.hw), o=h-hm2m(O.wedLine3); return {used:null,target:O.wedLine3,over:o,stars:h<=hm2m(O.wedLine3)?3:h<=hm2m(O.wedLine2)?2:1,text:'週三 '+tm.hw+' 開始'+HWL+'（3 顆線 '+O.wedLine3+(o>0?'，晚 '+o+' 分':'')+'）'}; }
  var rd=tm.ready||tm.out; if(rd){ var x=hm2m(rd), o2=x-L3; return {used:null,target:m2hm(L3),over:o2,ded:dd,l3:m2hm(L3),l2:m2hm(L2),stars:x<=L3?3:x<=L2?2:1,text:rd+' 準備好'+(tm.ready?'':'（'+R_OLD.out+'）')+'（3 顆線 '+m2hm(L3)+(dd.sum?'，扣沒做 '+dd.sum+' 分':'')+(o2>0?'，晚 '+o2+' 分':'')+'）'}; }
  return null; }
/* ---------- 舊制逐步流程（v1.23） ---------- */
function flowSteps(slot,date,mode){ return STEPS[slot].filter(function(o){ return (!o.wed||wd(date)===3)&&(!o.home||mode!=='外食'); }); }
/* 當天順序：起點固定第一；其餘照當天排的順序，沒排過的照步驟表，表裡有但當天沒列的插回它在表上的前一步後面 */
function dayOrder(slot,date,mode,order){ var def=flowSteps(slot,date,mode).map(function(o){return o.k}), anc=def.filter(function(k){return ANCHOR[k]});
  var out=(order||[]).filter(function(k,i,a){ return !ANCHOR[k]&&!LAST[k]&&a.indexOf(k)===i&&(def.indexOf(k)>=0||STEPS[slot].every(function(o){return o.k!==k})); });
  def.forEach(function(k,i){ if(ANCHOR[k]||LAST[k]||out.indexOf(k)>=0)return; var prev=null; for(var j=i-1;j>=0;j--){ if(out.indexOf(def[j])>=0){prev=def[j];break;} } out.splice(prev?out.indexOf(prev)+1:0,0,k); });
  return anc.concat(out,def.filter(function(k){return LAST[k]})); }
/* 耗時計算：相鄰兩個有時刻的步驟之間，依當天順序找出中間沒記時刻的步驟（沒做的不算）；
   扣掉有填分鐘的，只剩一步就回推給它，剩兩步以上就是「合計、無法拆」，不進每步統計、不建議卡關 */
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
/* 寫入：照當天順序；「步驟 HH:MM」「步驟 N分」「步驟 HH:MM（N分）」「步驟 沒做」「步驟 忘了記」 */
function flowLine(flow){ var a=flow.map(function(f){ var w=(f.who?'＠'+f.who:'')+(f.call===true?' 來叫':f.call===false?' 沒來叫':'')+(f.busy?' 大人沒空':''); if(f.skip)return f.k+(STORY[f.k]?' 沒聽':' 沒做'); if(f.heard)return f.k+' 有聽'+w; if(f.forgot)return f.k+' 忘了記'+w; if(f.t&&f.mn!=null)return f.k+' '+f.t+'（'+f.mn+'分）'+w; if(f.t)return f.k+' '+f.t+w; if(f.mn!=null)return f.k+' '+f.mn+'分'+w; return ''; }).filter(Boolean);
  return a.length?'流程：'+a.join('｜'):''; }
/* 每步耗時統計：只收能歸到單一步驟的耗時；exSitu=排除有標情況的日子 */
function stepStats(stars,skipDate,exSitu){ var o={M:{},N:{}}; stars.forEach(function(s){ if(!s.dur||s.date===skipDate)return; if(exSitu&&s.situ.length)return;
    Object.keys(s.dur).forEach(function(k){ var v=s.dur[k]; if(v<0||v>240)return; (o[s.slot][k]=o[s.slot][k]||[]).push(v); }); }); return o; }
function median(a){ var b=a.slice().sort(function(x,y){return x-y}), n=b.length; return n?(n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2):null; }
function stdFor(slot,k,stat){ var d=STEPS[slot].filter(function(o){return o.k===k})[0]; if(d&&d.min)return {min:d.min,src:'標準',line:d.min};
  var a=(stat&&stat[slot]&&stat[slot][k])||[]; if(a.length>=MED_N){ var md0=Math.round(median(a)); return {min:md0,src:'平常',line:md0+MED_OVER}; } return null; }
function overList(slot,dur,stat){ var out=[]; Object.keys(dur).forEach(function(k){ if(AFTER[k])return; var sd=stdFor(slot,k,stat); if(sd&&dur[k]>sd.line)out.push({k:k,over:dur[k]-sd.min,dur:dur[k],sd:sd}); }); return out; }
function fdFromStar(s){ var d={st:{},mn:{},who:{},whoDef:null,order:null,mode:(s&&s.time.mode)||'在家',n:null,tags:[],tmin:{},situ:[],note:'',sugOff:{},call:{},bz:{},obs:{},from:'event'};
  if(s){ (s.flow||[]).forEach(function(f){ if(f.skip)d.st[f.k]='略'; else if(f.heard)d.st[f.k]='聽'; else if(f.forgot)d.st[f.k]='忘'; else { if(f.t)d.st[f.k]=f.t; if(f.mn!=null)d.mn[f.k]=f.mn; } if(f.who)d.who[f.k]=f.who; if(f.call!=null)d.call[f.k]=f.call; if(f.busy)d.bz[f.k]=true; }); d.obs=Object.assign({},s.obsL||{}); if(s.flow&&s.flow.length)d.order=s.flow.map(function(f){return f.k}); d.tags=s.tags.slice(); d.tmin=Object.assign({},s.tmin); d.situ=s.situ.slice(); d.note=s.note||''; } return d; }
/* fill=true（送出）時，當天還空著的步驟記成「忘了記」；一步都沒記就整行不寫 */
function flowArr(slot,date,d,fill){ var mn=d.mn||{}, keys=dayOrder(slot,date,d.mode,d.order), vis=flowSteps(slot,date,d.mode).map(function(o){return o.k});
  Object.keys(d.st).concat(Object.keys(mn)).forEach(function(k){ if(keys.indexOf(k)<0&&STEPS[slot].every(function(o){return o.k!==k}))keys.push(k); });
  var any=keys.some(function(k){ return (d.st[k]&&d.st[k]!=='忘')||mn[k]!=null; }), arr=[];
  keys.forEach(function(k){ var v=d.st[k]; if(v==='略')arr.push({k:k,t:null,skip:true}); else if(v==='聽')arr.push({k:k,t:null,heard:true}); else if(v&&v!=='忘'||mn[k]!=null)arr.push({k:k,t:v&&v!=='忘'?v:null,mn:mn[k]!=null?mn[k]:null}); else if((v==='忘'||fill&&any)&&vis.indexOf(k)>=0)arr.push({k:k,t:null,forgot:true}); });
  arr.forEach(function(f){ if(!f.skip&&!ANCHOR[f.k]){ var w=(d.who||{})[f.k]||(f.forgot?null:d.whoDef)||null; if(w)f.who=w; }
    if(!f.skip&&!ANCHOR[f.k]&&!AFTER[f.k]){ var cv=(d.call||{})[f.k]; if(cv===true||cv===false)f.call=cv; if((d.bz||{})[f.k])f.busy=true; } });
  return arr; }
function fdOrder(slot,date,d){ return dayOrder(slot,date,d.mode,d.order).filter(function(k){ return flowSteps(slot,date,d.mode).some(function(o){return o.k===k})||(STEPS[slot].every(function(o){return o.k!==k})&&d.st[k]); }); }
/* 24 小時制時刻選擇器：時、分兩個下拉，沒有上午／下午；早上列 04–11 時、晚上列 15–23 與 00 時 */
var HOURS={M:[4,5,6,7,8,9,10,11],N:[15,16,17,18,19,20,21,22,23,0]};
function hmPick(slot,k,v,act){ var pt=(UI.part||{})[UI.fkey+'|'+k]||{}, hv=v?+v.slice(0,2):(pt.h!=null?pt.h:null), mv=v?+v.slice(3,5):(pt.m!=null?pt.m:null), hs=HOURS[slot].slice(); if(hv!=null&&hs.indexOf(hv)<0)hs.push(hv);
  var a1=act?act+'h':'fhh', a2=act?act+'m':'fmm';
  var o='<span class="hmpick'+(v?'':pt.h!=null||pt.m!=null?' partial':'')+'" role="group" aria-label="'+esc(k)+' 時刻（24 小時制）"><select data-act="'+a1+'" data-k="'+esc(k)+'" aria-label="'+esc(k)+' 時"><option value="">時</option>'+hs.map(function(h){return '<option value="'+h+'"'+(hv===h?' selected':'')+'>'+pad(h)+'</option>'}).join('')+'</select><b>:</b><select data-act="'+a2+'" data-k="'+esc(k)+'" aria-label="'+esc(k)+' 分"><option value="">分</option>';
  for(var m=0;m<60;m++)o+='<option value="'+m+'"'+(mv===m?' selected':'')+'>'+pad(m)+'</option>';
  return o+'</select>'+(v&&!act?'<button class="btn clr" type="button" data-act="fclr" data-k="'+esc(k)+'" aria-label="清除 '+esc(k)+' 時刻">×</button>':'')+'</span>'; }
function slotOpen(date,slot){ return date<M.today||(date===M.today&&M.hm>=OPEN_FLOW[slot]); }

/* v1.23：同一格裡同一步再做一次，記成「<步驟>（第N次）」 */
var REP_RE=/^(.+)（第(\d+)次）$/;
/* 統計時把第 2 次以後的分鐘加回原步驟（同一格同一步合計） */
function repMerge(dur){ if(!dur)return dur; var o={}; Object.keys(dur).forEach(function(k){ var m=k.match(REP_RE), b=m?m[1]:k; o[b]=(o[b]||0)+dur[k]; }); return o; }
/* 新制格：每步耗時（重複的加回原步驟）、超過參考的步驟（卡關）、得分 */
function newCellStats(slot,date,steps,mode,late,asWed,adj){ var dr={steps:steps||[],mode:mode||''}; if(adj)dr.adj=adj; if(late)dr.late=true; if(asWed)dr.asWed=true; /* v12.11.0 當作週三 */ var sc=E.cellScore(ST,slot,date,dr,true), dur={}, tags=[], tmin={};
  (steps||[]).forEach(function(st){ var dd=E.durOf(st); if(dd!=null)dur[st.k]=(dur[st.k]||0)+dd; });
  sc.per.forEach(function(x){ if(x.r.over&&x.r.dur!=null){ tags.push(x.def.k); tmin[x.def.k]=x.r.dur-x.r.ref; } });
  return {score:sc,dur:dur,tags:tags,tmin:tmin}; }
/* 新制格的滿分（試算用：照當天步驟、在家，沒有前晚做好與大人代做） */
function newFull(slot,date){ return E.cellScore(ST,slot,date,{steps:[],mode:'在家'},true).full; }
/* 結算屬於哪個帳本：說明有「所屬週六」照它，否則照事件日期 */
function setLedger(x){ return x.book==='old'?'old':((x.sat||x.date)>=NLS?'new':'old'); }
/* 舊星（v12.7）：meta old_ledger_until 有填時，新帳本開始後舊帳本留到那天，結算可選用舊星或新星；一個結算只用一本帳 */
function bookOf(s,st){ return (s&&s.isNew&&M&&M.keepOpen&&st&&st.book==='old')?'old':(s&&s.isNew?'new':'old'); }
function itemInfo(name){ var it=libItems().filter(function(q){return q.name===name})[0]; if(it){ var pr=ST.prices[it.tier]; return {name:name,n:pr?pr.price:null,icon:pr?pr.icon:'',lib:it}; }
  var op=ST.oldPrices.filter(function(q){return q.name===name})[0]; if(op)return {name:name,n:op.n,icon:op.icon,old:op}; return null; }
function libItems(){ return (LIB&&LIB.state&&LIB.state.items||[]).map(function(it){ var p=(UI.libPend||{})[it.id]; return p?Object.assign({},it,p):it; }).concat((UI.libAdd||[])); }
function shelfItems(){ return libItems().filter(function(it){ return it.onShelf&&it.status!=='刪除'&&it.status!=='已兌換'; }); }

function model(){
  var t=nowTP(), today=t.date;
  var stars=[], sets=[], bonuses=[], off={}, exempt={};
  S.holidays.forEach(function(h){ if(/國定假日/.test(h.description||''))off[evDate(h)]=h.summary||'國定假日'; });
  OFFD=off; /* v12.13.0 */
  S.events.forEach(function(ev){ var d=evDate(ev), m;
    if((m=ev.summary.match(STAR_RE))){ var sl0=m[1].toUpperCase(), p=parseNote(ev.description,sl0,d);
      var o={id:ev.id,date:d,slot:sl0,n:+m[2],url:ev.htmlLink,desc:ev.description,tags:p.tags,tmin:p.tmin,time:p.time,situ:p.situ,note:p.note,obs:p.obs,obsL:p.obsL,legacy:p.legacy.join('\n'),flow:p.flow,isNew:p.isNew,nsteps:p.nsteps,late:!!p.late,pickMs:p.pickMs}; if(p.asWed)o.asWed=true; if(p.adj)o.adj=p.adj;
      if(p.isNew){ var ns=newCellStats(sl0,d,p.nsteps,p.time.mode,p.late,p.asWed,p.adj); o.score=ns.score; o.full=ns.score.full; o.dur=ns.dur; o.tags=ns.tags; o.tmin=ns.tmin; o.ev=null; }
      else { o.ev=timeEval(sl0,d,p.time); o.full=ST.old.slotFull; o.dur=p.flow?repMerge(flowDur(p.flow,sl0,d,p.time.mode)):null; }
      /* 得星率用的星數不超過該格滿分：標題的星數若比頁面算的滿分還多（例如別處寫的標題、沒有步驟行），照滿分算並標「超過滿分」 */
      o.over=o.n>o.full; o.rn=Math.min(o.n,o.full);
      stars.push(o); }
    else if((m=ev.summary.match(EXEMPT_RE))){ var sl=m[1]?m[1].toUpperCase():''; var why=m[2].trim()||'免登'; (sl?[sl]:['M','N']).forEach(function(z){ exempt[d+'|'+z]={id:ev.id,reason:why,url:ev.htmlLink,whole:!sl}; }); }
    else if((m=ev.summary.match(BONUS_RE))){ bonuses.push({id:ev.id,date:d,n:+m[1],name:m[2].trim()||'補回',url:ev.htmlLink}); }
    else if((m=ev.summary.match(SET_RE))){ var rest=m[2].trim(); var bm=rest.match(BONUS_TAG); var q=bm?(bm[1]?+bm[1]:+m[1]):0; rest=rest.replace(BONUS_TAG,'').trim(); var items=rest?rest.split(/[＋+]/).map(function(x){return x.trim()}).filter(Boolean):[];
      var p2=parseNote(ev.description), sm=String(ev.description||'').match(/所屬週六\s*(\d{4}-\d{2}-\d{2})/);
      sets.push({id:ev.id,book:/帳本：舊星/.test(ev.description||'')?'old':'',date:d,sat:sm?sm[1]:'',q:q,bonus:q>0,r:+m[1],items:items,delay:/延後/.test(rest),save:/儲存/.test(rest),url:ev.htmlLink,note:p2.note,obs:p2.obs}); } });
  var byKey={}; stars.forEach(function(s){ var k=s.date+'|'+s.slot; if(!byKey[k])byKey[k]=s; });
  /* 帳本：逐月模擬，上月剩餘只在本月第一次（非延後）結算可用（keepFrom 起的月份改成併入本月、不歸零）。舊帳本＝new_ledger_start 以前；新帳本從那天起算 */
  function sim(L,mk,carryIn,until){ var ev=[];
    L.stars.forEach(function(s){ if(s.date.slice(0,7)===mk&&(!until||s.date<until))ev.push({d:s.date,t:0,v:s.n}); });
    L.sets.forEach(function(x){ if(x.date.slice(0,7)===mk&&(!until||x.date<until))ev.push({d:x.date,t:1,x:x}); });
    ev.sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:a.t-b.t});
    var bal=0,carry=carryIn,open=carryIn>0,used=0,expired=0,earned=0,red=0,kept=false;
    if(L.keepFrom&&mk>=L.keepFrom){ bal=carryIn; carry=0; open=false; kept=carryIn>0; } /* 舊星保留期間、v12.15.1 起新帳本：上月結轉併入本月，不歸零 */
    ev.forEach(function(e){ if(!e.t){bal+=e.v;earned+=e.v;return;}
      var x=e.x; x.avail=bal+(open?carry:0); var rm=x.r-(x.q||0); var use=open?Math.min(carry,rm):0; carry-=use; used+=use; bal-=(rm-use); red+=rm; x.firstUse=open;
      if(open&&!x.delay){ expired=carry; carry=0; open=false; } x.after=bal+(open?carry:0); });
    return {kept:kept,earned:earned,carryIn:carryIn,used:used,expired:expired,open:open,carryLeft:open?carry:0,redeemed:red,remain:bal+(open?carry:0),bal:bal}; }
  function bonusOf(list,setsL){ var bTotal=list.reduce(function(n,b){return n+b.n},0), bUsed=0; setsL.filter(function(x){return x.q>0}).sort(function(a,b){return a.date<b.date?-1:1}).forEach(function(x){ x.bAvail=bTotal-bUsed; bUsed+=x.q; x.bAfter=bTotal-bUsed; });
    return {list:list,total:bTotal,used:bUsed,left:Math.max(0,bTotal-bUsed),state:!bTotal?'':!bUsed?'待處理':bUsed>=bTotal?'已兌換完':'部分兌換'}; }
  function ledger(name,startMk,endMk,carry0,stL,seL,boL,until,keepFrom){ var L={name:name,stars:stL,sets:seL,months:{},bonus:bonusOf(boL,seL),keepFrom:keepFrom||''}, carry=carry0, mk=startMk;
    while(mk<=endMk){ var r=sim(L,mk,carry,until); L.months[mk]=r; carry=Math.max(0,r.remain); mk=nextMonth(mk); }
    L.last=L.months[endMk]||null; L.lastMk=endMk;
    L.availAt=function(d){ var k=d.slice(0,7); var ci=L.months[k]?L.months[k].carryIn:0; var r=sim(L,k,ci,d); return {avail:r.bal+(r.open?r.carryLeft:0),carryOpen:r.open,carryLeft:r.carryLeft,bal:r.bal}; };
    return L; }
  var cur=today.slice(0,7), nlsMk=NLS.slice(0,7), OLDU=ST.oldLedgerUntil||'', keep=!!OLDU&&today>=NLS, untilMk=OLDU.slice(0,7), oldEnd=today<NLS?cur:(keep?(cur<untilMk?cur:untilMk):addDays(NLS,-1).slice(0,7));
  var OLDL=ledger('old',SINCE.slice(0,7),oldEnd,0,stars.filter(function(s){return s.date<NLS}),sets.filter(function(x){return setLedger(x)==='old'}),bonuses.filter(function(b){return b.date<NLS}),keep?null:NLS,OLDU?nlsMk:'');
  var oldRemain=OLDL.last?OLDL.last.remain+OLDL.bonus.left:0;
  /* v12.15.1 新帳本也帶 keepFrom＝起算月份：上月剩餘直接併入本月、永不歸零（家庭規則母本 v12 第九章第 9 條：後批訂好結轉規則前新星不歸零；後批定了再改這裡）。
     起算月份的上月結轉（舊帳本剩餘 × old_ledger_carry）也一起併入、不歸零 */
  var NEWL=today>=NLS?ledger('new',nlsMk,cur,Math.max(0,Math.round(oldRemain*ST.oldLedgerCarry)),stars.filter(function(s){return s.date>=NLS}),sets.filter(function(x){return setLedger(x)==='new'}),bonuses.filter(function(b){return b.date>=NLS}),null,nlsMk):null;
  var oldLeft=OLDL.last?OLDL.last.remain+OLDL.bonus.left:0, keepOpen=keep&&today<=OLDU&&oldLeft>0;
  var LG=NEWL||OLDL;
  function ledgerFor(d){ return d>=NLS&&NEWL?NEWL:OLDL; }
  /* 應登記日：平日、非國定假日、since 起；今天早上格過 due_m、晚上格過 due_n 才算；演練日開放登記但不算漏登 */
  function due(d,slot){ var w=wd(d); if(REHEARSAL[d])return false; if(w===0||w===6)return false; if(off[d])return false; if(d<SINCE)return false; if(d>today)return false; if(d===today&&t.hm<DUE[slot])return false; return true; }
  var regDays=[]; for(var i=0;i<14;i++){ var dd=addDays(today,-i); if(dd<SINCE)break; var w=wd(dd); if((w===0||w===6)&&!REHEARSAL[dd])continue; regDays.push({date:dd,w:w,off:REHEARSAL[dd]?'':(off[dd]||''),rehearsal:!!REHEARSAL[dd],dueM:due(dd,'M'),dueN:due(dd,'N'),M:byKey[dd+'|M']||null,N:byKey[dd+'|N']||null,exM:exempt[dd+'|M']||null,exN:exempt[dd+'|N']||null}); }
  var miss=0; regDays.forEach(function(x){ if(x.dueM&&!x.M&&!x.exM)miss++; if(x.dueN&&!x.N&&!x.exN)miss++; });
  /* 週六清單：first_settle 起到下一個週六 */
  var sats=[], first=ST.firstSettle, nextSat=addDays(today,(6-wd(today)+7)%7);
  for(var s=nextSat;s>=first;s=addDays(s,-7)){ var wk=0, wm=0, wn=0; for(var j=1;j<=5;j++){ var day=addDays(s,-j); var a=byKey[day+'|M'], b=byKey[day+'|N']; if(a){wk+=a.n;wm+=a.n} if(b){wk+=b.n;wn+=b.n} }
    var ws=winStart(s,off), nws=winStart(addDays(s,7),off); var rec=sets.filter(function(x){return x.sat?x.sat===s:(x.date>=ws&&x.date<nws)}); var firstOfMonth=s.slice(8,10)<='07';
    var opts=[]; for(var od=ws;od<nws&&od<=today;od=addDays(od,1))opts.push(od);
    sats.push({date:s,ws:ws,nws:nws,opts:opts,defDate:opts.indexOf(today)>=0&&today<=s?today:(opts.indexOf(s)>=0?s:opts[opts.length-1]),week:wk,wm:wm,wn:wn,rec:rec,future:today<ws,firstOfMonth:firstOfMonth,isNew:s>=NLS}); }
  return {exempt:exempt,bonus:LG.bonus,stepStat:stepStats(stars,null,true),today:today,hm:t.hm,stars:stars,sets:sets,byKey:byKey,months:LG.months,cur:cur,regDays:regDays,miss:miss,sats:sats,off:off,
    OLDL:OLDL,NEWL:NEWL,LG:LG,ledgerFor:ledgerFor,keep:keep,keepOpen:keepOpen,oldLeft:oldLeft,oldUntil:OLDU,availAt:function(d,sat,book){ return (book==='old'?OLDL:ledgerFor(sat||d)).availAt(d); },bonusFor:function(sat,book){ return (book==='old'?OLDL:ledgerFor(sat)).bonus; }};
}

function obsSteps(s){ var r={n:0,yes:0,no:0,bz:0}; if(s.isNew){ (s.nsteps||[]).forEach(function(st){ var d=E.defOf(ST,s.slot,st.k,s.date); if(!d||(d.kind!=='timed')||!(st.s&&st.e))return; r.n++; if(st.came==='no')r.no++; else r.yes++; if(st.busy)r.bz++; }); return r; }
  (s.flow||[]).forEach(function(f){ if(f.call===true){r.n++;r.yes++;} else if(f.call===false){r.n++;r.no++;} if(f.busy)r.bz++; }); return r; }
/* ---------- 帳本（今天 >= new_ledger_start 只顯示新帳本）：一個大數字「可用 N 顆」＋一行本月與已換；結轉、補回有才顯示 ---------- */
function ledgerNow(L){ return L.months[L.lastMk]||{earned:0,carryIn:0,used:0,expired:0,open:false,carryLeft:0,redeemed:0,remain:0}; }
function renderLedger(){ var el=$('ledger'); if(!el)return; var L=M.LG, c=ledgerNow(L), b=L.bonus;
  var h='<p class="avail">可用 <b id="avail-n">'+(c.remain+b.left)+'</b> 顆</p><p class="avs">本月 '+c.earned+'｜已換 '+c.redeemed+'</p>';
  if(c.carryIn)h+='<p class="avx">上月結轉 '+c.carryIn+'：'+(c.kept?'已併入本月，不歸零':c.open?'第一次結算前可用，剩 '+c.carryLeft:'已用 '+c.used+(c.expired?'，歸零 '+c.expired:''))+'</p>';
  if(b.total&&b.left)h+='<p class="avx">'+esc(b.list.map(function(x){return x.name}).join('、'))+' 剩 '+b.left+'（不歸零'+(b.state?'，'+b.state:'')+'）</p>';
  if(M.keepOpen)h+='<p class="avx">舊星 '+M.oldLeft+' 顆（舊價目，用到 '+md(M.oldUntil)+'）</p>'; else if(M.keep&&M.oldLeft>0&&M.today>M.oldUntil)h+='<p class="avx">舊星已到期，歸零 '+M.oldLeft+' 顆</p>';
  el.innerHTML=h; el.setAttribute('data-ledger',L.name); }

/* ---------- 登記 ---------- */
function tagText(s){ return s.tags.map(function(t){return '<span class="tag">'+esc(t)+(s.tmin[t]?' <b>'+s.tmin[t]+' 分</b>':'')+'</span>'}).join(''); }
/* 新制格的摘要：星數／滿分、起點與終點時刻；詳細列每一步 */
function newSlotSummary(s,slot){ var R=R_NEW, f=function(k){ return (s.nsteps||[]).filter(function(x){return x.k===k&&E.repOf(x)===1})[0]||null; }, sm=[];
  var a=f(slot==='M'?R.wake:R.arrive), z=f(slot==='M'?R.out:R.sleep);
  sm.push('滿分 '+s.full); if(slot==='N'&&s.time.mode)sm.push(s.time.mode); if(s.late)sm.push('晚歸');
  var zk=slot==='M'?R.out:R.sleep, zd=E.defOf(ST,slot,zk,s.date); /* v12.10.0 終點停用（days=off）又沒記：摘要不列 */
  sm.push((slot==='M'?R.wake:R.arrive)+' '+(a&&(a.e||a.s)||'未記')); if(z||!(zd&&zd.days==='off'))sm.push(zk+' '+(z&&(z.e||z.s)||'未記'));
  var c=s.score.cnt; var det=[]; det.push('<div class="timeline">給星 '+c.star+' 步｜沒做 '+c.skip+'｜忘了記 '+c.forgot+(c.prev||c.adult?'｜前晚做好／大人代做 '+(c.prev+c.adult):'')+'</div>');
  det.push('<div class="timeline">'+s.score.per.filter(function(x){return x.r.counts}).map(function(x){ return esc(x.def.k)+' '+(x.r.stars==null?'—':x.r.noStar?'不計':x.r.stars)+(x.r.overridden?'（改過）':''); }).join('｜')+'</div>');
  return {line:sm,det:det}; }
/* 免登編輯列（紀錄頁與今天頁的「還有 N 格沒登記」共用） */
function exEditorHtml(x,slot){ var key=x.date+'|'+slot, label=slot==='M'?'早上 M':'晚上 N', h=''; var exO=x['ex'+(slot==='M'?'N':'M')], exLock=!!(exO&&!exO.whole); if(exLock&&UI.exDraft)UI.exDraft.scope='slot'; var ed2=UI.exDraft||{}; h+='<div class="editor" data-exkey="'+key+'"><div class="row"><span class="lbl">原因</span>'+EX_REASONS.map(function(r){return '<button type="button" class="chipt situ" data-act="exr" data-v="'+esc(r)+'" aria-pressed="'+(ed2.reason===r?'true':'false')+'">'+esc(r)+'</button>'}).join('')+'<input type="text" class="obsin" data-act="exfree" maxlength="20" placeholder="自填原因" value="'+esc(EX_REASONS.indexOf(ed2.reason)<0?ed2.reason||'':'')+'" aria-label="自填免登原因"></div><div class="row"><span class="lbl">範圍</span>'+(exLock?'':'<button type="button" class="chipt" data-act="exs" data-v="day" aria-pressed="'+(ed2.scope!=='slot'?'true':'false')+'">整天</button>')+'<button type="button" class="chipt" data-act="exs" data-v="slot" aria-pressed="'+(ed2.scope==='slot'?'true':'false')+'">只這格（'+label+'）</button>'+(exLock?'<span class="hint">'+(slot==='M'?'晚上':'早上')+'已免登，只能記這格</span>':'')+'</div><div class="row"><button class="btn primary" type="button" data-act="exsave">寫入免登</button><button class="btn" type="button" data-act="excancel">取消</button></div><div class="confirm" data-role="confirm" hidden></div></div>'; return h; }
function slotHtml(x,slot){ var s=x[slot], key=x.date+'|'+slot, label=slot==='M'?'早上 M':'晚上 N', op=slotOpen(x.date,slot), dr=fdGet(key)?'（草稿）':'';
  var fb=function(cls,lab){ if(UI.writing===key)return '<span class="miss wr">寫入中…</span>'; return op?'<button class="'+cls+(UI.fkey===key?' on':'')+'" type="button" data-act="fopen" data-where="log" data-key="'+key+'">'+(UI.fkey===key?'收起':lab+dr)+'</button>':''; };
  var h='<div class="slot" data-slot="'+key+'"><div class="sl"><span>'+label+(isNewCell(x.date)?'<span class="hint">｜新制</span>':'')+'</span>';
  if(s){ h+=fb('linkbtn','流程與備註')+'</div>';
    h+='<div class="score '+slot.toLowerCase()+'"><a href="'+esc(s.url)+'" target="_blank" rel="noopener" title="開日曆事件">'+slot+'+'+s.n+'</a>'+(s.over?' <span class="miss" title="標題的星數比這格滿分還多，得星率照滿分算">超過滿分 '+s.full+'</span>':'')+'</div>';
    var dt=[], sm=[];
    if(s.isNew){ var ns=newSlotSummary(s,slot); sm=ns.line; dt=ns.det; }
    else {
    /* 摘要只放起點、準備好、空檔（早；週三另列開始步驟）或在家外食、起點、用時、終點（晚）；故事等收進「詳細」 */
    var fv=function(k){ var f=(s.flow||[]).filter(function(q){return q.k===k})[0]; return f||null; }, story='';
    if(slot==='M'){ var wk=s.time.wake||(fv(R_OLD.wake)&&fv(R_OLD.wake).t)||''; sm.push(R_OLD.wake+' '+(wk||'未記')); var ot=s.time.out||(fv(R_OLD.out)&&fv(R_OLD.out).t)||'', rd=s.time.ready||ot, gap=null;
      if(wd(x.date)===3&&s.time.hw)sm.push('開始'+HWL+' '+s.time.hw); if(wd(x.date)===3&&s.time.hwMin!=null)sm.push(HWL+' '+s.time.hwMin+' 分'); sm.push('準備好 '+(rd||'未記')+(s.ev&&s.ev.judge?'（扣'+HWL+' '+s.ev.judge+'）':'')); if(s.time.ready&&ot){ gap=hm2m(ot)-hm2m(s.time.ready); if(gap>=0)sm.push('空檔 '+gap+' 分'); } }
    else { var md0=s.time.mode||(s.flow?'在家':''); if(md0)sm.push(md0); var ar=s.time.arrive||(fv(R_OLD.arrive)&&fv(R_OLD.arrive).t)||''; sm.push(R_OLD.arrive+' '+(ar||'未記')); if(s.ev&&s.ev.used!=null)sm.push('用了 '+s.ev.used+' 分'); var sl=fv(R_OLD.sleep); sm.push(R_OLD.sleep+' '+(sl&&sl.t?sl.t:'未記'));
      var sy=fv(R_OLD.story); story=sy?(sy.skip?'沒'+R_OLD.story:sy.forgot?R_OLD.story+' 忘了記':s.dur&&s.dur[R_OLD.story]!=null?R_OLD.story+' '+s.dur[R_OLD.story]+' 分':'有'+R_OLD.story):''; }
    if(slot==='M'&&s.time.ready&&s.time.out)dt.push('<div class="timeline">'+esc(R_OLD.out)+' '+esc(s.time.out)+'</div>'); if(slot==='N'&&story)dt.push('<div class="timeline">'+esc(story)+'</div>'); if(s.ev)dt.push('<div class="timeline">'+(s.time.mode?esc(s.time.mode)+'｜':'')+esc(s.ev.text)+(s.flow?'｜流程 '+s.flow.filter(function(f){return f.t||f.mn!=null}).length+' 步':'')+'</div>'); else if(slot==='N'&&x.date>=ST.flowTimeSince)dt.push('<div><span class="miss">未記時間</span></div>');
    }
    h+='<div class="sumline">'+sm.map(esc).join('｜')+'</div>';
    if(s.tags.length||s.situ.length)dt.push('<div class="tags">'+tagText(s)+s.situ.map(function(t){return '<span class="tag situ">'+esc(t)+'</span>'}).join('')+'</div>');
    var ot0=obsText(s.obs), cs=obsSteps(s); if(ot0||cs.n)dt.push('<div class="timeline obsl">觀測｜'+esc([ot0,cs.n?'他來叫 '+cs.yes+'／沒來叫 '+cs.no+'（記了 '+cs.n+' 步）':'',cs.bz?'大人沒空 '+cs.bz+' 步':''].filter(Boolean).join('｜'))+(Object.keys((s.obs||{}).src||{}).some(function(k){return s.obs.src[k]==='備註'})?'<small>（部分取自備註）</small>':'')+'</div>');
    if(s.note)dt.push('<div class="note">'+esc(s.note)+'</div>');
    if(s.legacy)dt.push('<div class="legacy" title="舊格式的說明文字">'+esc(s.legacy)+'</div>');
    var lb=['詳細']; if(s.tags.length)lb.push('卡關 '+s.tags.length); if(s.situ.length)lb.push('情況 '+s.situ.length); if(ot0||cs.n)lb.push('有觀測'); if(s.note)lb.push('有備註');
    if(dt.length)h+='<details class="more" data-det="'+key+'"'+((UI.det||{})[key]?' open':'')+'><summary>'+lb.join('・')+'</summary>'+dt.join('')+'</details>';
  } else if(x['ex'+slot]){ var ex=x['ex'+slot]; h+='<span class="tag situ">免登</span></div><div class="hint"><a href="'+esc(ex.url)+'" target="_blank" rel="noopener">'+esc(ex.reason)+(ex.whole?'（整天）':'（只這格）')+'</a></div>'; }
  else if(x['due'+slot]){ h+='<span class="miss">未登記</span></div>'; if(UI.exKey!==key)h+='<div class="pickrow">'+fb('btn','登記')+'<button class="btn" type="button" data-act="exopen" data-key="'+key+'">免登</button></div>';
    if(UI.exKey===key)h+=exEditorHtml(x,slot); }
  else if(x.off){ h+='</div><div class="hint">'+esc(x.off)+'</div>'; }
  else { h+='</div>'+(x.date===M.today&&!op?'<div class="hint">'+OPEN_FLOW[slot]+' 起</div>':'')+(op?'<div class="pickrow">'+fb('btn','登記')+'</div>':''); }
  return h+'</div>'; }

/* ---------- 舊制逐步流程面板（v1.23）：從那一格打開，一台裝置記，草稿同步，最後一次送出 ---------- */
function curFD(){ var d=fdGet(UI.fkey)||fdFromStar(M.byKey[UI.fkey]); d.mn=d.mn||{}; d.who=d.who||{}; d.call=d.call||{}; d.bz=d.bz||{}; d.obs=d.obs||{}; d.sn=d.sn||{}; d.st=d.st||{}; d.tags=d.tags||[]; d.tmin=d.tmin||{}; d.situ=d.situ||[]; d.sugOff=d.sugOff||{}; return d; }
function saveFD(d){ d.from='local'; fdSet(UI.fkey,d); }
function flowFinal(slot,date,d,stat,fill){ var arr=flowArr(slot,date,d,fill), C=flowCalc(slot,date,arr,d.mode,d.order), ovs=overList(slot,C.dur,stat), sk={}; ovs.forEach(function(o){sk[o.k]=1});
  /* 卡關只由時間算出；舊的手動卡關，只保留這次算不出耗時的步驟 */
  var keepOld=d.tags.filter(function(k){ return !sk[k]&&C.dur[k]==null; }), tags=[], tmin={};
  keepOld.forEach(function(k){ if(!d.sugOff[k]){ tags.push(k); if(d.tmin[k])tmin[k]=d.tmin[k]; } });
  ovs.forEach(function(o){ if(!d.sugOff[o.k]){ tags.push(o.k); tmin[o.k]=o.over; } });
  return {arr:arr,C:C,dur:C.dur,ovs:ovs,keepOld:keepOld,st:{tags:tags,tmin:tmin,situ:d.situ.slice(),note:noteJoin(d,arr),obs:obsFinal(slot,d,d.st[R_OLD.story]==='略'),time:(function(){ var tm=flowTime(slot,date,arr,d.mode); if(slot==='M'&&wd(date)===3&&C.dur[WEDK]!=null)tm.hwMin=C.dur[WEDK]; return tm; })(),flow:arr}}; }
function obsFinal(slot,d,noStory){ var o=d.obs||{}, r={}; if(slot==='M'){ if(o.wake)r.wake=o.wake; else if(o.selfWake||o.wakeBy==='self')r.wakeBy='self'; else if(o.wakeBy==='call')r.wakeBy='call'; if(o.mood)r.mood=o.mood; if(o.moodNote&&o.moodNote.trim())r.moodNote=o.moodNote.trim(); } else if(noStory&&o.react&&o.react.trim())r.react=o.react.trim(); return r; }
function flowCtx(){ var date=UI.fkey.split('|')[0], slot=UI.fkey.split('|')[1], s=M.byKey[UI.fkey], d=curFD(), stat=stepStats(M.stars,date,true), F=flowFinal(slot,date,d,stat), C=F.C, ovk={}, mg={}, bd={};
  F.ovs.forEach(function(o){ovk[o.k]=o}); C.merged.forEach(function(g){ g.ks.forEach(function(k){mg[k]=g}); }); C.bad.forEach(function(g){ g.ks.forEach(function(k){bd[k]=g}); });
  var ord=fdOrder(slot,date,d), defs={}; flowSteps(slot,date,d.mode).forEach(function(o){defs[o.k]=o});
  return {date:date,slot:slot,s:s,d:d,stat:stat,F:F,C:C,ovk:ovk,mg:mg,bd:bd,ord:ord,defs:defs,local:!!fdGet(UI.fkey),isToday:date===M.today,nonA:ord.filter(function(k){return !ANCHOR[k]&&!LAST[k]})}; }
function stepDef(x,k){ if(x.defs[k])return x.defs[k]; var m=k.match(REP_RE); if(m&&x.defs[m[1]])return Object.assign({},x.defs[m[1]],{k:k,noskip:true,rep:+m[2],min:null,hint:'這一格第 '+m[2]+' 次「'+m[1]+'」；不要了按「復原」就拿掉'}); return {k:k,hint:'舊步驟名稱（拆開前的紀錄），不併入新步驟統計'}; }
function stepDone(x,k){ var v=x.d.st[k]; return !!(v&&v!=='忘')||x.d.mn[k]!=null; }
function stepInfo(x,o){ var k=o.k, v=x.d.st[k]||'', skip=v==='略', heard=v==='聽', fgt=v==='忘', mn=x.d.mn[k], du=x.C.dur[k], sd=stdFor(x.slot,k,x.stat), ov=x.ovk[k], g=x.mg[k], b=x.bd[k], info='';
  if(o.story&&heard)info=du!=null?'聽了 '+du+' 分（流程做完到'+esc(R_OLD.sleep)+'，含禱告，自動算）':(g?'':'記了「'+esc(R_OLD.sleep)+'」時刻才算得出聽幾分');
  else if(skip)info=o.story?'沒聽':'沒做';
  else if(fgt&&mn==null)info='忘了記時間';
  else if(o.anchor)info=v?'起點':'';
  else if(du!=null)info='花 '+du+' 分'+(x.C.src[k]==='推'?'（由前後時刻回推）':x.C.src[k]==='填'?'（你填的）':'')+(sd?'｜'+sd.src+' '+sd.min:'')+(ov?'，超過 '+ov.over+' 分':'');
  else if(g)info='和'+esc(g.ks.filter(function(q){return q!==k}).join('、'))+'合計 '+g.total+' 分，拆不開；再填其中 '+(g.ks.length-1)+' 步的分鐘就能回推';
  else if(b)info='填的分鐘（'+b.known+'）比前後時刻差（'+b.gap+'）還多，請檢查';
  else if(!v&&mn==null)info=sd?sd.src+' '+sd.min+' 分':'';
  var later=v&&!skip&&!heard&&!fgt?x.ord.filter(function(q,qi){ return qi>x.ord.indexOf(k)&&x.d.st[q]&&x.d.st[q]!=='略'&&x.d.st[q]!=='忘'&&x.d.st[q]!=='聽'&&x.d.st[q]<v; }):[];
  if(later.length)info='時刻比排在後面的「'+esc(later.join('、'))+'」還晚：按錯、打錯，或是順序要調？'+(info?'｜'+info:'');
  return {text:info,warn:!!(ov||b||later.length)}; }
function whoBtn(x,k){ var wv=x.d.who[k]||x.d.whoDef||''; return '<button type="button" class="btn whob'+(wv?' set':'')+(x.d.who[k]?' own':'')+'" data-act="fwho" data-k="'+esc(k)+'" title="點一下切換：自己做 → 爸爸陪 → 媽媽陪">'+(wv?WHO_LBL[wv]:'誰陪？')+'</button>'; }
function wakePick(v,a1,a2){ var hv=v?+v.slice(0,2):null, mv=v?+v.slice(3,5):null, pt=(UI.wpart||{})[UI.fkey]||{}; if(hv==null&&pt.h!=null)hv=pt.h; if(mv==null&&pt.m!=null)mv=pt.m;
  var o='<span class="hmpick"><select data-act="'+(a1||'fwh')+'" aria-label="自己醒來 時"><option value="">時</option>'+[4,5,6,7,8].map(function(h){return '<option value="'+h+'"'+(hv===h?' selected':'')+'>'+pad(h)+'</option>'}).join('')+'</select><b>:</b><select data-act="'+(a2||'fwm')+'" aria-label="自己醒來 分"><option value="">分</option>';
  for(var m=0;m<60;m++)o+='<option value="'+m+'"'+(mv===m?' selected':'')+'>'+pad(m)+'</option>'; return o+'</select></span>'; }
/* 今天、而且現在的鐘點落在這一格的時段（早上 04–11 時、晚上 15–00 時）才直接記「現在」；補記一律選時刻 */
function liveNow(date,slot){ var t=nowTP(); if(date!==t.date)return false; return HOURS[slot].indexOf(+t.hm.slice(0,2))>=0; }
function lastHour(d,slot){ var best=null; Object.keys(d.st||{}).forEach(function(k){ var v=d.st[k]; if(v&&/^\d{2}:\d{2}$/.test(v)&&(!best||v>best))best=v; }); return best?+best.slice(0,2):null; }
function noteJoin(d,arr){ var a=[]; if(d.note&&d.note.trim())a.push(d.note.trim()); var sn=d.sn||{}, ks=(arr||[]).map(function(f){return f.k}); Object.keys(sn).sort(function(x,y){return ks.indexOf(x)-ks.indexOf(y)}).forEach(function(k){ if(sn[k]&&sn[k].trim())a.push(k+'：'+sn[k].trim().replace(/[\n；]+/g,' ')); }); return a.join('；'); }
function curK(){ return ((UI.fcur||{})[UI.fkey])||null; }
function recBox(x){ var k=curK(), h='<div class="recbox">';
  if(k==='__send')return h+sendInner(x)+'</div>';
  if(!k)return h+'<div class="recempty">點他剛做完的那一步</div></div>';
  var o=stepDef(x,k), v=x.d.st[k]||'', skip=v==='略', heard=v==='聽', dn=stepDone(x,k)||skip||heard||(o.story&&v==='略'), ek=UI.fkey+'|'+k, editing=!!(UI.fedit||{})[ek], fixing=!!(UI.ffix||{})[UI.fkey];
  var inf=stepInfo(x,o); if(o.story&&!heard)inf={text:'',warn:false};
  h+='<div class="rechd"><span class="recname">'+esc(k)+'</span>'+(fixing?'<span class="badge fix">正在改</span>':'');
  if(o.story)h+='<span class="rect">'+(heard?'有聽':skip?'沒聽':'')+'</span>';
  else if(skip)h+='<span class="rect">沒做</span>';
  else if(v&&v!=='忘'&&!editing)h+='<span class="rect">'+esc(v)+'</span>';
  h+='</div>';
  if(!o.story&&(editing||(!v||v==='忘')&&!skip)){ h+='<div class="wzrow">'+hmPick(x.slot,k,v&&v!=='忘'?v:'')+(editing&&v&&v!=='忘'?'<button class="btn" type="button" data-act="fdone" data-k="'+esc(k)+'">不改了</button>':'')+'</div>'; if(!o.anchor&&!o.point)h+='<div class="wzrow"><span class="wzl">或只填</span><input class="mn" type="text" inputmode="numeric" autocomplete="off" maxlength="3" placeholder="花幾分" data-act="fmin" data-k="'+esc(k)+'" value="'+(x.d.mn[k]!=null?x.d.mn[k]:'')+'" aria-label="'+esc(k)+' 花幾分鐘"></div>'; }
  if(o.anchor){
    if(x.slot==='N')h+=modeRow(x.d.mode,'fmode');
    if(x.slot==='M')h+=wakeRows(x.d.obs||{},'fwakeby','fmood','fmoodn');
    h+=whoDefRow(x.d.whoDef,'fwhodef');
  } else if(o.story){
    if(skip)h+='<div class="wzrow"><input class="obsin" type="text" autocomplete="off" maxlength="80" placeholder="他的反應（一句，選填）" data-act="freact" value="'+esc((x.d.obs||{}).react||'')+'" aria-label="故事沒聽時他的反應"></div>';
  } else if(!o.point&&!skip&&dn){
    var cv=x.d.call[k]; h+='<div class="wzrow"><button type="button" class="chipt big cally" data-act="fcallt" data-k="'+esc(k)+'" data-v="y" aria-pressed="'+(cv===true?'true':'false')+'">他來叫</button><button type="button" class="chipt big calln" data-act="fcallt" data-k="'+esc(k)+'" data-v="n" aria-pressed="'+(cv===false?'true':'false')+'">沒來叫</button><button type="button" class="chipt big bzb" data-act="fbusy" data-k="'+esc(k)+'" aria-pressed="'+(x.d.bz[k]?'true':'false')+'">大人沒空</button></div>';
  }
  var r2=[], live=liveNow(x.date,x.slot);
  if(!o.story&&!skip&&live)r2.push('<button class="btn now" type="button" data-act="fnow" data-k="'+esc(k)+'">'+(v&&v!=='忘'?'改成現在':'記現在')+'</button>');
  if(o.story)r2.push('<button class="btn" type="button" data-act="fstory" data-k="'+esc(k)+'">'+(skip?'改成有聽':'改成沒聽')+'</button>');
  else if(dn&&!editing&&!skip)r2.push('<button class="btn" type="button" data-act="fedit" data-k="'+esc(k)+'">改時刻</button>');
  else if(skip)r2.push('<button class="btn" type="button" data-act="fedit" data-k="'+esc(k)+'">改成有做</button>');
  if(!o.anchor&&!o.noskip&&!o.story&&!skip)r2.push('<button class="btn" type="button" data-act="fskipset" data-k="'+esc(k)+'">改成沒做</button>');
  if(dn&&!skip&&!o.anchor&&!o.story&&!AFTER[k]&&!LAST[k]&&v!=='忘')r2.push('<button class="btn" type="button" data-act="fagain" data-k="'+esc(k)+'">又一次</button>');
  if(dn||x.d.mn[k]!=null)r2.push('<button class="btn" type="button" data-act="fundo" data-k="'+esc(k)+'">復原</button>');
  r2.push('<button class="btn'+((x.d.sn||{})[k]?' set':'')+'" type="button" data-act="fsnote" data-k="'+esc(k)+'">'+((x.d.sn||{})[k]?'備註 ✎':'備註')+'</button>');
  var more=!o.anchor&&!o.point&&!o.story&&!skip&&dn;
  if(more)r2.push('<button class="btn" type="button" data-act="fmore">'+((UI.fmore||{})[UI.fkey]?'更多▾':'更多▸')+'</button>');
  if(dn&&!editing&&!o.anchor)r2.push('<button class="btn primary" type="button" data-act="fdone2">這步好了</button>');
  if(o.anchor&&dn&&!editing)r2.push('<button class="btn primary" type="button" data-act="fdone2">開始記步驟</button>');
  if(r2.length)h+='<div class="wzrow">'+r2.join('')+'</div>';
  if(((UI.fsn||{})[UI.fkey]===k)||(x.d.sn||{})[k])h+='<div class="wzrow"><input class="obsin wide" type="text" autocomplete="off" maxlength="120" placeholder="這一步的備註（選填）" data-act="fsntext" data-k="'+esc(k)+'" value="'+esc((x.d.sn||{})[k]||'')+'" aria-label="'+esc(k)+' 的備註"></div>';
  if(more&&(UI.fmore||{})[UI.fkey]){ var mn=x.d.mn[k]; h+='<div class="wzrow more">'+whoBtn(x,k)+'<input class="mn" type="text" inputmode="numeric" autocomplete="off" maxlength="3" placeholder="花幾分" data-act="fmin" data-k="'+esc(k)+'" value="'+(mn!=null?mn:'')+'" aria-label="'+esc(k)+' 花幾分鐘"></div>'; }
  if(o.hint&&!inf.text)h+='<div class="fd">'+esc(o.hint)+'</div>';
  if(inf.text)h+='<div class="fd'+(inf.warn?' warnf':'')+'">'+inf.text+'</div>';
  return h+'</div>'; }
/* 起點共用：在家／外食、怎麼醒的與精神、這次主要 */
function modeRow(mode,act){ return '<div class="wzrow">'+[['在家','🏠'],['外食','🍱']].map(function(m){return '<button type="button" class="chipt big" data-act="'+act+'" data-v="'+m[0]+'" aria-pressed="'+(mode===m[0]?'true':'false')+'">'+m[1]+' '+m[0]+'</button>'}).join('')+'</div>'; }
function wakeRows(ob,aBy,aMood,aMoodN){ var sw=ob.wake||ob.selfWake||ob.wakeBy==='self'; return '<div class="wzrow"><span class="wzl">怎麼醒的</span><button type="button" class="chipt big" data-act="'+aBy+'" data-v="call" aria-pressed="'+(ob.wakeBy==='call'&&!sw?'true':'false')+'">叫醒的</button><button type="button" class="chipt big" data-act="'+aBy+'" data-v="self" aria-pressed="'+(sw?'true':'false')+'">自己醒了</button></div>'+(sw?'<div class="wzrow"><span class="wzl">幾點（選填）</span>'+wakePick(ob.wake,aBy==='fwakeby'?'fwh':'nwh',aBy==='fwakeby'?'fwm':'nwm')+'</div>':'')+moodRow(ob,aMood,aMoodN); }
/* v12.9.0 精神一列另外拿出來：新制面板的「怎麼醒的」移到格子開頭的起點行，精神仍在「這一格的更多」 */
function moodRow(ob,aMood,aMoodN){ return '<div class="wzrow"><span class="wzl">精神</span>'+MOODS.map(function(m){return '<button type="button" class="chipt big" data-act="'+aMood+'" data-v="'+m+'" aria-pressed="'+(ob.mood===m?'true':'false')+'">'+m+'</button>'}).join('')+'<input class="obsin" type="text" autocomplete="off" maxlength="80" placeholder="精神一句（選填）" data-act="'+aMoodN+'" value="'+esc(ob.moodNote||'')+'" aria-label="精神一句話"></div>'; }
function whoDefRow(v,act){ return '<div class="wzrow"><span class="wzl">這次主要</span>'+WHO.map(function(w){return '<button type="button" class="chipt big" data-act="'+act+'" data-v="'+w+'" aria-pressed="'+(v===w?'true':'false')+'">'+WHO_LBL[w].replace('做','').replace('陪','')+'</button>'}).join('')+'</div>'; }
function refPlain(slot,date,tm){ var r=timeEval(slot,date,tm); if(!r)return null; var why, dl=r.ded&&r.ded.sum?r.ded.list.join('、'):'';
  if(slot==='N')why=R_OLD.arrive+' '+tm.arrive+'，做完 '+tm.done+'，用了 '+r.used+' 分（'+(tm.mode||'在家')+(dl?'標準 '+r.base+' 分，扣掉沒做的'+dl+'，改成 '+r.target+' 分':'目標 '+r.target+' 分')+(r.over>0?'，超過 '+r.over+' 分':'，沒超過')+'）';
  else { var lines=dl?'，'+dl.replace(/ \d+/g,'')+'沒做，3 顆線改 '+r.l3+'、2 顆線改 '+r.l2:'（'+ST.old.line3+' 前 3 顆、'+ST.old.line2+' 前 2 顆）';
    if(r.judge)why='準備好 '+tm.ready+'，扣掉'+HWL+' '+r.hwm+' 分'+(tm.hwMin==null?'（沒做以 0 分計）':'')+'，算 '+r.judge+lines;
    else why=(tm.ready||tm.out)+' 準備好'+lines; }
  return {stars:r.stars,why:why}; }
function sendInner(x){ var date=x.date, slot=x.slot, s=x.s, d=x.d, F=x.F, h='<div class="rechd"><span class="recname">送出這一格</span></div>';
  var rec=0, sk=0, empty=[], story=''; x.ord.forEach(function(k){ var v=x.d.st[k]; if(stepDef(x,k).story){ if(v==='略')story='沒聽'; else if(v==='聽')story='有聽'; else empty.push(k); return; } if(v==='略')sk++; else if(stepDone(x,k))rec++; else empty.push(k); });
  h+='<div class="sdsum">記了 <b>'+rec+'</b> 步　沒做 <b>'+sk+'</b> 步'+(story?'　故事 <b>'+story+'</b>':'')+(empty.length?'　還空著 <b>'+empty.length+'</b> 步<small>（'+esc(empty.join('、'))+'，送出會記成「忘了記」）</small>':'')+'</div>';
  var ref=refPlain(slot,date,F.st.time);
  h+='<div class="sdsec"><div class="sdl">星數</div>';
  if(s)h+='<div class="hint">已登記 '+slot+'+'+s.n+'，這次只更新紀錄</div>';
  else { var n=d.n!=null?d.n:ref?ref.stars:null; h+='<div class="starpick big">'+[0,1,2,3].map(function(q){return '<button type="button" class="chipt star'+(ref&&ref.stars===q?' sug':'')+'" data-act="fpickn" data-n="'+q+'" aria-pressed="'+(n===q?'true':'false')+'">'+q+(ref&&ref.stars===q?'<small>照時間</small>':'')+'</button>'}).join('')+'</div>'; }
  h+='<div class="hint">'+(ref?'照時間算是 '+ref.stars+' 顆：'+esc(ref.why)+'。星數仍由大人決定。':'時間不夠算不出建議（要有'+esc(slot==='N'?R_OLD.arrive+'和最後一步':'準備好')+'的時刻），由大人決定。')+'</div></div>';
  var ov=F.ovs.length||F.keepOld.length;
  if(ov)h+='<div class="sdsec"><div class="sdl">比平常久的步驟</div>'+F.ovs.map(function(o){return '<button type="button" class="chipt" data-act="fsug" data-k="'+esc(o.k)+'" aria-pressed="'+(d.sugOff[o.k]?'false':'true')+'">'+esc(o.k)+' 多 '+o.over+' 分</button>'}).join('')+F.keepOld.map(function(k){return '<button type="button" class="chipt" data-act="fsug" data-k="'+esc(k)+'" aria-pressed="'+(d.sugOff[k]?'false':'true')+'">'+esc(k)+'（之前記的）</button>'}).join('')+'</div>';
  h+=situHtml(slot,d.situ,'fsitu');
  h+=noteHtml(d,'fnote');
  h+='<div class="wzrow"><button class="btn primary big" type="button" data-act="fsubmit">確認送出</button><button class="btn" type="button" data-act="fback">返回</button>'+(x.local?'<button class="btn ghost" type="button" data-act="fclear">'+(s?'放棄這次修改':'清除草稿')+'</button>':'')+'</div>';
  return h; }
function situHtml(slot,situ,act){ return '<div class="sdsec"><div class="sdl">今天有特殊狀況嗎</div>'+SITU[slot].concat(situ.filter(function(t){return SITU[slot].indexOf(t)<0})).map(function(t){return '<button type="button" class="chipt situ" data-act="'+act+'" data-v="'+esc(t)+'" aria-pressed="'+(situ.indexOf(t)>=0?'true':'false')+'">'+esc(t)+'</button>'}).join('')+'</div>'; }
function noteHtml(d,act){ var sn=Object.keys(d.sn||{}).filter(function(k){return d.sn[k]&&String(d.sn[k]).trim()});
  return '<div class="sdsec"><div class="sdl">備註</div>'+(sn.length?'<div class="hint">各步的備註會一起寫進去：'+esc(sn.map(function(k){return k+'：'+d.sn[k]}).join('；'))+'</div>':'')+'<textarea id="fnote" data-act="'+act+'" placeholder="整格的備註（選填）">'+esc(d.note||'')+'</textarea></div>'; }
function flowHtml(){ var x=flowCtx(), cur=curK();
  var h='<div class="card flow pk" id="flow"><div class="wzbar"><h3>'+md(x.date)+' 週'+WD[wd(x.date)]+' '+(x.slot==='M'?'早上':'晚上')+'<small>'+(x.local?'草稿，還沒送出':x.s&&x.s.flow?'日曆上的紀錄':'')+'</small></h3><button class="btn ghost" type="button" data-act="fclose" title="關掉面板，草稿會留著">關閉 ✕</button></div>';
  h+=recBox(x);
  var isDone=function(k){ var v=x.d.st[k]; return v==='略'||v==='聽'||stepDone(x,k); };
  var def=flowSteps(x.slot,x.date,x.d.mode).map(function(o){return o.k});
  var todo=def.filter(function(k){ return !isDone(k)&&k!==cur; }); todo=todo.filter(function(k){return !AFTER[k]}).concat(todo.filter(function(k){return AFTER[k]}));
  var nxt=def.filter(function(k){ return !isDone(k)&&k!==cur&&!AFTER[k]; })[0]||null;
  h+='<div class="pksec"><div class="pkl">還沒記（'+todo.length+'）</div><div class="pkgrid">'+todo.map(function(k){ return '<button type="button" class="pkopt'+(k===nxt?' nxt':'')+'" data-act="frec" data-k="'+esc(k)+'">'+esc(k)+'</button>'; }).join('')+'<button type="button" class="pkopt send'+(cur==='__send'?' on':'')+'" data-act="fsend">送出 ✓</button></div></div>';
  var dn=x.ord.filter(function(k){ return isDone(k); });
  if(dn.length)h+='<div class="pksec"><div class="pkl">已記（'+dn.length+'）</div><div class="pkdone">'+dn.map(function(k){ var v=x.d.st[k], mk=[]; if(x.d.call[k]===true)mk.push('來叫'); if(x.d.call[k]===false)mk.push('沒來叫'); if(x.d.bz[k])mk.push('大人沒空'); var t=v==='略'?(stepDef(x,k).story?'沒聽':'沒做'):v==='聽'?'有聽':v&&v!=='忘'?v:(x.d.mn[k]!=null?x.d.mn[k]+' 分':''); if((x.d.sn||{})[k])mk.push('✎'); return '<button type="button" class="pkdn'+(v==='略'?' sk':'')+(k===cur?' on':'')+(stepInfo(x,stepDef(x,k)).warn?' over':'')+'" data-act="fcur" data-k="'+esc(k)+'"><b>'+esc(k)+'</b><span>'+esc(t)+(mk.length?'｜'+esc(mk.join('、')):'')+'</span></button>'; }).join('')+'</div><div class="wzrow"><button class="btn" type="button" data-act="fsort">照時刻排序</button></div></div>';
  return h+'</div>'; }
/* 寫入 M+／N+：先更新畫面（樂觀更新），再寫日曆；失敗就退回草稿。新制格 title 跟著新算出的總星改（newN 有給時） */
async function writeCell(key,n,lines,saved,isNewC){ if(UI.try||fkParts(key).isTry)return; var date=key.split('|')[0], slot=key.split('|')[1], s=M.byKey[key], oldEv=null, pid='pending-'+key;
  var compose=function(desc){ var kp=parseNote(desc,slot,date).legacy.join('\n').trim(); return isNewC?lines.join('\n')+(kp?'\n'+kp:''):(kp?kp+(lines.length?'\n':''):'')+lines.join('\n'); };
  var title=slot+'+'+n;
  if(s){ for(var i=0;i<S.events.length;i++){ if(S.events[i].id===s.id){ oldEv=S.events[i]; var tmp=Object.assign({},oldEv); tmp.description=compose(oldEv.description); if(isNewC)tmp.summary=title; S.events[i]=tmp; break; } } }
  else S.events.push({id:pid,summary:title,description:lines.join('\n'),start:{date:date},htmlLink:''});
  busy=true; UI.writing=key; fdDel(key); UI.fkey=null; renderAll();
  status('<span>寫入中…</span><span>'+md(date)+' '+esc(isNewC||!s?title:slot+'+'+s.n)+' 已先記在畫面上，正在寫進'+esc(CAL_LBL)+'</span>');
  try{
    if(s){ var fresh=await call('get_event',{calendarId:CAL,eventId:s.id}); var desc=compose(fresh.description);
      var inp={calendarId:CAL,eventId:s.id,description:desc,notificationLevel:'NONE'}; if(isNewC)inp.summary=title;
      var up=await call('update_event',inp);
      replaceEv(up&&up.id?up:Object.assign({},fresh,{description:desc}));
      done('<span class="ok">已更新</span><span>'+md(date)+' '+esc(isNewC?title:slot+'+'+s.n)+' 的流程與說明</span>');
    } else {
      var same=function(evs){ return evs.filter(function(ev){var m=String(ev.summary||'').match(STAR_RE);return m&&m[1].toUpperCase()===slot&&evDate(ev)===date}); };
      var dup=same(await dayEvents(date));
      if(dup.length)throw {code:'exists',message:md(date)+' 已經有 '+dup[0].summary+'（可能是另一位大人剛登記）；草稿已退回，請按「重新掃描」後再送出，會改成更新說明'};
      var ci={calendarId:CAL,summary:title,startTime:date+'T00:00:00Z',endTime:addDays(date,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'};
      if(lines.length)ci.description=lines.join('\n');
      var cr=await createEv(ci,function(){ return dayEvents(date).then(function(evs){ return same(evs)[0]||null; }); }); if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新掃描」核對'};
      S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr));
      done('<span class="ok">已送出</span><span>'+md(date)+' '+esc(title)+'＋流程</span>');
    }
    UI.writing=null; lsSet(S); busy=false; renderAll(); if(!s)remind(true).catch(function(){});
  }catch(e){
    if(s){ if(oldEv)replaceEv(oldEv); } else S.events=S.events.filter(function(q){return q.id!==pid});
    fdRestore(key,saved); UI.writing=null; UI.fkey=key; busy=false; renderAll();
    status('<span class="err">寫入失敗，已退回草稿：'+esc(errText(e))+'</span>');
  }
  busy=false; }
async function writeFlow(key,n){ var date=key.split('|')[0], slot=key.split('|')[1], d=curFD(); var F=flowFinal(slot,date,d,stepStats(M.stars,date,true),true);
  var saved=JSON.parse(JSON.stringify(d)), lines=noteLines(F.st,slot), s=M.byKey[key];
  return writeCell(key,s?s.n:n,lines,saved,false); }

/* ---------- 新制逐步流程面板（v12：每步給星） ----------
   選一步 → 大鈕「開始」（記 s）→「完成」（記 e）→ 顯示這步幾顆。正在進行的時段直接記現在，否則開時、分選單。
   同一時間只能有一步在計時；開始另一步時先問要不要把正在計時的那步按完成。草稿每次變動寫 live.json（開始、完成立即寫）。 */
function skey(st){ return st.k+'|'+E.repOf(st); }
function newStep(k,rep){ return {k:k,rep:rep||1,s:null,e:null,came:'yes',redo:false,busy:false,who:null,'var':null,st:null,starsOverride:null,note:''}; }
function ndFromStar(s){ var d={sys:12,steps:s&&s.nsteps?JSON.parse(JSON.stringify(s.nsteps)):[],mode:(s&&s.time.mode)||'在家',whoDef:null,obs:Object.assign({},(s&&s.obsL)||{}),situ:s?s.situ.slice():[],note:s?s.note||'':'',from:'event'};
  if(s&&s.late)d.late=true; if(s&&s.pickMs!=null)d.pickFix=s.pickMs; /* v12.10.0 晚歸、選任務時間（重開已送出的格照說明寫的） */ if(s&&s.asWed)d.asWed=true; /* v12.11.0 當作週三 */ if(s&&s.adj)d.adj=JSON.parse(JSON.stringify(s.adj)); /* v12.27.0 今天調整 */ return d; }
/* v12.11.0 這一格（正式的早上、不是週三、日曆上還沒有紀錄）要不要照週三：看 live.json 的 wedNext（前一晚或當天早上勾的） */
function wedFlag(key){ var kp=fkParts(key), w=RUN.wedNext; return !kp.isTry&&kp.slot==='M'&&wd(kp.date)!==3&&!!w&&w.date===kp.date&&!!w.on; }
function curND(){ var d=fdGet(UI.fkey); if(!d||d.sys!==12)d=ndFromStar(fkParts(UI.fkey).isTry?null:M.byKey[UI.fkey]); if(fkParts(UI.fkey).isTry){ d['try']=true; if(d.asWed==null)d.asWed=!!UI.tryWed; }
  else if(d.asWed==null&&!M.byKey[UI.fkey]&&wedFlag(UI.fkey))d.asWed=true; /* v12.11.0 前一晚勾的「明早照週三」 */ d.steps=d.steps||[]; d.obs=d.obs||{}; d.situ=d.situ||[]; d.mode=d.mode||'在家'; return d; }
function saveND(d,now,soon){ d.from='local'; fdSet(UI.fkey,d,now); if(soon)renderRegSoon(); else renderReg(); }
function findSt(d,sk){ for(var i=0;i<d.steps.length;i++)if(skey(d.steps[i])===sk)return d.steps[i]; return null; }
function ensureSt(d,k,rep){ var st=findSt(d,k+'|'+(rep||1)); if(!st){ st=newStep(k,rep); d.steps.push(st); } return st; }
function kindOf(x,k){ var df=E.defOf(ST,x.slot,k,x.date,x.d); return df?df.kind:''; }
function runningOf(d,x){ for(var i=0;i<d.steps.length;i++){ var st=d.steps[i], kd=kindOf(x,st.k); if((kd==='timed'||kd==='untimed')&&st.s&&!st.e&&!st.st&&!st.hold)return st; } return null; }
/* v12.10.0 截止型步驟（steps deadline=1）在計時中時，開始別的步驟不問「先完成再開始」，改成自動暫停它（hold） */
function isDl(x,k){ var df=E.defOf(ST,x.slot,k,x.date,x.d); return !!(df&&df.deadline); }
function askRun(d,x,sk){ var ru=runningOf(d,x); return ru&&skey(ru)!==sk&&!isDl(x,ru.k)?ru:null; }
/* 開始一步時：等候步驟（kind wait）照 ends_on 自動結束（留白＝計時步驟或截止型步驟開始就結束，一般不計時步驟不算）；計時中的截止型步驟自動暫停 */
function autoYield(x,d,df,t0){ d.steps.forEach(function(q){ var qd=E.defOf(ST,x.slot,q.k,x.date,x.d); if(!qd||q.k===df.k||!q.s||q.e||q.st)return;
  if(qd.kind==='wait'&&(E.endsOn(qd,d)?qd.endsOn===df.k:(df.kind==='timed'||df.deadline))){ q.e=nowTP(t0).hm; q.eAt=t0; clearRunIf(x,q); }
  else if(qd.deadline&&!q.hold){ q.hold=t0; clearRunIf(x,q); } }); }
/* v12.10.0 選任務時間：上一個步驟完成（或起點記下、截止型暫停）的時刻 → 他在平板選定這一步（kid.json 的 at）；沒選就算到大人按開始。
   有等候步驟在等、或截止型正在計時時不算（他不是在選）。回傳毫秒，或 null（不算） */
function markOf(d,x){ var m=0, busy=false; d.steps.forEach(function(q){ var qd=E.defOf(ST,x.slot,q.k,x.date,x.d); if(!qd)return;
  [q.mAt,q.eAt,q.hold].forEach(function(v){ if(v&&+v>m)m=+v; }); E.segsOf(q).forEach(function(g){ if(g.eAt&&+g.eAt>m)m=+g.eAt; });
  if(q.s&&!q.e&&!q.st&&(qd.kind==='wait'||(qd.deadline&&!q.hold)))busy=true; }); return busy?null:(m||null); }
function pickMsOf(x,d,k,t0){ if(!x.live)return null; var b=markOf(d,x); if(!b||b>t0)return null; var at=(UI.kidPick===k&&UI.kidPickAt&&UI.kidPickAt>b&&UI.kidPickAt<=t0)?UI.kidPickAt:t0; return Math.max(0,at-b); }
function pickTotal(d){ var n=0, any=false; (d.steps||[]).forEach(function(q){ if(q.pkMs!=null){ any=true; n+=+q.pkMs||0; } }); return any?n:(d.pickFix!=null?+d.pickFix:null); }
function pickText(ms){ var t=Math.round(ms/1000); return Math.floor(t/60)+'分'+(t%60)+'秒'; }
/* v12.10.0 補做的各段：前面各段的淨毫秒（扣各段的暫停）與各段暫停合計；碼表與平板照「現在這段的開始 − 前面淨時間」顯示總時間 */
function segNet(st){ return E.segsOf(st).reduce(function(n,g){ var dd=(g.sAt!=null&&g.eAt!=null)?(+g.eAt-+g.sAt):(((hm2m(g.e)-hm2m(g.s))+1440)%1440)*60000; return n+Math.max(0,dd-(+g.pms||0)); },0); }
function segPms(st){ return E.segsOf(st).reduce(function(n,g){ return n+(+g.pms||0); },0); }
function runPms(st){ return Math.max(0,(+st.pausedMs||0)-segPms(st)); }
function rangeText(st){ return E.segsOf(st).map(function(g){ return g.s+'–'+g.e+'＋'; }).join('')+st.s+'–'+st.e; }
function dlRun(x,st){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt).toISOString(),ref:null,untimed:true,paused:false,pausedAt:null,pausedMs:0,reason:'',dl:{stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}}; if(x.isTry)r['try']=true; return r; }
function waitRun(x,st){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt).toISOString(),ref:null,untimed:true,wait:true,paused:false,pausedAt:null,pausedMs:0,reason:''}; if(x.isTry)r['try']=true; return r; }
function isRecorded(st,slot){ if(!st)return false; return !!(st.s||st.e||st.st||st.heard); }
function nowIso(){ return new Date().toISOString(); }
/* 格的鍵：'YYYY-MM-DD|M'；試跑用 'try|YYYY-MM-DD|M'（不寫日曆，草稿與正式的分開） */
function fkParts(k){ var p=String(k||'').split('|'); return p[0]==='try'?{date:p[1],slot:p[2],isTry:true}:{date:p[0],slot:p[1],isTry:false}; }
function nctx(){ var kp=fkParts(UI.fkey), date=kp.date, slot=kp.slot, d=curND(), sc=E.cellScore(ST,slot,date,d,false), scF=E.cellScore(ST,slot,date,d,true);
  return {date:date,slot:slot,isTry:kp.isTry,s:kp.isTry?null:M.byKey[UI.fkey],d:d,sc:sc,scF:scF,defs:E.daySteps(ST,slot,date,d.mode,d.asWed,d),live:kp.isTry?true:liveNow(date,slot),local:!!fdGet(UI.fkey)}; }
function ncur(){ return ((UI.ncur||{})[UI.fkey])||null; }
function setNcur(v){ (UI.ncur=UI.ncur||{})[UI.fkey]=v; }
function stStatus(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); if(!df)return ''; var r=sStars(x,df,st,false), kd=df.kind;
  if(kd==='anchor'||kd==='point')return st.e||st.s||'';
  if(kd==='story')return st.heard?'有聽':st.st==='skip'?'沒聽':'';
  var stt={skip:'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st]||'';
  var t=stt||(st.s&&st.e?rangeText(st)+'（'+E.durOf(st)+' 分）':st.s?st.s+(st.hold?' 起，暫停中（等別的步驟）':kd==='wait'?' 起，等候中':st.pausedAt?' 起，暫停中':' 起，計時中'):kd==='untimed'&&st.e?'完成':'');
  return t+(r.stars!=null?' ★'+r.stars+capTxt(r):'')+(r.overridden?' 改過':''); }
function runClock(st){ var kp=fkParts(UI.fkey); return st.sAt?'<span class="runclk'+(st.pausedAt?' paused':'')+'" data-s0="'+(+st.sAt-segNet(st))+'" data-pms="'+runPms(st)+'" data-pat="'+(st.pausedAt||'')+'" data-ref="'+(E.refOf(E.defOf(ST,kp.slot,st.k,kp.date,fdGet(UI.fkey)),st)||0)+'">0:00</span>':''; }
/* 剛做完的那一步：面板回到選下一步，上方留一行結果與「改這步」 */
function nFlash(){ var f=(UI.nflash||{})[UI.fkey], u=UI.nundoF, canU=f&&u&&u.fkey===UI.fkey&&u.sk===f.sk&&Date.now()-u.at<UNDO_MS;
  if(canU&&!UI.nundoT)UI.nundoT=setTimeout(function(){ UI.nundoT=null; renderReg(); },UNDO_MS-(Date.now()-u.at)+50);
  return f?'<div class="nflash" role="status"><span>'+esc(f.text)+'</span>'+(canU?'<button class="btn primary" type="button" data-act="nunfin" data-k="'+esc(f.sk)+'">撤銷完成</button>':'')+(f.sk?'<button class="btn" type="button" data-act="ncur" data-k="'+esc(f.sk)+'">改這步</button>':'')+'</div>':''; }
/* v12.5.0 驗收勾選：steps 的 checks；全部打勾（只看正在進行的時段）才按得下完成 */
var UNDO_MS=10000;
function checksOf(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); return x.live&&df&&df.checks&&df.checks.length&&E.repOf(st)<2?df.checks:[]; }
function checksOk(x,st){ var c=checksOf(x,st); return !c.length||(st.chk||[]).length>=c.length&&c.every(function(_,i){ return (st.chk||[]).indexOf(i)>=0; }); }
function checksHtml(x,st,sk){ var c=checksOf(x,st); if(!c.length)return ''; var on=st.chk||[];
  return '<div class="nchk" role="group" aria-label="驗收">'+c.map(function(t,i){ var y=on.indexOf(i)>=0; return '<button type="button" class="chkb'+(y?' on':'')+'" data-act="nchk" data-k="'+sk+'" data-i="'+i+'" aria-pressed="'+y+'"><span class="cb" aria-hidden="true">'+(y?'☑':'☐')+'</span>'+esc(t)+'</button>'; }).join('')+'</div>'; }
function finBtn(x,st,sk){ var ok=checksOk(x,st); return '<button class="btn primary huge" type="button" data-act="nfinish" data-k="'+sk+'"'+(ok?'':' disabled title="驗收項目全部打勾才能按"')+'>完成</button>'; }
/* 撤銷完成：把完成時刻清掉、回到計時（暫停的累計照舊），駕駛艙回到計時畫面 */
function runOfSt(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:new Date(+st.sAt-segNet(st)).toISOString(),ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:runPms(st),reason:'',kpd:(st.kpd||[]).slice()}; if(df.deadline)r.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)r['try']=true; return r; }
function canUnfin(x,st){ var ru=runningOf(x.d,x); return x.live&&!!st&&!!st.e&&!!st.sAt&&!st.st&&(!ru||ru===st); }
function setFlash(text,sk){ (UI.nflash=UI.nflash||{})[UI.fkey]={text:text,sk:sk||null}; }
/* v12.1：計時步驟只露出大鈕「開始／完成」與三個切換（沒來叫、有漏補回、大人沒空）；別的都收在這一步的「更多」
   v12.9.0 單一操作台：「現在這一步」卡放在面板最上面，一張卡裡依序是名稱、參考時間、開始時刻、碼表；驗收勾選在完成鈕上方；
   第一排完成（或開始）、暫停／繼續、改步驟；第二排三個切換與「這一步的更多」（復原、備註都只在這裡）。
   沒挑步驟但有一步在計時（含暫停中）就顯示那一步；都沒有時寫「點下一步開始」，剛完成的那步留一行結果與 10 秒撤銷。 */
function ncurEff(x){ var c=ncur(); if(!c){ var r=runningOf(x.d,x)||standbyOf(x.d); if(r)c=skey(r); } return c; }
function nRecBox(x){ var cur=ncurEff(x), h='<div class="recbox" id="nowcard">', fin=function(){ return h+'</div>'; };
  if(UI.nask&&UI.nask.key===UI.fkey){ var ra=runningOf(x.d,x); if(ra){ h+='<div class="ask"><span>「'+esc(E.nameOf(ra))+'」還在計時。要先按完成再開始「'+esc(UI.nask.k)+'」，還是直接改記成「'+esc(UI.nask.k)+'」（「'+esc(E.nameOf(ra))+'」回到未做）？</span><button class="btn primary" type="button" data-act="naskyes">先完成再開始</button><button class="btn" type="button" data-act="nswitch" data-k="'+esc(UI.nask.k+'|'+(UI.nask.rep||1))+'">直接改記</button><button class="btn" type="button" data-act="naskno">取消</button></div>'; } else UI.nask=null; }
  if(UI.nafter&&UI.nafter.key===UI.fkey)h+='<div class="ask"><span>「'+esc(UI.nafter.k)+'」要在「'+esc(UI.nafter.by)+'」之後，確定先做？</span><button class="btn primary" type="button" data-act="naftergo">確定先做</button><button class="btn" type="button" data-act="nafterx">取消</button></div>';
  if(cur==='__send'){ h+=nSendInner(x); return fin(); }
  if(cur==='__early'){ h+=nEarlyInner(x); return fin(); }
  if(UI.kidErr)h+='<div class="warnline" id="kiderr">平板 '+esc(UI.kidErr.hm)+' 出問題：'+esc(UI.kidErr.msg)+'</div>';
  if(!cur){ h+=nFlash()+(UI.kidPick&&!runningOf(x.d,x)?'<div class="kidnote">他選了「'+esc(UI.kidPick)+'」</div>':'')+'<div class="recempty">點下一步開始</div>'; return fin(); }
  var pp=cur.split('|'), k=pp[0], rep=+pp[1]||1, df=E.defOf(ST,x.slot,k,x.date,x.d); if(!df)return fin();
  var st=findSt(x.d,cur)||newStep(k,rep), kd=df.kind, r=sStars(x,df,st,false), ref=E.refOf(df,st), pick=(UI.npick||{})[UI.fkey]||{}, live=x.live, sk=esc(cur), step=kd==='timed'||kd==='untimed', mine=!!findSt(x.d,cur);
  var mvp=step&&mvPending(st), going=step&&!st.st&&!!st.s&&!st.e, run=live&&going&&!!st.sAt&&!st.hold&&!mvp; /* run＝正在計時（含暫停中），才有暫停與改步驟；v12.10.0 截止型被暫停（hold）時不算；v12.11.0 搬平板待命與倒數中不算 */
  var sgn=E.segsOf(st).length;
  h+='<div class="rechd"><span class="recname">'+esc(E.nameOf(st))+'</span>'+(kd==='timed'&&ref!=null?'<span class="hint">參考 '+refTxt(ref)+(df.refAlt!=null?'（'+esc(st['var']==='alt'?df.refAltLabel:df.refLabel||'一般')+'）':'')+'</span>':'')+(df.deadline&&ST.dl&&ST.dl.stop?'<span class="hint">收尾 '+esc(ST.dl.stop)+'</span>':'')+(kd==='wait'&&st.s&&!st.e?'<span class="hint">'+esc(st.s)+' 起</span>'+runClock(st):'')+(going&&!st.hold&&!mvp?(kd==='timed'?'<span class="hint">'+(sgn?'補做，':'')+esc(st.s)+' 開始</span>':'')+runClock(st):'')+(st.redo?'<span class="badge">有漏補回（舊紀錄）</span>':'')+(r.stars!=null?'<span class="rect stars">★ '+r.stars+capBadge(r)+(r.overridden?' <span class="badge ovr">改過</span>':'')+'</span>':'')+'</div>';
  var swb=run?'<button class="btn big" type="button" data-act="nswopen" data-k="'+sk+'" aria-expanded="'+((UI.nsw||{})[UI.fkey]===cur)+'">改步驟</button>':'';
  var pk=pick.sk===cur?'<div class="wzrow"><span class="wzl">'+(pick.field==='s'?'開始時刻':step?'完成時刻':'時刻')+'</span>'+hmPick(x.slot,cur+'|'+pick.field,st[pick.field]||'','nt')+(live&&step&&pick.field==='e'&&st.e&&!st.st?'<button class="btn" type="button" data-act="nnow" data-k="'+sk+'" data-f="e">現在</button>':'')+'<button class="btn" type="button" data-act="npickx">不改了</button></div>':''; /* v12.10.1 改完成多一個「現在」（同原本的「完成改成現在」） */
  if(kd==='anchor'||kd==='point'){
    h+='<div class="recbig nops">'+(st.e?'<span class="runclk">'+esc(st.e)+'</span>':'')+(live?'<button class="btn primary huge" type="button" data-act="nnow" data-k="'+sk+'" data-f="e">'+(st.e?'改成現在':'記現在')+'</button>':'')+'<button class="btn" type="button" data-act="nedit" data-k="'+sk+'" data-f="e">'+(st.e?'改時刻':'選時刻')+'</button></div>'+pk;
  } else if(kd==='story'){
    h+='<div class="recbig nops"><button type="button" class="chipt big" data-act="nheard" data-k="'+sk+'" data-v="y" aria-pressed="'+(st.heard?'true':'false')+'">有聽</button><button type="button" class="chipt big" data-act="nheard" data-k="'+sk+'" data-v="n" aria-pressed="'+(st.st==='skip'?'true':'false')+'">沒聽</button></div>'+pk;
  } else if(st.st){
    h+='<div class="recbig nops"><span class="runclk">'+esc({skip:'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st])+'</span><button class="btn" type="button" data-act="nstat" data-k="'+sk+'" data-v="">改成有做</button></div>'+pk;
  } else if(mvp){ /* v12.11.0 搬平板：等平板按開始（或時間到自動），倒數完才計時；到了開始時刻重畫成計時 */
    if(st.sAt){ clearTimeout(UI.mvT); UI.mvT=setTimeout(renderReg,Math.max(0,+st.sAt-Date.now())+50); }
    h+='<div class="recbig nops">'+mvStatus(st)+(st.mv.go?'':'<button class="btn primary big" type="button" data-act="nmvgo" data-k="'+sk+'">現在開始</button>')+'<button class="btn big" type="button" data-act="nmvx" data-k="'+sk+'">取消開始</button></div>';
  } else if(kd==='timed'){
    if(!st.s)h+='<div class="recbig nops"><button class="btn primary huge" type="button" data-act="nstart" data-k="'+sk+'">開始</button>'+(live?'':'<span class="hint">補記：點了選開始時刻</span>')+'</div>'+pk;
    else if(!st.e){ h+=checksHtml(x,st,sk)+'<div class="recbig nops">'+finBtn(x,st,sk)+(run?(st.pausedAt?'<button class="btn big" type="button" data-act="nresume" data-k="'+sk+'">繼續</button>':'<button class="btn big" type="button" data-act="npause" data-k="'+sk+'">暫停</button>'):'')+swb+'</div>'+pk;
      if(st.pausedAt)h+='<div class="pzrow"><span class="pzlbl">暫停中（'+esc(st.pzReason||'')+'）'+(st.kpb&&st.kpo===st.kpb.id?'｜平板的暫停，'+kpbNote(st):'')+'</span></div>';
      if((UI.npz||{})[UI.fkey]===cur&&!st.pausedAt)h+='<div class="ask pzask"><span>為什麼暫停？</span>'+PAUSE_REASONS.map(function(r){return '<button class="btn" type="button" data-act="npausego" data-k="'+sk+'" data-v="'+esc(r)+'">'+esc(r)+'</button>'}).join('')
        +(KPA?'<span class="pzkl">平板的暫停（'+esc(kpaNote(x.date))+'）</span>'+KPA.map(function(o){return '<button class="btn kpb" type="button" data-act="nkpause" data-k="'+sk+'" data-v="'+esc(o.v)+'">'+esc(o.t)+'</button>'}).join(''):'')
        +'<button class="btn ghost" type="button" data-act="npausex">取消</button></div>';
      h+=nSwAsk(x,st,cur); }
    else h+='<div class="recbig"><span class="runclk">'+esc(rangeText(st))+'</span><span class="hint">'+(E.pauseMin(st)?'暫停 '+E.pauseMin(st)+' 分，實際 ':'')+E.durOf(st)+' 分'+(r.over?'，超過參考':'')+'</span>'+(r.noStar?'':E.repOf(st)<2?'<span class="stars">這步 '+r.stars+' 顆'+capBadge(r)+'</span>':'<span class="hint">第 '+E.repOf(st)+' 次只記時間</span>')+'</div>'+pk;
  } else if(kd==='wait'){ /* v12.10.0 等候步驟：開始記時刻；按下一個計時步驟開始時自動結束；不計星 */
    if(!st.s)h+='<div class="recbig nops"><button class="btn primary huge" type="button" data-act="nstart" data-k="'+sk+'">開始等候</button>'+(live?'':'<span class="hint">補記：點了選開始時刻</span>')+'</div>'+pk;
    else if(!st.e)h+='<div class="recbig nops"><span class="hint">等候中'+(df.endsOn?'，「'+esc(df.endsOn)+'」開始時自動結束':'，下一個計時或截止型步驟開始時自動結束')+'</span><button class="btn big" type="button" data-act="nfinish" data-k="'+sk+'">結束等候</button></div>'+pk;
    else h+='<div class="recbig"><span class="runclk">'+esc(st.s)+'–'+esc(st.e)+'</span><span class="hint">'+E.durOf(st)+' 分（不計星）</span></div>'+pk;
  } else {
    if(!st.e&&st.hold)h+='<div class="pzrow"><span class="pzlbl">暫停中（等別的步驟做完再繼續）</span></div><div class="recbig nops"><button class="btn primary big" type="button" data-act="ndlgo" data-k="'+sk+'">繼續</button>'+finBtn(x,st,sk)+'</div>'+pk;
    else if(!st.e)h+=(st.sAt?checksHtml(x,st,sk):'')+'<div class="recbig nops">'+finBtn(x,st,sk)+swb+'</div>'+pk+nSwAsk(x,st,cur);
    else h+='<div class="recbig">'+(df.deadline&&st.e!=='—'?'<span class="runclk">'+esc(st.e)+'</span>':'')+'<span class="stars">完成'+(r.noStar?'':'，這步 '+r.stars+' 顆'+capBadge(r))+'</span></div>'+pk;
  }
  var tg=kd==='timed'&&!st.st&&E.repOf(st)<2?'<button type="button" class="chipt big calln" data-act="ncame" data-k="'+sk+'" data-v="'+(st.came==='no'?'yes':'no')+'" aria-pressed="'+(st.came==='no'?'true':'false')+'">沒來叫</button><button type="button" class="chipt big bzb" data-act="nbusy" data-k="'+sk+'" aria-pressed="'+(st.busy?'true':'false')+'">大人沒空</button>':'';
  var canMore=step||mine||kd==='wait', open=canMore&&!!(UI.nmore||{})[UI.fkey];
  if(tg||canMore)h+='<div class="tgl">'+tg+(canMore?'<button type="button" class="btn ghost moreb" data-act="nmoretog" aria-expanded="'+open+'">這一步的更多'+(open?' ▾':' ▸')+'</button>':'')+'</div>';
  if(open){ var b=[];
    if(step){
      if(E.repOf(st)<2){ if(df.prevNight)b.push('<button type="button" class="btn" data-act="nstat" data-k="'+sk+'" data-v="prev">前晚做好</button>'); if(df.proxy)b.push('<button type="button" class="btn" data-act="nstat" data-k="'+sk+'" data-v="adult">大人代做</button>'); /* v12.10.1 只有 steps proxy=1 的步驟 */ if(st.st!=='skip')b.push('<button type="button" class="btn" data-act="nstat" data-k="'+sk+'" data-v="skip">改成沒做</button>'); }
      if(!st.st){ if(kd==='timed'&&st.s)b.push('<button type="button" class="btn" data-act="nedit" data-k="'+sk+'" data-f="s">改開始</button>'); if(st.e)b.push('<button type="button" class="btn" data-act="nedit" data-k="'+sk+'" data-f="e">改完成</button>'); }
      var oth=[]; if(kd==='timed'&&st.e&&!st.st)oth.push('<button type="button" class="btn" data-act="nagain" data-k="'+sk+'">又一次</button>'); /* v12.10.1 收進最後的「其他」 */
      if(canUnfin(x,st))b.push('<button type="button" class="btn" data-act="nmakeup" data-k="'+sk+'">補做（接著計時）</button>'); }
    if(kd==='wait'){ if(st.s)b.push('<button type="button" class="btn" data-act="nedit" data-k="'+sk+'" data-f="s">改開始</button>'); if(st.e)b.push('<button type="button" class="btn" data-act="nedit" data-k="'+sk+'" data-f="e">改結束</button>'); }
    if(mine)b.push('<button type="button" class="btn" data-act="nundo" data-k="'+sk+'">取消這筆</button>');
    if(step){
      b.push('<button type="button" class="btn'+(st.note?' set':'')+'" data-act="nnote" data-k="'+sk+'">'+(st.note?'備註 ✎':'備註')+'</button>');
      if(!st.st)b.push('<button type="button" class="btn whob'+(st.who?' set own':'')+'" data-act="nwho" data-k="'+sk+'">'+(st.who?WHO_LBL[st.who]:x.d.whoDef?WHO_LBL[x.d.whoDef]+'（主要）':'誰陪？')+'</button>');
      if(kd==='timed'&&df.refAlt!=null)b.push('<button type="button" class="btn'+(st['var']==='alt'?' set':'')+'" data-act="nvar" data-k="'+sk+'">'+esc(st['var']==='alt'?df.refAltLabel+' → 改'+(df.refLabel||'一般'):(df.refLabel||'一般')+' → 改'+df.refAltLabel)+'</button>');
      if(r.counts&&r.stars!=null)oth.push('<button type="button" class="btn" data-act="novr" data-k="'+sk+'">改星數</button>');
      if(oth.length){ var oop=!!(UI.nother||{})[UI.fkey]; b.push('<button type="button" class="btn ghost moreb" data-act="nothertog" aria-expanded="'+oop+'">其他'+(oop?' ▾':' ▸')+'</button>'); if(oop)b=b.concat(oth); } }
    if(b.length)h+='<div class="nmore">'+b.join('')+'</div>';
    if(step&&(UI.novr||{})[UI.fkey]===cur&&r.counts)h+='<div class="wzrow"><span class="wzl">改星數</span><div class="starpick">'+[0,1,2,3].map(function(q){return '<button type="button" class="chipt star" data-act="nstar" data-k="'+sk+'" data-n="'+q+'" aria-pressed="'+(st.starsOverride===q?'true':'false')+'">'+q+'</button>'}).join('')+'<button type="button" class="chipt" data-act="nstar" data-k="'+sk+'" data-n="">照規則</button></div></div>';
    if(step&&((UI.nnote||{})[UI.fkey]===cur||st.note))h+='<div class="wzrow"><input class="obsin wide" type="text" autocomplete="off" maxlength="120" placeholder="這一步的備註（選填）" data-act="nsntext" data-k="'+sk+'" value="'+esc(st.note||'')+'" aria-label="'+esc(k)+' 的備註"></div>'; }
  if(df.hint)h+='<div class="fd">'+esc(df.hint)+'</div>';
  return fin(); }
/* v12.8.2 改步驟：正在計時（含暫停中）的那步直接改記成另一步——原本那步回到未做（拿掉，同「復原」），新的一步從現在開始計時 */
function nSwOpts(x,st){ return x.defs.filter(function(df){ return (df.kind==='timed'||df.kind==='untimed')&&df.k!==st.k&&!isRecorded(findSt(x.d,df.k+'|1'),x.slot); }); }
function nSwAsk(x,st,cur){ if((UI.nsw||{})[UI.fkey]!==cur)return ''; var o=nSwOpts(x,st);
  return '<div class="ask swask"><span>改記成哪一步？「'+esc(E.nameOf(st))+'」會回到未做，新的一步從現在開始計時</span>'+(o.length?o.map(function(df){ return '<button class="btn" type="button" data-act="nswitch" data-k="'+esc(df.k)+'|1">'+esc(df.k)+'</button>'; }).join(''):'<span class="hint">沒有其他還沒記的步驟</span>')+'<button class="btn ghost" type="button" data-act="nswx">取消</button></div>'; }
function nEarlyInner(x){ var list=x.defs.filter(function(df){return df.kind==='timed'||df.kind==='untimed'});
  return '<div class="rechd"><span class="recname">早醒先做</span></div><div class="hint">勾已經先做好的步驟（每步 '+ST.earlyStar+' 顆）</div><div class="earlyl">'+list.map(function(df){ var st=findSt(x.d,df.k+'|1'); return '<label><input type="checkbox" data-act="nearlyt" data-k="'+esc(df.k)+'"'+(st&&st.st==='early'?' checked':'')+'>'+esc(df.k)+'</label>'; }).join('')+'</div><div class="wzrow"><button class="btn primary" type="button" data-act="nfin2">好了</button></div>'; }
function nNoteJoin(d){ var a=[]; if(d.note&&d.note.trim())a.push(d.note.trim()); d.steps.forEach(function(st){ if(st.note&&st.note.trim())a.push(E.nameOf(st)+'：'+st.note.trim().replace(/[\n；]+/g,' ')); }); return a.join('；'); }
/* v12.6.0 整格送出時給駕駛艙的總結：總星／滿分、超時的步驟、準時的步數、連續達標天數（達標＝得星率 >= 八成；連續只算新制格、跳過週末假日免登） */
var MEET=0.8;
function slotSummary(x,d){ var sc=E.cellScore(ST,x.slot,x.date,d,true), over=[], ontime=0;
  sc.per.forEach(function(p){ if(p.r.state!=='done'||p.def.kind!=='timed'||p.r.noStar)return; if(p.r.over)over.push(p.def.k); else ontime++; });
  var met=sc.full>0&&sc.total/sc.full>=MEET, streak=0;
  if(met){ streak=1; for(var i=1;i<90;i++){ var dd=addDays(x.date,-i); if(dd<EFF)break; var w=wd(dd); if(w===0||w===6||(M&&M.off[dd]))continue; if(M&&M.exempt&&(M.exempt[dd+'|'+x.slot]||M.exempt[dd]))continue;
    var s0=M&&M.byKey[dd+'|'+x.slot]; if(!s0||!s0.isNew||!s0.full||s0.n/s0.full<MEET)break; streak++; } }
  var out={stars:sc.total,full:sc.full,over:over.slice(0,4),ontime:ontime,met:met,streak:streak};
  var pk=pickTotal(d); if(pk!=null)out.pick=pk; /* v12.10.0 選任務時間（毫秒，整格加總） */
  var g=goalOf(x.date); if(g)out.goal={name:g.name,price:g.price,n:weekStars(weekStart(x.date),x.date+'|'+x.slot,sc.total)}; /* v12.10.0 本週目標（含這一格） */
  return out; }
function nLines(slot,date,d){ var a=E.cellLines(ST,slot,date,d); var stry=E.firstOf(d,slot==='N'?R_NEW.story:''); var ob=obsFinal(slot,d,!!(stry&&stry.st==='skip'));
  var pk=pickTotal(d), pl=pk!=null?['選任務：'+pickText(pk)]:[]; /* v12.10.0 選任務時間一行（讀回時認得，不當舊格式文字） */
  return a.concat(pl,noteLines({situ:d.situ,obs:ob,note:nNoteJoin(d)},slot)); }
/* ---------- v12.10.0 本週目標：一週＝週日到週六；存在 live.json 的 goal（含週起始日），換週就不算 ---------- */
function weekStart(d){ return addDays(d,-wd(d)); }
function goalOf(date){ var g=RUN.goal; return g&&g.week===weekStart(date)?g:null; }
/* 新帳本這週已送出的星數；skipKey 那一格不算，另外加 extra（送出中的那一格） */
function weekStars(ws,skipKey,extra){ var we=addDays(ws,6), n=0; ((M&&M.stars)||[]).forEach(function(s){ if(s.date>=ws&&s.date<=we&&s.date>=NLS&&(s.date+'|'+s.slot)!==skipKey)n+=s.n; }); return n+(extra||0); }
function goalHtml(){ if(!M||M.today<NLS)return ''; var g=goalOf(M.today), ws=weekStart(M.today), n=weekStars(ws,null,0), open=!!UI.goalOpen;
  var h='<article class="card goalcard" id="goalcard"><h3>本週目標 <small class="hint">'+md(ws)+'（日）–'+md(addDays(ws,6))+'（六）</small></h3>';
  if(g)h+='<p class="goalnow"><b>'+esc(g.name)+'</b> ★ '+g.price+'｜本週已有 <b>'+n+'</b> 顆，'+(n>=g.price?'<span class="ok">已達到</span>':'還差 <b>'+(g.price-n)+'</b> 顆')+'</p>';
  else h+='<p class="hint">還沒選這週的目標。選了之後，平板的整格總結頁會說還差幾顆。</p>';
  h+='<div class="row2"><button class="btn'+(g?'':' primary')+'" type="button" data-act="goalopen" aria-expanded="'+open+'">'+(g?'換目標':'選目標')+'</button>'+(g?'<button class="btn ghost" type="button" data-act="goalclr">清除</button>':'')+'</div>';
  if(open)h+='<div class="goalpick">'+cardGroups(cardsFor(true),true,function(q){ var on=!!(g&&g.id===q.id); return cardHtml(q,' data-act="goalpick" data-i="'+esc(q.id)+'" aria-pressed="'+on+'"','',on); })+'</div>';
  return h+'</article>'; }
function nSendInner(x){ var c=x.scF.cnt, sc=x.scF, h='<div class="rechd"><span class="recname">送出這一格</span><span class="rect stars">★ '+sc.total+' / '+sc.full+'</span></div>';
  var empty=sc.per.filter(function(p){return p.r.state==='forgot'}).map(function(p){return p.def.k});
  h+='<table class="sdtab"><tr><td>給星</td><td class="n">'+c.star+' 步</td></tr><tr><td>沒做</td><td class="n">'+c.skip+' 步</td></tr><tr><td>忘了記</td><td class="n">'+c.forgot+' 步</td></tr><tr><td>前晚做好／大人代做</td><td class="n">'+c.prev+'／'+c.adult+' 步</td></tr><tr><td>總星／滿分</td><td class="n">'+sc.total+'／'+sc.full+'</td></tr></table>';
  if(empty.length)h+='<div class="hint">還空著的會記成「忘了記」：'+esc(empty.join('、'))+'</div>';
  if(x.s)h+='<div class="hint">已登記 '+x.slot+'+'+x.s.n+'，送出後改成 '+x.slot+'+'+sc.total+'</div>';
  h+=situHtml(x.slot,x.d.situ,'nsitu');
  h+=noteHtml({note:x.d.note,sn:x.d.steps.reduce(function(o,st){ if(st.note)o[E.nameOf(st)]=st.note; return o; },{})},'nnotec');
  if(x.isTry){ var title=x.slot+'+'+sc.total, desc=nLines(x.slot,x.date,x.d).join('\n');
    return h+'<div class="sdsec" id="trypreview"><div class="sdl">會寫進日曆的內容</div><label class="hint">標題</label><input type="text" readonly id="trytitle" value="'+esc(title)+'"><label class="hint">說明</label><textarea readonly id="trydesc" rows="'+Math.min(20,desc.split('\n').length+1)+'">'+esc(desc)+'</textarea><div class="warnline">這是試跑，沒有寫進日曆</div></div><div class="wzrow">'+(x.d.submitted?'<span class="hint">已試跑送出，平板說了「全部完成」</span>':'<button class="btn primary" type="button" data-act="ntrysubmit">試跑送出（平板說全部完成）</button>')+'<button class="btn" type="button" data-act="nback">返回</button><button class="btn ghost" type="button" data-act="fclear">清除試跑草稿</button></div>'; }
  h+='<div class="wzrow"><button class="btn primary big" type="button" data-act="nsubmit">確認送出</button><button class="btn" type="button" data-act="nback">返回</button>'+(x.local?'<button class="btn ghost" type="button" data-act="fclear">'+(x.s?'放棄這次修改':'清除草稿')+'</button>':'')+'</div>';
  return h; }
/* 整格的「更多」：精神（早上）、早醒先做、這次主要誰陪、故事沒聽的反應（晚上）——寫法照舊；v12.9.0 怎麼醒的移到起點行 */
function nCellMore(x){ var open=!!(UI.ncellmore||{})[UI.fkey], h='<div class="cellmore"><button type="button" class="btn ghost moreb" data-act="ncellmore" aria-expanded="'+open+'">這一格的更多'+(open?' ▾':' ▸')+'</button>';
  if(!open)return h+'</div>';
  h+='<div class="cellmore-b">';
  if(x.slot==='M'){ h+=moodRow(x.d.obs,'nmood','nmoodn'); h+='<div class="wzrow"><button class="btn" type="button" data-act="nearly">早醒先做…</button><span class="hint">'+x.d.steps.filter(function(q){return q.st==='early'}).length+' 步</span></div>'; }
  h+=whoDefRow(x.d.whoDef,'nwhodef');
  if(x.slot==='N'){ var sy=E.firstOf(x.d,R_NEW.story); h+=(sy&&sy.st==='skip')?'<div class="wzrow"><span class="wzl">故事沒聽</span><input class="obsin" type="text" autocomplete="off" maxlength="80" placeholder="他的反應（一句，選填）" data-act="nreact" value="'+esc(x.d.obs.react||'')+'" aria-label="故事沒聽時他的反應"></div>':'<div class="hint">故事沒聽時，這裡可以記他的反應。</div>'; }
  return h+'</div></div>'; }
/* v12.9.0 早上格開頭一行：起點時刻（點了改，同起點步驟的「改時刻」；正在進行的時段多一顆「改成現在」）與怎麼醒的；
   還沒記起點就顯示起點鈕（同原本在還沒記裡點起點那步）。自己醒了的選填時刻也跟著這一行 */
function nWakeLine(x,df,cur){ var wk=df.k+'|1', st=findSt(x.d,wk), ob=x.d.obs, sw=ob.wake||ob.selfWake||ob.wakeBy==='self', pick=(UI.npick||{})[UI.fkey]||{}, ed=pick.sk===wk&&cur!==wk;
  var h='<div class="wakeln" id="wakeln">'+(st&&st.e?'<button type="button" class="btn wakeb'+(ed?' on':'')+'" data-act="nedit" data-k="'+esc(wk)+'" data-f="e" title="改'+esc(df.k)+'時刻"><span>'+esc(df.k)+'</span><b>'+esc(st.e)+'</b></button>':'<button type="button" class="btn primary wakeb" data-act="nrec" data-k="'+esc(df.k)+'">'+esc(df.k)+'</button>')
    +'<span class="wakeby"><button type="button" class="chipt" data-act="nwakeby" data-v="call" aria-pressed="'+(ob.wakeBy==='call'&&!sw?'true':'false')+'">叫醒的</button><button type="button" class="chipt" data-act="nwakeby" data-v="self" aria-pressed="'+(sw?'true':'false')+'">自己醒了</button></span></div>';
  if(ed)h+='<div class="wzrow wakeed"><span class="wzl">'+esc(df.k)+'時刻</span>'+hmPick(x.slot,wk+'|e',(st&&st.e)||'','nt')+(x.live?'<button class="btn" type="button" data-act="nnow" data-k="'+esc(wk)+'" data-f="e">改成現在</button>':'')+'<button class="btn" type="button" data-act="npickx">不改了</button></div>';
  if(sw)h+='<div class="wzrow"><span class="wzl">自己醒來幾點（選填）</span>'+wakePick(ob.wake,'nwh','nwm')+'</div>';
  return h; }
/* v12.9.0 已記收成一行摘要（例：起點時刻・某步 ★3）；計時中、暫停中照實寫 */
function doneShort(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d), kd=df?df.kind:'', r=df?sStars(x,df,st,false):{}, nm=E.nameOf(st), stt={skip:'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st]||'';
  if(kd==='anchor'||kd==='point')return nm+' '+(st.e||st.s||'');
  if(kd==='story')return nm+' '+(st.heard?'有聽':st.st==='skip'?'沒聽':'');
  if(!stt&&st.s&&!st.e)return nm+' '+(st.hold||st.pausedAt?'暫停中':kd==='wait'?'等候中':'計時中');
  if(kd==='wait')return nm+(st.e?' '+E.durOf(st)+' 分':'');
  if(r.stars!=null)return nm+(stt?' '+stt:'')+' ★'+r.stars+capTxt(r);
  if(stt)return nm+' '+stt;
  var du=E.durOf(st); return nm+(du!=null?' '+du+' 分':st.e?' 完成':''); }
/* v12.9.0 面板最下面獨立一顆「送出這一格」；還有步驟在計時（含暫停中）就先問：先完成再送／仍要送出／取消 */
function nSendBar(x){ var ru=runningOf(x.d,x), h='<div class="sendbar" id="sendbar">';
  if(ru&&(UI.nsendAsk||{})[UI.fkey])h+='<div class="ask sendask"><span>還有「'+esc(E.nameOf(ru))+'」在計時</span><button class="btn primary" type="button" data-act="nsendfin" data-k="'+esc(skey(ru))+'">先完成再送</button><button class="btn" type="button" data-act="nsendgo">仍要送出</button><button class="btn ghost" type="button" data-act="nsendx">取消</button></div>';
  return h+'<button type="button" class="btn primary big sendb" data-act="nsend" aria-pressed="'+(ncur()==='__send')+'">送出這一格</button></div>'; }
/* v12.9.0 單一操作台：（晚上的在家／外食）→ 早上的起點行 →「現在這一步」卡 → 下一步 → 已記一行摘要 → 這一格的更多 → 送出這一格。
   試跑時日期、早上或晚上、目前星數都在頁首那一行，面板不再重複標題 */
function nFlowHtml(){ var x=nctx(), cur=ncurEff(x);
  var h='<div class="card flow pk" id="flow" data-new="1"'+(x.isTry?' data-try="1"':'')+'>';
  if(!x.isTry)h+='<div class="wzbar"><h3>'+md(x.date)+' 週'+WD[wd(x.date)]+' '+(x.slot==='M'?'早上':'晚上')+(x.d.asWed?'（當作週三）':'')+'<small>'+(x.local?'草稿，還沒送出':x.s?'日曆上的紀錄':'')+'｜目前 ★ '+x.sc.total+'</small></h3><button class="btn ghost" type="button" data-act="fclose" title="關掉面板，草稿會留著">關閉</button></div>';
  if(x.slot==='N'){ var mr=modeRow(x.d.mode,'nmode'); if(E.hasLate(ST,'N',x.date))mr=mr.replace(/<\/div>$/,'<button type="button" class="chipt latechip" data-act="nlate" aria-pressed="'+(x.d.late?'true':'false')+'" title="晚歸：只有設定 late=1 的步驟算滿分">🌙 晚歸</button></div>'); h+=mr; }
  h+=wedChip(x); /* v12.11.0 明早／今天照週三；v12.12.0 試跑中也顯示 */
  var wk=x.slot==='M'?x.defs.filter(function(df){return df.kind==='anchor'})[0]||null:null;
  if(wk)h+=nWakeLine(x,wk,cur);
  h+=nRecBox(x);
  var after=function(df){ return df.kind==='story'||df.kind==='point'; };
  var todo=x.defs.filter(function(df){ var st=findSt(x.d,df.k+'|1'); return df!==wk&&!isRecorded(st,x.slot)&&cur!==df.k+'|1'; });
  todo=todo.filter(function(df){return !after(df)}).concat(todo.filter(after));
  var kp=UI.kidPick&&!runningOf(x.d,x)?todo.filter(function(df){return df.k===UI.kidPick})[0]:null; if(kp)todo=[kp].concat(todo.filter(function(df){return df!==kp}));
  var nxt=kp||todo.filter(function(df){return !after(df)})[0];
  /* v12.12.0 他選的步驟 X 有等候步驟 W（kind wait、ends_on＝X、今天還沒開始）：下一步先帶 W（標「他選的：X」），旁邊一顆「直接開始 X」 */
  var kw=kp?kidWaitFor(x,kp,todo):null; if(kw){ todo=[kw].concat(todo.filter(function(df){ return df!==kw&&df!==kp; })); nxt=kw; }
  /* v12.10.0 被暫停的截止型步驟放在下一步最前面（點了到它的卡按繼續） */
  var held=x.d.steps.filter(function(st){ return st.hold&&!st.e&&!st.st&&cur!==skey(st); }), hk=UI.kidPick&&!runningOf(x.d,x)?UI.kidPick:null;
  var heldH=held.map(function(st){ return '<button type="button" class="pkopt held'+(st.k===hk?' kidp':'')+'" data-act="ncur" data-k="'+esc(skey(st))+'">'+esc(E.nameOf(st))+'（繼續）'+(st.k===hk?'<span class="kbadge">他選的</span>':'')+'</button>'; }).join('');
  h+='<div class="pksec" id="nextsec"><div class="pkl">下一步（'+(todo.length+held.length+(kw?1:0))+'）</div>'+(todo.length||held.length?'<div class="pkgrid">'+heldH+todo.map(function(df){
      if(df===kw)return '<button type="button" class="pkopt nxt kidp kidw" data-act="nrec" data-k="'+esc(df.k)+'">'+esc(df.k)+'<span class="kbadge wfor">他選的：'+esc(kp.k)+'</span></button><button type="button" class="pkopt kidgo" data-act="nkidgo" data-k="'+esc(kp.k)+'|1">直接開始'+esc(kp.k)+'</button>';
      return '<button type="button" class="pkopt'+(df===nxt?' nxt':'')+(df===kp?' kidp':'')+'" data-act="nrec" data-k="'+esc(df.k)+'">'+esc(df.k)+(df===kp?'<span class="kbadge">他選的</span>':'')+'</button>'; }).join('')+'</div>':'<div class="hint">都記了，按最下面「送出這一格」</div>')+'</div>';
  var dn=x.d.steps.filter(function(st){ return isRecorded(st,x.slot)&&E.defOf(ST,x.slot,st.k,x.date,x.d)&&x.defs.indexOf(E.defOf(ST,x.slot,st.k,x.date,x.d))>=0; });
  if(dn.length){ var dop=!!(UI.ndone||{})[UI.fkey];
    h+='<div class="pksec donesec" id="donesec"><button type="button" class="donesum" data-act="ndonetog" aria-expanded="'+dop+'"><span class="pkl">已記（'+dn.length+'）</span><span class="dsum">'+esc(dn.map(function(st){ return doneShort(x,st); }).join('・'))+'</span><span class="dtog" aria-hidden="true">'+(dop?'▾':'▸')+'</span></button>'
      +(dop?'<div class="pkdone">'+dn.map(function(st){ var k=skey(st); return '<button type="button" class="pkdn'+(st.st==='skip'?' sk':'')+(k===cur?' on':'')+'" data-act="ncur" data-k="'+esc(k)+'"><b>'+esc(E.nameOf(st))+'</b><span>'+esc(stStatus(x,st))+(st.note?'｜✎':'')+'</span></button>'; }).join('')+'</div>':'')+'</div>'; }
  h+=nCellMore(x);
  h+=nSendBar(x);
  return h+'</div>'; }
/* v12.12.0 等候步驟 W：當天有、kind wait、ends_on 是他選的 X、還在下一步清單裡（今天還沒開始、也還沒好）；沒有回 null */
function kidWaitFor(x,X,todo){ return todo.filter(function(df){ return df.kind==='wait'&&df.endsOn===X.k&&!isRecorded(findSt(x.d,df.k+'|1'),x.slot); })[0]||null; }
/* v12.11.0 照週三排：晚上那格勾「隔天早上」（存 live.json 的 wedNext，隔天早上開格時帶進草稿 asWed）；早上那格（今天）直接勾草稿 asWed，也記進 wedNext。
   標籤讀 texts label_next_wed、label_today_wed；那天本來就是週三不顯示 */
/* v12.12.0 試跑中：早上那格跟試跑的「當作週三」是同一個狀態（草稿 asWed，也同步回 UI.tryWed）；晚上那格勾的只記在試跑草稿（tryWedNext），不寫正式的 wedNext，結束試跑跟著草稿清掉 */
function wedChip(x){ var on, lb, act;
  if(x.slot==='N'){ var nd=addDays(x.date,1); if(wd(nd)===3||wd(nd)===0||wd(nd)===6||nd<M.today)return ''; /* 隔天週三或週末不顯示 */ var w=RUN.wedNext; on=x.isTry?!!x.d.tryWedNext:!!(w&&w.date===nd&&w.on); lb=ST.texts.label_next_wed||'明早照週三排'; act='nwednext'; }
  else { if(wd(x.date)===3||x.date!==M.today)return ''; on=!!x.d.asWed; lb=ST.texts.label_today_wed||'今天照週三排'; act='nwedtoday'; }
  return '<div class="row2 wedrow"><button type="button" class="chipt wedchip" data-act="'+act+'" aria-pressed="'+on+'">'+(on?'☑ ':'☐ ')+esc(lb)+'</button></div>'; }
function wedRecorded(x,d){ return d.steps.some(function(q){ var df=E.defOf(ST,x.slot,q.k,x.date,x.d); return df&&df.days==='wed'&&isRecorded(q,x.slot); }); }
/* v12.9.0 換到送出畫面等：把「現在這一步」卡捲到頁首下面 */
function nowcardTop(){ var el=$('nowcard'); if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'}); }
/* 計時中的 mm:ss 每秒更新 */
setInterval(function(){ document.querySelectorAll('.mvst[data-auto]').forEach(function(el){ el.textContent=mvLeftText(+el.dataset.auto); }); },1000); /* v12.11.0 待命倒數 */
setInterval(function(){ document.querySelectorAll('.runclk[data-s0]').forEach(function(el){ var s=Math.max(0,Math.floor(((+el.dataset.pat||Date.now())-(+el.dataset.s0)-(+el.dataset.pms||0))/1000)), ref=+el.dataset.ref||0; /* 暫停中不走 */ el.textContent=Math.floor(s/60)+':'+pad(s%60); el.classList.toggle('over',!!ref&&s>ref*60); }); },1000);
/* v12.11.0 參考時間不滿 1 分鐘寫秒 */
function refTxt(ref){ return +ref>0&&+ref<1?Math.round(+ref*60)+' 秒':ref+' 分'; }
/* ---------- v12.11.0 搬平板再開始（steps move=1） ----------
   大人按開始：這一步先「待命」（st.mv={at}，還沒有 s、sAt；running 帶 mv、s 是 null），平板出現開始鈕；
   go＝平板按開始（kid.json 的 kmove）、大人在這裡按「現在開始」或待命滿 meta move_wait_sec 秒（自動，多等 MV_GRACE 讓平板按的先到）；
   真正開始＝go＋move_lead_sec 秒，寫進 s、sAt 與 running.s（平板照同一個算法自己先算）。待命與倒數不算他的時間、選任務時間算到大人按開始為止。 */
var MV=ST.move||{waitSec:30,warnSec:15,leadSec:8}, MV_GRACE=4000;
function mvPending(st){ return !!(st&&st.mv&&!st.e&&!st.st&&(!st.sAt||Date.now()<+st.sAt)); }
function standbyOf(d){ for(var i=0;i<d.steps.length;i++){ var q=d.steps[i]; if(q.mv&&!q.s&&!q.e&&!q.st)return q; } return null; }
function mvAuto(st){ return +st.mv.at+MV.waitSec*1000; }
function mvStatus(st){ var go=+st.mv.go||0;
  return go?'<span class="hint mvst">平板倒數中，'+esc(nowTP(+st.sAt).hm)+':'+pad(nowTP(+st.sAt).sec)+' 開始計時</span>':'<span class="hint mvst" data-auto="'+mvAuto(st)+'">'+mvLeftText(mvAuto(st))+'</span>'; }
function mvLeftText(auto){ var left=Math.ceil((auto-Date.now())/1000); return left>0?'等平板開始（'+left+' 秒後自動開始）':'自動開始中…'; }
function mvRun(x,st,df){ var r={date:x.date,slot:x.slot,k:st.k,rep:E.repOf(st),s:st.sAt?new Date(+st.sAt).toISOString():null,ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:0,reason:'',mv:{at:+st.mv.at,go:st.mv.go||null}};
  if(df.deadline)r.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)r['try']=true; return r; }
/* 別的步驟開始、送出時：還在待命（沒有 s）的步驟取消；沒記別的就整筆拿掉 */
function mvCancel(x,d,st){ delete st.mv; clearRunIf(x,st); if(!isRecorded(st,x.slot)&&!st.note){ var i=d.steps.indexOf(st); if(i>=0)d.steps.splice(i,1); } }
function mvDrop(x,d,sk){ d.steps.slice().forEach(function(q){ if(q.mv&&!q.s&&!q.e&&!q.st&&skey(q)!==sk)mvCancel(x,d,q); }); }
function nMoveWait(x,d,k,rep){ mvDrop(x,d,k+'|'+(rep||1)); var st=ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); var df=E.defOf(ST,x.slot,k,x.date,x.d), t0=Date.now(); unfix(st);
  var pk=pickMsOf(x,d,k,t0); autoYield(x,d,df,t0);
  st.s=null; delete st.sAt; st.e=null; delete st.eAt; st.st=null; st.pausedMs=0; st.pausedAt=null; st.reasons=[]; delete st.segs; delete st.hold; if(pk!=null)st.pkMs=pk; else delete st.pkMs; d.lastStartAt=t0; UI.kidPick=null; UI.kidPickAt=null;
  st.mv={at:t0,go:null}; RUN.running=mvRun(x,st,df); }
/* go 定了：真正開始＝go＋lead；src＝kid（平板按的）、adult（這裡按的）、auto（時間到） */
function mvApply(x,d,st,go,src){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d), start=go+MV.leadSec*1000; st.mv=Object.assign({},st.mv,{go:go,src:src}); st.sAt=start; st.s=nowTP(start).hm;
  if(!RUN.running||isRunOf(x,st))RUN.running=mvRun(x,st,df); }
/* 開始一步：move=1 而且正在進行的時段 → 待命；否則照舊 */
function startStep(x,d,k,rep){ var df=E.defOf(ST,x.slot,k,x.date,x.d); if(df&&df.move&&x.live&&(df.kind==='timed'||df.kind==='untimed'))nMoveWait(x,d,k,rep); else nDoStart(x,d,k,rep); }
/* 開始：記 s（正在進行的時段才直接記現在）；同時寫 live.json 的 running */
function nDoStart(x,d,k,rep){ mvDrop(x,d,''); var st=ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); var df=E.defOf(ST,x.slot,k,x.date,x.d); unfix(st); delete st.mv; /* v12.11.0 待命中的步驟取消 */
  var t0=Date.now(), pk=df.kind==='wait'?null:pickMsOf(x,d,k,t0); /* v12.10.0 選任務時間（等候步驟不算） */
  if(df.kind!=='wait')autoYield(x,d,df,t0); /* v12.10.0 等候自動結束、截止型自動暫停 */
  st.s=nowTP(t0).hm; st.sAt=t0; st.e=null; delete st.eAt; st.st=null; st.pausedMs=0; st.pausedAt=null; st.reasons=[]; delete st.segs; delete st.hold; if(pk!=null)st.pkMs=pk; else delete st.pkMs; d.lastStartAt=Date.now(); UI.kidPick=null; UI.kidPickAt=null;
  if(df.kind==='wait'){ if(!runningOf(d,x))RUN.running=waitRun(x,st); return; } /* 等候：平板顯示等候畫面（有別的步驟在計時就不換） */
  RUN.running={date:x.date,slot:x.slot,k:k,rep:rep||1,s:nowIso(),ref:df.kind==='timed'?E.refOf(df,st):null,untimed:df.kind==='untimed',paused:false,pausedAt:null,pausedMs:0,reason:''}; if(df.deadline)RUN.running.dl={stop:(ST.dl||{}).stop||null,warn:(ST.dl||{}).warn||null}; if(x.isTry)RUN.running['try']=true; }
/* 暫停（只有計時步驟、正在進行的時段）：原因必選；可以多次暫停、繼續；算星用的分鐘扣掉暫停 */
function nPause(x,st,reason){ st.pausedAt=Date.now(); st.reasons=st.reasons||[]; if(st.reasons.indexOf(reason)<0)st.reasons.push(reason); st.pzReason=reason; if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=st.pausedAt; RUN.running.pausedMs=runPms(st); RUN.running.reason=reason; } }
function nResume(x,st){ if(!st.pausedAt)return; st.pausedMs=(+st.pausedMs||0)+(Date.now()-st.pausedAt); st.pausedAt=null; st.pzReason=''; if(st.kpo){ (st.kpd=st.kpd||[]).push(st.kpo); st.kpo=null; } delete st.kpb; if(isRunOf(x,st)){ RUN.running.paused=false; RUN.running.pausedAt=null; RUN.running.pausedMs=runPms(st); RUN.running.reason=''; RUN.running.kpo=null; RUN.running.kpd=(st.kpd||[]).slice(); delete RUN.running.kpb; } }
/* v12.8.2 管理室幫他按平板的暫停：跟他自己按的一樣（kpo 套用中；他在平板按繼續或到 kid_pause_max_min 就由 kidPauseApply 收尾），
   另外在 running.kpb 帶 id、原因、開始時刻，平板照這個顯示「暫停中（原因）還有 m:ss」與繼續鈕。原因記原因本身（不加「自己」）。 */
function nKidPause(x,st,v){ var now=Date.now(), id='a'+now.toString(36)+Math.random().toString(36).slice(2,6);
  st.pausedAt=now; st.reasons=st.reasons||[]; if(st.reasons.indexOf(v)<0)st.reasons.push(v); st.pzReason=v; st.kpo=id;
  st.kpb={id:id,date:x.date,slot:x.slot,'try':!!x.isTry,k:st.k,rep:E.repOf(st),s:now,reason:v};
  if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=now; RUN.running.pausedMs=runPms(st); RUN.running.reason=v; RUN.running.kpo=id; RUN.running.kpb={id:id,reason:v,s:now}; } }
/* v12.4.1 他自己在駕駛艙暫停（kid.json 的 kpause）：還在暫停就照他按的時刻開始暫停，結束了（他按繼續或到 kid_pause_max_min）就把那段扣掉；
   每一段只套一次（st.kpd 記已扣完的 id，st.kpo 是套用中的）；大人已經按了暫停時不重複扣。原因記「自己＋原因」。回傳有沒有改。 */
function kidPauseApply(x,d,kz){ var st=runningOf(d,x), cap=kz?E.kidCapMs(ST,x.date,kz.reason):0; if(!kz||!st||!cap||!st.sAt)return false;
  if(kz.date!==x.date||kz.slot!==x.slot||!!kz['try']!==!!x.isTry||kz.k!==st.k||(kz.rep||1)!==E.repOf(st)||!(kz.s>=st.sAt))return false;
  st.kpd=st.kpd||[]; if(st.kpd.indexOf(kz.id)>=0)return false;
  var now=Date.now(), end=kz.e||(now>=kz.s+cap?kz.s+cap:null), why='自己'+String(kz.reason||'').replace(/[\s、]/g,'');
  var addWhy=function(){ st.reasons=st.reasons||[]; if(st.reasons.indexOf(why)<0)st.reasons.push(why); };
  if(!end){ if(st.kpo===kz.id)return false; if(st.pausedAt){ st.kpd.push(kz.id); return true; }
    st.pausedAt=kz.s; st.pzReason=why; st.kpo=kz.id; addWhy();
    if(isRunOf(x,st)){ RUN.running.paused=true; RUN.running.pausedAt=st.pausedAt; RUN.running.pausedMs=runPms(st); RUN.running.reason=why; RUN.running.kpo=kz.id; } return true; }
  if(st.kpo===kz.id&&st.pausedAt){ st.pausedMs=(+st.pausedMs||0)+Math.max(0,end-st.pausedAt); st.pausedAt=null; st.pzReason=''; st.kpo=null; delete st.kpb; }
  else if(!st.pausedAt){ st.pausedMs=(+st.pausedMs||0)+Math.max(0,end-kz.s); addWhy(); }
  st.kpd.push(kz.id);
  if(isRunOf(x,st)){ RUN.running.paused=!!st.pausedAt; RUN.running.pausedAt=st.pausedAt||null; RUN.running.pausedMs=runPms(st); if(!st.pausedAt)RUN.running.reason=''; RUN.running.kpo=st.kpo||null; RUN.running.kpd=st.kpd.slice(); if(!st.kpb)delete RUN.running.kpb; }
  return true; }
/* 重開已送出的格：從說明解析回來的「N顆」（engine starsFixed）在大人改這一步的時刻或狀態時清掉，改照現行規則重算 */
function unfix(st){ if(st){ delete st.starsFixed; delete st.starsFixedSig; } }
function isRunOf(x,st){ return !!(RUN.running&&RUN.running.date===x.date&&RUN.running.slot===x.slot&&RUN.running.k===st.k&&(RUN.running.rep||1)===E.repOf(st)); }
/* 完成：記 e（時:分）與 eAt（同一刻的毫秒）。v12.8.2 起 sAt、eAt 都在而且對得上 s、e 時，給星的超時判斷算到秒（engine exactMs）；手動改時刻會清掉 eAt，改回整分鐘 */
function nDoFinish(x,d,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); unfix(st); if(st.pausedAt)nResume(x,st); delete st.hold; var t1=Date.now(); st.e=nowTP(t1).hm; st.eAt=t1; if(x.live&&st.sAt)UI.nundoF={fkey:UI.fkey,sk:skey(st),at:Date.now()};
  var r=sStars(x,df,st,false);
  if(RUN.running&&RUN.running.date===x.date&&RUN.running.slot===x.slot&&RUN.running.k===st.k&&(RUN.running.rep||1)===E.repOf(st))RUN.running=null;
  RUN.lastDone={date:x.date,slot:x.slot,k:E.nameOf(st),stars:r.stars,at:nowIso(),rs:st.sAt?new Date(+st.sAt).toISOString():null}; if(x.isTry)RUN.lastDone['try']=true; }
function doneFlash(x,st){ var r=sStars(x,E.defOf(ST,x.slot,st.k,x.date,x.d),st,false); setFlash(E.nameOf(st)+' 完成'+(r.stars!=null?'，'+r.stars+' 顆'+capTxt(r):''),skey(st)); }
function clearRunIf(x,st){ if(RUN.running&&RUN.running.date===x.date&&RUN.running.slot===x.slot&&RUN.running.k===st.k&&(RUN.running.rep||1)===E.repOf(st))RUN.running=null; }
var PAUSE_REASONS=String(ST.texts.pause_reasons||'').split(/[、,，]/).map(function(x){return x.trim()}).filter(Boolean);
/* v12.8.2 管理室幫他按「平板的暫停」：原因就是 texts kid_pause_reasons（他在平板上自己能選的那幾個）；meta kid_pause_max_min 沒填或沒有原因就不出現。
   t＝按鈕字（可帶表情符號），v＝只留中文字（同平板寫進 kid.json 的原因） */
var KPA_MIN=+((ST.kidPause||{}).maxMin)||0, KPA=KPA_MIN>0?((ST.kidPause||{}).reasons||[]).map(function(t){ return {t:t,v:t.replace(/[^\p{Script=Han}]/gu,'')||t}; }):null; if(KPA&&!KPA.length)KPA=null;
/* v12.26.0 「平板的暫停」說明：有的原因不限時（engine kidCapMs），不說會自動繼續 */
function kpaFree(date,v){ return E.kidCapMs(ST,date,v)===Infinity; }
function kpaNote(date){ var fr=KPA.filter(function(o){ return kpaFree(date,o.v); }).map(function(o){ return o.v; }), tail='不限時，按繼續才會繼續';
  return '平板同步顯示，'+(fr.length===KPA.length?tail:KPA_MIN+' 分後自動繼續'+(fr.length?'；'+fr.join('、')+tail:'')); }
function kpbNote(st){ return kpaFree(st.kpb.date,st.kpb.reason)?'不限時，按繼續才會繼續':'最多 '+KPA_MIN+' 分'; }
function nClick(a,t){ var x=nctx(), d=x.d, sk=t.dataset.k||'', st=sk?findSt(d,sk):null, pp=sk.split('|'), k=pp[0], rep=+pp[1]||1, now=false;
  UI.npick=UI.npick||{};
  if(d.submitted&&['ntrysubmit','nback','nsend','nsendgo','nsendx','ndonetog','ncur'].indexOf(a)<0)d.submitted=false;
  /* after 規則：還沒輪到也可以做，但先問一次 */
  var afterAsk=function(act,kk,rr){ var df0=E.defOf(ST,x.slot,kk,x.date,x.d), by=E.blockedAll(ST,x.slot,x.date,d,df0).join('、'); /* v12.12.0 after 兩步以上：列出還沒好的全部 */ if(by&&!(UI.afterOk||{})[UI.fkey+'|'+kk]){ UI.nafter={key:UI.fkey,act:act,k:kk,rep:rr,by:by}; renderReg(); return true; } return false; };
  if(a==='naftergo'){ var q0=UI.nafter; UI.nafter=null; if(!q0)return; (UI.afterOk=UI.afterOk||{})[UI.fkey+'|'+q0.k]=true; nClick(q0.act,{dataset:{k:q0.act==='nrec'?q0.k:q0.k+'|'+q0.rep}}); return; }
  if(a==='nafterx'){ UI.nafter=null; renderReg(); return; }
  if(a==='npause'){ (UI.npz=UI.npz||{})[UI.fkey]=sk; renderReg(); return; }
  if(a==='npausex'){ (UI.npz||{})[UI.fkey]=null; renderReg(); return; }
  if(a==='npausego'){ if(st&&!st.pausedAt){ nPause(x,st,t.dataset.v); } (UI.npz||{})[UI.fkey]=null; saveND(d,true); return; }
  if(a==='nresume'){ if(st)nResume(x,st); saveND(d,true); return; }
  if(a==='nkpause'){ if(st&&!st.pausedAt&&KPA&&x.live&&st.sAt&&!st.e)nKidPause(x,st,t.dataset.v); (UI.npz||{})[UI.fkey]=null; saveND(d,true); return; }
  if(a==='nswopen'){ UI.nsw=UI.nsw||{}; UI.nsw[UI.fkey]=UI.nsw[UI.fkey]===sk?null:sk; (UI.npz||{})[UI.fkey]=null; renderReg(); return; }
  if(a==='nswx'){ (UI.nsw||{})[UI.fkey]=null; renderReg(); return; }
  if(a==='nswitch'){ var dfw=E.defOf(ST,x.slot,k,x.date,x.d); UI.nask=null; (UI.nsw||{})[UI.fkey]=null; if(!x.live||!dfw||(dfw.kind!=='timed'&&dfw.kind!=='untimed')){ renderReg(); return; } if(afterAsk('nswitch',k,rep))return;
    var rw=runningOf(d,x), was=rw?E.nameOf(rw):'', pk0=rw&&rw.pkMs!=null?rw.pkMs:null; if(rw&&skey(rw)!==k+'|'+rep){ clearRunIf(x,rw); d.steps.splice(d.steps.indexOf(rw),1); }
    nDoStart(x,d,k,rep); if(pk0!=null)findSt(d,k+'|'+rep).pkMs=pk0; /* v12.10.0 改記：選任務時間跟著原本那步 */ setNcur(k+'|'+rep); UI.npick[UI.fkey]=null; if(UI.nflash)UI.nflash[UI.fkey]=null; saveND(d,true);
    toast('<span class="ok">改記成「'+esc(k)+'」</span>'+(was?'<span>「'+esc(was)+'」回到未做</span>':'')); return; }
  if(a==='ntrysubmit'){ if(!x.isTry)return; d.submitted=true; RUN.lastSlotDone={date:x.date,slot:x.slot,'try':true,at:nowIso(),sum:slotSummary(x,d)}; saveND(d,true); toast('<span class="ok">試跑送出</span><span>沒有寫進日曆</span>'); return; }
  if(a==='nrec'){ var df=E.defOf(ST,x.slot,k,x.date,x.d); setNcur(k+'|1'); UI.npick[UI.fkey]=null; if(UI.nflash)UI.nflash[UI.fkey]=null;
    if(df.kind==='anchor'||df.kind==='point'){ var s0=ensureSt(d,k,1); if(x.live&&!s0.e){ s0.mAt=Date.now(); s0.e=nowTP(s0.mAt).hm; setFlash(k+' '+s0.e,k+'|1'); setNcur(null); } else if(!s0.e)UI.npick[UI.fkey]={sk:k+'|1',field:'e'}; }
    else if(df.kind==='wait'){ if(x.live){ nDoStart(x,d,k,1); now=true; } else UI.npick[UI.fkey]={sk:k+'|1',field:'s'}; }
    else if(df.kind==='story'){ ensureSt(d,k,1).heard=true; setFlash(k+' 有聽',k+'|1'); setNcur(null); }
    else if(df.kind==='untimed'&&x.live){ if(afterAsk('nrec',k,1))return; var ru=askRun(d,x,k+'|1'); if(ru){ UI.nask={key:UI.fkey,k:k,rep:1}; saveND(d); return; } startStep(x,d,k,1); now=true; }
    saveND(d,now); return; }
  if(a==='nkidgo'){ setNcur(k+'|1'); if(UI.nflash)UI.nflash[UI.fkey]=null; UI.npick[UI.fkey]=null; nClick('nstart',{dataset:{k:k+'|1'}}); return; } /* v12.12.0 直接開始他選的那一步（不先等候） */
  if(a==='ncur'){ setNcur(sk); if(UI.nflash)UI.nflash[UI.fkey]=null; UI.npick[UI.fkey]=null; renderReg(); return; }
  if(a==='nstart'){ var dfs=E.defOf(ST,x.slot,k,x.date,x.d); if(dfs&&dfs.kind!=='wait'&&afterAsk('nstart',k,rep))return; if(!x.live){ ensureSt(d,k,rep); UI.npick[UI.fkey]={sk:sk,field:'s'}; saveND(d); return; }
    if(dfs&&dfs.kind==='wait'){ nDoStart(x,d,k,rep); saveND(d,true); return; }
    var ru2=askRun(d,x,sk); if(ru2){ UI.nask={key:UI.fkey,k:k,rep:rep}; renderReg(); return; }
    startStep(x,d,k,rep); saveND(d,true); return; }
  if(a==='nmvgo'){ if(st&&st.mv&&!st.mv.go&&!st.s&&x.live)mvApply(x,d,st,Date.now(),'adult'); saveND(d,true); return; }
  if(a==='nmvx'){ if(st&&st.mv&&mvPending(st)){ var cx=E.nameOf(st); if(st.s){ st.s=null; delete st.sAt; if(isRunOf(x,st))RUN.running=null; } mvCancel(x,d,st); setNcur(null); toast('<span>「'+esc(cx)+'」取消開始</span>'); } saveND(d,true); return; }
  if(a==='nchk'){ if(!st)return; var ci=+t.dataset.i, arr=st.chk=(st.chk||[]).slice(), at=arr.indexOf(ci); if(at>=0)arr.splice(at,1); else arr.push(ci); saveND(d); return; }
  if(a==='nunfin'){ if(!canUnfin(x,st)){ toast('<span>這一步不能撤銷了</span>'); renderReg(); return; } st.e=null; delete st.eAt; unfix(st); RUN.running=runOfSt(x,st); if(RUN.lastDone&&RUN.lastDone.k===E.nameOf(st)&&RUN.lastDone.date===x.date&&RUN.lastDone.slot===x.slot)RUN.lastDone=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null; setNcur(skey(st)); saveND(d,true); return; }
  /* v12.10.0 補做：原本那段保留，從現在重新起算；完成時耗時＝各段加總（中間隔掉的不算），照總耗時給星 */
  if(a==='nmakeup'){ if(!canUnfin(x,st)){ toast('<span>這一步不能補做了</span>'); renderReg(); return; } var tm=Date.now(); unfix(st);
    st.segs=(st.segs||[]).concat([{s:st.s,e:st.e,sAt:st.sAt,eAt:st.eAt!=null?st.eAt:null,pms:runPms(st)}]); st.s=nowTP(tm).hm; st.sAt=tm; st.e=null; delete st.eAt; st.pausedAt=null; st.pzReason='';
    RUN.running=runOfSt(x,st); if(RUN.lastDone&&RUN.lastDone.k===E.nameOf(st)&&RUN.lastDone.date===x.date&&RUN.lastDone.slot===x.slot)RUN.lastDone=null; UI.nundoF=null; if(UI.nflash)UI.nflash[UI.fkey]=null; setNcur(skey(st)); UI.nmore&&(UI.nmore[UI.fkey]=false); saveND(d,true); return; }
  /* v12.10.0 截止型被暫停後按繼續（要等別的步驟做完） */
  if(a==='ndlgo'){ if(!st||!st.hold||st.e)return; var rdl=runningOf(d,x); if(rdl){ toast('<span>先完成「'+esc(E.nameOf(rdl))+'」再繼續</span>'); return; } delete st.hold; if(x.live&&st.sAt)RUN.running=dlRun(x,st); UI.kidPick=null; saveND(d,true); return; }
  if(a==='nlate'){ d.late=!d.late; saveND(d,true); return; }
  if(a==='nwednext'&&x.isTry){ if(x.slot!=='N')return; if(d.tryWedNext)delete d.tryWedNext; else d.tryWedNext=true; saveND(d,true); return; } /* v12.12.0 試跑：只記在試跑草稿 */
  if(a==='nwednext'){ if(x.isTry||x.slot!=='N')return; var nd=addDays(x.date,1), w0=RUN.wedNext, on=!(w0&&w0.date===nd&&w0.on), mk=nd+'|M', md0=fdGet(mk);
    RUN.wedNext=on?{date:nd,on:true,at:Date.now()}:null;
    if(md0&&md0.sys===12&&!md0.submitted&&!(md0.asWed&&!on&&wedRecorded({slot:'M',date:nd},md0))){ md0.asWed=on; fdSet(mk,md0,true); } else syncNow('_wed'); /* 隔天早上的草稿已經開了就一起改 */
    renderReg(); return; }
  if(a==='nwedtoday'){ if(x.slot!=='M'||wd(x.date)===3)return; if(d.asWed&&wedRecorded(x,d)){ toast('<span>已經記了週三才有的步驟，先取消那一筆再改</span>'); renderReg(); return; }
    d.asWed=!d.asWed; if(x.isTry)UI.tryWed=d.asWed; else RUN.wedNext={date:x.date,on:d.asWed,at:Date.now()}; saveND(d,true); return; } /* v12.12.0 試跑：同試跑的「當作週三」，不寫 wedNext */
  if(a==='naskyes'){ var q=UI.nask; UI.nask=null; var ru3=runningOf(d,x); if(ru3&&!checksOk(x,ru3)){ setNcur(skey(ru3)); toast('<span>「'+esc(E.nameOf(ru3))+'」的驗收還沒勾完</span>'); renderReg(); return; } if(ru3){ nDoFinish(x,d,ru3); doneFlash(x,ru3); } if(q){ startStep(x,d,q.k,q.rep); setNcur(q.k+'|'+q.rep); } saveND(d,true); return; }
  if(a==='naskno'){ UI.nask=null; renderReg(); return; }
  if(a==='nfinish'&&kindOf(x,k)==='wait'){ st=st||ensureSt(d,k,rep); if(!x.live){ UI.npick[UI.fkey]={sk:sk,field:'e'}; saveND(d); return; } var tw=Date.now(); st.e=nowTP(tw).hm; st.eAt=tw; clearRunIf(x,st); setNcur(null); saveND(d,true); return; }
  if(a==='nfinish'){ st=st||ensureSt(d,k,rep); if(x.live&&!checksOk(x,st)){ renderReg(); return; } if(!x.live){ UI.npick[UI.fkey]={sk:sk,field:'e'}; saveND(d); return; } nDoFinish(x,d,st); doneFlash(x,st); setNcur(null); UI.nmore&&(UI.nmore[UI.fkey]=false); saveND(d,true); return; }
  if(a==='nnow'){ st=st||ensureSt(d,k,rep); if(!E.started(st))E.fixMin(ST,x.slot,x.date,d,st); unfix(st); var tn=Date.now(); st[t.dataset.f]=nowTP(tn).hm; if(t.dataset.f==='e'){ var dfn=E.defOf(ST,x.slot,k,x.date,x.d); if(dfn.kind==='timed'||dfn.kind==='untimed'){ nDoFinish(x,d,st); now=true; } else if(dfn.kind==='anchor'||dfn.kind==='point')st.mAt=tn; } UI.npick[UI.fkey]=null; saveND(d,now); return; }
  if(a==='nedit'){ ensureSt(d,k,rep); UI.npick[UI.fkey]={sk:sk,field:t.dataset.f}; renderReg(); return; }
  if(a==='npickx'){ UI.npick[UI.fkey]=null; renderReg(); return; }
  if(!st&&['ncame','nbusy','nstat','nwho','nvar','nstar','nheard'].indexOf(a)>=0)st=ensureSt(d,k,rep);
  if(a==='ncame')st.came=t.dataset.v==='no'?'no':'yes';
  if(a==='nbusy')st.busy=!st.busy;
  if(a==='nstat'){ var v=t.dataset.v||null; unfix(st); st.st=st.st===v?null:v; if(st.st){ clearRunIf(x,st); if(st.mv&&!st.s)delete st.mv; if(st.st!=='early'){ st.s=st.s&&st.e?st.s:null; } if(!st.s){ delete st.sAt; delete st.eAt; delete st.segs; } delete st.hold; } now=true; }
  if(a==='nwho'){ var cw=st.who||'', ni=(WHO.indexOf(cw)+1)%(WHO.length+1); st.who=ni===WHO.length?null:WHO[ni]; }
  if(a==='nvar')st['var']=st['var']==='alt'?null:'alt';
  if(a==='novr'){ UI.novr=UI.novr||{}; UI.novr[UI.fkey]=UI.novr[UI.fkey]===sk?null:sk; renderReg(); return; }
  if(a==='nstar'){ st.starsOverride=t.dataset.n===''?null:+t.dataset.n; (UI.novr||{})[UI.fkey]=null; }
  if(a==='nheard'){ if(t.dataset.v==='y'){ st.heard=true; st.st=null; } else { st.heard=false; st.st='skip'; } }
  if(a==='nagain'){ var mx=1; d.steps.forEach(function(q){ if(q.k===k&&E.repOf(q)>mx)mx=E.repOf(q); }); var nst=newStep(k,mx+1); d.steps.push(nst); setNcur(skey(nst)); }
  if(a==='nundo'){ if(st){ clearRunIf(x,st); d.steps.splice(d.steps.indexOf(st),1); now=true; } setNcur(null); UI.npick[UI.fkey]=null; }
  if(a==='nmoretog'){ UI.nmore=UI.nmore||{}; UI.nmore[UI.fkey]=!UI.nmore[UI.fkey]; renderReg(); return; }
  if(a==='nothertog'){ UI.nother=UI.nother||{}; UI.nother[UI.fkey]=!UI.nother[UI.fkey]; renderReg(); return; }
  if(a==='ndonetog'){ UI.ndone=UI.ndone||{}; UI.ndone[UI.fkey]=!UI.ndone[UI.fkey]; renderReg(); return; }
  if(a==='ncellmore'){ UI.ncellmore=UI.ncellmore||{}; UI.ncellmore[UI.fkey]=!UI.ncellmore[UI.fkey]; renderReg(); return; }
  if(a==='nnote'){ UI.nnote=UI.nnote||{}; UI.nnote[UI.fkey]=UI.nnote[UI.fkey]===sk?null:sk; renderReg(); return; }
  if(a==='nmode')d.mode=t.dataset.v;
  if(a==='nwhodef')d.whoDef=d.whoDef===t.dataset.v?null:t.dataset.v;
  if(a==='nwakeby'){ if(t.dataset.v==='self'){ d.obs.selfWake=true; d.obs.wakeBy='self'; } else { delete d.obs.wake; delete d.obs.selfWake; d.obs.wakeBy='call'; } }
  if(a==='nmood'){ d.obs.mood=d.obs.mood===t.dataset.v?'':t.dataset.v; if(!d.obs.mood)delete d.obs.mood; }
  if(a==='nearly'){ setNcur('__early'); renderReg(); return; }
  /* v12.9.0 送出這一格：還有步驟在計時就先問；「先完成再送」＝對那一步做原本的完成，再進送出畫面 */
  if(a==='nsend'){ var sb0=standbyOf(d); if(sb0){ mvCancel(x,d,sb0); d.from='local'; fdSet(UI.fkey,d,true); } /* v12.11.0 送出前取消還在待命的步驟 */
    if(runningOf(d,x)&&ncur()!=='__send'){ (UI.nsendAsk=UI.nsendAsk||{})[UI.fkey]=true; renderReg(); return; } setNcur('__send'); renderReg(); nowcardTop(); return; }
  if(a==='nsendx'){ (UI.nsendAsk||{})[UI.fkey]=false; renderReg(); return; }
  if(a==='nsendgo'){ (UI.nsendAsk||{})[UI.fkey]=false; setNcur('__send'); renderReg(); nowcardTop(); return; }
  if(a==='nsendfin'){ (UI.nsendAsk||{})[UI.fkey]=false; var rf=runningOf(d,x); if(!rf){ setNcur('__send'); renderReg(); nowcardTop(); return; }
    if(x.live&&!checksOk(x,rf)){ setNcur(skey(rf)); toast('<span>「'+esc(E.nameOf(rf))+'」的驗收還沒勾完</span>'); renderReg(); nowcardTop(); return; }
    if(!x.live){ setNcur(skey(rf)); UI.npick[UI.fkey]={sk:skey(rf),field:'e'}; saveND(d); nowcardTop(); return; }
    nDoFinish(x,d,rf); doneFlash(x,rf); setNcur('__send'); UI.nmore&&(UI.nmore[UI.fkey]=false); saveND(d,true); nowcardTop(); return; }
  if(a==='nback'||a==='nfin2'){ setNcur(null); UI.npick[UI.fkey]=null; renderReg(); return; }
  if(a==='nsitu'){ var v3=t.dataset.v, si=d.situ.indexOf(v3); if(si>=0)d.situ.splice(si,1); else d.situ.push(v3); }
  if(a==='nsubmit'){ if(busy||x.isTry)return; var key=UI.fkey, sc=E.cellScore(ST,x.slot,x.date,d,true), saved=JSON.parse(JSON.stringify(d));
    if(x.date===M.today)RUN.lastSlotDone={date:x.date,slot:x.slot,'try':false,at:nowIso(),sum:slotSummary(x,d)}; /* 駕駛艙說「今天早上（晚上）全部完成」 */
    var rs=runningOf(d,x); if(rs)clearRunIf(x,rs);
    writeCell(key,sc.total,nLines(x.slot,x.date,d),saved,true); return; }
  saveND(d,now); }
function nChange(a,t){ var d=curND();
  if(a==='nth'||a==='ntm'){ var parts=t.dataset.k.split('|'), sk=parts[0]+'|'+parts[1], field=parts[2], st=ensureSt(d,parts[0],+parts[1]||1), pk=UI.fkey+'|'+t.dataset.k, cur=st[field]||'', pp=(UI.part=UI.part||{})[pk]||{h:cur?+cur.slice(0,2):null,m:cur?+cur.slice(3,5):null};
    if(a==='nth')pp.h=t.value===''?null:+t.value; else pp.m=t.value===''?null:+t.value;
    if(pp.h!=null&&pp.m!=null){ if(!E.started(st)){ var kf=fkParts(UI.fkey); E.fixMin(ST,kf.slot,kf.date,d,st); } st[field]=pad(pp.h)+':'+pad(pp.m); if(field==='s')delete st.sAt; delete st.eAt; delete st.mAt; unfix(st); /* 手動改時刻：改回整分鐘算星 */ delete UI.part[pk]; if(a==='ntm')(UI.npick||{})[UI.fkey]=null; } else UI.part[pk]=pp;
    saveND(d,false,true); return; }
  if(a==='nwh'||a==='nwm'){ var wp=(UI.wpart=UI.wpart||{})[UI.fkey]||{h:d.obs.wake?+d.obs.wake.slice(0,2):null,m:d.obs.wake?+d.obs.wake.slice(3,5):null}; if(a==='nwh')wp.h=t.value===''?null:+t.value; else wp.m=t.value===''?null:+t.value; UI.wpart[UI.fkey]=wp; if(wp.h!=null&&wp.m!=null){ d.obs.wake=pad(wp.h)+':'+pad(wp.m); d.obs.selfWake=true; d.obs.wakeBy='self'; delete UI.wpart[UI.fkey]; } saveND(d,false,true); return; }
  if(a==='nearlyt'){ var k=t.dataset.k, st2=findSt(d,k+'|1'); if(t.checked){ st2=st2||ensureSt(d,k,1); unfix(st2); st2.st='early'; st2.s=null; st2.e=null; delete st2.sAt; delete st2.eAt; } else if(st2){ if(st2.st==='early'){ st2.st=null; if(!st2.s&&!st2.e)d.steps.splice(d.steps.indexOf(st2),1); } } saveND(d); return; } }
function nInput(a,t){ var d=curND();
  if(a==='nsntext'){ var st=findSt(d,t.dataset.k); if(!st){ var p=t.dataset.k.split('|'); st=ensureSt(d,p[0],+p[1]||1); } st.note=t.value; }
  else if(a==='nnotec')d.note=t.value;
  else if(a==='nreact')d.obs.react=t.value;
  else if(a==='nmoodn')d.obs.moodNote=t.value;
  else return false;
  d.from='local'; fdSet(UI.fkey,d);
  var kp=fkParts(UI.fkey), td=$('trydesc'); if(kp.isTry&&td)td.value=nLines(kp.slot,kp.date,d).join('\n'); /* 試跑預覽跟著打字更新 */
  return true; }

var regTimer=null;
function renderReg(){ clearTimeout(regTimer); regTimer=null; var ae=document.activeElement, fa=ae&&ae.dataset?ae.dataset.act:null, fk=ae&&ae.dataset?ae.dataset.k:null;
  if(UI.fauto==null&&M){ UI.fauto=1; ['M','N'].forEach(function(z){ var k=M.today+'|'+z; if(!UI.fkey&&fdGet(k)&&slotOpen(M.today,z)){ UI.fkey=k; UI.fwhere='today'; } }); }
  renderToday(); renderLog0();
  if(fa==='ftime'||fa==='fmin'||fa==='fhh'||fa==='fmm'||fa==='nth'||fa==='ntm'||fa==='nsntext'){ var el=document.querySelector('#flow [data-act="'+fa+'"][data-k="'+fk+'"]'); if(el){ el.focus(); try{ if(el.setSelectionRange&&el.tagName==='INPUT')el.setSelectionRange(el.value.length,el.value.length); }catch(e){} } } }
function renderRegSoon(){ clearTimeout(regTimer); regTimer=setTimeout(renderReg,350); }
function panelHtml(){ return fkParts(UI.fkey).isTry||isNewCell(UI.fkey.split('|')[0],(M.byKey[UI.fkey]||{}).desc)?nFlowHtml():flowHtml(); }
function panelIn(where){ return !!UI.fkey&&!UI.try&&(UI.fwhere||'log')===where; }
/* 試跑：選早上或晚上（可當作週三），今天不管生效日、週末、假日、開放時刻或已登記，都開新制面板；不寫日曆 */
function tryPickHtml(){ return '<article class="card" id="trypick"><h3>試跑（不寫日曆）</h3><p class="hint">用今天 '+md(nowTP().date)+' 週'+WD[wd(nowTP().date)]+' 試跑新制每步給星；平板照常跟著顯示與說話，送出只顯示會寫的內容。</p><div class="row2"><button class="btn primary big" type="button" data-act="trygo" data-v="M">早上</button><button class="btn primary big" type="button" data-act="trygo" data-v="N">晚上</button><label class="hint"><input type="checkbox" data-act="trywed"'+(UI.tryWed?' checked':'')+'> 當作週三</label><button class="btn ghost" type="button" data-act="trycancel">取消</button></div></article>'; }

/* ---------- 今天：早上、晚上兩張大卡；漏登一行紅字可展開；週六有結算捷徑 ---------- */
function tcard(x,slot){ var s=x[slot], key=x.date+'|'+slot, ex=x['ex'+slot], op=slotOpen(x.date,slot), nm=slot==='M'?'早上':'晚上', open=UI.fkey===key&&panelIn('today');
  var h='<section class="tcard '+slot.toLowerCase()+'" data-tcard="'+slot+'"><h3>'+nm+'</h3>';
  if(UI.writing===key)h+='<p class="tbig"><span class="miss wr">寫入中…</span></p>';
  else if(s)h+='<p class="tbig"><a href="'+esc(s.url)+'" target="_blank" rel="noopener" title="開日曆事件">'+slot+'+'+s.n+'</a></p><p class="trate">得星率 '+pct(s.rn/s.full)+(s.over?'（標題超過滿分）':'')+'</p><button class="btn" type="button" data-act="fopen" data-where="today" data-key="'+key+'">'+(open?'收起':'改紀錄')+'</button>';
  else if(ex)h+='<p class="tbig dim">免登</p><p class="trate">'+esc(ex.reason)+(ex.whole?'（整天）':'（只這格）')+'</p>';
  else if(!op)h+='<p class="tbig dim">'+OPEN_FLOW[slot]+' 起</p>';
  else h+='<button class="btn primary huge" type="button" data-act="fopen" data-where="today" data-key="'+key+'">'+(open?'收起':(fdGet(key)?'繼續記':'開始記')+nm)+'</button>';
  return h+'</section>'; }
function missList(){ var out=[]; M.regDays.forEach(function(x){ ['M','N'].forEach(function(sl){ if(x['due'+sl]&&!x[sl]&&!x['ex'+sl])out.push({x:x,slot:sl}); }); }); return out; }
function renderToday(){ var p=$('pane-today'); if(!p||!M)return; var td=M.today, w=wd(td), reh=!!REHEARSAL[td], off=M.off[td], x=M.regDays.filter(function(d){return d.date===td})[0];
  /* v12.9.0 日期移到頁首那一行；這裡只留演練、放假原因 */
  /* v12.14.0 還沒到新制生效日（meta effective_date）：小標「今天：舊制正式登記｜新制 {md} 起」（texts label_today_old，{md}＝生效日 M/D） */
  var old=td<EFF?fillT(ST.texts.label_today_old||'今天：舊制正式登記｜新制 {md} 起',{md:(+EFF.slice(5,7))+'/'+(+EFF.slice(8,10))}):'';
  var h=reh||off||old?'<div class="tdh">'+(reh?'<span class="tag situ">演練</span>':'')+(off&&!reh?'<span class="hint">'+esc(off)+'</span>':'')+(old?'<span class="hint todayold">'+esc(old)+'</span>':'')+'</div>':'';
  if((ST.zyMissing||[]).length)h+='<div class="warnline" id="zymiss">駕駛艙有字還沒有注音（或音節數對不上），平板會只顯示字：'+esc(ST.zyMissing.join('、'))+'。到設定試算表該列的 zhuyin 欄補上，一個字一個音節、空白分隔。</div>';
  if(UI.try)h+='<article class="day" data-try="1">'+nFlowHtml()+'</article>';
  else if(UI.tryPick)h+=tryPickHtml();
  /* v12.9.0 試跑中不顯示早上、晚上兩張卡（試跑中按了也不能登記） */
  if(UI.try){}
  else if(!x||x.off)h+='<p class="today-off">'+(off?'今天放假，不用登記。':'週末不用登記。')+'</p>';
  else h+='<div class="tcards">'+tcard(x,'M')+tcard(x,'N')+'</div>';
  if(panelIn('today'))h+='<article class="day" data-date="'+esc(UI.fkey.split('|')[0])+'">'+panelHtml()+'</article>';
  var ms=UI.try?[]:missList(); /* v12.9.0 試跑中不顯示「還有 N 格沒登記」 */
  if(ms.length){ h+='<div class="missbox"><button type="button" class="missline" data-act="missx" aria-expanded="'+(!!UI.missOpen)+'">還有 '+ms.length+' 格沒登記'+(UI.missOpen?' ▾':' ▸')+'</button>';
    if(UI.missOpen)h+='<ul class="misslist">'+ms.map(function(m){ var key=m.x.date+'|'+m.slot; return '<li data-miss="'+key+'"><span>'+md(m.x.date)+' 週'+WD[m.x.w]+' '+(m.slot==='M'?'早上':'晚上')+'</span><span class="ma"><button class="btn" type="button" data-act="fopen" data-where="today" data-key="'+key+'">登記</button><button class="btn" type="button" data-act="exopen" data-key="'+key+'">免登</button></span>'+(UI.exKey===key?exEditorHtml(m.x,m.slot):'')+'</li>'; }).join('')+'</ul>';
    h+='</div>'; }
  if(w===6)h+='<section class="card setgo"><h3>今天週六</h3><p class="hint">記這週的結算：換冒險、存起來或延後。</p><button class="btn primary big" type="button" data-act="gotab" data-v="book">去結算</button></section>';
  p.innerHTML=h; renderHead(); }
/* v12.9.0 頁首一行：（試跑標籤）日期、早上或晚上、目前星數；早上或晚上與星數只在今天的新制面板開著時出現。
   ⋯ 選單裡的平板音樂開關跟著 live.json 的 musicOff */
function renderHead(){ var mb=$('btn-music'); if(mb){ mb.setAttribute('aria-pressed',RUN.musicOff?'false':'true'); mb.innerHTML='<span>平板音樂</span><span class="mst">'+(RUN.musicOff?'關著，按了打開':'開著，按了關掉')+'</span>'; }
  var vb=$('btn-mvol'); if(vb){ vb.setAttribute('aria-pressed',RUN.musicQuiet?'true':'false'); vb.textContent=RUN.musicQuiet?'小聲':'大聲'; vb.title='平板等待與計時音樂現在'+(RUN.musicQuiet?'小聲，按了改大聲':'大聲，按了改小聲'); } /* v12.12.0 */
  chimeHead();
  var el=$('hinfo'); if(!el||!M)return; var td=M.today, h='<span class="hdate">'+md(td)+' 週'+WD[wd(td)]+'</span>', kp=UI.fkey?fkParts(UI.fkey):null;
  if(kp&&(UI.try||panelIn('today'))&&kp.date===td&&(kp.isTry||isNewCell(kp.date,(M.byKey[UI.fkey]||{}).desc))){ var x=nctx(); h+='<span class="hslot">'+(kp.slot==='M'?'早上':'晚上')+(x.d.asWed?'（週三）':'')+'</span><span class="hstar stars">★ '+x.sc.total+'</span>'; }
  el.innerHTML=h; }
/* ---------- v12.12.0 管理室提示音與震動：他在駕駛艙選了下一步、按了平板暫停、平板開始鈕被按或待命自動開始時響一聲＋震動（v12.14.1 改成響 alert_repeat 輪） ----------
   瀏覽器要有過使用者手勢才能出聲：第一次點畫面時建立並解鎖 Web Audio；還沒解鎖時頁首顯示「點一下開啟提示音」。
   ⋯ 選單「提示音」開關（預設開，只存這台 localStorage）。同一件事只響一次（UI.chimeSeen 記事件鍵；事件發生超過 CHIME_FRESH 才讀到的不響，例如重開頁面） */
var CHIME_KEY='star12-chime', CHIME_FRESH=120000, CH={ctx:null};
function chimeOn(){ try{ return localStorage.getItem(CHIME_KEY)!=='0'; }catch(e){ return true; } }
function chimeSet(on){ try{ localStorage.setItem(CHIME_KEY,on?'1':'0'); }catch(e){} }
function chimeReady(){ return !!(CH.ctx&&CH.ctx.state==='running'); }
function chimeUnlock(){ if(chimeReady())return; try{ var AC=window.AudioContext||window.webkitAudioContext; if(!AC)return; if(!CH.ctx)CH.ctx=new AC(); var c=CH.ctx;
  if(c.state!=='running'&&c.resume){ var pr=c.resume(); if(pr&&pr.then)pr.then(chimeHead,function(){}); }
  var b=c.createBuffer(1,1,22050), src=c.createBufferSource(); src.buffer=b; src.connect(c.destination); src.start(0); }catch(e){} chimeHead(); }
document.addEventListener('pointerdown',chimeUnlock,true); document.addEventListener('click',chimeUnlock,true);
try{ if(navigator.userActivation&&navigator.userActivation.hasBeenActive)chimeUnlock(); }catch(e){} /* 登入那一下已經算手勢的瀏覽器（Chrome 等）：不用再點一次 */
function chimeHead(){ var h=$('chimehint'); if(h)h.hidden=!chimeOn()||chimeReady(); var cb=$('btn-chime'); if(cb){ var on=chimeOn(); cb.setAttribute('aria-pressed',on?'true':'false'); cb.innerHTML='<span>提示音</span><span class="mst">'+(on?'開著，按了關掉':'關著，按了打開')+'</span>'; } }
/* v12.14.1 一輪＝三個往上的音（0.7 秒），響 meta alert_repeat 輪（預設 4）；每個音最大 0.5，前一個音到下一個音開始時已幾乎消失，加總不超過 1（不破音），
   最後再過一個壓縮器保險。震動照同樣輪數：每輪震 250、停 100、震 250、停 100 毫秒 */
var CH_CYCLE=0.7, CH_NOTES=[[880,0],[1175,0.14],[1568,0.28]], CH_PEAK=0.5;
function chimeRep(){ var n=+ST.alertRepeat; return n>=1&&n<=10?Math.round(n):4; }
function chimeVib(rep){ var p=[]; for(var i=0;i<rep;i++)p.push(250,100,250,100); p.pop(); return p; }
function chimeBeep(rep){ var c=CH.ctx; if(!chimeReady())return false; try{ var t0=c.currentTime+0.02, out=c.destination;
  if(c.createDynamicsCompressor){ if(!CH.comp){ CH.comp=c.createDynamicsCompressor(); CH.comp.threshold.value=-6; CH.comp.ratio.value=8; CH.comp.connect(c.destination); } out=CH.comp; }
  for(var r=0;r<rep;r++)CH_NOTES.forEach(function(n){ var o=c.createOscillator(), g=c.createGain(), t=t0+r*CH_CYCLE+n[1]; o.type='triangle'; o.frequency.value=n[0]; g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(CH_PEAK,t+0.015); g.gain.exponentialRampToValueAtTime(0.0001,t+0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t+0.32); });
  return true; }catch(e){ return false; } }
/* kind：pick（他選了下一步）、kpause（他按了平板暫停）、move（平板開始鈕或待命自動開始）；key＝事件鍵；at＝事件發生的毫秒 */
function chime(kind,key,at){ UI.chimeSeen=UI.chimeSeen||{}; if(UI.chimeSeen[key])return; UI.chimeSeen[key]=1; if(at&&Date.now()-at>CHIME_FRESH)return; if(!chimeOn())return;
  var rep=chimeRep(), pat=chimeVib(rep), sound=chimeBeep(rep), vib=false; try{ if(navigator.vibrate)vib=!!navigator.vibrate(pat); }catch(e){} /* v12.14.1 多輪、震動跟著拉長 */
  (UI.chimeLog=UI.chimeLog||[]).push({kind:kind,key:key,at:Date.now(),sound:sound,vib:vib,rep:rep,ms:Math.round(rep*CH_CYCLE*1000),pat:pat}); if(UI.chimeLog.length>30)UI.chimeLog.shift(); }

/* ---------- v12.12.0 提醒設定：當天新制的計時步驟（早上、晚上分組），每步可選照設定表（預設）、關、20 秒（v12.31.1）、30 秒、1 分、2 分，存 live.json 的 remind（兩台同步），
   平板照這個算定時提醒（蓋過 steps repeat_sec；正在計時的那一步下一次提醒就照新頻率）。
   每步旁邊是近 14 天（含今天）已送出的日曆紀錄裡「沒拿滿星的次數／做過次數」（同「紀錄與分析」用的 M.stars；做過＝計時完成給了星的那一次，沒做、忘了記不算），沒拿滿多的排上面 ---------- */
var RM_OPTS=[['', '照設定表'],['0','關'],['20','20 秒'],['30','30 秒'],['60','1 分'],['120','2 分']], RM_DAYS=14, RM_HOT=2;
function remindKey(slot,k){ return slot+'|'+k; }
function remindStats(){ var from=addDays(M.today,-(RM_DAYS-1)), o={}; (M.stars||[]).forEach(function(s){ if(!s.isNew||!s.score||s.date<from||s.date>M.today)return;
  s.score.per.forEach(function(p){ if(!p.def||p.def.kind!=='timed'||p.r.state!=='done'||p.r.stars==null||p.r.noStar)return; var k=remindKey(s.slot,p.def.k), q=o[k]||(o[k]={done:0,miss:0}); q.done++; if(+p.r.stars<E.fullOf(ST,p.def))q.miss++; }); });
  return o; }
function remindSteps(slot){ var asWed=slot==='M'&&(wedFlag(M.today+'|M')||!!((fdGet(M.today+'|M')||{}).asWed)); return E.daySteps(ST,slot,M.today,'',asWed).filter(function(df){ return df.kind==='timed'; }); }
function secTxt(v){ return +v===0?'不提醒':+v%60===0?(+v/60)+' 分':v+' 秒'; }
function renderRemind(){ var p=$('remindpg'); if(!p)return; if(!UI.remindOpen||!M){ p.hidden=true; p.innerHTML=''; return; }
  var st=remindStats(), rm=RUN.remind||{}, h='<div class="rmhd"><h2>提醒設定</h2><button type="button" class="btn" data-act="rmclose">關閉</button></div>';
  h+='<p class="hint">計時中每隔多久唸一次提醒句。選「照設定表」就照設定試算表 steps 的 repeat_sec；其他選項蓋過設定表、兩台手機同步，平板正在計時的那一步下一次提醒就照新的。旁邊是近 '+RM_DAYS+' 天已送出的紀錄裡，沒拿滿星的次數／做過次數。</p>';
  ['M','N'].forEach(function(slot){ var list=remindSteps(slot).map(function(df,i){ var q=st[remindKey(slot,df.k)]||{done:0,miss:0}; return {df:df,q:q,i:i}; });
    list.sort(function(a,b){ return b.q.miss-a.q.miss||a.i-b.i; });
    h+='<h3 class="rmsec">'+(slot==='M'?'早上':'晚上')+'</h3>';
    if(!list.length){ h+='<p class="hint">今天沒有計時步驟。</p>'; return; }
    list.forEach(function(x){ var k=remindKey(slot,x.df.k), has=Object.prototype.hasOwnProperty.call(rm,k), cur=has?String(+rm[k]):'', hot=x.q.miss>=RM_HOT;
      h+='<div class="rmrow'+(hot?' hot':'')+'" data-rk="'+esc(k)+'"><div><span class="rmname">'+esc(x.df.k)+'</span><span class="rmstat">沒拿滿 '+x.q.miss+'／做過 '+x.q.done+'</span>'+(hot?'<span class="rmhot">常沒拿滿</span>':'')+'</div><div class="rmopts" role="group" aria-label="'+esc(x.df.k)+' 的提醒">'
        +RM_OPTS.map(function(o){ var lb=o[0]===''?o[1]+'（'+(x.df.repeatSec>0?secTxt(x.df.repeatSec):'不提醒')+'）':o[1]; return '<button type="button" class="chipt" data-act="rmset" data-k="'+esc(k)+'" data-v="'+o[0]+'" aria-pressed="'+(cur===o[0])+'">'+esc(lb)+'</button>'; }).join('')+'</div></div>'; }); });
  p.innerHTML=h; p.hidden=false; }

/* ---------- 紀錄：最近兩週一天一行，點開看兩格的詳細與動作 ---------- */
function cellShort(x,slot){ var s=x[slot]; if(s)return '<b class="'+slot.toLowerCase()+'">'+slot+'+'+s.n+'</b>'; if(x['ex'+slot])return '<span class="dim">免登</span>'; if(x.off)return '<span class="dim">'+esc(x.off)+'</span>'; if(x['due'+slot])return '<span class="crit">未登記</span>'; return '<span class="dim">—</span>'; }
function renderLog0(){ var p=$('log-days'); if(!p||!M)return; if(!M.regDays.length){p.innerHTML='<p class="hint">'+md(SINCE)+' 以前沒有紀錄。</p>';return;}
  if(UI.fkey&&!UI.try&&(UI.fwhere||'log')==='log'&&!M.regDays.some(function(x){return x.date===UI.fkey.split('|')[0]&&!x.off}))UI.fkey=null;
  UI.dayOpen=UI.dayOpen||{};
  p.innerHTML=M.regDays.map(function(x){ var open=!!UI.dayOpen[x.date]||(panelIn('log')&&UI.fkey.split('|')[0]===x.date);
    return '<article class="day dayl'+(open?' open':'')+'" data-date="'+x.date+'"><button type="button" class="dline" data-act="dayx" data-v="'+x.date+'" aria-expanded="'+open+'"><span class="dd">'+md(x.date)+' 週'+WD[x.w]+(x.rehearsal?' 演練':'')+'</span><span class="dc">'+cellShort(x,'M')+'</span><span class="dc">'+cellShort(x,'N')+'</span></button>'+(open?'<div class="slots">'+slotHtml(x,'M')+slotHtml(x,'N')+'</div>'+(panelIn('log')&&UI.fkey.split('|')[0]===x.date?panelHtml():''):'')+'</article>'; }).join(''); }

/* ---------- 結算 ---------- */
function newSt(s){ return {mode:'',items:[],note:'',ask:'',date:s.defDate,book:(s.isNew&&M&&M.keepOpen)?'old':'new'}; }
function dateLabel(d){ return md(d)+' 週'+WD[wd(d)]; }
/* 冒險圖卡：新帳本用兌換庫上架中的項目、價格＝該層價格；舊帳本用舊價目 */
function cardsFor(isNew){ if(!isNew)return ST.oldPrices.map(function(q,i){ return {id:'old-'+i,name:q.name,icon:q.icon,n:q.n,screen:q.screen,tier:''}; });
  return shelfItems().map(function(it){ var pr=ST.prices[it.tier]||{}; return {id:it.id,name:it.name,icon:pr.icon||'',n:pr.price,screen:it.screen,tier:it.tier,lib:true}; }); }
function tagHtml(){ return ST.priceTag?' <small class="hint">'+esc(ST.priceTag)+'</small>':''; }
function cardHtml(q,attrs,why,on){ return '<'+(attrs?'button type="button"':'div')+' class="card-r'+(on?' on':'')+(why?' off':'')+'"'+(attrs||'')+'><span class="ci" aria-hidden="true">'+q.icon+'</span><span class="cn">'+esc(q.name)+'</span><span class="cs">★ '+q.n+(q.tier?tagHtml():'')+'</span>'+(why?'<span class="cw">'+why+'</span>':'')+(on?'<span class="ck" aria-hidden="true">✓</span>':'')+'</'+(attrs?'button':'div')+'>'; }
function cardGroups(cards,isNew,fn){ if(!isNew)return '<div class="cards">'+cards.map(fn).join('')+'</div>';
  if(!cards.length)return '<div class="empty">兌換庫目前沒有上架的項目，請到「兌換庫」頁籤上架。</div>';
  return ST.tiers.map(function(t){ var cs=cards.filter(function(q){return q.tier===t}); if(!cs.length)return ''; var pr=ST.prices[t]; return '<div class="tierh"><b>'+esc(pr.icon+' '+pr.label)+'</b><span class="hint">★ '+pr.price+(ST.priceTag?'（'+esc(ST.priceTag)+'）':'')+'</span></div><div class="cards">'+cs.map(fn).join('')+'</div>'; }).join(''); }
/* ---------- 試算：如果到週六前再拿 N 顆，週六換得到什麼（只算不寫）；新制格的「全拿滿」照當天步驟算滿分 ---------- */
function simTarget(){ var td=M.today, d=td; for(var i=0;i<14;i++){ d=addDays(td,i); if(wd(d)!==6)continue; var s=M.sats.filter(function(x){return x.date===d})[0]; if(s&&s.rec.length)continue; return {sat:d,s:s}; } return null; }
function simSlots(sat){ var out=[]; for(var d=addDays(sat,-5);d<sat;d=addDays(d,1)){ var w=wd(d); if(w===0||w===6||M.off[d]||d<SINCE)continue;
    ['M','N'].forEach(function(sl){ if(M.byKey[d+'|'+sl]||M.exempt[d+'|'+sl])return; out.push({d:d,sl:sl,full:isNewCell(d)?newFull(sl,d):ST.old.slotFull}); }); } return out; }
function simHtml(){ var tg=simTarget(); if(!tg)return ''; var sl=simSlots(tg.sat), max=sl.reduce(function(n,x){return n+x.full},0), n=Math.max(0,Math.min(UI.simN||0,max)); UI.simN=n;
  var have=M.availAt(tg.sat,tg.sat).avail+M.bonusFor(tg.sat).left, tot=have+n, isNew=tg.sat>=NLS;
  var h='<details class="sat sim" data-det="sim"'+((UI.det||{}).sim?' open':'')+'><summary class="sh"><span class="sd">試算到 '+md(tg.sat)+' 週六</span><span class="hint">不寫日曆</span></summary>';
  h+='<div class="figs"><span>現在有 <b>'+have+'</b> 顆</span><span>這週還沒登記的有 <b>'+sl.length+'</b> 格（全拿滿 '+max+' 顆）</span></div>';
  h+='<div class="simrow" role="group" aria-label="試算再拿幾顆"><button class="btn mv" type="button" data-act="simd" aria-label="少一顆"'+(n<=0?' disabled':'')+'>−</button><span class="kidbar">如果再拿 <b>'+n+'</b> 顆，週六就有 <b>'+tot+'</b> 顆</span><button class="btn mv" type="button" data-act="simu" aria-label="多一顆"'+(n>=max?' disabled':'')+'>＋</button>'+(max?'<button class="btn" type="button" data-act="simmax">全拿滿</button><button class="btn" type="button" data-act="sim0">歸零</button>':'')+'</div>';
  h+=cardGroups(cardsFor(isNew),isNew,function(q){ var ok=q.n<=tot, never=q.n>have+max; var why=ok?'週六換得到':never?'這週全拿滿也還差 '+(q.n-have-max)+' 顆':'還差 '+(q.n-tot)+' 顆'; return cardHtml(q,'',why,ok); });
  return h+'</details>'; }
function ledgerBlock(L,title){ var c=L.months[L.lastMk]||{earned:0,carryIn:0,redeemed:0,remain:0}, b=L.bonus;
  var rows=Object.keys(L.months).sort().map(function(mk){ var r=L.months[mk]; return '<tr><td>'+mk+'</td><td class="n">'+r.earned+'</td><td class="n">'+r.carryIn+'</td><td class="n">'+r.redeemed+'</td><td class="n">'+r.remain+'</td></tr>'; }).join('');
  return '<details class="card" id="oldledger"><summary><b>'+esc(title)+'</b>　剩 '+c.remain+(b.left?'（另有補回 '+b.left+'）':'')+'</summary><table class="mini"><thead><tr><th>月份</th><th class="n">累計</th><th class="n">上月結轉</th><th class="n">已兌換</th><th class="n">剩餘</th></tr></thead><tbody>'+rows+'</tbody></table>'+(b.total?'<p class="hint">補回 '+b.total+'，已用 '+b.used+'，剩 '+b.left+'</p>':'')+'<p class="hint">新帳本從 '+md(NLS)+' 起算'+(ST.oldLedgerCarry?'，舊帳本剩餘 × '+ST.oldLedgerCarry+' 帶入新帳本第一個月的上月結轉':'，舊帳本剩餘不帶入')+'。</p></details>'; }
function renderSet(){ if(!M)return; var p=$('pane-set'); var h='';
  h+=goalHtml();
  h+=simHtml();
  var futShown=false, nf=0, older='', olderN=0; M.sats.forEach(function(s){ var rec=s.rec[0], st=UI.set[s.date]||newSt(s), bk=rec?((rec.book==='old'||!s.isNew)?'old':'new'):bookOf(s,st), B=M.bonusFor(s.date,bk);
    if(s.future&&!rec){ if(!futShown)h+='<div class="sat1"><span class="sd">'+md(s.date)+' 週六</span><span class="badge future">還沒到</span></div>'; futShown=true; return; }
    var mark=h.length, nth=nf++; /* 這週（或最近一週）照常；之前 3 週各一行；更早的收進「更早的 N 週」 */
    var badge=rec?'<span class="badge done">已結算</span>':s.future?'<span class="badge future">還沒到</span>':'<span class="badge todo">未記錄</span>';
    var av=M.availAt(rec?rec.date:(st.date||s.defDate||s.date),s.date,bk), cap=av.avail+B.left;
    if(rec)h+='<details class="sat done satd" data-satd="'+s.date+'"><summary class="sat1"><span class="sd">'+md(s.date)+' 週六</span><span class="s1r">S-'+rec.r+' '+esc(rec.items.join('＋'))+(rec.book==='old'?'（舊星）':'')+(rec.q?'（補回 '+rec.q+'）':'')+'</span><span class="wd">剩 '+(rec.after!=null?rec.after:'—')+'</span></summary><div class="sh">'+(s.ws<s.date?'<span class="wd">可提早自 '+md(s.ws)+' 結算</span>':'')+(s.firstOfMonth?'<span class="badge first">本月第一次結算</span>':'')+'</div>';
    /* 只有最近一個還沒結算的週展開；更早沒記的週收成一行，點開才記 */
    var fold=!rec&&nth>0;
    if(fold)h+='<details class="sat satd" data-det="sat-'+s.date+'" data-satc="'+s.date+'"'+((UI.det||{})['sat-'+s.date]?' open':'')+'><summary class="sat1"><span class="sd">'+md(s.date)+' 週六</span>'+badge+'<span class="wd">本週 '+s.week+'</span></summary><div class="sh">'+(s.ws<s.date?'<span class="wd">可提早自 '+md(s.ws)+' 結算</span>':'')+'</div>';
    else if(!rec)h+='<article class="sat" data-satc="'+s.date+'"><div class="sh"><span class="sd">'+md(s.date)+' 週六這週</span>'+(s.ws<s.date?'<span class="wd">可提早自 '+md(s.ws)+' 結算</span>':'')+badge+(s.firstOfMonth?'<span class="badge first">本月第一次結算</span>':'')+(s.isNew?'<span class="badge first">新帳本</span>':'')+'</div>';
    h+='<div class="figs"><span>本週 <b>'+s.week+'</b>（早 '+s.wm+'／晚 '+s.wn+'）</span><span>結算前可用 <b>'+(rec&&rec.avail!=null?rec.avail:av.avail)+'</b>'+(!rec&&B.left?'（另有補回 '+B.left+'）':'')+(av.carryOpen&&av.carryLeft&&!rec?'（含上月結轉 '+av.carryLeft+'）':'')+'</span>'+(rec?'<span>兌換 <b>'+rec.r+'</b>'+(rec.q?'（本月 '+(rec.r-rec.q)+'＋補回 '+rec.q+'）':'')+'</span><span>結算後剩 <b>'+(rec.after!=null?rec.after:'—')+'</b>'+(rec.q?'（補回剩 '+rec.bAfter+'）':'')+'</span>':'')+'</div>';
    if(rec){ var rp=rec.items.map(itemInfo).filter(Boolean);
      h+='<div class="recrow"><span class="recdate">'+dateLabel(rec.date)+' 結算'+(rec.date!==s.date?'（'+(rec.date<s.date?'提早':'晚 '+((new Date(rec.date)-new Date(s.date))/864e5)+' 天')+'）':'')+'</span>'+(rp.length?'<span class="recicons">'+rp.map(function(q){return '<span title="'+esc(q.name)+'">'+q.icon+'</span>'}).join('')+'</span>':'')+'<a class="score" style="font-size:16px;color:var(--gold)" href="'+esc(rec.url)+'" target="_blank" rel="noopener">S-'+rec.r+' '+esc(rec.items.join('＋'))+(rec.q?'（補回 '+rec.q+'）':'')+'</a></div>'+(rec.obs&&rec.obs.ask?'<div class="timeline obsl">觀測｜提存：'+esc(rec.obs.ask)+(rec.obs.src&&rec.obs.src.ask==='備註'?'<small>（取自備註）</small>':'')+'</div>':'')+(rec.note?'<div class="note">'+esc(rec.note)+'</div>':''); }
    else if(!s.future){
      h+='<div class="picks" data-sat="'+s.date+'">';
      if(s.isNew&&M.keepOpen){ var avN=M.availAt(st.date||s.defDate||s.date,s.date,'new'), nN=avN.avail+M.bonusFor(s.date,'new').left; h+='<div class="row2" role="group" aria-label="這次用哪種星"><span class="hint">這次用</span>'+[['old','舊星 '+M.oldLeft+' 顆'],['new','新星 '+nN+' 顆']].map(function(b){return '<button type="button" class="chipt" data-act="book" data-v="'+b[0]+'" aria-pressed="'+(bk===b[0]?'true':'false')+'">'+b[1]+'</button>'}).join('')+'</div>'; }
      h+='<div class="modes" role="group" aria-label="結算方式">'+[['redeem','🎁','換冒險'],['save','🐷','存起來'],['delay','☔','延後兌換']].map(function(m){return '<button type="button" class="modebtn" data-act="mode" data-v="'+m[0]+'" aria-pressed="'+(st.mode===m[0]?'true':'false')+'"><span class="mi" aria-hidden="true">'+m[1]+'</span>'+m[2]+'</button>'}).join('')+'</div>';
      if(st.mode==='redeem'){ var cards=cardsFor(bk!=='old'), byId={}; cards.forEach(function(q){byId[q.id]=q}); st.items=st.items.filter(function(i){return byId[i]});
        var chosen=st.items.map(function(i){return byId[i]}), used=chosen.reduce(function(n,q){return n+q.n},0), left=cap-used, scr=chosen.filter(function(q){return q.screen}).length;
        h+='<div class="kidbar">你有 <b>'+cap+'</b> 顆星星'+(used?'，選了 <b>'+used+'</b> 顆，還剩 <b>'+left+'</b> 顆':'')+'</div>';
        h+=cardGroups(cards,bk!=='old',function(q){ var on=st.items.indexOf(q.id)>=0; var why=on?'':st.items.length>=ST.maxItems?'最多選 '+ST.maxItems+' 個':q.n>left?'還差 '+(q.n-left)+' 顆':(q.screen&&scr>=ST.screenPerWeek)?'螢幕一週 '+ST.screenPerWeek+' 次':'';
          return cardHtml(q,' data-act="pick" data-i="'+esc(q.id)+'" aria-pressed="'+on+'"'+(why&&!on?' aria-disabled="true"':''),why,on); }); }
      var chk=checkSet(s,st,av); if(chk.msg)h+='<div class="warnline">'+esc(chk.msg)+'</div>';
      h+='<div class="row2"><span class="hint">結算日</span>'+s.opts.map(function(d){return '<button type="button" class="chipt" data-act="sdate" data-v="'+d+'" aria-pressed="'+((st.date||s.defDate)===d?'true':'false')+'">'+dateLabel(d)+'</button>'}).join('')+'</div>';
      var smo=!!(UI.setMore||{})[s.date]; h+='<button type="button" class="btn ghost moreb" data-act="smore" aria-expanded="'+smo+'">更多'+(smo?' ▾':' ▸')+'</button>';
      if(smo)h+='<div class="row2"><span class="hint">他有沒有自己提起要存星星</span>'+ASKS.map(function(v){return '<button type="button" class="chipt" data-act="sask" data-v="'+v+'" aria-pressed="'+(st.ask===v?'true':'false')+'">'+v+'</button>'}).join('')+'</div>';
      if(smo)h+='<label class="hint" for="snote-'+s.date+'">備註（選填）</label>'+'<input type="text" id="snote-'+s.date+'" data-act="snote" value="'+esc(st.note)+'" placeholder="'+esc(T('note_placeholder'))+'">';
      h+='<div class="pickrow"><button class="btn primary" type="button" data-act="writeset"'+(chk.ok?'':' disabled')+'>寫入結算'+(chk.ok&&st.mode==='redeem'?'（-'+chk.total+'）':'')+'</button></div><div class="confirm" data-role="confirm" hidden></div></div>';
    }
    h+=(rec||fold)?'</details>':'</article>';
    if(nth>=4){ older+=h.slice(mark); h=h.slice(0,mark); olderN++; } });
  if(olderN)h+='<details class="olderw" data-det="older-weeks"'+((UI.det||{})['older-weeks']?' open':'')+'><summary class="sat1">更早的 '+olderN+' 週</summary>'+older+'</details>';
  p.innerHTML=h; var bo=$('book-old'); if(bo)bo.innerHTML=M.NEWL?ledgerBlock(M.OLDL,M.keep?'舊星帳本（舊價目，用到 '+md(M.oldUntil)+'）':'舊制帳本（到 '+md(addDays(NLS,-1))+'）'):''; }
function checkSet(s,st,av){ if(!st.mode)return {ok:false};
  var bk=bookOf(s,st); if(bk==='old'&&s.isNew&&M.oldUntil&&(st.date||s.defDate)>M.oldUntil)return {ok:false,msg:'舊星用到 '+md(M.oldUntil)+'，這個結算日已經過了。'};
  /* 結轉歸零：當月第一次非延後結算後，沒用到的上月結轉清零（延後不清零）；exp＝這次會歸零的顆數，after＝結算後本月剩餘（不含補回）；v12.15.1 新帳本的結轉已併入本月（carryOpen 一律 false），不會走到歸零 */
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

/* ---------- 兌換庫（頁面建立的試算表；還沒建立時只顯示設定試算表的種子） ---------- */
var WHO_OPTS=['爸爸單獨','全家','爸爸單獨或全家'];
function libRow(it,ro){ var pr=ST.prices[it.tier]||{}, del=it.status==='刪除', red=it.status==='已兌換';
  return '<div class="libi'+(it.onShelf&&!del&&!red?' on':'')+'" data-lib="'+esc(it.id)+'"><div><span class="ln">'+esc(it.name)+'</span>'+(it.onShelf&&!del&&!red?' <span class="badge done">上架中</span>':'')+(it.screen?' <span class="tag">螢幕</span>':'')+(it.status?' <span class="badge future">'+esc(it.status)+'</span>':'')+((UI.libPend||{})[it.id]||String(it.id).indexOf('tmp-')===0?' <span class="miss wr">寫入中…</span>':'')+'</div><div class="ld">'+esc([it.detail,it.who].filter(Boolean).join('｜'))+'</div>'+
    (ro?'':'<div class="la">'+(del?'<button class="btn" type="button" data-act="librestore" data-id="'+esc(it.id)+'">復原</button>':red?'':'<button class="btn'+(it.onShelf?' set':'')+'" type="button" data-act="libshelf" data-id="'+esc(it.id)+'">'+(it.onShelf?'下架':'上架')+'</button><button class="btn ghost" type="button" data-act="libdel" data-id="'+esc(it.id)+'">標刪除</button>')+'</div>')+'</div>'; }
function renderLib(){ var p=$('pane-lib'); if(!p)return; var Ls=LIB.state, h='';
  if(!Ls.loaded){ p.innerHTML='<p class="hint">'+(UI.libLoadErr?'<span class="warnline">兌換庫讀取失敗：'+esc(UI.libLoadErr)+'</span>':'讀取兌換庫中…')+'</p>'; return; }
  if(Ls.warn)h+='<div class="warnline">'+esc(Ls.warn)+'</div>';
  if(UI.libErr)h+='<div class="warnline" id="liberr">'+esc(UI.libErr)+'</div>';
  var items=libItems(), ro=!Ls.exists;
  /* 只有設定試算表 library_owner 指定的帳號能建立兌換庫（大小寫不分）；沒設就誰都不能建 */
  if(ro){ var own=String(ST.libraryOwner||'').toLowerCase(), me=String(Ls.email||'').toLowerCase();
    h+='<div class="card"><p class="hint">兌換庫還沒建立。下面是設定試算表 library 分頁的內容（只讀）；建立後改由兌換庫試算表存放，可上架、下架與新增。</p>'+(!own?'<div class="warnline" id="libowner">設定試算表沒有 library_owner，不能建立兌換庫</div>':me!==own?'<div class="warnline" id="libowner">兌換庫要由設定試算表指定的帳號建立；這個帳號看不到兌換庫</div>':'<button class="btn primary" type="button" data-act="libcreate"'+(UI.libBusy?' disabled':'')+'>建立兌換庫（從設定試算表匯入 '+Ls.seedCount+' 項）</button>')+'</div>'; }
  else h+='<div class="card"><button class="btn" type="button" data-act="libaddopen">'+(UI.libForm?'收起新增':'新增項目')+'</button>'+(UI.libForm?'<div class="libform" id="libform"><label>層級<select data-lf="tier">'+ST.tiers.map(function(t){return '<option value="'+t+'">'+esc(ST.prices[t].icon+' '+ST.prices[t].label)+'</option>'}).join('')+'</select></label><label>名稱（必填）<input type="text" data-lf="name" maxlength="40"></label><label>內容<input type="text" data-lf="detail" maxlength="120"></label><label>誰陪<select data-lf="who">'+WHO_OPTS.map(function(w){return '<option>'+esc(w)+'</option>'}).join('')+'</select></label><label class="chk"><input type="checkbox" data-lf="screen">螢幕類</label><div class="row2"><button class="btn primary" type="button" data-act="libadd">加入兌換庫</button></div></div>':'')+'</div>';
  ST.tiers.forEach(function(t){ var pr=ST.prices[t], list=items.filter(function(it){return it.tier===t&&it.status!=='刪除'&&it.status!=='已兌換'}), shelf=list.filter(function(it){return it.onShelf}), stock=list.filter(function(it){return !it.onShelf}), on=shelf.length;
    /* 每層只把上架中的攤開；其餘收成一行「庫存 N 項」，點開才有上架／標刪除 */
    h+='<section class="card" data-tier="'+t+'"><div class="tierh"><h3>'+esc(pr.icon+' '+pr.label)+'</h3><span class="hint">★ '+pr.price+(ST.priceTag?'（'+esc(ST.priceTag)+'）':'')+'｜上架 '+on+'／'+ST.shelfPerTier+'</span></div>'+(on>ST.shelfPerTier?'<div class="warnline">這一層上架 '+on+' 項，超過每層 '+ST.shelfPerTier+' 項的建議</div>':'')+'<div class="libt">'+(shelf.length?shelf.map(function(it){return libRow(it,ro)}).join(''):'<div class="empty">這一層沒有上架的項目。</div>')+'</div>'+(stock.length?'<details class="stock" data-det="stock-'+t+'"'+((UI.det||{})['stock-'+t]?' open':'')+'><summary>庫存 '+stock.length+' 項</summary><div class="libt">'+stock.map(function(it){return libRow(it,ro)}).join('')+'</div></details>':'')+'</section>'; });
  var red=items.filter(function(it){return it.status==='已兌換'}), del=items.filter(function(it){return it.status==='刪除'});
  if(red.length)h+='<details class="card" id="lib-red"><summary>已兌換（'+red.length+'）</summary><div class="libt">'+red.map(function(it){return libRow(it,ro)}).join('')+'</div></details>';
  if(del.length)h+='<details class="card" id="lib-del"><summary>已刪除（'+del.length+'）</summary><div class="libt">'+del.map(function(it){return libRow(it,ro)}).join('')+'</div></details>';
  p.innerHTML=h; }
/* 樂觀更新：先改畫面（libPend），寫入成功才清掉；失敗退回並寫出原因 */
function libPatch(id,patch,fn){ UI.libPend=UI.libPend||{}; UI.libPend[id]=Object.assign({},UI.libPend[id]||{},patch); UI.libErr=''; renderLib();
  fn().then(function(){ delete UI.libPend[id]; renderLib(); renderSet(); },function(e){ delete UI.libPend[id]; UI.libErr='兌換庫沒寫成，已退回：'+errText(e); renderLib(); }); }
async function libLoad(){ try{ await LIB.load(); UI.libLoadErr=''; }catch(e){ UI.libLoadErr=errText(e); } renderLib(); renderSet(); }

/* ---------- 紀錄與分析：三張卡（每週得星率、最常超時的步驟、兌換次數），期間可切 ---------- */
function pct(x){ return Math.round(Math.max(0,Math.min(1,x))*100)+'%'; }
function monday(d){ var w=wd(d); return addDays(d,-((w+6)%7)); }
function rangeStart(){ var days={'4w':28,'3m':91,'all':100000}[UI.range]; var start=addDays(M.today,-days+1); if(start<SINCE)start=SINCE; return monday(start); }
/* 得星率＝星數 ÷ 該格滿分（舊格 old_slot_full，新格照當天步驟）；每格星數先以滿分為上限 */
function weekRates(start){ var weeks=[]; for(var w=start;w<=M.today;w=addDays(w,7))weeks.push({w:w,M:{s:0,f:0,n:0},N:{s:0,f:0,n:0}});
  var idx={}; weeks.forEach(function(x,i){idx[x.w]=i});
  M.stars.forEach(function(s){ if(s.date<start||!s.full)return; if(!((wd(s.date)>=1&&wd(s.date)<=5)||REHEARSAL[s.date]))return; var x=weeks[idx[monday(s.date)]]; if(!x)return; var c=x[s.slot]; c.s+=s.rn; c.f+=s.full; c.n++; });
  return weeks; }
function rateChart(weeks){ var Wd=640,H=240,L=66,R=72,Tp=16,B=34, iw=Wd-L-R, ih=H-Tp-B, n=weeks.length, step=n>1?iw/(n-1):0;
  var X=function(i){return n>1?L+step*i:L+iw/2}, Y=function(v){return Tp+ih-v*ih};
  var g=''; [0,0.5,1].forEach(function(v){ g+='<line class="'+(v?'grid':'base')+'" x1="'+L+'" x2="'+(Wd-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/><text x="'+(L-8)+'" y="'+(Y(v)+6)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'; });
  var every=Math.max(1,Math.ceil(n/7)), lines='';
  ['M','N'].forEach(function(sl){ var col=sl==='M'?'var(--m)':'var(--n)', pts=[], last=null;
    weeks.forEach(function(x,i){ if(x[sl].f){ var v=Math.min(1,x[sl].s/x[sl].f); pts.push([X(i),Y(v)]); last={i:i,v:v}; } });
    if(pts.length>1)lines+='<polyline fill="none" stroke="'+col+'" stroke-width="2.5" stroke-linejoin="round" points="'+pts.map(function(q){return q.join(',')}).join(' ')+'"/>';
    pts.forEach(function(q){ lines+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="4.5" fill="'+col+'" stroke="var(--surface)" stroke-width="2"/>'; });
    if(last)lines+='<text class="dl" x="'+(X(last.i)+10)+'" y="'+(Y(last.v)+(sl==='M'?-4:16))+'">'+(sl==='M'?'早 ':'晚 ')+pct(last.v)+'</text>'; });
  weeks.forEach(function(x,i){ if(i%every===0)lines+='<text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle">'+md(x.w)+'</text>'; });
  return '<svg class="chart" viewBox="0 0 '+Wd+' '+H+'" role="img" aria-label="每週早晚得星率折線圖">'+g+lines+'</svg>'; }
/* 最常超時：新制＝花的時間超過參考分鐘的步驟；舊制＝卡關行，標「舊制」 */
function overTop(start){ var m={}; M.stars.forEach(function(s){ if(s.date<start)return; s.tags.forEach(function(k){ var key=s.slot+'|'+k+'|'+(s.isNew?'n':'o'); if(!m[key])m[key]={k:k,slot:s.slot,old:!s.isNew,c:0,ms:0,mn:0}; var o=m[key]; o.c++; if(s.tmin[k]){o.ms+=s.tmin[k];o.mn++;} }); });
  return Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.c-a.c||(b.ms/(b.mn||1))-(a.ms/(a.mn||1))}).slice(0,5); }
function redeemCount(start){ var m={}, saves=0, delays=0, n=0; M.sets.forEach(function(x){ if(x.date<start)return; n++; if(x.save)saves++; if(x.delay)delays++; x.items.forEach(function(it){ if(/儲存|延後/.test(it))return; var pr=itemInfo(it); if(!m[it])m[it]={k:it,c:0,n:pr?pr.n:null,old:!!(pr&&pr.old)}; m[it].c++; }); });
  return {list:Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return b.c-a.c}),saves:saves,delays:delays,n:n}; }
function bars(list,fmt){ var mx=Math.max.apply(null,[1].concat(list.map(function(x){return x.c}))); return '<div class="hbars">'+list.map(function(x){ return '<div class="hb"><span class="hl">'+fmt(x)+'</span><span class="ht"><span class="hf fg" style="width:'+Math.max(4,Math.round(x.c/mx*100))+'%"></span></span><span class="hv">'+x.c+'</span></div>'; }).join('')+'</div>'; }
function renderTrend(){ var p=$('pane-trend'); if(!p||!M)return; var start=rangeStart();
  var h='<div class="rangeb" role="group" aria-label="期間">'+[['4w','近 4 週'],['3m','近 3 個月'],['all','全部']].map(function(r){return '<button class="chipt" type="button" data-act="range" data-v="'+r[0]+'" aria-pressed="'+(UI.range===r[0]?'true':'false')+'">'+r[1]+'</button>'}).join('')+'</div>';
  var wk=weekRates(start), any=wk.some(function(x){return x.M.n||x.N.n});
  h+='<section class="card" id="card-rate"><h3>每週得星率</h3>'+(any?'<div class="chartwrap">'+rateChart(wk)+'</div><div class="legend"><span><i style="background:var(--m)"></i>早上</span><span><i style="background:var(--n)"></i>晚上</span><span>星數 ÷ 該格滿分，週一起算</span></div>':'<div class="empty">這段期間還沒有紀錄。</div>')+'</section>';
  var ov=overTop(start);
  h+='<section class="card" id="card-over"><h3>最常超時的步驟</h3>'+(ov.length?'<ol class="ovl">'+ov.map(function(o){ return '<li><span class="ovk">'+esc(o.k)+'<small>'+(o.slot==='M'?'早上':'晚上')+(o.old?'｜舊制':'')+'</small></span><span class="ovn">'+o.c+' 次'+(o.mn?'｜平均超 '+Math.round(o.ms/o.mn)+' 分':'')+'</span></li>'; }).join('')+'</ol>':'<div class="empty">這段期間沒有超過參考時間的步驟。</div>')+'</section>';
  var rc=redeemCount(start);
  h+='<section class="card" id="card-redeem"><h3>兌換次數</h3><p class="hint">'+rc.n+' 次結算：儲存 '+rc.saves+' 次、延後 '+rc.delays+' 次</p>'+(rc.list.length?bars(rc.list,function(x){ return esc(x.k)+(x.n!=null?'（'+x.n+'）':'')+(x.old?' <small>舊</small>':''); }):'<div class="empty">這段期間還沒有兌換。</div>')+'</section>';
  p.innerHTML=h; }
document.addEventListener('toggle',function(e){ var el=e.target; if(el&&el.dataset&&el.dataset.det){ UI.det=UI.det||{}; if(el.open)UI.det[el.dataset.det]=1; else delete UI.det[el.dataset.det]; } },true);
/* ---------- 平板背景音樂：自己的檔存在應用程式資料區（不公開）；沒有就播合成版。
   v12.12.0 改成兩組歌單（等待音樂、第二首），每組最多 10 首、每首 30 MB；舊版上傳的那一首算各組第一首（舊版頁面照舊只看那一首）。
   平板洗牌依序放、一首放完接下一首、一次只抓一首 ---------- */
var MUSG={1:{n:1,loaded:false,tracks:[],busy:false,err:'',ask:null},2:{n:2,loaded:false,tracks:[],busy:false,err:'',ask:null}};
function musApi(n){ var F=window.MUSICFILE; return !F?null:n===2?(F.song2||null):F; }
function musLoad(){ [1,2].forEach(function(n){ var F=musApi(n), g=MUSG[n]; if(!F||!F.tracks)return; F.tracks().then(function(t){ g.tracks=t; g.loaded=true; g.err=''; renderMusic(); },function(e){ g.loaded=true; g.err='讀取失敗：'+errText(e); renderMusic(); }); }); }
function mb(n){ return (n/1048576).toFixed(1)+' MB'; }
function musGroupHtml(n){ var F=musApi(n), g=MUSG[n]; if(!F)return ''; var mx=F.maxTracks||10, full=g.tracks.length>=mx;
  var h='<div class="card musl" id="'+(n===1?'muscard':'mus2card')+'"><h3>'+(n===1?'等待音樂':'第二首（計時音樂）')+'<small class="hint"> '+g.tracks.length+'／'+mx+' 首</small></h3>';
  h+=n===1?'<p class="hint">平板在等待畫面、快開格的時段放，steps 的 music 欄填 1 的步驟計時時也放這一組。每組最多 '+mx+' 首、每首最多 30 MB，存在這個 Google 帳號的應用程式資料區：只有這個網站讀得到，不會出現在雲端硬碟清單，也不會公開。平板每次開始放就換下一首（洗牌、不重複），一首放完接下一首；一首都沒有時播合成的太空冒險版。平板下次登入才會讀到新的清單。</p>'
    :'<p class="hint">設定試算表 steps 的 music 欄填 2 的步驟，平板計時時放這一組。一首都沒有時播合成的泡泡版。</p>';
  if(!g.loaded)h+='<p class="hint">讀取中…</p>';
  else if(!g.tracks.length)h+='<p class="musnow">目前：'+(n===1?'合成的太空冒險版':'合成的泡泡版')+'（沒有上傳自己的檔）</p>';
  else h+='<ol class="mlist">'+g.tracks.map(function(t){ var nm=t.orig||'自己的音樂檔', ask=g.ask===t.id;
      return '<li data-id="'+esc(t.id)+'"><span class="mn">'+esc(nm)+'</span><span class="hint">'+mb(t.size)+(t.legacy?'｜舊版上傳的':'')+'</span>'+(g.busy?'':ask?'<span class="hint">確定刪掉？</span><button class="btn" type="button" data-mlg="go" data-n="'+n+'" data-id="'+esc(t.id)+'">刪掉</button><button class="btn ghost" type="button" data-mlg="x" data-n="'+n+'">不要</button>':'<button class="btn ghost" type="button" data-mlg="ask" data-n="'+n+'" data-id="'+esc(t.id)+'">刪除</button>')+'</li>'; }).join('')+'</ol>';
  if(g.err)h+='<div class="warnline">'+esc(g.err)+'</div>';
  h+='<div class="row2"><label class="btn'+(g.busy||full?' disabled':'')+'">'+(g.busy?'上傳中…':full?'已滿 '+mx+' 首':'新增音樂檔')+'<input type="file" class="mlfile" data-n="'+n+'" accept="audio/*,.mp3,.m4a,.ogg,.wav" multiple hidden'+(g.busy||full?' disabled':'')+'></label></div>';
  return h+'</div>'; }
function renderMusic(){ var p=$('pane-music'); if(!p)return; p.innerHTML=musGroupHtml(1)+musGroupHtml(2); }
/* 新增：可一次選好幾首，照順序一首一首傳；滿 10 首就停 */
document.addEventListener('change',function(e){ var t=e.target; if(!t||!t.classList||!t.classList.contains('mlfile'))return; var n=+t.dataset.n, F=musApi(n), g=MUSG[n], fs=Array.prototype.slice.call(t.files||[]); if(!F||!fs.length||g.busy)return;
  g.busy=true; g.err=''; renderMusic(); var ok=0;
  (function next(){ if(!fs.length){ g.busy=false; renderMusic(); if(ok)toast('<span class="ok">已新增 '+ok+' 首</span><span>平板下次登入開始放</span>'); return; }
    var f=fs.shift(); F.addTrack(f).then(function(tr){ g.tracks=tr; ok++; next(); },function(x){ g.err='「'+(f.name||'')+'」上傳失敗：'+errText(x); fs=[]; next(); }); })(); });
document.addEventListener('click',function(e){ var b=e.target&&e.target.closest&&e.target.closest('[data-mlg]'); if(!b)return; var n=+b.dataset.n, F=musApi(n), g=MUSG[n], a=b.dataset.mlg; if(!F)return;
  if(a==='ask'){ g.ask=b.dataset.id; renderMusic(); } else if(a==='x'){ g.ask=null; renderMusic(); }
  else if(a==='go'){ var id=b.dataset.id; g.ask=null; g.busy=true; renderMusic(); F.removeTrack(id).then(function(tr){ g.busy=false; g.tracks=tr; renderMusic(); toast('<span class="ok">已刪掉一首</span>'); },function(x){ g.busy=false; g.err='刪除失敗：'+errText(x); renderMusic(); }); } });
function renderAll(){ M=model(); renderLedger(); renderReg(); renderSet(); renderLib(); renderTrend(); renderMusic(); var mt=$('stamp'); mt.innerHTML='<span class="lg">截至 </span>'+(S.at?(S.at.slice(0,10)===nowTP().date?S.at.slice(11):S.at+'（台北）'):'—'); mt.title=S.msg||''; }

/* ---------- 漏登與結算提醒（規格第九章；提醒文字用設定 texts，網址用 meta.url_self） ---------- */
function winStart(sat,off){ var st=sat, d=addDays(sat,-1); while(off[d]){ st=d; d=addDays(d,-1); } return st; }
function tpAt(ms){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':00'; }
function remText(kind,d,slot){ if(kind==='set')return T('reminder_settle',{md:md(d),url:PAGE_URL+'#set'});
  return T('reminder_slot',{md:md(d),slotname:slot==='M'?'早上':'晚上',tag:slot+'+',url:PAGE_URL}); }
function remTitle(kind,d,slot){ return (kind==='set'?'補記結算 ':'補登星數 ')+md(d)+' '+(kind==='set'?'週':slot==='M'?'早':'晚'); }
var REM={warn:''};
/* 重查：今天起兩天內有沒有同標題、還沒收尾（沒打 ✓）的提醒 */
/* 刪提醒：遇 5xx／429／網路錯誤自動重試一次；重試拿到 404／410 表示第一次其實已刪掉，當作已刪除、不中斷提醒檢查；其他錯誤照舊 */
async function remDel(id){ var inp={calendarId:CAL,eventId:id,notificationLevel:'NONE'}; try{ return (await GA.callTool('Google Calendar','delete_event',inp)).payload; }catch(e){ if(!(e&&e.retryable))throw e;
  await new Promise(function(r){setTimeout(r,900)}); try{ return (await GA.callTool('Google Calendar','delete_event',inp)).payload; }catch(e2){ if(e2&&e2.code==='not_found')return {}; throw e2; } } }
function remOpen(ti,today){ return function(){ return listAll(CAL,today,addDays(today,2)).then(function(evs){ return evs.filter(function(ev){ var sm=String(ev.summary||''), m=sm.match(REM_RE); return m&&!m[1]&&sm.trim()===ti; })[0]||null; }); }; }
async function remind(quiet){
  if(UI.try)return '<span>試跑中，不檢查提醒</span>'; /* 試跑不建、不刪任何提醒 */
  var t=nowTP(), today=t.date, from=addDays(today,-6), to=addDays(today,1);
  var both=await Promise.all([listAll(CAL,addDays(from,-7),to),listAll(HOL,addDays(today,-20),addDays(today,9))]); var evs=both[0], off={};
  both[1].forEach(function(h){ if(/國定假日/.test(h.description||''))off[evDate(h)]=1; });
  var has={}, setDays=[], rems=[];
  evs.forEach(function(ev){ var sm=String(ev.summary||''), d=evDate(ev), m;
    if((m=sm.match(STAR_RE)))has[d+'|'+m[1].toUpperCase()]=1;
    else if((m=sm.match(EXEMPT_RE))){ if(m[1])has[d+'|'+m[1].toUpperCase()]=1; else {has[d+'|M']=1;has[d+'|N']=1;} }
    else if(SET_RE.test(sm))setDays.push(d);
    else if((m=sm.match(REM_RE)))rems.push({id:ev.id,title:sm.replace(/^\s*✓\s*(重複\s*)?/,'').trim(),closed:!!m[1],timed:!!(ev.start&&ev.start.dateTime),start:(ev.start&&(ev.start.dateTime||ev.start.date))||'',mmdd:m[4]+'/'+m[5],kind:m[3]==='補記結算'?'set':'star',slot:m[6]==='早'?'M':m[6]==='晚'?'N':''}); });
  /* 工作日：非週六日、非國定假日、since 起；演練日不建提醒 */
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
  var msg='<span>星星提醒 '+REM_VER+'：'+(open?'待補 '+open+' 項':'沒有待補')+(created?'，新建 '+created:'')+(closed?'，刪除 '+closed:'')+'</span>'+(dupN?'<span class="err">'+REM.warn+'</span>':'');
  if(quiet&&(created||closed||dupN)){ var stEl=$('status'); if(stEl)stEl.insertAdjacentHTML('beforeend',msg); }
  return msg; }

/* ---------- 讀取 ---------- */
async function load(){ if(busy)return; busy=true; $('btn-reload').disabled=true; status('<span>先檢查漏登與結算提醒…</span>');
  var rmsg=''; try{ rmsg=await remind(false); }catch(e){ rmsg='<span class="err">提醒檢查失敗：'+esc(errText(e))+'</span>'; }
  status('<span>讀取'+esc(CAL_LBL)+'…</span>');
  try{ var t=nowTP(), hf=addDays(t.date,-20); if(SINCE<hf)hf=SINCE; /* v12.28.0 */ var r=await Promise.all([listAll(CAL,addDays(t.date,-365),addDays(t.date,8)),listAll(HOL,hf,addDays(t.date,16))]);
    S.events=r[0].map(slim); S.holidays=r[1].map(function(h){return {summary:h.summary,description:h.description||'',start:h.start}}); S.at=t.date+' '+t.hm; lsSet(S);
    S.msg=S.events.length+' 筆'+CAL_LBL+'事件｜'+rmsg.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(); renderAll(); if(/class="err"/.test(rmsg))status(rmsg); else { status(''); if(/新建|刪除/.test(rmsg))toast(rmsg); }
  }catch(e){ status('<span class="err">讀取失敗：'+esc(errText(e))+'</span><span>確認已登入、'+esc(CAL_LBL)+'有分享給這個帳號後按「重新掃描」</span>'); }
  busy=false; $('btn-reload').disabled=false; }

/* ---------- 寫入 ---------- */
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
async function writeExempt(d,slot,reason){ if(UI.try){ status('<span class="err">試跑中，不寫日曆；先按「結束試跑」</span>'); return; } var sum='免登 '+(slot?slot+' ':'')+reason, pid='pending-ex-'+d+'-'+slot, k0=UI.exKey, d0=UI.exDraft;
  S.events.push({id:pid,summary:sum,description:'',start:{date:d},htmlLink:''}); UI.exKey=null; UI.exDraft=null; busy=true; renderAll();
  status('<span>寫入中…</span><span>'+md(d)+' '+esc(sum)+' 已先記在畫面上，正在寫進'+esc(CAL_LBL)+'</span>');
  try{ var same=function(evs){ return evs.filter(function(ev){var m=String(ev.summary||'').match(EXEMPT_RE); return m&&evDate(ev)===d&&(!m[1]||!slot||m[1].toUpperCase()===slot)}); };
    var dup=same(await dayEvents(d));
    if(dup.length){ var dm=String(dup[0].summary||'').match(EXEMPT_RE); throw {code:'exists',message:md(d)+' 已經有 '+dup[0].summary+((!slot&&dm&&dm[1])?'，'+(dm[1].toUpperCase()==='M'?'早上':'晚上')+'已免登，請改選「只這格」':'，請按「重新掃描」')}; }
    var cr=await createEv({calendarId:CAL,summary:sum,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'},function(){ return dayEvents(d).then(function(evs){ return same(evs)[0]||null; }); });
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新掃描」核對'};
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); busy=false; renderAll(); remind(true).catch(function(){}); done('<span class="ok">已寫入免登</span><span>'+md(d)+' '+esc(cr.summary)+'</span>');
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); UI.exKey=k0; UI.exDraft=d0; busy=false; renderAll(); status('<span class="err">寫入失敗，已退回：'+esc(errText(e))+'</span>'); }
  busy=false; }
function replaceEv(ev){ var s=slim(ev); for(var i=0;i<S.events.length;i++){ if(S.events[i].id===s.id){S.events[i]=s;return;} } S.events.push(s); }
async function writeSet(sd){ if(UI.try){ status('<span class="err">試跑中，不寫日曆；先按「結束試跑」</span>'); return; } var st=UI.set[sd]; var sat=M.sats.filter(function(x){return x.date===sd})[0]; var d=st.date||sat.defDate; if(sat.opts.indexOf(d)<0)return; var bk=bookOf(sat,st), av=M.availAt(d,sd,bk); var chk=checkSet(sat,st,av); if(!chk.ok)return; var B=M.bonusFor(sd,bk);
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
  S.events.push({id:pid,summary:sum,description:lines.join('\n'),start:{date:d},htmlLink:''}); delete UI.set[sd]; busy=true; renderAll();
  status('<span>寫入中…</span><span>'+dateLabel(d)+' '+esc(sum)+' 已先記在畫面上，正在寫進'+esc(CAL_LBL)+'</span>');
  try{
    var weekSet=function(){ return call('list_events',{calendarId:CAL,startTime:sat.ws+'T00:00:00+08:00',endTime:sat.nws+'T00:00:00+08:00',pageSize:50,timeZone:'Asia/Taipei'}).then(function(p){ return ((p&&p.events)||[]).filter(function(ev){return SET_RE.test(String(ev.summary||''))})[0]||null; }); };
    if(await weekSet())throw {code:'exists',message:md(sd)+' 這週已經有結算紀錄，請按「重新掃描」'};
    var cr=await createEv({calendarId:CAL,summary:sum,startTime:d+'T00:00:00Z',endTime:addDays(d,1)+'T00:00:00Z',allDay:true,availability:'AVAILABILITY_FREE',useDefaultReminders:false,description:lines.join('\n'),notificationLevel:'NONE'},weekSet);
    if(!cr||!cr.id)throw {message:'日曆沒有回傳新事件，請按「重新掃描」核對'};
    S.events=S.events.filter(function(e){return e.id!==pid}); S.events.push(slim(cr)); lsSet(S); busy=false; renderAll(); remind(true).catch(function(){}); done('<span class="ok">已寫入結算</span><span>'+dateLabel(d)+' '+esc(sum)+'</span>');
  }catch(e){ S.events=S.events.filter(function(x){return x.id!==pid}); UI.set[sd]=st0; busy=false; renderAll(); status('<span class="err">寫入失敗，已退回：'+esc(errText(e))+'</span>'); return; }
  busy=false;
  /* 換到的兌換庫項目自動下架（標已兌換）；失敗只警示，日曆事件保留 */
  if(libIds.length){ if(!LIB.state.exists){ status('<span class="err">兌換庫還沒建立，沒有自動下架；建立後請到兌換庫手動下架</span>'); return; }
    libIds.forEach(function(id){ UI.libPend=UI.libPend||{}; UI.libPend[id]={status:'已兌換',onShelf:false}; }); renderLib();
    try{ await LIB.markRedeemed(libIds); libIds.forEach(function(id){ delete UI.libPend[id]; }); renderLib(); renderSet(); renderTrend(); }
    catch(e){ libIds.forEach(function(id){ delete UI.libPend[id]; }); renderLib(); renderSet(); status('<span class="err">兌換庫沒更新，請到兌換庫手動下架（'+esc(errText(e))+'）</span>'); } } }
function confirmBox(root,label,cb){ var box=root.querySelector('[data-role="confirm"]'); if(!box){cb();return;} box.hidden=false; box.innerHTML='<span>'+esc(label)+'</span><button class="btn primary" type="button">確定</button><button class="btn" type="button">取消</button>';
  var b=box.querySelectorAll('button'); b[0].onclick=function(){box.hidden=true;cb()}; b[1].onclick=function(){box.hidden=true}; }
function setSt(d){ var sat=M.sats.filter(function(x){return x.date===d})[0]; return UI.set[d]||(UI.set[d]=newSt(sat)); }

document.addEventListener('click',function(ev){ var t=ev.target.closest('[data-act]'); if(!t)return; var a=t.dataset.act;
  /* 試跑（不寫日曆） */
  if(a==='tryopen'){ closeMenu(); if(UI.try)return; UI.tryPick=!UI.tryPick; UI.fkey=null; goTab('today'); renderReg(); var tp=$('trypick'); if(tp&&tp.scrollIntoView)tp.scrollIntoView({block:'start'}); return; }
  if(a==='trycancel'){ UI.tryPick=false; renderReg(); return; }
  if(a==='trygo'){ tryEnter(t.dataset.v); return; }
  if(a==='tryend'){ confirmBox($('trybar'),'結束試跑會清掉這次試跑記的所有步驟，確定結束？',tryEnd); return; }
  /* 版面：分頁、紀錄展開、漏登展開、結算的更多、時間戳 */
  if(a==='gotab'){ goTab(t.dataset.v); return; }
  if(a==='goalopen'){ UI.goalOpen=!UI.goalOpen; renderSet(); return; }
  if(a==='goalclr'){ RUN.goal=null; UI.goalOpen=false; syncNow('goal'); renderSet(); toast('<span class="ok">已清除本週目標</span>'); return; }
  if(a==='goalpick'){ var gq=cardsFor(true).filter(function(q){ return q.id===t.dataset.i; })[0]; if(!gq)return; RUN.goal={id:gq.id,name:gq.name,price:gq.n,tier:gq.tier,week:weekStart(M.today),at:nowIso()}; UI.goalOpen=false; syncNow('goal'); renderSet(); toast('<span class="ok">本週目標：'+esc(gq.name)+'</span>'); return; }
  if(a==='kmusic'){ RUN.musicOff=!RUN.musicOff; syncNow('musicOff'); renderToday(); renderHead(); toast('<span class="ok">平板音樂'+(RUN.musicOff?'關了':'開了')+'</span>'); return; }
  if(a==='kmvol'){ RUN.musicQuiet=!RUN.musicQuiet; syncNow('musicQuiet'); renderHead(); toast('<span class="ok">平板音樂改'+(RUN.musicQuiet?'小聲':'大聲')+'</span>'); return; } /* v12.12.0 */
  if(a==='kchime'){ chimeSet(!chimeOn()); chimeHead(); toast('<span class="ok">提示音'+(chimeOn()?'開了':'關了')+'</span>'); return; }
  if(a==='kremind'){ closeMenu(); UI.remindOpen=true; renderRemind(); return; }
  if(a==='rmclose'){ UI.remindOpen=false; renderRemind(); return; }
  if(a==='rmset'){ var rk=t.dataset.k, rv=t.dataset.v, nr=Object.assign({},RUN.remind||{}); if(rv==='')delete nr[rk]; else nr[rk]=+rv; RUN.remind=Object.keys(nr).length?nr:null; syncNow('remind'); renderRemind(); return; }
  if(a==='dayx'){ UI.dayOpen=UI.dayOpen||{}; var dv=t.dataset.v, isOpen=!!UI.dayOpen[dv]||(panelIn('log')&&UI.fkey.split('|')[0]===dv); if(isOpen){ delete UI.dayOpen[dv]; if(panelIn('log')&&UI.fkey.split('|')[0]===dv)UI.fkey=null; } else UI.dayOpen[dv]=1; renderReg(); return; }
  if(a==='missx'){ UI.missOpen=!UI.missOpen; renderReg(); return; }
  if(a==='smore'){ var sd0=t.closest('[data-sat]').dataset.sat; UI.setMore=UI.setMore||{}; UI.setMore[sd0]=!UI.setMore[sd0]; renderSet(); return; }
  if(a==='exopen'){ UI.exKey=t.dataset.key; UI.exDraft={reason:'',scope:'day'}; renderReg(); return; }
  if(a==='excancel'){ UI.exKey=null; UI.exDraft=null; renderReg(); return; }
  if(a==='exr'){ UI.exDraft.reason=t.dataset.v; renderReg(); return; }
  if(a==='exs'){ UI.exDraft.scope=t.dataset.v; renderReg(); return; }
  if(a==='simu'||a==='simd'||a==='simmax'||a==='sim0'){ UI.simN=a==='simu'?(UI.simN||0)+1:a==='simd'?(UI.simN||0)-1:a==='simmax'?9999:0; renderSet(); return; }
  if(a==='exsave'){ if(busy)return; var k3=UI.exKey, dr=UI.exDraft; if(!dr.reason){ status('<span class="err">先選或填免登原因</span>'); return; } var d3=k3.split('|')[0], sl3=k3.split('|')[1];
    confirmBox(t.closest('.editor'),'寫入 '+md(d3)+(dr.scope==='slot'?' '+(sl3==='M'?'早上':'晚上'):' 整天')+' 免登（'+dr.reason+'）？',function(){writeExempt(d3,dr.scope==='slot'?sl3:'',dr.reason)}); return; }
  /* 兌換庫 */
  if(a==='libcreate'){ if(UI.libBusy)return; UI.libBusy=true; UI.libErr=''; renderLib(); LIB.create().then(function(){ UI.libBusy=false; renderLib(); renderSet(); toast('<span class="ok">已建立兌換庫</span>'); },function(e){ UI.libBusy=false; UI.libErr='建立兌換庫失敗：'+errText(e); renderLib(); }); return; }
  if(a==='libaddopen'){ UI.libForm=!UI.libForm; renderLib(); return; }
  if(a==='libadd'){ var fm=$('libform'), g=function(n){ return fm.querySelector('[data-lf="'+n+'"]'); }, item={tier:g('tier').value,name:g('name').value.trim(),detail:g('detail').value.trim(),who:g('who').value,screen:g('screen').checked,onShelf:false,status:''};
    if(!item.name){ UI.libErr='名稱必填'; renderLib(); return; }
    var tmp=Object.assign({id:'tmp-'+Date.now()},item); UI.libAdd=(UI.libAdd||[]).concat([tmp]); UI.libForm=false; UI.libErr=''; renderLib();
    LIB.saveItem(item).then(function(){ UI.libAdd=UI.libAdd.filter(function(x){return x!==tmp}); renderLib(); },function(e){ UI.libAdd=UI.libAdd.filter(function(x){return x!==tmp}); UI.libErr='新增沒寫成，已退回：'+errText(e); renderLib(); }); return; }
  if(a==='libshelf'||a==='libdel'||a==='librestore'){ var id=t.dataset.id, it=libItems().filter(function(x){return x.id===id})[0]; if(!it||String(id).indexOf('tmp-')===0)return;
    if(a==='libshelf')libPatch(id,{onShelf:!it.onShelf},function(){ return LIB.setShelf(id,!it.onShelf); });
    if(a==='libdel')libPatch(id,{status:'刪除',onShelf:false},function(){ return LIB.markStatus(id,'刪除'); });
    if(a==='librestore')libPatch(id,{status:''},function(){ return LIB.markStatus(id,''); });
    return; }
  var box=t.closest('[data-sat]');
  if(box&&(a==='mode'||a==='pick'||a==='sdate'||a==='writeset'||a==='sask'||a==='book')){ var d2=box.dataset.sat, st=setSt(d2);
    if(a==='book'){ st.book=t.dataset.v==='old'?'old':'new'; st.items=[]; renderSet(); return; }
    if(a==='sask'){ st.ask=st.ask===t.dataset.v?'':t.dataset.v; renderSet(); return; }
    if(a==='mode'){ st.mode=t.dataset.v; renderSet(); return; }
    if(a==='sdate'){ st.date=t.dataset.v; renderSet(); return; }
    if(a==='pick'){ var pi=t.dataset.i, pos=st.items.indexOf(pi); if(pos>=0){ st.items.splice(pos,1); renderSet(); return; } if(t.getAttribute('aria-disabled')==='true')return; st.items.push(pi); renderSet(); return; }
    if(busy)return; var sat2=M.sats.filter(function(x){return x.date===d2})[0], dd2=st.date||sat2.defDate, ck2=checkSet(sat2,st,M.availAt(dd2,d2,bookOf(sat2,st)));
    var lab=st.mode==='save'?'儲存累計':st.mode==='delay'?'延後兌換':(ck2.picks||[]).map(function(p){return p.name}).join('＋');
    confirmBox(box,'寫入 '+dateLabel(dd2)+' 結算：'+lab+'？'+(ck2.exp?'上月結轉 '+ck2.exp+' 顆將歸零，剩 '+ck2.after+' 顆。':''),function(){writeSet(d2)}); return; }
  if(a==='range'){ UI.range=t.dataset.v; renderTrend(); return; }
  if(a==='exsitu'){ UI.exSitu=!UI.exSitu; renderTrend(); return; }
  if(a==='fopen'){ if(UI.try){ status('<span class="err">試跑中，先按「結束試跑」再登記</span>'); return; } var ok0=t.dataset.key; if(!slotOpen(ok0.split('|')[0],ok0.split('|')[1]))return; var wh=t.dataset.where||'log'; UI.fkey=(UI.fkey===ok0&&(UI.fwhere||'log')===wh)?null:ok0; UI.fwhere=wh; UI.exKey=null; if(UI.fcur)delete UI.fcur[ok0]; if(UI.ffix)delete UI.ffix[ok0]; if(UI.ncur)delete UI.ncur[ok0]; if(UI.fkey&&ok0.split('|')[0]===M.today&&isNewCell(M.today)&&!M.byKey[ok0]&&!fdGet(ok0))fdSeed(ok0,Object.assign(ndFromStar(null),{from:'local'},wedFlag(ok0)?{asWed:true}:{})); /* v12.11.0 開格時帶入「明早照週三」 */ /* 今天的新制格一打開就有草稿，駕駛艙才顯示圖卡；空草稿 at:0，別台已經記的不會被蓋掉 */
    goTab(wh); renderReg(); var fe=$('flow'); if(fe&&fe.scrollIntoView)fe.scrollIntoView({block:'start'}); return; }
  if(a==='fclose'){ UI.fkey=null; renderReg(); return; }
  if(a==='fclear'){ fdDel(UI.fkey); if(UI.ncur)delete UI.ncur[UI.fkey]; renderReg(); return; }
  /* 新制面板 */
  if(a[0]==='n'&&UI.fkey&&!/^(nt[hm]|nw[hm]|nearlyt)$/.test(a)){ nClick(a,t); return; }
  /* 舊制面板（v1.23） */
  if(a==='fedit'&&UI.fkey){ var fe0=curFD(); if(fe0.st[t.dataset.k]==='略'){ delete fe0.st[t.dataset.k]; saveFD(fe0); } (UI.fedit=UI.fedit||{})[UI.fkey+'|'+t.dataset.k]=1; renderReg(); return; }
  if(a==='fdone'&&UI.fkey){ if(UI.fedit)delete UI.fedit[UI.fkey+'|'+t.dataset.k]; renderReg(); return; }
  if(a==='fclr'&&UI.fkey){ var fdc=curFD(); delete fdc.st[t.dataset.k]; if(UI.part)delete UI.part[UI.fkey+'|'+t.dataset.k]; if(UI.fedit)delete UI.fedit[UI.fkey+'|'+t.dataset.k]; saveFD(fdc); renderReg(); return; }
  if(a==='fsort'&&UI.fkey){ var fo=curFD(), dk=UI.fkey.split('|'), od=fdOrder(dk[1],dk[0],fo), anc=od.filter(function(k){return ANCHOR[k]}), tail=od.filter(function(k){return LAST[k]}), rest=od.filter(function(k){return !ANCHOR[k]&&!LAST[k]});
    /* 照時刻排序：有時刻的照時刻；沒時刻的黏在它後面第一個有時刻的步驟前面，後面都沒有就留在最後 */
    var nx=1e6, keyed=rest.map(function(k,i){return {k:k,i:i}}); for(var q=keyed.length-1;q>=0;q--){ var v=fo.st[keyed[q].k]; if(v&&v!=='略'&&v!=='忘'&&v!=='聽'){ keyed[q].v=hm2m(v); nx=keyed[q].v; } else keyed[q].v=nx-0.001*(keyed.length-q); } keyed.sort(function(x,y){return x.v-y.v||x.i-y.i}); rest=keyed.map(function(x){return x.k});
    fo.order=anc.concat(rest,tail); saveFD(fo); renderReg(); return; }
  if(UI.fkey&&['fnow','fmode','fpickn','fsug','fsitu','fwho','fwhodef','fbusy','fmood'].indexOf(a)>=0){ var fd=curFD(), fk=t.dataset.k;
    if(a==='fbusy'){ if(fd.bz[fk])delete fd.bz[fk]; else fd.bz[fk]=true; }
    if(a==='fmood'){ fd.obs.mood=fd.obs.mood===t.dataset.v?'':t.dataset.v; if(!fd.obs.mood)delete fd.obs.mood; }
    if(a==='fnow'){ fd.st[fk]=nowTP().hm; if(UI.part)delete UI.part[UI.fkey+'|'+fk]; if(UI.fedit)delete UI.fedit[UI.fkey+'|'+fk]; }
    if(a==='fmode')fd.mode=t.dataset.v;
    if(a==='fwhodef')fd.whoDef=fd.whoDef===t.dataset.v?null:t.dataset.v;
    if(a==='fwho'){ var cw=fd.who[fk]||fd.whoDef||'', ni=(WHO.indexOf(cw)+1)%(WHO.length+1); if(ni===WHO.length)delete fd.who[fk]; else fd.who[fk]=WHO[ni]; }
    if(a==='fpickn')fd.n=+t.dataset.n;
    if(a==='fsug'){ if(fd.sugOff[fk])delete fd.sugOff[fk]; else fd.sugOff[fk]=1; }
    if(a==='fsitu'){ var v3=t.dataset.v, si=fd.situ.indexOf(v3); if(si>=0)fd.situ.splice(si,1); else fd.situ.push(v3); }
    saveFD(fd); renderReg(); return; }
  if(['frec','fcur','fundo','fskipset','fmore','fcallt','fstory','fsend','fback','fwakeby','fsnote','fdone2','fagain'].indexOf(a)>=0&&UI.fkey){ var fx=curFD(), kx=t.dataset.k, dkx=UI.fkey.split('|'); UI.fcur=UI.fcur||{}; UI.ffix=UI.ffix||{}; UI.fedit=UI.fedit||{};
    var isD=function(k){ var v=fx.st[k]; return v==='略'||v==='聽'||(v&&v!=='忘')||fx.mn[k]!=null; };
    var place=function(k){ if(ANCHOR[k]||AFTER[k])return; var op=fdOrder(dkx[1],dkx[0],fx), anc=op.filter(function(q){return ANCHOR[q]}), tail=op.filter(function(q){return LAST[q]}), rest=op.filter(function(q){return !ANCHOR[q]&&!LAST[q]&&q!==k}), last=-1; rest.forEach(function(q,i){ if(isD(q)&&!AFTER[q])last=i; }); var fa=rest.findIndex(function(q){return AFTER[q]}); if(fa>=0&&last+1>fa)last=fa-1; rest.splice(last+1,0,k); fx.order=anc.concat(rest,tail); };
    if(a==='frec'){ var od=STEPS[dkx[1]].filter(function(o){return o.k===kx})[0]||{}; place(kx); UI.ffix[UI.fkey]=false;
      if(od.story){ fx.st[kx]='聽'; delete fx.mn[kx]; }
      else if(liveNow(dkx[0],dkx[1])){ fx.st[kx]=nowTP().hm; if(UI.part)delete UI.part[UI.fkey+'|'+kx]; }
      else { UI.fedit[UI.fkey+'|'+kx]=1; var lh=lastHour(fx,dkx[1]); if(lh!=null){ (UI.part=UI.part||{})[UI.fkey+'|'+kx]={h:lh,m:null}; } }
      UI.fcur[UI.fkey]=kx; }
    if(a==='fcur'){ UI.fcur[UI.fkey]=kx; UI.ffix[UI.fkey]=true; }
    if(a==='fagain'){ var bm=kx.match(REP_RE), base=bm?bm[1]:kx, nn=2; while(fx.st[base+'（第'+nn+'次）']!=null||fx.mn[base+'（第'+nn+'次）']!=null)nn++; var nk=base+'（第'+nn+'次）';
      if(liveNow(dkx[0],dkx[1]))fx.st[nk]=nowTP().hm; else { fx.st[nk]='忘'; UI.fedit[UI.fkey+'|'+nk]=1; var lh2=lastHour(fx,dkx[1]); if(lh2!=null)(UI.part=UI.part||{})[UI.fkey+'|'+nk]={h:lh2,m:null}; }
      place(nk); UI.fcur[UI.fkey]=nk; UI.ffix[UI.fkey]=false; }
    if(a==='fundo'){ if(fx.sn)delete fx.sn[kx]; delete fx.st[kx]; delete fx.mn[kx]; delete fx.call[kx]; delete fx.bz[kx]; delete fx.who[kx]; if(STORY[kx]&&fx.obs)delete fx.obs.react; delete UI.fedit[UI.fkey+'|'+kx]; UI.fcur[UI.fkey]=null; UI.ffix[UI.fkey]=false; }
    if(a==='fskipset'){ fx.st[kx]='略'; delete fx.mn[kx]; delete fx.call[kx]; delete fx.bz[kx]; delete UI.fedit[UI.fkey+'|'+kx]; }
    if(a==='fstory'){ fx.st[kx]=fx.st[kx]==='略'?'聽':'略'; }
    if(a==='fcallt'){ var want=t.dataset.v==='y'; if(fx.call[kx]===want)delete fx.call[kx]; else fx.call[kx]=want; }
    if(a==='fmore'){ (UI.fmore=UI.fmore||{})[UI.fkey]=!(UI.fmore||{})[UI.fkey]; }
    if(a==='fsend'){ UI.fcur[UI.fkey]='__send'; UI.ffix[UI.fkey]=false; }
    if(a==='fwakeby'){ fx.obs=fx.obs||{}; if(t.dataset.v==='self'){ fx.obs.selfWake=true; fx.obs.wakeBy='self'; } else { delete fx.obs.wake; delete fx.obs.selfWake; fx.obs.wakeBy='call'; } }
    if(a==='fsnote'){ UI.fsn=UI.fsn||{}; UI.fsn[UI.fkey]=UI.fsn[UI.fkey]===kx?null:kx; }
    if(a==='fdone2'){ UI.fcur[UI.fkey]=null; UI.ffix[UI.fkey]=false; }
    if(a==='fback'){ UI.fcur[UI.fkey]=null; }
    saveFD(fx); renderReg(); return; }
  if(a==='fsubmit'){ if(busy)return; var fk2=UI.fkey, fd2=curFD(), s4=M.byKey[fk2], dt=fk2.split('|')[0], sl4=fk2.split('|')[1];
    var F2=flowFinal(sl4,dt,fd2,stepStats(M.stars,dt,true),true);
    var ref2=timeEval(sl4,dt,F2.st.time), n4=fd2.n!=null?fd2.n:ref2?ref2.stars:null;
    if(!s4&&n4==null){ status('<span class="err">先選星數再送出</span>'); return; }
    writeFlow(fk2,n4); return; }
});
document.addEventListener('change',function(ev){ var t=ev.target; var a=t.dataset&&t.dataset.act;
  if(a==='trywed'){ UI.tryWed=t.checked; return; }
  if((a==='nth'||a==='ntm'||a==='nwh'||a==='nwm'||a==='nearlyt')&&UI.fkey){ nChange(a,t); return; }
  if((a==='fhh'||a==='fmm')&&UI.fkey){ var fdp=curFD(), kk=t.dataset.k, pk=UI.fkey+'|'+kk, cur=fdp.st[kk]&&/^\d/.test(fdp.st[kk])?fdp.st[kk]:'', pp=(UI.part=UI.part||{})[pk]||{h:cur?+cur.slice(0,2):null,m:cur?+cur.slice(3,5):null};
    if(a==='fhh')pp.h=t.value===''?null:+t.value; else pp.m=t.value===''?null:+t.value;
    if(pp.h!=null&&pp.m!=null){ fdp.st[kk]=pad(pp.h)+':'+pad(pp.m); delete UI.part[pk]; if(UI.fedit&&a==='fmm')delete UI.fedit[pk]; } else { UI.part[pk]=pp; if(cur)delete fdp.st[kk]; }
    saveFD(fdp); renderRegSoon(); return; }
  if((a==='fwh'||a==='fwm')&&UI.fkey){ var fw=curFD(), wp=(UI.wpart=UI.wpart||{})[UI.fkey]||{h:fw.obs.wake?+fw.obs.wake.slice(0,2):null,m:fw.obs.wake?+fw.obs.wake.slice(3,5):null}; if(a==='fwh')wp.h=t.value===''?null:+t.value; else wp.m=t.value===''?null:+t.value; UI.wpart[UI.fkey]=wp; if(wp.h!=null&&wp.m!=null){ fw.obs.wake=pad(wp.h)+':'+pad(wp.m); fw.obs.selfWake=true; fw.obs.wakeBy='self'; delete UI.wpart[UI.fkey]; } saveFD(fw); renderRegSoon(); return; }
  if(a==='fmin'&&UI.fkey){ var fd2=curFD(), raw=String(t.value).trim(); if(raw===''){ delete fd2.mn[t.dataset.k]; } else if(/^\d{1,3}$/.test(raw)&&+raw<=240){ fd2.mn[t.dataset.k]=+raw; } else { status('<span class="err">分鐘請填 0–240 的整數</span>'); t.value=fd2.mn[t.dataset.k]!=null?fd2.mn[t.dataset.k]:''; return; } saveFD(fd2); renderRegSoon(); } });
document.addEventListener('keydown',function(ev){ var t=ev.target; if(ev.key==='Enter'&&t.dataset&&t.dataset.act==='fmin'){ ev.preventDefault(); t.blur(); } });
document.addEventListener('input',function(ev){ var t=ev.target; var a=t.dataset&&t.dataset.act;
  if(UI.fkey&&a&&a[0]==='n'&&nInput(a,t))return;
  if(a==='exfree'&&UI.exDraft){ UI.exDraft.reason=t.value.trim(); return; }
  if(a==='fnote'&&UI.fkey){ var fd=curFD(); fd.note=t.value; saveFD(fd); } if(a==='freact'&&UI.fkey){ var fr=curFD(); fr.obs.react=t.value; saveFD(fr); } if(a==='fsntext'&&UI.fkey){ var fs=curFD(); if(t.value.trim())fs.sn[t.dataset.k]=t.value; else delete fs.sn[t.dataset.k]; saveFD(fs); } if(a==='fmoodn'&&UI.fkey){ var fm=curFD(); fm.obs.moodNote=t.value; saveFD(fm); } if(a==='snote'){ var d=t.closest('[data-sat]').dataset.sat; setSt(d).note=t.value; } });
/* 三個分頁，開頁預設「今天」；舊網址 #set（提醒說明裡的結算連結）開「帳本與結算」 */
function goTab(v){ document.querySelectorAll('#tabs .tab').forEach(function(x){ var on=x.id==='tab-'+v; x.setAttribute('aria-selected',on?'true':'false'); $(x.getAttribute('aria-controls')).hidden=!on; }); }
document.querySelectorAll('#tabs .tab').forEach(function(b){ b.addEventListener('click',function(){ goTab(b.id.slice(4)); }); });
goTab(location.hash==='#set'?'book':'today');
$('btn-reload').addEventListener('click',function(){ closeMenu(); load(); libLoad(); });
$('btn-reload').title='重讀'+CAL_LBL+'與假日日曆，並檢查漏登與結算提醒';
/* ⋯ 選單（同行程管理器的 details.more）：點外面或點連結就收起；點「截至」看最近一次讀取與提醒結果 */
function closeMenu(){ var m=$('more'); if(m)m.open=false; }
document.addEventListener('click',function(e){ var m=$('more'); if(m&&m.open&&(!e.target.closest('#more')||e.target.closest('.more-m a')))closeMenu(); });
$('stamp').addEventListener('click',function(){ closeMenu(); stOpen=!stOpen; if(stOpen&&!$('status').textContent.trim())$('status').innerHTML='<span>'+esc(S.msg||'還沒讀取')+'</span>'; stQuiet(); });
/* 開頁：先顯示快取；讀兩台同步檔還原草稿；再查提醒與讀日曆；兌換庫另外讀 */
var c=lsGet(); if(c&&c.events){ S=c; try{renderAll(); status('<span>先顯示上次讀取的資料（'+esc(S.at)+'）</span>');}catch(e){} }
/* 試跑：草稿鍵 try|YYYY-MM-DD|M（或 N），live.json 的 running／lastDone 帶 try:true；結束時清掉 */
/* v12.8.0：試跑中的時段記在 localStorage（star12-try：{slot,date,key}），App 被系統關掉重開、重新登入後自動回到這個試跑 */
function tryMark(v){ try{ if(v)localStorage.setItem(TRY_KEY,JSON.stringify(v)); else localStorage.removeItem(TRY_KEY); }catch(e){} }
function tryShow(v){ UI.try={slot:v.slot,date:v.date,key:v.key}; UI.tryPick=false; UI.fkey=v.key; UI.fwhere='today'; $('trybar').hidden=false; document.body.classList.add('trying'); goTab('today'); renderReg(); }
function tryEnter(slot){ var today=nowTP().date, key='try|'+today+'|'+slot, d=fdGet(key);
  if(!d||d.sys!==12)d=ndFromStar(null); var pn=slot==='M'?fdGet('try|'+addDays(today,-1)+'|N'):null; d.asWed=!!UI.tryWed||!!(pn&&pn.tryWedNext&&wd(today)!==3); d['try']=true; /* v12.12.0 前一晚試跑勾的「明早照週三」（試跑草稿還在才有） */
  if(UI.ncur)delete UI.ncur[key];
  tryMark({slot:slot,date:today,key:key}); fdSet(key,d,true); tryShow({slot:slot,date:today,key:key}); }
/* 開頁：有今天、還沒試跑送出的試跑時段就回到它（記過的步驟在草稿裡）；過了當天或已送出就不回 */
function tryResume(){ if(UI.try)return; var v=null; try{ v=JSON.parse(localStorage.getItem(TRY_KEY)||'null'); }catch(e){}
  if(!v||!v.key)return; var d=fdGet(v.key);
  if(v.date!==nowTP().date||!d||d.sys!==12||d.submitted){ tryMark(null); return; }
  UI.tryWed=!!d.asWed; tryShow(v); toast('<span class="ok">回到剛才的試跑</span>'); }
/* 離開試跑畫面（不動草稿）；結束試跑才清草稿 */
function tryLeave(){ tryMark(null); UI.try=null; UI.tryPick=false; UI.fkey=null; $('trybar').hidden=true; var cb=$('trybar').querySelector('[data-role="confirm"]'); if(cb)cb.hidden=true; document.body.classList.remove('trying'); renderReg(); }
function tryEnd(){ fdDelOnly(Object.keys(fdAll()).filter(function(k){ return /^try\|/.test(k); }));
  if(RUN.running&&RUN.running['try'])RUN.running=null; if(RUN.lastDone&&RUN.lastDone['try'])RUN.lastDone=null;
  tryLeave(); syncNow('_try'); toast('<span class="ok">已結束試跑</span><span>試跑草稿已清除</span>'); }
/* 駕駛艙上他選的下一步：今天的新制面板開著時，每 meta manager_poll_sec 秒（v12.12.0，預設 1 秒）讀 kid.json；只標出來，不會開始計時、不會記來叫。
   上一次還沒讀完就不再發（不疊在一起）；畫面從背景回到前景時馬上讀一次。他選了下一步、按了平板暫停、平板開始鈕被按或待命自動開始時響提示音（chime） */
var kidPollT=null, kidPollBusy=false;
function kidPoll(){ clearTimeout(kidPollT); kidPollT=setTimeout(kidPoll,Math.max(0.5,+ST.managerPollSec||1)*1000);
  if(kidPollBusy||!UI.fkey||!M||!window.KIDFILE||!tokenOk())return; var kp=fkParts(UI.fkey); /* 權杖失效時不讀（不在沒有手勢時跳登入視窗） */ if(kp.date!==M.today||!(kp.isTry||isNewCell(kp.date)))return;
  kidPollBusy=true;
  window.KIDFILE.read().then(function(f){ kidPollBusy=false; var d=curND(), pick=null;
    var kme=function(o){ return !!o&&o.date===kp.date&&o.slot===kp.slot&&!!o['try']===kp.isTry; };
    if(f&&kme(f.kpause)&&f.kpause.id&&!f.kpause.e)chime('kpause','k|'+f.kpause.id,+f.kpause.s||0); /* v12.12.0 他按了平板暫停 */
    if(f&&kme(f.kmove)&&+f.kmove.at>0)chime('move','m|'+f.kmove.at,+f.kmove.go||0); /* 他按了平板的開始鈕 */
    var kx={date:kp.date,slot:kp.slot,isTry:kp.isTry,d:d}, kch=!!(f&&f.kpause&&kidPauseApply(kx,d,f.kpause)), rk=runningOf(d,kp);
    if(rk&&rk.kpb&&rk.kpo===rk.kpb.id&&Date.now()>=rk.kpb.s+E.kidCapMs(ST,kp.date,rk.kpb.reason)&&kidPauseApply(kx,d,rk.kpb))kch=true; /* v12.8.2 管理室按的平板暫停：時間到自動繼續（平板沒寫 kid.json 也收） */
    if(kx.isTry||liveNow(kp.date,kp.slot)){ var sb=d.steps.filter(function(q){ return q.mv&&!q.e&&!q.st&&(!q.mv.go||q.mv.src==='auto'); })[0], km=f&&f.kmove; /* v12.11.0 搬平板：套用平板按的開始或時間到自動開始 */
      if(sb){ var au=mvAuto(sb), kgo=km&&km.date===kp.date&&km.slot===kp.slot&&!!km['try']===kp.isTry&&km.k===sb.k&&(km.rep||1)===E.repOf(sb)&&+km.at===+sb.mv.at&&+km.go>=+sb.mv.at?Math.min(+km.go,au):null;
        if(!sb.mv.go){ if(kgo){ mvApply(kx,d,sb,kgo,'kid'); kch=true; } else if(Date.now()>=au+MV_GRACE){ mvApply(kx,d,sb,au,'auto'); kch=true; chime('move','m|'+sb.mv.at,au); } }
        else if(kgo&&kgo<+sb.mv.go&&!sb.pausedAt&&!(+sb.pausedMs>0)){ mvApply(kx,d,sb,kgo,'kid'); kch=true; } } } /* 自動之後才讀到平板按的：改照平板按的 */
    d.steps.forEach(function(q){ if(q.mv&&q.mv.go&&(q.mv.src==='kid'||q.mv.src==='auto'))chime('move','m|'+q.mv.at,+q.mv.go); }); /* 另一台手機套用的開始（草稿同步過來的）也響一次 */
    if(kch)saveND(d,true);
    var pat=null; if(f&&f.pick&&f.date===kp.date&&f.slot===kp.slot&&!!f['try']===kp.isTry&&(Date.parse(f.at)||0)>(d.lastStartAt||0)&&!runningOf(d,kp)){ var fs0=findSt(d,f.pick+'|1'); if(!isRecorded(fs0,kp.slot)||(fs0.hold&&!fs0.e)){ pick=f.pick; pat=Date.parse(f.at)||null; } }
    UI.kidPickAt=pick?pat:null; /* v12.10.0 他在平板選定的時刻（選任務時間用） */
    if(pick)chime('pick','p|'+kp.date+'|'+kp.slot+'|'+(kp.isTry?1:0)+'|'+f.at+'|'+pick,pat||0); /* v12.12.0 他選了下一步 */
    var ke=null, ea=f&&f.err?Date.parse(f.errAt)||0:0; if(ea&&Date.now()-ea<15*60000)ke={msg:String(f.err),hm:new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ea))};
    var keS=ke?ke.hm+ke.msg:'', keO=UI.kidErr?UI.kidErr.hm+UI.kidErr.msg:'';
    if(pick!==(UI.kidPick||null)||keS!==keO){ UI.kidPick=pick; UI.kidErr=ke; renderReg(); } }).catch(function(){ kidPollBusy=false; }); }
kidPoll();
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ kidPollBusy=false; kidPoll(); try{ if(CH.ctx&&CH.ctx.state!=='running'&&CH.ctx.resume){ var pr=CH.ctx.resume(); if(pr&&pr.then)pr.then(chimeHead,chimeHead); } }catch(e){} chimeHead(); } }); /* v12.12.0 回到前景馬上讀一次 */
window.STAR_APP={ renderAll:function(){ renderAll(); }, ui:UI, run:RUN, get M(){ return M; }, timeEval:timeEval, parseNote:parseNote, nLines:nLines };
syncRestore().then(function(ch){ if(ch&&M)renderReg(); }).finally(function(){ tryResume(); load(); libLoad(); musLoad(); });
})();
