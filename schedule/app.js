/* 行程管理器 GitHub 版 v1.2.7（規格 v4.47；v1.2.7：日期固定預留占一條道、已過固定日的定時事件也預留；v1.2.6：規劃排程與之後幾天容量不再算晨間；v1.2.5：規劃排程替日期固定的事預留時間、之後幾天容量分上班與晨間晚上兩份、對話類照同時件數打折；v1.2.4：今天過時的自建事件與順延不下的 Claude 事件留在原時段，整個時段結束才移到待安排；v1.2.3：「開到：」選擇列換到卡片下一行靠右、頁尾顯示版號補改；v1.2.2：桌面版改成先複製開場白、再開該專案頁由本人貼上（桌面版連結帶不了專案加預填）；v1.2.1：略過提問沿用上次的同時件數；Claude 版停在 v3.91、不再同步，見規格【十九】第 2 條；v1.2.0：同時件數分上班時段與上班以外、排法上方三種提醒、重要度改判與手動標記；v1.1.x 領先處：可重疊類同一時刻最多 3 件、工作日白天只排 CTX 與 NDESS，規格 v4.36 已寫入、Claude 版未實作，2026-12-14 Anders 指示）；改版歷程見 git log 與 Drive 機制變更紀錄 */
/* 畫面與呼叫層；一般 script，載入前 window.SETTINGS、window.GAPI 與 sm.js 必須已備好 */
/* ========== 行程管理器：畫面與呼叫層 ========== */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)}, esc=SM.esc, md=SM.md, hm=SM.hm, dur=SM.fmtDur;
var S=window.SETTINGS, RT=SM.RT, LBL=SM.LBL, ADMIN_TO=S.adminGroup.name+(S.adminGroup.channel?'（'+S.adminGroup.channel+'）':''); /* 網頁版：設定試算表讀到的個人設定 */
/* 網頁版 localStorage 鍵名一律以 tools-schedule- 開頭（Claude 版的舊鍵不搬：兩個網域本來就不共用 localStorage，第一次開會像新裝置一樣重讀）；存的是日曆與會議資料快取，不存權杖 */
var CACHE_KEY='tools-schedule-v1', TIP_KEY='tools-schedule-tips-v1', WAKE_KEY='tools-schedule-wake-v1';
var wakes=(function(){ try{return JSON.parse(localStorage.getItem(WAKE_KEY)||'{}')||{}}catch(e){return {}} })();
var ALL=[], DUPN={}, NULV=[]; /* v1.96：每天被隱藏的「✓ 重複」星星提醒筆數 */
function alarmFor(d){ var prev=SM.addDays(d,-1); return ALL.filter(function(e){return e.isAlarm&&e.date===prev&&e.alarmFor&&e.alarmFor.md===SM.md(d)}); }
function wakeOpts(work){ var o=[], a=work?RT.alarmWork:RT.alarmRest, t; for(t=a[0];t<=Math.min(a[1],RT.alarmWork[1]);t+=15)o.push(t); if(!work)for(t=RT.alarmWork[1]+30;t<=a[1];t+=30)o.push(t); return o; } /* 起床選項：工作日每 15 分；非工作日到工作日上限後每 30 分（routine 分頁 alarm_work、alarm_rest） */
function wakeFor(d){ var a=alarmFor(d)[0]; if(a)return a.alarmFor.time; return wakes[d]!=null?+wakes[d]:RT.wake; }
function keepWake(d,v){ wakes[d]=v; try{ localStorage.setItem(WAKE_KEY,JSON.stringify(wakes)); }catch(e){} }
var CTX_ID=S.cal.ctx.id, ME_ID=S.cal.personal.id, FAM_ID=S.cal.family.id, NDS_ID=S.cal.ndess.id, LVP=null, LVKID=S.cal.kid.id, DASH_URL=S.urls.dashboard;
/* 網頁版不帶舊摘要對應表（舊格式事件不再新增）：舊格式事件一律當作對話連結未記錄，只留附件與查閱日曆 */
function oldConv(e){ return null; }
var mcp=null, busy=false, writing=false, asking=null, smLock=false; var PLAN='Ultra'; /* v3.86 規格 v4.28【三】第 16 條 (13)：目前方案。改方案時改這個常數（'Ultra' 或 'Max'）；'Max' 時才生效的限制見 RS.MAX */ /* v3.86：asking 已不再設定（規劃排程不呼叫 Claude），留著給沿用的判斷式 */ /* v1.85：smLock＝規劃排程進行中（問方向、等 Claude、排法未寫入），下方版面反灰不可點 */
var state={events:{},holidays:[],today:'',stampTime:''};
var EVX={}, sel=0, undo=null, model=null, drag=null, tips=loadTips(), view=null;
var LETTER=['A','B','C'];
var toastT=null, xp={}, sf='all', sc='all'; /* v1.45：sc＝待安排第二排的分類（日曆）篩選 */
/* v1.12：既定事件（不是 Claude 建的）可「本機標記完成」，只記在這個瀏覽器、不改日曆，用來清待辦與容量 */
var LD_KEY='tools-schedule-localdone-v1', ldone=(function(){ try{return JSON.parse(localStorage.getItem(LD_KEY)||'{}')||{}}catch(e){return {}} })();
function saveLd(){ try{ var cut=SM.addDays(SM.nowTaipei().slice(0,10),-60); Object.keys(ldone).forEach(function(k){ if(ldone[k]<cut)delete ldone[k]; }); localStorage.setItem(LD_KEY,JSON.stringify(ldone)); }catch(e){} }
/* v1.86：只讀日曆（公司帳號、家庭）的事件可「忽略」：收進已完成；定時事件逐筆選照扣或不計時間，預設不扣；只記在這台裝置，保留 60 天 */ var IGN_KEY='tools-schedule-ignore-v1', ign=(function(){ try{return JSON.parse(localStorage.getItem(IGN_KEY)||'{}')||{}}catch(e){return {}} })(); function saveIgn(){ try{ var cut=SM.addDays(SM.nowTaipei().slice(0,10),-60); Object.keys(ign).forEach(function(k){ if(!ign[k]||ign[k].d<cut)delete ign[k]; }); localStorage.setItem(IGN_KEY,JSON.stringify(ign)); }catch(e){} } function canIgn(e){ return !!e.ro&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.lvDone&&!e.lvRec&&!e.isStarRem; } /* v2.65：小孩日曆改唯讀後，星星提醒仍不給任何框（星星冒險規格第九章第 10 條） */ function ignTk(e){ var on=!!e.ignored, h='<label class="ldl'+(on?' on':'')+'" title="略過這件並收進已完成；只記在這台裝置，不改日曆"><input type="checkbox" class="tk ld" data-w data-ign="'+esc(e.id)+'"'+(on?' checked':'')+' aria-label="'+(on?'取消忽略：':'忽略：')+esc(e.title)+'">'+(on?'已忽略':'忽略')+'</label>'; if(on&&!e.allday)h+='<select class="igc" data-w data-igc="'+esc(e.id)+'" aria-label="這段時間要不要扣：'+esc(e.title)+'"><option value="0"'+(e.keepCount?'':' selected')+'>不計時間</option><option value="1"'+(e.keepCount?' selected':'')+'>計入時間</option></select>'; return h; } function canSelf(e){ return canLocal(e)&&!e.ro&&!e.localDone&&e.fixedWhy!=='有其他與會者'&&e.fixedWhy!=='由他人發起'&&(e.allday||e.overdue); } /* v1.26：全天或逾期的純自建事件，完成寫回日曆 */
function canLocal(e){ return !e.fmtBad&&!e.legacy&&!e.noCount&&!e.pastFixed&&!e.holiday&&e.kind!=='claude'&&!e.oldRev&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.check&&!e.done; } /* v1.10：待安排篩選（全部／逾時／逾期／今天） */ /* v1.9：卡片預設收合，xp 記住展開的卡 */

/* ---- 呼叫層：讀取可重試一次；寫入不自動重試（避免重複插行） ---- */
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
async function getMcp(){ if(!mcp)mcp=window.GAPI||null; if(!mcp)throw {code:'unavailable',message:'還沒登入 Google，連不上日曆'}; return mcp; } /* 網頁版：Calendar v3／Sheets v4 REST 轉接層，介面同 Claude 版連接器 */
/* v1.94：讀取排隊——同時最多 2 個讀取請求（掃描、星星提醒、找事件、寫入前 get_event 共用），避免一次打出 7 個被擋 */
var RQ_MAX=2, rqN=0, rqW=[];
function rqGet(){ return new Promise(function(r){ if(rqN<RQ_MAX){ rqN++; r(); } else rqW.push(r); }); }
function rqPut(){ var n=rqW.shift(); if(n)n(); else rqN--; }
function isRate(e){ return !!e&&(e.code==='rate_limited'||/429|rate.?limit|too many|頻率/i.test(String(e.message||''))); }
async function read(tool,input){ var m=await getMcp(); await rqGet();
  try{ try{ return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; }
    catch(e){ if(isRate(e)){ await sleep(4000+Math.random()*2000); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; } /* v1.94：被頻率限制擋下時等 4–6 秒再讀一次；寫入仍不自動重試（【八】第 5 條） */
      if(e&&e.retryable){ await sleep(800+Math.random()*1200); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; } throw e; } }
  finally{ rqPut(); } }
async function act(tool,input){ var m=await getMcp(); return (await m.callTool('Google Calendar',tool,input,{cache:false})).payload; }
var api={get:function(cal,id){return read('get_event',{calendarId:cal,eventId:id})},update:function(i){return act('update_event',i)},create:function(i){return act('create_event',i)},del:function(i){return act('delete_event',i)}};
function errText(e){return (e&&e.code?e.code:'unknown')+'｜'+(e&&e.message?e.message:String(e))}
function fix(e){switch(e&&e.code){
 case 'needs_reauth':return 'Google 登入已失效，請按畫面下方的「重新登入」，再按「重新讀取」。';
 case 'not_signed_in':return '還沒登入 Google，請先登入。';
 case 'not_granted':return '這個帳號沒有這本日曆或試算表的權限：確認日曆有分享給登入的帳號、登入時權限都有勾選。';
 case 'network':return '網路連不上 Google，稍後再按「重新讀取」。';
 default:return ''}}
/* v2.03：狀態列正常時不佔版面，掃描中、失敗、紅字才出現；點時間戳看全文 */ var stOpen=false, stNote=false; function stQuiet(){ var el=$('scan'), n=el.closest('.stline'), must=(stNote?/class="err"|失敗|讀不到|未能寫完/:/class="(?:st|err)"|失敗|讀不到|未能寫完/).test(el.innerHTML); n.classList.toggle('quiet',!must&&!stOpen); var b=$('stamp'); if(b)b.setAttribute('aria-expanded',(must||stOpen)?'true':'false'); } function status(html,isNote){ stNote=!!isNote; $('scan').innerHTML=html; stQuiet(); }
/* v1.6：寫入結果另外浮在畫面下方 5 秒，手機上不用捲回頂端看 */
function toastTop(t){ try{ var h=document.querySelector('header.top.pin'), b=h?h.getBoundingClientRect().bottom:0; t.style.top=Math.max(8,Math.round(b)+8)+'px'; }catch(x){} } /* v2.18：浮動訊息貼在凍結頁首下方 */
function hint(html){ var t=$('toast'); if(!t)return; toastTop(t); t.innerHTML=html; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(function(){t.hidden=true},4000); } /* v1.36：一次性提示只跳浮動訊息，不留在狀態列 */
function note(html){ status(html,true); var t=$('toast'); if(!t)return; toastTop(t); t.innerHTML=html; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(function(){t.hidden=true},5000); }

/* ---- 掃描：5 個日曆（含公司帳號，唯讀）＋假日日曆，今天到往後 6 天 ---- */
async function scanCal(cal,start,end){ var out=[],token=null,pages=0,evs;
  do{ var inp={calendarId:cal,startTime:start+'T00:00:00+08:00',endTime:end+'T00:00:00+08:00',pageSize:250,orderBy:'startTime',timeZone:'Asia/Taipei'}; if(token)inp.pageToken=token;
      var p=await read('list_events',inp); evs=(p&&p.events)||[]; out=out.concat(evs); token=(p&&p.nextPageToken)||null; pages++;
  }while(token&&evs.length&&pages<12); if(token&&evs.length){ try{ logErr('掃描','日曆讀到 '+out.length+' 筆就停了（'+start+'～'+end+'），後面的事件沒讀到'); hint('有日曆事件太多、沒讀完（'+out.length+' 筆），見最近錯誤'); }catch(_){} } return out; } /* v3.05 L16：上限由 4 頁（約 1,000 筆）放寬到 12 頁，還有下一頁時記最近錯誤，不再靜靜截斷 */
function tpeT(x){ if(!x||!x.dateTime)return x; var d=String(x.dateTime); if(/\+08:00$/.test(d))return x; var t=Date.parse(d); if(isNaN(t))return x; var y={}; for(var k in x)y[k]=x[k]; y.dateTime=new Date(t+288e5).toISOString().slice(0,19)+'+08:00'; return y; } /* v2.71：建立回應的時間是 UTC，畫面一律換成台北時間，否則剛建的定時事件顯示成 00:30–04:00、後續合併算錯 */
function slim(ev){ return {updated:ev.updated||'',location:ev.location||'',useDefaultReminders:ev.useDefaultReminders,overrideReminders:ev.overrideReminders||null,id:ev.id,summary:ev.summary,description:ev.description,colorId:ev.colorId||'',start:tpeT(ev.start),end:tpeT(ev.end),htmlLink:ev.htmlLink,transparency:ev.transparency||(ev.availability==='AVAILABILITY_FREE'?'transparent':''),attendees:(ev.attendees||[]).map(function(a){return {email:a.email,self:!!a.self,resource:!!a.resource,responseStatus:a.responseStatus||''}}),organizer:ev.organizer?{email:ev.organizer.email,self:!!ev.organizer.self}:null,recurringEventId:ev.recurringEventId||'',recurrence:ev.recurrence||null,attachments:(ev.attachments||[]).map(function(a){return {fileUrl:a.fileUrl,title:a.title}})}; }
/* ---- 漏登與結算提醒：v2.41 起照「星星冒險 規格 v1.16」第九章（提醒規則 v1.10），參考實作為星星管理室頁的 remind，照抄不另定 ---- */
var remWarn='', R_HAS=null, R_OFF=null; /* v2.67：remind 讀到的星數／免登與國定假日，給代記提醒用 */
var KID_CAL=S.cal.kid.id, STAR_URL=S.urls.star, REM_VER='v1.10（規格 v1.16）';
var R_SINCE=RT.starSince, R_DUE={M:hm(RT.starDueM),N:hm(RT.starDueN)}, R_SET_AT=hm(RT.starSettle);
var R_STAR=/^\s*([MN])\s*\+\s*(\d+)\s*$/i, R_EXEMPT=/^\s*免登\s*([MN])?\s*(.*)$/i, R_SET=/^\s*S\s*-\s*(\d+)\s*(.*)$/i, R_REM=/^\s*(✓\s*)?(重複\s*)?(補登星數|補記結算)\s+(\d{2})\/(\d{2})\s*(早|晚|週)\s*$/;
function rEvDate(ev){ var s=ev.start||{}; if(s.date)return String(s.date).slice(0,10); if(s.dateTime)return String(s.dateTime).slice(0,10); return ''; }
function rWinStart(sat,off){ var st=sat, d=SM.addDays(sat,-1); while(off[d]){ st=d; d=SM.addDays(d,-1); } return st; }
function rTpAt(ms){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':00'; }
function rText(kind,d,slot){ var url=STAR_URL+(kind==='set'?'#set':''); if(kind==='set')return md(d)+' 這週還沒記結算，請到星星管理室選兌換、儲存或延後：'+url; return S.tpl.starReminder.replace('{kid}',S.kid.name).replace('{MM/DD}',md(d)).replace('{早上|晚上}',slot==='M'?'早上':'晚上').replace('{M|N}',slot).replace('{star_url}',url); } /* v2.41：改回第九章第 5 條原文 */
function rTitle(kind,d,slot){ return (kind==='set'?'補記結算 ':'補登星數 ')+md(d)+' '+(kind==='set'?'週':slot==='M'?'早':'晚'); }
async function remind(){
  var now=SM.nowTaipei(), today=now.slice(0,10), hmNow=now.slice(11,16), from=SM.addDays(today,-6), to=SM.addDays(today,1);
  var both=await Promise.all([scanCal(KID_CAL,SM.addDays(from,-7),to),scanCal(SM.HOLIDAY_CAL,SM.addDays(today,-20),SM.addDays(today,9))]); var evs=both[0], off={}; /* 不用快取：read 一律 cache:false */
  both[1].forEach(function(h){ if(/國定假日/.test(h.description||''))off[rEvDate(h)]=1; });
  var has={}, setDays=[], rems=[];
  evs.forEach(function(ev){ var sm=String(ev.summary||''), d=rEvDate(ev), m;
    if((m=sm.match(R_STAR)))has[d+'|'+m[1].toUpperCase()]=1;
    else if((m=sm.match(R_EXEMPT))){ if(m[1])has[d+'|'+m[1].toUpperCase()]=1; else {has[d+'|M']=1;has[d+'|N']=1;} }
    else if(R_SET.test(sm))setDays.push(d);
    else if((m=sm.match(R_REM)))rems.push({id:ev.id,title:sm.replace(/^\s*✓\s*(重複\s*)?/,'').trim(),closed:!!m[1],timed:!!(ev.start&&ev.start.dateTime)}); });
  function workday(d){ var w=SM.weekday(d); return w!==0&&w!==6&&!off[d]&&d>=R_SINCE; }
  var need={}, inRange={};
  for(var d=from;d<=today;d=SM.addDays(d,1)){
    if(workday(d))['M','N'].forEach(function(sl){ var ti=rTitle('star',d,sl); inRange[ti]=1; if((d<today||hmNow>=R_DUE[sl])&&!has[d+'|'+sl])need[ti]={kind:'star',d:d,slot:sl}; });
    if(SM.weekday(d)===6&&d>=R_SINCE){ var ws=rWinStart(d,off), ti2=rTitle('set',d,''); inRange[ti2]=1; var nws=rWinStart(SM.addDays(d,7),off), done=setDays.some(function(x){return x>=ws&&x<nws}); if((d<today||hmNow>=R_SET_AT)&&!done)need[ti2]={kind:'set',d:d,slot:''}; } }
  var created=0, closed=0, dupN=0;
  for(var ti in need){ if(rems.some(function(r){return r.title===ti&&!r.closed}))continue; var n=need[ti], st=Math.ceil((Date.now()+1000)/60000)*60000; /* v2.41：已加 ✓ 的不擋新建（第九章第 6 條） */
    await act('create_event',{calendarId:KID_CAL,summary:ti,startTime:rTpAt(st),endTime:rTpAt(st+15*60000),timeZone:'Asia/Taipei',description:rText(n.kind,n.d,n.slot),availability:'AVAILABILITY_FREE',overrideReminders:[{method:'popup',minutes:0}],notificationLevel:'NONE'}); created++; }
  var gone={};
  for(var i=0;i<rems.length;i++){ var r=rems[i]; if(!r.timed||!inRange[r.title])continue; if(!r.closed&&need[r.title])continue;
    /* v2.41：補好後刪除；近 7 天內舊的「✓」「✓ 重複」（含凍結中的任務儀表板留下的）一併刪除；只刪標題完全符合的定時事件（第九章第 7 條） */
    await act('delete_event',{calendarId:KID_CAL,eventId:r.id,notificationLevel:'NONE'}); gone[r.id]=1; closed++; }
  { var again=(created?await scanCal(KID_CAL,from,to):evs).filter(function(ev){return !gone[ev.id]}), groups={};
    again.forEach(function(ev){ var sm=String(ev.summary||''), m=sm.match(R_REM); if(!m||m[1]||!(ev.start&&ev.start.dateTime))return; (groups[sm.trim()]=groups[sm.trim()]||[]).push(ev); });
    for(var g in groups){ var arr=groups[g]; if(arr.length<2)continue; arr.sort(function(a,b){var x=(a.start&&a.start.dateTime)||'',y=(b.start&&b.start.dateTime)||'';return x<y?-1:x>y?1:String(a.id)<String(b.id)?-1:1});
      for(var k=1;k<arr.length;k++){ await act('delete_event',{calendarId:KID_CAL,eventId:arr[k].id,notificationLevel:'NONE'}); dupN++; } } } /* v2.41：重複的保留最早一筆、其餘刪除（第九章第 6 條） */
  R_HAS=has; R_OFF=off;
  var open=Object.keys(need).length;
  var s0='星星提醒 '+REM_VER+'：'+(open?'待補 '+open+' 項':'沒有待補')+(created?'，新建 '+created:'')+(closed?'，刪除 '+closed:'')+''; if(dupN)remWarn='已刪除 '+dupN+' 筆重複提醒'; else remWarn=''; return s0; }
/* ---- v2.67 規格【八】第 1 條 (12)：代記星星提醒（個人日曆）。完整掃描時、在星星提醒之後執行；remind 失敗或家庭日曆讀不到時不做 ---- */
var PX_EVE=[1020,1290], PX_WIFE=new RegExp(S.kw.wifePrefix), PX_JOIN=new RegExp(S.kw.joinMark); /* 17:00–21:30 */
function pxWork(d){ var w=SM.weekday(d); return w!==0&&w!==6&&!(R_OFF&&R_OFF[d])&&d>=R_SINCE; } /* 星星格的工作日（星星冒險 規格第九章第 2 條），不看 本人 請假 */
function pxTp(dt){ var t=new Date(Date.parse(dt)+288e5).toISOString(); return {d:t.slice(0,10),m:(+t.slice(11,13))*60+(+t.slice(14,16))}; }
function pxFam(fam,d){ return (fam||[]).filter(function(ev){ var st=ev.start||{}, en=ev.end||{}; if(!st.dateTime||!en.dateTime)return false; var t=String(ev.summary||'');
    if(PX_WIFE.test(t)&&!PX_JOIN.test(t))return false; if(/^\s*（請假）/.test(t))return false; if((ev.attendees||[]).some(function(a){return a.self&&a.responseStatus==='declined'}))return false;
    var a=pxTp(st.dateTime), b=pxTp(en.dateTime); if(a.d!==d)return false; var bm=b.d>d?1440:b.m; return a.m<PX_EVE[1]&&bm>PX_EVE[0]; }); }
async function pxSync(evs,famOk,api){
  api=api||{create:function(i){return act('create_event',i)},del:function(i){return act('delete_event',i)}};
  if(!R_HAS||!famOk)return '代記提醒：略過（'+(!R_HAS?'星星紀錄讀不到':LBL.family+'日曆讀不到')+'）';
  var now=SM.nowTaipei(), today=now.slice(0,10), nm=SM.toMin(now.slice(11,16)), from=SM.addDays(today,-6), to=SM.addDays(today,6);
  var mine=(evs.personal||[]).filter(function(ev){ return ev.start&&ev.start.dateTime&&SM.PX_RE.test(String(ev.summary||'')); }), gone={}, made=0, del=0;
  var rows=mine.map(function(ev){ var t=String(ev.summary||'').trim(), m=t.match(SM.PX_RE), a=pxTp(ev.start.dateTime); return {ev:ev,t:t,d:a.d,at:ev.start.dateTime,sl:m[3]==='早'?'M':'N'}; }).filter(function(r){ return r.t===SM.pxTitle(r.d,r.sl); }); /* 標題的日期要和事件日期一致，才是本頁建的 */
  var byT={}; rows.forEach(function(r){ (byT[r.t]=byT[r.t]||[]).push(r); });
  async function kill(r){ await api.del({calendarId:ME_ID,eventId:r.ev.id,notificationLevel:'NONE'}); gone[r.ev.id]=1; del++; }
  for(var t in byT){ var arr=byT[t].sort(function(a,b){ var x=Date.parse(a.at),y=Date.parse(b.at); return x-y||(String(a.ev.id)<String(b.ev.id)?-1:1); });
    for(var k=1;k<arr.length;k++)await kill(arr[k]); /* 去重：同標題留最早一筆 */
    var r=arr[0], why='';
    if(r.d<from)why='old'; else if(R_HAS[r.d+'|'+r.sl])why='done';
    else if(r.sl==='N'&&r.d>=today&&r.d<=to&&!SM.PXKEEP_RE.test(String(r.ev.description||'').replace(/<br\s*\/?>/gi,'\n'))&&!(pxWork(r.d)&&pxFam(evs.family,r.d).length))why='nofam';
    if(why)await kill(r); }
  var keep={}; rows.forEach(function(r){ if(!gone[r.ev.id])keep[r.t]=1; });
  for(var d=today;d<=to;d=SM.addDays(d,1)){ if(!pxWork(d)||R_HAS[d+'|N'])continue; if(!pxFam(evs.family,d).length)continue; var ti=SM.pxTitle(d,'N'); if(keep[ti])continue;
    var s0=PX_EVE[0]; if(d===today&&nm>=s0){ s0=Math.ceil((Date.now()+1000)/60000)*60000; s0=SM.toMin(new Date(s0+288e5).toISOString().slice(11,16)); } /* 17:00 已過：下一分鐘建 */
    if(s0+15>1440)continue;
    var cr=await api.create(SM.buildCreate({calId:ME_ID,summary:ti,description:SM.pxDesc(d,'N'),allday:false,date:d,s:s0,e:s0+15,free:true,popup0:true}));
    made++; keep[ti]=1; if(cr&&cr.id)(evs.personal=evs.personal||[]).push(slim(cr)); }
  if(del)evs.personal=(evs.personal||[]).filter(function(ev){ return !gone[ev.id]; });
  var open=rows.filter(function(r){return !gone[r.ev.id]}).length+made;
  return '代記提醒：'+(open?open+' 筆':'沒有')+(made?'，新建 '+made:'')+(del?'，刪除 '+del:''); }
async function uzClosedRead(today){ try{ return {list:(await scanCal(ARC_CAL,today,SM.addDays(today,1))).map(slim)}; }catch(e){ return {failed:e}; } }
/* v2.76 規格【二】第 2 條：掃描讀到今天後 10 天；週五 21:00 後重置後窗口最後一天落在今天後 11 天時，多讀到那天（讀取次數不變） */
function scanEnd(today){ return SM.addDays(today,11); } /* v2.90 規格 v3.21【二】第 2 條：重置後窗口停用，不再多讀一天 */
async function scan(){
  if(busy||writing)return; busy=true; lock(true); if(!IS_PHONE)fixClose();
  var today=SM.nowTaipei().slice(0,10), end=scanEnd(today), n=0, total=SM.CALS.length+2;
  status('<span class="st">正在檢查星星提醒…</span><span>讀取 Google 日曆中。</span>');
  var rmsg=''; try{ rmsg=await remind(); }catch(eR){ rmsg='星星提醒檢查失敗：'+errText(eR); logErr('星星提醒',errText(eR)); } /* v1.31：開頁與重讀日曆的第一件事；失敗不擋掃描 */
  status('<span class="st">讀取 0/'+total+'</span><span>'+esc(rmsg)+'｜讀取 '+SM.CALS.length+' 個日曆、假日日曆與已結案（今天）。</span>');
  try{
    var past=SM.addDays(today,-30); /* v1.5：可寫日曆往前讀 30 天，抓逾期未完成的事放進今天的全天未排 */
    var first=await scanCal(SM.CALS[0].id,past,end); n++;
    var rest=await Promise.all(SM.CALS.slice(1).map(function(c){return scanCal(c.id,c.ro?today:past,end).then(function(r){n++;status('<span class="st">讀取 '+n+'/'+total+'</span>');return r},function(e){ if(c.ro)return {failed:e}; throw e; })}).concat([scanCal(SM.HOLIDAY_CAL,today,end)]));
    var clR=await uzClosedRead(today); n++; /* v2.55 規格【二】第 1 條：「已結案」只讀今天，只數棒數；讀不到不擋掃描 */
    var evs={}, warn=''; evs[SM.CALS[0].role]=first.map(slim);
    SM.CALS.slice(1).forEach(function(c,i){ var r=rest[i]; if(r&&r.failed){ warn+='｜'+esc(c.role==='company'?c.name+'帳號':c.name)+'日曆讀不到（'+esc(errText(r.failed))+'），已略過'+(c.role==='family'||c.role==='kid'?'；這天的'+esc(c.name)+'行程沒算進容量，排程前先重讀':''); logErr('掃描',c.name+'日曆讀不到：'+errText(r.failed)); evs[c.role]=[]; } /* v3.05 M17：寫出是哪個日曆讀不到，家庭、小孩另提醒容量少算 */ else evs[c.role]=r.map(slim); });
    if(clR.failed){ warn+='｜已結案讀不到，棒數可能少算'; logErr('已結案',errText(clR.failed)); }
    var famI=SM.CALS.slice(1).map(function(c){return c.role}).indexOf('family'), famOk=famI>=0&&!(rest[famI]&&rest[famI].failed), pmsg=''; try{ pmsg=await pxSync(evs,famOk); }catch(eP){ pmsg='代記提醒失敗：'+errText(eP); logErr('代記提醒',errText(eP)); } rmsg+=(pmsg?'｜'+pmsg:''); /* v2.67 規格【八】第 1 條 (12)：失敗不擋掃描 */
    state={events:evs,holidays:rest[rest.length-1].map(slim),closed:clR.failed?[]:clR.list,today:today,stampTime:SM.nowTaipei(),readAt:Date.now()}; state.fullTime=state.stampTime; /* v2.13：fullTime＝完整掃描時間（開頁門檻用）、stampTime＝最近一次讀取時間、readAt＝切回分頁重讀的間隔依據 */
    undo=null; sf='all'; sc='all'; FIND.far=null; NFX={}; await shTry(true); if(SH_FAIL)warn+='｜會議資料讀不到'+(SH?'，沿用 '+esc(shAtTxt())+' 的資料':''); save(); render(); nfxKick(); nxKick(); if(FIND.open)loadFar(); /* v3.06 規格【十八】第 2、8 條：完整掃描時讀試算表五頁；判找不到的另搜已結案 */ /* v1.90：重讀日曆連遠期一起重讀（面板開著時） */
    var dupT=DUPN[state.today]||0; warn+='｜'+esc(rmsg+(dupT?'（已隱藏重複 '+dupT+'）':''))+(remWarn?'</span><span class="err">'+esc(remWarn)+'</span><span>':''); status('<span class="ok">已更新</span><span>'+esc(state.stampTime)+'｜'+total+' 個日曆'+warn+'</span>');
  }catch(e){ logErr('掃描',errText(e)); status('<span class="err">讀取失敗：'+esc(errText(e))+(fix(e)?'｜'+esc(fix(e)):'')+'</span>'); }
  busy=false; lock(false);
  if(state.today===SM.nowTaipei().slice(0,10))autoPp();
}
/* v2.13 規格【二】第 6 條 (4)：切回分頁時輕量重讀——只讀四個可寫日曆（約 4 次），不跑星星提醒與自動順延，公司、家庭、假日沿用上次完整掃描；間隔 1 分鐘；忙碌中、規劃排程、拖曳、輸入中、換日一律略過；失敗後 5 分鐘內不再試 */
var LIGHT_MS=60000, LIGHT_BACKOFF=300000, lightBusy=false, lightFailAt=0, lightT=null;
function lightReady(){
  if(!state.today||state.today!==SM.nowTaipei().slice(0,10))return false;
  if(busy||writing||lightBusy||smLock||asking||drag||LVP||CP||PSEL||FZ||pre||(plan&&!plan.written))return false; /* v2.71：確認面板與選單確認開著時不重讀；v2.80 規格【二】第 6 條 (4)：用量超出面板開著時也不重讀 */
  var a=document.activeElement; if(a&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&!/^(checkbox|radio|button|submit)$/i.test(a.type||''))))return false;
  if(Date.now()-lightFailAt<LIGHT_BACKOFF)return false;
  return Date.now()-(state.readAt||0)>=LIGHT_MS; }
var WROTE={}, WROTE_MS=180000; /* v2.19 規格【二】第 6 條 (4)：這頁 3 分鐘內寫過的事件，切回重讀時日曆若回傳較舊版本就保留寫入結果 */
function wroteMark(upd){ var now=Date.now(); upd.forEach(function(u){ var c=SM.CALS.filter(function(c){return c.id===u.calId})[0]; if(!c)return; if(u.removed){ WROTE[u.id]={cal:c.role,at:now,del:true}; return; } var sv=slim(u.ev); WROTE[sv.id]={cal:c.role,at:now,upd:sv.updated||'',ev:sv}; }); }
function keepWrote(name,list){ var now=Date.now(), kept=0, seen={}; var out=list.filter(function(ev){ var w=WROTE[ev.id]; if(w&&w.del&&w.cal===name&&now-w.at<WROTE_MS){ kept++; return false; } return true; }).map(function(ev){ seen[ev.id]=1; var w=WROTE[ev.id]; if(!w||w.del||w.cal!==name||now-w.at>=WROTE_MS)return ev; var a=Date.parse(ev.updated||''), b=Date.parse(w.upd||''); if(isNaN(a)||isNaN(b)||a<b){ kept++; return w.ev; } return ev; });
  Object.keys(WROTE).forEach(function(id){ var w=WROTE[id]; if(w.del||w.cal!==name||now-w.at>=WROTE_MS||seen[id])return; out.push(w.ev); kept++; }); return {list:out,kept:kept}; }
async function lightRefresh(){
  lightBusy=true; busy=true; lock(true);
  try{
    var today=state.today, end=scanEnd(today), past=SM.addDays(today,-30), W=SM.CALS.filter(function(c){return !c.ro});
    var first=await scanCal(W[0].id,past,end); /* 與 scan 相同：第一個先讀，授權視窗最多跳一次 */
    var rest=await Promise.all(W.slice(1).map(function(c){return scanCal(c.id,past,end)})); var clR=await uzClosedRead(today); /* v2.55 規格【二】第 6 條 (4)：切回也讀已結案今天；讀不到沿用上次讀到的，不算重讀失敗 */
    if(today===SM.nowTaipei().slice(0,10)&&state.today===today){ /* 讀的途中換日就丟掉，沿用「請按重讀日曆」提示 */
      var kept=0; W.forEach(function(c,i){ var r=keepWrote(c.role,(i?rest[i-1]:first).map(slim)); kept+=r.kept; state.events[c.role]=r.list; });
      if(kept)logErr('切回重讀','日曆回傳較舊版本 '+kept+' 筆，已保留寫入結果'); if(clR.failed)logErr('已結案',errText(clR.failed)); else state.closed=clR.list;
      await shTry(false); /* v3.06 規格【二】第 6 條 (4)：距上次讀試算表 5 分鐘以上才重讀 */
      state.readAt=Date.now(); state.stampTime=SM.nowTaipei(); save(); render(); nfxKick();
      status('<span class="ok">已更新</span><span>'+esc(state.stampTime)+'｜切回頁面，重讀 '+W.length+' 個可寫日曆與已結案（今天）'+(clR.failed?'；已結案讀不到，沿用上次':'')+'</span>'); }
  }catch(e){ lightFailAt=Date.now(); logErr('切回重讀',errText(e)); status('<span class="err">切回頁面時重讀失敗：'+esc(errText(e))+(fix(e)?'｜'+esc(fix(e)):'')+'</span>'); }
  busy=false; lightBusy=false; lock(false); }
function lightTry(){ clearTimeout(lightT); lightT=setTimeout(function(){ if(document.visibilityState!=='hidden'&&lightReady())lightRefresh(); },500); } /* 延後 0.5 秒，避免切回頁面的第一下點擊撞上讀取 */
document.addEventListener('visibilitychange',lightTry); window.addEventListener('focus',lightTry); window.addEventListener('pageshow',lightTry);
/* v1.12：重讀日曆後，逾時的事先自動順延到同一時段的空檔（可按「復原上一步」退回）；排不下的才留在待安排 */
function autoPp(){ if(!model||busy||writing)return; var d0=model.days[0]; if(!d0||d0.date!==model.today)return;
  var list=d0.events.filter(function(e){return e.stale&&e.pp&&!e.pp.allday&&e.movable&&!e.finished&&!pastSelf(e)}); /* v3.05 H5：自建的過了時間不自動順延 */
  if(list.length)commit(list.map(ppOp),'重新讀取後自動順延 '+list.length+' 件（可按「復原上一步」退回）'); }
function save(){ try{localStorage.setItem(CACHE_KEY,JSON.stringify(state))}catch(e){} }
function load(){ try{var s=localStorage.getItem(CACHE_KEY);return s?JSON.parse(s):null}catch(e){return null} }
function loadTips(){ try{return JSON.parse(localStorage.getItem(TIP_KEY)||'{}')||{}}catch(e){return {}} }
function saveTips(){ try{ var k=Object.keys(tips); if(k.length>400)k.slice(0,k.length-400).forEach(function(x){delete tips[x]}); localStorage.setItem(TIP_KEY,JSON.stringify(tips)); }catch(e){} }
function hash(s){ var h=0; s=String(s||''); for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0} return (h>>>0).toString(36); }
function tipKey(e){ return e.id+'|'+hash(e.summary+'\n'+e.dsc.slice(0,600)); }

/* ---- 建模 ---- */
function nowMin(){ return SM.toMin(SM.nowTaipei().slice(11)); }
/* v2.23：會佔時間的定時事件（並行判定、疊在…用）；進行中事件的已開始分鐘 */
/* v3.09 規格【三】第 3 條 (13)：同一件——家庭日曆事件說明有標記行、指向同一天時間重疊的公司帳號日曆事件時，兩筆合成一張卡片；時間長的當主體，一樣長用家庭那筆 */
function sameLink(d){ d.events.forEach(function(e){ if(e.calId!==FAM_ID||e.allday||!e.sameId)return; var p=d.events.filter(function(x){return x.id===e.sameId&&x.crole==='company'&&!x.allday&&!x.isLeave&&x.date===d.date})[0];
    if(!p||!(p.s<e.e&&e.s<p.e)||p.sameHost||p.sameGuest){ e.sameBad=true; return; } var h=(e.e-e.s)>=(p.e-p.s)?e:p, g=h===e?p:e; g.sameHost=h.id; h.sameGuest=g; e.samePeer=p; p.sameFam=e; }); }
function sameCands(e){ if(!e||e.calId!==FAM_ID||e.allday||e.sameId||e.lvDone||e.finished||!model)return []; var d=model.days.filter(function(x){return x.date===e.date})[0]; if(!d)return [];
  return d.events.filter(function(x){ return x.crole==='company'&&!x.allday&&!x.isLeave&&!x.finished&&!x.sameHost&&!x.sameGuest&&x.date===e.date&&x.s<e.e&&e.s<x.e; }); }
function cntList(d,excl){ return d.events.filter(function(x){ return x!==excl&&!x.sameHost&&!x.allday&&!x.overdue&&!x.stale&&!x.holiday&&!x.isLeave&&x.date===d.date&&((!x.finished&&!x.noCount)||x.keepCount); }).map(function(x){ return {s:x.s,e:x.e,cls:x.cls,id:x.id}; }); }
function liveAge(e){ var t=Date.parse(String(e.liveAt||'').replace(' ','T')+':00+08:00'); return isNaN(t)?0:Math.max(0,Math.round((Date.now()-t)/60000)); }
function liveSince(e){ return (e.liveAt.slice(0,10)===model.today?'':md(e.liveAt.slice(0,10))+' ')+e.liveAt.slice(11); }
/* v3.37 規格 v3.81【十四】第 9 條、【十】第 9 條：等排程的顯示字樣與排程沒回來（排程時刻過 30 分仍沒有新的開始行） */
var SCHED_LATE=30;
function schedTxt(e){ var a=e.sched&&e.sched.at; return a?(a.slice(0,10)===model.today?'':md(a.slice(0,10))+' ')+a.slice(11):String(e.sched&&e.sched.raw||'').replace(/^等排程\s*/,''); }
function schedPast(e){ var a=e.sched&&e.sched.at; if(!a)return 0; var t=Date.parse(a.replace(' ','T')+':00+08:00'); return isNaN(t)?0:Math.round((Date.now()-t)/60000); }
function schedLate(e){ return !!(e.sched&&!e.done&&!e.check&&schedPast(e)>=SCHED_LATE); }
function build(){
  EVX={}; DUPN={}; NULV=[]; var today=state.today, days=[], offDays={}, ov={}, ovEv={}, nm=nowMin(), all=[];
  state.holidays.forEach(function(h){ if(/國定假日/.test(h.description||''))offDays[SM.eventDate(h).date]=h.summary||''; });
  SM.CALS.forEach(function(c){ (state.events[c.role]||[]).forEach(function(ev){ var e=SM.parseEvent(ev,c,false); if(e.isStarDup)DUPN[e.date]=(DUPN[e.date]||0)+1; if(e.nuLv)NULV.push(e); if(e.skip)return; if(canIgn(e)&&ign[e.id]){ e.finished=true; e.ignored=true; e.keepCount=!e.allday&&ign[e.id].c===1; } else if(canLocal(e)&&ldone[e.id]){ e.finished=true; e.localDone=true; } all.push(e); }); });
  state.holidays.forEach(function(ev){ var e=SM.parseEvent(ev,{id:SM.HOLIDAY_CAL,name:LBL.holiday,role:'holiday',g:'gh'},true); if(!e.skip)all.push(e); });
  var byOwn={}; all.forEach(function(e){ if(e.v2&&!e.v2rem){ (byOwn[e.owner]=byOwn[e.owner]||[]).push(e); } }); all.forEach(function(e){ if(e.v2rem&&!e.fork&&!e.liveEv){ var rs=byOwn[e.owner]||[], d=rs.filter(function(r){return r.taskDoc})[0]; e.taskDoc=d?d.taskDoc:''; } });  /* v1.87：行動提醒以 ① 歸屬對到 ② 歸屬相同的回訪事件，取 ⑤ 任務文件連結；同歸屬多筆取任一筆 */
  ALL=all; OFFD=offDays; OVD=ov; WCL=((state&&state.closed)||[]).map(function(ev){ try{ return SM.parseEvent(ev,{id:ARC_CAL,name:LBL.archive,role:'archive',g:'gh'},false); }catch(_){ return null; } }).filter(Boolean); WAITL=[]; all.forEach(function(e){ e.wt=undefined; }); all.forEach(function(e){ var w=wtOf(e); if(!w)return; if(w.k==='open'){ if(!e.live&&!e.finished&&e.date<=today)e.openNow=true; } /* v3.18：日期在今天以後的可開事件留在原日期（規格【十八】第 5 條，維修行程管理器 11/30-5） */ else { e.waiting=true; if(w.k==='hold')e.holdW=true; WAITL.push(e); } }); try{ mtCalc(all); }catch(x){ MTG={past:[],unread:[],wrap:[],self:0}; } /* v3.06 規格【十八】第 3、5 條：等待中的收進等待區，可開的放今天待安排 */ var wsm={}; all.forEach(function(e){ if(e.isWs)wsm[e.date]=RT.wsAlt; }); SM.setWs(wsm); /* v2.33 */
  all.forEach(function(e){ if(e.allday&&(e.isMakeup||e.isLeave)&&e.crole==='ctx'){ /* v3.56 規格【三】第 2 條 (3)：整天請假與補班只認 公司日曆 */ for(var k=0;k<(e.span||1);k++){ var d=SM.addDays(e.date,k); ov[d]=e.isMakeup?'makeup':'leave'; ovEv[d]=e; } } });
  for(var i=0;i<7;i++){ var d=SM.addDays(today,i); days.push({date:d,events:[],work:SM.isWorkday(d,offDays,ov),off:offDays[d]||'',ov:ov[d]||'',ovEv:ovEv[d]||null}); }
  /* 逾期：可寫日曆上日期早於今天、沒完成沒結案、可移動或屬於 Claude 對話的事件，放進今天的全天未排 */
  all.forEach(function(e){ var c=SM.CALS.filter(function(x){return x.id===e.calId})[0];
    var last=e.allday?SM.addDays(e.date,(e.span||1)-1):e.date;
    if(last<today&&c&&!c.ro&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&(e.span||1)===1&&!e.recur&&!e.fixDate&&(e.movable||e.kind==='claude')&&!e.live&&!e.liveEv&&!e.waiting&&!e.sched){ e.overdue=true; } if(e.openNow)e.overdue=true; /* v3.06：可開的不論日期放今天待安排（借逾期的位置，標「可開」、不判逾期） */ /* v2.23：進行中不算逾期 */ /* v1.80：重複性與日期固定的事過了就過了，不列逾期 */ });
  all.forEach(function(e){ e.rule=SM.ruleInfo(e,today); EVX[e.id]=e; if(e.waiting)return; /* v3.06 規格【十八】第 3 條：等待中的不進待安排、時段欄、現在區、件數與容量 */ if(!e.overdue&&e.crole==='ctx'&&e.allday&&(e.span||1)===1&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isNoOp&&!e.isWs&&!e.isAlarm&&!e.fixDate&&!e.live&&(e.movable||e.kind==='claude')){ var dd0=days.filter(function(d){return d.date===e.date})[0], wk0=dd0&&!dd0.work?days.filter(function(d){return d.date>e.date&&d.work})[0]:null; if(wk0){ e.wkFrom=e.date; wk0.events.push(e); return; } } /* v3.84 規格【三】第 2 條 (9)：日期落在非工作日的 公司 全天事件，改顯示在它之後第一個工作日的待安排，日曆日期不動 */ if(e.overdue){ var tg=days[0]; if(!tg.work&&e.crole==='ctx'){ var wd=days.filter(function(d){return d.work})[0]; if(wd){ tg=wd; e.ovWk=wd.date; } } tg.events.push(e); return; } /* v3.83 規格【三】第 2 條 (9)：今天是非工作日時，逾期與可開的 公司 事放到下一個工作日的待安排 */ days.forEach(function(d){ var last=e.allday?SM.addDays(e.date,(e.span||1)-1):e.date; if(d.date>=e.date&&d.date<=last)d.events.push(e); }); });
  days.forEach(function(d){ var nx=SM.addDays(d.date,1); d.noChurchEv=all.filter(function(e){return e.isNoChurch&&e.date===d.date})[0]||null; d.church=SM.weekday(d.date)===0&&!d.work&&!d.noChurchEv;
    d.noOpEv=all.filter(function(e){return e.isNoOp&&e.date===d.date})[0]||null; d.op=SM.weekday(d.date)===1&&d.work&&!d.noOpEv; /* v1.6：週一 OP 到 HH:MM */
    d.opt={wake:wakeFor(d.date),sleep:sleepAt(d.date,all.filter(function(e){return e.date===nx})),sleepRule:SM.sleepFor(d.date,all.filter(function(e){return e.date===nx})),church:d.church,op:d.op,ws:SM.wsOf(d.date),buf:bufFor(d.date)}; d.slots=SM.slots(d.work,d.opt); });
  /* v1.7：逾時、沒打勾的定時事件併入今天的「待安排」，附順延建議 */
  if(days[0].date===today)SM.postpone(days[0].events,days[0].slots,days[0].work,days[0].church,nm).forEach(function(x){ x.e.stale=true; x.e.pp=x.to; });
  if(days[0].date===today)days[0].events.forEach(function(e){ if(!e.allday&&!e.overdue&&!e.finished&&!e.stale&&!e.isLeave&&e.e<=nm&&!e.live&&!e.sched&&!e.isPxRem&&(!e.movable||(e.noCount&&!e.freeRem))){ e.finished=true; e.pastFixed=true; } }); /* v1.24：今天已結束的固定行程（會議、家庭日曆等）收進該時段的「已完成」，不再一直佔著時段欄 */
  days.forEach(function(d){ d.events.sort(function(a,b){ return (a.allday?-1:a.s)-(b.allday?-1:b.s)||a.title.localeCompare(b.title); }); d.open=d.events.filter(function(e){return !e.finished&&!e.holiday&&!e.isMakeup&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.lvRec&&!(e.allday&&e.isLeave)&&e.crole!=='family'&&e.crole!=='kid'}).length; /* v3.05 甲4 規格【二】第 1 條、【三】第 1 條：日期頁籤件數不算家庭與小孩日曆 */ d.h=SM.hours(d.events,d.date,today,nm,d.opt); d.left=d.h.left; });
  all.forEach(function(e){ if(e.live){ e.liveAge=liveAge(e); e.intr=e.liveAge>=Math.max(120,(e.liveN||60)*2); } }); /* v2.23 規格【十四】第 12 條：中斷門檻 max(2 小時, 預計 × 2) */
  /* v2.38 規格【十四】第 12 條「同任務已結束」：同任務的「進行中：」事件在本事件最後一行開始行之後已結束，就不等門檻、直接標可能已中斷（只提示，不寫日曆） */
  var lvDone=all.filter(function(x){return x.liveEv&&x.finished&&x.liveEnd&&x.liveEnd.at;});
  if(lvDone.length)all.forEach(function(e){ if(!e.live||e.intr||e.liveEv||!e.v2)return;
    var nb=(e.fork?e.title.replace(/^開[：:]\s*/,''):String(e.body||'')).replace(/（凍：[^）]*）\s*$/,'').replace(/\s+$/,'').replace(/（等：[^）]*）\s*$/,'').trim(), ow=e.fork?'':String(e.owner||'').trim(), hit=null;
    lvDone.forEach(function(x){ var xn=String(x.owner||'').trim(), x1=xn.split(/[｜|]/)[0].trim(); if(x.liveEnd.at>e.liveAt&&((nb&&xn===nb)||(ow&&x1===ow))&&(!hit||x.liveEnd.at>hit.liveEnd.at))hit=x; });
    if(hit){ e.intr=true; e.intrBy={name:String(hit.owner||'').trim(),at:hit.liveEnd.at}; } });
  days.forEach(sameLink); /* v3.09 規格【十四】第 6 條：同一件合成一張卡片 */
  days.forEach(function(d){ d.cc=SM.concur(cntList(d,null)); d.events.forEach(function(e){ if(!e.allday&&e.date===d.date&&d.cc.grp[e.id])e.grp=d.cc.grp[e.id]; }); }); /* v2.23 規格【十四】第 4、6 條 */
  return {today:today,days:days};
}
/* v1.13：當天還有空檔時，從之後幾天挑可提前做的事（全天、可移動、非回訪、非等人回覆、非小孩日曆、放得進剩餘空檔） */
function offMin(day){ return day.slots.reduce(function(n,x){ return (x.fixed||x.k==='am'||x.k==='pm')?n:n+Math.max(0,SM.slotCap(day.events,x,day.date,model.today,nowMin()).left); },0); } /* v1.16：工作日的晨間＋晚上剩餘 */
function freeMin(day){ if(day.work)return Math.max(0,day.left*60)+offMin(day); /* 待安排超出工時的部分不扣晚上：工作的積壓該改到其他工作日，不是塞進晚上 */ /* v1.14：非工作日＝各時段（週日固定行程除外）剩餘空檔合計，扣掉待安排 */
  var f=day.slots.reduce(function(n,x){ return x.fixed?n:n+Math.max(0,SM.slotCap(day.events,x,day.date,model.today,nowMin()).left); },0); return f-day.h.unsched*60; }
function earlyCands(day,all){ var free=freeMin(day); if(!(free>=15))return []; var out=[], IR={'高':0,'中':1,'低':2};
  model.days.forEach(function(d){ if(d.date<=day.date)return; d.events.forEach(function(e){
    if(!e.allday||e.overdue||e.finished||!e.movable||e.holiday||(e.span||1)>1||e.isLeave||e.isMakeup||e.isNoChurch||e.isNoOp||e.isWs||e.isAlarm||e.check||noEarly(e))return; /* v1.14：回訪也可提前；v2.73 凍結中與有依賴標註的不列 */
    if(e.rule.wait||(day.work&&e.crole==='kid'&&offMin(day)<15)||(!day.work&&e.crole==='ctx'))return; /* v3.83 規格【十三】第 5 條：非工作日不提前 公司 的事 */ var m=Math.round((e.est!=null?e.est:SM.EST_GUESS)*60); if(m>free)return; if(out.some(function(x){return x.e===e}))return; out.push({e:e,m:m}); }); });
  var L=out.map(function(x){return x.e}).sort(earlyCmp(day)); return all?L:L.slice(0,3); }
function earlyCmp(day){ var IR={'高':0,'中':1,'低':2}, offOnly=!day.work||day.left*60<15; /* 只剩工時外（晚上、晨間、週末）時，非工作的事優先 */ function im(e){ var v=IR[e.rule&&e.rule.imp]; return v==null?1:v; } function mm(e){ return Math.round((e.est!=null?e.est:SM.EST_GUESS)*60); } function sc(a,b){ return a<b?-1:a>b?1:0; }
  return function(a,b){ return (offOnly?((a.crole==='ctx')-(b.crole==='ctx')):0)||(im(a)-im(b))||sc(a.date,b.date)||(mm(a)-mm(b))||sc(String(a.summary||''),String(b.summary||''))||sc(a.id,b.id); }; } /* v3.86 規格 v4.28【十三】第 18 條 (4)：同分再比標題與 id，每次排出一樣 */
/* v1.15 提醒與改時間 */
function remTxt(r){ if(!r||!r.known)return ''; return r.mode==='min'?(r.min===0?'準時提醒':'提醒 '+r.min+' 分前'):r.mode==='default'?'預設提醒':r.mode==='none'?'無提醒':'有提醒'; }
function noRem(day){ var nm=day.date===model.today?nowMin():-1; return day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&e.movable&&!e.finished&&!e.live&&e.s>nm&&e.rem&&e.rem.known&&e.rem.mode==='none'}); }
function rtRow(e,day){ var id=esc(e.id), nm=day.date===model.today?SM.ceil5(nowMin()):SM.wsOf(day.date), s0=e.allday||e.overdue?Math.min(Math.max(nm,360),1380):e.s, d0=e.allday?Math.round((e.est!=null?e.est:SM.EST_GUESS)*60):e.dur;
  var durs=[15,30,45,60,90,120,180,240]; if(e.allday)SM.EST_OPTS.forEach(function(h){ var m=Math.round(h*60); if(durs.indexOf(m)<0)durs.push(m); }); /* v3.78：全天事件的長度即預計工時，選項含全部預計工時值 */ if(durs.indexOf(d0)<0){durs.push(d0);} durs.sort(function(a,b){return a-b});
  var cur=remTxt(e.rem)||'未知', ro=(e.allday?[]:[['','維持'+(cur==='未知'?'':'（'+cur.replace(/^提醒\s*|提醒$/g,'')+'）')]] /* v3.77：「維持（提醒 10 分前）」縮成「維持（10 分前）」，只改顯示字 */).concat([['none','不提醒'],['0','準時'],['5','5 分前'],['10','10 分前'],['15','15 分前'],['30','30 分前']]);
  var opts=[]; for(var t=360;t<=1380;t+=15)opts.push(t); if(opts.indexOf(s0)<0){opts.push(s0);opts.sort(function(a,b){return a-b});} /* v1.21：改用 24 小時制選單，手機的時間輸入會顯示成 1:30 看不出上下午 */
  return '<div class="rt"><label>開始 <select class="mini" data-w data-tt="'+id+'">'+opts.map(function(t){return '<option value="'+hm(t)+'"'+(t===s0?' selected':'')+'>'+hm(t)+'</option>'}).join('')+'</select></label><label>長度 <select class="mini" data-w data-tdur="'+id+'">'+durs.map(function(m){return '<option value="'+m+'"'+(m===d0?' selected':'')+'>'+dur(m)+'</option>'+(m===d0&&e.allday&&e.est==null&&e.movable&&!e.finished?'<option value="'+m+'!">'+dur(m)+'（確認）</option>':''); /* v3.78：預計工時未設時，另給「30 分（確認）」把暫估定下來 */}).join('')+'</select></label>'
    +'<label>提醒 <select class="mini" data-w data-trem="'+id+'">'+ro.map(function(o){return '<option value="'+o[0]+'"'+((e.allday&&o[0]==='5')?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></label><button type="button" class="mini primary" data-w data-tgo="'+id+'">'+(e.allday?'排在這個時間':'改時間')+'</button></div>'; }
function setTime(id){ var e=EVX[id], day=model.days[sel]; if(!e)return; var box=document.querySelector('.card[data-id="'+id+'"]'); if(!box)return;
  var tv=(box.querySelector('[data-tt]')||{}).value, dm=parseInt((box.querySelector('[data-tdur]')||{}).value,10), rv=(box.querySelector('[data-trem]')||{}).value;
  if(!tv||!dm){ note('<span class="err">請填開始時間與長度</span>'); return; }
  var s=SM.toMin(tv), en=s+dm, rem=rv===''?undefined:rv==='none'?'none':+rv;
  if(en>1440){ note('<span class="err">結束時間超過午夜，請縮短或改到隔天</span>'); return; }
  var same=!e.allday&&!e.overdue&&e.date===day.date&&e.s===s&&e.e===en, ops;
  if(same){ if(rem===undefined){ note('<span class="st">時間和提醒都沒變</span>'); return; } ops=[{type:'rem',calId:e.calId,id:e.id,ev:e,rem:rem}]; }
  else ops=[{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:s,e:en},rem:rem}];
  var clash=day.events.filter(function(x){return x!==e&&!x.allday&&!x.overdue&&!x.stale&&((!x.finished&&!x.noCount)||x.keepCount)&&!x.holiday&&!x.isLeave&&x.s<en&&x.e>s}).map(function(x){return x.summary});
  commit(ops,(same?'改提醒':'改時間到 '+hm(s)+'–'+hm(en))+(rem!==undefined?'（'+(rem==='none'?'不提醒':rem===0?'準時提醒':'提醒 '+rem+' 分前')+'）':''),false,false,clash.length?'和「'+clash.slice(0,2).join('」「')+'」'+(clash.length>2?'等 '+clash.length+' 件':'')+'時間重疊':''); }
/* ---- v2.07 排程補漏：規格【十三】第 14 條非工作日上限 ---- */
var NW_KEY='tools-schedule-nwcap-v1', NW_DEF=2, NW_OPTS=[0,1,2,3,4,6];
function nwAll(){ try{ return JSON.parse(localStorage.getItem(NW_KEY)||'{}')||{}; }catch(x){ return {}; } }
function nwCap(date){ var v=nwAll()[date]; return v==null?NW_DEF:+v; }
/* v2.58 規格【三】第 4 條：睡前緩衝（0／30／60 分，預設 60），依日期存在這台瀏覽器 */
var BUF_KEY='tools-schedule-bedbuf-v1', BUF_DEF=60, BUF_OPTS=[0,30,60];
/* v3.27 規格【三】第 2 條 (5)：睡覺時間逐日可改（HH:MM–24:00），只存這台裝置；改回規則值就刪掉紀錄 */
var SLP_KEY='tools-schedule-sleep-v1'; function slpAll(){ try{ return JSON.parse(localStorage.getItem(SLP_KEY)||'{}')||{}; }catch(x){ return {}; } }
function sleepAt(date,nx){ var v=slpAll()[date]; return (v!=null&&+v>=1290&&+v<=1440)?+v:SM.sleepFor(date,nx); }
function slpSet(date,v,rule){ try{ var o=slpAll(), keep={}, td=(typeof model!=='undefined'&&model&&model.today)||SM.nowTaipei().slice(0,10); Object.keys(o).forEach(function(k){ if(k>=td)keep[k]=o[k]; }); if(v===rule)delete keep[date]; else keep[date]=v; localStorage.setItem(SLP_KEY,JSON.stringify(keep)); }catch(x){} }
function bufAll(){ try{ return JSON.parse(localStorage.getItem(BUF_KEY)||'{}')||{}; }catch(x){ return {}; } }
function bufFor(date){ var v=bufAll()[date]; return v==null||BUF_OPTS.indexOf(+v)<0?BUF_DEF:+v; }
function bufSet(date,m){ try{ var o=bufAll(), keep={}; Object.keys(o).forEach(function(k){ if(k>=model.today)keep[k]=o[k]; }); if(m===BUF_DEF)delete keep[date]; else keep[date]=m; localStorage.setItem(BUF_KEY,JSON.stringify(keep)); }catch(x){} }
function bufTxt(m){ return m?'睡前 '+m+' 分不碰 3C':'不留睡前緩衝'; }
function nwSet(date,h){ try{ var o=nwAll(), keep={}; Object.keys(o).forEach(function(k){ if(k>=model.today)keep[k]=o[k]; }); keep[date]=h; localStorage.setItem(NW_KEY,JSON.stringify(keep)); }catch(x){} }
function estMin(e){ return Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60); }
function dayMovMin(d){ return d.events.reduce(function(n,e){ if(e.finished||!e.movable||e.holiday||e.isLeave||e.noCount||(e.allday&&(e.span||1)>1))return n; return n+estMin(e); },0); }
function nwLeft(d){ return Math.min(nwCap(d.date)*60-dayMovMin(d),Math.round(freeMin(d))); }
function dayRemain(d){ return d.work?Math.round(d.left*60):nwLeft(d); } /* 分鐘；工作日為上班時段剩餘，非工作日依第 14 條，負數＝超量 */
/* ---- v2.57 規格【十三】第 16 條：之後幾天的容量（v3.07 起只剩時間尺）；只給其餘改期、「調整…」選單與傳給 Claude 用 ---- */
/* ---- GitHub v1.2.5 規格 v4.45【十三】第 16 條：之後幾天的容量分兩份——工作日的「上班」（上午＋下午）與「晨間晚上」，非工作日一份；對話類全天事件照同時件數打折（÷ 該段選的件數，【十】第 7 條）；當天日期固定的事先扣 ---- */
function capConv(e){ return uzScope(e); } /* 對話類＝回訪與「開：」事件；行動提醒、「進行中：」與非 Claude 事件照全額 */
function capPar(){ var p=parLast2(); return {w:Math.max(1,+p[0]||1),o:Math.max(1,+p[1]||1)}; } /* 沿用上一次選的同時件數（【十三】第 3 條 (7)） */
function capWk(e){ return e.crole==='ctx'||e.crole==='ndess'||e.crole==='company'; }
function capPool(e,d){ return (d&&d.work&&!capWk(e))?'o':'w'; } /* 'w'＝上班（非工作日整天也記在這份），'o'＝工作日的晨間晚上 */
function capF(e,d){ if(!capConv(e))return 1; var P=capPar(); return 1/((d&&d.work&&capPool(e,d)==='w')?P.w:P.o); }
function capAllMin(e,d){ return (e.est!=null?e.est:SM.EST_GUESS)*60*capF(e,d); }
function capUnion(iv){ iv=iv.slice().sort(function(a,b){return a[0]-b[0]}); var n=0,s=0,t=-1; iv.forEach(function(x){ if(t<0||x[0]>t){ if(t>s)n+=t-s; s=x[0]; t=x[1]; } else if(x[1]>t)t=x[1]; }); if(t>s)n+=t-s; return n; }
function capAllSum(d){ var o={w:0,o:0}; d.events.forEach(function(e){ if(!e.allday||(e.finished&&!e.keepCount)||e.holiday||e.isLeave||e.isMakeup||(e.noCount&&!e.keepCount)||e.isNoChurch||e.isNoOp||e.isWs||e.overdue||e.stale||(e.span||1)>1||!e.movable)return; o[capPool(e,d)]+=capAllMin(e,d); }); /* 篩選同 SM.hours 的待安排 */
  fixList(d.date).forEach(function(e){ if(e.allday&&e.date===d.date)o[capPool(e,d)]+=capAllMin(e,d); }); return o; } /* 當天的日期固定事件也扣（第 16 條 (1)） */
function capOffSlots(d){ return d.slots.filter(function(x){ return !x.fixed&&x.k!=='am'&&x.k!=='pm'&&x.k!=='morn'; }); } /* GitHub v1.2.6 規格 v4.46：晨間不算容量，工作日這份只剩晚上 */
function capOf(d){ var all=capAllSum(d), tot, left, r; /* (1) 時間尺：分鐘，無條件捨去到整分 */
  if(d.work){ tot=d.h.avail*60; left=tot-d.h.booked*60-all.w; /* 上班：總量＝上班時段；定時照時間聯集（只算上班時段內，週一 OP 照扣） */
    var S=capOffSlots(d), totO=S.reduce(function(n,x){ return n+Math.max(0,x.w[1]-x.w[0]); },0), leftO=S.reduce(function(n,x){ return n+Math.max(0,SM.slotCap(d.events,x,d.date,model.today,nowMin()).left); },0)-all.o; /* 晨間晚上：總量＝兩段長度，扣已排定時事件與個人、家庭、兒子的全天事件 */
    r={tot:Math.round(tot),left:Math.floor(left+1e-6),totO:Math.round(totO),leftO:Math.floor(leftO+1e-6)}; }
  else { var A=all.w+all.o; tot=nwCap(d.date)*60; var iv=d.events.filter(function(e){ return !e.allday&&!e.finished&&e.movable&&!e.holiday&&!e.isLeave&&!e.noCount&&e.date===d.date; }).map(function(e){return [e.s,e.e]}); var free=d.slots.reduce(function(n,x){ return (x.fixed||x.k==='morn')?n:n+Math.max(0,SM.slotCap(d.events,x,d.date,model.today,nowMin()).left); },0)-A; /* v1.2.6：晨間不算 */ left=Math.min(tot-capUnion(iv)-A,free); r={tot:Math.round(tot),left:Math.floor(left+1e-6)}; } /* 非工作日：上限只扣可移動的事，固定行程只限制實際空檔（2026-11-16 並行容量 2 執行 1A） */
  return r; }
function capToAll(e){ if(e.allday)return true; var k=SM.column(e,true); return k==='am'||k==='pm'; } /* 改天寫入時會轉全天的（同 restOps） */
function capNeed(e,d){ var o={w:0,o:0}; if(!d)return o; if(capToAll(e)){ o[capPool(e,d)]+=e.allday?capAllMin(e,d):e.dur*capF(e,d); } else if(d.work)o.o+=e.dur; else o.w+=e.dur; return o; } /* 這件改到 d 要扣的分鐘：轉全天的照日曆分份並打折；工時外的定時事件改到工作日保留原時刻，扣晨間晚上 */
function capSrc(e,d){ var o={w:0,o:0}; if(!d)return o; if(e.allday){ o[capPool(e,d)]+=capAllMin(e,d); return o; } if(!d.work||restCounted(e,d))o.w+=e.dur; else o.o+=e.dur; return o; } /* 從原日移走要還的分鐘 */
function capItemMin(e,d){ var n=capNeed(e,d||{work:true}); return n.w+n.o; }
function capTgtMin(e,d){ var n=capNeed(e,d); return n.w+n.o; }
function capFmt(m){ m=Math.floor(m); var a=Math.abs(m); return (m<0?'超 ':'')+Math.floor(a/60)+':'+('0'+a%60).slice(-2); }
function capPair(m,b){ m=Math.floor(m); return capFmt(m).replace('超 ','超'); } /* 「調整…」選單只寫時間：4:37／超1:30（v2.90 停用棒數，v3.07 刪除，v3.08 註解更正） */
function pastSelf(e){ return !!e&&!e.allday&&(e.stale||e.overdue)&&e.kind!=='claude'&&!e.oldRev&&!e.legacy&&!e.fmtBad; } /* v3.05 H5 規格【三】第 2 條 (10)(11)、【十三】第 1、2、9 條：本人 自建、已過結束時間的定時事件——不自動順延、不批次順延、不交規劃排程，留在待安排由他打勾或單件順延 */
function stripItems(day){ return day.events.filter(function(e){return (e.allday||e.overdue||e.stale)&&!e.live&&!e.holiday&&!e.isMakeup&&!e.isLeave&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.lvRec&&e.crole!=='family'&&e.crole!=='kid'}); } /* v2.65 規格 v2.94【二】第 1 條：家庭與小孩日曆的事不進待安排 */

/* ---- 畫面 ---- */
/* v1.6：全天未排分「逾期」與「今天」兩組（只有今天會有逾期），組內依建議順序 */
/* v2.50 規格【三】第 2 條 (9)：待安排一件一列兩行；先列 8 件，其餘按「再顯示 N 件」 */
var stripAll={}, STRIP_LIM=8;
/* v2.59 規格【十四】第 11 條：現在區清單高度＝前 4 件實際高度（一件折成兩行也看得到 4 件），第 5 件起區塊內捲 */
function nowFit(){ try{ document.querySelectorAll('.nowl.nowall').forEach(function(u){ u.style.maxHeight=''; var l=u.children; if(l.length>4){ u.style.maxHeight=Math.ceil(l[4].getBoundingClientRect().top-u.getBoundingClientRect().top)+'px'; } }); }catch(x){} }
window.addEventListener('resize',function(){ nowFit(); });
function tailAc(e){ var a=evLinks(e).filter(function(l){ return !/data-low/.test(l)&&(/chatbtn|開任務文件/.test(l)||(/data-endp/.test(l)&&e.intr)); }), m=remMsg(e); if(m)a=[msgBtn(m)].concat(a.filter(function(l){ return !/開任務文件/.test(l); })); return a; } /* v3.10 規格【三】第 2 條 (9)、【十五】第 9 條：有訊息全文時列尾改「複製訊息」；提醒的開對話只在詳細面板 */ /* v2.58 規格【十四】第 13 條：列尾的補記結束只在可能已中斷時 */
function stripRow(e,day){ var s=view.sim[e.id]||null, rems=view.nest&&view.nest[e.id], col=e.stale?'stale':'all', sel=SSEL===e.id, drag=!!(e.movable&&!e.finished);
  var ac=tailAc(e);
  var tm=e.allday?(e.span>1?'跨 '+e.span+' 天':'全天'):hm(e.s)+'–'+e.endTime;
  var imp=(!e.finished&&!e.holiday&&e.movable)?'<span class="imp i'+IMPK[e.rule.imp]+'" title="'+esc(e.rule.why||'一般')+'">'+e.rule.imp+'</span>':'';
  var st=e.overdue?ovTxt(e):e.stale?'逾時 '+e.endTime:(s&&s.over)?'排不下':e.wkFrom?'原排 '+md(e.wkFrom)+' 週'+SM.wdName(e.wkFrom):'';
  var estT=e.allday&&!e.holiday&&e.span===1&&!e.isLeave?(e.est!=null?dur(e.est*60):'暫估 30 分'):(!e.allday?dur(e.dur):'');
  var nar=gridBucket()===0, tail='<span class="sl-c">'+esc(e.cal||'')+'</span>'+(ac.length?'<span class="sl-a">'+ac.join('')+'</span>':''); /* 規格【三】第 2 條 (9)：寬 620px 以下日曆標籤與開對話併到第二行列尾，第一行只放編號、時刻、重要度與標題 */
  var l2a=convLine(e), l2b=(rems?'<span class="st-n">＋同對話提醒 '+rems.length+'</span>':'')+(estT?'<span class="st-e">預計 '+estT+'</span>':'')+uzTagL(e), l2=l2a+(nar?'':l2b);
  var h='<div class="sl-row st2r'+(sel?' sel':'')+(saving[e.id]?' saving':'')+'" data-sr="'+esc(e.id)+'" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(drag?' draggable="true"':'')+' tabindex="0" aria-pressed="'+(sel?'true':'false')+'"><div class="st-1">'+(s&&!e.finished?'<span class="no" title="建議第 '+s.n+' 件">#'+s.n+'</span>':'')+'<span class="gt">'+tm+'</span>'+imp+'<span class="gn">'+esc(dsum(e))+(st?' <small class="gs bad">'+esc(st)+'</small>':'')+(function(){ var q=peerSt(e,(e.allday||e.overdue||e.stale)&&day&&day.date?day.date:null); return q?' <small class="gs'+(q[1]?' bad':'')+'">'+esc(q[0])+'</small>':''; })()+'</span>'+(nar?'':tail)+'</div>'+((l2||nar)?'<div class="st-2">'+l2+(nar?'<span class="st-r">'+l2b+tail+'</span>':'')+'</div>':'')+'</div>';
  if(sel&&gridBucket()===0){ var keep=xp[e.id], c; xp[e.id]=true; try{ c=card(e,col,day); }finally{ xp[e.id]=keep; } h+='<div class="spanel st-open">'+c+'</div>'; } /* 620px 以下：該列下方展開 */ else if(sel&&gridBucket()===1)h+=slotPanel(day,{k:col,ev:e,strip:true}); /* v3.74 規格【十五】第 5 條：620–900px 也在該列正下方展開，帶面板標頭與 × */
  return h; }
function stripRows(list,day,early){ early=early||[]; /* v1.10：不再分上下多列，一列卡片＋篩選鈕；依建議順序（#），卡片上的「已過」「逾期」標記區分來源 */
  var st=list.filter(function(e){return e.stale}), od=list.filter(function(e){return e.overdue&&!e.openNow}), td=list.filter(function(e){return (!e.overdue&&!e.stale)||e.openNow});
  var F=[['all','全部',list],['stale','逾時',st],['over','逾期',od],['today','今天',td]], Fn=F.slice(1).filter(function(f){return f[2].length}); /* v2.03：篩選併一排，0 件不顯示；只有一種就不顯示該組 */
  if(Fn.length<2||!F.some(function(f){return f[0]===sf&&f[2].length}))sf='all';
  var shown=F.filter(function(f){return f[0]===sf})[0][2];
  var sfBtn=function(f){ return '<button type="button" class="sf'+(f[0]==='stale'||f[0]==='over'?' sfw':'')+'" data-sf="'+f[0]+'" aria-pressed="'+(sf===f[0])+'">'+f[1]+' <span class="n">'+f[2].length+'</span></button>'; };
  var g1=Fn.length>1?[F[0]].concat(Fn).map(sfBtn).join(''):'';
  var CO=SM.CALS.map(function(c){return c.name}), cats=[]; list.forEach(function(e){ if(cats.indexOf(e.cal)<0)cats.push(e.cal); }); cats.sort(function(a,b){ var i=CO.indexOf(a),j=CO.indexOf(b); return (i<0?99:i)-(j<0?99:j); });
  if(sc!=='all'&&cats.indexOf(sc)<0)sc='all'; if(cats.length<2)sc='all';
  var g2=cats.length>1?['all'].concat(cats).map(function(c){ var n=c==='all'?shown.length:shown.filter(function(e){return e.cal===c}).length; if(c!=='all'&&!n&&sc!==c)return ''; return '<button type="button" class="sf" data-sc="'+esc(c)+'" aria-pressed="'+(sc===c)+'">'+(c==='all'?'全部日曆':esc(c))+' <span class="n">'+n+'</span></button>'; }).join(''):'';
  /* v2.32 規格【三】第 2 條 (11)：鈕上寫明結果，件數與 applyPp 寫入的是同一份清單（不受日曆篩選影響） */
  var ppL=st.filter(function(e){return e.movable&&e.pp&&!pastSelf(e)}), ppY=ppL.filter(function(e){return e.pp.allday}).length, ppX=ppL.length-ppY, ppH=sc!=='all'?ppL.filter(function(e){return e.cal!==sc}).length:0;
  var ppB=(sf==='all'||sf==='stale')&&ppL.length?'<button type="button" class="mini" data-w data-ppall="1" title="寫入日曆；寫錯可按「復原上一步」">已過 '+ppL.length+' 件：'+(ppX?ppX+' 件順延到同時段空檔':'')+(ppX&&ppY?'、':'')+(ppY?ppY+' 件改今天全天':'')+(ppH?'（含其他日曆 '+ppH+' 件）':'')+'</button>':'';
  var chips=(g1||g2||ppB)?'<div class="sfil" role="group" aria-label="篩選待安排">'+g1+(g1&&g2?'<span class="sfsep" aria-hidden="true"></span>':'')+g2+ppB+'</div>':'';
  if(sc!=='all')shown=shown.filter(function(e){return e.cal===sc});
  view.stripShown=shown.map(function(e){return e.id}); /* v2.22 */
  var lim=stripAll[day.date]?1e9:STRIP_LIM, vis=shown.filter(function(e,i){return i<lim||e.id===SSEL}), more=shown.length-vis.length; view.stripShown=vis.map(function(e){return e.id});
  return chips+'<div class="slist st-list">'+vis.map(function(e){return stripRow(e,day)}).join('')+'</div>'+(more>0?'<button type="button" class="fd-more" data-stmore="1">再顯示 '+more+' 件 ›</button>':''); }
function ppOp(e){ return {type:'time',calId:e.calId,id:e.id,ev:e,to:e.pp.allday?{allday:true,date:e.date}:{allday:false,date:e.date,s:e.pp.s,e:e.pp.e}}; }
function applyPp(id,lbl){ var day=model.days[sel], list=day.events.filter(function(e){return e.stale&&e.pp&&e.movable&&(id?e.id===id:!pastSelf(e))}); /* v3.05 H5：批次不動自建的，單件「順延」照給 */
  var ny=list.filter(function(e){return e.pp.allday}).length, nx=list.length-ny; /* v2.32：批次訊息分開寫順延與改全天 */
  commit(list.map(ppOp),id?''+(list[0]&&list[0].pp.allday?(lbl||'移回待安排'):'順延'):[nx?'已順延 '+nx+' 件':'',ny?'改今天全天 '+ny+' 件':''].filter(Boolean).join('、')); }

/* v2.04：現在／下一件（規格【三】第 13 條）：只看今天；定時、未完成、會佔時間的事；沒有當下的事就寫空檔，不替 本人 挑事 */
/* v3.36 規格【三】第 13 條、【十四】第 11 條：進行中的對話落在今天時段欄的哪一段；不在時段欄（前幾天開始、全天或別天）回空字串 */
function liveSlotK(e,day){ if(!day||e.date!==day.date||e.allday||e.overdue||e.stale)return ''; var k=SM.column(e,day.work,day.church); return (day.slots||[]).some(function(c){return c.k===k})?k:''; }
function nowHtml(day){ if(day.date!==model.today)return ''; var n=nowMin(), left=function(m){return m>=60?dur(m):m+' 分'};
  /* v3.36 規格【三】第 13 條、【十四】第 11、12 條：現在區只列例外（可能已中斷、超過預計、時段欄看不到的進行中對話），其餘併成一行摘要，下接下一件 */
  var ev=day.events.filter(function(e){return !e.sameHost&&!e.allday&&!e.finished&&!e.stale&&!e.overdue&&!e.noCount&&!e.isLeave&&!e.isAlarm&&!e.isEarly&&!e.holiday}).sort(function(a,b){return a.s-b.s});
  var lives=ALL.filter(function(e){return e.live&&!e.finished}).sort(function(a,b){return a.liveAt<b.liveAt?-1:a.liveAt>b.liveAt?1:0});
  var ovr=function(c){ return (c.liveAge||0)-(c.liveN||60); }, lf=function(m){return m>=60?dur(m):m+' 分'}, endB=function(c){ return '<button type="button" class="mini" data-w data-endp="'+esc(c.id)+'" title="'+esc(ENDP_TIP)+'">結束</button>'; }; /* v3.89：補記結束升級為結束 */
  var xi=[], xo=[], xs=[], ks={};
  lives.forEach(function(c){ var k=liveSlotK(c,day), o=ovr(c);
    if(c.intr)xi.push({c:c,st:'可能已中斷，'+liveSince(c)+' 開始，已 '+dur(c.liveAge)+(c.intrBy?'；同任務的「進行中：'+c.intrBy.name+'」已於 '+(c.intrBy.at.slice(0,10)===model.today?'':md(c.intrBy.at.slice(0,10))+' ')+c.intrBy.at.slice(11)+' 結束':''),bad:true,a:endB(c),o:0});
    else if(o>0)xo.push({c:c,st:'已 '+lf(Math.max(0,c.liveAge||0))+'／預計 '+lf(c.liveN||60)+'，超過 '+lf(o),bad:true,a:endB(c),o:o});
    else if(!k)xs.push({c:c,st:liveSince(c)+' 開始，已 '+lf(Math.max(0,c.liveAge||0))+'／預計 '+lf(c.liveN||60)+'，時段欄看不到',bad:false,a:endB(c),o:0});
    else ks[k]=(ks[k]||0)+1; });
  xo.sort(function(x,y){return y.o-x.o});
  var xd=ALL.filter(schedLate).map(function(c){ var ch=(c.kind==='claude'&&((c.v2&&!c.v2rem)||c.fork))?chatBtn(c.project,wtOpener(c),c):''; return {c:c,st:'排程 '+schedTxt(c)+' 沒回來，已過 '+lf(schedPast(c)),bad:true,a:endB(c)+ch,o:0}; }); /* v3.37 規格 v3.81【十四】第 9、11 條：排程沒回來接在可能已中斷之後 */
  var rows=xi.concat(xd,xo,xs), nLive=lives.length-xi.length-xo.length-xs.length;
  var wts=ev.filter(function(e){return !e.live&&e.s<=n&&e.s+e.dur>n}); wts.forEach(function(e){ var k=SM.column(e,day.work,day.church); ks[k]=(ks[k]||0); });
  var nxt=ev.filter(function(e){return !e.live&&e.s>n})[0]||null;
  var parts=[]; if(nLive)parts.push('進行中 '+nLive+' 件'); if(wts.length)parts.push('排定還沒開 '+wts.length+' 件');
  var names=(day.slots||[]).filter(function(c){return ks[c.k]!=null}).map(function(c){return c.t});
  var nxT=nxt?'下一件 '+hm(nxt.s)+'　'+esc(dn(nxt))+'（'+dur(nxt.dur)+'）':''; /* v3.63：大字一律寫下一件（挑法照舊），原本的灰字下一件拿掉；parts、names 照算不顯示 */
  var main='';
  if(parts.length)main='<p class="nsum">'+(nxT||'今天沒有其他排定的事')+'</p>';
  else if(!rows.length){ main='<p class="t">'+(nxt?'現在是空檔，'+nxT:'今天沒有其他排定的事')+'</p>'; }
  else if(nxt)main='<p class="nsum">'+nxT+'</p>';
  if(rows.length){ main+='<p class="lb">要注意 '+rows.length+' 件</p><ul class="nowl nowall">'+rows.map(function(r){ return '<li><span class="nw-t">'+esc(dn(r.c))+'</span><small'+(r.bad?' class="bad"':'')+'>'+esc(r.st)+'</small>'+r.a+'</li>'; }).join('')+'</ul>'; setTimeout(nowFit,0); }
  main+=nowMore(day,ev,nxt,n);
  return '<section class="now" aria-label="現在與下一件"><div>'+main+'</div></section>'; } /* v3.63：13px 灰字下一件刪掉 */
/* v3.66 規格【三】第 13 條：寬 900px 以上，大字下列接下來 2 件（今天沒了接明天，標日期）與今天已完成件數；窄螢幕不顯示 */
function nowMore(day,ev,nxt,n){ var ok=function(e){return !e.sameHost&&!e.allday&&!e.finished&&!e.stale&&!e.overdue&&!e.noCount&&!e.isLeave&&!e.isAlarm&&!e.isEarly&&!e.holiday&&!e.live}, up=ev.filter(function(e){return !e.live&&e.s>n&&e!==nxt}).map(function(e){return {e:e,d:''}});
  var tm=(model.days||[]).filter(function(d){return d.date>day.date})[0];
  if(up.length<2&&tm)up=up.concat(tm.events.filter(ok).sort(function(a,b){return a.s-b.s}).map(function(e){return {e:e,d:tm.date}}));
  up=up.slice(0,2); var dn0=day.events.filter(function(e){return e.finished&&!e.sameHost&&!e.overdue&&!e.stale&&!e.isLeave&&!e.isAlarm&&!e.holiday}).length;
  var h=up.length?'<p class="lb">接下來</p><ul class="nwx-l">'+up.map(function(x){ return '<li><span class="nwx-tm">'+(x.d?md(x.d)+' ':'')+hm(x.e.s)+'</span><span class="nwx-t">'+esc(dn(x.e))+'</span><small>'+esc(dur(x.e.dur)+(x.e.cal?'・'+x.e.cal:''))+'</small></li>'; }).join('')+'</ul>':'';
  return '<div class="nwx">'+h+'<p class="nwx-d">今天已完成 '+dn0+' 件</p></div>'; }
/* 規格【三】第 18 條 (4)：待辦的要處理分頁（補提醒、人資系統 補建、代記詢問、規劃排程排到一半、等待區待確認、會後收尾） */
function inboxHtml(day){ if(!model||day.date!==model.today)return []; var it=[], rw=function(k,h){ return '<div class="mt-r hot"><small class="mt-k">'+k+'</small>'+h+'</div>'; };
  dtTodo(day).forEach(function(h){ it.push(rw('要處理',h)); });
  var px=pxAsk(day); if(px)it.push(rw('星星代記',px)); var pn=pendNote(day); if(pn)it.push(rw('規劃排程',pn));
  var W=(typeof WAITL!=='undefined'&&WAITL?WAITL:[]).filter(function(e){ return e.wt&&!e.finished; }), wa=W.filter(function(e){return wtRank(e)===0}).length, wb=W.filter(function(e){return wtRank(e)===1}).length;
  if(wa||wb)it.push(rw('等待',[wa?'併入待確認 '+wa+' 件':'',wb?'找不到 '+wb+' 件':''].filter(Boolean).join('、')+' <button type="button" class="mini" data-wtaopen="1">看</button>'));
  W.filter(function(e){ return e.wt.k==='hold'&&holdDue(e); }).sort(function(a,b){ return holdDays(b)-holdDays(a); }).forEach(function(e){ it.push(rw('等候','該追了：'+esc(dsum(e))+'（等 '+esc(e.hold.who||'（未寫對象）')+'，已 '+holdDays(e)+' 天） <button type="button" class="mini" data-wtaopen="'+esc(e.id)+'">看</button>')); }); /* v3.85 規格【十八】第 12 條：追蹤日到了 */
  var mt=mtgRows(day); mt.forEach(function(h){ it.push(h); });
  return it; }
function uzRowHtml(day){ if(!model||day.date!==model.today)return ''; var fix=uzFix(); /* v3.63：所有寬度都可收合，預設收起；展開區有檢討句或換模型紅字時預設展開，手動開合後照手動（UZO） */ var o=uzlState(), L=o.L, E=o.E, hasE=!!(E&&E.n>0), warn=o.need, w=L&&L.u!=null?uzState(E?E.u:L.u):null, off=smLock||writing||uzlBusy; /* 規格【三】第 16 條、第 18 條 (3)：外層剩餘與進度差，或紅字提醒；輸入與記錄在外層；展開看量尺、上次記錄與推估 */
  var up=w&&w.u!=null?Math.max(0,Math.min(100,w.u)):null, ck=uzClock(), rv0=uzReview(w,ck), dn=rv0?uzDone(uzCycle(SM.nowTaipei())):null, rv=(rv0&&dn&&w.u<dn.u+UZ_REDO)?null:rv0, pj=(w&&w.u!=null&&w.u>=UZ_FULL)?uzProj(w.u,SM.nowTaipei()):L&&L.u!=null?uzProj(L.u,L.dt+' '+L.at):null; /* v3.55：推估已用到 95% 以上時從現在與推估值往後推（還能開幾條、幾點用完） */ /* v3.39 規格【三】第 16 條 (9)：從最後一筆紀錄往後推（不加推估棒數，第 3 輪 1A） */
  var lkd=up==null?null:uzLock(model.today,up); var n=up==null?'—':(up>UZ_FULL||(lkd&&lkd.over))?'<b class="hot">已用 '+up+'%</b>':'已用 '+up+'%', meta=[]; /* v3.40：外層寫已用，超過 95 紅字；v3.60 規格【三】第 16 條 (11) ①：超過今天停在的值也紅字 */ if(warn)meta.push('<b class="hot">該更新了</b>');
  var pace=!w?'<span class="uzp hot">先更新用量再判斷</span>':pj?'<span class="uzp'+(pj.hot?' hot':'')+'"><span class="uzrf">'+esc(pj.out)+'</span><span class="uzrs">'+esc(pj.outS)+'</span></span>':rv?'<span class="uzp hot"><span class="uzrf">'+esc(rv.full)+'</span><span class="uzrs">'+esc(rv.short)+'</span></span>':''; /* v3.40 規格【三】第 16 條 (2)：① 沒有紀錄；③ 撞線時刻或週五約到幾 %（優先）；算不出預估時才在外層寫 ② 檢討句 */
  var lk=o.L?o.L.dt+' '+o.L.at:''; if(!uzlF||(!uzlF.edit&&uzlF.k!==lk)){ uzlF=uzlPre(o); uzlF.k=lk; } var f=uzlF||{}; /* v3.40：輸入框跟著最新一筆紀錄預填，正在輸入時不換 */
  var at=''; if(L&&o.at){ at=o.at.slice(0,10)===model.today?o.at.slice(11,16):md(o.at.slice(0,10))+' '+o.at.slice(11,16); }
  var ru=L&&L.u!=null?Math.max(0,Math.min(100,L.u)):null, exP=ru==null?null:uzExp(L.dt+' '+L.at), xd=exP==null?null:Math.round(ru-exP); /* v3.53 規格【三】第 16 條 (1)(10)：量尺橫條與照理點都用最後一筆紀錄的時刻，推估只寫在說明行 */
  var wa=ru==null?null:uzWall(L.u,L.dt+' '+L.at), lkr=ru==null?null:lkd, wn=lkr&&lkr.n!=null?Math.max(0,Math.min(100,lkr.n)):null; /* v3.60 規格【三】第 16 條 (11)：量尺綠色記號＝每天鎖定的停止點（uzLock）；照目前分配（uzWall）只寫文字 */
  var bar=ru==null?'':'<div class="uzb2" role="img" aria-label="紀錄已用 '+ru+'%'+(exP!=null?'，照理 '+exP+'%':'')+(wn!=null?'，今天停在 '+wn+'%':'')+'，滿額 95、終點 100"><i style="width:'+ru+'%"></i><s></s>'+(exP!=null?'<b class="uzex" style="left:'+exP+'%"></b>':'')+(wn!=null?'<b class="uzwk" style="left:'+wn+'%"></b>':'')+'</div>'
    +'<p class="uzlg"><span><i class="kf"></i>已用 '+ru+'</span>'+(exP!=null?'<span class="ue"><i class="ke"></i>照理 '+exP+'</span>':'')+(lkr?'<span class="uw"><i class="kw"></i>'+esc(wn!=null?'今天停在 '+wn:'今天沒有額度')+'</span>':'')+'<span><i class="kz"></i>95（滿 100）</span></p>'; /* v3.54 規格【三】第 16 條 (1)：量尺 0～100、95～100 灰；條上只畫記號，數字統一寫在下一行（第 41 步第 4 輪 1B） */
  var exl=exP==null?'':'<p class="uzf-at uzex">'+esc('若要平均用到週五剛好 95%，'+at+' 該在 '+exP+'%，')+'<span class="nw">'+(xd>=UZ_AHEAD?'<b class="hot">你快了 '+xd+' 點</b>':esc(xd>=1?'你快了 '+xd+' 點':xd<=-1?'你慢了 '+(-xd)+' 點':'你剛好在這個點上'))+'</span></p>'; /* v3.54 規格【三】第 16 條 (10)：寫明比較對象，時刻一律用紀錄時刻；快了 10 點以上紅字 */
  var wll='', stS=(lkr?'<span class="uzst">'+(lkr.over?'<b class="hot">'+esc(lkr.txt)+'</b>':esc(lkr.txt))+'</span>':''); /* v3.64：今天停在改併入上次記錄那行（stS），原本獨立一行（wll）不再輸出 */ /* v3.63：「照目前分配還能用」（wa）照算不顯示｜v3.60 規格【三】第 16 條 (11)：① 今天停在哪（鎖定，超過紅字）、② 照目前分配，接在照理那行下面 */
  var form='<span class="uzf3"><input type="number" data-uzlf="u" min="0" max="100" step="1" inputmode="numeric" aria-label="本週已用百分比" placeholder="已用" value="'+esc(f.u||'')+'"'+(off?' disabled':'')+'><button type="button" class="mini'+(warn?' uzwarn':'')+'" data-uzl="rec"'+(off?' disabled':'')+(warn?' title="該更新了"':'')+'>記錄</button></span>';
  var cm=['Opus','Fable','Sonnet','其他'].filter(function(k){return o.c&&o.c[k]}).map(function(k){return k+' '+o.c[k]}), ex=[]; if(hasE)ex.push('之後 '+E.n+' 棒，推估已用 '+E.u+'%'); if(cm.length)ex.push('進行中 '+cm.join('、'));
  var head=(rv0&&!rv)?'<p class="uzdn">'+esc('本週已檢討：'+dn.name+'（'+(dn.done?'已結案':'進行中')+'）')+'</p>':rv?'<p class="uzrv"><span class="uzrv-t">'+esc(pj?'該開對話檢討了：'+pj.end:rv.full)+'</span>'+chatBtn0(PJ.usage_review,uzReviewText(rv,w,L,E,o,at))+'</p>':''; /* 2026-12-01 第 11 步 1A：檢討紅字附開對話，帶開場白 */
  var r1=[esc(at?'上次記錄 '+at+(o.age!=null?'（'+uzlAgo(o.age)+'）':''):'還沒有紀錄')].concat(meta), r2=[], fi=r1; /* v3.63：「之後 n 棒，推估已用」「進行中 Opus…」照算（ex）不顯示 */
  var sg=(stS?[stS]:[]).concat(fi.map(function(x,i){ return '<span class="nw">'+((stS||i)?'・':'')+x+'</span>'; })); /* v3.64：今天停在・上次記錄・該更新了 同一行靠右｜v3.65：分隔點放進後一段開頭，段與段之間用 <wbr> 留換行點，換行時「・」跟著下一段 */
  var foot=fix?'<div class="uzf2"><p>'+sg.join('<wbr>')+'</p></div>'
    :'<p class="uzf-at">'+sg.join('<wbr>')+'</p>'; /* v3.26：右欄固定展開時說明排成兩行、左右對齊量尺兩端；其他寬度照一行，放不下才在項與項之間換行 */ /* v3.25 規格【三】第 16 條：上次記錄、該更新了、推估與進行中同一行，放不下才換行（2026-12-01 第 11 步重做-3 4A） */
  /* v3.63：速度依據那行（pj.basis）不顯示，用量檢討開場白照用 */ /* v3.54：「要撐到週五」那行由撞牆點取代（第 41 步第 1 輪 5A）；上次記錄之後寫速度依據 */
  var dgl=uzDgLine(), uzOpen=UZO!=null?UZO:!!(rv||dgl); /* v3.63：預設收起；檢討句或換模型紅字在時預設展開 */
  return '<details class="sec uzrow'+(rv?' rv':'')+(fix?' uzfix':'')+'" data-sec="uz"'+(uzOpen?' open':'')+'><summary><span class="car"></span><h2>用量</h2><span class="n uzn">'+n+'</span>'+pace+form+'</summary><div class="sec-b">'+head+(pj&&w&&w.u!=null&&w.u>=UZ_FULL?'<p class="uzf-at uzp95 hot">'+esc(pj.out)+'</p>':'')+dgl+bar+wll+foot+'</div></details>'; }
/* v3.39 規格【三】第 16 條 (9)、【十】第 6 條：預估終點。滿額 95；起床平日 HH:MM、非工作日 HH:MM，睡覺照當天設定（sleepAt）；平日速度取最近一個完整平日，週末速度取最近一個已過完的週末，都按醒著的分鐘數算 */
var UZ_FULL=95, UZ_WAKE_W=RT.uzWakeW, UZ_WAKE_R=RT.uzWakeR;
function uzDs(m){ return new Date(m*60000).toISOString().slice(0,10); }
function uzWk(d){ try{ return SM.isWorkday(d,OFFD,OVD); }catch(_){ var w=SM.weekday(d); return w!==0&&w!==6; } }
function uzWin(d){ var b=uzlTs(d+' 00:00'), nx=SM.addDays(d,1), sl=RT.sleepDef; try{ sl=sleepAt(d,(ALL||[]).filter(function(e){return e.date===nx})); }catch(_){} return [b+(uzWk(d)?UZ_WAKE_W:UZ_WAKE_R),b+sl]; }
function uzAw(a,b){ var t=0; if(!(b>a))return 0; for(var d=SM.addDays(uzDs(a),-1);d<=uzDs(b);d=SM.addDays(d,1)){ var w=uzWin(d); t+=Math.max(0,Math.min(b,w[1])-Math.max(a,w[0])); } return t; }
function uzPts(cy){ var ev=uzLogEv(cy), out=[{t:cy+' 21:00',u:0}]; if(ev)uzPlain(ev.description).split('\n').forEach(function(l){ var m=l.match(/^\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2})｜/), u=l.match(/｜週\s*(\d+(?:\.\d+)?)%/); if(m&&u)out.push({t:m[1],u:+u[1],m:uzlTs(m[1])}); }); out[0].m=uzlTs(out[0].t); out.sort(function(a,b){return a.m-b.m}); return out; }
function uzFirstAfter(P,d){ var w=uzWin(d)[0]; return P.filter(function(p){ return p.t.slice(0,10)===d&&p.m>=w; })[0]||null; }
var UZ_WDAYS=3, UZ_CAPD=90, UZ_TODAY_MIN=120; /* v3.54 規格【三】第 16 條 (9)、【十】第 6 條：平日取幾天、撞上限門檻、今天樣本最短分鐘 */
function uzRateW(C,today,m0){ var S=[], du=0, mm=0, wl=0, tp=false;
  for(var k=1;k<=14&&S.length<UZ_WDAYS;k++){ var d=SM.addDays(today,-k); if(!uzWk(d))continue; for(var i=0;i<C.length;i++){ var P=C[i], p1=uzFirstAfter(P,d); if(!p1)continue; if(p1.u>=UZ_CAPD)break; var p2=uzFirstAfter(P,SM.addDays(d,1)); if(!p2){ var ls=P.filter(function(p){ return p.t.slice(0,10)===d&&p.m>p1.m; }); p2=ls[ls.length-1]||null; } if(!p2)continue; var w=uzWin(d), aw=uzAw(p1.m,p2.m); if(aw<(w[1]-w[0])/2||p2.u<p1.u)continue; S.push(d); du+=p2.u-p1.u; mm+=aw; if(!wl)wl=w[1]-w[0]; break; } } /* 一天＝起床後第一筆到隔天起床後第一筆（隔天在下個週期時取當天最後一筆），涵蓋當天醒著時間一半以上；當天開始時已用 UZ_CAPD 以上（撞上限）的不取 */
  if(uzWk(today)&&m0!=null){ for(var i2=0;i2<C.length;i2++){ var Q=C[i2], q1=uzFirstAfter(Q,today); if(!q1)continue; if(q1.u<UZ_CAPD){ var lq=Q.filter(function(p){ return p.t.slice(0,10)===today&&p.m>q1.m&&p.m<=m0; }), q2=lq[lq.length-1]; if(q2){ var aq=uzAw(q1.m,q2.m); if(aq>=UZ_TODAY_MIN&&q2.u>=q1.u){ tp=true; du+=q2.u-q1.u; mm+=aq; if(!wl){ var wq=uzWin(today); wl=wq[1]-wq[0]; } } } } break; } } /* 今天起床後第一筆到最後一筆的實際速度當一個樣本，量得到的一段滿 UZ_TODAY_MIN 分才算 */
  if(!(mm>0))return null; return {r:du/mm,days:S.slice().sort(),today:tp,small:S.length<UZ_WDAYS,win:wl}; } /* 合併：用量加總除以醒著分鐘數加總（依分鐘數加權）；不到 UZ_WDAYS 個完整平日標樣本少 */
function uzRateR(C,cys){ for(var i=0;i<C.length;i++){ var P=C[i], cy=cys[i], d=SM.addDays(cy,1), n=0; while(!uzWk(d)&&n<10){ d=SM.addDays(d,1); n++; } var p=uzFirstAfter(P,d)||P.filter(function(x){ return x.m>=uzWin(d)[0]; })[0]; if(!p)continue; var aw=uzAw(P[0].m,p.m); if(aw<=0)continue; var w=uzWin(SM.addDays(cy,1)); return {r:p.u/aw,from:cy,to:d,day:p.u/aw*(w[1]-w[0])}; } return null; } /* 週末＝週期起點（0%）到週末後第一個平日起床後第一筆 */
function uzProj(u0,t0){ if(u0==null||!t0)return null; var m0=uzlTs(t0), cy=uzCycle(t0), end=uzlTs(SM.addDays(cy,7)+' 21:00'), cys=[cy,SM.addDays(cy,-7)], C=cys.map(uzPts), today=uzDs(m0);
  var W=uzRateW(C,today,m0), R=uzRateR(C,cys), avg=null;
  if(!W||!R){ var aw=uzAw(C[0][0].m,m0); if(aw>=60)avg=u0/aw; } var rW=W?W.r:avg, rR=R?R.r:avg; if(rW==null||rR==null)return null;
  var segs=[], sum=0; for(var d=SM.addDays(today,-1);d<=uzDs(end);d=SM.addDays(d,1)){ var w=uzWin(d), a=Math.max(m0,w[0]), b=Math.min(end,w[1]), wk=uzWk(d); if(b>a){ var r=wk?rW:rR; segs.push({a:a,b:b,r:r}); sum+=(b-a)*r; } }
  var n=Math.round(u0+sum), hit=null, cu=u0; if(u0<UZ_FULL)for(var k=0;k<segs.length;k++){ var g=segs[k], ad=(g.b-g.a)*g.r; if(g.r>0&&cu+ad>=UZ_FULL){ hit=Math.round((g.a+(UZ_FULL-cu)/g.r)/5)*5; break; } cu+=ad; }
  var nowD=SM.nowTaipei().slice(0,10), hl=hit==null?'':(uzDs(hit)===nowD?'今天':'週'+SM.wdName(uzDs(hit)))+' '+new Date(hit*60000).toISOString().slice(11,16);
  var dayMin=W&&W.win>0?W.win:(UZ_SLP_DEF-UZ_WAKE_W), X=Math.round(rW*dayMin);
  var h100=null, hl100='', n100=Math.max(0,Math.floor((100-u0)/UZ_BAR+1e-9)); if(u0>=UZ_FULL&&u0<100){ var cu2=u0; for(var k2=0;k2<segs.length;k2++){ var g2=segs[k2], a2=(g2.b-g2.a)*g2.r; if(g2.r>0&&cu2+a2>=100){ h100=Math.round((g2.a+(100-cu2)/g2.r)/5)*5; break; } cu2+=a2; } if(h100!=null)hl100=(uzDs(h100)===nowD?'':'週'+SM.wdName(uzDs(h100))+' ')+new Date(h100*60000).toISOString().slice(11,16); } /* v3.55 規格【三】第 16 條 (2) ③：用到 95% 以上，還能開幾條（每條 UZ_BAR 點）與幾點用完，不寫分鐘 */
  var o100=u0>=100?'已用到 100%':'到 100% 大約還能開 '+n100+' 條對話（推估），'+(h100!=null?'照目前速度約 '+hl100+' 用完':'照目前速度週五 21:00 前用不完'), s100=u0>=100?'已用到 100%':'剩約 '+n100+' 條';
  var out=u0>=UZ_FULL?o100:hit!=null?'照目前速度，'+hl+' 就會到 95%':'照目前速度，週五 21:00 約到 '+n+'%，在 95 以內', outS=u0>=UZ_FULL?s100:hit!=null?hl+' 到 95%':'週五約到 '+n+'%';
  var wd=W?W.days.map(md).join('、'):'', wt=W?(wd?wd+(W.today?' 與今天':''):'今天'):'', bs='速度依據：平日'+(W?'取 '+wt+(/今天$/.test(wt)?'':' ')+'的紀錄'+(W.small?'（樣本少）':''):'暫用本週平均')+'、週末'+(R?'取 '+md(SM.addDays(R.from,1))+'–'+md(R.to)+' 的紀錄':'暫用本週平均')+'（平日每天約 '+X+'%、週末每天約 '+Math.round(rR*(R&&R.r>0?R.day/R.r:930))+'%）';
  return {n:n,hot:n>UZ_FULL||u0>=UZ_FULL,out:out,outS:outS,end:'照目前速度，週五 21:00 會到 '+n+'%',basis:bs,avg:avg!=null,small:!!(W&&W.small),hit:hit}; } /* v3.54 規格【三】第 16 條 (9)：撞線時刻、週五約到幾 %、速度依據（「要撐到週五」那行改由撞牆點取代，見 uzWall） */
var UZ_SLP_DEF=RT.sleepDef, UZ_REDO=10;
/* v3.53 規格【三】第 16 條 (10)、【十】第 6 條：照理點。本週期（週五 21:00 起 7 天）醒著的時間攤開，平日一分鐘算 1、非工作日算 UZ_REST_W，照理＝95×週期起點到 t0 的加權分鐘÷整週加權分鐘；醒著時段與平日判定同 uzWin、uzWk */
var UZ_REST_W=0.4;
function uzExp(t0){ if(!t0)return null; var m0=uzlTs(t0), cy=uzCycle(t0), c0=uzlTs(cy+' 21:00'), end=uzlTs(SM.addDays(cy,7)+' 21:00');
  function aw(a,b){ var t=0; if(!(b>a))return 0; for(var d=SM.addDays(uzDs(a),-1);d<=uzDs(b);d=SM.addDays(d,1)){ var w=uzWin(d); t+=Math.max(0,Math.min(b,w[1])-Math.max(a,w[0]))*(uzWk(d)?1:UZ_REST_W); } return t; }
  var tot=aw(c0,end); if(!(tot>0)||isNaN(m0))return null; return Math.round(UZ_FULL*aw(c0,Math.max(c0,Math.min(m0,end)))/tot); }
function uzWall(u0,t0){ if(u0==null||!t0)return null; if(u0>=UZ_FULL)return {n:null,m:0,lb:'今天',txt:'已用到 95%，沒有剩下的額度可攤'}; var m0=uzlTs(t0), cy=uzCycle(t0), end=uzlTs(SM.addDays(cy,7)+' 21:00'), tot=0, fst=null; if(isNaN(m0))return null;
  for(var d=SM.addDays(uzDs(m0),-1);d<=uzDs(end);d=SM.addDays(d,1)){ var w=uzWin(d), a=Math.max(m0,w[0]), b=Math.min(end,w[1]); if(b>a){ var x=(b-a)*(uzWk(d)?1:UZ_REST_W); tot+=x; if(!fst)fst={d:d,x:x}; } }
  if(!fst||!(tot>0))return null; var add=(UZ_FULL-u0)*fst.x/tot, nd=SM.nowTaipei().slice(0,10), lb=fst.d===nd?'今天':fst.d===SM.addDays(nd,1)?'明天':md(fst.d)+' ';
  var n=Math.round(u0+add), m=Math.round(add); return {n:n,m:m,lb:lb,txt:lb==='今天'?'照目前分配還能用 '+m+' 點':'照目前分配，'+lb+'還能用 '+m+' 點'}; } /* v3.54 規格【三】第 16 條 (11)：撞牆點。剩下的額度（95 減紀錄已用）照紀錄時刻到週五 21:00 剩下的醒著時間攤（非工作日一分鐘算 UZ_REST_W），取紀錄之後第一段醒著時間分到的份 */
/* v3.60 規格【三】第 16 條 (11) ①、【十】第 6 條：今天停在哪（每天鎖定）。底＝當天起床時刻之前本週期最後一筆（沒有就用週期起點 0%）；剩下的額度（95 減底）照起床時刻到週五 HH:MM 的醒著時間攤（非工作日權重 UZ_REST_W），今天醒著時段分到的份加底。uNow＝外層顯示的已用（含推估），用來判斷超過 */
function uzLock(d,uNow){ if(!d)return null; var w=uzWin(d), ws=w[0]; if(isNaN(ws))return null; var tws=new Date(ws*60000).toISOString().slice(0,16).replace('T',' '), cy=uzCycle(tws), end=uzlTs(SM.addDays(cy,7)+' 21:00'), P=uzPts(cy), base=0; if(uzlTs(SM.nowTaipei())>=end)return null; /* 週五 HH:MM 重置後到睡前：今天的停止點屬上一週期，不寫 */
  P.forEach(function(p){ if(p.m<ws)base=p.u; });
  if(base>=UZ_FULL)return {n:null,base:base,over:false,txt:'已用到 95%，沒有剩下的額度可攤'};
  var tot=0, fx=0; for(var d2=d;d2<=uzDs(end);d2=SM.addDays(d2,1)){ var w2=uzWin(d2), a=Math.max(ws,w2[0]), b=Math.min(end,w2[1]); if(b>a){ var x=(b-a)*(uzWk(d2)?1:UZ_REST_W); tot+=x; if(d2===d)fx=x; } }
  if(!(tot>0))return null; var n=Math.round(base+(UZ_FULL-base)*fx/tot), un=uNow==null?null:Math.round(uNow), over=un!=null&&un>n;
  return {n:n,base:base,over:over,txt:over?'今天停在 '+n+'%，已超過 '+(un-n)+' 點':'今天睡前到約 '+n+'% 就該停'+(un!=null?'，還能用 '+(n-un)+' 點':'')}; }
/* v3.55 規格【三】第 16 條 (12)：換模型提醒與降階。推估已用比現在的照理點多 1 點以上：提醒並在回訪與「開：」事件的開對話把預填第一行 Fable、Opus/高 降成 Opus/中；今天還沒有紀錄：只提醒先記一筆、不降階 */
var UZDG={k:'',all:null,v:null};
function uzDg(){ if(!model)return null; var nt=SM.nowTaipei(), L=null; try{ L=uzLast(); }catch(_){ return null; } if(!L||L.u==null)return null; var k=nt.slice(0,16)+'|'+L.dt+' '+L.at+'|'+L.u; if(UZDG.k===k&&UZDG.all===ALL)return UZDG.v; var v=null;
  if(L.dt!==nt.slice(0,10))v={nolog:true}; else { var E=null; try{ E=uzEst(L,nt); }catch(_){} var u=E?E.u:L.u, ex=uzExp(nt); if(ex!=null&&Math.round(u)>ex)v={on:true,u:Math.round(u),ex:ex,est:!!(E&&E.n>0)}; }
  UZDG={k:k,all:ALL,v:v}; return v; }
function uzDgModel(m){ var s=String(m||'').trim(); return (/^fable/i.test(s)||/^opus\s*\/\s*高/i.test(s))?'Opus/中':''; }
function uzDgApply(text){ var d=uzDg(); if(!d||!d.on||!text)return null; var ls=String(text).split('\n'), i=0; while(i<ls.length&&!ls[i].trim())i++; if(i>=ls.length)return null; var m=ls[i].match(/^(\s*建議模型[：:]\s*)(\S[^\n]*?)\s*$/); if(!m)return null; var nm=uzDgModel(m[2]); if(!nm)return null; ls[i]=m[1]+nm; return {text:ls.join('\n'),from:m[2].replace(/[（(].*$/,'').trim(),to:nm}; }
function uzDgLine(){ var d=uzDg(); if(!d)return ''; if(d.nolog)return '<p class="uzf-at uzdgl hot">今天還沒記用量，先記一筆；開對話不降階</p>'; return '<p class="uzf-at uzdgl hot">'+esc((d.est?'推估已用 ':'已用 ')+d.u+'%，超過現在照理的 '+d.ex+'%：開對話時建議模型會降成 Opus/中')+'</p>'; }
function uzDone(cy){ var c0=uzlTs(cy+' 21:00'), best=null; ['personal','ctx','ndess'].forEach(function(k){ ((state&&state.events&&state.events[k])||[]).forEach(function(x){ var raw=String(x.summary||'').trim(), t=raw.replace(/^✓\s*/,'').replace(/^(?:進行中|開)[：:]\s*/,''), m=t.match(/^用量檢討\s*(\d{2}\/\d{2})/); if(!m)return; var s0=x.start||{}, st=s0.dateTime?String(s0.dateTime).slice(0,16).replace('T',' '):s0.date?s0.date+' 00:00':''; if(!st)return; var sm=uzlTs(st); if(isNaN(sm)||sm<c0)return; if(!best||sm>best.m)best={m:sm,t:st,name:'用量檢討 '+m[1],done:/^✓/.test(raw)}; }); }); if(!best)return null; var b=0; try{ uzPts(cy).forEach(function(p){ if(p.m<=best.m)b=p.u; }); }catch(_){} best.u=b; return best; } /* v3.41 規格【三】第 16 條 (2) ②：本週期已開過用量檢討對話就收起檢討句；已用比當時多 UZ_REDO 點以上才再提醒 */
function uzReview(w,ck){ if(!w||w.u==null||!(w.u>=UZ_WARN&&ck.left>=UZ_WARN_H*60))return null; var dd=Math.floor(ck.left/1440); return {u:w.u,days:dd,left:ck.left,full:'週用量已用 '+w.u+'%，距重置 '+dd+' 天：該開對話檢討了',short:'已用 '+w.u+'%：該開對話檢討了'}; } /* 規格【三】第 16 條 (2) ②、【十】第 6 條 */
function uzReviewText(rv,w,L,E,o,at){ var ev=uzLogEv(uzCycle(SM.nowTaipei())), cm=['Opus','Fable','Sonnet','其他'].filter(function(k){return o.c&&o.c[k]}).map(function(k){return k+' '+o.c[k]});
  return ['建議模型：Opus/中','命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「用量檢討 '+md(model.today)+'」','上游：行程管理器｜回報到：無',
    '要做的一件事：檢討這週的 Claude 用量。週用量已用 '+w.u+'%'+(E&&E.n>0?'（推估）':'')+'，距重置 '+rv.days+' 天 '+Math.floor((rv.left%1440)/60)+' 時（週五 21:00），'+(function(){ var pj=L&&L.u!=null?uzProj(L.u,L.dt+' '+L.at):null; var wo=L&&L.u!=null?uzWall(L.u,L.dt+' '+L.at):null, lo=L&&L.u!=null?uzLock(model.today,w.u):null, wt=[lo?lo.txt:'',wo&&L.u<UZ_FULL?wo.txt:''].filter(Boolean).join('，'); /* v3.60：帶今天停在哪與照目前分配 */ return pj?pj.out+'，'+pj.end+(wt?'；'+wt:'')+'（'+pj.basis+'）':'預估終點算不出來（沒有可用的速度）'; })()+'。找出這週用量花在哪，決定剩下幾天怎麼調整。', /* v3.39：對照線與超前落後改成預估終點 */
    '現場（頁面自動帶入）：','最後紀錄：'+(at?at+'｜週 '+(L&&L.u!=null?L.u+'%':'—'):'還沒有紀錄')+(E&&E.n>0?'｜之後 '+E.n+' 棒，推估 '+E.u+'%':''),'進行中：'+(cm.length?cm.join('、'):'無'),
    '週用量事件：'+(ev&&ev.id?ev.id+'｜日曆 '+(SM.CALS.filter(function(c){return c.role==='personal'})[0]||{}).id:'本週期還沒有'),
    '開頭只讀：行程管理 規格（ID '+S.urls.specDoc+'）【三】第 16 條、【八】第 1 條 (10)，與上面的週用量事件；其他文件要讀之前先說為什麼。',
    '只做這件事，目標或標準不清楚先問；要改規格、頁面或 Skill 先列出等我確認；做完結案。'].join('\n'); }
var SEC={}, SLOT={}, UZO=null; /* v3.63：用量列手動開合（null＝沒點過，照預設） */ document.addEventListener('toggle',function(ev){ var d=ev.target; if(d&&d.dataset&&d.dataset.sec)SEC[d.dataset.sec]=d.open; },true);
/* v3.23 規格【三】第 18 條 (2)(4)：休假列；要處理、待安排、等待中、已完成合成「待辦」，裡面用分頁切換｜v3.27：休假列所有寬度都不放關閉鈕、整天顯示，先前的關閉紀錄不套用（第 18 條 (2)） */ 
try{ localStorage.removeItem('tools-schedule-peer-ack-v1'); }catch(_){}
function uzFix(){ try{ return !!(window.matchMedia&&matchMedia('(min-width:900px)').matches); }catch(_){ return false; } }
function midTop(day){ var a=nowHtml(day), b=peerBlock(day)+uzRowHtml(day); if(!a)return b; return '<div class="mid2"><div class="mid2-l">'+a+'</div>'+(b?'<div class="mid2-r">'+b+'</div>':'')+'</div>'; } /* v3.25 規格【三】第 18 條：寬 900px 以上現在區在左、休假與用量在右欄（2026-12-01 第 11 步重做-3 3B）；窄螢幕照順序往下排 */
function peerBlock(day){ var o=nuOn(day.date).filter(function(e){return !e.nuSelf}).sort(function(a,b){return (a.allday?-1:a.s)-(b.allday?-1:b.s)}); if(!o.length)return '';
  /* v3.23 規格【三】第 18 條 (2)：休假改成區塊列；一人時右邊寫英文名，多人寫人數；點開每人一行（名字、時段、假別同一行）｜v3.69 同一人多筆先歸組（對照表比對，表上沒有的以姓名原字串），數字改人數 */
  var en=function(e){ var t=String(e.nuName||''); var m=t.match(/[A-Za-z][A-Za-z.'-]*/); return m?m[0]:t; };
  var G=[], gi={}; o.forEach(function(e){ var p=PEERS.filter(function(p){ return p.a.some(function(a){ return peerHit(e.nuName,a); }); })[0], k=p?'P:'+p.n:'N:'+String(e.nuName||'').trim(); if(!(k in gi)){ gi[k]=G.length; G.push([]); } G[gi[k]].push(e); });
  var meta=G.length===1?esc(en(G[0][0])):G.length+' 人';
  return '<details class="sec peerrow" data-sec="pr"'+(SEC.pr?' open':'')+'><summary><span class="car"></span><h2>休假</h2><span class="n">'+G.length+'</span><span class="prm">'+meta+'</span></summary><div class="sec-b">'+G.map(function(L){ var r=nuMerge(L,day.date); return '<p class="pr-r"><span class="pr-n">'+esc(L[0].nuName)+'</span><span class="pr-t">'+r.t+'</span><span class="pr-k">'+esc(r.k)+'</span></p>'; }).join('')+'</div></details>'; }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('.uzrow>summary input,.uzrow>summary button,.peerrow>summary button'); if(t)ev.preventDefault(); else if(ev.target&&ev.target.closest){ var us=ev.target.closest('.uzrow>summary'); if(us&&us.parentNode)UZO=!us.parentNode.open; } },true); /* v3.63：寬螢幕也可收合；記下手動開合 */
var HUB_TAB='';
function hubHtml(day,stripOut,sOpen,sDone,sCnt){ var ib=inboxHtml(day)||[], ibN=ib.filter(function(h){ return h.indexOf('mt-st')<0; }).length, wt=wtaHtml(day)||{n:0,html:''}, nS=sOpen.length, nD=sDone.length;
  var tabs=[['ib','要處理',ibN],['st','待安排',nS],['wt','等待中',wt.n],['dn','已完成',nD]].filter(function(t){return t[2]||t[0]==='st'});
  var cur=tabs.filter(function(t){return t[0]===HUB_TAB})[0]; if(!cur)cur=ibN?tabs[0]:tabs.filter(function(t){return t[0]==='st'})[0]; var k=cur[0];
  var ov=sCnt(function(e){return e.overdue&&!e.openNow}), st=sCnt(function(e){return e.stale}), td=sCnt(function(e){return (!e.overdue&&!e.stale)||e.openNow});
  var meta=[]; if(ibN)meta.push('<b class="hot">要處理 '+ibN+'</b>'); if(ov)meta.push('<b class="hot">逾期 '+ov+'</b>'); if(st)meta.push('<b class="hot">逾時 '+st+'</b>'); if(td)meta.push('今天 '+td); if(wt.n)meta.push('等待 '+wt.n);
  var body=k==='ib'?ib.join(''):k==='wt'?wt.html:k==='dn'?'<div class="row">'+sDone.map(function(e){return card(e,'all',day,true)}).join('')+'</div>':(nS?stripOut:'<p class="hub-none">沒有待安排的事</p>');
  return '<details class="sec hub" data-sec="hub" data-drop="all"'+(SEC.hub?' open':'')+'><summary><span class="car"></span><h2>待辦</h2><span class="n">'+(ibN+nS)+'</span><span class="cs">'+meta.join('・')+'</span></summary><div class="sec-b"><div class="hubtabs" role="tablist">'+tabs.map(function(t){ return '<button type="button" role="tab" class="hubt" data-hub="'+t[0]+'" aria-selected="'+(t[0]===k?'true':'false')+'">'+t[1]+' '+t[2]+'</button>'; }).join('')+'</div><div class="hubp hub-'+k+'">'+body+'</div></div></details>'; }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-hub]'); if(!t)return; HUB_TAB=t.dataset.hub; SEC.hub=true; render(); });
function curSlotK(day){ var n=nowMin(), ss=(day.slots||[]).filter(function(x){return x.w[1]>x.w[0]}); for(var i=0;i<ss.length;i++){ if(n<ss[i].w[1])return ss[i].k; } return ss.length?ss[ss.length-1].k:''; }
function slotShut(day,k){ var key=day.date+'|'+k; if(SLOT[key]!=null)return !SLOT[key]; if(!model||day.date!==model.today)return false; if(k===curSlotK(day))return false; return !(day.events||[]).some(function(e){ return e.live&&!e.finished&&liveSlotK(e,day)===k; }); } /* v3.36 規格【三】第 18 條 (5)：看今天時，有進行中對話的時段也預設展開 */
document.addEventListener('click',function(ev){ var h=ev.target&&ev.target.closest&&ev.target.closest('header[data-slot]'); if(!h||ev.target.closest('button,a,select,input,label'))return; var day=view.day; if(!day)return; var k=h.dataset.slot; SLOT[day.date+'|'+k]=slotShut(day,k); render(); });
function dtPanel(day){ if(!dtOpen&&!PSEL)return ''; var td=day.date===model.today;
  return '<section class="dtp" id="dtp" aria-label="當天設定"><div class="dtp-h"><b>當天設定</b><span>'+(td?'今天 ':'')+md(day.date)+' 週'+SM.wdName(day.date)+'</span></div>'
    +dtBody(day,td)+'</section>'; } /* v3.30：今天工時移進右欄 */
function cpGroup(day){ if(!CP)return ''; var k=CP.kind; if(k==='lv'&&(CP.mode==='fill'||CP.mode==='fillall')&&day.date!==model.today)return 'todo'; if(k==='lv'||k==='lvx'||k==='mk')return 'work'; return 'op'; } /* v3.31：確認面板屬於哪一組（記錄、補記、切換路線、提前下班→加班；請假、取消請假→請假與上班；看其他天的補建→要處理） */
function dtBody(day,td){ var o={panel:true,cap:td?capBar(day,true):''}, cph=cpHtml(), lvh=lvHtml(); if(uzFix())return dayTools(day,o)+cph+lvh; o.cps=[{at:cpGroup(day),h:cph},{at:'fam',h:lvh}]; var b=dayTools(day,o); o.cps.forEach(function(q){ if(q.h&&!q.done)b+=q.h; }); return b; } /* v3.31 規格【三】第 4 條：寬 900px 以上確認面板在兩欄下方全寬；以下接在按下去那一組正下方，找不到那一組時放最後 */
function dtLockBtn(){ var b=$('btn-dt'); if(!b)return; b.disabled=!!smLock; b.title=smLock?'規劃中；今天的設定在題目頁「今天的設定」':'加班、請假、上班起點、起床睡覺、家人請假與今天工時'; } /* v3.32 規格【三】第 4 條、【十三】第 13 條：規劃排程開著時當天設定停用 */
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('#btn-dt,[data-wtaopen]'); if(!t)return;
  if(t.id==='btn-dt'){ if(t.disabled||smLock)return; dtOpen=!dtOpen; if(!dtOpen)PSEL=null; render(); if(dtOpen)window.scrollTo(0,0); return; }
  var hid=t.dataset.wtaopen; HUB_TAB='wt'; SEC.hub=true; if(hid&&hid!=='1')WTHL=hid; render(); var hr=(hid&&hid!=='1')?document.querySelector('.wt-r.hl'):null; if(hr){ try{ hr.scrollIntoView({behavior:'smooth',block:'center'}); }catch(_){ hr.scrollIntoView(); } return; } /* v3.85：該追了的「看」捲到那一行並標亮 */ var w=document.querySelector('.hub'); if(w)w.scrollIntoView({block:'start'}); }); /* 規格【三】第 18 條 (4)：「看」切到等待中分頁 */
/* v3.23 規格【三】第 4 條：當天設定與確認面板的下拉改成按鈕——時刻清單超過 8 項用「− 值 ＋」加附近整刻按鈕，其餘每個選項一顆按鈕；底下的 select 保留當資料來源，按了就設值並送出 change，沿用原本的處理 */
/* v3.25 規格【三】第 4 條：點當天設定面板外任何地方就收起（那一下不按到底下的東西）、Esc 也收起；確認面板開著或寫入中不收（2026-12-01 第 11 步重做-3 5A） */
function dtCanClose(){ if(!dtOpen||PSEL||CP||writing||smLock)return false; try{ if(lvInfo())return false; }catch(_){} return !!$('dtp'); }
document.addEventListener('click',function(ev){ if(!dtCanClose())return; var t=ev.target; if(!t||!t.closest||t.closest('#dtp,#btn-dt,.upk'))return; ev.preventDefault(); ev.stopPropagation(); dtOpen=false; render(); },true);
document.addEventListener('keydown',function(ev){ if(ev.key!=='Escape'||!dtCanClose()||document.querySelector('.upk'))return; dtOpen=false; render(); });
function chipify(){ try{ document.querySelectorAll('.dtp select, .cpp select').forEach(function(sel){ if(sel.dataset.ck)return; sel.dataset.ck='1';
    var ops=[].slice.call(sel.options).filter(function(o){ return o.value!==''||sel.options.length<3; }), isT=ops.length>8&&(ops.every(function(o){ return /^\d{1,2}:\d{2}/.test(o.text); })||ops.every(function(o){ return /^\d+ 分$/.test(o.text); })); /* v3.27：分鐘清單超過 8 項也用「− 值 ＋」，快選 15 的倍數 */
    var box=document.createElement('span'); box.className='ck'; box.setAttribute('role','group'); box.setAttribute('aria-label',sel.getAttribute('aria-label')||'');
    function set(v){ sel.value=v; sel.dispatchEvent(new Event('change',{bubbles:true})); if(document.body.contains(box))draw(); }
    function idx(){ var i=ops.findIndex(function(o){ return o.value===sel.value; }); return i<0?0:i; }
    function b(txt,on,fn,lab){ var x=document.createElement('button'); x.type='button'; x.className='ck-b'; x.textContent=txt; if(on!=null)x.setAttribute('aria-pressed',on?'true':'false'); if(lab)x.setAttribute('aria-label',lab); x.addEventListener('click',function(ev){ ev.preventDefault(); ev.stopPropagation(); fn(); }); return x; }
    function draw(){ box.innerHTML=''; var i=idx();
      if(isT){ box.appendChild(b('−',null,function(){ if(i>0)set(ops[i-1].value); },'往前一格')); var v=document.createElement('span'); v.className='ck-v'; v.textContent=ops[i].text.replace(/（.*$/,''); box.appendChild(v); box.appendChild(b('＋',null,function(){ if(i<ops.length-1)set(ops[i+1].value); },'往後一格'));
        var q=ops.map(function(o,k){return k;}).filter(function(k){ return (/:(00|15|30|45)/.test(ops[k].text)||/^(\d+) 分$/.test(ops[k].text)&&+ops[k].text.match(/^(\d+)/)[1]%15===0)&&k!==i; }).sort(function(a,c){ return Math.abs(a-i)-Math.abs(c-i); }).slice(0,4).sort(function(a,c){return a-c;});
        q.forEach(function(k){ box.appendChild(b(ops[k].text.replace(/（.*$/,''),false,function(){ set(ops[k].value); })); }); }
      else ops.forEach(function(o){ box.appendChild(b(o.text,o.value===sel.value,function(){ set(o.value); })); }); }
    draw(); sel.classList.add('ck-hide'); sel.tabIndex=-1; sel.parentNode.insertBefore(box,sel.nextSibling); }); }catch(_){} }
function render(){ RRC=null; PENDR=false; /* v2.57：每次重畫重算「調整…」選單用的其餘改期剩餘 */
  if(!state.today){ $('app').innerHTML='<div class="empty"><b>尚未讀取</b>按「重新讀取」讀取未來 7 天的行程。</div>'; return; }
  model=build(); if(sel>6)sel=0; var day=model.days[sel];
  var stale=state.today!==SM.nowTaipei().slice(0,10);
  var sim=SM.simulate(day.events,day.date,model.today,nowMin(),day.work,day.opt);
  /* 同一對話：當天有回訪事件、又有同對話的行動提醒時，提醒收進回訪卡片裡一起看 */
  var nest={}, nestedIds={};
  day.events.forEach(function(e){ if(!e.isRev||e.finished||!e.owner)return; if(day.events.filter(function(r){return r.isRev&&!r.finished&&r.owner===e.owner}).length>1)return; /* v1.87：同日同歸屬回訪兩筆以上就不收，提醒單獨成卡並標歸屬 */ var rems=day.events.filter(function(x){return x!==e&&x.kind==='claude'&&!x.isRev&&!x.fork&&!x.liveEv&&x.owner===e.owner&&!x.finished}); if(rems.length){ nest[e.id]=rems; rems.forEach(function(r){nestedIds[r.id]=e.id}); } });
  day.events.forEach(function(e){ if(e.sameHost)nestedIds[e.id]=e.sameHost; }); /* v3.09：同一件的次要那筆收進主體卡片 */
  var mv={}, mvf={}, past=day.date===model.today?nowMin():-1; day.slots.forEach(function(c){ mv[c.k]=colOcc(day,c.k).filter(function(e){return e.movable&&!e.finished&&!e.grp&&e.s>=past&&!nestedIds[e.id]}).map(function(e){return e.id}); mvf[c.k]=mvFull(day,c.k,nestedIds); });
  view={day:day,sim:sim,dates:SM.suggestDates(model.days,day.date),nest:nest,nestedIds:nestedIds,mv:mv,mvf:mvf}; view.uzP=uzDayP();
  var tabs='<div class="days" role="tablist">'+model.days.map(function(d,i){ var tag=d.ov==='leave'?'<em>請假</em>':d.ov==='makeup'?'<em class="mk">補班</em>':(d.work&&d.left<0?'<em>超排</em>':'');
    return '<button class="day'+(d.work?'':' rest')+'" role="tab" type="button" data-day="'+i+'" aria-selected="'+(i===sel)+'"><span class="dd">'+md(d.date)+'</span><span class="dw">'+(i===0?'今天':'週'+SM.wdName(d.date))+'</span><span class="dn">'+d.open+'<span class="dnu"> 件</span>'+tag+'</span></button>'; }).join('')+'</div>';
  /* 全天未排：橫列放在上面，排完就收起來（拖曳時才出現當作「移回待安排」的落點） */
  var sAll=stripItems(day).filter(function(e){return !nestedIds[e.id]}), sOpen=sAll.filter(function(e){return !e.finished}), sPend=sAll.filter(isPending), sDone=sAll.filter(function(e){return e.finished});
  sOpen.sort(function(a,b){ return ((sim[a.id]||{}).n||999)-((sim[b.id]||{}).n||999); }); /* v1.23：待安排只放還沒排的事；已標完成、待覆核的全天提醒收進「已完成」（仍標待覆核），不再留在待安排 */
  var early=earlyCands(day); view.early=early;
  var sCnt=function(f){ return sOpen.filter(f).length; }, sSum=[['逾期',sCnt(function(e){return e.overdue&&!e.openNow})],['逾時',sCnt(function(e){return e.stale})],['今天',sCnt(function(e){return (!e.overdue&&!e.stale)||e.openNow})]].filter(function(x){return x[1]}).map(function(x){return x[0]==='今天'?x[0]+' '+x[1]:'<span class="hot">'+x[0]+' '+x[1]+'</span>'}).join('・');
  var sOn=!!sOpen.length; /* v3.23 規格【三】第 18 條 (4)：待安排收進「事項」區塊，在裡面一律展開 */ /* v1.34：待安排可收成一行，專心排時段時不佔版面 */
  var strip=!sOpen.length?'<div class="folds sfw"><details class="done fold sfold" data-drop="all" data-sf="1"'+(sfOpen?' open':'')+'><summary><span class="car"></span><h2>待安排</h2><span class="n">0</span></summary></details></div>':(function(){ /* v1.55：空的待安排收成一行，拖曳時整行亮起當落點 */ var rows=sOn?stripRows(sOpen,day):'', vis=view.stripShown||[]; /* v2.22：按鈕字樣只看篩選後畫面上的卡片 */ var strip='<section class="strip'+(sOpen.length?'':' empty')+(sOn?'':' shut')+'" data-drop="all"><header>'+(sOpen.length?'<button type="button" class="stog" data-stog="1" aria-expanded="'+(sOn?'true':'false')+'"><span class="car" aria-hidden="true">'+(sOn?'▾':'▸')+'</span><h2>待安排 <span class="n">'+sOpen.length+'</span></h2></button>':'<h2>待安排 <span class="n">0</span></h2>')
    
    +'<span class="cs">'+sSum+'</span></header>'
    +rows+'</section>'; return strip; })(); /* v1.17：可提前不再常駐待安排，改由「Claude 排程建議」按需產生 */
  /* 摺疊列：全天已完成，以及沒有待辦的時段（沒東西或逾時），格式相同；拖曳時摺疊的時段也能放 */
  var smL0=!!((pre&&pre.date===day.date)||(asking&&askDay===day.date)||(plan&&plan.date===day.date&&!plan.written)); var folds=[]; if(sDone.length&&smL0)folds.push('<details class="done fold sdone"><summary><span class="car"></span><h2>已完成</h2><span class="n">'+sDone.length+'</span><span class="cs">全天的事'+pendN(sDone)+'</span></summary><div class="row">'+sDone.map(function(e){return card(e,'all',day,true)}).join('')+'</div></details>');
  var shown=[], GB=gridBucket(), SG=GB?slotItems(day,nestedIds):null, sSel=SG?SG.all.filter(function(x){return x.id===SSEL})[0]||null:null; var stSel=null; if(!sSel&&SSEL&&sOn){ var se0=sOpen.filter(function(e){return e.id===SSEL})[0]; if(se0)stSel={k:se0.stale?'stale':'all',ev:se0,strip:true}; } if(!sSel&&!stSel)SSEL=null; /* v2.50：待安排的列也能開詳細面板 */ /* v2.27 規格【十五】：620px 以上時段欄改格子 */
  day.slots.forEach(function(c){ var all=day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&!nestedIds[e.id]&&SM.column(e,day.work,day.church)===c.k});
    var open=all.filter(function(e){return !e.finished}), done=all.filter(function(e){return e.finished}); /* v2.00：待覆核的行動提醒也收進該欄「已完成」，與全天一致 */
    var counts=day.work&&(c.k==='am'||c.k==='pm'), cap=SM.slotCap(day.events,c,day.date,model.today,nowMin());
    var win=c.w[1]>c.w[0]?hm(c.w[0])+'–'+hm(c.w[1]):'今天沒有空檔';
    if(c.fixed){ shown.push('<section class="col col-church soft'+(slotShut(day,c.k)?' shut':'')+'"><header data-slot="'+c.k+'"><span class="car"></span><h2>'+c.t+'</h2><span class="n">'+open.length+'</span><span class="cs">'+win+'・不排事'+(c.note?'・'+esc(c.note):'')+'</span></header><div class="list">'+(open.length?open.map(function(e){return card(e,c.k,day)}).join(''):'<p class="none">照常去'+esc(RT.churchLabel)+'</p>')+'</div></section>'); return; }
    if(!open.length){ /* v2.03：沒有待辦的時段一律收成一行（今天與其他日子），留在原本的時間順序位置，拖曳時亮起當落點 */ shown.push('<details class="done fold slotf" data-drop="'+c.k+'"><summary><span class="car"></span><h2>'+c.t+'</h2><span class="n">0</span><span class="cs">'+win+(cap.left>0?'・剩 '+dur(cap.left):'')+(done.length?'・已完成 '+done.length+pendN(done):'')+'</span></summary>'+(done.length?'<div class="list in">'+done.map(function(e){return card(e,c.k,day,true)}).join('')+'</div>':'')+'</details>'); return; } /* v3.66 規格【三】第 2 條 (7)：沒有待辦的時段點開後，已完成照現在時段的單行清單，不橫排 */
    var pct=cap.avail?Math.min(100,cap.booked/cap.avail*100):100;
    shown.push('<section class="col col-'+c.k+(counts?'':' soft')+(slotShut(day,c.k)?' shut':'')+'" data-drop="'+c.k+'"><header data-slot="'+c.k+'" title="可用 '+dur(cap.avail)+'，已排 '+dur(cap.booked)+(counts?'':'，不計工時')+'"><span class="car"></span><h2>'+c.t+'</h2><span class="n">'+open.length+'</span><span class="cs">'+win+'・<b class="cl'+(cap.left<0?' neg':'')+'">'+(cap.left<0?'超排 ':'剩 ')+dur(Math.abs(cap.left))+'</b>'+(function(){ var cv=(day.cc?day.cc.viol:[]).filter(function(v){return v.s<c.w[1]&&v.e>c.w[0]}); return cv.length?'・'+violTxt(cv):''; })()+'</span>'
      +'<i class="cbar cb1'+(cap.left<0?' neg':'')+'"><i style="width:'+pct+'%"></i></i></header><div class="list">'
      +(SG?(function(){ var it=SG.by[c.k]||[], nc=open.filter(function(e){return e.noCount&&!e.keepCount&&!e.freeRem&&!e.isPxRem}).sort(function(a,b){return a.s-b.s});
          return (nc.length?'<p class="gnc">不佔時間：'+nc.map(function(e){return hm(e.s)+' '+esc(dsum(e))}).join('、')+'</p>':'')+(it.length?(SG.ls[c.k]?slotList(it,SG.nc[c.k]):gridHtml(it,c.w[0],c.w[1],SG.nc[c.k]||1,{slot:true})):''); })()
        :open.map(function(e){return card(e,c.k,day)}).join(''))
      +(done.length?'<details class="done"><summary>已完成 '+done.length+pendN(done)+'</summary><div class="list in">'+done.map(function(e){return card(e,c.k,day,true)}).join('')+'</div></details>':'')
      +'</div></section>'); });
  var colsIn='<div class="cols n'+Math.max(1,shown.length)+(SG?' gcols':'')+'">'+shown.join('')+'</div>'; if(GB===2&&sSel)colsIn='<div class="gwrap has-side slotw"><div class="gmain">'+colsIn+'</div><div class="gside sside">'+slotPanel(day,sSel)+'</div></div>'; /* 900px 以上面板在右側 380px；v3.74：620–900px 改由 slotList 在該列正下方展開 */
  var cols=(folds.length?'<div class="folds">'+folds.join('')+'</div>':'')+colsIn; var stripOut=strip; if(GB===2&&stSel)stripOut='<div class="gwrap has-side slotw"><div class="gmain">'+strip+'</div><div class="gside sside">'+slotPanel(day,stSel)+'</div></div>'; /* v2.50｜v3.74：620–900px 待安排改由 stripRow 在該列正下方展開 */
  smLock=!!((pre&&pre.date===day.date)||(asking&&askDay===day.date)||(plan&&plan.date===day.date&&!plan.written));
  var lk=function(h){ return smLock?'<div class="smlock" inert>'+h+'</div>':h; };
  var isTd=day.date===model.today, dtIn=!smLock&&(dtOpen||!!PSEL); /* v3.23 規格【三】第 4 條：看今天時容量列放進當天設定面板 */
  if(smLock)dtOpen=false; dtLockBtn();
  $('app').innerHTML=(stale?'<div class="warn">資料日期是 '+esc(state.today)+'，不是今天；請按「重新讀取」。</div>':'')+(smLock?(dtIn?'':cpHtml())+pendNote(day)+preHtml(day)+planHtml(day)+'<p class="smnote">規劃中，下方暫停操作；按「寫入日曆」或再按一次「規劃排程」後恢復。</p>'+lk(tabs+capBar(day,true)+stripOut+cols)
    :(dtPanel(day)+tabs+midTop(day)+hubHtml(day,stripOut,sOpen,sDone,sCnt)+(isTd?'':capBar(day,true))+(dtIn?'':cpHtml()+lvHtml())+(isTd?'':pendNote(day))+preHtml(day)+planHtml(day)+cols)); planH(); /* v3.32 規格【十三】第 13 條：規劃中題目頁與排法接在頁首下面，反灰的日期頁籤、容量列（不帶當天設定）、待安排與時段放在下方 */
  chipify(); daysStick();
  try{ var bdt=$('btn-dt'), bdg=$('dt-bd'), nb=isTd?0:dtTodo(day).length; if(bdt)bdt.setAttribute('aria-expanded',dtIn?'true':'false'); var bak=$('btn-ask'); if(bak)bak.setAttribute('aria-expanded',(pre||asking||plan)?'true':'false'); /* v3.41 規格【三】第 9 條 */ if(bdg){ bdg.hidden=!nb; bdg.textContent=nb?'•'+nb:''; } }catch(_){}
  var fd=$('find'); if(fd){ fd.classList.toggle('smlock',smLock); if(smLock)fd.setAttribute('inert',''); else fd.removeAttribute('inert'); } renderFind(); /* v1.90 */
  $('stamp').innerHTML='<span class="lg">截至 </span>'+(state.stampTime?(state.stampTime.slice(0,10)===SM.nowTaipei().slice(0,10)?state.stampTime.slice(11):state.stampTime+'（台北）'):'—');
  var ft=state.fullTime||''; $('stamp').title=(ft&&ft!==state.stampTime)?LBL.company+'、'+LBL.family+'、假日與星星提醒讀於 '+(ft.slice(0,10)===SM.nowTaipei().slice(0,10)?ft.slice(11):ft):''; /* v2.13：切回分頁只重讀可寫日曆，其餘日曆的讀取時間放在提示 */
  $('undo').hidden=!undo; if(undo)$('undo').innerHTML='復原<span class="lg">上一步（'+undo.length+' 筆）</span>'; /* 寬 620px 以下只寫「復原」（規格【三】第 9 條） */
  lock(busy||writing);
}
var IMPK={'高':'h','中':'m','低':'l'};
function durHtml(min){ min=Math.round(min); var h=Math.floor(min/60), m=min%60; return (h?h+'<small>時</small>':'')+(m||!h?(h?' ':'')+m+'<small>分</small>':''); }
/* v2.33 上班起點與請假（規格【十】第 1 條、【八】第 1 條 (2)）：一個連續時段一筆，同天可追加，自動合併，合計滿 7.5 小時換成全天「請假」 */
function lvWins(day){ var ws=SM.wsOf(day.date); return [[ws,RT.am[1]],[RT.pm[0],ws+RT.dayLen]]; }
function lvSegs(day){ return day.events.filter(function(e){ return e.isLeave&&!e.isEarly&&!e.allday&&e.date===day.date; }).sort(function(a,b){return a.s-b.s}); }
function lvMin(a,b,day){ return lvWins(day).reduce(function(n,w){ return n+Math.max(0,Math.min(b,w[1])-Math.max(a,w[0])); },0); }
function lvHr(m){ var h=m/60; return (Math.round(h*100)/100).toString(); }
function lvTimes(day){ var o=[]; lvWins(day).forEach(function(w){ for(var t=w[0];t<=w[1];t+=30)o.push(t); if(o[o.length-1]!==w[1])o.push(w[1]); }); return o; }
function wsLvCtl(day,px){ var ws=SM.wsOf(day.date), segs=lvSegs(day), h='', pv=(PSEL&&PSEL.k==='ws'&&PSEL.date===day.date)?PSEL.v:ws; /* v2.71：選單選後要按確定；請假改「請假…」面板 */
  h+='<label class="dt">上班 <select class="mini" data-w data-wssel="'+day.date+'" aria-label="這天上班起點">'+[RT.wsDef,RT.wsAlt].map(function(v){ return '<option value="'+v+'"'+(v===pv?' selected':'')+'>'+hm(v)+'–'+hm(v+RT.dayLen)+'</option>'; }).join('')+'</select></label>';
  if(pv!==ws)h+='<span class="dt cfm">改成 '+hm(pv)+' 上班（'+(pv===RT.wsAlt?LBL.ctx+' 建全天「'+SM.WS_TITLE+'」':LBL.ctx+' 刪「'+SM.WS_TITLE+'」')+'，半天時段跟著變）<button type="button" class="mini primary" data-w data-psok="1">確定</button><button type="button" class="mini" data-psx="1">取消</button></span>';
  segs.forEach(function(x){ h+='<span class="dt dtseg"><span class="dt-note">已請假 '+hm(x.s)+'–'+hm(x.e)+'（'+lvHr(lvMin(x.s,x.e,day))+' 小時）</span>'+(x.canDelete?'<button type="button" class="mini" data-w data-lvdel="'+esc(x.id)+'">取消…</button>':'')+'</span>'; });
  h+='<button type="button" class="mini" data-w data-lvopen="1">請假…</button>';
  return h; }
function lvCarry(dels,m){ var out=[]; (dels||[]).forEach(function(x){ if(m&&!(x.s<m[1]&&x.e>m[0]))return; String((x.raw&&x.raw.description)||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').split('\n').forEach(function(l){ if(/^\s*\d{4}-\d{2}-\d{2}/.test(l)&&out.indexOf(l.trim())<0)out.push(l.trim()); }); }); return out.length?'\n'+out.join('\n'):''; } /* v3.05 M16：合併請假時，舊事件裡日期開頭的紀錄行照抄到新事件 */
function lvOps(day,s,e){ if(!(e>s))return {err:'結束時間要晚於開始時間'}; var W=lvWins(day), add=lvMin(s,e,day); if(!add)return {err:'這段不在上班時間內（'+hm(W[0][0])+'–'+hm(W[0][1])+'、'+hm(W[1][0])+'–'+hm(W[1][1])+'）'};
  var cur=lvSegs(day), iv=cur.map(function(x){return [x.s,x.e]}); W.forEach(function(w){ var a=Math.max(s,w[0]), b=Math.min(e,w[1]); if(b>a)iv.push([a,b]); });
  iv.sort(function(a,b){return a[0]-b[0]}); var mg=[]; iv.forEach(function(x){ var l=mg[mg.length-1]; if(l&&x[0]<=l[1])l[1]=Math.max(l[1],x[1]); else mg.push([x[0],x[1]]); });
  var tot=mg.reduce(function(n,m){return n+lvMin(m[0],m[1],day)},0), ops=[], dels=[], adds=[];
  if(tot>=RT.workMin){ cur.forEach(function(x){ ops.push({type:'delete',calId:x.calId,id:x.id,ev:x}); dels.push(x); }); ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'請假',description:stampNote('整天請假，這天不算工作日')+lvCarry(dels,null),allday:true,date:day.date}}); return {ops:ops,full:true,dels:dels,adds:[],add:add,tot:tot,label:'整天請假 '+md(day.date)}; }
  cur.forEach(function(x){ if(!mg.some(function(m){return m[0]===x.s&&m[1]===x.e})){ ops.push({type:'delete',calId:x.calId,id:x.id,ev:x}); dels.push(x); } });
  mg.forEach(function(m){ if(cur.some(function(x){return x.s===m[0]&&x.e===m[1]}))return; adds.push(m); ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'請假（'+lvHr(lvMin(m[0],m[1],day))+' 小時）',description:stampNote('請假 '+hm(m[0])+'–'+hm(m[1]))+lvCarry(dels,m),allday:false,date:day.date,s:m[0],e:m[1]}}); });
  return {ops:ops,full:false,dels:dels,adds:adds,add:add,tot:tot,mg:mg,label:'請假 '+md(day.date)+' '+mg.map(function(m){return hm(m[0])+'–'+hm(m[1])}).join('、')+'（合計 '+lvHr(tot)+' 小時）'}; }
function lvFullOps(day){ var dels=lvSegs(day), ops=dels.map(function(x){return {type:'delete',calId:x.calId,id:x.id,ev:x}}); ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'請假',description:stampNote('整天請假，這天不算工作日')+lvCarry(dels,null),allday:true,date:day.date}}); return {ops:ops,full:true,dels:dels,adds:[],add:RT.workMin,tot:RT.workMin,label:'整天請假 '+md(day.date)}; }
function lvApply(day,s,e){ var r=lvOps(day,s,e); if(r.err){ hint(r.err); return; } commit(r.ops,r.label); }
function lvClick(t){ var day=view.day; if(!day||!day.work){ hint('這天不是工作日'); return; } preKeep(); var W=lvWins(day), q=t.dataset.lvq; if(q==='am')return lvApply(day,W[0][0],W[0][1]); if(q==='pm')return lvApply(day,W[1][0],W[1][1]); var px=t.dataset.px||'d', a=$('lvs-'+px), b=$('lve-'+px); if(!a||!b)return; return lvApply(day,+a.value,+b.value); }
function wsSet(date,v){ preKeep(); var ev=ALL.filter(function(e){return e.isWs&&e.date===date})[0]; if(v===RT.wsAlt&&!ev)return commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:SM.WS_TITLE,description:stampNote('這天 '+hm(RT.wsAlt)+' 上班、'+hm(RT.wsAlt+RT.dayLen)+' 下班'),allday:true,date:date,free:true}}],SM.WS_TITLE+' '+md(date)); if(v===RT.wsDef&&ev)return commit([{type:'delete',calId:ev.calId,id:ev.id,ev:ev}],'上班改回 '+hm(RT.wsDef)+' '+md(date)); render(); }
function preKeep(){ var nb=$('dq-note'); if(nb&&pre)pre.a.note=nb.value; }
function tdSetRow(day,w){ if(!day.work&&day.ov!=='leave')return ''; var on=SM.wsOf(day.date)!==RT.wsDef||lvSegs(day).length||day.ov==='leave'||(PSEL&&PSEL.date===day.date);
  var body=day.ov==='leave'?'<span class="dt-note">這天整天請假</span>'+(day.ovEv&&day.ovEv.canDelete?'<button type="button" class="mini" data-w data-lvdel="'+esc(day.ovEv.id)+'">取消整天請假…</button>':''):wsLvCtl(day,'q');
  return '<details class="pq pq-more"'+(on?' open':'')+'><summary><h3>'+(w||'今天')+'的設定（選填）</h3></summary><div class="daytools" style="border-top:0">'+body+'</div><p class="pq-hint">按「請假…」先看會寫入什麼再確認；寫入後下面的空檔隨即更新</p></details>'; }
function dtTodo(day){ var o=[], nr=(day.date===model.today||day.date===SM.addDays(model.today,1))?noRem(day):[]; if(nr.length)o.push('<button type="button" class="mini" data-w data-remfill="1" data-c2="改 '+nr.length+' 件提醒為開始前 5 分" title="'+esc(nr.map(function(e){return hm(e.s)+' '+e.summary}).join('、'))+'">補上提醒（'+nr.length+' 件沒有提醒，設開始前 5 分）</button>'); nuSelfChk(day).forEach(function(x){ o.push(x.h); }); return o; } /* v3.23 規格【三】第 4 條：今天的要處理移到待辦的要處理分頁（第 18 條 (4)） */
function dayTools(day,opt){ opt=opt||{}; /* v2.71 當天設定改版：置頂「要處理」，其下上班與請假、OP 與加班、作息、家人四組，一組一行；不適用的控制項與整組不出現 */
  var ev=day.slots.filter(function(x){return x.k==='eve'})[0], fut=day.date>model.today, al=alarmFor(day.date)[0];
  if(PSEL&&PSEL.date!==day.date)PSEL=null;
  var gTodo=[], gWork=[], gOp=[], gLife=[], gFam=[];
  /* 要處理 */
  var nr=(day.date===model.today||day.date===SM.addDays(model.today,1))?noRem(day):[]; if(nr.length)gTodo.push('<button type="button" class="mini" data-w data-remfill="1" data-c2="改 '+nr.length+' 件提醒為開始前 5 分" title="'+esc(nr.map(function(e){return hm(e.s)+' '+e.summary}).join('、'))+'">補上提醒（'+nr.length+' 件沒有提醒，設開始前 5 分）</button>');
  var nuChk=nuSelfChk(day); nuChk.forEach(function(x){ gTodo.push(x.h); });
  /* 上班與請假 */
  if(day.ov==='leave'&&day.ovEv) gWork.push('<span class="dtseg"><span class="dt-note">這天整天請假</span>'+(day.ovEv.canDelete?'<button type="button" class="mini" data-w data-lvdel="'+esc(day.ovEv.id)+'">取消整天請假…</button>':'')+'</span>');
  else if(day.ov==='makeup'&&day.ovEv) gWork.push('<span class="dtseg"><span class="dt-note">這天補班，算工作日</span>'+(day.ovEv.canDelete?'<button type="button" class="mini" data-w data-del="'+esc(day.ovEv.id)+'" data-c2="刪「補班」">取消補班</button>':'')+'</span>');
  else if(day.work) gWork.push(wsLvCtl(day,'d'));
  else gWork.push('<button type="button" class="mini" data-w data-makeup="1" title="先看會寫入什麼再確認">改成工作日（補班）…</button>');
  /* OP 與加班 */
  if(SM.weekday(day.date)===RT.op.wd&&day.work){ if(day.noOpEv)gOp.push('<span class="dt-note">這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+'，下午 '+hm(SM.PM[0])+' 起</span>'+(day.noOpEv.canDelete&&!(day.date===model.today&&nowMin()>=RT.op.e)?'<button type="button" class="mini" data-w data-del="'+esc(day.noOpEv.id)+'" data-c2="刪「'+SM.NOOP_T+'」">取消（照常開 OP）</button>':'')); else gOp.push('<span class="dt-note">OP 到 '+hm(RT.op.e)+'，下午從 '+hm(RT.op.e)+' 算</span>'+(day.date===model.today&&nowMin()>=RT.op.e?'':'<button type="button" class="mini" data-w data-noop="1" data-c2="建「'+SM.NOOP_T+'」">這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+'</button>')); } /* v3.27 規格【三】第 4 條：那個週一 HH:MM 以後只寫狀態 */
  if(day.work){ var lw=SM.lunchWin(day.date), lu=lunchUsed(day), lroom=lw[1]-lw[0]-lu, bal=weekBal(day.date);
    var tdy=day.date===model.today, nm0=nowMin(), pmEnd=SM.slotOf('pm',day.work,day.opt).w[1];
    if(tdy&&nm0>=lw[0]+5&&lroom>=5){ var ls0=lw[0]+lu, lnow=Math.floor(nm0/5)*5, lopts=[], lm; for(lm=5;lm<=lroom;lm+=5)lopts.push(lm); var ldef=lopts.filter(function(m){return ls0+m<=lnow}).pop()||lopts[0];
      gOp.push('<label class="dt">午休加班到 <select class="mini" id="lo-m" data-w aria-label="午休加班到幾點">'+lopts.map(function(m){return '<option value="'+m+'"'+(m===ldef?' selected':'')+'>'+hm(ls0+m)+'</option>'}).join('')+'</select><button type="button" class="mini" data-w data-loopen="1" title="先看會寫入的時段再確認">記錄…</button></label>'); } /* v3.14 規格 v3.53【三】第 2 條 (6)：有 OP 的週一也給；改選結束時刻（5 分一格），預設現在往前取整｜v3.27 規格【三】第 4 條：只給今天、午休起點後 5 分起，以前的日子用補記 */
    if(lu&&day.date===model.today){ var lend=lunchEnd(day), lev=otEvs(day.date,'lo'), lpre=lev.filter(function(x){return x.otPre}).length, lnu=lev.filter(function(x){return x.otNu&&!x.otPre}).length, lrec=lev.length-lnu-lpre, lkd=[]; if(lrec)lkd.push('只記錄，換提前下班'); if(lnu)lkd.push('申請 NUEIP 加班'); if(lpre)lkd.push('已申請 NUEIP'); gOp.push('<span class="dt-note">午休加班已記到 '+hm(lend)+'（'+lkd.join('＋')+'）</span>'+msgBtn({to:ADMIN_TO,text:'今天工作到 '+hm(lend)})+(lrec?'<button type="button" class="mini" data-w data-otsw="nu" title="改成送 NUEIP 加班換補休，從提前下班額度扣掉">改成申請 NUEIP</button>':!lnu?'':'<button type="button" class="mini" data-w data-otsw="rec" title="改回只記錄、換提前下班；加班申請已送出時不能改">改成只記錄</button>')); } /* v3.27 規格【八】第 1 條 (6)：寫路線並給切換 */ /* v3.14：寫入後給可複製的回報訊息 */
    if(tdy){ var es0=otS0(day.date,'eo'), eopts=otOpts(day.date,'eo'); if(nm0>=SM.wsOf(day.date)+545&&eopts.length){ var edef=eopts[eopts.length-1];
      gOp.push('<label class="dt">晚上加班到 <select class="mini" id="eo-m" data-w aria-label="晚上加班到幾點">'+eopts.map(function(m){return '<option value="'+m+'"'+(m===edef?' selected':'')+'>'+hm(es0+m)+'</option>'}).join('')+'</select><button type="button" class="mini" data-w data-eoopen="1" title="先看會寫入的時段再確認">記錄…</button></label>'); }
      if(otUsed(day.date,'eo')){ var eend=otEnd(day.date,'eo'), eev=otEvs(day.date,'eo'), epre=eev.filter(function(x){return x.otPre}).length; gOp.push('<span class="dt-note">晚上加班已記到 '+hm(eend)+(epre?(epre===eev.length?'（已申請 NUEIP）':'（部分已申請 NUEIP）'):'')+'</span>'+msgBtn({to:ADMIN_TO,text:'今天工作到 '+hm(eend)})); }
      var obh=otbHtml(); if(obh)gOp.push(obh); } /* v3.27 規格【八】第 1 條 (6)：晚上加班（下班 5 分後才出現）與本週補記 */
    if(!(tdy&&nm0>=pmEnd)&&bal.left<5)gOp.push('<span class="dt-note">提前下班：本週還沒有額度</span>'); /* v3.23 規格【三】第 4 條：額度不足不再整列隱藏 */
    if(!(tdy&&nm0>=pmEnd)&&bal.left>=5){ var eaO=[], eaM; for(eaM=5;eaM<=bal.left;eaM+=5)eaO.push(eaM); var eaD=eaO.filter(function(m){return m<=30}).pop(); gOp.push('<label class="dt">提前下班 <select class="mini" id="ea-m" data-w aria-label="提前下班分鐘">'+eaO.map(function(m){return '<option value="'+m+'"'+(m===eaD?' selected':'')+'>'+m+' 分</option>'}).join('')+'</select><button type="button" class="mini" data-w data-eaopen="1" title="先看會寫入的時段再確認">建立…</button></label>'); } /* v3.27 規格【八】第 1 條 (7)：5 分一格，從 5 分到額度全部 */
    if(bal.earned)gOp.push('<span class="dt-note dtn">本週 '+balTxt(bal)+'，已提前下班 '+bal.used+' 分，還可提前 '+bal.left+' 分</span>'); } else if(day.date===model.today){ var obh2=otbHtml(); if(obh2)gOp.push(obh2); } /* v3.28 規格【八】第 1 條 (6)：今天不是工作日（週末、整天請假）也給本週補記 */
  /* 作息 */
  if(fut){ var wv=(PSEL&&PSEL.k==='wake'&&PSEL.date===day.date)?PSEL.v:day.opt.wake;
    gLife.push('<label class="dt">起床 <select class="mini" id="wake" data-w aria-label="這天的起床時間；早於 '+hm(RT.wake)+' 會在前一晚提醒設鬧鐘">'+wakeOpts(day.work).map(function(v){return '<option value="'+v+'"'+(v===wv?' selected':'')+'>'+hm(v)+(v<RT.wake?'（前晚提醒設鬧鐘）':'')+'</option>'}).join('')+'</select></label>');
    if(wv!==day.opt.wake)gLife.push('<span class="dt cfm">改成 '+hm(wv)+' 起床（'+wakeWhat(day.date,wv)+'）<button type="button" class="mini primary" data-w data-psok="1">確定</button><button type="button" class="mini" data-psx="1">取消</button></span>');
    if(al)gLife.push('<span class="dt-note dtn">已建前晚 '+hm(al.s)+' 設鬧鐘提醒</span>'); }
  if(!(day.date===model.today&&nowMin()>=day.opt.sleep)){ var sv=(PSEL&&PSEL.k==='sleep'&&PSEL.date===day.date)?PSEL.v:day.opt.sleep, sR=day.opt.sleepRule, sops=[]; for(var sq=1290;sq<=1440;sq+=15)sops.push(sq); if(sops.indexOf(sv)<0){ sops.push(sv); sops.sort(function(a,b){return a-b}); } /* v3.27 規格【三】第 2 條 (5)：睡覺時間逐日可改，只存這台裝置；今天過了睡覺時間不出現 */
  gLife.push('<label class="dt">睡覺 <select class="mini" id="slpsel" data-w aria-label="這天的睡覺時間；只存這台裝置">'+sops.map(function(v){return '<option value="'+v+'"'+(v===sv?' selected':'')+'>'+hm(v)+(v===sR?'（照規則）':'')+'</option>'}).join('')+'</select></label>');
  if(sv!==day.opt.sleep)gLife.push('<span class="dt cfm">改成 '+hm(sv)+' 睡覺（'+sleepWhat(day.date,sv)+'）<button type="button" class="mini primary" data-w data-psok="1">確定</button><button type="button" class="mini" data-psx="1">取消</button></span>');
  gLife.push('<span class="dt-sleep dtn">晚上排到 '+hm(ev.w[1])+'（'+bufTxt(day.opt.buf)+'）'+(sR!=null&&day.opt.sleep!==sR?'；照規則是 '+hm(sR)+' 睡':'')+'</span>');
  gLife.push('<label class="dt">睡前緩衝 <select class="mini" id="bufsel" data-w aria-label="睡前緩衝：晚上時段排到睡覺時間減這段">'+BUF_OPTS.map(function(m){return '<option value="'+m+'"'+(m===day.opt.buf?' selected':'')+'>'+m+' 分</option>'}).join('')+'</select></label>'); } /* v2.58 */
  if(!day.work)gLife.push('<label class="dt">可用上限 <select class="mini" id="nwcap" data-w aria-label="這天排到之後日期時的可用上限">'+NW_OPTS.map(function(h){return '<option value="'+h+'"'+(h===nwCap(day.date)?' selected':'')+'>'+h+' 小時</option>'}).join('')+'</select></label>'); /* v2.07 */
  if(SM.weekday(day.date)===RT.churchWd&&!day.work){ if(day.noChurchEv)gLife.push('<span class="dt-note">這週'+SM.NOCHURCH_T+'</span>'+(day.noChurchEv.canDelete&&!(day.date===model.today&&nowMin()>=RT.church[1])?'<button type="button" class="mini" data-w data-del="'+esc(day.noChurchEv.id)+'" data-c2="刪「'+SM.NOCHURCH_T+'」">取消（照常去'+RT.churchLabel+'）</button>':'')); else if(!(day.date===model.today&&nowMin()>=RT.church[1]))gLife.push('<button type="button" class="mini" data-w data-nochurch="1" data-c2="建「'+SM.NOCHURCH_T+'」">這週'+SM.NOCHURCH_T+'</button>'); } /* v3.27 規格【三】第 4 條：那個週日 HH:MM 以後只寫狀態 */
  /* 家人 */
  var lvRecs=lvRecBtns(day); if(lvRecs.html)gFam.push('<span class="dtseg">'+lvRecs.html+'</span>'); /* v1.97 */
  var pxT=pxTools(day); if(pxT.h)gFam.push('<span class="dtseg">'+pxT.h+'</span>'); /* v2.67 */
  var grp=function(k,a,c){ return a.length?'<div class="dtg'+(c?' '+c:'')+'"><span class="dtg-k">'+k+'</span><div class="dtg-b">'+a.join('')+'</div></div>':''; };
  if(day.date===model.today){ var nfr=function(re){ return (ALL||[]).filter(function(x){ return x.lvFork&&!x.lvSent&&!x.check&&!x.done&&re.test(frzStrip(String(x.title||''))); }).map(function(x){ var t=frzStrip(String(x.title||'')).replace(/^\s*開[：:]\s*/,''); return '<span class="dtseg"><span class="dt-note">'+esc(t)+' 還沒送出</span>'+((x.live&&!x.intr)?'<span class="na">對話進行中（'+liveSince(x)+' 起）</span>':chatBtn(x.project,wtOpener(x),x))+'</span>'; }); };
    gOp=nfr(/^\s*開[：:]加班申請\s+NUEIP\s/).concat(gOp); gWork=nfr(/^\s*開[：:]請假\s+NUEIP\s/).concat(gWork); } /* v3.29 規格【三】第 4 條：看今天時，還沒勾已送出的「開：加班申請 人資系統」「開：請假 人資系統」各列一行放組首，附開對話（同待安排卡片） */
  if(opt.panel){ var gp=function(k,a,c,key){ var h=a.length?'<div class="dtg'+(c?' '+c:'')+'"><span class="dtg-k">'+k+'</span><div class="dtg-b">'+a.map(function(x){ return '<div class="dtr">'+x+'</div>'; }).join('')+'</div></div>':''; (opt.cps||[]).forEach(function(q){ if(q.at===key&&q.h&&!q.done){ h+=q.h; q.done=true; } }); return h; }; /* v3.31 規格【三】第 4 條：寬 900px 以下確認面板接在按下去那一組正下方 */ /* v3.28 規格【三】第 4 條：每組只寫組名、不附說明｜v3.30：每一筆各占一行 */
    var capG=opt.cap?'<div class="dtg"><span class="dtg-k">今天工時</span>'+opt.cap+'</div>':'';
    return (day.date===model.today?'':gp('要處理',gTodo,'todo','todo'))+'<div class="dtcols"><div class="dtc">'+gp('加班',gOp,'','op')+gp('請假與上班',gWork,'','work')+'</div><div class="dtc">'+gp('作息',gLife,'','life')+gp('家人',gFam,'','fam')+capG+'</div></div>'; } /* v3.30 規格【三】第 4 條：寬 900px 以上左右兩欄，要處理與確認面板全寬 */
  var b=grp('要處理',gTodo,'todo')+grp('上班與請假',gWork)+grp('OP 與加班',gOp)+grp('作息',gLife)+grp('家人',gFam);
  var sm=[ '睡覺 '+hm(day.opt.sleep)+(day.opt.sleepRule!=null&&day.opt.sleep!==day.opt.sleepRule?'（改過）':'') ]; if(day.opt.buf!==BUF_DEF)sm.push('睡前緩衝 '+day.opt.buf+' 分'); if(!day.work&&nwCap(day.date)!==NW_DEF)sm.push('可用上限 '+nwCap(day.date)+' 時'); if(day.ov==='leave')sm.push('整天請假'); else if(day.ov==='makeup')sm.push('補班'); if(SM.wsOf(day.date)!==RT.wsDef)sm.push(hm(RT.wsAlt)+' 上班'); lvSegs(day).forEach(function(x){ sm.push('請假 '+hm(x.s)+'–'+hm(x.e)); }); if(SM.weekday(day.date)===RT.op.wd&&day.work)sm.push(day.noOpEv?SM.NOOP_T:'OP 到 '+hm(RT.op.e)); if(day.noChurchEv)sm.push(SM.NOCHURCH_T); lvRecs.sum.forEach(function(x){sm.push(x)}); if(pxT.sm)sm.push(pxT.sm); if(day.work){ var wb=weekBal(day.date); if(wb.left)sm.push('可提前下班 '+wb.left+' 分'); if(day.events.some(function(e){return e.isEarly}))sm.push('提前下班'); } if(nr.length)sm.push('<b class="dt-warn">'+nr.length+' 件沒有提醒</b>'); if(nuChk.length)sm.push('<b class="dt-warn">NUEIP 請假未對上 '+esc(LBL.ctx)+'</b>');
  return '<details class="daytools"'+(dtOpen||PSEL?' open':'')+' data-dt="1"><summary>當天設定：'+sm.join('｜')+'</summary><div class="dt-body">'+b+'</div></details>'; /* v1.35：起床、睡覺、請假、OP、補提醒收成一行 */
}
/* v2.71 起床選單確認：會寫什麼 */
function wakeOps(d,v,slv){ var prev=SM.addDays(d,-1), ops=[]; alarmFor(d).forEach(function(a){ ops.push({type:'delete',calId:a.calId,id:a.id,ev:a}); }); /* v3.28：slv＝前一晚改後的睡覺時間（還沒存本機時帶入） */
  if(v<RT.wake){ var nx=ALL.filter(function(e){return e.date===d}), sl=slv!=null?slv:sleepAt(prev,nx), st=sl-75; if(prev===model.today)st=Math.max(st,SM.ceil5(nowMin())+5); ops.push({type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:'設鬧鐘 '+hm(v)+'（'+md(d)+' 早起）',description:stampNote(md(d)+' 晨間要 '+hm(v)+' 起床，睡前設好鬧鐘'),allday:false,date:prev,s:st,e:st+15,popup0:true}}); }
  return ops; }
function wakeWhat(d,v){ var ops=wakeOps(d,v), t=[]; ops.forEach(function(o){ if(o.type==='delete')t.push('刪個人日曆「'+((o.ev&&o.ev.summary)||'設鬧鐘')+'」'); else t.push('個人日曆建前晚 '+hm(o.spec.s)+'「'+o.spec.summary+'」'); }); return t.join('、')||'只存這台裝置'; }
/* v2.23 規格【十四】第 3、4 條：並行件數與超過上限的時段 */
function parTxt(day){ var c=day.cc; if(!c||!c.nOv)return ''; return '<span title="最多同時 '+c.max+' 件（'+hm(c.maxAt[0])+'–'+hm(c.maxAt[1])+'）">｜並行 '+c.nOv+' 件</span>'; }
function violTxt(v){ return (v&&v.length)?'<b class="neg cviol">'+v.map(function(x){return hm(x.s)+'–'+hm(x.e)+' 同時 '+x.n+' 件，超過上限'}).join('；')+'</b>':''; }
/* v2.61 規格【三】第 4 條：人資系統 同步到公司帳號日曆的請假——同事的只列一行、不扣時間；本人的不扣時間，公司日曆對不上時在當天設定提示補建 */
function nuOn(d){ var seen={}, out=[]; NULV.filter(function(e){ return e.date<=d&&e.nuEnd>=d; }).sort(function(a,b){ return (a.nuKind==='請假')-(b.nuKind==='請假'); }).forEach(function(e){ var k=e.nuName+'|'+e.date+'|'+e.nuEnd+'|'+(e.allday?'A':e.s+'-'+e.e); if(seen[k])return; seen[k]=1; out.push(e); }); return out; } /* v2.82：人資系統 同一人同時段「[請假]」與「[假別]」各一筆時合成一筆，留假別 */
function nuSpan(e,d){ if(e.allday)return e.span>1?md(e.date)+'–'+md(e.nuEnd):'全天'; if(e.nuEnd!==e.date)return md(e.date)+' '+hm(e.s)+'–'+md(e.nuEnd)+' '+hm(((e.s+e.dur)%1440)); return hm(e.s)+'–'+hm(e.e); }
function nuMerge(L,d,noK){ var P=[]; L.slice().sort(function(a,b){return (a.allday?-1:a.s)-(b.allday?-1:b.s)}).forEach(function(e){ var k=e.nuKind&&e.nuKind!=='請假'?e.nuKind:'請假', sd=!e.allday&&e.nuEnd===e.date, q=P[P.length-1]; if(sd&&q&&q.sd&&e.s<=q.e&&(noK||q.k===k)){ if(e.e>q.e)q.e=e.e; return; } P.push({sd:sd,s:e.s,e:e.e,k:k,t:sd?'':nuSpan(e,d)}); }); P.forEach(function(q){ if(q.sd)q.t=hm(q.s)+'–'+hm(q.e); }); var one=P.every(function(q){return q.k===P[0].k}); return {t:P.map(function(q){return one||noK?q.t:q.t+' '+q.k}).join('、'),k:one?P[0].k:''}; } /* v3.69 規格【三】第 18 條 (2)：同一人多段合成一行，時間相接或重疊且同假別併一段；noK 時不看假別、只回時段（卡片提示用） */
function nuLine(day){ var o=nuOn(day.date).filter(function(e){return !e.nuSelf}).sort(function(a,b){return (a.allday?-1:a.s)-(b.allday?-1:b.s)}); if(!o.length)return ''; return '<p class="nulv">同事請假：'+o.map(function(e){ return esc(e.nuName)+' '+nuSpan(e,day.date)+(e.nuKind&&e.nuKind!=='請假'?' '+esc(e.nuKind):''); }).join('、')+'</p>'; }
function nuSelfChk(day){ var out=[]; nuOn(day.date).filter(function(e){return e.nuSelf}).forEach(function(e){
    if(day.ov==='leave')return;
    if(e.allday||e.nuEnd!==e.date){ if(e.allday&&e.span===1&&day.work)out.push({h:'<span class="dt"><span class="dt-note dt-warn">NUEIP 有整天請假，'+esc(LBL.ctx)+' 沒有，要補建嗎？</span><button type="button" class="mini" data-w data-fullfill="1">補建整天請假…</button></span>'}); else out.push({h:'<span class="dt"><span class="dt-note dt-warn">NUEIP 有跨日請假 '+nuSpan(e,day.date)+'，請自行核對 '+esc(LBL.ctx)+' 日曆</span></span>'}); return; }
    if(!day.work)return;
    var need=lvMin(e.s,e.e,day); if(!need)return;
    var segs=lvSegs(day), cov=lvWins(day).reduce(function(n,w){ var a=Math.max(e.s,w[0]), b=Math.min(e.e,w[1]); if(b<=a)return n; return n+SM.unionIn(segs.map(function(x){return [x.s,x.e]}),a,b); },0);
    if(cov>=need)return;
    out.push({h:'<span class="dt"><span class="dt-note dt-warn">NUEIP 有請假 '+hm(e.s)+'–'+hm(e.e)+'，'+esc(LBL.ctx)+' '+(cov?'只記到一部分':'沒有')+'，要補建嗎？</span><button type="button" class="mini" data-w data-nufill="'+e.s+'-'+e.e+'">補建…</button></span>'}); });
  return out; }
function nuFill(t){ var day=view.day; if(!day||!day.work){ hint('這天不是工作日'); return; } preKeep(); var m=String(t.dataset.nufill||'').split('-'); return lvApply(day,+m[0],+m[1]); }
/* v2.67 規格【三】第 4 條、【八】第 1 條 (12)：早上請配偶代記——請假涵蓋上班開頭的工作日在 HH:MM–HH:MM 問一次；今天任何星星工作日都可手動建 */
var PXNO_KEY='tools-schedule-px-no-v1'; function pxNo(){ try{ return JSON.parse(localStorage.getItem(PXNO_KEY)||'{}')||{}; }catch(_){ return {}; } }
function pxNoSet(d){ try{ var o=pxNo(), keep={}; Object.keys(o).forEach(function(k){ if(k>=SM.addDays(d,-7))keep[k]=1; }); keep[d]=1; localStorage.setItem(PXNO_KEY,JSON.stringify(keep)); }catch(_){} }
function pxMev(d){ return ALL.filter(function(e){ return e.isPxRem&&e.pxSlot==='M'&&e.date===d; })[0]; }
function pxLeaveAm(day){ if(day.ov==='leave')return true; var ws=SM.wsOf(day.date); return ALL.some(function(e){ return e.calId===CTX_ID&&e.date===day.date&&e.isLeave&&!e.isEarly&&(e.allday||e.s<=ws); }); }
function pxAsk(day){ if(!model||day.date!==model.today||!pxWork(day.date))return ''; var nm=nowMin(); if(nm<RT.pxAsk[0]||nm>=RT.pxAsk[1])return ''; if(R_HAS&&R_HAS[day.date+'|M'])return ''; if(pxMev(day.date)||pxNo()[day.date])return ''; if(!pxLeaveAm(day))return '';
  return '<p class="nulv pxask">今天早上的星星要請'+esc(S.wife.label)+'代記嗎？<button type="button" class="mini" data-w data-pxm="add" data-c2="個人日曆建下一分鐘的代記提醒">要，建提醒</button><button type="button" class="mini" data-w data-pxm="no">不用</button></p>'; }
function pxTools(day){ if(!model||day.date!==model.today||!pxWork(day.date))return {h:'',sm:''}; var ev=pxMev(day.date);
  if(ev)return {h:'<span class="dt"><span class="dt-note">已建今天早上的代記提醒（'+hm(ev.s)+'）</span><button type="button" class="mini" data-w data-pxm="del" data-c2="刪今天早上的代記提醒">取消代記</button></span>',sm:'早上代記'};
  if(R_HAS&&R_HAS[day.date+'|M'])return {h:'',sm:''};
  var pxn=nowMin(); if(pxn<RT.pxAsk[0]||pxn>=RT.pxAsk[1])return {h:'',sm:''}; /* v3.27 規格【八】第 1 條 (12)：手動代記只在 05:00–09:30 */
  return {h:'<button type="button" class="mini" data-w data-pxm="add" data-c2="個人日曆建下一分鐘的代記提醒" title="在個人日曆建一筆下一分鐘跳的提醒，說明是已填日期的早上回填範本">今天早上請'+esc(S.wife.label)+'代記</button>',sm:''}; }
function pxClick(t){ var day=view.day, k=t.dataset.pxm; if(!day||day.date!==model.today){ hint('只能為今天建'); return; } preKeep();
  if(k==='no'){ pxNoSet(day.date); render(); return; }
  if(k==='del'){ var ev=pxMev(day.date); if(!ev){ render(); return; } return commit([{type:'delete',calId:ev.calId,id:ev.id,ev:ev}],'取消代記 '+md(day.date)+' 早上'); }
  if(pxMev(day.date)){ hint('今天早上的代記提醒已經建了'); render(); return; }
  var s0=SM.toMin(new Date(Math.ceil((Date.now()+1000)/60000)*60000+288e5).toISOString().slice(11,16)); if(s0+15>1440){ hint('今天已過，不能再建'); return; }
  return commit([{type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:SM.pxTitle(day.date,'M'),description:SM.pxDesc(day.date,'M'),allday:false,date:day.date,s:s0,e:s0+15,free:true,popup0:true}}],'代記星星 '+md(day.date)+' 早上'); }
function capBar(day,bare){
  var ask=''; /* v1.9：Claude 排這一天移到頁首，和重讀日曆同一排 */
  if(!day.work) return '<div class="cap rest"><div class="cap-head"><span class="k">'+(day.ov==='leave'?'整天請假':day.off?esc(day.off)+'，國定假日':'週末')+'</span><span class="sub">非工作日：'+day.slots.filter(function(x){return x.w[1]>x.w[0]}).map(function(x){return x.t+' '+hm(x.w[0])+'–'+hm(x.w[1])}).join('、')+'，不算工時'+parTxt(day)+'</span>'+violTxt(day.cc?day.cc.viol:[])+'</div>'+(bare?'':ask+nuLine(day)+pxAsk(day)+dayTools(day))+'</div>';
  var h=day.h, A=h.avail*60, B=h.booked*60, U=h.unsched*60, L=h.left*60, scale=Math.max(A,B+U,1);
  var pb=Math.min(B,scale)/scale*100, pu=Math.max(0,Math.min(U,A-B))/scale*100, po=Math.max(0,B+U-A)/scale*100, pf=Math.max(0,A-B-U)/scale*100;
  var isToday=day.date===model.today;
  return '<div class="cap'+(L<0?' neg':'')+'">'
    +'<div class="cap-head"><span class="k">'+(L<0?'超排':'剩餘空檔')+'</span><b class="big">'+durHtml(Math.abs(L))+'</b><span class="sub">可用 '+dur(A)+(isToday?'（從現在 '+SM.nowTaipei().slice(11)+' 起算）':'')+(h.leave?'，已扣請假 '+dur(h.leave*60):'')+(day.ov==='makeup'?'｜補班日':'')+(day.op?'｜'+'週'+'日一二三四五六'[RT.op.wd]+' OP 到 '+hm(RT.op.e):'')+'｜已排 '+dur(B)+parTxt(day)+'｜待安排 '+dur(U)+(h.guess?'<em class="gs">（含 '+h.guess+' 筆暫估）</em>':'')+'</span>'+violTxt(day.cc?day.cc.viol:[])+'</div>'
    +'<div class="meter" role="img" aria-label="已排時段 '+dur(B)+'，待安排 '+dur(U)+'，'+(L<0?'超排 ':'空檔 ')+dur(Math.abs(L))+'">'
      +'<span class="seg booked" style="width:'+pb+'%"></span><span class="seg plan" style="width:'+pu+'%"></span>'+(po?'<span class="seg over" style="width:'+po+'%"></span>':'')+(pf?'<span class="seg free" style="width:'+pf+'%"></span>':'')+'</div>'
    +(bare?'':ask+nuLine(day)+pxAsk(day)+dayTools(day))+'</div>';
}
/* v1.84：對話連結只取事件說明：v2 回訪取「② 對話網址：」那一行（寫「待開」就沒有，不拿開場白裡的舊對話網址）；行動提醒與舊錨點事件取說明裡第一個 claude.ai 網址 */
function convLinks(e){ if(e.v2)return e.convUrl?[e.convUrl]:null;
  var m=String(e.dsc||'').match(/https:\/\/claude\.ai\/[^\s｜|）)／、，。<"\u4e00-\u9fff]+/); return m?[m[0]]:null; }
/* v1.85：Claude 專案 ID（取自 claude.ai 專案清單，2026-10-21）；專案改名時同步改這裡、資料夾與日曆對照與各專案指令 */
var PROJ_ID=S.projects.ids, PJ=S.projects.use; /* 專案名對 Claude 專案 id 與各用途的專案，來自設定試算表 projects 分頁 */
function projId(n){ return PROJ_ID[String(n||'').replace(/\s+/g,' ').trim()]||''; }
SM.projOK=function(n){ return !!projId(n); }; /* v1.87：SM.parseEvent 以此判定「① 已知專案名｜」 */
function halfW(s){ return String(s==null?'':s).replace(/[ \t]*｜[ \t]*/g,' | ').replace(/[\uFF01-\uFF5E]/g,function(c){ return String.fromCharCode(c.charCodeAt(0)-0xFEE0); }); } /* v3.61 規格【二】第 5 條（v4.04）：預填與複製前先轉半形，「｜」轉「 | 」；「」『』、。不轉 */
function chatUrl(proj,text){ var q=[], id=projId(proj); if(id)q.push('project='+id); if(text)q.push('q='+encodeURIComponent(halfW(text))); return 'https://claude.ai/new'+(q.length?'?'+q.join('&'):''); }
var PREFILL_MAX=16000; /* v2.14 規格【二】第 5 條：實測（2026-11-05）網址約 16,170 字元可開新分頁、約 17,030 字元按了沒反應 */
function chatBtn(proj,text,e){ var dg=e?uzDgApply(text):null, note=''; if(dg){ text=dg.text; note='<span class="uzdg" title="'+esc('用量推估超過照理點，預填的建議模型由 '+dg.from+' 改成 '+dg.to+'；要用原本的，在輸入框把第一行改回（規格【三】第 16 條 (12)）')+'">'+esc('原建議 '+dg.from+'，可改回')+'</span>'; } /* v3.55 規格【二】第 5 條、【三】第 16 條 (12)：降階只改預填，事件不改 */ var h=chatBtn0(proj,text); if(e&&e.id&&e.calId)h=h.replace('class="chatbtn"','class="chatbtn" data-ev="'+esc(e.calId+'|'+e.id)+'"'+(e.opFixed?' data-opfix="1"':'')); var g=e?chatGate(e):null; if(!g)return h+note; var k='g'+(GATEN++); GATES[k]={html:h,msg:g.msg,label:g.label}; return gateBtn(k)+note; }
/* v3.05 交M22 規格【二】第 5 條：按「開對話」先 get_event 讀這筆一次，最後一行開始或結束紀錄是「對話開始」就先確認；讀取失敗或 3 秒沒回不擋 */
var EVOK={};
function evStarted(desc){ var t=String(desc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,''), re=/(?:^|\n)[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+(\d{1,2}:\d{2})[ \t]*對話(開始|結束)/g, m, last=null; while((m=re.exec(t)))last={k:m[3],at:m[2]}; return last&&last.k==='開始'?last.at:''; }
window.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('.chatbtn[data-ev]'); if(!b)return; var k=b.dataset.ev; if(EVOK[k]&&Date.now()-EVOK[k]<15000){ delete EVOK[k]; if(b.dataset.opfix)setTimeout(function(){ hint('開場白的回訪事件 id 已改成本筆'); },300); if(IS_PHONE&&b.tagName==='A')liveStart(b); /* v3.89：手機一步開（沒有開場白）按下就寫 */ return; }
  ev.preventDefault(); ev.stopPropagation(); if(b.dataset.chk)return; b.dataset.chk='1'; var p=k.split('|'), done=false;
  function go(){ if(done)return; done=true; delete b.dataset.chk; EVOK[k]=Date.now(); b.click(); }
  var to=setTimeout(go,3000);
  api.get(p[0],p[1]).then(function(g){ if(done)return; clearTimeout(to); var at=evStarted(g&&g.description); if(!at)return go(); done=true; delete b.dataset.chk;
    var sp=document.createElement('span'); sp.className='gatec'; var ms=document.createElement('span'); ms.className='gmsg'; ms.textContent='這件 '+at+' 已開過對話（可能還開著），確定再開一條？'; var y=document.createElement('button'); y.type='button'; y.className='mini'; y.textContent='仍要開'; var n=document.createElement('button'); n.type='button'; n.className='mini'; n.textContent='取消';
    sp.appendChild(ms); sp.appendChild(y); sp.appendChild(n); b.style.display='none'; b.after(sp);
    y.addEventListener('click',function(e2){ e2.preventDefault(); e2.stopPropagation(); sp.remove(); b.style.display=''; EVOK[k]=Date.now(); AGAIN[k]=Date.now(); b.click(); }); /* v3.89：記下已按「仍要開」，寫開始行前先補上一條的結束行 */
    n.addEventListener('click',function(e2){ e2.preventDefault(); e2.stopPropagation(); sp.remove(); b.style.display=''; }); },function(){ clearTimeout(to); go(); }); },true);
var GATES={}, GATEN=0; /* v2.73 規格【二】第 5 條、【十七】第 7 條：凍結日期未到或有依賴標註時，開對話先在原地確認 */
function gateBtn(k){ var g=GATES[k]; return '<button type="button" class="chatbtn" data-gate="'+k+'" title="'+esc(g.msg)+'">'+esc(g.label)+'</button>'; }
function chatGate(e){ var w=wtOf(e); if(!w||w.k==='open'||w.k==='hold')return null; /* v3.85：等候不擋開對話 */ /* v3.06 規格【二】第 5 條：未解除、併入待確認、找不到時先確認；可開的不跳 */
  return {label:'開對話',msg:'這件在等「'+wtName(w)+'」（'+w.txt+'）。開了對話會先再查一次，還沒解除會停下；要先做而保留等待，在對話裡回「先做，不解除」。確定要開？'}; }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-gate],[data-gatex]'); if(!b)return; ev.preventDefault(); ev.stopPropagation();
  if(b.dataset.gatex){ var w=b.closest('.gatec'); if(w&&GATES[b.dataset.gatex])w.outerHTML=gateBtn(b.dataset.gatex); return; }
  var g=GATES[b.dataset.gate]; if(!g)return; var sp=document.createElement('span'); sp.className='gatec'; sp.innerHTML='<span class="gmsg">'+esc(g.msg)+'</span>'+g.html.replace(/>開對話</,'>仍要開<')+'<button type="button" class="mini" data-gatex="'+b.dataset.gate+'">取消</button>'; b.replaceWith(sp); },true);
function chatBtn0(proj,text){ var id=projId(proj); if(text)text=halfW(text); /* v3.61：手機兩步與超長複製也用半形 */
  if(IS_PHONE&&text){ var k='c'+(CHATN++); CHATS[k]={text:text,url:id?'https://claude.ai/project/'+id:'https://claude.ai/new',proj:id?proj:''}; return '<button type="button" class="chatbtn" data-chatcopy="'+k+'" title="先複製開場白，再開'+esc(id?'「'+proj+'」':'Claude')+'">開對話</button>'; } /* v1.85：手機 App 不吃 project 參數，改兩步：先複製開場白、再開專案頁貼上 */
  if(IS_PHONE&&id)return '<a class="chatbtn" target="_blank" rel="noopener" href="https://claude.ai/project/'+id+'" title="開「'+esc(proj)+'」（開場白未記錄）">開對話</a>';
  if(text&&chatUrl(proj,text).length>PREFILL_MAX){ var lk='c'+(CHATN++); CHATS[lk]={text:text,url:chatUrl(proj,''),proj:id?proj:'',long:true}; return '<button type="button" class="chatbtn" data-chatcopy="'+lk+'" title="開場白太長，無法預填：按下會複製開場白，並開'+esc(id?'「'+proj+'」的':'')+'新對話，在輸入框貼上">開對話</button>'; }
  return '<a class="chatbtn" target="_blank" rel="noopener" href="'+esc(chatUrl(proj,text))+'" title="'+esc((id?'在「'+proj+'」':'在 Claude（找不到對應專案，請自行選擇）')+'開新對話'+(text?'，開場白已貼好，按送出即可':'（開場白未記錄）'))+'">開對話</a>'; }
var IS_PHONE=(function(){ try{ return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches); }catch(_){ return false; } })(), CHATS={}, CHATN=0;
function chatOpen(btn,c,ok){ var a=document.createElement('a'); a.className='chatbtn go'; a.target='_blank'; a.rel='noopener'; a.href=c.url; a.textContent=c.proj?'開「'+c.proj+'」↗':'開 Claude ↗'; btn.replaceWith(a);
  var n=document.createElement('span'); n.className='chatnote'+(ok?'':' bad'); n.textContent=c.long?(ok?'開場白已複製，在新對話的輸入框貼上；新分頁沒有開啟時按這裡':'無法自動複製；請全選下方文字複製，再按這裡開新對話貼上'):(ok?'開場白已複製；開了之後在輸入框貼上':'無法自動複製；請長按下方文字全選複製，再開啟專案'); a.after(n);
  if(!ok){ var ta=document.createElement('textarea'); ta.className='chatta'; ta.readOnly=true; ta.value=c.text; n.after(ta); try{ ta.focus(); ta.select(); }catch(_){} } }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-chatcopy]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); var c=CHATS[b.dataset.chatcopy]; if(!c)return;
  function opened(){ if(!c.long)return; var a=document.createElement('a'); a.href=c.url; a.target='_blank'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); } /* v2.14：電腦上超長開場白，複製成功才開新分頁（先開會失去焦點、複製失敗）；複製失敗就留文字框，由 本人 複製後自己按連結 */
  try{ navigator.clipboard.writeText(c.text).then(function(){ chatOpen(b,c,true); opened(); },function(){ chatOpen(b,c,false); }); }catch(_){ chatOpen(b,c,false); } if(IS_PHONE)liveStart(b); /* v3.89：手機兩步在第一步複製時寫開始行（電腦超長開場白在選「開到」時寫） */ },true);
/* v3.66 規格【二】第 5 條：電腦上按「開對話」先在原地選「桌面版｜瀏覽器」；瀏覽器照舊。GitHub v1.2.2 規格 v4.42：桌面版的 new 頁吃預填、不吃 project，專案頁吃專案、不吃 q（2026-12-16 實測），改為先複製開場白，複製成功才開該專案頁，由本人貼上 */
function dkUrl(id){ return id?'claude://claude.ai/project/'+id:'claude://claude.ai/new'; }
function dkGo(url){ var a=document.createElement('a'); a.href=url; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); }
function dkSrc(b){ if(b.dataset.chatcopy){ var c=CHATS[b.dataset.chatcopy]; if(!c||!c.long)return null; var m=/project=([^&]+)/.exec(c.url||''); return {id:m?m[1]:'',text:c.text,proj:c.proj}; }
  var h=b.getAttribute('href')||''; if(h.indexOf('https://claude.ai/new')!==0)return null; var u; try{ u=new URL(h); }catch(_){ return null; } var id=u.searchParams.get('project')||'', pj=''; Object.keys(PROJ_ID).forEach(function(k){ if(PROJ_ID[k]===id)pj=k; }); return {id:id,text:u.searchParams.get('q')||'',proj:pj}; }
function dkDone(sp,s,ok){ var pg=dkUrl(s.id), nm=s.proj?'「'+s.proj+'」':(s.id?'專案':'新對話');
  sp.innerHTML='<span class="gmsg'+(ok?'':' bad')+'">'+esc(ok?(s.text?'開場白已複製，桌面版開到'+nm+'；在輸入框貼上後送出，沒開時按右邊':'已叫出桌面版'+nm):'無法自動複製；請全選下方文字複製，再按右邊開桌面版貼上')+'</span><a class="mini" href="'+esc(pg)+'">開桌面版'+esc(s.proj?'「'+s.proj+'」':'')+'</a>'+(ok?'':'<textarea class="chatta" readonly>'+esc(s.text)+'</textarea>'); }
window.addEventListener('click',function(ev){ if(IS_PHONE||ev.defaultPrevented)return; /* 先讓「已開過對話」查核跑完，再出選擇 */ var t=ev.target; if(!t||!t.closest)return;
  var dk=t.closest('[data-dkpick]'); if(dk){ ev.preventDefault(); ev.stopPropagation(); var sp=dk.closest('.dkc'), b=sp&&sp._b; if(!b)return; var how=dk.dataset.dkpick;
    if(how==='x'){ sp.replaceWith(b); return; }
    if(how==='web'){ sp.replaceWith(b); b.dataset.dkok='1'; if(b.dataset.ev)EVOK[b.dataset.ev]=Date.now(); b.click(); liveStart(b); return; } /* v3.89：先開、後寫開始行 */
    var s=dkSrc(b); if(!s)return; var url=dkUrl(s.id);
    function fin(ok){ dkDone(sp,s,ok); if(ok||!s.text)dkGo(url); liveStart(b); } /* v3.89：叫出桌面版後寫開始行；v1.2.2：複製失敗不開，由本人複製後按連結 */
    if(!s.text)return fin(true); try{ navigator.clipboard.writeText(s.text).then(function(){ fin(true); },function(){ fin(false); }); }catch(_){ fin(false); } return; }
  var b=t.closest('a.chatbtn,button.chatbtn[data-chatcopy]'); if(!b||b.classList.contains('go'))return; if(b.dataset.dkok){ delete b.dataset.dkok; return; } if(!dkSrc(b))return;
  ev.preventDefault(); ev.stopPropagation(); var sp=document.createElement('span'); sp.className='dkc'; sp._b=b;
  sp.innerHTML='<span class="gmsg">開到：</span><button type="button" class="mini" data-dkpick="dk">桌面版</button><button type="button" class="mini" data-dkpick="web">瀏覽器</button><button type="button" class="mini" data-dkpick="x">取消</button>'; b.replaceWith(sp); },true);
/* v3.89 方案 A：開對話最後一步寫開始行——只寫回訪與「開：」（按鈕帶 data-ev；行動提醒、「辦：」沒有），「開：請假」「開：加班申請」不寫；先開對話、後寫日曆，寫入失敗不擋開啟；頁面正在讀寫時等最多 30 秒 */
var AGAIN={}, PENDR=false;
function liveStart(b){ var k=b&&b.dataset&&b.dataset.ev; if(!k)return; var p=k.split('|'), e=EVX[p[1]]||FX[p[1]]||null, ag=!!(AGAIN[k]&&Date.now()-AGAIN[k]<600000); delete AGAIN[k];
  if(e&&(e.lvFork||e.liveEv||SM.LVFORK_RE.test(e.title||'')||!(e.fork||(e.v2&&!e.v2rem))))return;
  liveRun([{type:'livestart',calId:p[0],id:p[1],again:ag}],'開對話，寫開始行'+(e?'：'+e.title:''),0); }
function liveRun(ops,what,n){ if(busy||writing){ if(n<60)return void setTimeout(function(){ liveRun(ops,what,n+1); },500); status('<span class="err">對話已開；頁面忙著讀寫日曆，開始行沒寫，請到對話裡照規則補</span>'); return; } if(!ops.every(allowed)){ hint('這本日曆本頁不能寫，開始行沒寫'); return; } commit(ops,what,false,false,'',{keepUi:true}); }
function liveRe(){ if(PENDR&&document.visibilityState!=='hidden'&&!busy&&!writing)render(); }
window.addEventListener('focus',liveRe); document.addEventListener('visibilitychange',liveRe);
function slotName(k,x){ var d=(x&&x.slots)?x:view.day, s=d.slots.filter(function(z){return z.k===k})[0]; return s?s.t:k; }
/* v1.8：卡片寫出所屬對話名稱；打勾後待覆核的寫「待回…覆核」 */
function convLine(e){ var h=convLine0(e)+depLine(e)+peerLine(e)+frzLine(e)+endLine(e), n=SM.delayN(e); if(n){ var t='<span class="dly">已延期 '+n+' 次</span>'; h=h?h.replace(/<\/div>$/,t.replace('class="dly">','class="dly dly2">｜')+'</div>'):'<div class="conv">'+t+'</div>'; } return depAfter(e,h); }
/* v3.57 規格【十八】第 6 條 (3)：小面板在延期字樣接好之後才插到「等：」那行正下方，延期字樣不會跑進小面板 */
function depAfter(e,h){ if(DEPV!==e.id)return h; var w=wtOf(e); if(!w)return h; var v=depView(e,w), k=h.indexOf('<div class="conv dep">'); if(k<0)return h+v; var j=h.indexOf('</div>',k); return j<0?h+v:h.slice(0,j+6)+v+h.slice(j+6); } /* v2.07；v2.51：前面有所屬文字時加間隔 */
/* v2.25 規格【十四】第 9 條：回訪與「開：」最後一行是收工、結案、重做完成或頁面補記的結束行時，卡片不變、加一行灰字「已結束 …」；交棒、退回待重做不標；下一行開始行出現即不顯示 */
var END_SHOW_RE=/^(?!交棒|退回待重做)/; /* v3.05 L5 規格【十四】第 9 條：交棒（含「交棒，續」）、退回待重做以外的結束行都顯示，原因不限字樣 */
function endLine(e){ var m=e.liveMark; if(e.sched){ var lt=schedLate(e); return '<div class="conv endl">'+(lt?'<span class="bad">':'')+esc('等排程 '+schedTxt(e)+(lt?'，已過 '+schedPast(e)+' 分沒回來':''))+(lt?'</span>':'')+'</div>'; } /* v3.37 規格 v3.81【十四】第 9 條 */ if(!m||m.kind!=='end'||e.liveEv||!e.v2||e.kind!=='claude'||e.v2rem&&!e.fork||!END_SHOW_RE.test(m.why||''))return '';
  var ed=m.at.slice(5,10).replace('-','/'), et=m.at.slice(11), t;
  if(m.patch)t='已結束 '+ed+' '+et+'（補記）';
  else { var sp=m.from?(m.from.slice(0,10)===m.at.slice(0,10)?ed+' '+m.from.slice(11)+'–'+et:m.from.slice(5,10).replace('-','/')+' '+m.from.slice(11)+'–'+ed+' '+et):ed+' '+et; t='已結束 '+sp+'，實際 '+(m.actual!=null?m.actual+' 分':'未記開始')+'（'+m.why+'）'; }
  return '<div class="conv endl">'+esc(t)+'</div>'; }
function convLine0(e){ if(e.fmtBad)return '<div class="conv"><span class="flag">格式異常</span>｜'+(e.fmtProj?'專案「'+esc(e.fmtProj)+'」不在頁面的專案對照表；專案改過名時，照原則第四節同步改頁面':'缺「① 專案｜」，類型未判定，請修正事件說明')+'</div>'; var nm=e.kind==='claude'?e.body:e.oldRev?String((e.raw.attachments||[]).filter(function(a){return /\.md$/i.test(a.title||'')})[0].title||'').replace(/^\d{4}[-\/]\d{2}[-\/]\d{2}\s*-\s*/,'').replace(/\.md$/i,''):'';
  if(!nm)return ''; var pend=isPending(e); if(e.oldRev&&nm===e.title)return ''; /* 舊對話名稱與標題相同就不重複 */
  if(pend)return '<div class="conv pend">✓ 已標完成，待回「'+esc(nm)+'」覆核</div>';
  /* v2.02：所屬列依類型標示（規格【三】第 3 條 (7)）：回訪「對話：」、行動提醒「歸屬：」加對到的回訪、「開：」「上游：」（無則不顯示）、舊格式「舊對話：」 */
  if(e.v2&&e.fork&&/^無$/.test(nm))return '';
  var lb=e.oldRev?'舊對話：':!e.v2?'對話：':e.fork?'上游：':e.liveEv?'對話：':e.v2rem?'歸屬：':'對話：';
  if(lb==='對話：'&&nm===dn(e)&&e.project)return '<div class="conv">'+esc(e.project)+'</div>';
  return '<div class="conv">'+lb+esc(nm)+(e.project&&!e.oldRev?'<small>｜'+esc(e.project)+'</small>':'')+(e.v2&&e.v2rem&&!e.fork&&!e.liveEv?remVisit(e):'')+'</div>'; }
/* v2.02：行動提醒對到同歸屬、未打勾未結案的回訪事件，取日期最早一筆；只比對已讀到的事件（掃描到今天後 10 天，找事件開過則到 60 天） */
function remVisit(e){ var pool=(typeof ALL!=='undefined'&&ALL?ALL:[]); try{ if(FIND&&FIND.far)pool=pool.concat(farEvents()); }catch(x){}
  var seen={}, rs=pool.filter(function(r){ if(!r||!r.v2||r.v2rem||r.done||r.check||r.owner!==e.owner||seen[r.id])return false; seen[r.id]=1; return true; }).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0});
  if(!rs.length)return !xp[e.id]?'':'<small class="na">｜'+((FIND&&FIND.far)?'60':'10')+' 天內無回訪事件</small>';
  var r=rs[0], t='→ 回訪 '+md(r.date);
  return '<small>｜'+(r.url?'<a target="_blank" rel="noopener" href="'+esc(r.url)+'" title="'+esc(r.summary||r.title||'')+'">'+t+'</a>':t)+'</small>'; }
function pendN(a){ var n=a.filter(isPending).length; return n?'（待覆核 '+n+'）':''; } /* v2.00 */
function isPending(e){ return e.kind==='claude'&&e.check&&!!e.markDate&&e.markBy!=='行程管理器'&&!e.reviewed; }
/* v2.39 規格【三】第 3 條 (10)：行動提醒與自建事件展開後顯示事件說明內文（去掉第一行 ①、「② 」前綴與機器行；超過 300 字截斷） */
function remText(e){ if(e&&e.isPxRem)return ''; if(!((e.v2rem&&!e.fork&&!e.liveEv)||e.kind==='sched'))return ''; if(e.ro||e.holiday||e.isLeave||e.fmtBad)return '';
  var mach=/^\s*(?:\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s|預計工時[：:]|日期固定|等候[：:]|重要度[：:][ \t]*(?:高|低)[ \t]*$)/; /* v3.85 加等候行 */ /* v2.39：MACH_RE 在別的範圍讀不到，這裡放同款規則 */
  var raw=plainDsc(e).split('\n'), inMsg=false, ls=[]; /* v3.10：「送到：」行與「訊息全文：」段另外顯示，不算進內容 */
  raw.forEach(function(l){ if(/^\s*訊息全文[：:]/.test(l)&&e.kind==='claude'){ inMsg=true; return; } if(inMsg){ if(mach.test(l))inMsg=false; else return; } if(e.kind==='claude'&&/^\s*送到[：:]/.test(l))return; l=l.replace(/\s+$/,''); if(l.trim()&&!mach.test(l))ls.push(l); });
  if(e.kind==='claude'&&ls.length&&/^\s*①/.test(ls[0]))ls.shift();
  return ls.map(function(l){return l.replace(/^\s*②\s*/,'')}).join('\n').trim(); }
function remBody(e){ var s=remText(e), m=remMsg(e), h='';
  if(s){ var cut=s.length>300; if(cut)s=s.slice(0,300);
    h=esc(s).replace(/https?:\/\/[^\s<]+/g,function(u){ return '<a target="_blank" rel="noopener" href="'+u+'">'+u+'</a>'; });
    h='<div class="rbody">'+h+(cut?'…<small class="na">（全文請按查閱日曆）</small>':'')+'</div>'; }
  if(m)h+='<div class="msgbox"><div class="mh"><span>'+(m.to?'送到：'+esc(m.to):'訊息全文')+'</span>'+msgBtn(m)+'</div><div class="mt">'+esc(m.text)+'</div></div>'; /* v3.10 規格【三】第 3 條 (10)：訊息完整顯示，不截 300 字 */
  return h; }
/* v3.10 規格【二】第 5 條、【三】第 3 條 (10)：行動提醒說明的「送到：」「訊息全文：」段（寫法見收工本體第四節） */
function plainDsc(e){ return String(e.dsc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&'); }
function remMsg(e){ if(e&&e.isPxRem){ var pt=plainDsc(e).replace(/\r/g,'').replace(SM.PXKEEP_RE,'').replace(/^\n+|\s+$/g,''); return pt?{to:S.wife.label+(S.wife.channel?'（'+S.wife.channel+'）':''),text:pt}:null; } /* v3.21 規格【八】第 1 條 (12)：代記星星複製整段說明 */ if(!e||e.kind!=='claude'||!(e.v2rem&&!e.fork&&!e.liveEv)||e.ro)return null;
  var mach=/^\s*(?:\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s|預計工時[：:]|日期固定|等候[：:]|重要度[：:][ \t]*(?:高|低)[ \t]*$)/, ls=plainDsc(e).split('\n'), to='', st=-1, i, m;
  for(i=0;i<ls.length;i++){ if(/^\s*訊息全文[：:]/.test(ls[i])){ st=i; break; } m=ls[i].match(/^\s*送到[：:]\s*(.*)$/); if(m)to=m[1].trim(); }
  if(st<0)return null; var out=[], f=ls[st].replace(/^\s*訊息全文[：:]\s*/,''); if(f)out.push(f);
  for(i=st+1;i<ls.length;i++){ if(mach.test(ls[i]))break; out.push(ls[i].replace(/\s+$/,'')); }
  var t=out.join('\n').replace(/^\n+|\n+$/g,''); return t?{to:to,text:t}:null; }
var MSGS={}, MSGN=0;
function msgBtn(m){ var k='m'+(MSGN++); MSGS[k]=m; return '<button type="button" class="mini" data-msgcopy="'+k+'" title="把訊息全文複製到剪貼簿'+(m.to?'，送到：'+esc(m.to):'')+'">複製訊息</button>'; }
document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-msgcopy]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); var m=MSGS[b.dataset.msgcopy]; if(!m)return;
  function bad(){ if(b.nextElementSibling&&b.nextElementSibling.classList.contains('msgta'))return; var ta=document.createElement('textarea'); ta.className='msgta'; ta.readOnly=true; ta.value=m.text; b.after(ta); try{ ta.focus(); ta.select(); }catch(_){} note('無法自動複製；請在下方文字框全選複製'); }
  try{ navigator.clipboard.writeText(m.text).then(function(){ note('訊息已複製'+(m.to?'，送到：'+esc(m.to):'')); },bad); }catch(_){ bad(); } },true);
var ENDP_TIP='在說明加一行「對話結束（頁面）實際 N 分」（N＝現在減最後一行開始時刻）；「進行中：」事件同時打勾並把結束時刻改成現在，回訪與「開：」不動時刻；可復原'; /* v3.89 */
/* v3.10 規格【二】第 5 條：沒有訊息全文的行動提醒，詳細面板給「開對話」，開場白當場組、不寫日曆、不建「開：」事件 */
function lowOpener(e){ var t=dsum(e).replace(/^✓\s*/,'').trim(), b=remText(e);
  return ['建議模型：Opus/低','命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「辦：'+t+'」','上游：行程管理器｜回報到：無','要做的一件事：幫我完成這筆行動提醒「'+t+'」。','提醒內容：'+(b?'\n'+b:'（說明沒有內容）'),'歸屬：'+(e.owner||'無')+'｜專案：'+(e.project||'未記'),'行動提醒：'+e.id+'｜日曆 '+e.calId,
    '開頭不讀文件；要讀任務文件或其他文件之前先說為什麼。缺什麼先問我；要擬訊息就擬成可直接貼上的段落，放在程式碼區塊。我說做完了，就照收工第四節把這筆提醒標 ✓，即收尾：不寫對話開始與結束標記、不結案、不寫定案報告（原則第八節「辦：」例外）。只做這件事。'].join('\n'); }
function lowChat(e){ return chatBtn0(e.project,lowOpener(e)).replace('class="chatbtn"','class="chatbtn" data-low="1"'); }
/* v1.90：事件、工作檔、舊對話、開對話、開任務文件連結（卡片與找事件面板共用） */
function evLinks(e){
  var links=e.url?['<a target="_blank" rel="noopener" href="'+esc(e.url)+'">查閱日曆</a>']:[]; if(e.docUrl)links.push('<a target="_blank" rel="noopener" href="'+esc(e.docUrl)+'">工作檔</a>'); if(e.oldMd){ var oc=oldConv(e); if(oc)links.unshift('<a target="_blank" rel="noopener" href="'+esc(oc[1])+'" title="舊格式事件：連結取自舊摘要對應表（'+esc(oc[0])+'）">舊對話</a>'); links.push('<a target="_blank" rel="noopener" href="'+esc(e.oldMd)+'">舊摘要</a>'); if(!oc)links.push('<span class="na">對話連結未記錄</span>'); }
  /* v1.85→v1.87：回訪與「開：」事件給「開對話」鈕；行動提醒給「開任務文件」；舊錨點格式的對話連結改名「舊對話」，留到打包退場 */
  if(e.kind==='claude'){ /* v1.87：不再用對話網址；行動提醒給「開任務文件」（所屬回訪的 ⑤） */
    if(e.v2&&!e.v2rem){ if(!e.done&&!e.check){ /* v3.05 甲6：已打勾的回訪不給開對話 */ if(e.sched&&!schedLate(e))links.unshift('<span class="na">等排程 '+esc(schedTxt(e))+'</span>'); else if(e.live&&!e.intr)links.unshift('<span class="na">對話進行中（'+liveSince(e)+' 起）</span>'); else { links.unshift(chatBtn(e.project,wtOpener(e),e)); if(!e.opener)links.push('<span class="na">開場白未記錄</span>'); } } } /* v2.23：進行中不給開對話，可能已中斷後恢復 */
    else if(e.fork){ if(!e.done&&!e.check){ if(e.sched&&!schedLate(e))links.unshift('<span class="na">等排程 '+esc(schedTxt(e))+'</span>'); else if(e.live&&!e.intr)links.unshift('<span class="na">對話進行中（'+liveSince(e)+' 起）</span>'); else { links.unshift(chatBtn(e.project,wtOpener(e),e)); if(!e.opener)links.push('<span class="na">開場白未記錄</span>'); } } }
    else if(e.v2rem){ if(e.taskDoc)links.unshift('<a target="_blank" rel="noopener" href="'+esc(e.taskDoc)+'" title="所屬任務的任務文件">開任務文件</a>'); if(!e.done&&!e.check&&!e.liveEv&&!remMsg(e))links.push(lowChat(e)); } /* v3.10 規格【二】第 5 條 */
    else { var cl=convLinks(e); if(cl)cl.forEach(function(u,i){links.unshift('<a target="_blank" rel="noopener" href="'+esc(u)+'">舊對話'+(cl.length>1?['一','二','三'][i]||'':'')+'</a>')}); else links.push('<span class="na">對話連結未記錄</span>'); } }
  if(e.live&&!e.finished)links.unshift('<button type="button" class="mini" data-w data-endp="'+esc(e.id)+'" title="'+esc(ENDP_TIP)+'">結束</button>'); /* v3.89：補記結束升級為結束 */ /* v2.23 規格【十四】第 13 條；v2.58：進行中展開後一律有，列尾仍只在可能已中斷時（tailAc） */
  sameCands(e).forEach(function(p){ links.push('<button type="button" class="mini" data-w data-same="'+esc(e.id)+'|'+esc(p.id)+'" title="這筆和公司行程是同一件：在'+esc(LBL.family)+'日曆這筆的說明末尾加一行標記，兩筆合成一張卡片；可復原">視為同一件：'+esc(p.title)+' '+hm(p.s)+'–'+hm(p.e)+'</button>'); }); /* v3.09 規格【三】第 3 條 (13) */
  var sf=e.calId===FAM_ID&&e.sameId?e:e.sameFam; if(sf&&!e.sameHost)links.push('<button type="button" class="mini" data-w data-sameoff="'+esc(sf.id)+'" title="刪掉'+esc(LBL.family)+'日曆那筆說明裡的同一件標記行，兩筆恢復分開顯示；可復原">取消同一件</button>');
  if(canLv(e))links.push('<button type="button" class="mini lvb" data-w data-lv="'+esc(e.id)+'" title="在'+esc(LBL.family)+'日曆標記請假，可選要不要建「開：請假」到 Claude 擬請假訊息">請假…</button>'); /* v1.97 */
  return links; }
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){ if(pkW.fs)return; pkW.c=null; [].forEach.call(document.querySelectorAll('select.pk'),function(s){ var o=s.options[0]; if(o)s.style.width=pkW(o.text)+'px'; }); }); /* v3.77：字型載入後重量一次 */
function pkW(t){ if(pkW.fs==null)pkW.fs=!!(window.CSS&&CSS.supports&&CSS.supports('field-sizing','content')); if(pkW.fs)return 0; /* v3.77：瀏覽器支援 field-sizing 時由 CSS 依提示字定寬，不量 */ var w=0; try{ var c=pkW.c||(pkW.c=document.createElement('canvas').getContext('2d')), el=document.getElementById('app')||document.body; c.font='400 13px '+getComputedStyle(el).fontFamily; w=c.measureText(t).width; }catch(_){ w=String(t).length*13; } return Math.ceil(w)+40; } /* v3.75：動作選單寬＝提示字寬＋左右內距 10/26＋框線＋2px 餘裕 */
function card(e,col,day,dn){ /* v1.96：dn＝放在「已完成」區塊，改單行 */
  var open=!!xp[e.id];
  var s=view.sim[e.id]||null, r=e.rule, work=day.work;
  var timeTxt=e.allday?(e.span>1?'跨 '+e.span+' 天':'全天'):hm(e.s)+'–'+e.endTime;
  var liveTag=(e.live?(e.intr?'<span class="late"'+(e.intrBy?' title="同任務的「進行中：'+esc(e.intrBy.name)+'」已於 '+esc(e.intrBy.at)+' 結束"':'')+'>可能已中斷</span>':'<span class="par">進行中 '+liveSince(e)+' 起</span>'):''); /* v2.23 */
  var cls='card '+(saving[e.id]?'saving ':'')+e.g+(e.movable?'':' fixed')+(e.finished?' finished':'')+(isPending(e)?' pend':'')+(s&&s.over?' over':'')+(e.isLeave?' leave':'')+(e.grp&&!e.finished&&!dn?' pg pg'+(e.grp%3):'');
  var pmk=e.grp&&!e.finished?'<span class="pmk">並行</span>':''; /* v2.27 規格【十五】第 6 條：620px 以下標題前加「並行」，左側直線串起同組（CSS 只在 620px 以下顯示） */
  var est='';
  if(e.allday&&!e.holiday&&e.span===1&&!e.isLeave){
    if(e.movable&&!e.finished){ var sug=r.est;
      est='<label class="est">預計 <select data-w data-est="'+esc(e.id)+'" aria-label="預計工時：'+esc(e.title)+'">'+(e.est==null?'<option value="" selected>暫估 30 分</option>':'')
        +SM.EST_OPTS.map(function(o){ var k=sug.indexOf(o); return '<option value="'+o+'"'+(e.est===o?' selected':'')+'>'+dur(o*60)+(k>=0?'（建議'+LETTER[k]+'）':'')+'</option>'}).join('')+'</select></label>'; }
    else est='<span class="est">'+(e.est!=null?dur(e.est*60):'暫估 30 分')+'</span>'; }
  else if(!e.allday) est='<span class="est">'+dur(e.dur)+'</span>';
  var ldTk=(canSelf(e)||e.selfMark)&&col!=='early'?'<label class="ldl'+(e.selfMark?' on':'')+'" title="'+(e.selfMark?'取消完成：還原日曆標題與顏色，並在說明加註取消紀錄':'標記完成：在日曆標題加 ✓、改為灰色並加註紀錄；可再取消')+'"><input type="checkbox" class="tk ld" data-w data-stk="'+esc(e.id)+'"'+(e.selfMark?' checked':'')+' aria-label="'+(e.selfMark?'取消完成：':'標記完成：')+esc(e.title)+'">'+(e.selfMark?'已完成':'完成')+'</label>'
    :canIgn(e)&&col!=='early'?ignTk(e):canLocal(e)&&col!=='early'?'<label class="ldl'+(e.localDone?' on':'')+'" title="已提前結束或完成：只記在這台裝置，不改日曆；空出的時間可再安排"><input type="checkbox" class="tk ld" data-w data-ld="'+esc(e.id)+'"'+(e.localDone?' checked':'')+' aria-label="'+(e.localDone?'取消提前結束：':'提前結束：')+esc(e.title)+'">'+(e.allday?(e.localDone?'已完成':'完成'):(e.localDone?'已結束':'提前結束'))+'</label>':'';
  if(e.lvFork&&!e.check&&!e.done&&col!=='early')ldTk='<label class="ldl'+(e.lvSent?' on':'')+'" title="'+(e.lvSent?'取消已送出：在說明加註取消紀錄':(SM.OTFORK_RE.test(e.title)?'NUEIP 加班單已按確定送出':'請假訊息已傳給對方')+'：在說明加註紀錄並收進已完成，不需結案')+'"><input type="checkbox" class="tk ld" data-w data-lvs="'+esc(e.id)+'"'+(e.lvSent?' checked':'')+' aria-label="'+(e.lvSent?'取消已送出：':'已送出：')+esc(e.title)+'">已送出</label>'; /* v1.97 */
  var tk=canLocal(e)?'':(e.canTick||e.canUntick)?'<input type="checkbox" class="tk" data-w data-tick="'+esc(e.id)+'"'+(e.check?' checked':'')+' aria-label="'+(e.check?'取消標記：':'標記完成：')+esc(e.title)+'" title="'+(e.check?'取消標記':'標記完成，待回對話覆核')+'">':'';
  if(dn){ var dst=(e.liveEv&&e.liveEnd)?(e.liveEnd.patch?'已結束（補記）':'已結束 實際 '+(e.liveEnd.actual!=null?e.liveEnd.actual+' 分':'未記開始')):isPending(e)?'待回「'+esc(e.body||e.title)+'」覆核':e.ignored?'已忽略'+(e.allday?'':e.keepCount?'・計入':'・不計'):e.localDone?(e.allday?'本機完成':'本機提前結束'):e.pastFixed?'已結束':e.selfMark?'已標記完成':e.lvDone?'已請假':(e.lvFork&&e.lvSent)?'已送出':'';
    if(e.lvDone&&e.date>=model.today)ldTk+='<button type="button" class="mini" data-w data-lvx="'+esc(e.id)+'">取消請假</button>'; /* v1.97 */
    return '<article class="'+cls+' done1" data-id="'+esc(e.id)+'" data-col="'+col+'"><div class="d1">'+tk+'<span class="tm">'+timeTxt+'</span>'+(e.url?'<a class="ttl" target="_blank" rel="noopener" href="'+esc(e.url)+'" title="開日曆事件">'+esc(dsum(e))+'</a>':'<span class="ttl">'+esc(dsum(e))+'</span>')+'<span class="tag">'+esc(e.holiday?'假日':e.cal)+'</span>'+(dst?'<span class="dst'+(isPending(e)?' pend':'')+'">'+dst+'</span>':'')+(ldTk?'<span class="tr">'+ldTk+'</span>':'')+'</div></article>'; }
  var links=evLinks(e); /* v1.90：連結抽成 evLinks，找事件面板共用 */
  var badge=s&&!e.finished?'<span class="no" title="建議第 '+s.n+' 件">#'+s.n+'</span>':'';
  var imp=(!e.finished&&!e.holiday&&e.movable)?'<span class="imp i'+IMPK[r.imp]+'" title="'+esc(r.why||'一般')+'">'+r.imp+'</span>':'';
  var tipHtml='';
  if(!e.finished&&!e.isLeave){
    if(s&&s.over)tipHtml='<p class="tip warnline">今天排不下'+(view.dates[0]?'，建議改到 '+md(view.dates[0])+' 週'+SM.wdName(view.dates[0])+'（建議A）':'')+'</p>';
    if(e.oldRev)tipHtml+='<p class="tip">舊格式的對話回訪：這裡只安排時間；完成與否請回該對話收工或結案</p>';
    if(r.why&&e.movable)tipHtml+='<p class="tip">依據：'+esc(r.why)+'</p>';
  }
  var acts='', b=[], mvBtns='';
  if(e.canDelete&&!e.allday) b.push('<button type="button" class="mini" data-w data-del="'+esc(e.id)+'">取消請假</button>');
  if(!e.finished&&!e.isLeave&&!e.isRev&&!e.oldRev&&col!=='early'){ if(!e.movable&&e.fixDate)b.push('<button type="button" class="mini" data-w data-unfixd="'+esc(e.id)+'">取消固定</button>'); if(e.movable&&!e.allday&&e.kind!=='claude'&&!e.oldRev&&!e.fmtBad&&!e.overdue&&!e.stale&&col!=='stale'&&(day.date>model.today||(day.date===model.today&&e.e>nowMin())))b.push('<button type="button" class="mini" data-w data-fixd1="'+esc(e.id)+'" title="預約、活動這類只能在這個時間的事；固定後規劃排程與順延都不會移動它">固定這天</button>'); } /* v1.74；v2.68 固定這天回復：只給還沒結束的自建定時事件，按兩次才寫 */
  if(col!=='early'&&!e.finished&&!e.ro&&!e.holiday&&!e.isLeave&&!e.recur&&!e.liveEv&&e.calId!==ARC_CAL&&(e.kind==='claude'||e.movable))b.push('<label class="est" title="你標的壓過規則；在說明寫一行「重要度：高／低」，選「照規則」拿掉這行">重要度 <select data-w data-impset="'+esc(e.id)+'" aria-label="重要度：'+esc(e.title)+'"><option value=""'+(e.impSet?'':' selected')+'>照規則'+(e.impSet?'':'（'+((e.rule&&e.rule.imp)||'中')+'）')+'</option><option value="高"'+(e.impSet==='高'?' selected':'')+'>高</option><option value="低"'+(e.impSet==='低'?' selected':'')+'>低</option></select></label>'); /* GitHub v1.2.0 規格 v4.41【三】第 6 條 */
  if(col!=='early'&&holdCan(e))b.push(HOLDF&&HOLDF.id===e.id?holdForm(e):'<button type="button" class="mini" data-w data-hold1="'+esc(e.id)+'" title="在等別人回覆或交件：在說明寫一行「等候：」，收進等待中，不判逾期、不改期；按兩次才展開">標為等候</button>'); /* v3.85 規格【十八】第 12 條 */
  if(col==='early'){
    b.push('<button type="button" class="mini primary" data-w data-early="'+esc(e.id)+'">提前到'+(day.date===model.today?'今天':md(day.date))+'（待安排）</button>');
    b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="提前排進哪個時段：'+esc(e.title)+'"><option value="">提前排入時段…</option>'+day.slots.filter(function(x){ if(x.fixed)return false; return SM.slotCap(day.events,x,day.date,model.today,nowMin()).left>=15; }).map(function(x){ return '<option value="'+x.k+'">'+x.t+'</option>'; }).join('')+'</select>');
    tipHtml='<p class="tip">'+esc(md(day.date))+' 還有 '+dur(Math.round(freeMin(day)))+' 空檔，這件原排 '+md(e.date)+'，可以提前做；不提前則不必處理'+((e.isRev||e.oldRev)?'。回訪提前後以日曆日期為準':'')+'</p>'+tipHtml;
  } else if(e.movable&&!e.finished){
    if(col==='all'||col==='stale'){
      if(col==='stale'&&e.pp)b.push('<button type="button" class="mini primary" data-w data-pp="'+esc(e.id)+'">'+(e.pp.allday?'移回待安排':'順延到 '+hm(e.pp.s)+'–'+hm(e.pp.e))+'</button>');
      var pref=(s&&s.pref&&s.pref.length)?s.pref.slice():[], first=s&&s.slot?s.slot:null, order=[];
      if(first)order.push(first); pref.forEach(function(k){ if(order.indexOf(k)<0)order.push(k); });
      if(col==='stale'&&!(e.pp&&e.pp.allday))b.push('<button type="button" class="mini" data-w data-to="all" data-id="'+esc(e.id)+'">移回待安排</button>');
      b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="排到哪個時段：'+esc(e.title)+'"><option value="">排入時段…</option>'+day.slots.filter(function(x){return !x.fixed&&!(day.date===model.today&&x.w[1]<=nowMin())}).map(function(x){ var k=order.indexOf(x.k); return '<option value="'+x.k+'">'+x.t+(k>=0&&k<3&&!(s&&s.over&&k===0&&!first)?'（建議'+LETTER[k]+'）':'')+'</option>'; }).join('')+'</select>');
    } else {
      var ord=(view.mvf&&view.mvf[col])||[], oi=ord.indexOf(e.id), cu=oi>0, cd=oi>=0&&oi<ord.length-1, nbU=cu&&!mvOk(EVX[ord[oi-1]]), nbD=cd&&!mvOk(EVX[ord[oi+1]]); if(!e.movable||e.finished||e.grp){ cu=false; cd=false; }
      mvBtns='<span class="mvb"><button type="button" class="ic" data-w'+(cu?'':' data-off="1"')+' data-mv="-1" data-id="'+esc(e.id)+'" aria-label="上移：'+esc(e.title)+'" title="'+(cu?(nbU?'移到上面固定行程之前':'和上一件互換'):'上面沒有可互換的事件')+'">↑</button><button type="button" class="ic" data-w'+(cd?'':' data-off="1"')+' data-mv="1" data-id="'+esc(e.id)+'" aria-label="下移：'+esc(e.title)+'" title="'+(cd?(nbD?'移到下方固定行程之後，其後的事順延':'和下一件互換'):'下面沒有可互換的事件')+'">↓</button></span>'; if(e.grp)mvBtns=mvBtns.replace(/title="[^"]*"/g,'title="並行中；要拆開請用排入時段或移回待安排"'); /* v2.23 */
      var others=day.slots.filter(function(x){return !x.fixed&&x.k!==col&&!(day.date===model.today&&x.w[1]<=nowMin())}); /* v1.21：定時事件也能換時段（手機不能拖曳，原本只能先移回待安排再排） */
      if(others.length)b.push('<select class="mini" data-w data-place="'+esc(e.id)+'" aria-label="換到其他時段：'+esc(e.title)+'"><option value="">換時段…</option>'+others.map(function(x){return '<option value="'+x.k+'">'+x.t+'（'+hm(Math.max(x.w[0],day.date===model.today?SM.ceil5(nowMin()):0))+'–'+hm(x.w[1])+'）</option>'}).join('')+'</select>');
      b.push('<button type="button" class="mini" data-w data-to="all" data-id="'+esc(e.id)+'">移回待安排</button>');
    }
    (function(h){ if(h)b.push(h); })(stackSel(e,day)); /* v2.23 規格【十四】第 5 條 */
    var opts=model.days.filter(function(d){return d.date!==day.date||e.overdue}).map(function(d){ var k=view.dates.indexOf(d.date); if(e.overdue&&d.date===day.date)return '<option value="'+d.date+'">今天（待安排）</option>'; return '<option value="'+d.date+'">'+md(d.date)+' 週'+SM.wdName(d.date)+(d.work?'｜剩 '+dur(Math.max(0,d.left*60)):'｜非工作日')+(d.date===e.date?'｜目前在這天':k>=0?'（建議'+LETTER[k]+'）':'')+'</option>'}).join(''); /* v3.17：可開的事列在今天、日曆上卻在別天時，標出它目前在哪天 */
    b.push('<select class="mini" data-w data-move="'+esc(e.id)+'" aria-label="移到其他日期：'+esc(e.title)+'"><option value="">改日期…</option>'+opts+nwOpt()+'<option value="custom">自訂日期…</option></select>');
  }
  (function(n){ if(n)b.push(n); })(noteHtml(e));
  if(b.length)acts='<div class="acts">'+b.join('')+'</div>';
  if(!e.allday&&e.movable&&!e.finished&&!e.freeRem){ var evw=day.slots.filter(function(x){return x.k==='eve'})[0];
    if(col==='eve'&&e.e>evw.w[1])tipHtml='<p class="tip warnline">超過晚上時段終點（睡前緩衝 '+day.opt.buf+' 分，晚上排到 '+hm(evw.w[1])+'），建議移走</p>'+tipHtml;
    if(col==='morn'&&work&&e.s>=RT.mornWork)tipHtml='<p class="tip warnline">'+hm(RT.mornWork)+' 後要準備出門，建議移走</p>'+tipHtml; }
  if(e.sameGuest)tipHtml='<p class="tip">同一件：含 '+esc(e.sameGuest.cal)+'「'+esc(e.sameGuest.title)+'」'+hm(e.sameGuest.s)+'–'+hm(e.sameGuest.e)+'</p>'+tipHtml; if(e.sameBad)tipHtml='<p class="tip warnline">同一件標記失效：對方的公司行程找不到或已不重疊；按「取消同一件」清掉標記</p>'+tipHtml; /* v3.09 */
  var nestHtml='', rems=view.nest&&view.nest[e.id];
  if(rems){ tipHtml='<p class="tip">今天另有同一對話的提醒 '+rems.length+' 筆，回訪時一起處理</p>'+tipHtml;
    nestHtml='<div class="nest">'+rems.map(function(x){ var sx=view.sim[x.id]; var tk2=(x.canTick||x.canUntick)?'<input type="checkbox" class="tk" data-w data-tick="'+esc(x.id)+'"'+(x.check?' checked':'')+' aria-label="標記完成：'+esc(x.title)+'">':'';
      var ctl='';
      if(x.movable){ ctl=(x.allday?'<select class="mini" data-w data-place="'+esc(x.id)+'" aria-label="排到哪個時段：'+esc(x.title)+'"><option value="">排入時段…</option>'+day.slots.map(function(z){return '<option value="'+z.k+'">'+z.t+'</option>'}).join('')+'</select>':'<button type="button" class="mini" data-w data-to="all" data-id="'+esc(x.id)+'">移回待安排</button>')
        +'<select class="mini" data-w data-move="'+esc(x.id)+'" aria-label="移到其他日期：'+esc(x.title)+'"><option value="">改日期…</option>'+model.days.filter(function(d){return d.date!==day.date}).map(function(d){return '<option value="'+d.date+'">'+md(d.date)+' 週'+SM.wdName(d.date)+(d.date===x.date?'｜目前在這天':'')+'</option>'}).join('')+nwOpt()+'</select>'; }
      return '<div class="sub">'+tk2+(sx?'<span class="no">#'+sx.n+'</span>':'')+'<span class="tm">'+(x.allday?'全天':hm(x.s)+'–'+x.endTime)+'</span><span class="st2">'+esc(dsum(x))+'</span>'+(x.fork&&!x.check&&!x.done?chatBtn(x.project||x.forkProj,wtOpener(x),x):'')+'<a target="_blank" rel="noopener" href="'+esc(x.url)+'">查閱日曆</a>'+(ctl?'<span class="subctl">'+ctl+'</span>':'')+'</div>'; }).join('')+'</div>'; }
  var tag=e.holiday?'假日':e.cal;
  var xpBtn='<button type="button" class="ic xp" data-xp="'+esc(e.id)+'" aria-expanded="'+open+'" aria-label="'+(open?'收合':'展開')+'：'+esc(e.title)+'" title="'+(open?'收合':'展開：內容、預計工時、依據與操作')+'">'+(open?'◂':'▸')+'</button>';
  var flag=(s&&s.over&&!e.finished)?'<span class="flag">排不下</span>':'';
  var rt=(!e.allday||e.overdue)&&!e.allday&&e.movable&&!e.finished&&!e.stale&&!e.live?remTxt(e.rem):'', remSp=rt?'<span class="rem'+(e.rem.mode==='none'?' none':'')+'" title="日曆跳手機／手錶通知的時間">'+rt+'</span>':'';
  var more=!!(acts||tipHtml||nestHtml||/<select/.test(est)||(e.movable&&!e.finished&&!e.isLeave&&(e.span||1)===1&&!e.holiday)); if(!more){ open=true; xpBtn='<span class="ic xp nox" aria-hidden="true"></span>'; } /* v1.76：展開後沒有更多內容的卡片（固定行程、已完成）直接顯示全文、不給展開鈕 */
  if(!open){ var estTxt=e.allday&&!e.holiday&&e.span===1&&!e.isLeave?(e.est!=null?dur(e.est*60):'暫估 30 分'):(!e.allday?dur(e.dur):'');
    var nestTxt=rems?'<span class="flag soft">＋同對話提醒 '+rems.length+'</span>':'';
    return '<article class="'+cls+' compact" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(e.movable&&!e.finished?' draggable="true"':'')+'>'+xpBtn
      +'<div class="top">'+badge+imp+tk+(col==='early'?'<span class="early">可提前｜原 '+md(e.date)+' 週'+SM.wdName(e.date)+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':'')+'<span class="tm">'+timeTxt+'</span>'+liveTag+'<span class="tag">'+esc(tag)+'</span>'+(e.role!=='行程'?'<span class="role">'+e.role+'</span>':'')+'<span class="tr">'+ldTk+mvBtns+'</span></div>'
      +'<div class="ttl">'+pmk+esc(dsum(e))+'</div>'+convLine(e)
      +'<div class="meta">'+(estTxt?'<span class="est">'+estTxt+'</span>':'')+remSp+flag+nestTxt+'<span class="lk">'+links.join('')+'</span></div></article>'; }
  /* v2.45 規格【三】第 3 條：展開版改版；v3.75：標題、灰字資訊列（含預計工時）、動作一列、改時間一行、最後小灰字（所屬、狀態、依據） */
  var lateTag=col==='early'?'<span class="early">可提前｜原 '+md(e.date)+' 週'+SM.wdName(e.date)+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':'';
  var estSel=/<select/.test(est), estTx=estSel?'':est.replace(/<[^>]+>/g,'');
  var cx0=convLine0(e), cxPj=''; if(cx0&&!/class="conv pend"|class="flag"/.test(cx0)&&/^<div class="conv">[\s\S]*<\/div>$/.test(cx0)){ cxPj='<span class="cx-pj">'+cx0.slice(18,-6)+'</span>'; cx0=''; } /* v3.77：所屬列文字接在灰字資訊列的日曆後 */
  var mi=[lateTag,'<span class="tm">'+timeTxt+(estTx?'（'+estTx+'）':'')+'</span>',badge,imp,'<span class="tag">'+esc(tag)+'</span>',cxPj,e.role!=='行程'?'<span class="role">類型 '+e.role+'</span>':'',remSp,liveTag,flag,(e.fixedWhy&&!e.isLeave?'<span class="why">固定：'+e.fixedWhy+'</span>':'')].filter(Boolean);
  var mvG=mvBtns?mvBtns.replace(/class="ic"/g,'class="mini"').replace('>↑<','>↑ 上移<').replace('>↓<','>↓ 下移<'):'';
  if(estSel&&e.est==null)mi.push('<span class="est">預計 暫估</span>'); /* v3.78：全天事件的預計工時併入改時間列的「長度」，灰字列只在未設時標「預計 暫估」 */ /* v3.75：預計工時接在灰字資訊列末 */
  var lkI=-1; links.forEach(function(l,i){ if(lkI<0&&/>查閱日曆<\/a>/.test(l))lkI=i; }); var lkA=lkI<0?links.slice():links.slice(0,lkI), lkZ=lkI<0?[]:links.slice(lkI).filter(function(l){ if(/chatbtn|data-gate/.test(l)){ lkA.push(l); return false; } return true; }); /* v3.75：開對話等主要動作在前、查閱日曆等連結在後 */
  var mvH=[], mvO={p:[],s:[],d:[]}, mvAt=-1, bb=[], back=[]; /* v3.76 規格【三】第 3 條 (11)：換時段、排入時段、疊在、改日期合成一個「移到…」；原本的選單藏在 .mvh 裡，選了轉給它們照舊處理 */
  b.forEach(function(h){ var m=/^<select class="mini" data-w data-(place|stack|move)="[^"]*"[^>]*>([\s\S]*)<\/select>$/.exec(h);
    if(m){ var k={place:'p',stack:'s',move:'d'}[m[1]]; if(mvAt<0){ mvAt=bb.length; bb.push(''); } mvH.push(h); mvO[k].push(m[2].replace(/^<option value="">[^<]*<\/option>/,'').replace(/<option value="/g,'<option value="'+k+':')); return; }
    if(/>移回待安排<\/button>$/.test(h)){ back.push((col==='all'||col==='stale')&&!e.allday?h.replace('>移回待安排</button>',' data-ppl="拿掉時間">拿掉時間</button>'):h); return; } bb.push(h); }) /* v3.78：待安排清單裡的定時事件（逾時、逾期沒能順延），這顆鈕是拿掉時間變全天，改叫「拿掉時間」；處理不變 */;
  if(mvAt>=0){ var mvGrp=[['p',(day.date===model.today?'今天':md(day.date)+' ')+((col==='all'||col==='stale'||col==='early')?'的時段':'其他時段')],['s','疊在某件上'],['d','其他日子']], mvOh='';
    mvGrp.forEach(function(g){ var o=mvO[g[0]].join(''); if(o)mvOh+='<option value="-'+g[0]+'" disabled class="grp">'+g[1]+'</option>'+o; });
    bb[mvAt]=(mvOh?'<select class="mini" data-w data-mvall="'+esc(e.id)+'" aria-label="移到：'+esc(e.title)+'"><option value="">移到…</option>'+mvOh+'</select>':'')+'<span class="mvh" hidden>'+mvH.join('')+'</span>'; }
  var lkL=lkZ.filter(function(l){ return !/^<button/.test(l); }); lkZ=lkZ.filter(function(l){ return /^<button/.test(l); }); mi=mi.concat(lkL); /* v3.78：查閱日曆等純連結移到灰字資訊列最後 */
  var grid=(lkA.join('')+back.map(function(h){ return h.replace('class="mini','class="mini cx-bk2'); }).join('')+bb.join('')+mvG+lkZ.join('')).replace(/<select class="mini"([^>]*)><option value="">([^<]*…)<\/option>/g,function(m,a,t){ return '<select class="mini pk"'+a+(function(w){ return w?' style="width:'+w+'px"':''; })(pkW(t))+'><option value="">'+t+'</option>'; }); /* v3.75：框內固定顯示「…」提示字、選了就動作的選單（換時段…、排入時段…、疊在…、改日期…），寬度只到提示字本身 */
  var canRt=e.movable&&!e.finished&&!e.isLeave&&(e.span||1)===1&&!e.holiday;
  var cxJ=[], cxE=endLine(e), cxD=SM.delayN(e); if(cxE)cxJ.push(cxE.replace(/^<div class="conv endl">/,'').replace(/<\/div>$/,'')); if(cxD)cxJ.push('已延期 '+cxD+' 次'); /* v3.77：已結束、已延期、狀態、依據併成一行小灰字 */
  if(e.localDone)cxJ.push('已提前結束（只記在這台裝置，日曆未改）'); if(e.ignored)cxJ.push('已忽略（只記在這台裝置，日曆未改）'+(e.allday?'':e.keepCount?'，時間計入':'，時間不計')); if(e.selfMark)cxJ.push('已在日曆標記完成'+(e.markDate?'（'+md(e.markDate)+'）':'')); if(e.pastFixed)cxJ.push('已結束（固定行程，自動收起）');
  tipHtml.replace(/<p class="tip([^"]*)">([\s\S]*?)<\/p>/g,function(m,c,t){ cxJ.push(/warnline/.test(c)?'<span class="warnline">'+t+'</span>':t); return ''; });
  var cxNh=noteHtml(e), cxNt=((cxNh.match(/<b class="td-q">[\s\S]*?<\/b>/)||[''])[0])+((cxNh.match(/<small class="notev">[\s\S]*?<\/small>/)||[''])[0]);
  var cxN=depAfter(e,cx0+depLine(e)+peerLine(e)+frzLine(e))+(cxJ.length?'<div class="conv cx-j">'+cxJ.join(' · ')+'</div>':'')+(cxNt?'<div class="cx-nt">'+cxNt+'</div>':'')+remBody(e);
  return '<article class="'+cls+' cx" data-id="'+esc(e.id)+'" data-col="'+col+'"'+(e.movable&&!e.finished?' draggable="true"':'')+'>'+xpBtn+'<div class="cx-w"><div class="cx-l">'
    +'<div class="cx-h">'+tk+'<div class="ttl">'+pmk+esc(dsum(e))+'</div>'+((back.length||ldTk)?'<span class="cx-done">'+back.map(function(h){ return h.replace('class="mini','class="mini cx-bk1'); }).join('')+ldTk+'</span>':'')+'</div>' /* v3.76：「移回待安排」在標題列右側；v3.77：兩欄時改在右欄（cx-bk2） */
    +'<div class="cx-m">'+mi.join('')+'</div>'
    +(canRt?rtRow(e,day).replace('<div class="rt">','<div class="rt"><span class="rt-k">改時間</span>'):'') /* v3.76：改時間緊接灰字資訊列 */
    +(cxN?'<div class="cx-n">'+cxN+'</div>':'')+'</div>'
    +(grid?'<div class="cx-g lk">'+grid+'</div>':'')+'</div>' /* v3.77：單欄時靠 order 排成 標題、灰字、改時間、動作列、小灰字；兩欄時動作列在右欄 */
    +nestHtml+'</article>';
}
function syncXpAll(){ var b=document.querySelector('.strip [data-xpall]'); if(!b)return; var any=[].some.call(document.querySelectorAll('.strip .card[data-id]'),function(c){return xp[c.dataset.id]}); b.dataset.xpall=any?'0':'1'; b.textContent=any?'全部收合':'全部展開'; } /* v2.22：逐張展開收合後同步標題列按鈕 */
function lock(on){ document.querySelectorAll('[data-w]').forEach(function(x){ if(x.id==='btn-ask'&&asking)return; x.disabled=on||!!x.dataset.off}); var r=$('btn-rescan'); if(r){ r.disabled=on||(smLock&&!(plan&&plan.wErr)); r.title=smLock?'規劃中：寫入日曆或再按一次「規劃排程」收起後才能重新讀取':''; } var u=$('undo'); if(u)u.disabled=on; var fb=$('btn-find'); if(fb)fb.disabled=smLock; dtLockBtn(); showAsk(); }

/* ---- Claude 建議：按鈕觸發，一次寫完這天每件事的一句建議，結果存在這個瀏覽器 ---- */
function showAsk(){ var b=$('btn-ask'); if(b)b.hidden=false; } /* v3.86：規劃排程不用 Claude，按鈕一律顯示 */
function plain(dsc){ return String(dsc||'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,' ').replace(/對話[：:][\s\S]*$/,'').replace(/\s+/g,' ').trim().slice(0,240); }
/* ---- Claude 排這一天：讀當天所有事件與說明，提出整份排法，先預覽、勾選後一次套用（同一批可復原） ---- */
/* ---- Claude 排這一天（v1.7）：只安排「待安排」清單，已排好時間的事當固定不動。
   每件給 2–3 個選項（第一個是建議）、一句理由與一句做法；先預覽、逐件改選，按套用才一次寫入（同一批可復原） ---- */
var plan=null;
var sfOpen=false, STRIP_KEY='tools-schedule-strip-v2', stripOther=true, stripOpen=(function(){ try{ return localStorage.getItem(STRIP_KEY)==='1'; }catch(e){ return false; } })();
function setStrip(v){ stripOpen=!!v; try{ localStorage.setItem(STRIP_KEY,v?'1':'0'); }catch(e){} }
/* GitHub v1.2.0 規格 v4.41【十三】第 19 條：規劃排程題目頁與排法上方的三種提醒，只提醒、不排時段、不寫日曆 */
function fixList(td){ return (ALL||[]).filter(function(e){ return e.fixDate&&e.kind==='claude'&&!e.finished&&!e.check&&!e.done&&!e.waiting&&!e.recur&&!e.live&&!e.liveEv&&!e.ro&&!e.holiday&&e.calId!==ARC_CAL&&e.date<=td; }).sort(function(x,y){ return x.date<y.date?-1:x.date>y.date?1:0; }); } /* GitHub v1.2.5：第 19 條 (1) 的清單抽出來，規劃排程預留也用同一份 */
function planNotes(day){ if(!day||!model)return ''; var td=day.date, out='';
  function li(e,sm){ return '<li>'+(e.url?'<a target="_blank" rel="noopener" href="'+esc(e.url)+'">'+esc(dsum(e))+'</a>':esc(dsum(e)))+'<small>'+esc(sm)+'</small></li>'; }
  var fx=fixList(td);
  if(fx.length)out+='<div class="td-fix"><h4>'+(td===model.today?'今天':md(td))+'該處理（日期固定）<span>'+fx.length+' 件</span></h4><ul>'+fx.map(function(e){ var n=dayDiff(e.date,td); return li(e,n>0?'固定 '+md(e.date)+'，已過 '+n+' 天｜'+e.cal:'固定在這天｜'+e.cal); }).join('')+'</ul><p class="pq-hint">日期固定的事不改期；規劃時先在時段最前面替它們預留時間（不寫日曆，占一條道），過了固定日還沒打勾的也列在這裡。</p></div>';
  var ct=(WAITL||[]).filter(function(e){ return e.wt&&e.wt.cont&&!e.finished&&e.date<=td; });
  if(ct.length)out+='<div class="td-fix"><h4>寫了字但按的是待續<span>'+ct.length+' 件</span></h4><ul>'+ct.map(function(e){ var w=e.wt, u=w.meet&&w.meet['會議 id']?MEET_URL+'#'+encodeURIComponent(w.meet['會議 id']):''; return '<li>'+esc(dsum(e))+'<small>個人記事 '+esc(w.contD||'')+' 有寫字、離開時按待續，所以還在等待中、沒進排法；寫完了請到會議頁按「完成」再重新讀取'+(u?'｜<a target="_blank" rel="noopener" href="'+esc(u)+'">開會議頁</a>':'')+'</small></li>'; }).join('')+'</ul></div>';
  var dl=planCands(day).map(function(e){ return {e:e,n:SM.delayN(e)}; }).filter(function(x){ return x.n>=5; }).sort(function(x,y){ return y.n-x.n; });
  if(dl.length)out+='<details class="td-fix"><summary><h4>已延期 5 次以上<span>'+dl.length+' 件</span></h4></summary><ul>'+dl.map(function(x){ return li(x.e,'已延期 '+x.n+' 次｜'+x.e.cal); }).join('')+'</ul><p class="pq-hint">排序不升不降；請決定要做、刪掉，還是給它一個期限。</p></details>';
  return out; }
function planCands(day){ return stripItems(day).filter(function(e){return !e.finished&&e.movable&&!view.nestedIds[e.id]&&!pastSelf(e)}); } /* v3.05 H5 */
var PC_KEY='tools-schedule-plan-v1';
function pcLoad(){ try{ var o=JSON.parse(localStorage.getItem(PC_KEY)||'null'); return (o&&o.today===SM.nowTaipei().slice(0,10))?o:{today:SM.nowTaipei().slice(0,10),days:{}}; }catch(e){ return {today:SM.nowTaipei().slice(0,10),days:{}}; } } /* v1.18：Claude 的建議存在這台裝置，只留當天，隔天自動作廢 */
function pcSave(p){ try{ var o=pcLoad(); o.days[p.date]=p; localStorage.setItem(PC_KEY,JSON.stringify(o)); }catch(e){} }
function pcWritten(p){ if(!p)return false; var ts=(p.tday||[]).map(function(t){return EVX[t.id]}).filter(function(e){return e&&!e.finished}), placed=ts.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&e.date===p.date}).length; if(p.written===true)return !(ts.length&&!placed); if(p.written===false)return false; if(!p.todayDone)return false; return placed===ts.length; } /* v1.67：以日曆為準——標了已寫入、但今天排法裡沒有任何一件有時段，就是誤判（v1.64–v1.65 曾把誤判存進快取） */
function pcGet(day){ var p=pcLoad().days[day.date]; if(!p)return null; p.written=pcWritten(p); p.leave=null;
  var items=p.items.filter(function(it){ var e=EVX[it.id]; if(!e||!e.movable||e.finished)return false; if(it.early&&e.date===day.date)return false; if(!it.early&&!e.allday&&!e.stale&&!e.overdue&&!(p.rc&&p.rc.indexOf(it.id)>=0&&e.date===day.date))return false; return true; }); /* 已經處理掉的不再列 */
  if(!items.length)return null; var seen=p.seen||p.items.map(function(it){return it.id}), fresh=planCands(day).filter(function(e){return seen.indexOf(e.id)<0}).length; /* v1.19：問過之後才出現的待安排 */
  items=items.map(function(it){ var e=EVX[it.id]; return (!it.early&&e&&e.date>day.date&&!e.overdue)?{id:it.id,how:'',opts:[{act:'keep',reason:''}],early:true,extra:true}:it; }); /* v1.35：優化之後被改到之後某天的事，改列在那天的組、預設不提前 */
  items=planExtras(items.map(function(it){ return Object.assign({},it,{opts:(it.opts||[]).map(function(o,j){ return (o.sug==null&&j===(it.def!=null?it.def:0)&&o.act!=='keep')?Object.assign({},o,{sug:true}):o; })}); }),day); /* v1.34：舊快取沒有 sug 欄位時，原本的第一個選項就是建議 */
  return Object.assign({},p,{items:items.map(function(it){return normOpts(it,day)}),cached:true,fresh:fresh}); }
/* ---- v1.27 規劃排程：排之前先問方向（全天大方向、狀況、各時段方向、其他想法，都可不答），列出既定行程；答案只記本機、今天有效 ---- */
var DIR_KEY='tools-schedule-dir-v1', pre=null;
var DIR_Q={dir:['全力推進','清理積壓','穩健進行','從容進行','陪伴家人']} /* v3.86 規格 v4.28【十三】第 3 條：現在狀況已刪，累的人選從容進行 */, EVE_DIR=['全力推進','穩健進行','從容進行','陪伴家人'], EVE_CARRY=['全部帶到明天','只帶要緊的，其他分散到之後幾天','不帶，明天只排原本的事'] /* v3.03 規格 v3.37【十三】第 3 條：前一晚規劃的題目 */, SLOT_Q=['照常排','排工作','排家庭與孩子','留白不排'];
function dirAll(){ try{ return JSON.parse(localStorage.getItem(DIR_KEY)||'{}')||{}; }catch(e){ return {}; } }
function dirLoad(date){ var a=dirAll()[date]||{}; return {dir:a.dir||'',slot:a.slot||{},focus:a.focus||[],fonly:!!a.fonly,skip:a.skip||{},par:!!a.par,parW:a.parW,parO:a.parO,key:a.key||'',carry:a.carry||''}; }
/* v1.28：焦點＝想優先推進的專案，選項從這週待安排實際有的專案產生（不是寫死的分類） */
function focusKey(e){ return e.project||((e.oldRev||e.legacy)?'舊格式對話的事':e.cal+'（自建）'); }
function focusPool(day){ var c=planCands(day), out=c.slice(); model.days.forEach(function(d){ if(d.date<=day.date)return; stripItems(d).forEach(function(e){ if(!e.finished&&e.movable&&!e.rule.wait&&(e.span||1)===1&&out.indexOf(e)<0)out.push(e); }); }); return out; }
function focusChoices(day){ var n={}, today={}; focusPool(day).forEach(function(e){ var k=focusKey(e); n[k]=(n[k]||0)+1; if(e.date<=day.date||e.overdue)today[k]=(today[k]||0)+1; }); return Object.keys(n).sort(function(a,b){return n[b]-n[a]}).slice(0,6).map(function(k){return {k:k,n:n[k],t:today[k]||0}}); }
function dirSave(date,a){ try{ var o=dirAll(), keep={}; Object.keys(o).forEach(function(k){ if(k>=model.today)keep[k]=o[k]; }); keep[date]=a; localStorage.setItem(DIR_KEY,JSON.stringify(keep)); }catch(e){} }
function preDay(day){ pre.mode=restCands(day).length?'rest':'full'; var pv=dirLoad(day.date), has=!!(pv.dir||(pv.focus||[]).length||Object.keys(pv.slot||{}).some(function(k){return pv.slot[k]})||Object.keys(pv.skip||{}).length); pre.prev=has?pv:null; pre.a=has?{dir:'',slot:{},focus:(pv.focus||[]).slice(),fonly:!!pv.fonly,skip:{},par:false}:pv; parApply(pre.a); } /* v2.91 規格 v3.23【十三】第 3、4 條：有可重排的事用「接下來」問法；稍早規劃過只預填優先推進 */
function restCands(day){ var nm=day.date===model.today?nowMin():0, ns=view.nestedIds||{}; return day.events.filter(function(e){ if(e.allday||e.overdue||e.stale||e.finished||!e.movable||e.live||ns[e.id]||(e.e<=nm&&e.kind!=='claude'&&!e.oldRev&&!e.legacy&&!e.fmtBad))return false; /* v1.2.4 規格 v4.44：已過結束時間、所在時段還沒結束而留在時段裡的 Claude 事件也一起重排；自建的照 H5 不交規劃排程 */ /* v2.91 規格 v3.23【十三】第 4 條：開始時刻已過、還沒結束也沒開過對話的也交給 Claude */ var k=SM.column(e,day.work,day.church), sl=day.slots.filter(function(x){return x.k===k})[0]; return !!sl&&!sl.fixed; }).sort(function(a,b){return a.s-b.s}); } /* v1.59：中途調整時交給 Claude 重排的今天定時事件 */
function preSlots(day){ return day.slots.filter(function(x){ return !x.fixed&&SM.slotCap(day.events,x,day.date,model.today,nowMin()).left>=15; }); }
function ownFixed(day){ var nm=day.date===model.today?nowMin():0; return day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&((!e.finished&&!e.noCount)||e.keepCount)&&!e.isLeave&&!e.holiday&&(e.kind!=='claude'||e.appt)&&!e.oldRev&&!e.legacy&&!e.fmtBad&&e.e>nm}).sort(function(a,b){return a.s-b.s}); }
function chipRow(name,opts,val,lbl){ return '<div class="pq-o" role="radiogroup" aria-label="'+esc(lbl)+'">'+['不答'].concat(opts).map(function(o){ var v=o==='不答'?'':o; return '<label class="chip"><input type="radio" name="dq_'+name+'" data-dq="'+name+'" value="'+esc(v)+'"'+((val||'')===v?' checked':'')+'>'+esc(o)+'</label>'; }).join('')+'</div>'; }
var PAR_LAST_KEY='tools-schedule-par-last', PAR2_KEY='tools-schedule-par2-last';
/* GitHub v1.2.0 規格 v4.41【十三】第 3 條 (7)：同時件數分兩段各選 1～3，沿用上一次的選擇（跨日，存這台裝置）；沒選過時上班時段 3、上班以外 2；舊的「不允許並行」當兩段都 1 */
function parLast2(){ try{ var v=localStorage.getItem(PAR2_KEY); if(v){ var p=v.split(','), w=+p[0], o=+p[1]; if(w>=1&&w<=3&&o>=1&&o<=3)return [w,o]; } if(localStorage.getItem(PAR_LAST_KEY)==='0')return [1,1]; }catch(e){} return [3,2]; }
function parKeep2(w,o){ try{ localStorage.setItem(PAR2_KEY,w+','+o); }catch(e){} }
function parApply(a){ var p=parLast2(); a.parW=p[0]; a.parO=p[1]; a.par=p[0]>1||p[1]>1; return a; }
function parCap(day,k,ans){ var c=Math.min(PLAN==='Max'?RS.MAX.par:Infinity,SM.PAR_MAX); if(ans&&ans.parW!=null){ var g=(day.work&&(k==='am'||k==='pm'))?ans.parW:ans.parO; c=Math.min(c,Math.max(1,+g||1)); } return c; }
function parRow(a){ function row(key,lbl,val){ return '<div class="pq-s"><span class="pq-l">'+lbl+'</span><div class="pq-o" role="radiogroup" aria-label="'+lbl+'同時最多幾件">'+[1,2,3].filter(function(n){return n<=SM.PAR_MAX}).map(function(n){ return '<label class="chip"><input type="radio" name="dpar_'+key+'" data-dparg="'+key+'" value="'+n+'"'+(val===n?' checked':'')+'>'+(n===1?'一次 1 件':'同時 '+n+' 件')+'</label>'; }).join('')+'</div></div>'; }
  var w=a.parW==null?(a.par?3:1):a.parW, o=a.parO==null?(a.par?3:1):a.parO;
  return '<div class="pq"><h3>同時最多幾件（對話類的事）</h3>'+row('parW','上班時段（上午、下午）',w)+row('parO','上班以外（晨間、晚上）',o)+'<p class="pq-hint">沿用你上一次的選擇。回訪、開對話、提醒這類事找不到空檔時，才疊在其他事上同時排，到這個件數為止，再放不下就改期；選「一次 1 件」那段就不疊。非工作日整天照「上班以外」。自建的事彼此不疊。</p></div>'; } /* v2.23 規格【十四】第 14 條 */
/* v2.58 規格【十三】第 2 條：規劃明天——以明天整天的時段排，今天沒排完的待安排一起交給 Claude，排法寫入明天 */
function tmrDay(){ return model&&model.days[0]&&model.days[0].date===model.today?model.days[1]||null:null; }
function tmrSug(day){ if(!day||day.date!==model.today||!tmrDay())return ''; if(nowMin()>=1200)return '已過 20:00，今天剩下的時間不多'; if(!preSlots(day).length)return '今天已沒有 15 分鐘以上的空檔'; return ''; }
function prePick(day){ var M=[['today','規劃今天','從現在起排今天：待安排排進空檔，已排好、還沒做的事也一起重排；排不下的改期']]; var td1=day.date===model.today?tmrDay():null; if(td1)M.push(['tmr','規劃明天（'+md(td1.date)+' 週'+SM.wdName(td1.date)+'）','以明天整天的時段排，不從現在起算；今天沒排完的待安排一起排進明天或改期，排法寫入明天']);
  return '<section class="plan pre" id="pre"><header><h2>規劃排程：要規劃哪一天？</h2><span class="cs">建議：'+esc(pre.why||'')+'</span></header>'+(function(){ var w=(pcLoad().days[day.date]||{}).wlog; return w?'<button type="button" class="pkrv" data-rv="1">查看今天寫入的排法（'+esc(w.at)+'）</button>':''; })()+'<div class="pk">'+M.map(function(m){ var on=pre.pk===m[0]; return '<button type="button" class="pkb'+(on?' on':'')+'" data-w data-dpick="'+m[0]+'"><b>'+m[1]+(on?'<em>建議</em>':'')+'</b><span>'+m[2]+'</span></button>'; }).join('')+'</div></section>'; }
function preHtml(day){ var h=preHtml0(day); if(pre&&pre.step==='q'&&h){ var ms=uzMiss(pre,pre.mode); if(ms.length)h=h.replace(/data-dgo="(1|skip)"/g,'data-dgo="$1" data-off="1" disabled'); } return h; }
function preHtml0(day){ if(!pre||pre.date!==day.date)return ''; if(pre.step==='pick')return prePick(day); if(pre.step==='rv')return '<section class="plan pre" id="pre"><header><h2>今天寫入的排法（唯讀）</h2><span class="hacts"><button type="button" class="btn" data-dback="1">← 換方式</button></span></header>'+rvBody((pcLoad().days[day.date]||{}).wlog)+'</section>'; var a=pre.a, sl=preSlots(day), fx=ownFixed(day), fc=focusChoices(day), nm=day.date===model.today?nowMin():0, anySlot=Object.keys(a.slot).some(function(k){return a.slot[k]});
  var eve=!!(pre.tmr||pre.night), W=eve?'明天':'今天', lft=eve?(function(){ var L=planCands(day).slice(), tz={}; if(pre.tmr&&model.days[0])stripItems(model.days[0]).forEach(function(e){ if(!e.finished&&e.movable&&!pastSelf(e)&&L.indexOf(e)<0){ L.push(e); tz[e.id]=1; } }); return L.map(function(e){ return {id:e.id,t:(tz[e.id]||e.overdue||e.stale?'今天剩下｜':'')+e.summary}; }); })():[], prevD=pre.tmr||SM.addDays(day.date,-1); /* v3.03 規格 v3.37【十三】第 3 條 */
  var rest=pre.mode==='rest', rc=rest?restCands(day):[], tl=day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&((!e.finished&&!e.noCount)||e.keepCount)&&!e.isLeave&&!e.holiday&&e.e>nm}).sort(function(x,y){return x.s-y.s}), opA=rc.concat(planCands(day));
  var modeRow='<div class="pq pq-mode"><h3>情境</h3><div class="pq-o" role="radiogroup" aria-label="情境">'+[['full','整日規劃','開工前：把待安排排入今天的空檔，已排定的事不動'],['rest','中途調整','適合進行到一半：從現在起重排今天剩下的事，保留原本先後順序；補上空檔，排不下的改期']].map(function(m){ return '<label class="chip mode"><input type="radio" name="dmode" data-dmode="'+m[0]+'"'+(pre.mode===m[0]?' checked':'')+'><b>'+m[1]+'</b><small>'+m[2]+'</small></label>'; }).join('')+'</div><p class="pq-hint">建議：'+esc(pre.why||'')+'；可以改選</p></div>';
  var reqRow=rest?'<div class="pq"><h3>要求（選填）</h3><div class="pq-req"><select class="mini" data-dreq="a" aria-label="要調的事"><option value="">選一件事…</option>'+opA.map(function(e){return '<option value="'+esc(e.id)+'"'+(pre.req.a===e.id?' selected':'')+'>'+esc((e.allday||e.overdue||e.stale?'待安排｜':hm(e.s)+'｜')+e.summary)+'</option>'}).join('')+'</select><select class="mini" data-dreq="rel" aria-label="前或後"><option value="after"'+(pre.req.rel==='after'?' selected':'')+'>排在之後</option><option value="before"'+(pre.req.rel==='before'?' selected':'')+'>排在之前</option></select><select class="mini" data-dreq="b" aria-label="對照的事"><option value="">選對照的事…</option>'+tl.map(function(e){return '<option value="'+esc(e.id)+'"'+(pre.req.b===e.id?' selected':'')+'>'+esc(hm(e.s)+'｜'+e.summary+(e.movable?'':'（固定）'))+'</option>'}).join('')+'</select></div><p class="pq-hint">例：「等 NUEIP 回覆」排在「公司會議」之後。未填則照方向排</p></div>':'';
  return '<section class="plan pre" id="pre"><header><h2>規劃排程：'+(pre.tmr?'規劃明天（'+md(day.date)+' 週'+SM.wdName(day.date)+'）':pre.night?'規劃明天（'+md(day.date)+' 週'+SM.wdName(day.date)+'，凌晨規劃）':day.date===model.today?'規劃今天':'規劃 '+md(day.date))+'</h2><span class="cs">'+(pre.night?'過了午夜當作前一晚：以這天整天的時段排，前一天沒做完的事一起排；這天已排好的不重排；各題都可略過':pre.tmr?'以明天整天的時段排；今天沒排完的待安排一起排；明天已排好的不重排；各題都可略過':(rest?'從現在 '+hm(nm)+' 起排，已排好、還沒做的事也會一起重排；':'')+'各題都可略過，答案只記在這台裝置，當天有效')+'</span><span class="hacts"><button type="button" class="btn primary" data-w data-dgo="1">開始規劃</button><button type="button" class="btn" data-w data-dgo="skip">略過提問，直接規劃</button>'+(pre.via||pre.tmr?'<button type="button" class="btn" data-dback="1">← 換方式</button>':'')+(!pre.tmr&&!pre.night&&day.date===model.today&&tmrDay()?(function(){ var t1=tmrDay(); return '<button type="button" class="btn" data-w data-dpick="tmr">改規劃明天（'+md(t1.date)+' 週'+SM.wdName(t1.date)+'）</button>'; })():'')+'<button type="button" class="btn" data-dclr="1" title="把這頁已填的答案清回預設，不關閉">清空資料</button></span></header>'
    +'<div class="pq2"><div class="pq2-l">'+uzRow(pre,pre.mode)+tdSetRow(day,eve?'明天':'')+(eve?'<div class="pq"><h3>明天最重要的一件事（選填）</h3><select class="mini" data-dq="key" aria-label="明天最重要的一件事"><option value="">不選</option>'+lft.map(function(x){ return '<option value="'+esc(x.id)+'"'+(a.key===x.id?' selected':'')+'>'+esc(x.t)+'</option>'; }).join('')+'</select><p class="pq-hint">選了算你指定，排序最前、先放進明天第一個放得下的空檔</p></div>'
    +'<div class="pq"><h3>今天（'+md(prevD)+'）沒做完的事怎麼處理</h3>'+chipRow('carry',EVE_CARRY,a.carry,'今天沒做完的事怎麼處理')+'<p class="pq-hint">全部帶到明天：盡量排進明天，排不下才改期。只帶要緊的：要緊或會卡住別人的排進明天，其他分散到之後幾天。不帶：都改到之後幾天，明天只排原本就在明天的事。</p></div>'
    +'<div class="pq"><h3>明天想怎麼做</h3>'+chipRow('dir',EVE_DIR,a.dir,'明天想怎麼做')+'<p class="pq-hint">全力推進：空檔排滿，可提前最多 3 件。穩健進行：照重要度排，可提前最多 2 件。從容進行：只排待安排，不提前之後的事（累的時候選這個）。陪伴家人：'+esc(LBL.family)+'、'+esc(LBL.kid)+'日曆的事先排，其餘照重要度，可提前最多 2 件。</p></div>':''
    +'<div class="pq"><h3>'+(rest?'接下來':'今天')+'想怎麼做</h3>'+chipRow('dir',(rest?['照原本的排','先做別人在等的']:[]).concat(DIR_Q.dir),a.dir,(rest?'接下來':'今天')+'想怎麼做')+'<p class="pq-hint">'+(rest?'照原本的排：今天已排的事保留原先後，整串往前補空檔。先做別人在等的：會卡住別人的事先排。':'')+'全力推進：空檔排滿，可提前最多 3 件。清理積壓：逾期與逾時的事先排。穩健進行：照重要度排，可提前最多 2 件。從容進行：只排待安排，不提前（累的時候選這個）。陪伴家人：'+esc(LBL.family)+'、'+esc(LBL.kid)+'日曆的事先排，其餘照重要度，可提前最多 2 件。</p></div>')
    +(fc.length?'<div class="pq"><h3>想優先推進（可複選'+(pre.prev?'，沿用稍早的勾選':'')+'）</h3><div class="pq-o">'+fc.map(function(f){ return '<label class="chip"><input type="checkbox" data-df="'+esc(f.k)+'"'+(a.focus.indexOf(f.k)>=0?' checked':'')+'>'+esc(f.k)+' <small>'+(f.t?W+' '+f.t+'｜':'')+'本週 '+f.n+'</small></label>'; }).join('')+'</div><label class="chip"><input type="checkbox" data-dfo="1"'+(a.fonly?' checked':'')+'>只排這些專案</label><p class="pq-hint">選取後同分時先排，並從之後幾天提前同專案的事（最多 10 件）；勾「只排這些專案」時，可提前的事只取選到的專案</p></div>':'')
    +((sl.length||reqRow)?'<details class="pq pq-more"'+(anySlot||(rest&&pre.req.a)?' open':'')+'><summary><h3>選填：'+(reqRow?'要求與':'')+'各時段方向</h3></summary>'+reqRow+sl.map(function(x){ return '<div class="pq-s"><span class="pq-l">'+esc(x.t)+' <small>'+hm(Math.max(x.w[0],nm))+'–'+hm(x.w[1])+'</small></span>'+chipRow('s_'+x.k,SLOT_Q,a.slot[x.k],x.t+' 的方向')+'</div>'; }).join('')+'</details>':'')
    +'</div><div class="pq2-r"><div class="pq"><h3>既定行程（不是 Claude 對話建的）</h3>'+(fx.length?'<ul class="pq-fx">'+fx.map(function(e){ var sk=!!a.skip[e.id]; return '<li'+(sk?' class="sk"':'')+'><span>'+hm(e.s)+'–'+e.endTime+'　'+esc(dsum(e))+' <small>'+esc(e.cal)+'</small></span><label class="chip"><input type="checkbox" data-dskip="'+esc(e.id)+'"'+(sk?' checked':'')+'>'+W+'不去</label></li>'; }).join('')+'</ul><p class="pq-hint">勾選「'+W+'不去」後，這段時間可另作安排；日曆事件不會更動</p>':'<p class="pq-none">這天'+(day.date===model.today&&!pre.night?'接下來':'')+'沒有既定行程</p>')+'</div>'
    +parRow(a)+planNotes(day)
    +'</div></div>'
    +'<div class="pbtn"><button type="button" class="btn primary" data-w data-dgo="1">開始規劃</button><button type="button" class="btn" data-w data-dgo="skip">略過提問，直接規劃</button><button type="button" class="btn" data-dclr="1">清空資料</button></div></section>'; }
function dirText(a){ if(!a)return ''; var p=[]; if(a.dir)p.push('做法：'+a.dir); if((a.focus||[]).length)p.push('優先：'+a.focus.join('、')+(a.fonly?'（只排這些專案）':'')); var sk=Object.keys(a.skip||{}).filter(function(k){return a.skip[k]}).map(function(k){return EVX[k]?EVX[k].summary:''}).filter(Boolean); if(sk.length)p.push('今天不去：'+sk.join('、')); Object.keys(a.slot||{}).forEach(function(k){ if(a.slot[k])p.push(slotName(k)+'：'+a.slot[k]); }); return p.join('｜'); }
var askDay='', askR2=false; /* v3.86：規劃排程不呼叫 Claude，等待與精簡（LITE_N、liteRank、askInfo、askGo）已刪 */
var PREK=null; /* v3.32 規格【十三】第 2 條：再按「規劃排程」收起時，題目頁已填的答案留在這次開頁 */
function planFold(){ if(pre&&pre.step!=='rv'){ PREK={pre:pre,sel:sel,today:model.today}; } if(pre&&pre.tmr)sel=0; pre=null; if(plan){ plan=null; setStrip(false); } $('ask-note').textContent=''; render(); }
function preClear(){ if(!pre)return; var eve=!!(pre.tmr||pre.night); pre.a={dir:'',slot:{},focus:[],fonly:false,skip:{},par:false}; parApply(pre.a); if(eve){ pre.a.key=''; pre.a.carry=''; } if(pre.prev){ pre.a.focus=(pre.prev.focus||[]).slice(); pre.a.fonly=!!pre.prev.fonly; } pre.req={a:'',rel:'after',b:''}; uzPreFill(pre); pre.us=''; pre.ur=''; render(); hint('已清空這次的作答'); } /* v3.32 規格【十三】第 3 條：清空資料＝清回預設、留在題目頁（用量回預填、允許並行回上一次的選擇）；今天的設定已寫進日曆的不動｜v3.33：今天稍早的方向留著照舊帶給 Claude，優先推進回到稍早的勾選（同第一次打開） */
function stopAsk(){ var b=$('btn-ask'); if(b){ b.innerHTML='規劃<span class="lg">排程</span>'; b.style.minWidth=''; } } /* v3.86：沒有等待可停，留著給舊呼叫點 */
function askFail(e){ var b=$('btn-ask'); if(b){ b.innerHTML='規劃<span class="lg">排程</span>'; b.style.minWidth=''; } var m='規劃排程出錯：'+(e&&e.message?e.message:String(e)); if(plan&&plan.tday)plan.terr=m; try{ render(); }catch(_){ plan=null; try{ render(); }catch(__){} } $('ask-note').textContent=m; try{ hint(m); }catch(_){} } /* v1.47：準備資料時出錯也要看得到 */
function preGo(skip){ var tmr0=pre&&pre.tmr||'', fzU0=null, fzW0=false; if(pre&&pre.step==='q'){ var ms0=uzMiss(pre,pre.mode); if(ms0.length){ hint('用量缺：'+esc(ms0.join('、'))); return; } uz2Save(tmr0||view.day.date,pre.us,pre.ur); /* v2.59：規劃明天時用量三格存今天的日期 */ fzW0=!!uzRecord(!tmr0&&pcWritten(pcLoad().days[view.day.date])?'rest':'full',{u:pre.u,us:pre.us,ur:pre.ur}); /* v2.91：紀錄行的整日／調整依今天是否已寫入過排法 */ fzU0=uzNum(pre.u); } var day=view.day, a=pre?pre.a:dirLoad(day.date), md0=pre?pre.mode:'full', sess0=pre?String(pre.us||''):'', rq=pre&&pre.req&&pre.req.a&&pre.req.b&&pre.req.a!==pre.req.b?{a:pre.req.a,rel:pre.req.rel,b:pre.req.b}:null, g0;
  if(!skip)dirSave(day.date,a); g0=skip?parApply({slot:{},focus:[],skip:{}}):Object.assign({},a); /* GitHub v1.2.1 規格 v4.41【十三】第 3 條 (7)：略過提問也沿用上一次選的兩個同時件數（原本略過＝完全不疊） */ if(rq&&md0==='rest')g0.req=rq; if(sess0)g0.sess=sess0; /* v3.86 規格 v4.28【十三】第 3 條：其他想法與稍早的方向不再帶（排法不交給 Claude） */ /* v2.91 規格 v3.23【十三】第 3 條：一套題目，每次存最新一份，稍早的方向當背景 */
  var uzD=tmr0||day.date, uv=uzNum(pre&&pre.u!=null?pre.u:uzLoad(uzD)); g0.usage=uv==null?'':String(uv); uzSave(uzD,g0.usage); /* v2.28 第 15 條 (1) */ g0.mode=md0; if(tmr0)g0.tmr=tmr0; if(pre&&pre.night)g0.night=1; pre=null; var send=function(){ var pr=askClaude(true,g0); if(pr&&pr.catch)pr.catch(askFail); render(); }; return send(); } /* v3.06：凍結已刪除，送出前不再判用量超出 */ /* v2.73 規格【十七】第 2 條 (1)：整日規劃、中途調整送 Claude 前；規劃明天不觸發 */
/* v2.28 規格【十三】第 15 條：用量。週五 21:00（台北）重置；對照線＝距上次重置的小時數÷168×100；超前 10 點以上時「重」的事排到重置後窗口（重置後的週六到下週二） */
var UZ_KEY='tools-schedule-usage-v1', UZ_AHEAD=10; /* v3.86：UZ_R2（重排第 3 輪確認）已刪，不恢復；UZ_AHEAD 進度條轉紅，方案為 Max 時超前判斷改用照理點（RS.MAX.ahead） */
function uzAll(){ try{ return JSON.parse(localStorage.getItem(UZ_KEY)||'{}')||{}; }catch(_){ return {}; } }
function uzLoad(date){ var v=uzAll()[date]; return v==null?'':String(v); }
function uzSave(date,v){ try{ var o=uzAll(), k={}; Object.keys(o).forEach(function(x){ if(x>=model.today)k[x]=o[x]; }); if(v===''||v==null)delete k[date]; else k[date]=v; localStorage.setItem(UZ_KEY,JSON.stringify(k)); }catch(_){} }
function uzNum(v){ var t=String(v==null?'':v).trim(); if(!/^\d{1,3}(?:\.\d+)?$/.test(t))return null; var n=Math.round(+t); return n>=0&&n<=100?n:null; } /* v3.05 L7：小數四捨五入成整數再記，紀錄行一律整數 */
function uzClock(nt){ nt=nt||SM.nowTaipei(); var td=nt.slice(0,10), nm=SM.toMin(nt.slice(11,16)), since=((SM.weekday(td)-5+7)%7)*1440+nm-1260; if(since<0)since+=10080; var left=10080-since, rd=SM.addDays(td,Math.floor((nm+left)/1440));
  return {since:since,line:Math.round(since/10080*100),left:left,rest:Math.floor(left/1440)+' 天 '+Math.floor(left%1440/60)+' 時',reset:rd,win:[1,2,3,4].map(function(k){return SM.addDays(rd,k)})}; }
function uzState(v,nt){ var c=uzClock(nt), u=uzNum(v), o={u:u,line:c.line,rest:c.rest,win:c.win,diff:u==null?null:Math.round(u-c.line)}; o.ahead=o.diff!=null&&o.diff>=UZ_AHEAD; return o; }
function uzDiffTxt(s){ return s.diff>0?'超前 '+s.diff+' 點':s.diff<0?'落後 '+(-s.diff)+' 點':'持平'; }
function uzLineTxt(s){ var pj=s.u==null?null:uzProj(s.u,SM.nowTaipei()); return (pj?pj.out:s.u==null?'預估終點：先填本週 %':'預估終點：沒有可用的速度')+'｜距重置 '+s.rest; } /* v3.39 規格【十三】第 15 條 (2)：題目頁那行改帶預估終點，以現在與輸入的數字為起點 */
function uzScope(e){ return !!e&&e.kind==='claude'&&!e.liveEv&&(!!e.fork||(e.v2?!e.v2rem:!!e.isRev)); } /* 只標回訪與「開：」事件 */
function uzPgModel(e){ var ls=String(e&&e.opener||'').split('\n'), f=''; for(var i=0;i<ls.length;i++){ if(ls[i].trim()){ f=ls[i]; break; } } var m=f.match(/^\s*建議模型[：:]\s*(\S[^\n]*?)\s*$/); return m?m[1]:''; }
function uzRelay(e){ var ls=String(e&&e.opener||'').split('\n').map(function(l){return l.trim()}).filter(function(l){ return l&&!/^(回訪事件|日曆)[：:]/.test(l); }); if(ls.length!==3||!/^建議模型[：:]/.test(ls[0])||!ls.some(function(l){return /^命名[：:]/.test(l)})||!ls.some(function(l){return /^交棒檔/.test(l)}))return ''; /* v3.62 審查退回：建議模型、命名、交棒檔三行之外沒有其他非空行 */ if(/chrome|瀏覽器|頁面|截圖|發布/i.test(String(e.summary||'')))return '重'; var m=ls[0].replace(/^建議模型[：:]\s*/,''); if(/高/.test(m))return '重'; if(/中/.test(m))return '中'; if(/低/.test(m))return '輕'; return '中'; } /* v3.61 規格【十三】第 15 條 (5)（v4.04）：傳接球三行開場白不送前 800 字，依標題與 effort 判 */
function uzKw(e){ var t=String(e.summary||'')+'\n'+String(e.dsc||'').replace(/<[^>]+>/g,' '); if(/chrome|瀏覽器|頁面|截圖|發布/i.test(t))return '重'; if(/收工|結案|問答/.test(t))return '輕'; return '中'; } /* 沒有開場白的才用 */
function uzOf(e,P){ if(!uzScope(e))return null; var pm=uzPgModel(e), m=pm||uzDefModel(e), u=e.opener?(uzRelay(e)||uzEff(e)):uzKw(e); return {model:m,usage:u,est:!pm}; } /* v3.86 規格 v4.28【三】第 16 條 (4)、【十三】第 15 條 (4)(5)：開場白第一行有建議模型就用它，沒有用頁面預設；用量輕重一律頁面判 */
function uzDefModel(e){ if(PLAN==='Max'&&/收工|結案|建事件|照範本|寫入日曆/.test(String(e&&e.summary||'')))return 'Sonnet/中'; return 'Opus/中'; } /* 頁面預設：Opus/中；方案為 Max 時照規則執行的步驟（標題看得出的收工、結案、建事件、照範本）用 Sonnet/中，判斷不了維持 Opus/中 */
function uzEff(e){ var t=String(e&&e.summary||''); if(/chrome|瀏覽器|頁面|截圖|發布/i.test(t))return '重'; var m=uzPgModel(e); if(!m)return '中'; if(/高/.test(m))return '重'; if(/低/.test(m))return '輕'; return '中'; } /* 一般開場白也照 uzRelay 的方式：標題關鍵字，再看建議模型的 effort */
function uzTag(e,P){ var z=uzOf(e,P); return z?'<small class="uzl">'+esc(z.model+'・'+z.usage+(z.est?'（推估）':''))+'</small>':''; }
var UZ_BAR=0.4, UZ_BAR_S=2.5; /* v3.07：傳接球每次 3 棒（UZ_RELAY）與保留點數（UZ_HOLD）只給已刪的棒數尺與用量預算用，一併刪除 */ /* v2.55 規格【十】第 6 條：每棒 0.4 週點、時段每棒 2.5 點、傳接球回訪一天 3 棒、今天可用保留 2 點；都是推測值。輕中重點數停用 */
var UZ_START_RE=/^[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+(\d{1,2}):(\d{2})[ \t]*對話開始/;
var UZ_SUM_RE=/^[ \t]*(\d{4}-\d{2}-\d{2})[ \t]+上一棒紀錄移至結果檔[：:]([^\n]*)/;
function uzStarts(dsc){ var out=[]; String(dsc||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').split('\n').forEach(function(l){ var m=l.match(UZ_START_RE); if(m){ out.push(m[1]+' '+SM.pad(+m[2])+':'+m[3]); return; } var s=l.match(UZ_SUM_RE); if(s)s[2].replace(/(\d{1,2}):(\d{2})/g,function(_,h,mi){ out.push(s[1]+' '+SM.pad(+h)+':'+mi); return _; }); }); return out; } /* v3.61 規格【十四】第 8 條（v4.04）：交棒摘要行裡的每個開始時刻也算一棒 */ /* 一行開始行＝一棒（含重做、複審） */
function uzModelK(e,P){ var m=uzPgModel(e); if(!m)m=uzDefModel(e); return /^opus/i.test(m)?'Opus':/^fable/i.test(m)?'Fable':/^sonnet/i.test(m)?'Sonnet':'其他'; } /* 取法同第 16 條 (4)；v3.55 Fable 另列 */
/* v2.55 規格【三】第 16 條 (8)：棒＝四個可寫日曆掃描到的事件，加「已結案」今天的事件，說明裡的開始行；同標題同時刻只算一次 */
function uzBars(){ var out=[], seen={}, P=uzDayP();
  function add(e){ if(!e||!e.raw)return; var st=uzStarts(e.raw.description); if(!st.length)return; var k=uzModelK(e,P); st.forEach(function(at){ var key=(e.title||'')+'|'+at; if(seen[key])return; seen[key]=1; out.push({at:at,k:k}); }); }
  (ALL||[]).forEach(function(e){ if(e.ro||e.holiday)return; add(e); });
  ((state&&state.closed)||[]).forEach(function(ev){ var e=null; try{ e=SM.parseEvent(ev,{id:ARC_CAL,name:LBL.archive,role:'archive',g:'gh'},false); }catch(_){ } add(e); });
  return out; }
function uzBarCount(from,to){ var o={Opus:0,Fable:0,Sonnet:0,其他:0,n:0,last:''}; uzBars().forEach(function(b){ if(b.at>from&&b.at<=to){ o[b.k]++; o.n++; if(b.at>o.last)o.last=b.at; } }); return o; } /* 不含 from 那一分鐘、含 to */
function uzBarTxt(c){ var ot=(c['其他']||0)+(c.Fable||0); return '棒 Opus '+c.Opus+'、Sonnet '+c.Sonnet+(ot?'、其他 '+ot:''); } /* v3.55：紀錄行格式不變，Fable 照舊寫在「其他」 */
function uzR1(x){ return Math.round(x*10)/10; }
/* 推估：最後一筆紀錄之後的棒數 n；週 +n×0.4、時段 +n×2.5（時段未過期才算，上限 100） */
function uzEst(L,nt){ nt=nt||SM.nowTaipei(); if(!L||L.u==null)return null; var c=uzBarCount(L.dt+' '+L.at,nt.slice(0,16)), live=!!L.end&&L.end>nt; return {n:c.n,last:c.last,u:Math.min(100,uzR1(L.u+c.n*UZ_BAR)),s:live&&L.s!=null?Math.min(100,uzR1(L.s+c.n*UZ_BAR_S)):null}; }
/* v3.07：停用的用量預算 uzBudget（棒數 × 每棒點數）已刪除 */
function uzDayP(){ try{ return (plan&&plan.date===model.today&&plan.uz)?plan:pcLoad().days[model.today]||null; }catch(_){ return null; } }
function uzTagL(e){ if(!view||!uzScope(e)||e.finished)return ''; var z=uzOf(e,null); if(!z)return ''; return '<small class="uzl-i" title="建議模型'+(z.est?'（頁面預設）':'（取自開場白）')+'；用量'+(e.opener?'依開場白與標題判':'依標題關鍵字')+'">'+esc(z.model+(z.est?'（推估）':'')+'・用量'+z.usage)+'</small>'; } /* v3.86 規格 v4.28【十三】第 15 條 (5)：待安排與時段欄清單列也標，全由頁面判 */
function uzRow(p,mode){ var s=uzState(p.u), nd=uzNeed(mode), ms=uzMiss(p,mode); return '<div class="pq pq-uz"><h3>用量（設定 &gt; 使用量）</h3><div class="uz-in"><label>本週 <input type="number" data-uz="u" min="0" max="100" step="1" inputmode="numeric" aria-label="本週用量百分比" value="'+esc(p.u||'')+'">%</label></div><span id="uz-line" class="uz-line">'+esc(uzLineTxt(s))+'</span><p class="uz-need" id="uz-need">'+uzNeedHtml(nd,ms)+'</p>'+'<p class="pq-hint">照 App「設定 &gt; 使用量」的「本週」%（Fable 已含在內，不另記）。</p>'+(PLAN==='Max'?'<div class="uz-in"><label>本次時段 <input type="number" data-uz="s" min="0" max="100" step="1" inputmode="numeric" aria-label="本次時段用量百分比" value="'+esc(p.us||'')+'">%</label></div><p class="pq-hint">選填（方案為 Max 才有）：照 App 的「目前工作階段」%；有填才寫時段推估句。</p>':'')+'</div>'; } /* v3.01：Ultra 沒有工作階段，只記週用量｜v3.86 規格 v4.28【三】第 16 條 (13) ⑤：Max 加選填的本次時段 % */
/* v2.31 規格【十三】第 15 條 (1)、【八】第 1 條 (10)：用量三格與週用量事件 */
var UZ2_KEY='tools-schedule-usage2-v1', UZ_SESS=300, UZ_MINEL=30, UZEV=null; /* v2.54 規格【三】第 16 條 (2)：紀錄時刻距時段起點未滿 UZ_MINEL 分不推算 */
function uz2All(){ try{ return JSON.parse(localStorage.getItem(UZ2_KEY)||'{}')||{}; }catch(_){ return {}; } }
function uz2Load(date){ return uz2All()[date]||{}; }
function uz2Save(date,s,r){ try{ var o=uz2All(), k={}; Object.keys(o).forEach(function(x){ if(x>=model.today)k[x]=o[x]; }); k[date]={s:s||'',r:r||''}; localStorage.setItem(UZ2_KEY,JSON.stringify(k)); }catch(_){} }
function uzCycle(nt){ nt=nt||SM.nowTaipei(); var td=nt.slice(0,10), nm=SM.toMin(nt.slice(11,16)), off=(SM.weekday(td)-5+7)%7; if(off===0&&nm<1260)off=7; return SM.addDays(td,-off); }
function uzTitle(cy){ return '週用量｜'+cy+' 21:00 起'; }
function uzPlain(d){ return String(d||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&'); }
function uzLogEv(cy){ var t=uzTitle(cy), a=(state.events.personal||[]).filter(function(x){ return (x.summary||'').trim()===t; })[0]||null; if(UZEV&&UZEV.cycle===cy&&(!a||uzPlain(UZEV.ev.description).length>=uzPlain(a.description).length))return UZEV.ev; return a; }
function uzAbs(d,hmTxt){ return d+' '+hmTxt; }
function uzLast(){ var nt=SM.nowTaipei(), ev=uzLogEv(uzCycle(nt)); if(!ev)return null; var ls=uzPlain(ev.description).split('\n').filter(function(l){ return /^\s*\d{4}-\d{2}-\d{2} \d{2}:\d{2}｜/.test(l); }); if(!ls.length)return null; var l=ls[ls.length-1].trim(), d=l.slice(0,10), t=l.slice(11,16), m=l.match(/時段\s*(\d{2}:\d{2})–(?:(\d{2})\/(\d{2})\s*)?(\d{2}:\d{2})/);
  var wu=l.match(/｜週\s*(\d+(?:\.\d+)?)%/), su=l.match(/時段[^｜]*?(\d+)%\s*(?:｜|$)/), base={at:t,dt:d,u:wu?+wu[1]:null,s:su?+su[1]:null,r:''}; /* v2.37：多回傳週 %、時段 %、重置時刻與紀錄時刻 */
  if(!m)return Object.assign(base,{end:'',txt:'未開始'}); var ed; if(m[2]){ var y=+d.slice(0,4); if(+m[2]<+d.slice(5,7))y++; ed=y+'-'+m[2]+'-'+m[3]; } else ed=SM.toMin(m[4])>SM.toMin(t)?d:SM.addDays(d,1); return Object.assign(base,{end:uzAbs(ed,m[4]),txt:m[1]+'–'+m[4],r:m[4]}); }
function uzNeed(mode){ var p=pre||{}; if(p.uzFresh)return {req:true,why:'本週 % 已預填 '+p.uzFrom+' 的紀錄（1 小時內），沒變可直接送，有變請改；數字相同不另記'}; if(p.uzOld)return {req:true,why:'本週 % 必填：上次紀錄 '+md0(p.uzOld.at.slice(0,10))+' '+p.uzOld.at.slice(11,16)+' 是 '+p.uzOld.u+'%，已超過 1 小時，請照 App 重填'}; return {req:true,why:'本週還沒有用量紀錄：本週 % 必填'}; } /* v3.86 規格 v4.28【十三】第 15 條 (1)：1 小時內記過才預填 */
var UZ_AT_KEY='tools-schedule-usage-at-v1', UZ_PRE_MIN=60;
function uzAtSave(u){ var n=uzNum(u); if(n==null)return; try{ localStorage.setItem(UZ_AT_KEY,JSON.stringify({u:n,at:SM.nowTaipei().slice(0,16)})); }catch(_){} }
function uzAtLoad(){ try{ return JSON.parse(localStorage.getItem(UZ_AT_KEY)||'null'); }catch(_){ return null; } }
function uzPreFill(p){ var nt=SM.nowTaipei().slice(0,16), c=[], L=null; try{ L=uzLast(); }catch(_){} if(L&&L.u!=null)c.push({u:L.u,at:L.dt+' '+L.at}); var A=uzAtLoad(); if(A&&A.u!=null&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(A.at||''))c.push({u:A.u,at:A.at}); c.sort(function(x,y){ return x.at<y.at?1:x.at>y.at?-1:0; }); var x=c[0]||null, age=x?uzlTs(nt)-uzlTs(x.at):Infinity; p.uzOld=x; p.uzFresh=!!x&&age>=0&&age<=UZ_PRE_MIN; p.u=p.uzFresh?String(x.u):''; p.uzFrom=p.uzFresh?x.at.slice(11,16):''; var z=uz2Load((view&&view.day&&view.day.date)||model.today); p.us=z.s||''; p.ur=z.r||''; } /* 週用量事件最後一筆紀錄行或這台裝置送出的時刻，取較新的；1 小時內才預填，可不改直接送 */
function uzReset(r,nt){ nt=nt||SM.nowTaipei(); if(!/^\d{2}:\d{2}$/.test(String(r||'')))return null; var td=nt.slice(0,10), nm=SM.toMin(nt.slice(11,16)), rm=SM.toMin(r), d=rm>nm?td:SM.addDays(td,1), gap=rm>nm?rm-nm:rm+1440-nm; return gap>UZ_SESS?null:{date:d,min:rm}; }
function uzMiss(p,mode){ return uzNum(String(p.u||'').trim())==null?['本週']:[]; } /* v3.01：只看本週 %（Ultra 沒有工作階段） */
function uzNeedHtml(nd,ms){ return esc(nd.why)+(ms.length?'｜<b>缺：'+esc(ms.join('、'))+'</b>':''); }
function uzBtns(off){ document.querySelectorAll('#pre [data-dgo]').forEach(function(b){ if(off)b.dataset.off='1'; else delete b.dataset.off; b.disabled=!!off; }); }
function uzF1(x){ var v=Math.round(x*10)/10; return v.toFixed(1); }
function uzLineOf(mode,p,nt){ nt=nt||SM.nowTaipei(); var u=uzNum(p.u), s=uzNum(p.us), c=uzClock(nt), lx=c.since/10080*100, df=Math.round((u-lx)*10)/10, ss;
  var rr=uzReset(p.ur,nt); if(!rr)ss='時段 未開始 '+s+'%'; else { var stM=rr.min-UZ_SESS, sd=rr.date; if(stM<0){ stM+=1440; sd=SM.addDays(sd,-1); } ss='時段 '+hm(stM)+'–'+(sd!==rr.date?md0(rr.date)+' ':'')+hm(rr.min)+' '+s+'%'; }
  var L0=uzLast(), bc=uzBarCount(L0?L0.dt+' '+L0.at:uzCycle(nt)+' 21:00',nt.slice(0,16)); /* v2.55 規格【八】第 1 條 (10)：行尾棒數＝上一筆紀錄之後到這一筆（含）；本週期第一筆從週期起點算 */
  return nt+'｜'+(mode==='now'?'現況':mode==='rest'?'調整':'整日')+'｜週 '+u+'%｜對照 '+uzF1(lx)+'%｜差 '+(df>0?'+':'')+uzF1(df)+'｜'+uzBarTxt(bc); } /* v3.01 規格 v3.35【八】第 1 條 (10)：新行不寫時段段落（ss 不再使用），舊行照舊解析 */
function md0(d){ return d.slice(5,7)+'/'+d.slice(8,10); }
async function uzWrite(line,cy){ var cal=ME_ID, t=uzTitle(cy), ev=uzLogEv(cy), out;
  if(ev){ var fr=await api.get(cal,ev.id); if((fr.summary||'').trim()!==t)throw {code:'stale',message:'週用量事件標題已變更'}; var d=fr.description||'', html=/<br\s*\/?>|<\/p>|<\/div>/i.test(d), nd=d?(html?d+'<br>'+esc(line):d.replace(/\n+$/,'')+'\n'+line):line; if(nd.length>8000)throw {code:'too_long',message:'週用量事件說明已滿（追加後 '+nd.length+' 字，上限 8,000），請到對話整理該事件'}; /* v3.05 L8 規格【八】第 1 條 (10)：追加前先算長度 */ await api.update({calendarId:cal,eventId:ev.id,description:nd,notificationLevel:'NONE'}); out=await api.get(cal,ev.id); }
  else { var cr=await api.create({calendarId:cal,summary:t,description:line,allDay:true,startTime:cy+'T00:00:00Z',endTime:SM.addDays(cy,1)+'T00:00:00Z',availability:'AVAILABILITY_FREE',useDefaultReminders:false,notificationLevel:'NONE'}); out=cr&&cr.id?cr:null; if(out){ try{ out=await api.get(cal,cr.id); }catch(_){} } }
  if(out){ UZEV={cycle:cy,ev:out}; var arr=state.events.personal||[], k=-1; arr.forEach(function(x,i){ if(x.id===out.id)k=i; }); var s=slim(out); if(k>=0)arr[k]=s; else arr.push(s); state.events.personal=arr; }
  return out; }
function uzRecord(mode,p){ var ms=uzMiss(p,mode), u=String(p.u||'').trim(), s=String(p.us||'').trim(), r=String(p.ur||'').trim(); if(ms.length||!u)return; uzAtSave(u); /* v3.86：送出就記本機時刻（數字相同不另記紀錄行，也算 1 小時內填過） */ var L0=uzLast(); if(L0&&L0.u===uzNum(u)){ if(mode!=='now')arcUzSet(false,'same'); hint('與 '+esc(L0.at)+' 紀錄相同，不另記'); return; } /* v3.01：週 % 與最後一筆相同就不另記 */ var nt=SM.nowTaipei(), line=uzLineOf(mode,p,nt), cy=uzCycle(nt);
  if(mode!=='now')arcUzSet(false); uzWrite(line,cy).then(function(){ if(mode!=='now')arcUzSet(true); hint('已記用量：'+esc(line)); }).catch(function(e){ if(mode!=='now')arcUzSet(false); var m='用量紀錄沒有寫入：'+errText(e); logErr('用量紀錄',m); try{ $('ask-note').textContent=m; }catch(_){} try{ hint(esc(m)); }catch(_){} }); return true; } /* v2.73：回傳 true＝這次會追加紀錄行（凍結面板的「稍後」因此失效） */
/* v2.48 規格【三】第 16 條：現在區用量列（時段配速、進行中模型件數、該更新了、更新用量） */
var UZ_WARN=70, UZ_WARN_H=48; /* v2.90 規格 v3.21【十】第 6 條：檢討警戒＝週用量已用 70% 且距重置 2 天以上 */
var UZL_STALE=60, UZL_OPUS=3, uzlF=null, uzlBusy=false;
function uzlTs(x){ return Date.UTC(+x.slice(0,4),+x.slice(5,7)-1,+x.slice(8,10),+x.slice(11,13),+x.slice(14,16))/60000; }
function uzlFmt(m){ var d=new Date(m*60000), iso=d.toISOString(), day=iso.slice(0,10), t=iso.slice(11,16); return (day===model.today?'':md0(day)+' ')+t; }
function uzlAgo(m){ return m<60?Math.max(0,Math.round(m))+' 分前':Math.floor(m/60)+' 小時前'; }
function uzlCounts(){ var o={Opus:0,Fable:0,Sonnet:0,其他:0,n:0,est:{Opus:0,Fable:0,Sonnet:0,其他:0}}, P=null; try{ P=(plan&&plan.date===model.today&&plan.uz)?plan:pcLoad().days[model.today]||null; }catch(_){} /* v2.49 規格【三】第 16 條 (4)：沒有建議模型的先用今天規劃排程的判斷，再依標題推估 */
  ALL.forEach(function(e){ if(!e.live||e.finished||e.intr)return; var m=uzPgModel(e), est=false; if(!m){ est=true; m=uzDefModel(e); } /* v3.86：沒有建議模型用頁面預設，不再看規劃排程 */ var k=/^opus/i.test(m)?'Opus':/^fable/i.test(m)?'Fable':/^sonnet/i.test(m)?'Sonnet':'其他'; o[k]++; /* v3.55 規格【三】第 16 條 (4)：Fable 另列 */ o.n++; if(est)o.est[k]++; }); return o; }
function uzlState(){ var nt=SM.nowTaipei(), L=uzLast(), c=uzlCounts(), o={L:L,c:c,nt:nt}; if(L){ o.at=L.dt+' '+L.at; o.age=uzlTs(nt)-uzlTs(o.at); o.exp=!!L.end&&L.end<=nt; if(L.end&&!o.exp){ var e1=uzlTs(L.end), st=e1-UZ_SESS, rec=uzlTs(o.at); o.el=Math.max(0,Math.min(100,Math.round((uzlTs(nt)-st)/UZ_SESS*100))); var E0=uzEst(L,nt), sE=E0&&E0.s!=null?E0.s:L.s, tt=E0&&E0.last?uzlTs(E0.last):rec; /* v2.55 規格【三】第 16 條 (2) ②：N＝時段用量推估，t＝紀錄之後最後一棒的開始時刻（沒有新棒用紀錄時刻） */ if(sE>=100)o.full=true; else if(sE>0&&tt-st>=UZ_MINEL){ var ex=st+(tt-st)*100/sE; if(ex<e1)o.pace=uzlFmt(ex); } } } o.E=uzEst(L,nt);
  var a=!!(L&&o.exp&&c.n>=1), b=!!(L&&o.age>=UZL_STALE&&c.Opus>=UZL_OPUS), cc=!!((!L||L.dt!==model.today)&&c.n>=1); o.need=a||b||cc; return o; } /* v3.24：「稍後」停用（規格【十】第 6 條），記錄新數字後才解除 */
function uzlPre(o){ if(o.L&&o.L.u!=null)return {u:String(o.L.u),from:o.L.at}; return {u:uzLoad(model.today)}; } /* v3.01：預填最後一筆紀錄的週 % */
document.addEventListener('input',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.uzlf)return; if(!uzlF)uzlF={}; uzlF[t.dataset.uzlf]=t.value.trim(); uzlF.edit=1; });
document.addEventListener('click',function(ev){ var t=ev.target.closest&&ev.target.closest('[data-uzl]'); if(!t||t.disabled)return; var k=t.dataset.uzl;
  if(k==='rec'){ if(smLock||writing||uzlBusy)return; var f=uzlF||{}, p={u:f.u||'',us:f.s||'',ur:f.r||''}, ms=uzMiss(p,'now'); if(ms.length)return hint('用量缺：'+esc(ms.join('、')));
    var L0=uzLast(); if(L0&&L0.u===uzNum(p.u)){ /* v3.01：只比週 % */ uzAtSave(p.u); uzlF=null; render(); return hint('與 '+esc(L0.at)+' 紀錄相同，不另記'); }
    var nt=SM.nowTaipei(), line=uzLineOf('now',p,nt); uzAtSave(p.u); uzlBusy=true; render();
    var fzOk=false; uzWrite(line,uzCycle(nt)).then(function(){ uzSave(model.today,p.u); uz2Save(model.today,p.us,p.ur); uzlF=null; fzOk=true; hint('已記用量：'+esc(line)); }).catch(function(e){ var m='用量紀錄沒有寫入：'+errText(e); logErr('用量紀錄',m); status('<span class="err">'+esc(m)+'</span>'); hint(esc(m)); }).then(function(){ uzlBusy=false; render();  }); } }); /* v2.73 規格【十七】第 2 條 (2)：紀錄行追加成功之後 */
/* v2.73 規格【十七】：用量超出與凍結。超出＝今天已排點數－今天可用點數 ≥ 2；面板逐件選保留／改 Sonnet／延後／取消或併案，一批寫入、可整批復原 */
var FZ=null; /* v3.06：用量超出與凍結的停用程式已刪除（規格 v3.38），FZ 只留給切回重讀的略過條件 */
document.addEventListener('input',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.uz||!pre)return; var k=t.dataset.uz, v=t.value.trim(); if(k==='s')pre.us=v; else if(k==='r')pre.ur=v; else pre.u=v; var l=$('uz-line'); if(l)l.textContent=uzLineTxt(uzState(pre.u)); var nd=uzNeed(pre.mode), ms=uzMiss(pre,pre.mode), n=$('uz-need'); if(n)n.innerHTML=uzNeedHtml(nd,ms); uzBtns(ms.length>0); });
async function askClaude(force,go){ /* v3.86 規格 v4.28【十三】第 1、18 條：名稱沿用，已不呼叫 Claude；排法由頁面照規則排程（RS）在本機算完 */
  PREK=null; /* v3.33 規格【十三】第 2 條：從別的路進排法（顯示存著的排法、排到一半繼續、送出開始規劃）時丟掉收起時暫存的答案 */
  if(!force){ var pc=pcGet(view.day); if(pc&&!pc.finished){ plan=pc; pre=null; render(); $('ask-note').textContent=''; return; } } /* v1.36：排法區塊標題已寫「今天 HH:MM 的建議」，不另顯示 */
  if(go===undefined){ var raw0=pcLoad().days[view.day.date]; pre={date:view.day.date,a:null,mode:'full',why:raw0&&pcWritten(raw0)?'今天 '+(raw0.at||'')+' 已排過並寫入':'今天還沒排過',req:{a:'',rel:'after',b:''},step:raw0&&raw0.wlog?'pick':'q',pk:'today'}; preDay(view.day); (function(){ var ts=tmrSug(view.day); if(ts){ pre.pk='tmr'; pre.why=ts; pre.step='pick'; } })(); if(view.day.date===model.today&&nowMin()<300){ pre.night=1; pre.mode='full'; pre.step='q'; pre.prev=null; pre.a=dirLoad(view.day.date); parApply(pre.a); } /* v3.03 規格 v3.37【十三】第 2 條：00:00–05:00 當作前一晚規劃剛到的這天 */ pre.via=pre.step==='pick'; /* v2.91 規格 v3.23【十三】第 2 條：直接進規劃今天，寫入過或規劃明天標建議時才先出情境頁 */ uzPreFill(pre); /* v3.86 規格 v4.28【十三】第 15 條 (1)：1 小時內記過才預填 */ plan=null; render(); var pe=$('pre'); if(pe&&pe.scrollIntoView)pe.scrollIntoView({block:'nearest'}); $('ask-note').textContent=''; return; }
  var day=view.day, ans0=go||{}, skipIds=ans0.skip||{}, focus=ans0.focus||[], cands=planCands(day), rest=ans0.mode==='rest', rcL=rest?restCands(day):[], rcS={}; rcL.forEach(function(e){ rcS[e.id]=1; if(cands.indexOf(e)<0)cands.push(e); });
  var tmrS={}; if(ans0.tmr&&model.days[0]&&model.days[0].date===ans0.tmr){ stripItems(model.days[0]).forEach(function(e){ if(e.finished||!e.movable||pastSelf(e)||cands.indexOf(e)>=0)return; tmrS[e.id]=1; cands.push(e); }); } /* v2.58 規劃明天：今天沒排完的待安排一起排 */
  var mustL=(ans0.must||[]).map(function(id){return EVX[id]}).filter(function(e){return e&&!e.finished}); mustL.forEach(function(e){ if(cands.indexOf(e)<0)cands.push(e); });
  var r2=ans0.r2||null, prevPlan=r2?plan:null, ed=(r2&&r2.edits)||{}, pvBy={}; if(r2)(r2.prev||[]).forEach(function(p){ pvBy[p.id]=p; });
  Object.keys(ed).forEach(function(id){ var e=EVX[id], q=ed[id]; if(!e||e.finished||!e.movable||!q)return; if(q.kind!=='move'&&q.kind!=='drop'&&cands.indexOf(e)<0)cands.push(e); }); /* 第 18 條 (1) ①：你調整過的（含原本是可提前的）一定進這輪 */
  var nm=day.date===model.today?nowMin():0, lo=day.date===model.today?SM.ceil5(nm):0, isMax=PLAN==='Max';
  var UZ=uzState(ans0.usage), uN=uzNum(ans0.usage), ahead=false, aheadN=0, avail=null; if(isMax&&uN!=null){ var ex0=uzExp(SM.nowTaipei()); if(ex0!=null){ aheadN=Math.round(uN-ex0); ahead=aheadN>=RS.MAX.ahead; } var W0=uzWall(uN,SM.nowTaipei()); if(W0&&((day.date===model.today&&W0.lb==='今天')||(day.date!==model.today&&W0.lb==='明天')))avail=W0.m; } /* 方案為 Max：④ 今天可用點數、⑦ 超前都用照理點（【三】第 16 條 (10)(11)） */
  var EP=earlyCands(day,true).filter(function(e){ return cands.indexOf(e)<0&&!rcS[e.id]&&mustL.indexOf(e)<0&&!(ed[e.id]&&(ed[e.id].kind==='move'||ed[e.id].kind==='drop')); });
  if(focus.length){ focusPool(day).forEach(function(e){ if(e.date<=day.date||cands.indexOf(e)>=0||EP.indexOf(e)>=0||focus.indexOf(focusKey(e))<0||noEarly(e)||e.rule.wait||(!day.work&&e.crole==='ctx'))return; if(ed[e.id]&&(ed[e.id].kind==='move'||ed[e.id].kind==='drop'))return; EP.push(e); }); EP.sort(earlyCmp(day)); } /* 第 18 條 (4)：優先推進的專案從之後幾天多拉，照 earlyCands 的排序 */
  var candIds={}; cands.concat(EP).forEach(function(e){ candIds[e.id]=1; });
  if(!cands.length&&!EP.length){ $('ask-note').textContent='這天沒有待安排或可提前的事，或空檔不足 15 分鐘。'; return; }
  var sdir=ans0.slot||{}, SLS=day.slots.filter(function(x){return !x.fixed}).map(function(x){ return {k:x.k,t:x.t,w:[x.w[0],x.w[1]],dir:sdir[x.k]||''}; });
  var busy=[], bseen={}; day.slots.forEach(function(sl){ if(sl.fixed)return; colItems(day,sl.k).forEach(function(x){ if(bseen[x.id]||candIds[x.id]||rcS[x.id]||skipIds[x.id])return; if(!((!x.finished&&!x.noCount)||x.keepCount))return; if(x.e<=Math.max(sl.w[0],lo))return; bseen[x.id]=1; busy.push({s:x.s,e:x.e,ovl:x.cls==='ovl',id:x.id}); }); }); /* 同 tdayLayout 的佔用條件 */
  var usedBars=isMax?day.events.filter(function(e){ return !e.allday&&!e.overdue&&!e.stale&&!e.finished&&uzScope(e)&&!candIds[e.id]&&!rcS[e.id]&&e.e>lo; }).length:0;
  var rq=ans0.req, reqB=rq&&EVX[rq.b], reqFixed=(reqB&&!candIds[reqB.id])?{s:reqB.s,e:reqB.e}:null;
  var carry=ans0.carry||'';
  function toIt(e,early){ var r=e.rule||{}, st=rsStep(e), z=uzOf(e,null), it={id:e.id,title:dsum(e),cal:e.crole,imp:r.imp||'中',impWhy:String(r.why||'').replace(/，.*$/,''),block:!!r.block,wait:!!r.wait,overdue:!!e.overdue&&!e.openNow,stale:!!e.stale,date:e.date,min:rsMin(e),rc:!!rcS[e.id],focus:focus.indexOf(focusKey(e))>=0,rev:!!e.isRev,ovl:!!ans0.par&&e.cls==='ovl',claude:uzScope(e),heavy:!!(z&&z.usage==='重'),dep:noEarly(e)};
    if(it.rc){ it.rcS=e.s; it.rcK=SM.column(e,day.work,day.church); }
    var nt=(prevPlan&&prevPlan.noteEd&&Object.prototype.hasOwnProperty.call(prevPlan.noteEd,e.id))?{date:model.today,text:prevPlan.noteEd[e.id]}:e.note; if(nt&&nt.text)it.note=RS.noteKind(nt.text,nt.date,day.date);
    if(st){ it.stepK=st.k; it.stepN=st.n; it.stepW=st.w; var pv=rsPrev(e,st,candIds,day); if(pv.b)it.blockedBy=pv.b; if(pv.ms)it.minStart=pv.ms; }
    if(!early){ var q=ed[e.id]; if(q){ if(q.kind==='move'||q.kind==='drop')it.lock={kind:'drop'}; else if(q.kind==='add'){ it.must=true; it.mustWhy='排進今天'; } else { var pv2=pvBy[e.id]; it.must=true; it.mustWhy=reqText(q,day); it.lock=q.kind==='slot'?{kind:'slot',slot:q.slot}:pv2?{kind:q.kind,slot:pv2.slot,ps:pv2.s}:null; } }
      if(mustL.indexOf(e)>=0){ it.must=true; it.mustWhy='排回今天'; } if(ans0.key===e.id){ it.must=true; it.mustWhy=(ans0.tmr||ans0.night?'明天':'這天')+'最重要的一件'; }
      if(tmrS[e.id]&&!it.must){ if(/^不帶/.test(carry))it.carry='今天沒做完：你選不帶到明天'; else if(/^只帶要緊/.test(carry)&&!(it.imp==='高'||it.block))it.carry='今天沒做完：只帶要緊的，這件分散到之後幾天'; } }
    return it; }
  var IT=cands.map(function(e){return toIt(e,false)}), EI=EP.map(function(e){return toIt(e,true)});
  var o={dir:ans0.dir||'',par:!!ans0.par,parBy:(ans0.parW!=null&&ans0.parO!=null)?{work:ans0.parW,off:ans0.parO}:null,plan:PLAN,focusOnly:!!ans0.fonly&&focus.length>0,tmr:!!(ans0.tmr||ans0.night),bar:UZ_BAR,avail:avail,ahead:ahead,aheadN:aheadN,usedBars:usedBars,usageBars:(isMax&&uN!=null)?Math.max(0,Math.floor((UZ_FULL-uN)/UZ_BAR+1e-9)):null}; /* ⑥ 用量棒數＝本週到 95% 還能開幾棒（每棒 UZ_BAR 點） */
  if(rq&&rq.a&&rq.b&&rq.a!==rq.b&&rest&&EVX[rq.a]&&reqB){ o.req={a:rq.a,rel:rq.rel,b:rq.b}; o.reqBT=dsum(reqB); if(reqFixed)o.reqFixed=reqFixed; }
  var RV=fixList(day.date).filter(function(e){ return (e.allday||e.date<day.date)&&!skipIds[e.id]; }) /* v1.2.7：固定日已過的定時事件也照原長度預留；當天的定時事件本來就占時段 */.map(function(e){ return {id:e.id,cal:e.crole,min:rsMin(e)}; }); /* GitHub v1.2.5 規格 v4.45【十三】第 18 條 (2)：日期固定的事先預留 */
  var res=RS.plan({date:day.date,work:day.work,lo:lo,slots:SLS,busy:busy,items:IT,early:EI,resv:RV,opt:o});
  var items=cands.map(function(e){ return {id:e.id,how:'',opts:[{act:'keep',reason:''}],pick:0,on:false,early:false}; }).concat(EP.map(function(e){ return {id:e.id,how:'',opts:[{act:'keep',reason:''}],pick:0,on:false,early:true}; }));
  items=planExtras(items,day).map(function(p){ return normOpts(p,day); });
  var startIds=(prevPlan&&(prevPlan.start||restStartOld(prevPlan)))||(function(){ var o2=cands.map(function(e){return e.id}); Object.keys(view.nestedIds||{}).forEach(function(id){ if(o2.indexOf(id)<0)o2.push(id); }); stripItems(day).forEach(function(e){ if(!e.movable&&!e.finished&&(e.kind==='claude'||e.oldRev||e.legacy)&&o2.indexOf(e.id)<0)o2.push(e.id); }); return o2; })(); /* v2.07 規格【十三】第 9 條 (1)：起始待安排 */
  var sum=RS.summary(res,o); if(isMax){ var bt=Math.round(res.bars*UZ_BAR*10)/10; sum+=avail!=null?'今天照理還能用 '+avail+' 點（約 '+Math.floor(avail/UZ_BAR+1e-9)+' 棒；每日配額 '+res.quota+' 棒），已排 Claude 對話 '+res.bars+' 棒、約 '+bt+' 點'+(bt>avail?'：超過照理 '+(Math.round((bt-avail)*10)/10)+' 點，能改 Sonnet 或往後挪的先挪。':'，在照理以內。'):'今天可用點數算不出（沒有本週 %），只照每日上限 '+res.quota+' 棒。'; var sv=uzNum(ans0.sess); if(sv!=null)sum+='本次時段已用 '+sv+'%：照每棒 '+UZ_BAR_S+' 點約還能開 '+Math.max(0,Math.floor((100-sv)/UZ_BAR_S+1e-9))+' 棒（工作階段 '+(UZ_SESS/60)+' 小時）。'; if(ahead)sum+='超前照理 '+aheadN+' 點：「重」的事不排今天，改到重置後。'; } /* 方案為 Max：④⑤⑦ */
  plan={date:day.date,summary:sum.slice(0,600),items:items,cand:cands.length,early:EP.length,fixed:busy.length};
  plan.tday=res.today.map(function(t){ return {id:t.id,slot:t.slot,cs:t.s,ce:t.e,on:true}; }); plan.resv=res.resv||[];
  plan.why={}; plan.rz={}; plan.rank=res.rank; res.today.forEach(function(t){ plan.why[t.id]=t.why; }); res.rest.forEach(function(r){ plan.why[r.id]=r.why; plan.rz[r.id]={code:r.code,minD:r.minD||'',win:!!r.win,over:!!r.over}; });
  plan.written=false; plan.round=r2?r2.round+1:1; plan.ans={}; Object.keys(go||{}).forEach(function(k){ if(k!=='r2')plan.ans[k]=go[k]; }); plan.locks=ed; if(prevPlan&&prevPlan.rsel){ plan.rsel=prevPlan.rsel; rchgSet(plan); } plan.tmoves=r2?r2.moves:[]; plan.changes=r2?'依你的 '+Object.keys(ed).length+' 項調整'+(Object.keys(r2.notes||{}).length?'與 '+Object.keys(r2.notes).length+' 則備註':'')+'由頁面重算（第 '+plan.round+' 輪）':'';
  plan.tday.forEach(function(t){ var q=ed[t.id]; if(q&&q.kind!=='move'&&q.kind!=='drop')t.locked=reqText(q,day); });
  plan.uz={}; plan.uzU=UZ.u; plan.uzAhead=ahead; plan.uzWin=UZ.win; plan.uzDrop=res.rest.filter(function(r){return r.code==='heavy'}).map(function(r){ return dsum(EVX[r.id]||{}); }); plan.ctxDrop=res.rest.filter(function(r){return r.code==='ctx'}).map(function(r){ return dsum(EVX[r.id]||{}); }); plan.uzOverN=res.overN; plan.max=isMax?{avail:avail,quota:res.quota,bars:res.bars}:null;
  plan.mode=rest?'rest':'full'; plan.rc=rcL.map(function(e){return e.id}); plan.dir=dirText(go)+(o.req?(dirText(go)?'｜':'')+'要求：「'+dsum(EVX[rq.a])+'」排在「'+o.reqBT+'」'+(rq.rel==='before'?'之前':'之後'):''); plan.skip=Object.keys(skipIds).filter(function(k){return skipIds[k]}); plan.at=SM.nowTaipei().slice(11,16); plan.seen=cands.concat(EP).map(function(e){return e.id}); plan.start=startIds; pcSave(plan);
  render(); $('ask-note').textContent=''; planTop(); overNotice(day); if(res.overN)hint(esc('用量超出：自動移走 '+res.overN+' 件')); else if(plan.ctxDrop.length)hint(esc('非工作日：'+plan.ctxDrop.length+' 件公司的事沒排進這天，到「其餘改期」排到工作日：'+plan.ctxDrop.slice(0,3).join('、'))); else if(plan.uzDrop.length)hint(esc('用量超前：'+plan.uzDrop.length+' 件「重」的事沒排進今天，到「其餘改期」排到重置後：'+plan.uzDrop.slice(0,3).join('、')));
}
/* v3.86 規格 v4.28【十三】第 18 條：規則排程的資料轉接 */
function rsMin(e){ return Math.round((e.allday?(e.est!=null?e.est:(e.rule&&e.rule.est?e.rule.est[0]:SM.EST_GUESS)):e.dur/60)*60); } /* 與 tdayLayout 同一個時長 */
function rsStep(e){ var m=dn(e).replace(/^開[：:]\s*/,'').match(STEP_RE); return m?{k:m[1].trim(),n:m[2],w:m[3]}:null; }
function rsPrev(e,st,inSet,day){ var out={b:'',ms:0}; (ALL||[]).forEach(function(x){ if(!x||x===e||x.id===e.id||x.finished||inSet[x.id]||x.ro)return; var s2=rsStep(x); if(!s2||s2.k!==st.k||!(RS.stepCmp(s2,st)<0))return; if(!x.allday&&!x.overdue&&!x.stale&&x.date===day.date){ out.ms=Math.max(out.ms,x.e); return; } if(!out.b)out.b=dsum(x); }); return out; } /* 同任務前一棒不在這次的清單裡：今天的定時事件＝這棒排在它之後；其他（之後幾天、等待中）＝這棒不排今天 */
/* v1.34：每件的選項一律含這天還沒過的時段（晨間／上午／下午／晚上，依當下時間），Claude 的建議標「建議」；七天內其他待安排也列出，預設不動 */
function planSlots(day){ var nm=day.date===model.today?nowMin():0; return day.slots.filter(function(x){ return !x.fixed&&x.w[1]-Math.max(x.w[0],nm)>=15; }); }
function normOpts(p,day){ var sl=planSlots(day), ks=sl.map(function(x){return x.k}), src=p.opts||[];
  var sug=src.filter(function(o){return o.sug&&(o.act!=='slot'||ks.indexOf(o.slot)>=0)})[0]||null;
  var out=[]; if(sug)out.push(sug);
  sl.forEach(function(x){ if(sug&&sug.act==='slot'&&sug.slot===x.k)return; var c=src.filter(function(o){return o.act==='slot'&&o.slot===x.k})[0]; out.push(c?Object.assign({},c,{sug:false}):{act:'slot',slot:x.k,reason:''}); });
  src.forEach(function(o){ if(o.act==='move'&&!o.rest&&!(sug&&sug.act==='move'&&sug.date===o.date))out.push(Object.assign({},o,{sug:false})); });
  var ev=EVX[p.id], rd=model.days.filter(function(d){ return !d.work&&d.date>day.date&&(!ev||d.date!==ev.date); })[0]; /* v1.35：常設「改到假日」＝最近一個非工作日 */
  if(rd&&!out.some(function(o){return o.act==='move'&&o.date===rd.date}))out.push({act:'move',date:rd.date,rest:true,reason:''}); else if(rd)out.forEach(function(o){ if(o.act==='move'&&o.date===rd.date)o.rest=true; });
  var kp=src.filter(function(o){return o.act==='keep'})[0]||{act:'keep',reason:''}; if(!(sug&&sug.act==='keep'))out.push(Object.assign({},kp,{sug:false}));
  var def=sug?0:out.length-1, ki=out.map(function(o){return o.act}).lastIndexOf('keep'); /* v1.35：預設停在「先不動」，點選項＝採用（拿掉勾框） */
  return Object.assign({},p,{opts:out,def:def,pick:ki,on:false}); }
function planExtras(items,day){ var have={}; items.forEach(function(p){have[p.id]=1}); var add=[];
  planCands(day).forEach(function(e){ if(!have[e.id]){ have[e.id]=1; add.push({id:e.id,how:'',opts:[{act:'keep',reason:''}],early:false,extra:true}); } });
  model.days.forEach(function(d){ if(d.date<=day.date)return; stripItems(d).forEach(function(e){ if(have[e.id]||e.finished||!e.movable||(e.span||1)>1)return; have[e.id]=1; add.push({id:e.id,how:'',opts:[{act:'keep',reason:''}],early:true,extra:true}); }); });
  return items.concat(add); }
function applyTxt(n){ return '套用（寫入 '+n+' 件）'; }
function planN(){ return plan?plan.items.filter(function(q){return q.on&&(q.opts[q.pick]||{}).act!=='keep'}).length:0; }
function planPick(i,j){ var p=plan&&plan.items[i]; if(!p)return; p.pick=j; p.on=(p.opts[j]||{}).act!=='keep'; syncPi(i); } /* v1.27：改選排法＝採用這件；選先不動＝不採用 */
function planOn(i,v){ var p=plan&&plan.items[i]; if(!p)return; p.on=!!v&&(p.opts[p.pick]||{}).act!=='keep'; syncPi(i); }
function syncPi(i){ var p=plan.items[i], o=p.opts[p.pick]||{}, box=document.querySelector('[data-pi="'+i+'"]'); var rb=document.querySelector('input[name="pk'+i+'"][value="'+p.pick+'"]'); if(rb)rb.checked=true; /* v1.8：只改這一張，不重畫整頁、不換組，畫面不跳 */
  if(box){ box.classList.toggle('keep',o.act==='keep'); box.classList.toggle('changed',!!p.on&&p.pick!==p.def); box.classList.toggle('on',!!p.on); var ck=box.querySelector('[data-pon]'); if(ck){ ck.checked=!!p.on; ck.disabled=o.act==='keep'; } var r=box.querySelector('.pi-r'); r.hidden=!o.reason; r.querySelector('span').textContent=o.reason||''; }
  pgCount(); var n=planN(); document.querySelectorAll('[data-apply]').forEach(function(b){ b.textContent=applyTxt(n); b.disabled=!n||busy||writing; if(n)delete b.dataset.off; else b.dataset.off='1'; }); }
function pgCount(){ document.querySelectorAll('[data-pgn]').forEach(function(x){ var k=x.dataset.pgn, c=plan.items.filter(function(p){return p._g===k&&p.on}).length; x.textContent=c?'已勾 '+c:''; }); }
function optLabel(o,day,ear){ if(o.act==='move'&&o.rest)return '改到假日 '+md(o.date)+' 週'+SM.wdName(o.date); if(ear)return o.act==='slot'?'提前到'+slotName(o.slot,day):o.act==='move'?'改到 '+md(o.date)+' 週'+SM.wdName(o.date):'不提前'; return o.act==='slot'?'今天'+slotName(o.slot,day):o.act==='move'?'改到 '+md(o.date)+' 週'+SM.wdName(o.date):'先不動'; }
var pgOpen={}, dtOpen=false;
/* v1.48：「這天的排法」——Claude 排的時間表；頁面只核對不重疊、在時段內，衝突的往後找空檔，排不下標紅 */
function tdayLayout(day){ var par=!!(plan.ans&&plan.ans.par), out=[], ids={}; (plan.tday||[]).forEach(function(t){ids[t.id]=1}); var floor0=day.date===model.today?SM.ceil5(nowMin()):0;
  day.slots.forEach(function(sl){ if(sl.fixed)return; var ts=(plan.tday||[]).filter(function(t){return t.slot===sl.k}), rv=(plan.resv||[]).filter(function(t){ var e=EVX[t.id]; return t.slot===sl.k&&e&&!e.finished&&!e.check&&!e.done; }); if(!ts.length&&!rv.length)return;
    var lo=Math.max(sl.w[0],floor0), hi=sl.w[1];
    var occ=colItems(day,sl.k).filter(function(x){return !ids[x.id]&&!(plan.rc&&plan.rc.indexOf(x.id)>=0)&&((!x.finished&&!x.noCount)||x.keepCount)&&(plan.skip||[]).indexOf(x.id)<0&&x.e>lo}).map(function(x){return {s:x.s,e:x.e,ev:x}});
    var rows=occ.map(function(o){return {fixed:true,ev:o.ev,s:o.s,e:o.e}}), busy=occ.map(function(o){return [o.s,o.e,o.ev.cls==='ovl']}); /* v2.98：z[2]＝可重疊類 */
    rv.forEach(function(t){ rows.push({fixed:true,resv:true,ev:EVX[t.id],s:t.s,e:t.e}); busy.push([t.s,t.e,true]); }); /* GitHub v1.2.7：日期固定預留占一條道（同可重疊類） */
    var capK=parCap(day,sl.k,plan.ans); /* GitHub v1.2.0：核對也照這個時段選的同時件數 */
    function free(a,b,ev){ if(!(a>=lo&&b<=hi))return false; if(busy.some(function(z){ return z[3]&&!(b<=z[0]||a>=z[1]); }))return false; if(!par||capK<=1)return busy.every(function(z){return b<=z[0]||a>=z[1]}); if(ev&&ev.cls==='ovl'){ return RS.ivMaxOvl(busy.map(function(z){return {s:z[0],e:z[1],ovl:z[2]}}),a,b)<capK; } /* GitHub v1.1.1 試用：今日排程核對同一時刻最多 SM.PAR_MAX 件可重疊類 */ return busy.every(function(z){return z[2]||b<=z[0]||a>=z[1]}); } /* v3.86 規格 v4.28【三】第 16 條 (13) ②：方案為 Max 時同一時刻最多 5 件可重疊類 */ /* v2.98 規格 v3.32【十四】第 14 條：允許並行時，可重疊類可疊在任何事上（件數不設限）；獨立類只能疊在可重疊類上，不疊獨立類 */
    ts.slice().sort(function(a,b){return a.cs-b.cs}).forEach(function(t){ var e=EVX[t.id]; if(!e||e.finished)return; var est=Math.round((e.allday?(e.est!=null?e.est:(e.rule&&e.rule.est?e.rule.est[0]:SM.EST_GUESS)):e.dur/60)*60), d=(t.ce-t.cs>=5&&t.ce-t.cs<=240)?t.ce-t.cs:est, s=t.cs, over=false;
      if(!(s>=0&&free(s,s+d,e))){ s=-1; var c=lo, c5=function(){return Math.ceil(c/5)*5}; busy.slice().sort(function(a,b){return a[0]-b[0]}).concat([[hi,hi]]).forEach(function(z){ if(s<0&&z[0]-c5()>=d&&free(c5(),c5()+d,e))s=c5(); if(z[1]>c)c=Math.max(c,z[1]); }); if(s<0&&free(c5(),c5()+d,e))s=c5(); } /* GitHub v1.1.2 試用：往後找空檔時起點對齊到 5 分 */
      if(s<0){ over=true; s=lo; } else if(t.on)busy.push([s,s+d,e.cls==='ovl']);
      var done=!e.allday&&!e.overdue&&!e.stale&&e.date===day.date&&e.s===s&&e.e===s+d;
      rows.push({t:t,ev:e,s:s,e:s+d,over:over,done:done}); });
    rows.forEach(function(r){ if(r.fixed||r.over)return; r.par=rows.some(function(q){ return q!==r&&!q.over&&q.s<r.e&&q.e>r.s; }); });
    rows.sort(function(a,b){return a.s-b.s||(a.fixed?-1:1)}); out.push({sl:sl,rows:rows}); }); return out; }
function reqText(q,day){ if(!q)return ''; return q.kind==='slot'?'排到'+slotName(q.slot,day):q.kind==='move'?'改到 '+md(q.date)+' 週'+SM.wdName(q.date):q.kind==='earlier'?'排早一點':q.kind==='later'?'排晚一點':q.kind==='add'?'排進今天（找空檔，排不下就順延其他事）':'今天不排（第 4 步選日期）'; }
function tdayReqs(){ return (plan&&plan.tday||[]).filter(function(t){return t.req}); }
function tdaySel(t,i,day){ var e=EVX[t.id], o=['<option value="">'+(t.req?'已選：'+reqText(t.req,day):'調整…')+'</option>'];
  day.slots.forEach(function(sl){ if(sl.fixed||sl.k===t.slot)return; if(day.date===model.today&&sl.w[1]<=nowMin()+15)return; o.push('<option value="slot:'+sl.k+'">排到'+esc(sl.t)+'</option>'); });
  o.push('<option value="earlier">排早一點</option><option value="later">排晚一點</option>');
  var p=plan.items.filter(function(x){return x.id===t.id})[0], ds=[]; if(p)p.opts.forEach(function(x){ if(x.act==='move'&&ds.indexOf(x.date)<0)ds.push(x.date); });
  model.days.forEach(function(d){ if(d.date>day.date&&d.work&&ds.length<4&&ds.indexOf(d.date)<0)ds.push(d.date); });
  ds.sort();
  var RR=restRowsC(day); ds.forEach(function(d){ var dd=model.days.filter(function(x){return x.date===d})[0], cm=null; if(dd){ var oo=!!(e&&capPool(e,dd)==='o'); if(RR&&RR.left[d]!=null){ cm=(oo&&RR.leftO[d]!=null)?RR.leftO[d]:RR.left[d]; } else { var cc=capOf(dd); cm=(oo&&cc.leftO!=null)?cc.leftO:cc.left; } } /* GitHub v1.2.5：照這件用的那一份 */ var ov=cm!=null&&Math.floor(cm)<=0; o.push('<option value="move:'+d+'"'+(ov?' class="ov"':'')+'>改到 '+md(d)+' 週'+SM.wdName(d)+(cm!=null?'（'+capPair(cm)+'）':'')+'</option>'); }); /* v2.57 第 16 條 (5)：與其餘改期表頭同一個剩餘；任一把剩 0 以下整行紅字（原生選單不顯示顏色時靠「超」字） */
  (function(n){ if(n&&n>day.date)o.push('<option value="move:'+n+'">'+nwLabel(n)+'</option>'); })(nextWeekDay());
  o.push('<option value="drop">今天不排</option>'+(t.req?'<option value="clear">取消這項調整</option>':''));
  return '<select class="mini"'+(asking?' disabled':'')+' data-tdq="'+i+'" aria-label="調整「'+esc(e?e.title:'')+'」">'+o.join('')+'</select>'; }
function tdayOps(day){ var ops=[]; (plan.tmoves||[]).forEach(function(m){ var e=EVX[m.id]; if(e&&e.movable&&!e.finished&&(e.date!==m.date||!e.allday))ops.push({type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:m.date}}); }); tdayLayout(day).forEach(function(g){ g.rows.forEach(function(r){ if(r.fixed||!r.t.on||r.over||r.done||!r.ev.movable)return; ops.push({type:'time',calId:r.ev.calId,id:r.ev.id,ev:r.ev,to:{allday:false,date:day.date,s:r.s,e:r.e}}); }); }); return ops; }
function sendR2(extra,ok){ /* v3.86：重排第 3 輪確認不恢復（規格【三】第 16 條 (13) ⑧） */ var dd=model.days[sel], L=tdayLayout(dd), prev=[]; L.forEach(function(g){ g.rows.forEach(function(r){ if(!r.fixed)prev.push({id:r.ev.id,slot:g.sl.k,s:r.s,e:r.e}); }); });
    var ed={}; Object.keys(plan.locks||{}).forEach(function(k){ed[k]=plan.locks[k]}); tdayReqs().forEach(function(x){ ed[x.id]=x.req; }); Object.keys(plan.adds||{}).forEach(function(k){ ed[k]={kind:'add'}; }); if(extra)Object.keys(extra).forEach(function(k){ ed[k]=extra[k]; });
    var mv=(plan.tmoves||[]).filter(function(m){ return !ed[m.id]||ed[m.id].kind==='move'; }); Object.keys(ed).forEach(function(k){ if(ed[k].kind==='move'){ mv=mv.filter(function(m){return m.id!==k}); mv.push({id:k,date:ed[k].date}); } });
    var note='';
    var go={}; Object.keys(plan.ans||{slot:{}}).forEach(function(k){go[k]=plan.ans[k]}); if(!go.slot)go.slot={}; go.r2={round:plan.round||1,prev:prev,edits:ed,note:note,moves:mv,notes:(function(o){ var c={}; Object.keys(o||{}).forEach(function(k){c[k]=o[k]}); return c; })(plan.noteEd)};
    plan.terr=''; var rr=askClaude(true,go); if(rr&&rr.catch)rr.catch(askFail); } /* v1.64：重排與「排回今天」共用 */
function pendNote(day){ if(plan||pre||asking)return ''; var r=pcLoad().days[day.date]; if(!r||!r.tday||pcWritten(r)||r.finished)return ''; return '<p class="pnote warnline pend-plan">規劃排程排到一半（'+(r.todayDone?'今天已定案':'還沒定案')+'），還沒寫入日曆。<button type="button" class="btn mini" data-w data-resume="1">繼續</button></p>'; } /* v1.64 */
function noteDirty(){ return false; } /* v3.86 規格 v4.28【十三】第 8 條 (1)：「給 Claude 的補充」已刪 */
function reqN(){ return tdayReqs().length+Object.keys((plan&&plan.adds)||{}).length+Object.keys((plan&&plan.noteEd)||{}).length+(noteDirty()?1:0); } /* v1.68：調整＋要排進今天的件數 */
function addPool(day){ var inT={}; (plan.tday||[]).forEach(function(t){inT[t.id]=1}); (plan.tmoves||[]).forEach(function(m){inT[m.id]=1}); var out=[], seen={};
  planCands(day).concat(model.days.filter(function(d){return d.date>day.date}).reduce(function(a,d){ return a.concat(stripItems(d).filter(function(e){return !e.finished&&e.movable&&(e.span||1)===1})); },[])).forEach(function(e){ if(inT[e.id]||seen[e.id]||e.finished)return; seen[e.id]=1; out.push(e); }); return out; } /* 今天以外的待安排：今天（含逾期）與之後幾天 */
var addGOpen={}, addMore={};
function addMin(e){ return Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60); }
function addFree(day){ var now=day.date===model.today?nowMin():0, free=0; tdayLayout(day).forEach(function(g){ var w0=Math.max(g.sl.w[0],now), w1=g.sl.w[1]; if(w1<=w0)return; var used=0; g.rows.forEach(function(r){ if(r.over||(!r.fixed&&!r.t.on))return; used+=Math.max(0,Math.min(r.e,w1)-Math.max(r.s,w0)); }); free+=Math.max(0,w1-w0-used); }); return free; } /* v1.70：Claude 這一輪排完後，今天還沒到的時段剩多少空 */
function addTip(e){ var r=String((plan.why&&plan.why[e.id])||'').replace(/\s+/g,' ').trim(); return r.length>48?r.slice(0,48)+'…':r; } /* v3.86：這輪的理由句（規則排程看過的才有） */
function addHtml(day){ var L=addPool(day); if(!L.length)return ''; var ad=plan.adds||{}, by={}, ks=[], IR={'高':0,'中':1,'低':2}; L.forEach(function(e){ var k=(e.overdue||e.stale||e.date<=day.date)?'今天待安排（含逾期）':md(e.date)+' 週'+SM.wdName(e.date); if(!by[k]){by[k]=[];ks.push(k);} by[k].push(e); });
  var sel=L.filter(function(e){return ad[e.id]}), n=sel.length, sm=sel.reduce(function(a,e){return a+addMin(e)},0), free=addFree(day), ov=sm>free;
  var bar='<p class="td-acap'+(ov?' over':'')+'">'+(day.date===model.today?'今天':'這天')+'還有空 <b>'+dur(free)+'</b>｜已選 <b>'+n+'</b> 件、共 <b>'+dur(sm)+'</b>'+(ov?'｜<b class="neg">超過空檔，重排時會把排序較後的事改期</b>':'')+'</p>';
  var grp=ks.map(function(k,gi){ var es=by[k].slice().sort(function(a,b){ var x=(IR[a.rule&&a.rule.imp]==null?3:IR[a.rule.imp])-(IR[b.rule&&b.rule.imp]==null?3:IR[b.rule.imp]); if(x)return x; return (b.overdue||b.stale?1:0)-(a.overdue||a.stale?1:0); }), tot=es.reduce(function(a,e){return a+addMin(e)},0), ns=es.filter(function(e){return ad[e.id]}).length, op=addGOpen[k]!=null?addGOpen[k]:(gi===0||ns>0);
    var cols=(window.innerWidth||800)>=1200?3:(window.innerWidth||800)>=800?2:1, lim=addMore[k]?es.length:Math.max(6,cols*3), sh=es.filter(function(e,j){return j<lim||ad[e.id]});
    return '<details class="td-ag" data-addg="'+esc(k)+'"'+(op?' open':'')+'><summary><b>'+esc(k)+'</b><span>'+es.length+' 件・'+dur(tot)+(ns?'・已選 '+ns:'')+'</span></summary><div class="td-agl">'+sh.map(function(e){ var src=e.stale?'逾時 '+e.endTime:e.overdue?ovTxt(e):'', imp=e.rule&&e.rule.imp, tip=addTip(e);
      return '<label class="td-ar i'+(IMPK[imp]||'n')+(ad[e.id]?' on':'')+'"><input type="checkbox" data-add="'+esc(e.id)+'"'+(ad[e.id]?' checked':'')+(asking?' disabled':'')+' aria-label="把「'+esc(dsum(e))+'」調到今天"><span class="td-an"><span class="td-at">'+esc(dsum(e))+(src?'<em'+(/^(逾期|已過|逾時)/.test(src)?' class="hot"':'')+'>'+esc(src)+'</em>':'')+'</span><small>'+(imp?'<i class="td-ai">'+imp+'</i>・':'')+dur(addMin(e))+(tip?'・'+esc(tip):'')+'</small></span></label>'; }).join('')+'</div>'+(es.length>lim?'<button type="button" class="btn mini td-amore" data-addmore="'+esc(k)+'">再顯示 '+(es.length-sh.length)+' 件</button>':'')+'</details>'; }).join('');
  return '<details class="td-add"'+((plan.addOpen!=null?plan.addOpen:n>0)?' open':'')+' data-addd="1"><summary>其他待安排 '+L.length+' 件（今天沒排進的與之後 7 天）'+(n?'<b>｜已選 '+n+' 件、'+dur(sm)+'</b>':'')+'</summary><p class="pnote">勾選後調到今天（算你指定，排序最前），再按「依此重排」。各天依重要度排序；灰字是這輪的理由。</p>'+bar+grp+'</details>'; }
function adjBtns(rq){ return '<button type="button" class="btn'+(rq?' primary':'')+'" data-w data-tdre="1"'+(rq?'':' disabled data-off="1"')+'>依此重排'+(rq?'（'+rq+' 項）':'')+'</button><button type="button" class="btn" data-tdclr="1"'+(rq?'':' disabled data-off="1"')+'>取消調整</button>'; } /* v1.75：頂端與底部同一組 */
function tdayStep(){ return plan.finished?5:plan.todayDone?3:2; } /* v1.71：今日排程(2)／其餘改期(3)／寫入(4)；離開今日排程＝定案今天 */
function tdayView(){ var v=plan.view||Math.min(tdayStep(),4); return v<2?2:v; } /* v1.71：草稿與修改合併為「今日排程」 */ /* v1.63：步驟列可點，plan.view＝你點到的那一步，沒點就跟著進度 */
function syncTday(day){ (plan.tday||[]).forEach(function(t){ var e=EVX[t.id]; if(e&&!e.allday&&!e.overdue&&!e.stale&&e.date===day.date){ t.cs=e.s; t.ce=e.e; var k=SM.column(e,day.work,day.church); if(day.slots.some(function(x){return x.k===k&&!x.fixed}))t.slot=k; } }); } /* 送出後回到草稿或修改：時間表改用日曆現在的時間 */
/* v2.26 規格【十五】：格子元件（今日排程先用；時段欄 v2.27 起共用）。gridAssign／gridGeom 不碰畫面，可單獨測試 */
var GRID={PX:1.6,SHORT:48,MINH:24,COLW:160,AXW:46}, GSEL=null, SSEL=null, sPend=false; /* v2.27：SSEL＝時段欄格子目前開著詳細面板的事件 */
function gridAssign(items){ var cols=[]; function put(x){ for(var c=0;;c++){ if(!cols[c])cols[c]=[]; if(cols[c].every(function(y){return y.e<=x.s||y.s>=x.e})){ cols[c].push(x); x.col=c; return; } } }
  function ord(a,b){ return a.s-b.s||(b.e-b.s)-(a.e-a.s); }
  items.filter(function(x){return x.ind}).sort(ord).forEach(put); items.filter(function(x){return !x.ind}).sort(ord).forEach(put); return Math.max(1,cols.length); } /* 第 2 條：獨立類先放最左第一個空欄，其餘依開始時間（同時開始較長的先）放第一個空欄 */
function gridGeom(items,lo,hi){ var a0=lo, a1=hi; items.forEach(function(x){ if(x.s<a0)a0=x.s; if(x.e>a1)a1=x.e; });
  items.forEach(function(x){ x.top=(x.s-a0)*GRID.PX; var h=(x.e-x.s)*GRID.PX; if(x.e-x.s<30){ var nx=null; items.forEach(function(y){ if(y!==x&&y.col===x.col&&y.s>=x.e&&(nx==null||y.s<nx))nx=y.s; }); h=Math.max(GRID.MINH,Math.min(GRID.SHORT,nx==null?GRID.SHORT:(nx-a0)*GRID.PX-x.top)); } x.h=h; });
  return {a0:a0,a1:a1,height:(a1-a0)*GRID.PX}; } /* 第 3 條：1 分＝1.6px；短於 30 分以 48px 保底，只延伸到同欄下一件上緣，最少 24px */
function gridGroups(items){ var g=0; items.forEach(function(x){x.pg=0}); items.slice().sort(function(a,b){return a.s-b.s}).forEach(function(x){ if(x.pg)return; var mem=items.filter(function(y){return y!==x&&y.s<x.e&&y.e>x.s}); if(!mem.length)return; g++; var q=[x]; x.pg=g; while(q.length){ var c=q.pop(); items.forEach(function(y){ if(!y.pg&&y.s<c.e&&y.e>c.s){ y.pg=g; q.push(y); } }); } }); return g; } /* 規格【十四】第 6 條：互相重疊（含連鎖）為一組 */
function gridHtml(items,lo,hi,ncol,o){ o=o||{}; var G=gridGeom(items,lo,hi), ax='', ln='', m, SEL=o.slot?SSEL:GSEL, AT=o.slot?'data-sb':'data-gb'; /* v2.27：時段欄（o.slot）與今日排程共用 */
  for(m=Math.ceil(G.a0/30)*30;m<=G.a1;m+=30){ var y=(m-G.a0)*GRID.PX; ln+='<i class="gl'+(m%60?'':' h')+'" style="top:'+y+'px"></i>'; if(m%60===0&&m<G.a1)ax+='<span style="top:'+y+'px">'+hm(m)+'</span>'; }
  var bl=items.map(function(x){ var on=SEL===x.id; return '<div role="button" tabindex="0" class="gb'+(o.slot?' sb':'')+(x.ind?' ind':'')+(x.rsv?' rsv':'')+(x.off?' off':'')+(x.sv?' saving':'')+(x.now?' isnow':'')+(on?' sel':'')+'" '+AT+'="'+esc(x.id)+'"'+(o.slot?' data-id="'+esc(x.id)+'"'+(x.drag?' draggable="true"':''):'')+' aria-pressed="'+(on?'true':'false')+'" title="'+esc(hm(x.s)+'–'+hm(x.e)+' '+x.title)+'" style="top:'+x.top+'px;height:'+x.h+'px;left:calc('+x.col+' * 100% / '+ncol+');width:calc(100% / '+ncol+' - 4px)"><span class="gt">'+hm(x.s)+'</span><span class="gn">'+esc(x.title)+'</span>'+(x.st?'<small class="gs'+(x.stBad?' bad':'')+'">'+esc(x.st)+'</small>':'')+'</div>'; }).join('');
  return '<div class="gscroll"><div class="grid" style="height:'+G.height+'px;min-width:'+(GRID.AXW+ncol*GRID.COLW)+'px"><div class="gax">'+ax+'</div><div class="gbody">'+ln+bl+'</div></div></div>'; }
function gridBucket(){ var w=window.innerWidth||800; return w>620?(w>=900?2:1):0; }
/* v2.27 時段欄套用格子（規格【十五】）：方塊一行＝開始時刻、標題、至多一個狀態；點開詳細面板＝【三】第 3 條卡片展開後的全部內容 */
function slotSt(e,k,day){ var sl=day.slots.filter(function(x){return x.k===k})[0], sm=view.sim[e.id];
  if(e.fmtBad)return ['格式異常',true]; if(e.sameBad)return ['同一件標記失效',true]; if(saving[e.id])return ['寫入中…',false]; if(sm&&sm.over&&!e.finished)return ['排不下',true];
  if(e.live&&!e.intr)return ['進行中 '+liveSince(e)+' 起',false]; if(e.live&&e.intr)return ['可能已中斷',true];
  var pq=peerSt(e,day.date); if(pq&&pq[1])return pq; /* v2.93 規格【三】第 3 條 (12) */
  if(e.movable&&!e.finished&&e.rem&&e.rem.known&&e.rem.mode==='none'&&!(day.date===model.today&&e.s<=nowMin()))return ['無提醒',true];
  if((e.freeRem||e.isPxRem)&&!e.finished)return ['不佔時間',false];
  if(e.movable&&!e.finished&&sl&&((k==='eve'&&e.e>sl.w[1])||(k==='morn'&&day.work&&e.s>=RT.mornWork)))return ['建議移走',true];
  if(pq)return pq;
  return ['',false]; }
function slotGridEvents(day,k,nestedIds){ return day.events.filter(function(e){ return !e.sameHost&&!e.allday&&!e.overdue&&!e.stale&&!e.finished&&SM.column(e,day.work,day.church)===k&&(!(e.noCount&&!e.keepCount)||e.freeRem||e.isPxRem); }); } /* 第 8 條：收進回訪的定時提醒也各自畫方塊 */
function slotFit(){ var w=window.innerWidth||800, W=Math.min(w,1180)-(w>620?64:32); if(w>=900)W-=392; return Math.max(2,Math.floor((W-GRID.AXW)/GRID.COLW)); } /* v2.42 規格【十五】第 9 條：一個時段放得下的欄數；900px 以上一律預留右側詳細面板，開關面板時合併結果不變 */
function slotItems(day,nestedIds){ var by={}, all=[], nc={}, fit=slotFit(); day.slots.forEach(function(c){ if(c.fixed)return; by[c.k]=slotGridEvents(day,c.k,nestedIds).map(function(e){ var st=slotSt(e,c.k,day); var x={id:e.id,s:e.s,e:e.e,ind:e.cls!=='ovl',title:dsum(e),st:st[0],stBad:st[1],sv:!!saving[e.id],drag:!!(e.movable&&!e.finished),ev:e,k:c.k,now:day.date===model.today&&(e.live?!e.intr:(e.s<=nowMin()&&e.e>nowMin()))}; all.push(x); return x; }); });
  gridGroups(all.filter(function(x){ return !x.ev.isPxRem; })); var ls={}; /* v3.21：代記星星不包進並行組 */ Object.keys(by).forEach(function(k){ var it=by[k]; nc[k]=it.length?gridAssign(it):1; if(it.length)ls[k]=true; }); /* v2.52 規格【十五】第 9 條：時段欄一律清單 */
  return {by:by,all:all,nc:nc,fit:fit,ls:ls}; } /* v2.42 規格【十五】第 2 條：欄數各時段分開計算；v2.43 第 9 條：欄數超過放得下的時段改清單模式 */
function slotList(it,nc){ var L=it.slice().sort(function(a,b){return a.s-b.s||a.e-b.e}), out=[], i=0; /* v2.52 規格【十五】第 9 條：一律清單；並行組包成一組，組首寫起訖、件數與上限 */
  function row(x,mt){ var e=x.ev, ac=tailAc(e); var st=x.st; if(e.live&&!e.intr&&e.liveAge!=null){ var lf=function(m){return m>=60?dur(m):m+' 分'}, ov=e.liveAge-(e.liveN||60); st+='，已 '+lf(Math.max(0,e.liveAge))+'／預計 '+lf(e.liveN||60)+(ov>0?'，超過 '+lf(ov):''); } /* v2.46 */ return '<div class="sl-row'+(x.ind?' ind':'')+(e.live&&!e.intr&&!e.finished?' lv':'')+(x.now?' isnow':'')+(x.sv?' saving':'')+(SSEL===x.id?' sel':'')+(mt!=null?' sl-pc':'')+'"'+(mt?' style="margin-top:'+mt+'px"':'')+' data-sr="'+esc(x.id)+'" data-id="'+esc(x.id)+'"'+(x.drag?' draggable="true"':'')+' tabindex="0" aria-pressed="'+(SSEL===x.id?'true':'false')+'"><span class="gt">'+hm(x.s)+'–'+hm(x.e)+'</span>'+((e.rule&&!e.finished&&!e.holiday&&e.movable)?'<span class="imp i'+IMPK[e.rule.imp]+'" title="'+esc(e.rule.why||'一般')+'">'+e.rule.imp+'</span>':'')+'<span class="gn">'+esc(x.title)+(e.sameGuest?' <small class="gs">含：'+esc(e.sameGuest.title)+' '+hm(e.sameGuest.s)+'–'+hm(e.sameGuest.e)+'</small>':'')+(st?' <small class="gs'+(x.stBad?' bad':'')+'">'+esc(st)+'</small>':'')+'</span><span class="sl-c">'+esc((e.cal||'')+(e.sameGuest?'＋'+e.sameGuest.cal:''))+'</span>'+uzTagL(e)+(ac.length?'<span class="sl-a">'+ac.join('')+'</span>':'')+'</div>'+(SSEL===x.id&&gridBucket()===1&&view&&view.day?slotPanel(view.day,x):''); } /* v3.74 規格【十五】第 5 條：620–900px 詳細面板接在該列正下方 */
  function parLanes(g){ var lanes=[], st=[]; g.slice().sort(function(a,b){return a.s-b.s||(b.e-b.s)-(a.e-a.s)}).forEach(function(y){ for(var c=0;;c++){ if(!lanes[c])lanes[c]=[]; var q=lanes[c]; if(!q.length||q[q.length-1].e<=y.s){ q.push(y); return; } } }); g.forEach(function(y){ if(st.indexOf(y.s)<0)st.push(y.s); }); st.sort(function(a,b){return a-b});
    return '<div class="sl-lanes">'+lanes.map(function(q){ return '<div class="sl-lane">'+q.map(function(y,j){ return row(y,j?0:Math.min(3,st.indexOf(y.s))*8); }).join('')+'</div>'; }).join('')+'</div>'; } /* v3.35 規格【十五】第 9 條：寬 900px 以上並行組分道並排——同時最多幾件就分幾欄，前一件結束的接在同一欄下面；各欄第一件依開始先後往下錯開 8px 一階（最多 24px）；放不下的欄換到下一排 */
  while(i<L.length){ var x0=L[i]; if(!x0.pg){ out.push(row(x0)); i++; continue; } var g=[]; while(i<L.length&&L[i].pg===x0.pg){ g.push(L[i]); i++; }
    if(g.length<2){ out.push(row(g[0])); continue; }
    var cc=SM.concur(g.map(function(y){return {s:y.s,e:y.e,cls:y.ev.cls,id:y.id}})), ni=g.filter(function(y){return y.ind}).length, lim=ni===g.length?1:ni>0?2:SM.PAR_MAX, mi=ni===g.length?cc.max:ni>1?SM.concur(g.filter(function(y){return y.ind}).map(function(y){return {s:y.s,e:y.e,cls:'ind',id:y.id}})).max:ni, bad=ni===g.length?cc.max>lim:mi>2, /* v3.05 甲3 規格【十五】第 9 條：混合組上限 2（只看獨立類） */ /* v2.98：混合組只看獨立類，最多 2 件 */ s0=Math.min.apply(null,g.map(function(y){return y.s})), e0=Math.max.apply(null,g.map(function(y){return y.e}));
    out.push('<div class="sl-grp pg'+(x0.pg%3)+'"><p class="sl-gh'+(bad?' bad':'')+'">'+hm(s0)+'–'+hm(Math.min(1440,e0))+' 並行 '+g.length+' 件｜同時最多 '+cc.max+(ni===g.length?'／上限 '+lim:ni>0?'（獨立類 '+mi+'／上限 2）':'')+'</p>'+(gridBucket()===2?parLanes(g):g.map(function(y){return row(y)}).join(''))+'</div>'); }
  return '<div class="slist">'+out.join('')+'</div>'; }
function slotPanel(day,x){ var sl=day.slots.filter(function(z){return z.k===x.k})[0];
  var e=x.ev, keep=xp[e.id], h; xp[e.id]=true; try{ h=card(e,x.k,day); }finally{ xp[e.id]=keep; }
  return '<aside class="gpanel spanel" aria-label="詳細面板"><header>'+(sl?'<span>'+esc(sl.t)+'</span>':(x.strip?'<span>待安排</span>':''))+(e.allday||e.overdue?'<b>'+(e.allday?'全天':ovTxt(e))+'</b>':'<b>'+hm(e.s)+'–'+e.endTime+'</b><span>'+dur(e.dur)+'</span>')+(e.grp?'<span>並行</span>':'')+'<button type="button" class="ic" data-sx="1" aria-label="關閉詳細面板">×</button></header>'+h+'</aside>'; }
function slotPick(id){ SSEL=(id==null||SSEL===id)?null:id; render(); if(SSEL){ var b=document.querySelector('.gb.sb.sel,.sl-row.sel'); if(b)try{ b.focus({preventScroll:true}); }catch(_){} if(b&&gridBucket()===1){ var cs=getComputedStyle(document.documentElement), top=(parseFloat(cs.getPropertyValue('--pin-h'))||0)+(parseFloat(cs.getPropertyValue('--days-h'))||0)+8, r=b.getBoundingClientRect(); if(r.top<top||r.top>window.innerHeight-120){ var dy=r.top-top; try{ window.scrollBy({top:dy,behavior:'smooth'}); }catch(_){ window.scrollBy(0,dy); } } } } } /* v3.74 規格【十五】第 5 條：620–900px 面板在列下方展開；打開後列頂端被頁首蓋住或落在畫面下緣附近時，才把列捲到頁首與日期頁籤下方 */
document.addEventListener('click',function(ev){ var t=ev.target; if(!t||!t.closest)return; if(t.closest('[data-sx]'))return slotPick(null); var ng=t.closest('[data-nowgo]'); if(ng){ var sc=document.querySelector('.cols>.col-'+ng.dataset.nowgo); if(sc)try{ sc.scrollIntoView({behavior:'smooth',block:'start'}); }catch(_){ sc.scrollIntoView(); } return; } /* v2.46 */ var b=t.closest('[data-sb]'); if(b&&!smLock)return slotPick(b.dataset.sb); var r=t.closest('[data-sr]'); if(r&&!smLock&&!t.closest('a,button,select,input'))slotPick(r.dataset.sr); }); /* v2.43：清單列點列開面板，點列上的按鈕與連結不開 */
document.addEventListener('keydown',function(ev){ var b=ev.target&&ev.target.closest&&ev.target.closest('[data-sb],[data-sr]'); if(!b||ev.target!==b)return; if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); slotPick(b.dataset.sb||b.dataset.sr); } });
/* 今日排程套用格子（規格【十三】第 8 條、【十五】） */
function whyLine(id){ var w=plan&&plan.why&&plan.why[id]; return w?'<small class="td-why">'+esc(w)+'</small>':''; } /* v3.86 規格 v4.28【十三】第 18 條 (5)：每列一句灰字理由 */
function whyList(L){ var rows=[]; L.forEach(function(g){ g.rows.forEach(function(r){ if(!r.fixed&&!r.over)rows.push(r); }); }); rows.sort(function(a,b){return a.s-b.s}); if(!rows.length)return ''; return '<details class="td-whyd"'+(WHY_OPEN?' open':'')+'><summary>每件為什麼這樣排（'+rows.length+' 件）</summary><ol class="td-whyl" aria-label="為什麼這樣排">'+rows.map(function(r){ return '<li><b>'+hm(r.s)+'</b> '+esc(dsum(r.ev))+whyLine(r.ev.id)+'</li>'; }).join('')+'</ol></details>'; } var WHY_OPEN=false; document.addEventListener('toggle',function(ev){ var t=ev.target; if(t&&t.classList&&t.classList.contains('td-whyd'))WHY_OPEN=t.open; },true); /* GitHub v1.1.2 試用：理由清單預設收起，點開後重畫仍保持展開 */ /* 格子版面：時間表下逐列寫理由 */
function tdayItems(day,L){ var all=[]; L.forEach(function(g){ g.items=[]; g.rows.forEach(function(r){ if(r.over)return; var e=r.ev, st='', bad=false;
      if(!r.fixed&&r.t.req)st='你要：'+reqText(r.t.req,day); else if(!r.fixed&&plan.noteEd&&Object.prototype.hasOwnProperty.call(plan.noteEd,e.id))st='你要：'+(plan.noteEd[e.id]?'依這則備註調整':'已撤銷備註');
      else if(r.resv){ st='日期固定預留（不寫日曆）'; }
      else if(e.fmtBad){ st='格式異常'; bad=true; } else if(e.live&&!e.intr)st='進行中 '+liveSince(e)+' 起'; else if(e.live&&e.intr){ st='可能已中斷'; bad=true; } else if(r.fixed&&!e.appt&&(e.kind==='claude'||e.oldRev||e.legacy)&&!e.finished){ st='已排好的對話事件，這輪不重排'; }
      else if(r.fixed&&e.movable&&!e.finished&&e.rem&&e.rem.known&&e.rem.mode==='none'&&!(day.date===model.today&&e.s<=nowMin())){ st='無提醒'; bad=true; }
      else if(r.fixed&&e.movable&&!e.finished&&((g.sl.k==='eve'&&e.e>g.sl.w[1])||(g.sl.k==='morn'&&day.work&&e.s>=RT.mornWork)))st='建議移走';
      var x={id:e.id,s:r.s,e:r.e,rsv:!!r.resv,ind:r.resv||e.cls!=='ovl',title:dsum(e),st:st,stBad:bad,off:!r.fixed&&!r.t.on,r:r,g:g}; r.x=x; g.items.push(x); all.push(x); }); });
  gridGroups(all); return {all:all,ncol:gridAssign(all)}; }
function tdayPanel(day,x,TV){ var r=x.r, e=r.ev, cx='<button type="button" class="ic" data-gx="1" aria-label="關閉詳細面板">×</button>', hd='<header><b>'+hm(r.s)+'–'+hm(r.e)+'</b><span>'+dur(r.e-r.s)+'</span>'+cx+'</header><h4>'+esc(dsum(e))+'</h4>';
  if(r.fixed)return '<aside class="gpanel" aria-label="詳細面板">'+hd+'<p class="gp-tags"><span>'+(r.resv?'日期固定預留（固定 '+md(e.date)+'，不寫日曆，占一條道）':(!e.appt&&(e.kind==='claude'||e.oldRev||e.legacy))?'已排好的對話事件（這輪不重排）':'既定行程')+'</span><span>'+esc(e.cal)+'</span>'+(x.pg?'<span>並行</span>':'')+'</p></aside>'; /* 執行棒 2A：既定行程唯讀 */
  var p=plan.items.filter(function(q){return q.id===e.id})[0]||{}, i=plan.tday.indexOf(r.t), src=e.stale?'逾時 '+e.endTime:e.overdue?ovTxt(e):e.date!==day.date?'原 '+md(e.date):(e.allday?'今天':'');
  return '<aside class="gpanel" aria-label="詳細面板">'+hd+'<p class="gp-tags">'+(src?'<span'+(/^(逾期|已過|逾時)/.test(src)?' class="hot"':'')+'>'+esc(src)+'</span>':'')+'<span>'+esc(e.cal)+'</span>'+(r.done?'<span>已排好</span>':'')+(x.pg?'<span>並行</span>':'')+'</p>'
    +(r.t.req?'<p class="td-q">你要：'+esc(reqText(r.t.req,day))+'</p>':r.t.locked?'<p class="td-l">依你的調整：'+esc(r.t.locked)+'</p>':'')+(plan.why&&plan.why[e.id]?'<p class="gp-how"><b>為什麼</b>　'+esc(plan.why[e.id])+'</p>':'')+(uzScope(e)?'<p class="gp-uz">'+uzTag(e,plan)+'</p>':'')
    +'<div class="gp-act">'+(TV===1?'':tdaySel(r.t,i,day))+noteHtml(e)+'</div></aside>'; }
function tdayGridBody(day,L,TV){ var T=tdayItems(day,L), side=gridBucket()===2, selX=T.all.filter(function(x){return x.id===GSEL})[0]||null; if(!selX)GSEL=null;
  var main=L.map(function(g){ var nc=colItems(day,g.sl.k).filter(function(e){return e.noCount&&!e.finished&&!e.keepCount}).sort(function(a,b){return a.s-b.s});
    return '<div class="td-sl"><h4>'+esc(g.sl.t)+'<span>'+hm(g.sl.w[0])+'–'+hm(g.sl.w[1])+'</span></h4>'+(nc.length?'<p class="gnc">不佔時間：'+nc.map(function(e){return hm(e.s)+' '+esc(dsum(e))}).join('、')+'</p>':'')
      +(g.items.length?gridHtml(g.items,g.sl.w[0],g.sl.w[1],T.ncol):'<p class="gnc">這個時段排的事都排不下，已列入其餘改期</p>')+(!side&&selX&&selX.g===g?tdayPanel(day,selX,TV):'')+'</div>'; }).join('');
  return '<div class="gwrap'+(side&&selX?' has-side':'')+'"><div class="gmain">'+main+'</div>'+(side&&selX?'<div class="gside">'+tdayPanel(day,selX,TV)+'</div>':'')+'</div>'; }
function gridPick(id){ GSEL=(id==null||GSEL===id)?null:id; render(); if(GSEL){ var b=document.querySelector('.gb.sel'); if(b)try{ b.focus({preventScroll:true}); }catch(_){} } }
document.addEventListener('click',function(ev){ var t=ev.target; if(!t||!t.closest)return; if(t.closest('[data-gx]'))return gridPick(null); var b=t.closest('[data-gb]'); if(b)gridPick(b.dataset.gb); });
document.addEventListener('keydown',function(ev){ var b=ev.target&&ev.target.closest&&ev.target.closest('[data-gb]'); if(!b)return; if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); gridPick(b.dataset.gb); } });
(function(){ var last=gridBucket()+':'+slotFit(); window.addEventListener('resize',function(){ var b=gridBucket()+':'+slotFit(); if(b===last)return; last=b; if(!state.today||asking||busy||writing||drag)return; /* v2.27：時段欄也依寬度換版面 */ var a=document.activeElement; if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.id!=='td-note')return; var nt=$('td-note'); if(nt&&plan)plan.tnote=nt.value; render(); }); })(); /* 跨過 620／900px 時換版面 */
function tdayHtml(day){ if(!plan.tday)return ''; var V=tdayView(); if(V===4){ if(plan.written)return '<div class="td-done"><b>✓ 今天的排法與改天的事都已寫入日曆</b><span>請到下方時段欄查看；調整單件可拖曳或用卡片按鈕，整批重排請再按「規劃排程」。</span></div>'+rvBody(plan.wlog); return writeHtml(day); } if(V===3){ if(plan.written)return '<p class="pnote">已寫入日曆，這裡只供查看。</p>'+rvBody(plan.wlog); return restHtml(day); } if(!plan.tday.length)return '<p class="pnote warnline">這次沒有排進'+(day.date===model.today?'今天':'這天')+'的事；每件的理由在「其餘改期」。</p>'+(plan.written?'':addHtml(day));
  var TV=plan.written?1:V;
  var L=tdayLayout(day), n=tdayOps(day).length, nOver=0, nOn=0;
  var TI=tdayItems(day,L); L.forEach(function(g){ g.rows.forEach(function(r){ if(r.fixed)return; if(r.over)nOver++; if(r.t.on&&!r.over)nOn++; }); });
  var body=gridBucket()?tdayGridBody(day,L,TV):L.map(function(g){ return '<div class="td-sl"><h4>'+esc(g.sl.t)+'<span>'+hm(g.sl.w[0])+'–'+hm(g.sl.w[1])+'</span></h4>'+g.rows.map(function(r){
      var pgc=r.x&&r.x.pg?' pg pg'+(r.x.pg%3):'', pmk=r.x&&r.x.pg?'<b class="pmk">並行</b>':'';
      if(r.fixed)return '<div class="td-r fx'+pgc+'"><span class="td-t">'+hm(r.s)+'–'+hm(r.e)+'</span><span class="td-n"><span>'+pmk+esc(dsum(r.ev))+'</span><small>'+(r.resv?'日期固定預留':(r.ev.kind==='claude'||r.ev.oldRev||r.ev.legacy)?'對話事件':'既定')+'</small></span></div>';
      var e=r.ev, p=plan.items.filter(function(x){return x.id===e.id})[0]||{}, i=plan.tday.indexOf(r.t);
      var src=e.stale?'逾時 '+e.endTime:e.overdue?ovTxt(e):e.date!==day.date?'原 '+md(e.date):(e.allday?'今天':'');
      return '<div class="td-r'+(r.t.on?' on':' off')+(r.over?' over':'')+pgc+'"><span class="td-t">'+hm(r.s)+'–'+hm(r.e)+'</span><span class="td-n"><span>'+pmk+esc(dsum(e))+'</span>'+whyLine(e.id)+(src?'<em'+(/^(逾期|已過|逾時)/.test(src)?' class="hot"':'')+'>'+esc(src)+'</em>':'')+'<small>'+esc(e.cal)+'｜'+dur(r.e-r.s)+(r.over?'｜<b class="neg">排不下</b>':r.done?'｜已排好':'')+'</small>'+(r.t.req?'<b class="td-q">你要：'+esc(reqText(r.t.req,day))+'</b>':r.t.locked?'<span class="td-l">依你的調整：'+esc(r.t.locked)+'</span>':'')+(p.how?'<span class="td-h">'+esc(p.how)+'</span>':'')+uzTag(e,plan)+noteHtml(e)+'</span>'+(TV===1?'':tdaySel(r.t,i,day))+'</div>'; }).join('')+'</div>'; }).join('');
  return '<details class="tday" open><summary><b>'+(day.date===model.today?'今天':md(day.date)+' 週'+SM.wdName(day.date))+'的排法</b><span>照規則排的時間表'+(plan.round>1?'（第 '+plan.round+' 輪）':'')+'｜'+nOn+' 件'+(nOver?'｜<b class="neg">'+nOver+' 件排不下</b>':'')+'</span></summary>'+(plan.changes?'<p class="psum td-c">'+esc(plan.changes)+'</p>':'')+body+(gridBucket()?whyList(L):'')
    +(function(){ if(plan.written)return '<p class="pnote">這份排法已寫入日曆，僅供查看；要再調整請再按「規劃排程」。</p>'; if(TV===1)return '<p class="pnote">這是本輪的草稿，你的調整都已保留；要修改請點上方「修改」。</p>'; var rq=reqN(), mv=(plan.tmoves||[]).length; var pre0=plan.todayDone?'<p class="pnote">今天已定案，尚未寫入。要修改請用「調整…」再按「依此重排」，重排後需重新定案。</p>':'';
      return addHtml(day)+pre0+(plan.terr?'<p class="td-err" role="alert">上一次沒有排成：'+esc(plan.terr)+'</p>':'')
; })()+'</details>'; }
function restStartOld(p){ return (p.items||[]).filter(function(x){return !x.early}).map(function(x){return x.id}); } /* 舊快取沒有起始清單 */
function restCounted(e,d){ if(!d.work)return true; if(e.allday)return true; var k=SM.column(e,true); return k==='am'||k==='pm'; } /* 定時事件改到工作日：工時外的保留原時刻，不佔上班時段（同 restOps） */
/* v2.60 規格【三】第 3 條 (9)：依賴標註「（等：X）」——顯示去掉標註、所屬列下列依賴與狀態（只提示，不改日曆） */
/* v3.06 規格【二】第 3 條、原則第七節 (3)：依賴標註取標題最後一個「（等：」到結尾，結尾須為「）」，中間可含全形括號，不以「、」拆開（L1）；解析前先去掉已停用的凍結標註，接在前或後都一樣 */
var FRZ_G=/（凍：\d{1,2}\/\d{1,2}(?:\s+\d{1,2}:\d{2})?）/g;
function frzStrip(t){ return String(t||'').replace(FRZ_G,'').replace(/\s+$/,''); }
function depSplit(t){ t=frzStrip(t); var i=t.lastIndexOf('（等：'); if(i<0||!/）\s*$/.test(t))return {base:t.trim(),dep:''}; var d=t.slice(i+3).replace(/\s+$/,''); return {base:t.slice(0,i).replace(/\s+$/,'').trim(),dep:d.slice(0,-1).trim()}; }
function depsOf(e){ var d=depSplit(e&&(e.title||e.summary)).dep; return d?[d]:[]; }
function frzOf(e){ return null; } /* v3.06：凍結已停用，停用程式刪除（規格 v3.38） */
function noEarly(e){ var w=e&&wtOf(e); return !!(w&&w.k!=='open'); } /* 等待中的不列入可提前與延伸清單（判為可開的照一般規則，【十三】第 5 條） */
function frzLine(e){ return ''; }
function dn(e){ return depSplit(e&&e.title).base; }
function dsum(e){ return depSplit(e&&e.summary).base; }
/* ---- v3.06 規格【十八】等待與會議結論：本頁只讀、只推定、只顯示；解除定義只照原則第七節「依賴與解除」 ---- */
var TOPIC_RE=/^議題\s+([^｜\s]+)\s*｜\s*登記\s+([^｜\s]+)\s*｜\s*([\s\S]*)$/;
function topicOf(dep){ var m=String(dep||'').match(TOPIC_RE); return m?{tid:m[1],reg:m[2],name:m[3].trim()}:null; }
var WCL=[], WAITL=[], NFX={}, nfxBusy=false;
function wkPlain(e){ return String((e&&e.raw&&e.raw.description)||(e&&e.dsc)||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'); }
var WK_END_RE=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+結案｜定案報告[：:]/, WK_MERGE_RE=/(?:^|\n)[ \t]*整併｜原日曆/, WK_OPEN_RE=/(?:^|\n)[ \t]*(?:\d{4}-\d{2}-\d{2}[ \t]+(?:\d{1,2}:\d{2}[ \t]+)?)?轉開案[：:][ \t]*([^\n｜]*)/, WK_JOIN_RE=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+併入[ \t]+([^\n]+)/, WK_INTO_RE=/(?:^|\n)[ \t]*(?:\d{4}-\d{2}-\d{2}[ \t]+)?併入[：:][ \t]*([^\n]+)/; /* v3.07：整併 Skill 第四節第 2 步 (1) 寫「YYYY-MM-DD 併入：<存續方名稱>（第 N 步）」 */
var WSTEP_RE=/^(.+?)｜(\d+(?:-\d+)*)\s*(執行|審查)｜/;
function stepKey(n){ var m=String(n||'').match(WSTEP_RE); return m?{sh:m[1].trim(),n:m[2],w:m[3]}:null; }
function stepCmp(a,b){ var x=a.split('-').map(Number), y=b.split('-').map(Number); for(var i=0;i<Math.max(x.length,y.length);i++){ if(x[i]==null)return -1; if(y[i]==null)return 1; if(x[i]!==y[i])return x[i]-y[i]; } return 0; } /* 依數字逐層比，母步驟排在子步驟之前 */
/* 【十八】第 4 條候選的標題：去掉開頭「✓ 」「開：」「進行中：」「YYYY/MM/DD - 」（2-10 回報 (a)），已結案複本再去開頭「<專案>｜」（2-9 回報 (d)），與結尾依賴、凍結標註 */
function wkNorm(t,closed){ var x=String(t||'').replace(/^\s*✓\s*/,''); for(var k=0;k<2;k++){ x=x.replace(/^\s*(?:開[：:]|進行中[：:])\s*/,'').replace(/^\d{4}\/\d{2}\/\d{2}\s*-\s*/,''); if(closed&&k===0){ var m=x.match(/^([^｜]+)｜([\s\S]+)$/); if(m&&SM.projOK&&SM.projOK(m[1].trim()))x=m[2]; } } return depSplit(x).base.trim(); }
function wkPool(){ var out=[], seen={}; function add(e,closed){ if(!e||seen[e.id])return; if(!(e.kind==='claude'&&e.v2))return; if(!closed&&e.ro)return; if(/^\s*結案\s*-/.test(e.summary||''))return; seen[e.id]=1; out.push({e:e,closed:!!closed,n:wkNorm(e.summary,closed)}); }
  depPool().forEach(function(e){ add(e,false); }); (WCL||[]).forEach(function(e){ add(e,true); }); Object.keys(NFX).forEach(function(k){ (NFX[k].list||[]).forEach(function(e){ add(e,true); }); }); return out; }
function wkRunning(c){ return !c.e.check&&!c.closed&&!WK_MERGE_RE.test(wkPlain(c.e)); } /* 「未打勾」不含整併複本（v3.43）；已結案日曆上的事件一律不算還在跑（2026-11-28 第 1 輪 6A） */
function wkNear(list){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10); return list.slice().sort(function(a,b){ return Math.abs(Date.parse(a.e.date)-Date.parse(td))-Math.abs(Date.parse(b.e.date)-Date.parse(td)); })[0]; }
function wkMerged(c){ var p=wkPlain(c.e); if(WK_MERGE_RE.test(p)||(c.e.check&&WK_OPEN_RE.test(p))){ var m=WK_MERGE_RE.test(p)?p.match(WK_INTO_RE):p.match(WK_OPEN_RE), who=m?String(m[1]||'').replace(/\s*（第\s*[\d-]+\s*步）\s*$/,'').trim():''; /* v3.07【十八】第 4 條 (1)(c)：整併取「YYYY-MM-DD 併入：」行、轉開案取「轉開案：」行，名稱去掉結尾「（第 N 步）」 */ return {k:'merged',e:c.e,txt:'已併入〈'+(who||'存續方未記')+'〉，請確認要改等什麼'}; } if(c.e.check&&WK_JOIN_RE.test(p))return {k:'joined',e:c.e,txt:'有併入紀錄（可能是並行匯合或被併走），開對話時確認'}; return null; }
function wkOne(c){ var e=c.e, p=wkPlain(e);
  if(WK_END_RE.test(p))return {k:'open',e:e,why:'被等的事已結案'};
  if(e.v2rem&&!e.fork&&!e.liveEv){ if(e.check&&(e.reviewed||/儀表板標記完成/.test(p)))return {k:'open',e:e,why:'提醒已完成'}; if(wkRunning(c))return {k:'wait',e:e,txt:'提醒還沒打勾（'+md(e.date)+'）'}; }
  if(wkRunning(c)){ var lm=e.liveMark; return {k:'wait',e:e,txt:(lm&&lm.kind==='end'&&/^收工/.test(lm.why||''))?'只收工，要那條對話打「結案」':'未完成（'+md(e.date)+'）'}; }
  return wkMerged(c); }
function wkJudge(dep,self){ var pool=wkPool().filter(function(c){ return !self||c.e.id!==self.id; }), sk=stepKey(dep), mn=sk?sk.n.split('-')[0]:'', key=sk?sk.sh+'｜'+mn+' ':dep, nf={k:'nf',txt:'找不到，開對話時確認',key:key,searched:!!NFX[key]};
  if(sk){ /* v3.20 規格【十八】第 4 條 (1)（v3.59）：被等的是子棒時改照主序號 mn 判；候選＝同短名、步驟號為 mn 或 mn-…，不分執行、審查與重做序號；子棒自己的結案行不算解除 */
    var same=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(k.n===mn||k.n.indexOf(mn+'-')===0); });
    var run=same.filter(wkRunning); if(run.length){ var x=wkNear(run), xk=stepKey(x.n); return {k:'wait',e:x.e,txt:'第 '+mn+' 步還在跑（'+(xk.n===mn?xk.w:'子棒 '+xk.n)+'，'+md(x.e.date)+'）'}; }
    var done=same.filter(function(c){ var k=stepKey(c.n); return k.n===mn&&(c.e.check||c.closed)&&WK_END_RE.test(wkPlain(c.e)); }); /* (b) 只看第 mn 步本身，不含子棒 */
    var later=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(+k.n.split('-')[0])>(+mn)&&!depsOf(c.e).length&&wkRunning(c); }); /* (b) 只比主序號，mn 的子棒不算 */
    if(done.length)return {k:'open',e:done[0].e,why:'推定第 '+mn+' 步已通過，開對話時確認'}; /* (b) ① */
    var early=pool.filter(function(c){ var k=stepKey(c.n); return k&&k.sh===sk.sh&&(+k.n.split('-')[0])<(+mn)&&wkRunning(c); }); /* v3.82 規格 v4.24【十八】第 4 條 (1)(b) ②：同短名有主序號小於 mn、未打勾的（含帶依賴標註的；子棒照主序號）→ 未解除；被併走、轉開案的已打勾或是整併複本，wkRunning 不算，落到 (e) */
    if(early.length){ var em=Math.max.apply(null,early.map(function(c){ return +stepKey(c.n).n.split('-')[0]; })), ex=wkNear(early.filter(function(c){ return +stepKey(c.n).n.split('-')[0]===em; })); return {k:'wait',e:ex.e,txt:'還沒輪到第 '+mn+' 步（目前第 '+em+' 步，'+md(ex.e.date)+'）'}; }
    if(later.length)return {k:'open',e:later[0].e,why:'推定第 '+mn+' 步已通過，開對話時確認'}; /* (b) ③ */
    for(var i=0;i<same.length;i++){ var mg=wkMerged(same[i]); if(mg&&mg.k==='merged')return mg; }
    for(var j=0;j<same.length;j++){ var jn=wkMerged(same[j]); if(jn)return jn; }
    return nf; }
  var st=pool.filter(function(c){ return c.n===dep; }).map(wkOne).filter(Boolean);
  var w=st.filter(function(r){return r.k==='wait'}); if(w.length){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10); w.sort(function(a,b){ return Math.abs(Date.parse(a.e.date)-Date.parse(td))-Math.abs(Date.parse(b.e.date)-Date.parse(td)); }); return w[0]; } /* (4) 同名多筆：任一筆未解除就算未解除，顯示日期離今天最近的一筆 */
  var o=st.filter(function(r){return r.k==='open'})[0]; if(o)return o;
  var m=st.filter(function(r){return r.k==='merged'})[0]||st.filter(function(r){return r.k==='joined'})[0]; if(m)return m;
  return nf; }
/* 試算表「會議筆記｜資料」：完整掃描時讀五頁，切回分頁距上次 5 分鐘以上才重讀；存這台裝置 7 天；本頁不寫（【十八】第 2、8 條） */
var SH_ID=S.urls.meetingSheet, SH_TABS=['設定','會議','議題','議程與決策','登記'], SH_KEY='tools-schedule-sheet-v1', SH=null, SH_FAIL=null, MEET_URL=S.urls.meeting;
function shLoad(){ try{ var o=JSON.parse(localStorage.getItem(SH_KEY)||'null'); if(o&&o.at&&Date.now()-o.at<7*864e5&&o.d)return o; }catch(_){} return null; }
function shRows(p){ var vs=(p&&(p.values||(p.valueRange&&p.valueRange.values)))||[], h=(vs[0]||[]).map(function(x){return String(x==null?'':x).trim()}); return vs.slice(1).map(function(r,i){ var o={_i:i}; h.forEach(function(k,j){ if(k)o[k]=r[j]==null?'':String(r[j]); }); return o; }); }
async function shRead(){ var m=await getMcp(), out={}; for(var i=0;i<SH_TABS.length;i++){ var tb=SH_TABS[i]; await rqGet(); try{ var p; try{ p=(await m.callTool('Google Sheets','get_values',{spreadsheetId:SH_ID,range:"'"+tb+"'!A1:Z"},{cache:false})).payload; }catch(e){ if(isRate(e)||(e&&e.retryable)){ await sleep(4000+Math.random()*2000); p=(await m.callTool('Google Sheets','get_values',{spreadsheetId:SH_ID,range:"'"+tb+"'!A1:Z"},{cache:false})).payload; } else throw e; } out[tb]=shRows(p); } finally{ rqPut(); } }
  SH={at:Date.now(),d:out}; SH_FAIL=null; try{ localStorage.setItem(SH_KEY,JSON.stringify(SH)); }catch(_){} }
async function shTry(force){ if(!SH)SH=shLoad(); if(!force&&SH&&!SH_FAIL&&Date.now()-SH.at<300000)return; if(!force&&SH_FAIL&&SH_FAIL.at&&Date.now()-SH_FAIL.at<300000)return; try{ await shRead(); }catch(e){ SH_FAIL={e:e,at:Date.now()}; if(!SH)SH=shLoad(); logErr('會議資料','試算表讀不到：'+errText(e)); } }
function shD(t){ var a=(SH&&SH.d&&SH.d[t])||[]; return (t==='會議'||t==='議程與決策')?shSelfOff(t,a):a; }
/* v3.38 規格【十八】第 2 條；v3.70 改（規格 v4.14）：設定頁模式「自己寫」的對象，它的會議列與議程列只在開會類提醒（議程沒標完、收尾還沒完、該排會了、下次約定）經 shD 略過；議題 id 以 w 開頭的個人記事題目另由 wState 讀自己寫場次判（會議筆記規格第二節（一）、第三節第 16 條、第四節第 19 條） */
var SHX={d:null,M:[],A:[]};
function shSelfOff(t,a){ var d=SH&&SH.d; if(!d)return a; if(SHX.d!==d){ var self={}, mids={}; (d['設定']||[]).forEach(function(s){ if(String(s['模式']||'').replace(/^'/,'').trim()==='自己寫')self[s['對象代號']]=1; }); var M=(d['會議']||[]).filter(function(m){ if(self[m['對象代號']]){ mids[m['會議 id']]=1; return false; } return true; }); var A=(d['議程與決策']||[]).filter(function(r){ return !mids[r['會議 id']]; }); var SM_=(d['會議']||[]).filter(function(m){ return !!mids[m['會議 id']]; }), SA=(d['議程與決策']||[]).filter(function(r){ return !!mids[r['會議 id']]&&String(r['議題 id']||'').trim(); }); SHX={d:d,M:M,A:A,SM:SM_,SA:SA,W:{}}; } return t==='會議'?SHX.M:SHX.A; }
/* v3.70 規格 v4.14【十八】第 2、5 條：自己寫場次只給個人記事題目（議題 id 以 w 開頭）用——議題依賴、結論未讀回與還沒回寫件數；開會類提醒仍走 shD（照樣略過）。判法照會議筆記規格第三節第 16 條 */
var W_RES={'談完了':'完成','有談到・沒結論':'完成・沒記結論','沒談完':'待續','這次沒談到':'延後','這件不談了':'撤掉'};
var W_OK={'完成':1,'交給任務':1,'撤掉':1,'待續':1,'延後':1,'完成・沒記結論':1}; /* v3.72：離開結果只認這六個（完全相等），其他當認不得、併入待確認 */
function wIs(tid){ return /^w\d/.test(String(tid||'')); }
function wLines(m){ return String((m&&m['會議紀錄'])||'').split(/\r?\n/); }
function wLeave(m,tid,title){ var res=null; wLines(m).forEach(function(ln){ var x=ln.match(/離開「([^」]*)」(?:〔([^〕]*)〕)?：\s*(.+?)\s*$/); if(!x)return; if(x[2]?x[2].trim()!==tid:(!title||x[1]!==title))return; var r=x[3].trim(); res=W_RES[r]||r; }); return res; }
function wState(tid){ shSelfOff('會議',[]); if(!SH||!SH.d||SHX.d!==SH.d)return null; if(SHX.W[tid])return SHX.W[tid]; var iss=shIssue(tid), title=(iss&&iss['標題'])||'', ms={}; SHX.SM.forEach(function(m){ ms[m['會議 id']]=m; });
  var rows=SHX.SA.filter(function(r){ return r['議題 id']===tid&&ms[r['會議 id']]; }).map(function(r){ return {r:r,m:ms[r['會議 id']]}; }), last=null; rows.forEach(function(x){ if(!last||mtOrd(x.m,last.m)>0)last=x; });
  var res=last?wLeave(last.m,tid,title):null, wrote=rows.some(function(x){ return hasConc(x.r); }), del=null, re=new RegExp('刪掉「[^」]*」〔'+tid.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'〕');
  if(String((iss&&iss['狀態'])||'').replace(/^'/,'').trim()==='已結')SHX.SM.forEach(function(m){ if(wLines(m).some(function(ln){ return re.test(ln); })&&(!del||mtOrd(m,del)>0))del=m; });
  var o={last:last,res:res,wrote:wrote,done:(res==='完成'||res==='交給任務')&&wrote,iss:iss,title:title}; o.chk=del?{k:'刪掉',m:del}:(res==='撤掉'?{k:'撤掉',m:last.m}:((res==='完成・沒記結論'||(res==='交給任務'&&!wrote))?{k:'沒寫字就結束',m:last.m}:((res==='完成'&&!wrote)?{k:'按了完成但沒寫字',m:last.m}:((res&&!W_OK[res])?{k:'離開結果認不得（'+res+'）',m:last.m}:null)))); if(o.chk)o.done=false; return (SHX.W[tid]=o); }
function wUnwritten(){ if(!SH||!SH.d)return 0; var regs=shD('登記'); return shD('議題').filter(function(i){ var tid=String(i['議題 id']||'').trim(); if(!wIs(tid)||String(i['已回寫']||'').replace(/^'/,'').trim()||String(i['狀態']||'').replace(/^'/,'').trim()==='已結')return false; var w=wState(tid); if(!w||!w.done||w.res!=='完成')return false; if(!String(i['來源']||'').trim())return true; return !regs.some(function(g){ return g['議題 id']===tid&&!String(g['已讀回']||'').trim(); }); }).length; } /* 【十八】第 7 條 (4)：算法同會議頁（會議筆記規格第四節第 19 條 (1)、第 25 條 (9)） */
function shMeet(id){ return shD('會議').filter(function(r){ return r['會議 id']===id; })[0]||null; }
function shName(code){ var r=shD('設定').filter(function(x){ return x['對象代號']===code; })[0]; return (r&&r['名稱'])||code||''; }
function shIssue(tid){ return shD('議題').filter(function(r){ return r['議題 id']===tid; })[0]||null; }
function mtOrd(a,b){ var d=String(a['日期']||'').localeCompare(String(b['日期']||'')); if(d)return d; var ea=String(a['結束時刻']||''), eb=String(b['結束時刻']||''); if(ea&&eb&&ea!==eb)return ea<eb?-1:1; return a._i-b._i; } /* 會議筆記規格第三節第 6 條：同日取結束時刻較晚，空白或相同取排在後面 */
function hasConc(r){ return !!(String(r['原話與結論']||'').trim()||String(r['選擇結果']||'').trim()); }
function curRow(tid){ var best=null; shD('議程與決策').forEach(function(r){ if(r['議題 id']!==tid||r['談到與否']!=='有')return; var m=shMeet(r['會議 id']); if(!m||!/^(已結束|已送出)$/.test(m['狀態']||''))return; if(!best||mtOrd(m,best.m)>0)best={r:r,m:m}; }); return best; } /* 現行結論列，取法照會議筆記規格第三節第 6 條 */
function concOk(cr){ return !!(cr&&hasConc(cr.r)&&cr.r['結論狀態']!=='還要再談'); }
function dayDiff(a,b){ return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5); }
var RB_DROP_RE=/^\s*\d{4}-\d{2}-\d{2}\s*｜\s*撤回(?:\s*｜\s*([^\n]*))?/;
function topicJudge(t){ var td=(model&&model.today)||SM.nowTaipei().slice(0,10);
  if(!SH)return {k:'wait',txt:'會議資料讀不到',name:t.name};
  var rg=shD('登記').filter(function(r){ return r['登記編號']===t.reg; })[0];
  if(!rg||rg['議題 id']!==t.tid)return {k:'nf',txt:'登記 '+t.reg+' 對不到，開對話時確認',name:t.name};
  var iss=shIssue(t.tid), name=(iss&&iss['標題'])||t.name, rb=String(rg['已讀回']||'').trim(), dm=rb.match(RB_DROP_RE);
  if(dm)return {k:'merged',txt:'登記 '+t.reg+' 已撤回（'+((dm[1]||'').trim()||'原因未記')+'），標註該拿掉，開對話時確認',name:name,drop:true}; /* 第 2 步複審退回 (8) P7：撤回的登記不再等，標題標註還在時列進等待區提醒拿掉 */
  if(wIs(t.tid)){ var ws=wState(t.tid); if(!ws)return {k:'wait',txt:'會議資料讀不到',name:name}; /* v3.70 規格【十八】第 5 條：個人記事題目照會議筆記規格第三節第 16 條判 */
    if(ws.chk)return {k:'merged',txt:md(ws.chk.m['日期'])+' '+ws.chk.k+((ws.chk.k==='刪掉'||ws.chk.k==='撤掉')?'了':'')+'，請確認要改等什麼',name:name,meet:ws.chk.m};
    if(ws.done)return {k:'open',why:md(ws.last.m['日期'])+' 個人記事寫完',name:name,meet:ws.last.m,readline:'會議結論待讀：議題 '+t.tid+'｜登記 '+t.reg};
    var wd=ws.last?md(ws.last.m['日期']):''; return {k:'wait',txt:!ws.last?'個人記事還沒開始寫':(ws.res==='待續'?'個人記事 '+wd+' 寫到一半（待續）':(ws.res==='延後'?'個人記事 '+wd+' 延後':'個人記事 '+wd+' 還沒寫完')),name:name,meet:ws.last?ws.last.m:null,cont:!!(ws.last&&ws.res==='待續'&&ws.wrote),contD:wd}; }
  var cr=curRow(t.tid);
  if(concOk(cr))return {k:'open',why:cr.m['會議 id']+' '+md(cr.m['日期'])+' 已有結論',name:name,meet:cr.m,readline:'會議結論待讀：議題 '+t.tid+'｜登記 '+t.reg};
  var rows=shD('議程與決策').filter(function(r){ return r['議題 id']===t.tid; }).map(function(r){ return {r:r,m:shMeet(r['會議 id'])}; }).filter(function(x){ return x.m; }), lt=null;
  rows.forEach(function(x){ if(!lt||mtOrd(x.m,lt.m)>0)lt=x; });
  var st; if(!lt)st='這件還沒上過任何會'; else { var m=lt.m, s=m['狀態']||'', dd=md(m['日期']);
    if(s==='準備中')st=dd+' 與 '+shName(m['對象代號'])+' 的會還沒開'; else if(s==='進行中')st=dd+' 的會還沒按結束'; else if(s==='取消')st=dd+' 的會取消，帶到下一場';
    else if(lt.r['談到與否']==='有'&&!hasConc(lt.r))st=dd+' 談到但沒記結論，帶到下一場'; else st=dd+' 沒談完，帶到下一場'; }
  var nx=null; shD('議程與決策').forEach(function(r){ if(r['議題 id']!==t.tid)return; var m=shMeet(r['會議 id']); if(!m||m['狀態']!=='準備中'||!(String(m['日期']||'')>=td))return; if(!nx||String(m['日期'])<String(nx['日期']))nx=m; });
  var nc=ndCalc(rows); /* v3.11 規格【十八】第 10 條：下次討論日期 */
  return {k:'wait',txt:st+'；'+(nx?'下一場 '+md(nx['日期'])+'（'+shName(nx['對象代號'])+'）':'下一場還沒排'),name:name,meet:nx||(lt&&lt.m)||null,nd:nc.nd,ndMeet:nc.ndMeet,sched:nc.sched}; }
/* v3.11 規格【十八】第 10 條：下次討論日期——取最近一場已結束（含已送出）有這件的議程列，不論談到與否；空白不顯示、不往前找；準備中或進行中的會有這件＝已排進下一場會（不論日期） */
function ndDate(v){ var m=String(v||'').trim().replace(/^'/,'').match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/); return m?m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2):''; }
function ndCalc(rows){ var ed=null; rows.forEach(function(x){ if(!/^(已結束|已送出)$/.test(x.m['狀態']||''))return; if(!ed||mtOrd(x.m,ed.m)>0)ed=x; }); return {nd:ed?ndDate(ed.r['下次討論日期']):'', ndMeet:ed?ed.m:null, sched:rows.some(function(x){ return /^(準備中|進行中)$/.test(x.m['狀態']||''); })}; }
function ndInfo(w){ if(!w||!w.topic||w.k!=='wait'||!w.nd||!model)return null; var n=dayDiff(w.nd,model.today); return {n:n,late:n>0&&!w.sched}; }
function ndSpan(w){ var x=ndInfo(w); if(!x)return ''; return x.late?'<span class="hot">｜預計 '+md(w.nd)+' 再談，已過 '+x.n+' 天，還沒排會</span>':'<span class="na">｜預計 '+md(w.nd)+' 再談</span>'; }
var NDNO_KEY='tools-schedule-nd-no-v1'; function ndNo(){ try{ return JSON.parse(localStorage.getItem(NDNO_KEY)||'{}')||{}; }catch(_){ return {}; } }
function ndNoSet(k){ try{ var o=ndNo(), keep={}, lim=SM.addDays(model.today,-7); Object.keys(o).forEach(function(x){ if(x.slice(-10)>=lim)keep[x]=1; }); keep[k]=1; localStorage.setItem(NDNO_KEY,JSON.stringify(keep)); }catch(_){} }
function ndRowsHtml(){ if(!model)return []; var td=model.today, no=ndNo(), out=[]; WAITL.forEach(function(e){ var w=e.wt; if(!w||e.finished)return; var x=ndInfo(w); if(!x||x.n<0||w.sched)return; var key=((w.topic&&w.topic.tid)||'')+'|'+e.id+'|'+td; if(no[key])return; var who=esc(dsum(e)), nm=esc(w.name||(w.topic&&w.topic.name)||''), u=w.ndMeet&&w.ndMeet['會議 id']?MEET_URL+'#'+encodeURIComponent(w.ndMeet['會議 id']):'', t=x.n===0?'預計今天再談：議題 '+nm+'（'+who+'），還沒排進會':'預計 '+md(w.nd)+' 再談，已過 '+x.n+' 天，還沒排會：議題 '+nm+'（'+who+'）'; out.push('<p class="mt-r'+(x.n>0?' hot':'')+'"><small class="mt-k">該排會了</small>'+(u?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+t+'</a>':t)+' <button type="button" class="mini" data-ndno="'+esc(key)+'">今天不提醒</button></p>'); }); return out; }
document.addEventListener('click',function(ev){ var b=ev.target&&ev.target.closest&&ev.target.closest('[data-ndno]'); if(!b)return; ev.preventDefault(); ev.stopPropagation(); ndNoSet(b.dataset.ndno); try{ render(); }catch(_){} },true);
function waitOf(e){ if(!e||!e.v2||e.kind!=='claude'||(e.v2rem&&!e.fork)||e.liveEv||e.check||e.done)return holdWait(e); var d=depsOf(e)[0]; if(!d)return holdWait(e); /* v3.85：有依賴標註照依賴判，否則看等候行 */ var t=topicOf(d), r=t?topicJudge(t):wkJudge(d,e); r.dep=d; r.topic=t; return r; }
function wtOf(e){ if(!e)return null; if(e.wt===undefined)e.wt=waitOf(e); return e.wt; }
/* v3.85 規格【十八】第 12 條：說明「等候：」行＝不經會議的等待——還沒完成的收進等待區（同依賴標註的等待：不判逾期逾時、不標重要度、不順延、不交規劃排程、不計件數容量、不寫調整行），等待中分頁另起「等候」一組 */
var HOLDF=null, HOLDC=null, HOLD_AT_KEY='tools-schedule-hold-at-v1';
function holdWait(e){ if(!e||!e.hold||e.finished||e.check||e.done||e.liveEv||e.ro||e.holiday||e.calId===ARC_CAL)return null; return {k:'hold',hold:e.hold,txt:'等候 '+(e.hold.who||'')}; }
function holdAtAll(){ try{ return JSON.parse(localStorage.getItem(HOLD_AT_KEY)||'{}')||{}; }catch(_){ return {}; } }
function holdAtSet(id,d){ try{ var o=holdAtAll(), keep={}, lim=SM.addDays(d,-180); Object.keys(o).forEach(function(k){ if(o[k]>=lim)keep[k]=o[k]; }); keep[id]=d; localStorage.setItem(HOLD_AT_KEY,JSON.stringify(keep)); }catch(_){} } /* 等候行寫入日：只有本頁在這台裝置寫的才記得到 */
function holdToday(){ return (model&&model.today)||SM.nowTaipei().slice(0,10); }
function holdDays(e){ var td=holdToday(), s=e.date||td, at=holdAtAll()[e.id]; if(at&&at<s)s=at; return Math.max(0,dayDiff(s,td)); } /* 已等天數：事件日期與寫入日取較早者 */
function holdDue(e){ var h=e&&e.hold; return !!(h&&h.chase&&h.chase<=holdToday()); }
function holdTxt(h){ return '等候：'+esc(h.who||'（未寫對象）')+(h.why?'｜'+esc(h.why):''); }
function holdConv(e){ if(!e||!e.hold||e.finished||e.ro)return ''; var h=e.hold; return '<div class="conv hold">'+holdTxt(h)+(h.chase?'<small class="'+(holdDue(e)?'hot':'na')+'">｜追 '+md(h.chase)+'</small>':'')+'</div>'; }
function holdCan(e){ return !!(e&&!e.finished&&!e.check&&!e.done&&e.movable&&!e.waiting&&!e.hold&&!e.liveEv&&!e.fmtBad&&!e.ro&&!e.holiday&&e.kind==='claude'&&(e.isRev||e.fork||e.v2rem)); } /* 回訪、「開：」與行動提醒 */
function holdForm(e){ var f=HOLDF||{}, id=esc(e.id); return '<span class="notew hold-f"><span class="note-f"><input type="text" maxlength="40" data-holdf="who" data-hid="'+id+'" value="'+esc(f.who||'')+'" placeholder="等誰（必填）" aria-label="等候對象"><input type="text" maxlength="80" data-holdf="why" data-hid="'+id+'" value="'+esc(f.why||'')+'" placeholder="事由（可空）" aria-label="等候事由"><input type="date" data-holdf="ch" data-hid="'+id+'" value="'+esc(f.ch||'')+'" aria-label="追蹤日（清空＝不追）" title="追蹤日；清空＝不追"><button type="button" class="mini primary" data-w data-holdgo="'+id+'">送出</button><button type="button" class="mini" data-holdx="1">取消</button></span></span>'; }
function holdRows(H){ if(!H.length)return ''; H.sort(function(a,b){ return (holdDue(b)?1:0)-(holdDue(a)?1:0)||holdDays(b)-holdDays(a); }); /* 追蹤日已到的在前，其次已等天數多到少 */
  return '<p class="wt-g">等候 '+H.length+'</p>'+H.map(function(e){ var h=e.hold, n=holdDays(e), due=holdDue(e), id=esc(e.id), lv=e.live&&!e.intr, cf=(HOLDC&&HOLDC.id===e.id)?'<span class="notew"><span class="note-f"><input type="date" data-holdci="'+id+'" value="'+esc(HOLDC.v||'')+'" aria-label="追蹤日：'+esc(dsum(e))+'" title="清空＝不追"><button type="button" class="mini primary" data-w data-holdcgo="'+id+'">確定</button><button type="button" class="mini" data-holdcx="1">取消</button></span></span>':'';
    return '<div class="wt-r'+(WTHL===e.id?' hl':'')+'"><div class="wt-1"><b>'+esc(dsum(e))+'</b><span class="cal">'+esc(e.cal)+'</span><span class="wt-d">'+md(e.date)+'</span>'+(lv?'<span class="wt-lv">對話進行中</span>':'')+'</div><div class="wt-2">'+holdTxt(h)+'<span class="na">｜已等 '+n+' 天</span>'+(h.chase?'<span class="'+(due?'hot':'na')+'">｜追蹤 '+md(h.chase)+(due?'，該追了':'')+'</span>':'')+'</div><div class="wt-3"><button type="button" class="mini" data-w data-holdok="'+id+'" title="拿掉等候行，改到今天的待安排；寫一行調整行，不算延期；可復原">等到了</button><button type="button" class="mini" data-w data-holdch="'+id+'" title="只改等候行的「追 MM/DD」，不算延期">改追蹤日</button>'+evLinks(e).join('')+'</div>'+cf+'</div>'; }).join(''); }
function wtName(w){ return w.topic?'議題 '+(w.name||w.topic.name):w.dep; }
function wtLink(w){ if(w.topic){ return w.meet&&w.meet['會議 id']?MEET_URL+'#'+encodeURIComponent(w.meet['會議 id']):''; } return w.e&&w.e.url?w.e.url:''; }
function wtOpener(e){ var w=wtOf(e), o=e.opener||''; return (o&&w&&w.k==='open'&&w.readline)?o+'\n'+w.readline:o; } /* 【十八】第 5 條：議題依賴可開時，預填開場白尾端附讀回行 */
/* 已結案日曆搜尋：(1)–(3) 判為找不到的，以被等名稱到已結案搜一次，範圍今天前後 90 天；同一次完整掃描每個名稱只搜一次（【十八】第 4 條 (5)） */
async function nfxKick(){ if(nfxBusy||!model)return; var keys=[]; WAITL.forEach(function(e){ var w=e.wt; if(w&&w.k==='nf'&&w.key&&!NFX[w.key]&&keys.indexOf(w.key)<0)keys.push(w.key); }); if(!keys.length)return; nfxBusy=true;
  try{ var td=SM.nowTaipei().slice(0,10); for(var i=0;i<keys.length;i++){ var k=keys[i]; NFX[k]={list:[]}; try{ var p=await read('list_events',{calendarId:ARC_CAL,startTime:SM.addDays(td,-90)+'T00:00:00+08:00',endTime:SM.addDays(td,91)+'T00:00:00+08:00',fullText:k.trim(),pageSize:250,timeZone:'Asia/Taipei'}); NFX[k].list=((p&&p.events)||[]).map(slim).map(function(ev){ try{ return SM.parseEvent(ev,{id:ARC_CAL,name:LBL.archive,role:'archive',g:'gh'},false); }catch(_){ return null; } }).filter(Boolean); }catch(x){ NFX[k].fail=true; logErr('等待','已結案搜尋失敗（'+k.trim()+'）：'+errText(x)); } } }
  finally{ nfxBusy=false; } try{ if(!busy&&!writing&&!smLock)render(); }catch(_){} }
/* v2.93 規格【二】第 7 條：同事對照——標題（去掉 ✓、依賴與凍結標註）或行動提醒的歸屬（① 專案｜後那段）出現名字就算需要她；英文名整字比對，不比說明 */
var PEERS=S.peers; /* 同事對照：設定試算表 people 分頁 key=peer 的列 */
function peerHit(t,a){ t=String(t||''); if(/^[A-Za-z]+$/.test(a))return new RegExp('(^|[^A-Za-z])'+a+'(?![A-Za-z])','i').test(t); return t.indexOf(a)>=0; }
function peersOf(e){ if(!e||e.nuLv||e.holiday)return []; var t=dsum(e).replace(/^✓\s*/,'')+'\n'+(e.v2rem&&!e.fork&&!e.liveEv&&e.body?e.body:''); /* v2.94：只有行動提醒比歸屬（① 專案｜後那段）；「開：」的上游、「進行中：」與其他事件只比標題 */ return PEERS.filter(function(p){ return p.a.some(function(a){ return peerHit(t,a); }); }); }
function peerDay(p,d){ var L=nuOn(d).filter(function(e){ return !e.nuSelf&&p.a.some(function(a){ return peerHit(e.nuName,a); }); }); if(!L.length)return null; var sum=0, all=false, segs=L.map(function(e){ var s=0, x=1440; if(e.allday)all=true; else { if(e.date===d)s=e.s; if(e.nuEnd===d)x=e.nuEnd!==e.date?((e.s+e.dur)%1440):e.e; } sum+=x-s; return {s:s,e:x}; }); return {segs:segs,full:all||sum>=420,txt:nuMerge(L,d,true).t.replace(/全天/g,'整天')}; } /* 整天＝全天請假或當天合計 7 小時以上 */
function peerOn(e,d){ var out=[]; peersOf(e).forEach(function(p){ var x=peerDay(p,d); if(!x)return; var ov=!e.allday&&!e.overdue&&!e.stale&&e.date===d&&x.segs.some(function(g){ return e.s<g.e&&e.e>g.s; }); out.push({n:p.n,txt:x.txt,full:x.full,ov:ov}); }); return out; }
function peerDate(e){ return (e.allday||e.overdue||e.stale)?((typeof view!=='undefined'&&view&&view.day&&view.day.date)||model.today):e.date; }
function peerLine(e){ if(!e||e.finished)return ''; return peerOn(e,peerDate(e)).map(function(x){ return x.ov?'<div class="conv peerov">'+esc(x.n)+' 請假中（'+esc(x.txt)+'）</div>':'<div class="conv peer">'+esc(x.n)+' 請假 '+esc(x.txt)+'</div>'; }).join(''); } /* 規格【三】第 3 條 (12)：只提示不擋 */
function peerSt(e,d){ if(!e||e.finished)return null; var q=peerOn(e,d||peerDate(e)); if(!q.length)return null; var o=q.filter(function(x){return x.ov}); return o.length?[o.map(function(x){return x.n}).join('、')+' 請假中',true]:[q.map(function(x){return x.n}).join('、')+' 請假',false]; }
function peerInfo(e){ var ps=peersOf(e); if(!ps.length)return null; return ps.map(function(p){ var lv=[]; for(var i=0;i<=10;i++){ var d=SM.addDays(model.today,i), x=peerDay(p,d); if(x)lv.push(md(d)+' '+(x.full?'整天（'+x.txt+'）':x.txt)); } return {名字:p.n,角色:p.r,請假:lv}; }); } /* 規格【十三】第 11 條 */
function peerFullN(d,list){ var n=[]; (list||[]).forEach(function(e){ peersOf(e).forEach(function(p){ var x=peerDay(p,d); if(x&&x.full&&n.indexOf(p.n)<0)n.push(p.n); }); }); return n; } /* 規格【十三】第 9 條 (3)：她整天請假的日子 */
/* v3.06 規格【十八】第 6 條：等待區——只在看今天時顯示，現在區下方；平常收成一行，讀不到試算表時強制展開 */
var MTG={past:[],unread:[],wrap:[],self:0}, WRAP_PJ={}, WRAP_PICK='';
function shAtTxt(){ if(!SH||!SH.at)return ''; var d=new Date(SH.at+288e5).toISOString(); return d.slice(5,7)+'/'+d.slice(8,10)+' '+d.slice(11,16); }
function wtRank(e){ var k=e.wt&&e.wt.k; return (k==='merged'||k==='joined')?0:k==='nf'?1:2; }
function wtMove(e){ if(!e.movable||e.finished)return ''; FX[e.id]=e; return '<select class="mini" data-w data-fmove="'+esc(e.id)+'" aria-label="改到 7 天內哪天的待安排：'+esc(dsum(e))+'"><option value="">改日期…</option>'+model.days.filter(function(d){return !(e.allday&&d.date===e.date)}).map(function(d){ return '<option value="'+d.date+'">'+(d.date===model.today?'今天':md(d.date)+' 週'+SM.wdName(d.date))+'</option>'; }).join('')+'</select>'; }
function wtaHtml(day){ if(!model||day.date!==model.today)return {n:0,html:''}; var L=WAITL.filter(function(e){ return e.wt&&!e.finished; }); if(!L.length)return {n:0,html:''}; /* 規格【十八】第 6 條：待辦的等待中分頁 */
  L.sort(function(a,b){ return wtRank(a)-wtRank(b)||String(a.date).localeCompare(String(b.date)); });
  var a=L.filter(function(e){return wtRank(e)===0}).length, b=L.filter(function(e){return wtRank(e)===1}).length;
  var H=L.filter(function(e){ return e.wt.k==='hold'; }), rows=L.filter(function(e){ return e.wt.k!=='hold'; }).map(function(e){ var w=e.wt, lk=depLk(e,w), lv=e.live&&!e.intr; /* v3.56 規格【十八】第 6 條：等什麼改在本頁跳轉 */
    return '<div class="wt-r'+(WTHL===e.id?' hl':'')+'"><div class="wt-1"><b>'+esc(dsum(e))+'</b><span class="cal">'+esc(e.cal)+'</span><span class="wt-d">'+md(e.date)+'</span>'+(lv?'<span class="wt-lv">對話進行中</span>':'')+'</div><div class="wt-2">等：'+lk+'<span class="'+(wtRank(e)<2?'hot':'na')+'">｜'+esc(w.txt)+'</span>'+ndSpan(w)+'</div>'+(e.hold?'<div class="wt-2">'+holdTxt(e.hold)+'</div>':'')+depView(e,w)+'<div class="wt-3">'+evLinks(e).join('')+wtMove(e)+'</div></div>'; }).join('');
  return {n:L.length,a:a,b:b,html:(SH_FAIL?'<p class="wt-st">會議資料讀不到，'+(SH?'沿用 '+esc(shAtTxt())+' 的資料':'議題依賴一律當未解除')+'</p>':'')+rows+holdRows(H)}; }
/* v3.06 規格【十八】第 7 條：會後收尾（會已過未補、結論未讀回、收尾還沒完；v3.49 待接手與摘要還沒發合成收尾還沒完），在待辦的要處理分頁，不建日曆事件、不算工時 */
function mtCalc(all){ MTG={past:[],unread:[],wrap:[],self:0}; if(!SH)return; var td=state.today;
  shD('會議').forEach(function(m){ var s=m['狀態']||''; if(!(String(m['日期']||'')<td)||s==='取消'||s==='已送出')return; var un=shD('議程與決策').filter(function(r){ return r['會議 id']===m['會議 id']&&((r['談到與否']||'未標')==='未標'); }).length; if(s==='準備中'||s==='進行中'||un>0)MTG.past.push({m:m,un:un}); });
  shD('登記').forEach(function(g){ if(String(g['已讀回']||'').trim())return; var cr; if(wIs(g['議題 id'])){ var ws=wState(g['議題 id']); if(!ws||!ws.done)return; cr={m:ws.last.m}; } else { cr=curRow(g['議題 id']); if(!concOk(cr))return; } var n=Math.max(0,dayDiff(cr.m['日期'],td)), /* v3.70：個人記事題目取最近一列那場日期（會議筆記規格第三節第 16 條） */ hit=all.filter(function(e){ var w=e.wt; return w&&w.topic&&w.topic.reg===g['登記編號']&&w.k==='open'&&!e.finished; })[0]; /* v3.18：排在之後日子的可開事件也算對到 */ if(hit){ hit.wt.unread=n; return; } var iss=shIssue(g['議題 id']); MTG.unread.push({g:g,n:n,name:(iss&&iss['標題'])||g['議題 id']}); });
  try{ MTG.self=wUnwritten(); }catch(_){ MTG.self=0; }
  var byM={}; shD('議程與決策').forEach(function(r){ var m=shMeet(r['會議 id']); if(!m||!/^(已結束|已送出)$/.test(m['狀態']||''))return; if(r['談到與否']!=='有'||!hasConc(r)||r['結論狀態']==='還要再談')return; var f=String(r['後續']||'').trim(); if(f==='只留紀錄'||/^已接手/.test(f))return; var tid=r['議題 id'], mid=m['會議 id'], regs=shD('登記').filter(function(g){ return g['議題 id']===tid; }); if(regs.some(function(g){ return !String(g['已讀回']||'').trim(); }))return; if(regs.some(function(g){ var p=String(g['已讀回']||'').split('｜'); return p[1]&&p[1].trim()===mid; }))return; (byM[mid]=byM[mid]||{m:m,n:0}).n++; }); /* 待接手照會議筆記規格第三節第 7 條 */
  /* v3.49 規格【十八】第 7 條 (3)：收尾還沒完（會議筆記規格第三節第 15 條）——已結束或已送出的會，待接手不是 0 件，或日期 2026-12-01 起、設定頁發會後摘要不是「不用發」而會後摘要空白；自己寫的場次讀進來時已略過 */
  shD('會議').forEach(function(m){ if(!/^(已結束|已送出)$/.test(String(m['狀態']||'').trim()))return; var mid=m['會議 id'], n=byM[mid]?byM[mid].n:0, d=ndDate(m['日期'])||String(m['日期']||''), st=shD('設定').filter(function(x){ return x['對象代號']===m['對象代號']; })[0], sm=!!(d&&d>=SUMM_FROM&&!String(m['會後摘要']||'').replace(/^'/,'').trim()&&!(st&&String(st['發會後摘要']||'').replace(/^'/,'').trim()==='不用發')); if(!n&&!sm)return; MTG.wrap.push({m:m,d:d,n:n,sm:sm,st:st}); });
  MTG.wrap.sort(function(a,b){ return String(a.d).localeCompare(String(b.d)); }); }
var SUMM_FROM='2026-12-01';
function wrapText(m){ var d=ndDate(m['日期'])||String(m['日期']||''), mid=m['會議 id']; return ['建議模型：Opus/高','指定對話名稱：會後收尾｜'+mid,'上游：會議筆記｜'+mid+'｜回報到：無','要做的一件事：照「會議筆記 規格」（ID '+S.urls.meetingSpecDoc+'）第六節（五），收尾 '+md(d)+'（'+SM.wdName(d)+'） 與 '+shName(m['對象代號'])+' 的會（會議 '+mid+'）：讀轉文字稿、查證、分流、擬摘要與附檔。','先查同名：動手前先照協尋 Skill，以本對話名稱找同名的定案報告，和個人、CTX、NDESS 三個日曆（含已打勾的）與已結案日曆裡的同名事件，找到先列給我再動手。','先看留痕：這場會議列的「會後摘要」與會議紀錄有沒有「會後收尾完成」；有的話先列給我，問要補哪段，不從頭重做。','開頭只讀：本規格第二、三、六節，與試算表「會議筆記｜資料」（ID '+SH_ID+'）這場會的會議列、議程列、對應的議題列、登記頁、設定頁這位對象、聯絡人頁與轉文字稿頁；其他文件要讀之前先說為什麼。','寫入前先列出等 '+S.owner+' 確認；不代寄；只做這件事；目標或標準不清楚先問；做完結案。'].join('\n'); } /* 照抄會議筆記規格第六節（五）第 9 條樣板 */
function wrapProj(x){ var mid=x.m['會議 id']; if(WRAP_PJ[mid]&&projId(WRAP_PJ[mid]))return WRAP_PJ[mid]; var p=String(((x.st||{})['議題範圍'])||'').replace(/^'/,'').split('\n').map(function(s){ return s.trim(); }).filter(Boolean)[0]||''; return projId(p)?p:''; } /* 【十八】第 7 條 (3)：議題範圍第一個專案，不在【二】第 5 條的表內就先選 */
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-wrpick],[data-wrpj]'); if(!t)return; ev.preventDefault(); ev.stopPropagation(); if(t.dataset.wrpick!=null){ WRAP_PICK=WRAP_PICK===t.dataset.wrpick?'':t.dataset.wrpick; }else{ var p=t.dataset.wrpj.split('|'); if(p[1])WRAP_PJ[p[0]]=p[1]; WRAP_PICK=''; try{ render(); }catch(_){} var go=[].slice.call(document.querySelectorAll('.chatbtn[data-wrch]')).filter(function(b){ return b.dataset.wrch===p[0]; })[0]; if(go)go.click(); return; } try{ render(); }catch(_){} },true); /* v3.50 規格【十八】第 7 條 (3)：選了專案就記下並直接開（照會議頁 wideOpen），仍在這次點擊裡開，瀏覽器不擋新分頁 */

/* ---- v3.27 規格【十八】第 11 條、【八】第 1 條 (14)：下次約定（流程稽核第 17 步） ---- */
var NX={at:0,evs:{},fail:{}}, NX_BUSY=false;
function nxClean(v){ return String(v==null?'':v).replace(/^'/,'').trim(); }
function nxCalId(name){ var n=nxClean(name); if(n==='不建')return ''; if(n===LBL.ctx)return CTX_ID; if(n===LBL.ndess)return NDS_ID; if(n===LBL.family)return FAM_ID; return ME_ID; } /* 會議筆記設定頁「日曆」欄寫的是日曆顯示名 */
function nxParse(v){ var m=nxClean(v).match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/); if(!m)return null; var d=m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2); return {date:d,s:m[4]!=null?(+m[4])*60+(+m[5]):null}; }
function nxSet(code){ return shD('設定').filter(function(x){ return x['對象代號']===code; })[0]||null; }
function nxCals(){ var o={}; shD('設定').forEach(function(x){ var c=nxCalId(x['日曆']); if(c)o[c]=1; }); return Object.keys(o); }
function nxSrc(raw){ var m=String((raw&&raw.description)||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').match(/(?:^|\n)\s*來源會議：\s*([^\s\n]+)/); return m?m[1]:''; }
function nxShape(raw){ var s=raw.start||{}, d=(s.dateTime||s.date||'').slice(0,10); if(!s.dateTime)return {date:d,s:null}; var tm=SM.nowTaipei(new Date(Date.parse(s.dateTime))); return {date:tm.slice(0,10),s:SM.toMin(tm.slice(11,16)),e:SM.toMin(SM.nowTaipei(new Date(Date.parse((raw.end||{}).dateTime||s.dateTime))).slice(11,16))}; }
function nxMaxDate(){ var td=model?model.today:SM.nowTaipei().slice(0,10), mx=SM.addDays(td,366); shD('會議').forEach(function(m){ var p=nxParse(m['下次約定']); if(p&&p.date>=mx)mx=SM.addDays(p.date,1); }); return mx; }
async function nxKick(){ if(NX_BUSY||!SH||!model)return; NX_BUSY=true; var td=model.today, cals=nxCals(), mx=nxMaxDate(), evs={}, fail={};
  try{ for(var i=0;i<cals.length;i++){ var cid=cals[i]; try{ var out=[], tok=null, pg=0; do{ var inp={calendarId:cid,startTime:SM.addDays(td,-30)+'T00:00:00+08:00',endTime:mx+'T00:00:00+08:00',fullText:'來源會議',pageSize:250,timeZone:'Asia/Taipei'}; if(tok)inp.pageToken=tok; var p=await read('list_events',inp); out=out.concat((p&&p.events)||[]); tok=(p&&p.nextPageToken)||null; pg++; }while(tok&&pg<4); evs[cid]=out.filter(function(r){ return !!nxSrc(r)&&r.status!=='cancelled'; }); }catch(e){ fail[cid]=errText(e); logErr('下次約定','讀不到日曆 '+cid+'：'+errText(e)); } }
    NX={at:Date.now(),evs:evs,fail:fail}; var fk=Object.keys(fail); if(fk.length){ var sc=$('scan'); if(sc&&sc.innerHTML.indexOf('下次約定讀不到')<0){ sc.insertAdjacentHTML('beforeend','<span>｜下次約定讀不到'+esc(fk.map(function(c){ return nxCalName(c)+'日曆（'+fail[c]+'）'; }).join('、'))+'，這幾行沒列</span>'); stQuiet(); } } /* v3.28 規格【十八】第 11 條：讀不到那本日曆時狀態列照【二】寫出 */ }finally{ NX_BUSY=false; } render(); }
function nxIssues(mid,code){ var rows=shD('議程與決策').filter(function(r){ return r['會議 id']===mid; }), out=[];
  rows.forEach(function(r){ var it=shIssue(r['議題 id']); if(!it)return; if(nxClean(it['狀態'])!=='開放')return; if(nxClean(it['已結對象']).split(/[、,，\s]+/).indexOf(code)>=0)return; var talk=nxClean(r['談到與否']), st=nxClean(r['結論狀態']); if(talk==='有'&&hasConc(r)&&st!=='還要再談')return; out.push({r:r,it:it}); });
  out.sort(function(a,b){ return (+nxClean(a.r['順序'])||0)-(+nxClean(b.r['順序'])||0); }); return out; }
function nxDesc(m,iss){ var mid=m['會議 id']; return iss.map(function(x){ var ls=nxClean(x.r['原話與結論']).split('\n').map(function(l){return l.trim()}).filter(Boolean).slice(0,2).map(function(l){ return l.length>60?l.slice(0,60):l; }); return '・'+nxClean(x.it['標題'])+(ls.length?'：'+ls.join('；'):''); }).concat(['會議頁：'+MEET_URL+'#'+mid,'來源會議：'+mid]).join('\n'); }
var NX_KIDS=S.kid.aliases, NX_WIFE=S.wife.aliases, NX_T=S.tpl.famTitles; /* v3.43 規格【十八】第 11 條：家庭標題照參與人，名字寫死，只有這裡用（會議頁 v2.54 起不再建家庭會議事件） */
function nxFam(ppl){ var k=ppl.some(function(x){ return NX_KIDS.indexOf(x)>=0; }), l=ppl.some(function(x){ return NX_WIFE.indexOf(x)>=0; }), o=ppl.some(function(x){ return NX_KIDS.indexOf(x)<0&&NX_WIFE.indexOf(x)<0; }); if(!o&&l&&!k)return NX_T.adult; if(!o&&k&&!l)return NX_T.kid; return NX_T.all; }
function nxPpl(m){ var a=nxClean(m&&m['參與人']).split('\n').map(function(x){ return x.trim(); }).filter(Boolean); if(a.length)return a; var st=nxSet(m&&m['對象代號']); return nxClean(st&&st['預設參與人']).split('\n').map(function(x){ return x.trim(); }).filter(Boolean); }
function nxTitle(cid,name,n,ppl){ return (cid===FAM_ID?nxFam(ppl||[])+'：接著談':'與 '+name+' 接著談')+(n?'（'+n+' 件）':''); }
function nxMd(d){ return md(d)+'（'+SM.wdName(d)+'）'; }
function nxCalc(){ var out=[]; if(!model||!SH)return out; var td=model.today, ms=shD('會議').map(function(m,i){ m._i=m._i!=null?m._i:i; return m; }), best={};
  ms.forEach(function(m){ if(!/^(已結束|已送出)$/.test(nxClean(m['狀態'])))return; var p=nxParse(m['下次約定']); if(!p||p.date<td)return; var st=nxSet(m['對象代號']); if(st&&nxClean(st['日曆'])==='不建')return; var k=m['對象代號']; if(!best[k]||mtOrd(m,best[k].m)>0)best[k]={m:m,p:p,st:st}; });
  var used={};
  Object.keys(best).forEach(function(k){ var b=best[k], m=b.m, mid=m['會議 id'], cid=nxCalId(b.st?b.st['日曆']:''), name=shName(k), lim=SM.addDays(td,-30);
    if(NX.fail[cid]||!NX.evs[cid])return; /* 讀不到那本日曆：這行不列 */
    var hits=NX.evs[cid].filter(function(r){ return nxSrc(r)===mid&&nxShape(r).date>=lim; }); hits.forEach(function(r){ used[r.id]=1; });
    var cx=ms.some(function(x){ return x['對象代號']===k&&nxClean(x['狀態'])==='取消'&&nxClean(x['日期']).slice(0,10)===b.p.date; });
    var base={kind:'',mid:mid,name:name,cid:cid,m:m,p:b.p};
    if(cx){ hits.forEach(function(r){ out.push(Object.assign({},base,{kind:'cancel',ev:r})); }); return; } /* (6)｜v3.28：每筆事件各一行、各附連結 */
    hits.sort(function(a,c){ return Math.abs(Date.parse(nxShape(a).date)-Date.parse(b.p.date))-Math.abs(Date.parse(nxShape(c).date)-Date.parse(b.p.date)); });
    /* v3.44：拿掉 v3.43 的「已連到日曆的會」（規格 v3.88【十八】第 11 條，會議頁 v2.54 不再連日曆） */
    var ev=hits[0]||null; hits.slice(1).forEach(function(r){ out.push(Object.assign({},base,{kind:'dup',ev:r})); });
    if(b.p.s==null){ out.push(Object.assign({},base,{kind:'notime'})); return; } /* (1) */
    if(!ev){ out.push(Object.assign({},base,{kind:'create'})); return; } /* (2) */
    var sh=nxShape(ev); if(sh.date!==b.p.date||sh.s!==b.p.s)out.push(Object.assign({},base,{kind:'move',ev:ev,sh:sh})); /* (3)；(4) 相符不列 */ });
  var ids={}; ms.forEach(function(m){ ids[m['會議 id']]=m; }); /* (5) 約已清除 */
  Object.keys(NX.evs).forEach(function(cid){ (NX.evs[cid]||[]).forEach(function(r){ if(used[r.id])return; var sid=nxSrc(r), sh=nxShape(r); if(sh.date<td||sh.date>SM.addDays(td,365))return; var m=ids[sid]; if(m&&nxClean(m['下次約定']))return; out.push({kind:'cleared',mid:sid,name:m?shName(m['對象代號']):sid,cid:cid,m:m,ev:r,sh:sh}); }); });
  return out; }
var NXR={};
function nxRowsHtml(){ var L=[]; NXR={}; nxCalc().forEach(function(x,i){ var k='nx'+i; NXR[k]=x; var link='<a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(x.mid))+'">', evl=x.ev&&x.ev.htmlLink?' <a class="mini" target="_blank" rel="noopener" href="'+esc(x.ev.htmlLink)+'">事件</a>':'', txt='', btn='';
    var tsh=x.ev?nxShape(x.ev):null, tt=tsh?nxMd(tsh.date)+(tsh.s!=null?' '+hm(tsh.s):''):'';
    if(x.kind==='notime')txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+'：還沒定幾點';
    else if(x.kind==='create'){ txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+' '+hm(x.p.s)+'：還沒進日曆'; btn=' <button type="button" class="mini" data-w data-nxgo="'+k+'" title="在'+esc(nxCalName(x.cid))+'日曆建 60 分鐘的事件">建事件</button>'; }
    else if(x.kind==='move'){ txt='下次與 '+esc(x.name)+'：日曆是 '+md(x.sh.date)+' '+hm(x.sh.s)+'，會議頁是 '+md(x.p.date)+' '+hm(x.p.s); btn=' <button type="button" class="mini" data-w data-nxgo="'+k+'" title="日期與開始時刻改成會議頁的值，長度不變">照會議頁改</button>'; }
    else if(x.kind==='dup')txt='下次與 '+esc(x.name)+'：日曆多一筆 '+tt;
    else if(x.kind==='cleared')txt='下次與 '+esc(x.name)+' 的約已清除，日曆還有 '+tt+' 那筆';
    else if(x.kind==='cancel')txt='下次與 '+esc(x.name)+' '+nxMd(x.p.date)+' 那場已取消，日曆還有 '+tt+' 那筆';
    L.push('<p class="mt-r"><small class="mt-k">下次約定</small>'+link+txt+'</a>'+btn+evl+'</p>'); }); return L; }
function nxCalName(cid){ return cid===CTX_ID?LBL.ctx:cid===FAM_ID?LBL.family:cid===NDS_ID?LBL.ndess:LBL.personal; }
function nxGo(k){ var x=NXR[k]; if(!x)return; if(x.kind==='create'){ var iss=nxIssues(x.mid,x.m['對象代號']), ttl=nxTitle(x.cid,x.name,iss.length,nxPpl(x.m)); return commit([{type:'create',calId:x.cid,spec:{calId:x.cid,summary:ttl,description:nxDesc(x.m,iss),allday:false,date:x.p.date,s:x.p.s,e:x.p.s+60,defRem:true}}],'建下次約定「'+ttl+'」'+md(x.p.date)+' '+hm(x.p.s)).then(function(){ nxKick(); }); }
  if(x.kind==='move'){ var len=(x.sh.e!=null&&x.sh.s!=null&&x.sh.e>x.sh.s)?x.sh.e-x.sh.s:60; return commit([{type:'nxmove',calId:x.cid,id:x.ev.id,ev:{raw:x.ev,id:x.ev.id,calId:x.cid},date:x.p.date,s:x.p.s,e:x.p.s+len}],'照會議頁改下次約定 '+md(x.p.date)+' '+hm(x.p.s)).then(function(){ nxKick(); }); } }
document.addEventListener('click',function(ev){ var t=ev.target&&ev.target.closest&&ev.target.closest('[data-nxgo]'); if(!t||t.disabled)return; ev.preventDefault(); ev.stopPropagation(); nxGo(t.dataset.nxgo); });
function mtgRows(day){ if(!model||day.date!==model.today)return []; var L=[];
  if(!SH&&SH_FAIL)L.push('<p class="mt-r hot">會議資料讀不到</p>');
  MTG.past.forEach(function(x){ var m=x.m; L.push('<p class="mt-r hot"><small class="mt-k">議程沒標完</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(m['會議 id']))+'">'+md(m['日期'])+' 與 '+esc(shName(m['對象代號']))+'：'+(x.un>0?x.un+' 件沒標有沒有談到（'+esc(m['狀態']||'')+'）':'會還是'+esc(m['狀態']||'')+'，要補按結束')+'</a></p>'); });
  MTG.unread.forEach(function(x){ L.push('<p class="mt-r"><small class="mt-k">結論沒讀回</small>'+esc(x.g['等待方']||x.g['登記編號'])+'：議題 '+esc(x.name)+'，已 '+x.n+' 天'+(x.g['專案']?'<small>'+esc(x.g['專案'])+'</small>':'')+'</p>'); });
  if(MTG.self>0)L.push('<p class="mt-r"><small class="mt-k">個人記事</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#self-pend')+'">個人記事：'+MTG.self+' 件還沒回寫</a></p>'); /* v3.70 規格【十八】第 7 條 (4)｜v3.73：帶 #self-pend，會議頁 v2.73 起開首頁並展開回寫清單 */
  var wrNo=ndNo(); MTG.wrap.forEach(function(x){ var m=x.m, mid=m['會議 id'], key='wrap|'+mid+'|'+model.today; if(wrNo[key])return; var miss=[x.n?x.n+' 件結論還沒交給任務':'',x.sm?'摘要還沒發':''].filter(Boolean).join('、'), pj=wrapProj(x), ch=pj?chatBtn0(pj,wrapText(m)).replace('class="chatbtn"','class="chatbtn" data-wrch="'+esc(mid)+'"')+(WRAP_PJ[mid]?'<small>開在「'+esc(pj)+'」</small>':''):'<button type="button" class="chatbtn" data-wrpick="'+esc(mid)+'" title="議題範圍沒有可開的專案，先選一個">開對話</button>';
    L.push('<p class="mt-r"><small class="mt-k">收尾還沒完</small><a target="_blank" rel="noopener" href="'+esc(MEET_URL+'#'+encodeURIComponent(mid))+'">'+md(x.d)+' 與 '+esc(shName(m['對象代號']))+'：'+esc(miss)+'</a>'+ch+' <button type="button" class="mini" data-ndno="'+esc(key)+'">今天不提醒</button></p>');
    /* v3.51：選一個開那一行併進該場那一列，不算要處理件數 */ if(!pj&&WRAP_PICK===mid)L[L.length-1]+=('<p class="mt-r"><small>議題範圍沒有可開的專案，選一個開：</small>'+Object.keys(PROJ_ID).map(function(k){ return '<button type="button" class="mini" data-wrpj="'+esc(mid+'|'+k)+'">'+esc(k)+'</button>'; }).join('')+'<button type="button" class="mini" data-wrpick="'+esc(mid)+'">取消</button></p>'); }); /* v3.49 規格【十八】第 7 條 (3)；今天不提醒以會議 id 與日期為鍵，與預計再談共用這台裝置的同一份紀錄 */
  ndRowsHtml().forEach(function(h){ L.push(h); }); /* v3.11 規格【十八】第 10 條 (2)：預計再談 */
  nxRowsHtml().forEach(function(h){ L.push(h); }); /* v3.27 規格【十八】第 11 條：下次約定 */
  if(SH&&SH_FAIL&&L.length)L.unshift('<p class="mt-r hot mt-st">會議資料讀不到，沿用 '+esc(shAtTxt())+' 的資料</p>'); /* 規格【十八】第 8 條｜v3.27：這行只是提示，不算要處理與待辦件數（class mt-st） */
  return L; }

function ovTxt(e){ return e&&e.openNow?'可開':'逾期 '+md(e.date); } /* v3.06 */
function depPool(){ var p=(typeof ALL!=='undefined'&&ALL?ALL:[]); try{ if(FIND&&FIND.far)p=p.concat(farEvents()); }catch(_){} return p; }
function depFind(dep,self){ var hit=null, seen={}; depPool().forEach(function(x){ if(!x||seen[x.id]||(self&&x.id===self.id)||x.ro||x.check||x.done)return; seen[x.id]=1; var t=dn(x); if(t===dep||t==='開：'+dep||t==='開:'+dep){ if(!hit||x.date<hit.date)hit=x; } }); return hit; } /* 標題不以「✓ 」開頭、去掉標註後等於 <依賴> 或「開：<依賴>」 */
function depLine(e){ var w=wtOf(e); if(!w||w.k==='hold')return holdConv(e); var lk=depLk(e,w); /* v3.85：等候行顯示在列上（有依賴標註時接在「等：」之後） */ /* v3.06 規格【三】第 3 條 (9)、【十八】第 5 條；v3.56 連結改在本頁跳轉（【十八】第 6 條） */
  if(w.k==='open')return '<div class="conv dep">等：'+lk+'｜可開（'+esc(w.why||'')+'）'+(w.unread!=null?'<small class="na">｜結論未讀回 '+w.unread+' 天</small>':'')+'</div>'+holdConv(e);
  return '<div class="conv dep">等：'+lk+'<small class="na">｜'+esc(w.txt)+'</small></div>'+holdConv(e); }
/* v3.56 規格【十八】第 6 條：「等：…」在本頁跳到被等那件——有詳細面板就切到那天打開；被等那件也在等待中就切到等待中分頁標亮；其他展開只讀小面板（議題寫議題小面板） */
var DEPV='', WTHL='';
function depLk(e,w){ return '<button type="button" class="deplk" data-depgo="'+esc(e.id)+'" aria-expanded="'+(DEPV===e.id?'true':'false')+'">'+esc(wtName(w))+'</button>'; }
function depWhere(x){ if(!x||!model)return ''; if(x.calId===ARC_CAL)return '在已結案'; if(x.check||x.done)return '已打勾'; var a=model.days[0].date, b=model.days[model.days.length-1].date; if(x.date>b||(x.date<a&&!x.overdue))return '不在這 7 天內'; return ''; }
function depView(e,w){ if(DEPV!==e.id)return ''; var L=[], x=w.e;
  if(w.topic){ var u=wtLink(w); L.push('<b>議題 '+esc(w.name||w.topic.name||'')+'</b>'); L.push('<span>'+(w.k==='open'?'可開（'+esc(w.why||'')+'）':esc(w.txt||''))+'</span>'+ndSpan(w)); if(u)L.push('<a target="_blank" rel="noopener" href="'+esc(u)+'">開會議頁</a>'); }
  else if(x){ var wh=depWhere(x); L.push('<b>'+esc(dsum(x).replace(/^\s*✓\s*/,''))+'</b>'); L.push('<span>'+md(x.date)+' 週'+SM.wdName(x.date)+'・'+esc(x.calId===ARC_CAL?'已結案':(x.cal||''))+(wh?'・'+esc(wh):'')+'</span>'); L.push('<span>'+esc(w.k==='open'?'可開（'+(w.why||'')+'）':(w.txt||''))+'</span>'); if(x.url)L.push('<a target="_blank" rel="noopener" href="'+esc(x.url)+'">查閱日曆</a>'); }
  else { L.push('<b>'+esc(w.dep||'')+'</b>'); L.push('<span>'+esc(w.txt||'找不到，開對話時確認')+'</span>'); }
  return '<div class="depv" role="group" aria-label="被等的事">'+L.map(function(h){ return '<p>'+h+'</p>'; }).join('')+'<button type="button" class="ic depx" data-depx="1" aria-label="收起">×</button></div>'; }
function depSpot(x){ if(!x||!model||x.calId===ARC_CAL)return null; var y=EVX[x.id]; if(!y||y.check||y.done)return null; if(y.waiting)return {wt:true}; if(y.finished)return null; for(var i=0;i<model.days.length;i++){ if(model.days[i].events.some(function(z){ return z.id===y.id; }))return {i:i,strip:!!(y.allday||y.overdue||y.stale)}; } return null; }
document.addEventListener('click',function(ev){ var t=ev.target; if(!t||!t.closest)return; if(t.closest('[data-hub]'))WTHL='';
  var v=t.closest('.depv'); if(v&&!t.closest('[data-depx]')){ ev.stopPropagation(); return; } /* 點小面板內不觸發列的開面板；連結照常開 */
  var b=t.closest('[data-depgo],[data-depx]'); if(!b)return; ev.preventDefault(); ev.stopPropagation();
  if(b.dataset.depx!=null){ DEPV=''; render(); return; }
  var id=b.dataset.depgo, e=EVX[id], w=e&&wtOf(e); if(!w)return;
  if(DEPV===id){ DEPV=''; render(); return; }
  WTHL=''; if(!w.topic&&w.e&&!smLock){ var x=w.e, sp=depSpot(x);
    if(sp&&sp.wt){ DEPV=''; WTHL=x.id; sel=0; HUB_TAB='wt'; SEC.hub=true; render(); var r=document.querySelector('.wt-r.hl'); if(r)try{ r.scrollIntoView({behavior:'smooth',block:'center'}); }catch(_){ r.scrollIntoView(); } return; }
    if(sp){ var s0=sel, h0=HUB_TAB, k0=SEC.hub, q0=SSEL; DEPV=''; sel=sp.i; sf='all'; sc='all'; if(sp.strip){ HUB_TAB='st'; SEC.hub=true; } SSEL=x.id; render();
      if(SSEL===x.id){ var c=document.querySelector('.sl-row.sel,.gb.sb.sel'); if(c){ try{ c.focus({preventScroll:true}); }catch(_){} try{ c.scrollIntoView({behavior:'smooth',block:'center'}); }catch(_){ c.scrollIntoView(); } } return; }
      sel=s0; HUB_TAB=h0; SEC.hub=k0; SSEL=q0; } }
  DEPV=id; render(); },true);
/* v2.60 規格【十三】第 9 條 (9)：順序檢查——等的事排得比它晚、同任務前一棒排得比後一棒晚，標紅提醒，不擋寫入 */
var STEP_RE=/^(.+?)｜(\d+(?:-\d+)*)\s*(執行|審查)/;
/* v3.20 規格【十三】第 9 條 (9)（v3.59）：同一步依 N 執行→各子棒 N-M（依數字逐層比）→N 審查，不同主序號依數字比 */
function stepOrd(a,b){ var x=a.n.split('-'), y=b.n.split('-'); if(+x[0]!==+y[0])return (+x[0])-(+y[0]); var g=function(p,w){ return p.length>1?1:(w==='審查'?2:0); }, ga=g(x,a.w), gb=g(y,b.w); if(ga!==gb)return ga-gb; if(ga===1){ var c=stepCmp(a.n,b.n); if(c)return c; return (a.w==='審查'?1:0)-(b.w==='審查'?1:0); } return 0; }
function restOrder(R,day){ var rows=R.must.concat(R.later), dOf=function(r){ var v=r.date; if(v==='today'||v==='tdall')return day.date; return /^\d{4}-\d{2}-\d{2}$/.test(v||'')?v:''; };
  rows.forEach(function(r){ r.ordW=[]; });
  /* v3.06 規格【十三】第 9 條 (9)：等待區的事不進規劃排程，不再檢查依賴標註，只查同任務前後棒 */
  var st=rows.map(function(r){ var m=dn(r.e).replace(/^開[：:]\s*/,'').match(STEP_RE); return m?{r:r,k:m[1].trim(),s:{n:m[2],w:m[3]},n:dn(r.e).replace(/^開[：:]\s*/,'')}:null; }).filter(Boolean);
  st.forEach(function(a){ st.forEach(function(b){ if(a===b||a.k!==b.k||!(stepOrd(a.s,b.s)<0))return; var da=dOf(a.r), db=dOf(b.r); if(da&&db&&da>db&&!b.r.ordW.some(function(w){return w.t===a.n}))b.r.ordW.push({t:a.n,d:da}); }); }); }
function restRows(day){ var R={must:[],later:[],fixed:[],left:{},tot:{},leftO:{},totO:{},over:0}; if(!plan)return R; var rs=plan.rsel||{}, placed={}, inM={}, ns=view.nestedIds||{}, rc=plan.rc||[], dayBy={}, IR={'高':0,'中':1,'低':2}, cols=model.days.filter(function(d){return d.date>day.date}); /* v2.07 規格【十三】第 9 條：來源比對起始待安排，排不下與 Claude 漏回的都列；問過之後才出現的不列 */
  function ensure(n,x){ if(R.left[n]==null){ var c=capOf(x); R.left[n]=c.left; R.tot[n]=c.tot; if(c.leftO!=null){ R.leftO[n]=c.leftO; R.totO[n]=c.totO; } } } /* GitHub v1.2.5：工作日另記晨間晚上一份 */
  cols.forEach(function(d){ dayBy[d.date]=d; ensure(d.date,d); }); (function(n){ if(n&&n>day.date&&!dayBy[n]){ var x=dayFor(n); dayBy[n]=x; ensure(n,x); } })(nextWeekDay()); var UW=plan.uzAhead?(plan.uzWin||[]).filter(function(d){return d>day.date&&d<=SM.addDays(model.today,10)}):[]; R.win=UW; R.extra=[]; UW.forEach(function(n){ if(!dayBy[n]){ var x=dayFor(n); dayBy[n]=x; ensure(n,x); } });
  function needOf(list,d){ var x=dayBy[d]||dayFor(d); return list.reduce(function(a,e){ var n=capNeed(e,x); return {w:a.w+n.w,o:a.o+n.o,m:a.m+n.w+n.o}; },{w:0,o:0,m:0}); }
  function fitsL(d,list){ if(R.left[d]==null)return false; var n=needOf(list,d); return (n.w<=0||R.left[d]>=n.w)&&(n.o<=0||(R.leftO[d]!=null&&R.leftO[d]>=n.o)); } /* GitHub v1.2.5：各扣各的那一份，都放得下才算 */ /* (3) 放得下＝時間剩餘 ≥ 要扣的分鐘；提醒與回訪一組時扣時間連提醒一起算（v3.08 註解更正：棒數尺已刪） */
  function slk(d,list){ var n=list?needOf(list,d):{w:1,o:0}; if(n.o>n.w&&R.leftO[d]!=null){ var to=R.totO[d]; return to>0?R.leftO[d]/to:0; } var t=R.tot[d]; return t>0?R.left[d]/t:0; } /* GitHub v1.2.5：寬裕度看這件用的那一份 */ /* 寬裕度＝時間剩餘 ÷ 總量，越大越空（v3.07 起只剩時間尺，v3.08 註解更正） */ /* v2.28 第 15 條 (6)：重置後窗口欄位，只給頁面預選與 本人 選 */ /* v2.10 第 9 條 (3)：多出的「下週」欄只算剩餘；pagePick 只從 cols 選，Claude 也收不到 */
  function shift(e,to){ if(e.date===to)return; var a=dayBy[e.date], b=dayBy[to]; if(a&&R.left[e.date]!=null){ var u=capSrc(e,a); R.left[e.date]+=u.w; if(R.leftO[e.date]!=null)R.leftO[e.date]+=u.o; } if(b&&R.left[to]!=null){ var n=capNeed(e,b); R.left[to]-=n.w; if(R.leftO[to]!=null)R.leftO[to]-=n.o; } } /* 時間尺扣與還（GitHub v1.2.5：分兩份） */
  function leftOf(d,e){ var x=dayBy[d]||dayFor(d); return (x&&capPool(e,x)==='o'&&R.leftO[d]!=null)?R.leftO[d]:R.left[d]; }
  tdayLayout(day).forEach(function(g){ g.rows.forEach(function(r){ if(!r.fixed&&r.t.on&&!r.over){ placed[r.ev.id]=1; if(dayBy[r.ev.date])shift(r.ev,day.date); } }); });
  (plan.tmoves||[]).forEach(function(m){ var e=EVX[m.id]; inM[m.id]=1; if(e&&e.movable&&!e.finished)shift(e,m.date); });
  function item(id){ return (plan.items||[]).filter(function(x){return x.id===id})[0]; }
  function mk(e,must){ var z=(plan.rz&&plan.rz[e.id])||{}; return {e:e,cd:'',rcl:false,reason:(plan.why&&plan.why[e.id])||'',minD:z.minD||'',uo:!!z.over,date:rs[e.id]!=null?rs[e.id]:(must?'':e.date),must:must,user:rs[e.id]!=null,n:SM.delayN(e),min:estMin(e)}; }
  var base=[], rems=[]; (plan.start||restStartOld(plan)).forEach(function(id){ var e=EVX[id]; if(!e||e.finished)return;
    if(!e.movable){ if((e.kind==='claude'||e.oldRev||e.legacy)&&!e.fixDate&&(e.overdue||(e.allday&&e.date===day.date))&&R.fixed.indexOf(e)<0)R.fixed.push(e); return; }
    if(placed[id]||inM[id]||e.date>day.date||pastSelf(e))return; /* v3.05 H5：已發生的自建事件不改期 */ if(!(e.overdue||e.stale||(e.allday&&e.date===day.date)||(rc.indexOf(id)>=0&&e.date===day.date)||(plan.tmr&&e.date<day.date)))return; /* v3.05 M13：規劃明天時，今天（plan.tmr）沒排完、Claude 沒排進明天的事也列進其餘改期，不留在今天 */
    if(ns[id])rems.push(e); else base.push(mk(e,true)); });
  function irOf(r){ var v=IR[r.e.rule&&r.e.rule.imp]; return v==null?3:v; } var RK=plan.rank||{}; function rkOf(r){ var v=RK[r.e.id]; return v==null?1e6:v; } function ordC(a,b){ return (rkOf(a)-rkOf(b))||(irOf(a)-irOf(b))||(a.e.id<b.e.id?-1:a.e.id>b.e.id?1:0); } base.sort(ordC); /* v3.86 規格 v4.28【十三】第 18 條 (3)：照規則排程的排序逐件預選 */
  var byV={}, orphan=[], tmTo={}, tmr=[]; base.forEach(function(r){ byV[r.e.id]=[]; }); (plan.tmoves||[]).forEach(function(m){ var v=EVX[m.id]; if(v&&v.movable&&!v.finished&&m.date>day.date)tmTo[m.id]=m.date; }); rems.forEach(function(e){ var v=ns[e.id], x; if(byV[v]){ x=mk(e,true); x.grp=v; byV[v].push(x); } else if(tmTo[v]){ x=mk(e,true); x.grp=v; x.tm=tmTo[v]; tmr.push(x); } }); /* 回訪留在今天的提醒跟著卡片，不列；v2.08 規格【十三】第 9 條 (1)：回訪在今日排程「改到某天」時，提醒也列出 */
  (plan.items||[]).forEach(function(p){ if(!p.early)return; var e=EVX[p.id]; if(!e||!e.movable||e.finished||placed[p.id]||inM[p.id]||e.date<=day.date)return; var r=mk(e,false); R.later.push(r); if(r.user)shift(e,r.date); });
  base.forEach(function(r){ if(r.user)shift(r.e,r.date); byV[r.e.id].forEach(function(x){ if(x.user)shift(x.e,x.date); }); });
  tmr.forEach(function(x){ if(x.user)shift(x.e,x.date); else if(x.n>=5){ x.date=''; x.req5=true; } else { x.date=x.tm; x.follow=true; shift(x.e,x.tm); } }); /* v2.08 第 9 條 (3)(4)：預選回訪移去的日期，已延期 5 次以上要親自選；日期由 本人 選定，先扣再替其他事預選 */
  function ctxIn(list){ return (list||[]).some(function(e){return e&&e.crole==='ctx'}); } function wkOK(d,list){ var x=dayBy[d]||dayFor(d); return !ctxIn(list)||!!(x&&x.work); } /* v3.83 規格【十三】第 9 條 (3)、第 16 條 (4)：公司 的事不預選非工作日 */
  function pagePick(list,minD){ return RS.pickDay(cols,{ctx:ctxIn(list),minD:minD,fits:function(d){return fitsL(d,list)},slk:function(d){return slk(d,list)},peer:function(d){return peerFullN(d,list).length>0}}); } /* v3.86 規格 v4.28【十三】第 9 條 (3)：選法搬進 RS.pickDay（可單獨測試，規則同 (4)：放得下的工作日選最空、同樣空選較早，工作日都放不下才選非工作日，公司 不選非工作日，跳過同事整天請假）；排程備註「不早於」只從那天起選 */
  function hv(e){ var z=plan.uzAhead?uzOf(e,plan):null; return !!(z&&z.usage==='重'); }
  function nextW(list,minD){ for(var i=0;i<cols.length;i++){ var d=cols[i]; if(!d.work||(minD&&d.date<minD))continue; if(fitsL(d.date,list)&&!peerFullN(d.date,list).length)return d.date; } return ''; } /* 方案為 Max ③：用量超出移走的事，沒有超前時改到下一個放得下的工作日 */
  function winPick(list){ var best='', ctx=ctxIn(list); UW.forEach(function(d){ if(ctx&&!(dayBy[d]||dayFor(d)).work)return; if(fitsL(d,list)&&!peerFullN(d,list).length&&(!best||slk(d,list)>slk(best,list)))best=d; }); if(best)return best; var last=(plan.uzWin||[])[3], end=SM.addDays(model.today,10); if(!last)return ''; for(var d=SM.addDays(last,1);d<=end;d=SM.addDays(d,1)){ if(d<=day.date)continue; var x=dayBy[d]||dayFor(d); if(!x.work)continue; var had=R.left[d]!=null; ensure(d,x); if(fitsL(d,list)&&!peerFullN(d,list).length){ if(!dayBy[d]){ dayBy[d]=x; R.extra.push(d); } return d; } if(!had&&!dayBy[d]){ delete R.left[d]; delete R.tot[d]; delete R.leftO[d]; delete R.totO[d]; } } return ''; } /* v2.57：窗口也照容量判（2026-11-16 並行容量 2 執行 4A；v3.07 起只剩時間尺） */ /* 窗口內放不下或超出掃描範圍：窗口後第一個放得下的工作日 */
  base.forEach(function(r){ var fl=byV[r.e.id].filter(function(x){return !x.user&&x.n<5});
    if(!r.user){ if(r.n>=5){ r.date=''; r.req5=true; orphan=orphan.concat(fl); fl=[]; }
      else { var grp=[r.e].concat(fl.map(function(x){return x.e})), d0=r.cd&&dayBy[r.cd]; var cpN=r.cd?peerFullN(r.cd,grp):[]; if(cpN.length)r.cdPeer=cpN.join('、'); if(hv(r.e)||(r.uo&&plan.uzAhead)){ r.rz=true; r.date=winPick(grp); r.pg=!!r.date; if(!r.date)r.ask=true; } else if(r.uo){ r.date=nextW(grp,r.minD); r.pg=!!r.date; r.nx=true; if(!r.date)r.ask=true; } else { r.date=pagePick(grp,r.minD); r.pg=!!r.date; if(!r.date)r.ask=true; } if(r.date){ shift(r.e,r.date); r.left=leftOf(r.date,r.e); } } } /* v3.86 規格 v4.28【十三】第 9 條 (3)：不再用 Claude 的日期，一律頁面預選 */
    fl.forEach(function(x){ x.date=r.date; x.follow=true; if(r.date&&r.date!==x.e.date)shift(x.e,r.date); }); if(!r.date)orphan=orphan.concat(fl); });
  orphan.forEach(function(x){ x.follow=false; var dt=pagePick([x.e],x.minD); x.date=dt; x.pg=!!dt; if(dt){ shift(x.e,dt); x.left=leftOf(dt,x.e); } else x.ask=true; });
  base.forEach(function(r){ byV[r.e.id].forEach(function(x){ if(x.n>=5&&!x.user){ x.date=''; x.req5=true; } }); });
  base.map(function(r){ return [r].concat(byV[r.e.id]); }).concat(tmr.map(function(x){ return [x]; })).sort(function(a,b){ return ordC(a[0],b[0]); }).forEach(function(g){ g.forEach(function(x){ R.must.push(x); }); });
  var sunE=SM.addDays(day.date,(7-SM.weekday(day.date))%7); [R.left,R.leftO].forEach(function(L){ Object.keys(L).forEach(function(k){ if(k<=day.date||k>sunE)return; var m=Math.floor(L[k]); if(m<0)R.over+=-m; }); }); /* GitHub v1.2.5：兩份的超量都算 */ /* v3.02 規格【十三】第 16 條 (5)：本週超量只加明天起到這週日，不含下週欄與重置後欄 */ try{ restOrder(R,day); }catch(_){} return R; } /* v2.07、v2.08；v2.57 加棒數；v2.60 順序檢查 */
var RRC=null; function restRowsC(day){ if(!plan||!plan.tday)return null; var t=Date.now(); if(RRC&&RRC.p===plan&&RRC.d===day.date&&t-RRC.t<300)return RRC.R; var R=null; try{ R=restRows(day); }catch(_){ R=null; } RRC={p:plan,d:day.date,t:t,R:R}; return R; } /* v2.57：「調整…」選單每列都要，同一次重畫只算一次 */
function overNotice(day){ if(!plan||!plan.tday)return; var o=[]; tdayLayout(day).forEach(function(g){ g.rows.forEach(function(r){ if(!r.fixed&&r.over)o.push(r.ev.summary); }); }); if(o.length)status('<span class="err">'+o.length+' 件排不下，已列入其餘改期</span><span>'+esc(o.slice(0,3).join('、'))+'</span>',true); } /* 規格【十三】第 8 條 */
function restWrites(R){ return R.must.concat(R.later).filter(function(r){return r.date&&r.date!=='today'&&(r.date==='tdall'||r.date!==r.e.date)}); } /* v1.77：tdall＝放今天待安排（全天、不排時段） */
function opNoop(o){ var e=o.ev, t=o.to; if(!e||!t)return false; if(t.allday)return !!e.allday&&e.date===t.date; return !e.allday&&e.date===t.date&&e.s===t.s&&e.e===t.e; } /* v2.99 規格 v3.33【十三】第 10 條：日曆上已是目標狀態 */
function wCont(){ return !!(plan&&plan.wTgt&&plan.wErr); } /* v3.02 規格【十三】第 10 條：繼續寫入中 */
function pendOps(day,R){ R=R||restRows(day); var w=(plan&&plan.wIds)||[], keep=function(o){ return w.indexOf(o.id)<0&&!opNoop(o); }, T0=tdayOps(day), L0=restWrites(R);
  if(wCont()){ var tg=plan.wTgt, rs=plan.rsel||{}, rs0=plan.wRs||{}, frL={}, T=[], L=[], LO=[]; L0.forEach(function(r){ frL[r.e.id]=r; }); Object.keys(tg).forEach(function(id){ var e=EVX[id], g=tg[id], o, r=null; if(!e||e.finished)return; if(!g.t&&rs[id]!==rs0[id]&&frL[id]){ r=frL[id]; o=restOps([r])[0]; } else { o={type:'time',calId:e.calId,id:id,ev:e,to:g.to}; if(!g.t)r={e:e,date:g.to.allday&&g.to.date===day.date&&g.td?'tdall':g.to.date}; } if(!keep(o))return; if(r){ L.push(r); LO.push(o); } else T.push(o); });
    return {R:R,T0:T0,L0:L0,T:T,L:L,ops:T.concat(LO),done:w.length,cont:true}; } /* v3.02 規格【十三】第 10 條：繼續寫入沿用第一批的目標日期，不重新預選（提醒照回訪在排法裡選定的日期）；第一批之後 本人 在其餘改期親手改過的，照新選的 */
  var T=T0.filter(keep), L=L0.filter(function(r){ return keep(restOps([r])[0]); }); return {R:R,T0:T0,L0:L0,T:T,L:L,ops:T.concat(restOps(L)),done:w.length}; } /* v2.99：按鈕件數、寫入清單、實際寫入共用 */
function restBackRows(R){ return R.must.concat(R.later).filter(function(r){return r.date==='today'&&!r.follow}); } /* v1.62：選「排回今天」的事 */
function rmxCell(v,R,x){ var m=R&&R.left[v]!=null?R.left[v]:null, mo=R&&R.leftO&&R.leftO[v]!=null?R.leftO[v]:null; if(m==null){ var c=capOf(x||dayFor(v)); m=c.left; mo=c.leftO!=null?c.leftO:null; } m=Math.floor(m);
  if(mo!=null){ mo=Math.floor(mo); return {v:v,a:md(v)+' '+SM.wdName(v),m:v.slice(8).replace(/^0/,'')+SM.wdName(v),b:'上班 '+capFmt(m),bs:capFmt(m),k:'晚上 '+capFmt(mo),ks:capFmt(mo),tO:m<=0,bO:mo<=0}; } /* GitHub v1.2.5 規格 v4.45【十三】第 16 條 (5)：工作日兩行——上班、晨間晚上 */
  return {v:v,a:md(v)+' '+SM.wdName(v),m:v.slice(8).replace(/^0/,'')+SM.wdName(v),b:m<0?'超 '+dur(-m):'剩 '+dur(m),bs:capFmt(m),k:'',ks:'',tO:m<=0,bO:false} /* v2.90：表頭不寫棒數 */; } /* v2.57 第 16 條 (5)：日期／時間剩餘；剩 0 以下那行紅字（v3.08 註解更正：棒數剩餘已刪） */
function rmxCols(day,R){ var c=model.days.filter(function(d){return d.date>day.date}).map(function(d){ return rmxCell(d.date,R,d); });
  (function(n){ if(!n||n<=day.date)return; var f=c.filter(function(x){return x.v===n})[0]; if(f){ f.nw=1; return; } var x=rmxCell(n,R); x.nw=1; c.push(x); })(nextWeekDay());
  ((R&&R.win)||[]).concat((R&&R.extra)||[]).forEach(function(n){ var f=c.filter(function(x){return x.v===n})[0], rz=R.win.indexOf(n)>=0?1:0; if(f){ if(rz)f.rz=1; return; } var x=rmxCell(n,R); x.rz=rz; c.push(x); }); c.sort(function(a,b){return a.v<b.v?-1:a.v>b.v?1:0}); /* v2.28 第 15 條 (6) */
  if(day.date===model.today){ c.push({v:'tdall',a:'今天',m:'今天',b:'不定時',bs:'不定時',t:1}); c.push({v:'today',a:'今天',m:'今天',b:'排時段',bs:'排時段'}); } return c; }
function rmxHead(cols){ return '<div class="rmx-r rmx-h"><span class="rmx-t"></span>'+cols.map(function(c){ return '<span class="rmx-c'+(c.t?' t0':'')+'">'+(c.nw?'<small class="nwk">下週</small>':'')+(c.rz?'<small class="nwk">重置後</small>':'')+'<b class="lg">'+esc(c.a)+'</b><b class="sm">'+esc(c.m)+'</b><small class="lg'+(c.k?' rmxn':'')+(c.tO?' ov':'')+'">'+esc(c.b)+'</small><small class="sm'+(c.k?' rmxn':'')+(c.tO?' ov':'')+'">'+esc(c.bs)+'</small>'+(c.k?'<small class="lg rmxn'+(c.bO?' ov':'')+'">'+esc(c.k)+'</small><small class="sm rmxn'+(c.bO?' ov':'')+'">'+esc(c.ks)+'</small>':'')+'</span>'; }).join('')+'</div>'; }
/* ---- v2.10 行程三項 ---- */
/* 規格【六】第 3 條：下週第一個工作日；只依掃描範圍（到今天後 10 天）判斷，沒有就回空字串 */
function nextWeekDay(){ if(!model)return ''; var td=model.today, wd=SM.weekday(td), mon=SM.addDays(td,wd===0?1:8-wd), end=SM.addDays(td,10), d=mon; for(var i=0;i<7&&d<=end;i++){ if(SM.isWorkday(d,OFFD,OVD))return d; d=SM.addDays(d,1); } return ''; }
function nwLabel(n){ return '下週（'+md(n)+' 週'+SM.wdName(n)+'）'; }
function nwOpt(){ var n=nextWeekDay(); return n?'<option value="nw:'+n+'">'+nwLabel(n)+'</option>':''; }
/* 7 個頁籤以外的日子只算剩餘時數用，不進 model.days */
function dayFor(date){ var f=model.days.filter(function(x){return x.date===date})[0]; if(f)return f; var nx=SM.addDays(date,1), nm=nowMin(), d={date:date,events:ALL.filter(function(e){ var last=e.allday?SM.addDays(e.date,(e.span||1)-1):e.date; return !e.overdue&&!e.holdW&&date>=e.date&&date<=last; }),work:SM.isWorkday(date,OFFD,OVD),off:OFFD[date]||'',ov:OVD[date]||''};
  d.noChurchEv=ALL.filter(function(e){return e.isNoChurch&&e.date===date})[0]||null; d.church=SM.weekday(date)===RT.churchWd&&!d.work&&!d.noChurchEv; d.noOpEv=ALL.filter(function(e){return e.isNoOp&&e.date===date})[0]||null; d.op=SM.weekday(date)===RT.op.wd&&d.work&&!d.noOpEv;
  d.opt={wake:wakeFor(date),sleep:sleepAt(date,ALL.filter(function(e){return e.date===nx})),sleepRule:SM.sleepFor(date,ALL.filter(function(e){return e.date===nx})),church:d.church,op:d.op,ws:SM.wsOf(date),buf:bufFor(date)}; d.slots=SM.slots(d.work,d.opt); d.h=SM.hours(d.events,date,model.today,nm,d.opt); d.left=d.h.left; return d; }
function planH(){ var h=document.querySelector('section.plan:not(.pre)>header'); document.documentElement.style.setProperty('--plan-h',(h?h.offsetHeight:0)+'px'); }
window.addEventListener('resize',planH); try{ document.fonts.ready.then(planH); }catch(_){}
document.addEventListener('toggle',function(ev){ var d=ev.target; if(d&&d.dataset&&d.dataset.rl&&plan)plan.rlOpen=d.open; },true);
/* 規格【八】第 7 條：排程備註 */
var NOTE_OPEN={};
function noteVal(e){ return e&&e.note?e.note.date+'：'+e.note.text:''; }
function canNote(e){ return !!e&&e.movable&&!e.finished&&!e.check&&!e.done&&!e.fmtBad; }
function noteHtml(e){ if(!canNote(e))return ''; var ne=plan&&plan.noteEd&&Object.prototype.hasOwnProperty.call(plan.noteEd,e.id), id=esc(e.id), v=(ne?'<b class="td-q">你要：'+(plan.noteEd[e.id]?'依這則備註調整':'已撤銷備註，回到一般考量')+'</b>':'')+(e.note?'<small class="notev">排程備註 '+esc(md(e.note.date))+'：'+esc(e.note.text)+(noteFixed(e.note.text)?'':'（自由文字，不影響排法）')+'</small>':''), off=asking?' disabled':'';
  if(NOTE_OPEN[e.id]==null)return '<span class="notew" data-nw="'+id+'">'+v+'<button type="button" class="mini" data-w data-note="'+id+'"'+off+'>排程備註…</button></span>';
  var cur=String(NOTE_OPEN[e.id]||''), af=cur.match(/^不早於\s*(\d{1,2})\/(\d{1,2})$/), sv=af?'after':(RS.NOTE_OPTS.indexOf(cur)>=0?cur:''), dv=af?noteAfterIso(+af[1],+af[2]):SM.addDays(model.today,1);
  return '<span class="notew" data-nw="'+id+'">'+v+'<span class="note-f"><select class="mini" data-notei="'+id+'" aria-label="排程備註：'+esc(e.title)+'"><option value=""'+(sv===''?' selected':'')+'>（撤銷備註）</option>'+RS.NOTE_OPTS.map(function(x){ return '<option value="'+x+'"'+(sv===x?' selected':'')+'>'+x+'</option>'; }).join('')+'<option value="after"'+(sv==='after'?' selected':'')+'>不早於…</option></select><input type="date" class="mini" data-noted="'+id+'" value="'+esc(dv)+'" min="'+esc(SM.addDays(model.today,1))+'"'+(sv==='after'?'':' hidden')+' aria-label="不早於哪天"><button type="button" class="mini primary" data-w data-notego="'+id+'"'+off+'>儲存</button><button type="button" class="mini" data-notex="'+id+'">取消</button></span></span>'; } /* v3.86 規格 v4.28【八】第 7 條：固定選項，寫成排程備註行的固定字樣 */
function noteFixed(t){ var k=RS.noteKind(t,model.today,model.today).k; return k!=='free'&&k!==''; }
function noteAfterIso(m,d){ var y=+model.today.slice(0,4); if(m<+model.today.slice(5,7))y++; return y+'-'+SM.pad(m)+'-'+SM.pad(d); }
function noteCompose(w){ var s=w&&w.querySelector('select[data-notei]'), dt=w&&w.querySelector('input[data-noted]'); if(!s)return ''; if(s.value==='after'){ var v=dt&&dt.value; return /^\d{4}-\d{2}-\d{2}$/.test(v||'')?'不早於 '+v.slice(5,7)+'/'+v.slice(8,10):''; } return s.value; }
function noteSwap(t,e){ var w=t.closest('.notew'); if(!w)return; w.outerHTML=noteHtml(e); [].some.call(document.querySelectorAll('input[data-notei]'),function(x){ if(x.dataset.notei===e.id&&!x.closest('[inert]')){ x.focus(); return true; } return false; }); }
async function noteSave(id,val){ var e=EVX[id]; if(!e||asking)return; var text=SM.noteClean(val), cur=e.note?e.note.text:''; if(text===cur){ delete NOTE_OPEN[id]; hint('備註沒有改變，未寫入日曆'); render(); return; } var keep=NOTE_OPEN[id]; delete NOTE_OPEN[id];
  var r=await commit([{type:'note',calId:e.calId,id:e.id,ev:e,text:text}],(text?'排程備註「'+text+'」':'撤銷排程備註')+'｜'+e.summary); if(r&&r.err){ NOTE_OPEN[id]=keep; render(); return; }
  if(plan&&plan.tday&&!plan.written){ if(!plan.noteEd)plan.noteEd={}; plan.noteEd[id]=text; try{pcSave(plan);}catch(x){} render(); } } /* v2.18：規劃排程中寫的備註算一項調整，依此重排亮起；備註已在日曆，取消調整只撤回重排要求 */
document.addEventListener('input',function(ev){ var t=ev.target; if(t&&t.dataset&&t.dataset.noted){ var w0=t.closest('.notew'); NOTE_OPEN[t.dataset.noted]=noteCompose(w0); } if(false&&t&&t.id==='td-note'&&plan){ plan.tnote=t.value;  try{pcSave(plan);}catch(x){} var rq=reqN(); document.querySelectorAll('[data-tdre]').forEach(function(b){ b.disabled=!rq||asking; b.classList.toggle('primary',!!rq); if(rq)b.removeAttribute('data-off'); else b.setAttribute('data-off','1'); b.textContent='依此重排'+(rq?'（'+rq+' 項）':''); }); document.querySelectorAll('[data-tdclr]').forEach(function(b){ b.disabled=!rq||asking; if(rq)b.removeAttribute('data-off'); else b.setAttribute('data-off','1'); }); } }); /* v2.15：打字即更新按鈕，不重畫（保留游標） */
function holdInp(ev){ var t=ev.target; if(!t||!t.dataset)return; if(t.dataset.holdf&&HOLDF&&HOLDF.id===t.dataset.hid)HOLDF[t.dataset.holdf]=t.value; if(t.dataset.holdci&&HOLDC&&HOLDC.id===t.dataset.holdci)HOLDC.v=t.value; } document.addEventListener('input',holdInp); document.addEventListener('change',holdInp); /* v3.85：等候表單的值留在記憶體，重畫不丟 */
document.addEventListener('keydown',function(ev){ var t=ev.target; if(ev.key==='Enter'&&t&&t.dataset&&t.dataset.notei&&!ev.isComposing){ ev.preventDefault(); noteSave(t.dataset.notei,t.value); } });
/* 規格【三】第 15 條：維修入口 */
var ERR_KEY='tools-schedule-errs-v1';
function errsGet(){ try{ var c=Date.now()-864e5; return (JSON.parse(localStorage.getItem(ERR_KEY)||'[]')||[]).filter(function(x){return x.t>c}); }catch(_){ return []; } }
function logErr(k,m){ try{ var a=errsGet(); a.push({t:Date.now(),at:SM.nowTaipei().slice(11,16),k:k,m:String(m).slice(0,200)}); localStorage.setItem(ERR_KEY,JSON.stringify(a.slice(-3))); }catch(_){} }
function fixScreen(){ var dd=view&&view.day; if(asking)return '規劃排程'; if(pre&&dd&&pre.date===dd.date)return pre.step==='pick'?'規劃排程：選情境':pre.step==='rv'?'規劃排程：查看已寫入排法':'規劃排程：問方向'; if(plan&&dd&&plan.date===dd.date&&plan.tday){ if(plan.written)return '規劃排程：查看已寫入排法'; var v=tdayView(); return '規劃排程：'+(v===2?'今日排程':v===3?'其餘改期':'寫入'); } if(FIND.open){ var fp=[]; if(FIND.q)fp.push('搜尋「'+FIND.q+'」'); if(FIND.fc)fp.push('日曆 '+FIND.fc); if(FIND.ft)fp.push('類型 '+FIND.ft); return '找事件'+(fp.length?'（'+fp.join('，')+'）':''); } return '一般'; }
function fixOpener(){ var now=SM.nowTaipei(), today=now.slice(0,10), mm=today.slice(5,7)+'/'+today.slice(8), ver=(document.querySelector('footer .ver')||{}).textContent||'', dd=view&&view.day, seeing='尚未讀取日曆';
  if(dd){ var n=Math.round((Date.parse(dd.date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/864e5); seeing=dd.date+' 週'+SM.wdName(dd.date)+'（'+(n===0?'今天':'今天後 '+n+' 天')+'）'; }
  var er=errsGet().map(function(x){ var xd=new Date(x.t+288e5).toISOString().slice(0,10); return (xd!==today?xd.slice(5,7)+'/'+xd.slice(8)+' ':'')+x.at+' '+x.k+'：'+x.m; }) /* v2.40：不是今天的錯誤加 MM/DD（規格【三】第 15 條） */.join('；')||'無';
  var fxb='維修行程管理器 '+mm, fxre=new RegExp('^(?:✓\\s*)?(?:(?:進行中|開)[：:])?'+fxb.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')+'(?:-(\\d+))?$'), fxm=0; Object.keys(EVX).forEach(function(k){ var e=EVX[k], m=e&&e.summary?fxre.exec(String(e.summary).trim()):null; if(m)fxm=Math.max(fxm,m[1]?+m[1]:1); }); /* v2.34：同一天已有同名的「進行中：」或「開：」事件時加 -2、-3（規格【三】第 15 條） */
  return ['指定對話名稱：'+fxb+(fxm?'-'+(fxm+1):''),'上游：行程管理器｜回報到：無','要做的一件事：修行程管理器的這個問題：','（在這裡補：看到什麼、原本預期什麼；有截圖一併貼上）','現場（頁面自動帶入）：','頁面：行程管理器 '+ver+'（GitHub 版） '+location.origin+location.pathname,'規格：行程管理 規格（ID '+S.urls.specDoc+'）','正在看：'+seeing+'｜畫面：'+fixScreen(),'裝置：'+(IS_PHONE?'手機':'電腦')+'，寬 '+Math.round(window.innerWidth||0)+'px','最近錯誤：'+er].concat(['開頭只讀：行程管理 規格；其他文件與頁面原始碼要讀之前先說為什麼。','只做這件事，目標或標準不清楚先問；改頁面與規格依原則第六節，發布前先說明改動等我確認；做完結案。']).join('\n'); }
document.addEventListener('click',function(ev){ var mo=$('more'); if(!mo||!mo.open)return; var t=ev.target; if(!t||!t.closest)return; if(!t.closest('#more')){ mo.open=false; return; } if(t.closest('.more-m a')||(t.closest('#btn-fix')&&!IS_PHONE))setTimeout(function(){ mo.open=false; },0); }); /* v2.52 規格【三】第 9 條 */
var fixT=null; function fixClose(){ clearTimeout(fixT); fixT=null; var bx=$('fixbox'); if(bx){ bx.hidden=true; bx.innerHTML=''; } var fg=$('fixgo'); if(fg)fg.remove(); var fb=$('btn-fix'); if(fb)fb.hidden=false; } /* v2.12 規格【三】第 15 條：橫幅電腦版 15 秒、手機版 60 秒自動收起，附「×」，電腦版實際掃描時也收起 */
var FIXX='<button type="button" class="fxx" data-fixx="1" aria-label="關閉" title="關閉">×</button>';
function fixGo(){ clearTimeout(fixT); var P=PJ.fix, text=halfW(fixOpener()), box=$('fixbox'), url=IS_PHONE?'https://claude.ai/project/'+projId(P):chatUrl(P,text);
  function show(ok){ var b=$('btn-fix'), g=document.createElement('a'); g.id='fixgo'; g.className='chatbtn go'; g.target='_blank'; g.rel='noopener'; g.href=url; g.dataset.fixgo='1'; g.textContent='開「'+P+'」↗'; b.hidden=true; b.after(g); box.hidden=false; box.innerHTML='<span class="chatnote'+(ok?'':' bad')+'">'+(ok?'開場白已複製；按上方按鈕開專案，在輸入框貼上':'無法自動複製；請長按下方文字全選複製，再按上方按鈕開專案')+'</span>'+FIXX+(ok?'':'<textarea readonly>'+esc(text)+'</textarea>'); fixT=setTimeout(fixClose,60000); } /* v2.11 規格【三】第 15 條：手機上按鈕換成開專案，同【二】第 5 條 */
  var cp; try{ cp=navigator.clipboard.writeText(text); }catch(_){ cp=null; }
  if(IS_PHONE){ if(cp)cp.then(function(){show(true)},function(){show(false)}); else show(false); return; }
  var a=document.createElement('a'); a.href=url; a.target='_blank'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  function desk(ok){ box.hidden=false; box.innerHTML='<a target="_blank" rel="noopener" href="'+esc(url)+'" data-fixgo="1">開「'+esc(P)+'」↗</a><span'+(ok?'':' class="chatnote bad"')+'>'+(ok?'開場白已複製也已預填；新視窗沒有開啟時按這裡':'開場白已預填，沒有複製到；新視窗沒有開啟時按這裡')+'</span>'+FIXX+(ok?'':'<textarea readonly>'+esc(text)+'</textarea>'); fixT=setTimeout(fixClose,ok?15000:60000); } /* v3.11 規格【三】第 15 條：等複製結果再寫，失敗只寫已預填並附文字框 */
  if(cp&&cp.then)cp.then(function(){desk(true)},function(){desk(false)}); else desk(false); }
document.addEventListener('click',function(ev){ var g=ev.target.closest&&ev.target.closest('[data-fixgo]'); if(g){ var bx=$('fixbox'); setTimeout(fixClose,0); return; } var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.dataset.fixx){ fixClose(); return; }
  if(t.id==='btn-fix')return fixGo();
  if(t.dataset.note){ var e=EVX[t.dataset.note]; if(!e)return; NOTE_OPEN[e.id]=e.note?e.note.text:''; noteSwap(t,e); return; }
  if(t.dataset.notex){ var e2=EVX[t.dataset.notex]; delete NOTE_OPEN[t.dataset.notex]; if(e2)noteSwap(t,e2); return; }
  if(t.dataset.notego){ var w=t.closest('.notew'); noteSave(t.dataset.notego,noteCompose(w)); return; } });
document.addEventListener('change',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.notei||t.tagName!=='SELECT')return; var w=t.closest('.notew'), dt=w&&w.querySelector('input[data-noted]'); if(dt)dt.hidden=t.value!=='after'; NOTE_OPEN[t.dataset.notei]=t.value==='after'?noteCompose(w)||'不早於':t.value; }); /* v3.86：選「不早於…」才出日期 */
function restTip(r){ var dl=function(x){ return md(x)+' 週'+SM.wdName(x); }, o=[], ow=(r.ordW||[]).map(function(w){ return '<small class="req">排在它等的「'+esc(w.t)+'」（'+esc(dl(w.d))+'）之前</small>'; }).join(''), rs=r.reason?'<small class="rwhy">'+esc(r.reason)+'</small>':''; if(r.req5)return ow+rs+'<small class="req">已延期 '+r.n+' 次，請你選</small>'; if(r.n)o.push('<small>已延期 '+r.n+' 次</small>'); if(r.ask)o.push('<small class="req">放得下的日子都沒有，請你選</small>'); else if(r.must&&!r.date)o.push('<small class="req">請你選</small>');
  var pu=(r.user&&r.date&&/^\d{4}-/.test(r.date))?peerFullN(r.date,[r.e]):[]; if(pu.length)o.push('<small class="req">'+esc(pu.join('、'))+' '+esc(md(r.date))+' 整天請假</small>'); if(r.user&&r.date&&/^\d{4}-/.test(r.date)&&r.e.crole==='ctx'&&!(dayFor(r.date)||{}).work)o.push('<small class="req">'+esc(md(r.date))+' 是非工作日，排了公司的事</small>'); /* v3.83 規格【十三】第 14 條：親手選照寫，標紅 */ /* v2.93 規格【十三】第 9 條 (6)：親手選照寫，標紅 */
  var lf=function(){ return r.left!=null?'，剩 '+capPair(r.left):''; };
  if(r.pg&&!r.user)o.push('<small class="pg">→ '+esc(dl(r.date))+(r.rz?(r.uo?'：用量超出，移到重置後':'：用量超前，「重」的事排到重置後'):r.nx?'：用量超出，移到下一個放得下的工作日':'：最空'+(r.minD?'（不早於 '+md(r.minD)+'）':''))+esc(lf())+'</small>'); else if(r.follow&&!r.user)o.push('<small>跟著回訪</small>'); return ow+rs+o.join(''); } /* v3.86 規格 v4.28【十三】第 18 條 (5)：改期也寫為什麼 */
function restRow(r,day,cols){ var src=r.e.stale?'逾時 '+r.e.endTime:r.e.overdue?ovTxt(r.e):r.must?'原本今天':'原 '+md(r.e.date);
  var tip=restTip(r);
  return '<div class="rmx-r td-rr'+(r.must&&!r.date?' miss':'')+(r.date==='today'?' back':'')+'" data-rid="'+esc(r.e.id)+'"><span class="rmx-t"><span class="td-rn">'+esc(r.e.summary)+'<em'+(/^(逾期|已過|逾時)/.test(src)?' class="hot"':'')+'>'+esc(src)+'</em></span>'+uzTag(r.e,plan)+tip+noteHtml(r.e)+'</span>'
    +cols.map(function(c){ var on=r.date===c.v, sug=c.v===r.cd, keep=!r.must&&c.v===r.e.date; return '<span class="rmx-c'+(c.t?' t0':'')+'"><button type="button" class="rd'+(on?' on':'')+(sug?' sug':'')+(keep?' keep':'')+'" data-rpick="'+esc(r.e.id)+'" data-v="'+esc(c.v)+'" aria-pressed="'+on+'" aria-label="「'+esc(r.e.summary)+'」'+esc(c.a+(c.v==='tdall'?'（不定時）':c.v==='today'?'（排時段）':''))+(sug?'，建議':'')+(keep?'，原日':'')+'" title="'+esc(c.a+' '+c.b+(c.k?'・'+c.k:''))+(sug?'・建議':'')+(keep?'・原日':'')+'"><i></i></button>'+(function(){ if(!/^\d{4}-/.test(c.v))return ''; var pn=peerOn(Object.assign({},r.e,{allday:true}),c.v).map(function(x){return x.n}); return pn.length?'<small class="rpl">'+esc(pn.join('、'))+' 請假</small>':''; })()+'</span>'; }).join('')+'</div>'; } /* v1.79：表格式，日期與空檔只在表頭寫一次 */
function restFixedHtml(R){ if(!R.fixed.length)return ''; return '<div class="td-fix"><h4>無法改期<span>'+R.fixed.length+' 件</span></h4><ul>'+R.fixed.map(function(e){ return '<li>'+(e.url?'<a target="_blank" rel="noopener" href="'+esc(e.url)+'">'+esc(dsum(e))+'</a>':esc(dsum(e)))+'<small>無法改期，請回對話處理</small></li>'; }).join('')+'</ul></div>'; }
function rvBody(w){ if(!w)return '<p class="pnote">這份排法沒有留下寫入紀錄。</p>'; return '<div class="td-rest"><b>'+esc(w.at)+' 寫入日曆</b><h4>今天<span>'+w.today.length+' 件</span></h4>'+(w.today.map(function(x){ return '<div class="rv-line">'+esc(x.t)+'　'+esc(x.n)+'</div>'; }).join('')||'<p class="pnote">今天沒有寫入時段。</p>')+'<h4>改到其他天<span>'+w.moved.length+' 件</span></h4>'+(w.moved.map(function(x){ return '<div class="rv-line">'+esc(x.n)+'<em>'+esc(x.t)+'</em></div>'; }).join('')||'<p class="pnote">沒有改期的事。</p>')+((w.fixed||[]).length?'<h4>無法改期<span>'+w.fixed.length+' 件</span></h4>'+w.fixed.map(function(n){ return '<div class="rv-line">'+esc(n)+'<em>請回對話處理</em></div>'; }).join(''):'')+'</div>'; }
function restHtml(day,preview,ro){ if(!plan||(plan.restDone&&!ro))return ''; var R=restRows(day), rs=plan.rsel||{}, cols=rmxCols(day,R), mx=function(rows,grp){ return '<div class="rmx" style="--n:'+cols.length+'">'+rmxHead(cols)+rows.map(function(r){return restRow(r,day,cols)}).join('')+'</div>'; };
  if(!ro){ plan.ackIds=R.must.map(function(r){return r.e.id}); } var alert=plan.wNew&&plan.wNew.length?'<p class="td-alert" role="alert">按下寫入時比對到 '+plan.wNew.length+' 件新的事，日曆沒有寫入：'+esc(plan.wNew.slice(0,3).join('、'))+'。請確認日期後再寫入。</p>':''; if(!R.must.length&&!R.later.length&&!R.fixed.length)return alert+'<p class="pnote">今天以外沒有要安排的事。</p>';
  var all=R.must.concat(R.later), chg=all.filter(function(r){return rs[r.e.id]!=null&&(plan.rchg||{})[r.e.id]}), isC=function(r){return rs[r.e.id]!=null&&(plan.rchg||{})[r.e.id]}, mustR=R.must.filter(function(r){return !isC(r)}), latR=R.later.filter(function(r){return !isC(r)});
  return '<div class="td-rest"><b>2. 其餘改期：今天以外的事排到哪天</b>'+alert+(R.over>0?'<p class="td-over">本週超量 '+esc(dur(R.over))+'</p>':'')+'<p class="pnote">'+(R.must.length?'未排入今天的逾期、逾時與原訂今天的事，共 '+R.must.length+' 件，每件都需指定新日期（已先選定，可修改；已延期 5 次以上的要你親自選）；':'')+'之後幾天已排定的事維持原日，要修改請展開；修改過的會移到最上方。</p>'
    +(chg.length?'<div class="td-rg chg"><h4>你改過的<span>'+chg.length+' 件</span></h4>'+mx(chg)+'</div>':'')
    +(mustR.length?'<div class="td-rg"><h4>'+(chg.length?'其餘要給日期的':'要給日期的')+'<span>'+mustR.length+' 件</span></h4>'+mx(mustR)+'</div>':'')
    +(latR.length?'<details class="rl" data-rl="1"'+(plan.rlOpen?' open':'')+'><summary>之後幾天原本就排好的 '+latR.length+' 件（照原日）</summary>'+mx(latR)+'</details>':'')+restFixedHtml(R)+'</div>'; } /* v1.78：改過的獨立一塊放最上面；按鈕都在頂端 */
function stepActs(day,V){ if(!plan||!plan.tday||plan.written)return ''; if(V===2)return adjBtns(reqN());
  var R=restRows(day), miss=R.must.filter(function(r){return !r.date}).length, back=restBackRows(R).length, PO=(V===4)?pendOps(day,R):null, W=PO?PO.L:[];
  if(V===3){ if(back)return '<button type="button" class="btn primary" data-w data-restback="1"'+(miss?' disabled data-off="1"':'')+'>'+(miss?'還有 '+miss+' 件沒選日期':'把 '+back+' 件排進今天時段（頁面重排）')+'</button>'; return '<button type="button" class="btn primary" data-w data-step="4"'+(miss?' disabled data-off="1"':'')+'>'+(miss?'還有 '+miss+' 件沒選日期':'下一步：寫入 →')+'</button>'; }
  if(V===4&&plan.todayDone&&(!miss&&!back||wCont()))return '<button type="button" class="btn primary" data-w data-restgo="1">'+(!PO.ops.length?'完成寫入（沒有剩下要寫的）':(plan.wErr?'繼續寫入':'寫入日曆')+'（今天 '+PO.T.length+' 件'+(W.length?'、改天 '+W.length+' 件':'')+'）')+'</button>'; /* v2.99：件數只算真的會寫的 */
  return ''; } /* v1.78：每一步的主要按鈕放標頭右上 */
function writeHtml(day){ var R=restRows(day), PO=pendOps(day,R), W=PO.L, miss=R.must.filter(function(r){return !r.date}).length, back=restBackRows(R).length, T=tdayLayout(day), n=PO.T.length, tid={}; PO.T.forEach(function(o){ tid[o.id]=1; });
  if(!plan.todayDone)return '<p class="pnote warnline">今天尚未定案：點上方「2. 其餘改期」即定案今天。</p>';
  if(!wCont()&&(miss||back))return '<p class="pnote warnline">'+(miss?'「其餘改期」還有 '+miss+' 件沒選日期':'「其餘改期」有 '+back+' 件選了「今天（排時段）」，需先重排')+'，請點上方「2. 其餘改期」處理後再寫入。</p>';
  var rows=[]; T.forEach(function(g){ g.rows.forEach(function(r){ if(r.fixed||r.over||!r.t.on||r.done||!tid[r.ev.id])return; rows.push('<div class="td-rr"><span class="td-rn">'+hm(r.s)+'–'+hm(r.e)+'　'+esc(dsum(r.ev))+'</span></div>'); }); });
  var wr=W.map(function(r){ return '<div class="td-rr"><span class="td-rn">'+esc(r.e.summary)+'<em>'+esc(md(r.e.date))+' → '+(r.date==='tdall'?'今天（不定時）':esc(md(r.date))+' 週'+SM.wdName(r.date))+'</em></span></div>'; });
  if(!plan.ackIds)plan.ackIds=R.must.map(function(r){return r.e.id});
  return (plan.wErr?'<div class="td-alert" role="alert"><p>已寫入 '+plan.wErr.n+'/'+plan.wErr.t+' 筆'+(plan.wErr.fails?'，下列 '+plan.wErr.fails.length+' 件沒寫成':'，其餘沒有寫入：'+esc(plan.wErr.msg))+'。按「繼續寫入」只重寫沒寫成的；已寫入的部分可按「復原上一步」退回。</p>'+(plan.wErr.fails?'<ul>'+plan.wErr.fails.map(function(f){ return '<li>'+esc(f.title||'（無標題）')+'｜'+esc(f.code==='desc_too_long'?'說明太長，請到它的對話精簡':f.code==='tool_error'&&/Internal error/.test(f.msg)?'Google 日曆內部錯誤（可能是說明太長）':f.code+'｜'+f.msg)+'</li>'; }).join('')+'</ul>':'')+((plan.wErr.noLine||[]).length?'<p class="pnote">說明已滿、照改時間但沒記調整行：'+plan.wErr.noLine.map(function(t){return '「'+esc(t)+'」'}).join('、')+'</p>':'')+'</div>':'')+'<div class="td-rest"><b>3. 寫入：確認後一次寫入日曆</b>'+(PO.done?'<p class="pnote">第一批已寫成的 '+PO.done+' 筆不再列出。</p>':'')+'<h4>今天<span>'+n+' 件要寫入時段</span></h4>'+(rows.join('')||'<p class="pnote">今天沒有要改的時段。</p>')+(wr.length?'<h4>改到其他天<span>'+wr.length+' 件</span></h4>'+wr.join(''):'')
    +'</div>'; } /* v1.69：寫入獨立一步，只看預覽與按寫入 */
function writeLog(day,R,T,L){ var S=function(o){ return o.to.allday?md(o.to.date)+' 全天':hm(o.to.s)+'–'+hm(o.to.e); }, t=[], m=[]; T.forEach(function(o){ if(o.to.date===day.date&&!o.to.allday)t.push({id:o.id,t:S(o),n:o.ev.summary}); else m.push({id:o.id,n:o.ev.summary,t:md(o.ev.date)+' → '+md(o.to.date)+' 週'+SM.wdName(o.to.date)}); }); L.forEach(function(r){ var to=r.date==='tdall'?day.date:r.date; m.push({id:r.e.id,n:r.e.summary,t:md(r.e.date)+' → '+(r.date==='tdall'?'今天（不定時）':md(to)+' 週'+SM.wdName(to))}); }); return {at:SM.nowTaipei().slice(11,16),today:t,moved:m,fixed:R.fixed.map(function(e){return e.summary})}; }
/* ===== v2.35 規格【八】第 1 條 (11)：歸檔到「已結案」日曆（整日規劃全部寫入成功後自動跑；另有一次性大掃除面板，做完下一版移除） ===== */
var ARC_CAL=S.cal.archive.id, ARC_SKIP_KEY='tools-schedule-arcskip-v1', arcBusy=false;
function arcCals(){ return SM.CALS.filter(function(c){ return !c.ro; }); } /* 公司、個人、品牌（v2.65：小孩日曆唯讀，不歸檔） */
function arcSkipGet(){ try{ var o=JSON.parse(localStorage.getItem(ARC_SKIP_KEY)||'{}')||{}, c=Date.now()-30*864e5, n={}; Object.keys(o).forEach(function(k){ if(o[k]>c)n[k]=o[k]; }); return n; }catch(_){ return {}; } }
function arcSkipAdd(id){ try{ var o=arcSkipGet(); o[id]=Date.now(); localStorage.setItem(ARC_SKIP_KEY,JSON.stringify(o)); }catch(_){} }
function arcPlain(d){ return String(d||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'); }
function arcLastDay(raw){ var s=raw.start||{}, en=raw.end||{}; if(s.date){ var ed=en.date?String(en.date).slice(0,10):SM.addDays(String(s.date).slice(0,10),1); return SM.addDays(ed,-1); } if(en.dateTime)return SM.nowTaipei(new Date(Date.parse(en.dateTime)-1)).slice(0,10); return ''; }
function arcReviewed(desc){ /* 同 case-close 第二節：最後一行「待回對話覆核」之後要有「已覆核」；沒有待覆核行也算 */ var ls=arcPlain(desc).split('\n'), p=-1, r=-1; ls.forEach(function(l,i){ if(/待回對話覆核/.test(l))p=i; if(/已覆核/.test(l))r=i; }); return p<0||r>p; }
function arcSelfDone(desc){ var t=arcPlain(desc), re=/(?:^|\n)[ \t]*\d{4}-\d{2}-\d{2}[ \t]+\d{1,2}:\d{2}[ \t]*行程管理器(標記完成|取消標記)/g, m, last=''; while((m=re.exec(t)))last=m[1]; return last==='標記完成'; }
function arcLeaveDay(title,raw){ var m=frzStrip(title).match(/(\d{1,2})\/(\d{1,2})(?:-\d+)?\s*$/); /* v2.71：同日第二段起標題加 -2、-3 */ if(!m)return ''; var base=SM.eventDate(raw).date||SM.nowTaipei().slice(0,10), y=+base.slice(0,4), d=y+'-'+pad2(+m[1])+'-'+pad2(+m[2]); if(d<SM.addDays(base,-180))d=(y+1)+d.slice(4); return d; }
function pad2(n){ return String(n).padStart(2,'0'); }
/* 回傳 a／b／c 或空字串；cal 為 SM.CALS 的一筆 */
function arcKind(raw,cal,today){
  if(!raw||cal.ro)return '';
  var ld=arcLastDay(raw); if(!ld||ld>=today)return '';
  if(raw.recurringEventId||raw.recurrence)return '';
  if((raw.attendees||[]).some(function(a){ return !a.self&&!a.resource&&a.email!==SM.S.selfEmail; }))return '';
  if(raw.organizer&&raw.organizer.self===false&&raw.organizer.email!==cal.id)return '';
  var e=SM.parseEvent(raw,cal,false); if(!e)return '';
  if(e.isUzLog||e.liveEv||e.isStarRem||e.isStarDup||e.isPxRem)return '';
  if(cal.role==='kid'&&e.skip)return ''; /* 星數紀錄 M+／N+、S-、免登、B+、剩餘 */
  if(/^\s*週用量｜/.test(e.summary)||/^\s*(?:✓\s*)?進行中[：:]/.test(e.summary))return '';
  if(e.kind==='claude'){
    var visit=e.isRev||(e.v2&&!e.v2rem&&!e.fork&&!e.liveEv); if(visit)return (e.check&&e.v2&&!e.v2rem&&!e.fork&&!e.liveEv)?'d':''; /* v2.62 規格 v2.92 (d)：打勾的傳接球舊棒＝標題「✓ 」、不是「✓ 開：」、說明有一行以 ③ 開頭；舊格式回訪不搬 */
    if(e.fork){ if(e.lvFork){ if(e.lvSent){ var lvd=arcLeaveDay(e.title,raw); return lvd&&lvd<today?'b':''; } return ''; } return e.check?'e':''; } /* v2.62 (e)：已打勾的「開：」事件；「開：請假」只照 (b) */
    return (e.check&&arcReviewed(raw.description))?'a':''; }
  if(e.check&&!e.oldRev&&!e.legacy&&arcSelfDone(raw.description))return 'c';
  return '';
}
var ARC_KN={a:'已覆核提醒',b:'已送出請假',c:'自建完成',d:'傳接球舊棒',e:'已結「開：」'}, ARC_UZ_KEY='tools-schedule-arcuz-v1';
function arcUzSet(ok,why){ try{ localStorage.setItem(ARC_UZ_KEY,JSON.stringify({day:SM.nowTaipei().slice(0,10),ok:ok===true,why:why||'',at:Date.now()})); }catch(_){} } /* v3.05 M15：每次規劃送出時重記（本次），不沿用當天稍早的成功；why＝沒寫的原因 */
function arcUzWhy(){ try{ var o=JSON.parse(localStorage.getItem(ARC_UZ_KEY)||'null'); return o&&o.why==='same'?'週用量和上一筆相同、這次沒有另記':'本次規劃的週用量沒有寫入'; }catch(_){ return '本次規劃的週用量沒有寫入'; } } /* v2.62 規格 v2.92：記下今天整日規劃的週用量行寫入成功與否 */
function arcUzOk(today){ try{ var o=JSON.parse(localStorage.getItem(ARC_UZ_KEY)||'null'); return !!o&&o.day===today&&o.ok===true; }catch(_){ return false; } }
function arcCollect(from,to,evsByCal){ var today=SM.nowTaipei().slice(0,10), sk=arcSkipGet(), out=[], skipped=0; arcCals().forEach(function(c){ (evsByCal[c.role]||[]).forEach(function(raw){ var ld=arcLastDay(raw); if(!ld||ld<from||ld>to)return; var k=arcKind(raw,c,today); if(!k)return; if(sk[raw.id]){ skipped++; return; } out.push({raw:raw,cal:c,kind:k,last:ld}); }); }); out.sort(function(x,y){ return x.last<y.last?-1:x.last>y.last?1:0; }); return {list:out,skipped:skipped}; }
function arcSame(src,cp,line){ var n=function(s){ return arcPlain(s).replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n+$/,'').trim(); };
  if((cp.summary||'')!==(src.summary||''))return '標題不一致';
  var ss=src.start||{}, cs=cp.start||{}, se=src.end||{}, ce=cp.end||{};
  if(ss.date){ if(String(cs.date||'').slice(0,10)!==String(ss.date).slice(0,10)||String(ce.date||'').slice(0,10)!==String(se.date||'').slice(0,10))return '日期不一致'; }
  else if(Date.parse(cs.dateTime)!==Date.parse(ss.dateTime)||Date.parse(ce.dateTime)!==Date.parse(se.dateTime))return '時間不一致';
  var cd=n(cp.description), sd=n(src.description), tail=n(line); if(cd.slice(-tail.length)!==tail)return '歸檔行不一致'; var cdb=cd.slice(0,cd.length-tail.length).replace(/[ \t]+\n/g,'\n').replace(/\n+$/,'').trim(); if(cdb!==sd)return '說明不一致'; /* v2.63：cd 已轉過純文字，不再套一次 arcPlain（原本把 &lt;…&gt; 還原後又當成標籤刪掉，說明含 &lt;&gt; 的事件一律判不一致） */
  return ''; }
async function arcOne(it){ /* 逐筆：重讀 → 建複本 → 讀回比對 → 刪原事件 */
  var c=it.cal, id=it.raw.id, title=(it.raw.summary||'').slice(0,40), g;
  try{ g=await api.get(c.id,id); }catch(x){ logErr('歸檔','歸檔失敗：'+title+'｜重讀失敗：'+errText(x)); return {st:'fail',why:'重讀失敗：'+errText(x)}; } /* v3.05 L12：重讀失敗記最近錯誤，不記 30 天跳過，下次照試 */
  if(!g||g.status==='cancelled')return {st:'gone',why:'已刪除'};
  var today=SM.nowTaipei().slice(0,10); if(!arcKind(g,c,today))return {st:'stay',why:'重讀後已不符歸檔條件'}; /* v3.05 交M3：重讀後已不符不算歸檔、不從畫面拿掉 */
  var day=SM.nowTaipei().slice(0,10), line='歸檔｜原日曆：'+c.name+'｜原 id：'+id+'｜'+day, d0=g.description||'', sep=/<br\s*\/?>|<\/p>|<\/div>/i.test(d0)?'<br>':'\n', inp={calendarId:ARC_CAL,summary:g.summary||'',description:(d0?d0+sep:'')+line,useDefaultReminders:false,notificationLevel:'NONE'};
  if(g.location)inp.location=g.location; if(g.transparency==='transparent')inp.availability='AVAILABILITY_FREE'; if(g.colorId)inp.colorId=g.colorId;
  if(g.start&&g.start.date){ inp.allDay=true; inp.startTime=String(g.start.date).slice(0,10)+'T00:00:00Z'; inp.endTime=String((g.end&&g.end.date)||SM.addDays(String(g.start.date).slice(0,10),1)).slice(0,10)+'T00:00:00Z'; }
  else { inp.startTime=g.start.dateTime; inp.endTime=g.end.dateTime; inp.timeZone=g.start.timeZone||'Asia/Taipei'; }
  var cp; try{ cp=await api.create(inp); }catch(x){ if(!(x&&x.retryable)&&!isRate(x))arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜建複本失敗：'+errText(x)); return {st:'fail',why:'建複本失敗'}; } /* v3.05 L12：一時失敗（可重試、頻率限制）不記 30 天跳過 */
  var nid=cp&&(cp.id||(cp.event&&cp.event.id)); if(!nid){ arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜建複本沒有回傳 id，原事件未刪'); return {st:'fail',why:'建複本沒有回傳 id'}; }
  var back; try{ back=await api.get(ARC_CAL,nid); }catch(x){ var dz=await arcDropCopy(nid); logErr('歸檔','歸檔失敗：'+title+'｜讀回複本失敗，原事件未刪'+dz); return {st:'fail',why:'讀回複本失敗'+dz}; } /* v3.05 交M2：讀回失敗先刪複本，下次再試 */
  var bad=arcSame(g,back||{},line); if(bad){ var dz2=await arcDropCopy(nid); if(!dz2)arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜'+bad+'，原事件未刪'+dz2); return {st:'fail',why:bad+'，原事件未刪'+dz2}; } /* v3.05 交M2：比對不一致時刪掉剛建的複本；複本刪不掉才記 30 天跳過，避免同一個原 id 有兩筆複本 */
  try{ await api.del({calendarId:c.id,eventId:id,notificationLevel:'NONE'}); }catch(x){ arcSkipAdd(id); logErr('歸檔','歸檔失敗：'+title+'｜刪原事件失敗，兩筆都留'); return {st:'fail',why:'刪原事件失敗，兩筆都留'}; }
  try{ wroteMark([{calId:c.id,id:id,removed:true}]); }catch(_){}
  return {st:'ok'}; }
async function arcDropCopy(nid){ try{ await api.del({calendarId:ARC_CAL,eventId:nid,notificationLevel:'NONE'}); return '，複本已刪'; }catch(x){ return '，複本刪除失敗（已結案日曆以原 id 搜得到，請手動刪）'; } } /* v3.05 交M2 */
function arcDrop(ids){ if(!state||!state.events)return; Object.keys(state.events).forEach(function(k){ state.events[k]=(state.events[k]||[]).filter(function(ev){ return ids.indexOf(ev.id)<0; }); }); try{ save(); }catch(_){} }
async function arcRunList(list){ var ok=[], fail=[], gone=[], stay=[]; arcBusy=true; writing=true; lock(true);
  try{ for(var i=0;i<list.length;i++){ var r=await arcOne(list[i]); if(r.st==='ok')ok.push(list[i].raw.id); else if(r.st==='fail')fail.push({id:list[i].raw.id,why:r.why}); else if(r.st==='gone')gone.push(list[i].raw.id); else stay.push(list[i].raw.id); } } /* v3.05 交M3：已刪除的只從畫面拿掉、不算歸檔；不符條件的留著 */
  finally{ arcBusy=false; writing=false; lock(false); }
  arcDrop(ok.concat(gone)); return {ok:ok,fail:fail,gone:gone,stay:stay}; }
/* 整日規劃全部寫入成功後呼叫；失敗不擋規劃排程，不列入復原上一步 */
async function arcAuto(skipN){ try{ var sk=skipN?'；排法有 '+skipN+' 件沒寫成，見寫入步驟':''; /* v2.87 */ if(arcBusy||!state||!state.events)return; var today=SM.nowTaipei().slice(0,10); if(state.today!==today)return; var C=arcCollect(SM.addDays(today,-7),SM.addDays(today,-1),state.events), held=0, heldWhy=arcUzWhy();
    if(!arcUzOk(today)){ var L=C.list.filter(function(x){ return x.kind!=='d'&&x.kind!=='e'; }); held=C.list.length-L.length; C.list=L; if(held)logErr('歸檔',heldWhy+'，傳接球舊棒與已結「開：」'+held+' 件留到下次'); } /* v2.62 規格 v2.92：避免搬走開始行讓下一筆紀錄少算棒數 */
    if(!C.list.length){ if(held)setTimeout(function(){ hint(heldWhy+'，'+held+' 件舊棒與「開：」留到下次歸檔'); },4200); return; }
    var r=await arcRunList(C.list), n=r.ok.length, ex=(r.gone.length||r.stay.length)?'；另 '+(r.gone.length+r.stay.length)+' 件重讀後已刪除或不符條件，沒有搬':''; render(); if(n>0||r.fail.length||held||ex)setTimeout(function(){ hint('已歸檔 '+n+' 件到「已結案」'+(r.fail.length?'，失敗 '+r.fail.length+' 件，見最近錯誤':'')+ex+(held?'；'+heldWhy+'，'+held+' 件舊棒與「開：」留到下次':'')+sk); },4200); } /* v3.05 交M3：件數只算真的搬走的 */
  catch(x){ logErr('歸檔','歸檔中斷：'+errText(x)); } }
/* v2.64 規格 v2.93：一次性大掃除已於 2026-11-17 清完，面板移除 */

function writeDone(P){ P.restDone=true; P.finished=true; P.written=true; P.view=null; P.wErr=null; P.wNew=null; delete P.wTgt; delete P.wRs; if(P.wlogP){ P.wlog=P.wlogP; P.wlog.at=SM.nowTaipei().slice(11,16); delete P.wlogP; } pcSave(P); }
async function applyRest(){ var day=model.days[sel]; if(!plan||!plan.todayDone)return; var P=plan, R=restRows(day), ack=P.ackIds||[], nw=R.must.filter(function(r){return ack.indexOf(r.e.id)<0}), miss=R.must.filter(function(r){return !r.date}), back=restBackRows(R), cont=wCont(); /* v2.07 規格【十三】第 9 條 (2)：依當下時間再比對一次；來源只有起始待安排，問過之後才出現的不擋；v3.02：繼續寫入不再比對（第一批已比對過） */
  if(!cont&&(nw.length||miss.length||back.length)){ P.wNew=nw.map(function(r){return r.e.summary}); P.view=3; pcSave(P); render(); hint(nw.length?'有 '+nw.length+' 件新的事要確認，日曆沒有寫入':'還有事沒選日期，日曆沒有寫入'); return planTop(); }
  P.wNew=null; var PO=pendOps(day,R), L=cont?PO.L:PO.L0, T=cont?PO.T:PO.T0, wIds=P.wIds||[], ops=PO.ops, lg=writeLog(day,R,T,L); if(!cont){ P.wTgt={}; PO.T0.forEach(function(o){ P.wTgt[o.id]={to:o.to,t:1}; }); restOps(PO.L0).forEach(function(o,i){ P.wTgt[o.id]={to:o.to,td:PO.L0[i].date==='tdall'?1:0}; }); P.wRs=JSON.parse(JSON.stringify(P.rsel||{})); } /* v3.02 規格【十三】第 10 條：第一批寫入前存下每件的目標，繼續寫入照這份寫 */ /* v2.99：ops 另排除日曆上已是目標狀態的；紀錄照舊用完整排法 */ /* v2.87 規格【十三】第 10 條：繼續寫入只寫還沒寫成的（已寫的依 id 排除，時刻依現在重算也不重寫） */ if(P.wlogP){ ['today','moved'].forEach(function(k){ lg[k].forEach(function(x){ P.wlogP[k]=P.wlogP[k].filter(function(y){return y.id!==x.id}); P.wlogP[k].push(x); }); }); P.wlogP.fixed=lg.fixed; } else P.wlogP=lg;
  if(!ops.length){ writeDone(P); render(); if(P.date===model.today)arcAuto(); return planTop(); }
  undoMerge=!!P.wErr; var nl0=(P.wErr&&P.wErr.noLine)||[]; P.wErr=null; pcSave(P); var r=await commit(ops,'寫入'+(day.date===model.today?'今天':md(day.date))+'的排法 '+PO.T.length+' 件'+(PO.L.length?'、改天 '+PO.L.length+' 件':''),null,false,null,{skip:true}); undoMerge=false;
  if(r){ P.wIds=wIds.concat(r.doneIds||[]); }
  if(r&&!r.err){ writeDone(P); delete P.wIds; if(nl0.concat(r.noLine||[]).length)hint('已寫入；說明已滿、沒記調整行：'+nl0.concat(r.noLine).map(function(t){return '「'+t+'」'}).join('、')); }
  else if(r){ P.wErr={n:P.wIds.length,t:P.wIds.length+(r.failed||[]).length||r.total,msg:r.msg,fails:(r.failed||[]).map(function(f){return {title:f.title,code:f.code,msg:f.msg}}),noLine:nl0.concat(r.noLine||[])}; if(!(r.failed||[]).length)P.wErr.fails=null; P.view=4; pcSave(P); }
  render(); planTop(); if(r&&(!r.err||(r.failed||[]).length&&r.doneIds&&r.doneIds.length)&&P.date===model.today)arcAuto(r.err?(r.failed||[]).length:0); /* v2.87 規格【八】第 1 條 (11)：有跳過也照歸檔，浮動訊息註明 */
  if(r&&!r.err&&P.date===model.today){ try{ var eI={}; (P.items||[]).forEach(function(p){ if(p.early)eI[p.id]=1; }); var pulled=(P.tday||[]).map(function(t){return t.id}).filter(function(id){ return eI[id]; });  }catch(x){ logErr('用量超出',errText(x)); } } } /* v2.79 規格【十七】第 2 條 (3)：寫入後再算；v2.07 規格【十三】第 10 條：全部寫入成功才標已寫入；失敗可接續 */
/* v3.86 規格 v4.28【十三】第 9 條 (10)：「請 Claude 再看一次」已刪（askRest、restBusy、restReady、restAskBtn、restMsg）；改期日由頁面照第 9 條 (3) 預選 */
function rselSig(){ var o=(plan&&plan.rsel)||{}; return JSON.stringify(Object.keys(o).sort().map(function(k){return [k,o[k]]})); }
function restBack(){ var day=model.days[sel]; if(!plan)return; var R=restRows(day), T=restBackRows(R); if(!T.length||R.must.some(function(r){return !r.date}))return; var ex={}; T.forEach(function(r){ ex[r.e.id]={kind:'add'}; if(plan.rsel)delete plan.rsel[r.e.id]; }); sendR2(ex); } /* v1.64：排回今天＝下一輪重排，這幾件要排進今天；什麼都還沒寫入 */
function planTop(){ setTimeout(function(){ var s=document.querySelector('section.plan:not(.pre)'); if(!s)return; try{ s.scrollIntoView({block:'start',behavior:'smooth'}); }catch(_){ try{ s.scrollIntoView(); }catch(__){} } s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); },80); } /* v1.62：送出、重排、排回今天之後把畫面帶回排法開頭並閃一下 */
function restOps(list){ return list.map(function(x){ var e=x.e, k=e.allday?'all':SM.column(e,true), to=x.date==='tdall'?{allday:true,date:model.days[sel].date}:(e.allday||k==='am'||k==='pm')?{allday:true,date:x.date}:{allday:false,date:x.date,s:e.s,e:e.e}; return {type:'time',calId:e.calId,id:e.id,ev:e,to:to}; }); }
function rchgSet(p){ p.rchg={}; Object.keys(p.rsel||{}).forEach(function(k){p.rchg[k]=1}); } /* v2.10 第 9 條 (6)：離開這一步或下一輪才移到「你改過的」 */
function goStep(k){ plan.leave=null; rchgSet(plan); if(k>=3&&!plan.todayDone&&!plan.written){ if(reqN()){ plan.leave=k; pcSave(plan); render(); return planTop(); } plan.todayDone=true; plan.restOpen=true; } plan.view=k===Math.min(tdayStep(),4)?null:k; pcSave(plan); render(); planTop(); } /* v1.69：點到其他事或寫入＝定案今天；有沒送出的調整先問 */
function applyToday(){ var day=model.days[sel]; if(!plan||plan.date!==day.date)return; plan.todayDone=true; plan.written=false; plan.restOpen=true; plan.view=null; pcSave(plan); render(); planTop(); } /* v1.64：定案不寫入，到第 4 步一次寫入 */
function planHtml(day){ if(!plan||plan.date!==day.date)return '';
  var groups={}, order=[], IR={'高':0,'中':1,'低':2};
  plan.items.forEach(function(p,i){ var e=EVX[p.id]; if(!e)return; var k=(e.overdue&&!e.openNow)?'a':(e.openNow||e.date===day.date)?'b':'c'+e.date; p._g=k;
    if(!groups[k]){ groups[k]={label:k==='a'?'逾期':k==='b'?(day.date===model.today?'今天 ':'')+md(day.date)+' 週'+SM.wdName(day.date):md(e.date)+' 週'+SM.wdName(e.date),items:[]}; order.push(k); } groups[k].items.push(i); });
  order.sort();
  function sugSlot(p){ var o=p.opts[p.def]; return o&&o.sug&&o.act==='slot'; }
  var n=planN();
  var html=order.map(function(k){ var g=groups[k];
    g.items.sort(function(a,b){ var pa=plan.items[a], pb=plan.items[b], ea=EVX[pa.id], eb=EVX[pb.id]; return (sugSlot(pb)-sugSlot(pa))||(!!pb.opts[pb.def].sug-!!pa.opts[pa.def].sug)||(IR[ea.rule.imp]-IR[eb.rule.imp])||ea.summary.localeCompare(eb.summary); });
    var ns=g.items.filter(function(i){return sugSlot(plan.items[i])}).length, nsg=g.items.filter(function(i){var o=plan.items[i].opts[plan.items[i].def];return o&&o.sug}).length, on=g.items.filter(function(i){return plan.items[i].on}).length;
    var open=pgOpen[k]!=null?pgOpen[k]:(plan.tday&&plan.tday.length?false:(k==='b'||ns>0)); /* v1.48：有這天的排法時分組預設收合 */
    return '<details class="pgrp" data-pg="'+k+'"'+(open?' open':'')+'><summary><b>'+esc(g.label)+'</b><span>'+g.items.length+' 件</span>'+(ns?'<span class="pg-s">建議排'+(day.date===model.today?'今天':'這天')+' '+ns+'</span>':'')+(nsg>ns?'<span class="pg-m">其他建議 '+(nsg-ns)+'</span>':'')+'<span class="pg-on" data-pgn="'+k+'">'+(on?'已勾 '+on:'')+'</span></summary>'+g.items.map(function(i){ var p=plan.items[i], e=EVX[p.id], o=p.opts[p.pick]||p.opts[0];
      var st=p.early?'<span class="early">'+(p.extra?'原 ':'可提前｜原 ')+md(e.date)+'</span>':e.stale?'<span class="late">逾時 '+e.endTime+'</span>':e.openNow?'<span class="early">可開</span>':e.overdue?'<span class="late">逾期 '+md(e.date)+'</span>':'';
      var mins=Math.round((e.allday?(e.est!=null?e.est:e.rule.est[0]):e.dur/60)*60);
      var chips=p.opts.map(function(x,j){ return '<label class="chip'+(x.sug?' sug':'')+'"><input type="radio" name="pk'+i+'" data-pk="'+i+'" value="'+j+'"'+(j===p.pick?' checked':'')+'>'+esc(optLabel(x,day,p.early))+(x.sug&&x.act!=='keep'?'<em>建議</em>':'')+'</label>'; }).join('');
      return '<div class="pi'+(o.act==='keep'?' keep':'')+(p.on?' on':'')+(p.on&&p.pick!==p.def?' changed':'')+'" data-pi="'+i+'"><div class="pi-h">'+st+'<span class="imp i'+IMPK[e.rule.imp]+'">'+e.rule.imp+'</span><span>'+esc(dsum(e))+'</span><span class="est">'+dur(mins)+'｜'+esc(e.cal)+'</span></div>'
        +'<div class="pi-o" role="radiogroup" aria-label="'+esc(e.title)+' 的安排">'+chips+'</div>'
        +'<p class="pi-r"'+(o.reason?'':' hidden')+'><b>理由</b>　<span>'+esc(o.reason||'')+'</span></p>'+(p.how?'<p class="pi-how"><b>做法</b>　'+esc(p.how)+'</p>':'')+'</div>'; }).join('')+'</details>'; }).join('');
  var nAll=plan.items.length;
  var acts='<button type="button" class="btn primary" data-w data-apply="1"'+(n?'':' disabled data-off="1"')+'>'+applyTxt(n)+'</button>'+(plan.cached?'<button type="button" class="btn" data-w data-replan="1" title="可先修改今天的方向">再排一版</button>':'')+'';
  if(plan.tday){ /* v1.52：照 本人 的流程分步：①Claude 排 ②你調整、請它重排 ③確認今天 ④其餘去哪裡；逐件分組收進「進階」 */
    var rqn=reqN(), st=tdayStep(), V=tdayView();
    var steps=['今日排程','其餘改期','寫入'].map(function(t,k){ var v=k+2, dn=v<st, c=(dn?' done':'')+(v===V?' cur':''); return '<li class="'+c.trim()+'"><button type="button" class="stp" data-step="'+v+'"'+(v===V?' aria-current="step"':'')+'>'+(dn?'✓ ':(k+1)+'. ')+t+'</button></li>'; }).join(''); /* v1.63：步驟可點，只換畫面不清除內容 */
    var hint=plan.written?(V===4?'今天與改天的事都已寫入日曆，再按一次「規劃排程」收起。':'已寫入日曆，這裡只供查看。'):V===1?'這是本輪的草稿；要修改請點「修改」。':V===2?(plan.todayDone?'今天已定案，尚未寫入。要修改請用「調整…」再按「依此重排」；確認無誤請到「其餘改期」。':rqn?'你有 '+rqn+' 項調整尚未重排：按「依此重排」由頁面重算。':'請檢視時間表與每列的理由；要修改請用各件的「調整…」，再按「依此重排」；確認後點「2. 其餘改期」，即定案今天，尚未寫入日曆。'):V===3?'今天已定案。請確認其他事排到哪天（已先選定），也可選「今天（不定時）」或「今天（排時段）」；完成後到「寫入」。':'最後確認：按「寫入日曆」後，今天與改期的事才會一次寫入。';
    return '<section class="plan"><header><h2>規劃排程：'+(day.date===model.today?'今天':md(day.date))+'的排法</h2><span class="cs">'+(plan.round>1?'第 '+plan.round+' 輪｜':'')+(plan.written?'已寫入日曆':'<b class="neg">還沒寫入日曆</b>')+'</span><span class="hacts">'+stepActs(day,V)+'<button type="button" class="btn" data-w data-replan="1" title="重新回答問題，從第 1 輪開始">從頭規劃</button></span></header>'
      +'<ol class="steps">'+steps+'</ol>'+(plan.leave?'<div class="td-leave" role="alert"><b>你有 '+rqn+' 項調整還沒重排</b><div class="pbtn"><button type="button" class="btn primary" data-w data-leave="re">先重排</button><button type="button" class="btn" data-w data-leave="drop">不要這些調整，直接往下</button><button type="button" class="btn" data-leave="x">取消</button></div></div>':'<p class="pnote stepnow">'+esc(hint)+'</p>')
      +(plan.cached&&plan.fresh&&!plan.written?'<p class="pnote warnline">之後新增了 '+plan.fresh+' 件待安排，沒在這份建議裡</p>':'')+(plan.dir?'<p class="pnote pdir">依你的方向：'+esc(plan.dir)+'</p>':'')+(plan.summary&&!plan.todayDone?'<p class="psum">'+esc(plan.summary)+'</p>':'')+(plan.uzOverN&&!plan.todayDone?'<p class="pnote warnline">用量超出：自動移走 '+plan.uzOverN+' 件</p>':'')+(plan.written?'':planNotes(day))
      +tdayHtml(day)
      +'</section>'; }
  return '<section class="plan"><header><h2>規劃排程的排法</h2><span class="cs">'+(plan.cached?'今天 '+esc(plan.at||'')+' 的建議（沒重新計算）｜':'')+'還沒寫入日曆</span><span class="hacts">'+acts+'</span></header>'+(plan.dir?'<p class="pnote pdir">依你的方向：'+esc(plan.dir)+'</p>':'')
    +(plan.cached&&plan.fresh?'<p class="pnote warnline">之後新增了 '+plan.fresh+' 件待安排不在這份排法裡（已列於下方，預設不動）；要一併排請按下方「再排一版」。</p>':'')
    +(plan.summary?'<p class="psum">'+esc(plan.summary)+'</p>':'')
    +tdayHtml(day)
    +'<p class="pnote">'+(plan.tday&&plan.tday.length?'調整用：':'')+'下面依原日期分組列出七天內全部 '+nAll+' 件待安排（逾期、'+(day.date===model.today?'今天':'這天')+'、之後每天）；這輪看過的 '+(plan.cand+plan.early)+' 件附理由，其餘預設不動。每件都可選這天尚未結束的時段；已排定時間的 '+plan.fixed+' 件不動。點選項即採用（建議的標「建議」），點「先不動」或「不提前」可取消；點卡片空白處可在建議與先不動之間切換。只有選定排法的才會寫入。</p><div class="pbtn psel"><button type="button" class="btn" data-pall="1">全部採用建議</button><button type="button" class="btn" data-pall="0">全不選</button></div>'
    +html+'<div class="pbtn">'+acts+'</div></section>'; }
document.addEventListener('toggle',function(ev){ var d=ev.target; if(d&&d.dataset&&d.dataset.addg)addGOpen[d.dataset.addg]=d.open; if(d&&d.dataset&&d.dataset.pg)pgOpen[d.dataset.pg]=d.open; if(d&&d.dataset&&d.dataset.dt)dtOpen=d.open; if(d&&d.dataset&&d.dataset.sf)sfOpen=d.open; if(d&&d.dataset&&d.dataset.addd&&plan&&plan.addOpen!==d.open){ plan.addOpen=d.open; pcSave(plan); } },true); /* v1.95：「其他待安排」開合以手動最後一次為準；沒動過才依有無勾選 */
function applyPlan(){ var day=model.days[sel]; if(!plan||plan.date!==day.date)return; var ops=[], bySlot={}, skipped=[];
  plan.items.forEach(function(p){ var o=p.opts[p.pick]; if(!p.on||!o||o.act==='keep')return; var e=EVX[p.id]; if(!e||!e.movable||e.finished)return;
    if(o.act==='slot'){ (bySlot[o.slot]=bySlot[o.slot]||[]).push(e); }
    else if(o.act==='move'&&o.date!==e.date){ var k=e.allday?'all':SM.column(e,true), to=(e.allday||k==='am'||k==='pm')?{allday:true,date:o.date}:{allday:false,date:o.date,s:e.s,e:e.e}; ops.push({type:'time',calId:e.calId,id:e.id,ev:e,to:to}); } });
  Object.keys(bySlot).forEach(function(k){ var sl=SM.slotOf(k,day.work,day.opt); if(!sl)return;
    var items=colOcc(day,k).filter(function(x){return (plan.skip||[]).indexOf(x.id)<0}).map(function(x){return {id:x.id,fixed:true,s:x.s,e:x.e,dur:x.dur}}).concat(bySlot[k].map(function(e){ return {id:e.id,fixed:false,s:-1,e:-1,dur:Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60)}; }));
    SM.planColumn(items,sl.w,startFor(day)).forEach(function(r){ var e=EVX[r.id]; if(r.over){ if(bySlot[k].indexOf(e)>=0)skipped.push(e.summary); return; } if(!r.same)ops.push({type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:r.s,e:r.e}}); }); }); /* v1.38：放不進時段的不寫，留在待安排（不再排到時段結尾之後） */
  plan=null; setStrip(false); if(!ops.length&&skipped.length){ note('<span class="err">時段已排滿，'+skipped.length+' 件排不下，都留在待安排</span>'); render(); return; } commit(ops,'套用規劃排程的排法',false,false,skipped.length?skipped.length+' 件因時段已滿排不下，留在待安排：'+skipped.slice(0,3).join('、')+(skipped.length>3?'…':''):''); }

/* ---- 操作 → 寫入批次 ---- */
/* v2.23 規格【十四】第 5 條：疊在…——開始＝對方開始（已開始取現在進位 5 分），時長＝本身或預計工時（沒填 30 分） */
function stackAt(e,x,day){ var nm=day.date===model.today?SM.ceil5(nowMin()):0, st=x.s<nm?nm:x.s, d=e.allday?(e.est!=null?Math.round(e.est*60):30):e.dur; return {s:st,e:Math.min(1440,st+d)}; }
function stackSel(e,day){ if(!e.movable||e.finished)return ''; var nm=day.date===model.today?nowMin():-1, base=cntList(day,e), tg=day.events.filter(function(x){ return x!==e&&!x.allday&&!x.overdue&&!x.stale&&!x.holiday&&!x.isLeave&&!x.noCount&&!x.finished&&x.date===day.date&&x.e>nm; }).sort(function(a,b){return a.s-b.s});
  var o=tg.map(function(x){ var p=stackAt(e,x,day), cc=SM.concur(base.concat([{s:p.s,e:p.e,cls:e.cls,id:e.id}]),true), bad=cc.viol.some(function(v){return v.s<p.e&&v.e>p.s}), n=base.filter(function(y){return y.s<p.e&&y.e>p.s}).length;
    if(bad&&e.cls!=='ovl')return ''; return '<option value="'+esc(x.id)+'"'+(bad?' disabled':'')+'>'+hm(x.s)+'–'+x.endTime+' '+esc(x.title)+(bad?'（這段已有 '+n+' 件）':(x.cls!=='ovl'&&e.cls!=='ovl')?'（建議獨立；疊上後這段只能再有 1 件獨立類）':'')+'</option>'; }).join('');
  return o?'<select class="mini" data-w data-stack="'+esc(e.id)+'" aria-label="疊在哪件事的同一時段：'+esc(e.title)+'"><option value="">疊在…</option>'+o+'</select>':''; }
function stackOn(id,tid){ var day=model.days[sel], e=EVX[id], x=EVX[tid]; if(!e||!x)return; var p=stackAt(e,x,day); commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:p.s,e:p.e}}],'疊在「'+x.title+'」（'+hm(p.s)+'–'+hm(p.e)+'）'); }
function colItems(day,k){ return day.events.filter(function(e){return !e.allday&&!e.overdue&&!e.stale&&SM.column(e,day.work,day.church)===k}); }
function occ(e){ return !((e.finished&&!e.keepCount)||(e.noCount&&!e.keepCount)); } /* v2.30 規格【五】第 6 條：不扣時間與已完成（沒選計入）不是障礙物 */
function colOcc(day,k){ return colItems(day,k).filter(occ); }
function startFor(day){ return day.date===model.today?SM.ceil5(nowMin()):0; }
function placeOps(day,k,orderIds,newcomer,append,ordered){ /* 依新順序重排該欄，回傳寫入批次；append＝只放入新事件、既有事件不動 */
  var slot=SM.slotOf(k,day.work,day.opt).w, past=day.date===model.today?SM.ceil5(nowMin()):-1;
  var items=orderIds.map(function(id){ var e=EVX[id];
    if(newcomer&&id===newcomer.id){ var d=Math.round((e.allday?(e.est!=null?e.est:SM.EST_GUESS):e.dur/60)*60); return {id:id,fixed:false,s:-1,e:-1,dur:d}; }
    if(append)return {id:id,fixed:true,s:e.s,e:e.e,dur:e.dur};
    return {id:id,fixed:!e.movable||e.finished||e.s<past||!!e.grp,s:e.s,e:e.e,dur:e.dur}; });
  var plan=SM.planColumn(items,slot,startFor(day),ordered);
  var over=plan.some(function(p){return p.over});
  return {ops:plan.filter(function(p){return !p.same}).map(function(p){ var e=EVX[p.id]; return {type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:false,date:day.date,s:p.s,e:p.e}}; }),over:over};
}
function mvOk(e){ return !!e&&e.movable&&!e.finished&&!e.grp; } /* v2.23：並行組整組當固定行程 */
function mvFull(day,k,nested){ var past=day.date===model.today?nowMin():-1; return colOcc(day,k).filter(function(e){return !nested[e.id]&&!(e.s<past)}).sort(function(a,b){return a.s-b.s||a.e-b.e}).map(function(e){return e.id}); } /* v1.58：上下移動看整欄（含固定行程） */
function moveWithin(id,dir){ /* v1.6：只和相鄰的可移動事件互換，從兩者較早的開始時間排，不再把整欄擠到時段起點；v1.58：相鄰是固定行程時跳到它的另一邊，後面的事順延 */
  var day=model.days[sel], e=EVX[id], k=SM.column(e,day.work,day.church), full=(view.mvf&&view.mvf[k])||[], fi=full.indexOf(id), nbF=EVX[full[fi+dir]];
  if(fi>=0&&nbF&&!mvOk(nbF)&&mvOk(e))return jumpFixed(day,k,full,fi,dir);
  var ord=view.mv[k]||[], i=ord.indexOf(id), j=i+dir;
  if(i<0||j<0||j>=ord.length){ note('<span class="st">'+(dir<0?'上面':'下面')+'沒有可互換的事件（固定行程、已完成或已結束的不動）</span>'); return; }
  var nb=EVX[ord[j]], a=dir<0?nb:e, b2=dir<0?e:nb, sl=SM.slotOf(k,day.work,day.opt);
  var r=SM.swapPair(colOcc(day,k),a,b2,sl.w,startFor(day));
  commit(r.filter(function(x){return !x.same}).map(function(x){ var ev=EVX[x.id]; return {type:'time',calId:ev.calId,id:ev.id,ev:ev,to:{allday:false,date:day.date,s:x.s,e:x.e}}; }),'和'+(dir<0?'上':'下')+'一件互換',r.some(function(x){return x.over})); }
function jumpFixed(day,k,full,i,dir){ var id=full[i], nb=EVX[full[i+dir]], arr=full.slice(); arr.splice(i,1); arr.splice(dir>0?i+1:i-1,0,id); var lo=Math.min(i,i+dir), sl=SM.slotOf(k,day.work,day.opt), prev=lo>0?EVX[full[lo-1]]:null, st=Math.max(startFor(day),prev?prev.e:sl.w[0]);
  if(dir<0)st=Math.max(st,nb.s-(EVX[id].e-EVX[id].s)); /* 往上跳：緊貼在固定行程之前 */
  var items=arr.map(function(x,n){ var ev=EVX[x]; return {id:x,fixed:n<lo||!mvOk(ev),s:ev.s,e:ev.e,dur:ev.e-ev.s}; }), r=SM.planColumn(items,sl.w,st,true);
  commit(r.filter(function(x){return !x.same}).map(function(x){ var ev=EVX[x.id]; return {type:'time',calId:ev.calId,id:ev.id,ev:ev,to:{allday:false,date:day.date,s:x.s,e:x.e}}; }),(dir>0?'移到「':'移到「')+nb.summary+(dir>0?'」之後':'」之前'),r.some(function(x){return x.over})); }
var TO_LBL='';
function moveTo(id,target,beforeId){ var day=model.days[sel], e=EVX[id];
  if(target==='all'){ if(e.allday&&!e.overdue)return; if(e.overdue){ moveDate(id,day.date); return; } commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:day.date}}],(function(l){ TO_LBL=''; return l||'移回待安排'; })(TO_LBL)); return; }
  var ids=colOcc(day,target).map(function(x){return x.id}).filter(function(x){return x!==id}); if(beforeId&&EVX[beforeId]&&EVX[beforeId].grp){ var gq=EVX[beforeId].grp; beforeId=ids.filter(function(x){return EVX[x]&&EVX[x].grp===gq})[0]||beforeId; } /* v2.23：拖到並行組內＝排在整組之前 */ var at=beforeId?ids.indexOf(beforeId):-1, append=at<0; if(at<0)at=ids.length; ids.splice(at,0,id);
  var r=placeOps(day,target,ids,{id:id},append); if(r.over){ fullNote(day,target,e); return; } commit(r.ops,(e.allday?'全天排到':'移到')+slotName(target,day.work)); } /* v1.38：排不下就不寫，說明要先清出空間 */
function fullNote(day,k,e){ var sl=SM.slotOf(k,day.work,day.opt), cap=SM.slotCap(day.events,sl,day.date,model.today,nowMin()), need=Math.round((e.allday||e.overdue||e.stale?(e.est!=null?e.est:SM.EST_GUESS)*60:e.dur));
  note('<span class="err">'+slotName(k,day.work)+'排不下「'+esc(e.title)+'」</span><span>'+slotName(k,day.work)+'剩 '+dur(Math.max(0,cap.left))+'，這件要 '+dur(need)+'；先把'+slotName(k,day.work)+'某件拖回待安排或改期後再拖入。未寫入日曆。</span>'); render(); }
function moveDate(id,date){ var e=EVX[id], day=model.days[sel]; if(!date)return; if(date===e.date){ hint('這件已經排在 '+md(date)+' 週'+SM.wdName(date)+'，沒有改動'+(e.openNow?'；「可開」的事日期在今天或以前時都列在今天的待安排':'')); render(); return; } /* v3.17：選到事件原本的日期不再無聲無息（維修行程管理器 11/30-5） */
  /* 工作日上班時段（上午、下午）的定時事件換日改回全天（還沒細排）；其餘時段保留時刻；比照 session-start 第四條 */
  var k=e.allday?'all':SM.column(e,e.overdue?true:day.work,e.overdue?false:day.church), inWork=(e.overdue||day.work)&&(k==='am'||k==='pm');
  var to=e.allday?{allday:true,date:date}:inWork?{allday:true,date:date}:{allday:false,date:date,s:e.s,e:e.e};
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:to}],'改日期到 '+md(date)+(to.allday&&!e.allday?'（移回待安排）':'')); }
function setEstimate(id,v){ var e=EVX[id]; commit([{type:'est',calId:e.calId,id:e.id,ev:e,est:parseFloat(v)}],'預計工時 '+dur(parseFloat(v)*60)); }
function tick(id,want){ var e=EVX[id]; commit([{type:want?'tick':'untick',calId:e.calId,id:e.id,ev:e,review:e.kind==='claude'||!!e.src}],want?'標記完成':'取消標記'); }
function stampNote(t){ return '行程管理器建立（'+SM.nowTaipei()+'）：'+t; }
/* 起床時間：只排今天以後。早於 HH:MM 就在前一晚建「設鬧鐘」行動提醒（個人日曆，睡前一小時之前 15 分鐘，跳通知）；改回 HH:MM 以後就刪掉 */
/* v3.27 規格【三】第 2 條 (5)：改睡覺時間；隔天有設鬧鐘提醒時刪舊建新 */
function sleepWhat(d,v){ var al=alarmFor(SM.addDays(d,1))[0]; if(!al)return '只存這台裝置'; var st=v-75; if(d===model.today)st=Math.max(st,SM.ceil5(nowMin())+5); return '刪個人日曆「'+(al.summary||al.title||'設鬧鐘')+'」、前晚改建 '+hm(st)+' 的設鬧鐘提醒'; }
function slpGet(d){ var o=slpAll(); return Object.prototype.hasOwnProperty.call(o,d)?+o[d]:null; }
function setSleep(d,v){ var dy=(model.days||[]).filter(function(x){return x.date===d})[0], rule=dy?dy.opt.sleepRule:SM.sleepFor(d,ALL.filter(function(e){return e.date===SM.addDays(d,1)})); var nx=SM.addDays(d,1), al=alarmFor(nx)[0];
  if(al&&al.alarmFor){ var ops=wakeOps(nx,al.alarmFor.time,v); if(ops.length){ var pv=slpGet(d); return commit(ops,'睡覺 '+md(d)+' '+hm(v)).then(function(r){ if(!r||r.err)return; slpSet(d,v,rule); if(undo)undo.loc={k:'sleep',date:d,prev:pv,rule:rule}; render(); }); } } /* v3.28 規格【三】第 2 條 (5)：設鬧鐘提醒寫成功才存這台裝置；記下舊值，復原時一起還原 */
  slpSet(d,v,rule); render(); }
function dropWake(d){ delete wakes[d]; try{ localStorage.setItem(WAKE_KEY,JSON.stringify(wakes)); }catch(e){} }
function setWake(d,v){ var pw=wakes[d]!=null?+wakes[d]:null, prev=SM.addDays(d,-1), ops=[];
  alarmFor(d).forEach(function(a){ ops.push({type:'delete',calId:a.calId,id:a.id,ev:a}); });
  if(v<RT.wake){ var nx=ALL.filter(function(e){return e.date===d}), sl=sleepAt(prev,nx), st=sl-75; if(prev===model.today)st=Math.max(st,SM.ceil5(nowMin())+5);
    ops.push({type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:'設鬧鐘 '+hm(v)+'（'+md(d)+' 早起）',description:stampNote(md(d)+' 晨間要 '+hm(v)+' 起床，睡前設好鬧鐘'),allday:false,date:prev,s:st,e:st+15,popup0:true}}); }
  if(ops.length)return commit(ops,'起床 '+md(d)+' '+hm(v)).then(function(r){ if(!r||r.err)return; keepWake(d,v); if(undo)undo.loc={k:'wake',date:d,prev:pw}; render(); }); /* v3.28 規格【三】第 2 條 (4)：設鬧鐘提醒寫成功才存這台裝置；復原時一起還原 */
  keepWake(d,v); render(); }
function addNoOp(){ var day=model.days[sel]; commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:SM.NOOP_T,description:stampNote('這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+' Meeting，下午從 '+hm(SM.PM[0])+' 起算'),allday:true,date:day.date,free:true}}],'這'+'週'+'日一二三四五六'[RT.op.wd]+SM.NOOP_T+' '+md(day.date)); }
function addNoChurch(){ var day=model.days[sel]; commit([{type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:SM.NOCHURCH_T,description:stampNote('這週'+'日一二三四五六'[RT.churchWd]+SM.NOCHURCH_T+'，'+hm(RT.church[0])+'–'+hm(RT.church[1])+' 可排事'),allday:true,date:day.date,free:true}}],'這週'+'日一二三四五六'[RT.churchWd]+SM.NOCHURCH_T+' '+md(day.date)); }
/* v1.41 午休加班換提前下班：同一週（週一到週日）累計，午休加班 N 分＝公司日曆 HH:MM 起的定時紀錄；提前下班＝下午結尾往前 N 分，比照請假扣下午 */
var OFFD={}, OVD={};
function weekOp(date){ var mon=weekOf(date)[0]; if(!SM.isWorkday(mon,OFFD,OVD))return 0; return ALL.some(function(e){return e.isNoOp&&e.date===mon})?0:30; } /* v1.57：當週週一是工作日且沒標「不開 OP」＝OP 佔掉 30 分午休，本週可換提前下班 30 分 */
function weekOf(date){ var w=SM.weekday(date), mon=SM.addDays(date,-((w+6)%7)); return [mon,SM.addDays(mon,6)]; }
function weekBal(date){ var wk=weekOf(date), earned=0, eve=0, nu=0, used=0; (state.events.ctx||[]).forEach(function(ev){ var d=(ev.start&&ev.start.dateTime||'').slice(0,10); if(!d||d<wk[0]||d>wk[1])return; var t=(ev.summary||''), m=t.match(SM.LUNCHOT_RE); if(m){ if(/申請加班）/.test(t))nu+=+m[1]; else earned+=+m[1]; return; } /* v3.46：「（已申請加班）」也不算額度 */ var m2=t.match(SM.EVEOT_RE); if(m2){ eve+=+m2[1]; return; } if(SM.EARLY_RE.test(t)){ used+=Math.round((Date.parse(ev.end.dateTime)-Date.parse(ev.start.dateTime))/60000); } }); var op=weekOp(date); return {op:op,lunch:earned,eve:eve,nu:nu,earned:earned+op,used:used,left:Math.max(0,earned+op-used),raw:earned+op-used}; } /* v3.27 規格【八】第 1 條 (7)：只算只記錄的午休加班與週一 OP；申請 人資系統 的午休加班與晚上加班不算 */
function balTxt(b){ var a=[]; if(b.op)a.push('OP '+b.op+' 分'); if(b.lunch)a.push('午休加班 '+b.lunch+' 分'); return a.join('＋'); }
function balSrc(b){ var a=[]; if(b.op)a.push('OP'); if(b.lunch)a.push('午休加班'); return ' '+(a.join('與')||'加班')+' '; }
/* v3.27 規格【八】第 1 條 (6)：午休與晚上加班以日期算（補記用得到本週以前的日子） */
function otEvs(d,k){ return (ALL||[]).filter(function(e){ return e.date===d&&!e.allday&&(k==='lo'?e.isLunchOT:e.isEveOT); }); }
function otUsed(d,k){ return otEvs(d,k).reduce(function(n,e){return n+(e.e-e.s)},0); }
function otEnd(d,k){ return otEvs(d,k).reduce(function(n,e){return Math.max(n,e.e)},0); }
function otS0(d,k){ if(k==='lo')return SM.lunchWin(d)[0]+otUsed(d,'lo'); return Math.max(SM.wsOf(d)+RT.dayLen,otEnd(d,'eo')); }
function otOpts(d,k){ var s0=otS0(d,k), mx=k==='lo'?SM.lunchWin(d)[1]:1435, o=[], m; if(k==='eo'&&d===model.today)mx=Math.min(mx,Math.floor(nowMin()/5)*5); for(m=5;s0+m<=mx;m+=5)o.push(m); return o; }
function otPastDays(){ if(!model)return []; var t0=model.today, w=weekOf(t0), o=[], d=w[0]; while(d<t0){ if(SM.isWorkday(d,OFFD,OVD))o.push(d); d=SM.addDays(d,1); } return o; }
var OTB=null; /* 補記選到的日子與種類（只存這次開頁） */
function otbHtml(){ var ds=otPastDays(); if(!ds.length)return ''; if(OTB&&ds.indexOf(OTB.date)<0)OTB=null; var h='<span class="dtseg"><span class="dt-note">補記</span>'+ds.map(function(d){ var on=!!(OTB&&OTB.date===d); return '<button type="button" class="mini'+(on?' primary':'')+'" data-otb="'+d+'" aria-pressed="'+on+'">'+md(d)+' 週'+SM.wdName(d)+'</button>'; }).join('')+'</span>';
  if(OTB){ h+='<span class="dtseg">'+[['lo','午休'],['eo','晚上']].map(function(k){ var on=OTB.k===k[0]; return '<button type="button" class="mini'+(on?' primary':'')+'" data-otk="'+k[0]+'" aria-pressed="'+on+'">'+k[1]+'</button>'; }).join('')+'</span>';
    if(OTB.k){ var s0=otS0(OTB.date,OTB.k), op=otOpts(OTB.date,OTB.k); if(op.length)h+='<label class="dt">'+(OTB.k==='lo'?'午休':'晚上')+'加班到 <select class="mini" id="ob-m" data-w aria-label="補記加班到幾點">'+op.map(function(m,i){return '<option value="'+m+'"'+(i===op.length-1&&OTB.k==='lo'?' selected':'')+'>'+hm(s0+m)+'</option>'}).join('')+'</select><button type="button" class="mini" data-w data-obopen="1" title="先看會寫入的時段再確認">記錄…</button></label>'; else h+='<span class="dt-note">'+md(OTB.date)+' 的'+(OTB.k==='lo'?'午休已記滿':'晚上加班已記到 23:55')+'</span>'; } }
  return h; }
/* v3.27 規格【八】第 1 條 (6)：「開：加班申請 人資系統 MM/DD」——一天一筆，還沒送出就改寫開場白，已送出的另建 -2、-3 只帶新時段 */
function otForkBase(d){ return '開：加班申請 NUEIP '+md(d); }
function otForkRe(d){ return new RegExp('^\\s*開[：:]加班申請\\s+NUEIP\\s+'+md(d).replace('/','\\/')+'(?:-(\\d+))?\\s*$'); }
function otForks(d){ var re=otForkRe(d); return (ALL||[]).filter(function(x){ return x.lvFork&&!x.done&&re.test(frzStrip(x.title)); }); }
function otForkTitle(d){ var re=otForkRe(d), mx=0; (ALL||[]).forEach(function(x){ if(!x.lvFork)return; var m=frzStrip(String(x.title||'')).match(re); if(m)mx=Math.max(mx,m[1]?+m[1]:1); }); return otForkBase(d)+(mx?'-'+(mx+1):''); }
function otRanges(txt){ var o=[], m, re=/加班申請\s+\d{1,2}\/\d{1,2}\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g; while((m=re.exec(String(txt||''))))o.push([SM.toMin(m[1]),SM.toMin(m[2])]); return o; }
function otMerge(iv){ iv=iv.slice().sort(function(a,b){return a[0]-b[0]}); var o=[]; iv.forEach(function(x){ var l=o[o.length-1]; if(l&&x[0]<=l[1])l[1]=Math.max(l[1],x[1]); else o.push([x[0],x[1]]); }); return o; }
function otSub(segs,cut){ var out=[]; segs.forEach(function(s){ var parts=[[s[0],s[1]]]; cut.forEach(function(c){ var nx=[]; parts.forEach(function(p){ if(c[1]<=p[0]||c[0]>=p[1]){ nx.push(p); return; } if(c[0]>p[0])nx.push([p[0],c[0]]); if(c[1]<p[1])nx.push([c[1],p[1]]); }); parts=nx; }); parts.forEach(function(p){ if(p[1]>p[0])out.push(p); }); }); return out; }
function otOpener(ft,d,segs){ var nm=ft.replace(/^開[：:]\s*/,''); return ['建議模型：Opus/中','命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「'+nm+'」','上游：行程管理器｜回報到：本筆「'+ft+'」事件'].concat(segs.map(function(g){ return '加班申請 '+md(d)+' '+hm(g[0])+'-'+hm(g[1]); })).concat(segs.length>1?['以上 '+segs.length+' 段照 nueip-overtime 逐段處理：一段送完再開下一張']:[]).concat(['加班原因照 nueip-overtime 第三節給候選','NUEIP 填好停在「確定」之前，由我自己按','我按確定後告訴你，本對話回 NUEIP 列表確認單號與狀態，在本筆說明最後加一行「YYYY-MM-DD HH:MM 對話標記已送出（單號）」並讀回；日曆只寫這一行（nueip-overtime 第六節送出後標記）','不寫對話開始與結束標記，不結案、不寫定案報告，對話可刪']).join('\n'); }
function otForkOps(d,add,flip){ flip=flip||{}; var lo=otEvs(d,'lo').filter(function(x){ return !x.otPre&&(flip[x.id]!=null?flip[x.id]:x.otNu); }).map(function(x){return [x.s,x.e]}), eo=otEvs(d,'eo').filter(function(x){ return !x.otPre; }).map(function(x){return [x.s,x.e]}); /* v3.46 規格【八】第 1 條 (6)：已申請 人資系統 的時段不放進加班申請 */ if(add&&add.nu)(add.k==='lo'?lo:eo).push([add.s,add.e]); var all=otMerge(lo).concat(otMerge(eo)), fs=otForks(d), sent=[], open=null;
  fs.forEach(function(f){ if(f.lvSent||f.check)sent=sent.concat(otRanges(f.opener||((f.raw&&f.raw.description)||''))); else if(!open)open=f; });
  var segs=otSub(all,sent), ln=function(g){return '加班申請 '+md(d)+' '+hm(g[0])+'-'+hm(g[1])};
  if(!segs.length){ if(open)return {ops:[{type:'delete',calId:open.calId,id:open.id,ev:open,nuFork:true}],lines:['刪掉還沒送出的「<b>'+esc(frzStrip(open.title))+'</b>」（已沒有要申請的時段）']}; return {ops:[],lines:add&&add.nu?['這段已在送出過的加班申請裡，不另建']:[]}; }
  if(open){ var ft=frzStrip(open.title); return {ops:[{type:'otdesc',calId:open.calId,id:open.id,ev:open,desc:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+otOpener(ft,d,segs)}],lines:['改寫還沒送出的「<b>'+esc(ft)+'</b>」開場白：'+segs.map(ln).join('、')]}; }
  var nt=otForkTitle(d); return {ops:[{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:nt,description:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+otOpener(nt,d,segs),allday:true,date:model.today}}],lines:[LBL.ctx+' 建今天全天的「<b>'+esc(nt)+'</b>」，開場白帶 '+segs.map(ln).join('、')]}; }
/* v3.27 規格【八】第 1 條 (6)：已記的午休加班切換路線——改成申請 人資系統 時從額度扣掉（會變負不給切）；改成只記錄時，這天的加班申請已送出就不給切 */
function otSwitch(d,toNu){ var evs=otEvs(d,'lo').filter(function(x){ return !x.otPre&&!!x.otNu!==toNu; }); /* v3.46：已申請 人資系統 的不切換 */ if(!evs.length)return {err:'沒有可以切換的午休加班'}; var min=evs.reduce(function(n,x){return n+(x.e-x.s)},0), b=weekBal(d);
  if(toNu&&b.raw-min<0)return {err:'本週已提前下班 '+b.used+' 分，這段改成申請 NUEIP 後額度會不夠（差 '+(min-b.raw)+' 分），不能改'};
  if(!toNu){ var sentR=[]; otForks(d).forEach(function(f){ if(f.lvSent||f.check)sentR=sentR.concat(otRanges(f.opener||'')); }); if(evs.some(function(x){ return sentR.some(function(r){ return r[0]<x.e&&r[1]>x.s; }); }))return {err:'這段的加班申請已送出 NUEIP，不能改回只記錄'}; }
  var flip={}, ops=[], lines=[]; evs.forEach(function(x){ flip[x.id]=toNu; ops.push({type:'otmark',calId:x.calId,id:x.id,ev:x,nu:toNu}); lines.push(LBL.ctx+'「'+esc(x.title)+'」'+hm(x.s)+'–'+hm(x.e)+(toNu?' 標題加「（申請加班）」，不再算提前下班額度':' 拿掉「（申請加班）」，改算提前下班額度')); });
  var fk=otForkOps(d,null,flip); return {ops:ops.concat(fk.ops),lines:lines.concat(fk.lines),label:(toNu?'午休加班改成申請 NUEIP ':'午休加班改成只記錄 ')+md(d)}; }
function otPlan(c){ var d=c.date, k=c.kind, out={ops:[],lines:[],err:'',label:''}; if(!SM.isWorkday(d,OFFD,OVD))return {err:md(d)+' 不是工作日'}; var s0=otS0(d,k), op=otOpts(d,k); if(!c.n||op.indexOf(c.n)<0)return {err:k==='lo'?'午休只有 '+hm(SM.lunchWin(d)[0])+'–'+hm(SM.lunchWin(d)[1])+'，這天已記 '+otUsed(d,'lo')+' 分':'晚上加班從 '+hm(s0)+' 起算，請重選結束時刻'};
  var nm=k==='lo'?'午休加班':'晚上加班', s=s0, e=s0+c.n, td=d===model.today, pre=c.route==='pre', nu=pre||(k==='eo'?true:c.route==='nu'), ttl=nm+' '+c.n+' 分'+(pre?'（已申請加班）':k==='lo'&&nu?'（申請加班）':''), b=weekBal(d); /* v3.46 規格【八】第 1 條 (6)：已申請 人資系統 只寫 公司，不建加班申請 */
  out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:ttl,description:stampNote(nm+' '+c.n+' 分，仍需另以訊息回報；'+(pre?'已在 NUEIP 申請加班換補休，只記在行程管理器，不建加班申請、不換提前下班':nu?'申請 NUEIP 加班換補休，不換提前下班':'本週可抵換提前下班')),allday:false,date:d,s:s,e:e}});
  out.lines.push(LBL.ctx+' 建'+(td?'':' '+md(d)+' ')+'「<b>'+esc(ttl)+'</b>」'+hm(s)+'–'+hm(e)+(pre?'，已申請 NUEIP，不建加班申請、不算提前下班額度':nu?'，不算提前下班額度':'，本週可提前 '+b.left+' → '+(b.left+c.n)+' 分'));
  if(nu&&!pre){ var fk=otForkOps(d,{k:k,s:s,e:e,nu:true}); out.ops=out.ops.concat(fk.ops); out.lines=out.lines.concat(fk.lines); }
  out.label=(td?'記錄':'補記')+nm+' '+md(d)+' '+c.n+' 分'+(pre?'（已申請）':''); return out; }
function lunchUsed(day){ return day.events.filter(function(e){return e.isLunchOT}).reduce(function(n,e){return n+(e.e-e.s)},0); }
function lunchEnd(day){ return day.events.filter(function(e){return e.isLunchOT}).reduce(function(n,e){return Math.max(n,e.e)},0); } /* v3.14：當天午休加班最晚的結束時刻 */
function addLunchOT(n0){ var day=model.days[sel], n=n0||+(($('lo-m')||{}).value||0), w=SM.lunchWin(day.date), s=w[0]+lunchUsed(day); if(!n||s+n>w[1]){ hint('午休只有 '+hm(w[0])+'–'+hm(w[1])+'，這天已記 '+lunchUsed(day)+' 分'); return; }
  commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'午休加班 '+n+' 分',description:stampNote('午休加班 '+n+' 分，仍需另以訊息回報；本週可抵換提前下班'),allday:false,date:day.date,s:s,e:s+n}}],'記錄午休加班 '+md(day.date)+' '+n+' 分'); }
function addEarly(n0){ var day=model.days[sel], n=n0||+(($('ea-m')||{}).value||0), b=weekBal(day.date), end=SM.slotOf('pm',day.work,day.opt).w[1]; if(!n||n>b.left){ hint('本週可提前的只剩 '+b.left+' 分'); return; }
  commit([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'提前下班 '+n+' 分',description:stampNote('提前下班 '+n+' 分（用本週'+balSrc(b)+'換）'),allday:false,date:day.date,s:end-n,e:end}}],'提前下班 '+md(day.date)+' '+hm(end-n)); }
function addFullLeave(){ preKeep(); var day=view.day||model.days[sel]; commit(lvSegs(day).map(function(x){return {type:'delete',calId:x.calId,id:x.id,ev:x}}).concat([{type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'請假',description:stampNote('整天請假，這天不算工作日'),allday:true,date:day.date}}]),'整天請假 '+md(day.date)); }
function markById(id){ var f=null; (model&&model.days||[]).forEach(function(d){ [d.ovEv,d.noOpEv,d.noChurchEv].concat(d.events||[]).forEach(function(x){ if(!f&&x&&x.id===id)f=x; }); }); return f; } /* v2.71 */
function delMark(id){ var e=EVX[id]||markById(id); if(!e||!e.canDelete)return; commit([{type:'delete',calId:e.calId,id:e.id,ev:e}],'取消'+(e.isLunchOT?'午休加班':e.isEveOT?'晚上加班':e.isEarly?'提前下班':e.isMakeup?'補班':e.isNoOp?SM.NOOP_T:e.isWs?hm(RT.wsAlt)+' 上班':e.isNoChurch?SM.NOCHURCH_T:e.isAlarm?'設鬧鐘':'請假')); }
function doUndo(){ if(!undo)return; if(plan&&(plan.wIds||plan.wTgt)){ delete plan.wIds; delete plan.wTgt; delete plan.wRs; pcSave(plan); } /* v2.87：復原後重新寫入時不排除已退回的 */ var ops=undo.slice().reverse().map(function(u){
    if(u.created)return {type:'delete',calId:u.calId,id:u.id,ev:{raw:u.after},undo:true};
    if(u.deleted)return {type:'create',calId:u.calId,spec:SM.specFromEvent(u.before,u.calId)};
    return {type:'undo',calId:u.calId,id:u.id,before:u.before,after:u.after}; });
  var loc=undo.loc; commit(ops,'復原上一步',false,true).then(function(r){ if(!loc||!r||r.err)return; if(loc.k==='sleep')slpSet(loc.date,loc.prev==null?loc.rule:loc.prev,loc.rule); else if(loc.prev==null)dropWake(loc.date); else keepWake(loc.date,loc.prev); render(); }); } /* v3.28：改睡覺或起床時間的復原，本機值一起還原 */
function allowed(o){ var c=SM.CALS.filter(function(c){return c.id===o.calId})[0]; if(!c)return false;
  if(c.ro){ if(c.id!==FAM_ID)return false; /* v1.97：家庭日曆只開放請假標註 */
    if(o.type==='lvmark'||o.type==='lvunmark'||o.type==='samemark'||o.type==='sameunmark')return true;
    if(o.type==='create')return SM.LVREC_RE.test(o.spec.summary)||(SM.NEXT_RE.test(o.spec.summary)&&SM.NEXT_DESC_RE.test(o.spec.description||''));
    if(o.type==='nxmove')return true;
    if(o.type==='delete')return SM.LVREC_RE.test((o.ev.raw||{}).summary||'')||(!!o.undo&&SM.NEXT_RE.test((o.ev.raw||{}).summary||''));
    if(o.type==='undo')return SM.NEXT_DESC_RE.test((o.before||{}).description||'')||SM.LVMARK_RE.test((o.before||{}).summary||'')||SM.LVMARK_RE.test((o.after||{}).summary||'')||!!SM.sameOf((o.before||{}).description)||!!SM.sameOf((o.after||{}).description);
    return false; }
  if(o.type==='lvmark'||o.type==='lvunmark'||o.type==='samemark'||o.type==='sameunmark')return false;
  if(o.type==='create')return (o.calId===CTX_ID&&(SM.LUNCHOT_RE.test(o.spec.summary)||SM.EVEOT_RE.test(o.spec.summary)||SM.EARLY_RE.test(o.spec.summary)||SM.LEAVE_RE.test(o.spec.summary)||SM.MAKEUP_RE.test(o.spec.summary)||SM.NOOP_RE.test(o.spec.summary)||SM.WS_RE.test(o.spec.summary)))||(o.calId===ME_ID&&(SM.ALARM_RE.test(o.spec.summary)||SM.NOCHURCH_RE.test(o.spec.summary)||SM.PX_RE.test(o.spec.summary)))||((o.calId===ME_ID||o.calId===LVKID)&&SM.LVFORK_RE.test(o.spec.summary))||(o.calId===CTX_ID&&SM.LVFORK_RE.test(o.spec.summary)&&/NUEIP/.test(o.spec.summary))||(SM.NEXT_RE.test(o.spec.summary)&&SM.NEXT_DESC_RE.test(o.spec.description||'')); /* v2.71「開：請假 人資系統」｜v3.27 下次約定事件 */
  if(o.type==='delete'){ var sm=(o.ev.raw||{}).summary||''; return SM.LUNCHOT_RE.test(sm)||SM.EVEOT_RE.test(sm)||SM.EARLY_RE.test(sm)||SM.LEAVE_RE.test(sm)||SM.MAKEUP_RE.test(sm)||SM.ALARM_RE.test(sm)||SM.NOCHURCH_RE.test(sm)||SM.NOOP_RE.test(sm)||SM.WS_RE.test(sm)||SM.PX_RE.test(sm)||((!!o.undo||!!o.nuFork)&&SM.LVFORK_RE.test(sm))||(!!o.undo&&SM.NEXT_RE.test(sm)); }
  return true; }



/* ---- v2.71 當天設定確認面板（任務「當天設定改版」第 3 步草稿）：請假（新請、補建、補建整天）、取消請假、午休加班、提前下班；確認後一批寫入、可整批復原 ---- */
var CP=null, PSEL=null, LV_TYPES=['Annual Leave','病假','事假','公假','員工旅遊','陪產檢及陪產假','喪假','婚假','補休/調休']; /* 假別照 加班申請 Skill 第八節第 1 條 */
function cpDay(){ if(!CP||!model)return null; return model.days.filter(function(d){return d.date===CP.date})[0]||null; }
function nuForkBase(d){ return '開：請假 NUEIP '+md(d); }
function nuForkRe(d){ return new RegExp('^\\s*開[：:]請假\\s+NUEIP\\s+'+md(d).replace('/','\\/')+'(?:-(\\d+))?\\s*$'); }
function nuForks(d){ var re=nuForkRe(d); return ALL.filter(function(x){ return x.lvFork&&!x.done&&re.test(frzStrip(x.title)); }); } /* v3.05 L13：標題帶舊凍結標註的也認得 */
function nuForkHit(f,e){ if(!e||e.allday)return true; var m, re=/請假申請\s+\d{1,2}\/\d{1,2}\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, t=String(f.opener||''), hit=false, any=false; while((m=re.exec(t))){ any=true; var a=SM.toMin(m[1]), b=SM.toMin(m[2]); if(a<e.e&&b>e.s)hit=true; } return any&&hit; } /* v3.05 H6：「開：請假 人資系統」開場白的請假申請時段和要取消的那段重疊才算對應 */
function nuForkTitle(d){ var re=nuForkRe(d), mx=0; ALL.forEach(function(x){ if(!x.lvFork)return; var m=String(x.title||'').match(re); if(m)mx=Math.max(mx,m[1]?+m[1]:1); }); return nuForkBase(d)+(mx?'-'+(mx+1):''); }
function lvPreset(day,k){ var W=lvWins(day), ws=SM.wsOf(day.date); return k==='am'?[W[0][0],W[0][1]]:k==='pm'?[W[1][0],W[1][1]]:k==='all'?[ws,ws+RT.dayLen]:null; }
function lvGaps(day){ /* v3.00 第 4 步重做：整天時只帶這天還沒請的時段——上班時段扣掉已請分段，隔著午休相接的兩段併成一段 */ var segs=lvSegs(day), out=[]; lvWins(day).forEach(function(w){ var cur=w[0]; segs.forEach(function(x){ var a=Math.max(x.s,w[0]), b=Math.min(x.e,w[1]); if(b<=a)return; if(a>cur)out.push([cur,a]); cur=Math.max(cur,b); }); if(cur<w[1])out.push([cur,w[1]]); }); var W=lvWins(day), m=[]; out.forEach(function(g){ var l=m[m.length-1]; if(l&&l[1]===W[0][1]&&g[0]===W[1][0])l[1]=g[1]; else m.push([g[0],g[1]]); }); return m; }
function lvKou(day){ var ws=SM.wsOf(day.date), pe=ws+RT.dayLen, h=function(n){ return String(Math.round(n/6)/10); }; return hm(ws)+' 上班日：上午半天 '+hm(ws)+'–'+hm(RT.am[1])+'（'+h(RT.am[1]-ws)+' 小時）、下午半天 '+hm(RT.pm[0])+'–'+hm(pe)+'（'+h(pe-RT.pm[0])+' 小時）；整天 '+h(RT.workMin)+' 小時'; } /* 由設定的上班時段算出，原寫死兩種起點的說明 */
function lvResTxt(r,day){ if(r.full)return '全天「請假」'; var segs=lvSegs(day).filter(function(x){ return !r.dels.some(function(d){return d.id===x.id}); }).map(function(x){return [x.s,x.e]}).concat(r.adds); segs.sort(function(a,b){return a[0]-b[0]}); return segs.map(function(m){ return '「請假（'+lvHr(lvMin(m[0],m[1],day))+' 小時）」'+hm(m[0])+'–'+hm(m[1]); }).join('、'); }
function nuOpener(day,ft,rg,type,why,r){ var nm=ft.replace(/^開[：:]\s*/,'');
  return '建議模型：Opus/中\n命名：第一則回覆的結尾，用程式碼區塊給本對話名稱「'+nm+'」\n上游：行程管理器｜回報到：本筆「'+ft+'」事件\n'
    +rg.map(function(g){ return '請假申請 '+md(day.date)+' '+hm(g[0])+'-'+hm(g[1])+' '+type+'\n'; }).join('')
    +(rg.length>1?'以上 '+rg.length+' 段照 nueip-overtime 逐段處理：一段送完再開下一張，每張各自要我同意\n':'')
    +'這天 '+hm(SM.wsOf(day.date))+' 上班（'+hm(SM.wsOf(day.date))+'–'+hm(SM.wsOf(day.date)+RT.dayLen)+'）\n'
    +'原因：'+(why||'未填，開頭先問我')+'\n'
    +LBL.ctx+' 日曆已由行程管理器建好，這天的請假事件現為'+lvResTxt(r,day)+(r.dels.length?'（已刪原本 '+r.dels.map(function(x){return hm(x.s)+'–'+hm(x.e)}).join('、')+'，合併）':'')+'；NUEIP 送出後照 nueip-overtime 第十二節以 NUEIP 為準校正\n'
    +'NUEIP 填好一律停在「確定」之前，等我確認\n'
    +'我確認送出後，在本筆「'+ft+'」事件（'+LBL.ctx+' 日曆）說明末尾加一行「YYYY-MM-DD HH:MM 對話標記已送出」，讀回確認；這筆寫入照本開場白做，不必先載入收工；不寫對話開始與結束標記，不改標題、顏色與其他內容，不結案、不寫定案報告，對話可刪。'; }
/* 依面板目前的值算出要寫的每一筆 */
function cpPlan(){ if(CP&&(CP.kind==='lo'||CP.kind==='eo'))return otPlan(CP); if(CP&&CP.kind==='ots'){ var sw=otSwitch(CP.date,CP.nu); if(sw.err)return {err:sw.err,ops:[],lines:[]}; return sw; } var day=cpDay(); if(!day)return {err:'這天已不在畫面上，請按「重新讀取」'}; var c=CP, out={ops:[],lines:[],err:'',label:'',nu:false};
  if(c.kind==='lv'){ if(!day.work&&day.ov!=='leave')return {err:'這天不是工作日'}; if(day.ov==='leave')return {err:'這天已經整天請假'};
    var r=c.pre==='all'?lvFullOps(day):lvOps(day,c.s,c.e); if(r.err)return {err:r.err};
    out.ops=r.ops.slice(); out.label=(c.mode==='new'?(c.rec?'已申請，只記':''):'補建')+r.label;
    r.dels.forEach(function(x){ out.lines.push(LBL.ctx+' 刪「'+esc(x.summary||x.title)+'」'+hm(x.s)+'–'+hm(x.e)+'（併入新的一段）'); });
    if(r.full)out.lines.push(LBL.ctx+' 建全天「<b>請假</b>」（合計滿 '+(Math.round(RT.workMin/6)/10)+' 小時，這天不算工作日）'); else r.adds.forEach(function(m){ out.lines.push(LBL.ctx+' 建「<b>請假（'+lvHr(lvMin(m[0],m[1],day))+' 小時）</b>」'+hm(m[0])+'–'+hm(m[1])+(r.dels.length?'（合併後）':'')); });
    out.hrs=r.add; out.full=r.full;
    if(c.mode==='new'&&!c.rec){ if(!c.type)out.err='請選假別'; /* v3.46 規格【八】第 1 條 (2)：已申請 人資系統 只寫 公司，同補建 */ var ft=nuForkTitle(day.date), rg=c.pre==='all'?(lvSegs(day).length?lvGaps(day):[lvPreset(day,'all')]):[[c.s,c.e]]; if(!rg.length)return {err:'這天上班時段都已請假'};
      out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:ft,description:'① '+PJ.ot_nueip+'｜無\n② 開場白：\n'+nuOpener(day,ft,rg,c.type||'〈假別〉',String(c.why||'').trim(),r),allday:true,date:model.today}});
      if(c.pre==='all'&&lvSegs(day).length)out.lines.push('開場白的請假申請只帶這天還沒請的 '+rg.map(function(g){return hm(g[0])+'-'+hm(g[1])}).join('、')+(rg.length>1?'（'+rg.length+' 段，逐段送）':''));
      out.lines.push(LBL.ctx+' 建今天全天的「<b>'+esc(ft)+'</b>」');
      out.nu=true; out.label+='，已建「'+ft+'」'; }
    return out; }
  if(c.kind==='lvx'){ var e=EVX[c.id]; if(!e||!e.canDelete)return {err:'這筆已無法取消，請按「重新讀取」'}; out.ops.push({type:'delete',calId:e.calId,id:e.id,ev:e}); out.lines.push(LBL.ctx+' 刪「<b>'+esc(e.summary||e.title)+'</b>」'+(e.allday?'（全天）':hm(e.s)+'–'+hm(e.e)));
    nuForks(c.date).forEach(function(f){ if(f.lvSent){ out.lines.push('「'+esc(f.title)+'」已送出，不刪；請到 NUEIP 撤單（銷假）'); return; } if(f.check){ out.lines.push('「'+esc(f.title)+'」已打勾、沒有已送出紀錄，不刪；請自行確認 NUEIP 有沒有送出'); return; } /* v3.05 L13：已打勾不等於已送出 */ if(c.keep&&c.keep[f.id])return; out.ops.push({type:'delete',calId:f.calId,id:f.id,ev:f,nuFork:true}); out.lines.push(LBL.ctx+' 刪未送出的「<b>'+esc(f.title)+'</b>」'); });
    out.label='取消'+(e.allday?'整天請假 ':'請假 ')+md(c.date); out.nu=true; return out; }
  if(c.kind==='ea'){ var b=weekBal(day.date), end=SM.slotOf('pm',day.work,day.opt).w[1]; if(!c.n||c.n>b.left)return {err:'本週可提前的只剩 '+b.left+' 分'};
    out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'提前下班 '+c.n+' 分',description:stampNote('提前下班 '+c.n+' 分（用本週'+balSrc(b)+'換）'),allday:false,date:day.date,s:end-c.n,e:end}});
    out.lines.push(LBL.ctx+' 建「<b>提前下班 '+c.n+' 分</b>」'+hm(end-c.n)+'–'+hm(end)+'，本週可提前 '+b.left+' → '+(b.left-c.n)+' 分'); out.label='提前下班 '+md(day.date)+' '+hm(end-c.n); return out; }
  if(c.kind==='mk'){ if(day.work)return {err:'這天已是工作日'}; if(day.ov==='makeup')return {err:'這天已經補班'}; out.ops.push({type:'create',calId:CTX_ID,spec:{calId:CTX_ID,summary:'補班',description:stampNote('補班，這天算工作日'),allday:true,date:day.date,free:true}}); out.lines.push(LBL.ctx+' 建全天「<b>補班</b>」，'+md(day.date)+'（週'+SM.wdName(day.date)+'）算工作日'); out.label='補班 '+md(day.date); return out; } /* v3.47 */
  return {err:'未知的面板'}; }
function cpHtml(){ if(!CP)return ''; var day=cpDay(), c=CP, p=cpPlan(), ttl='', body='';
  var dTxt=day?md(day.date)+'（週'+SM.wdName(day.date)+'）':md(c.date);
  if(c.kind==='lv'&&day){ ttl=(c.mode==='new'?'請假 ':'補建請假 ')+dTxt+'｜'+hm(SM.wsOf(day.date))+' 上班日'; var tm=lvTimes(day);
    body+='<p class="cpk">'+lvKou(day)+'</p>';
    if(c.mode!=='fillall')body+='<div class="cpr" role="radiogroup" aria-label="時段"><b>時段</b>'+[['am','上午半天'],['pm','下午半天'],['all','整天'],['cu','自訂']].map(function(o){ return '<label class="chip"><input type="radio" name="cp-pre" data-cppre="'+o[0]+'"'+(c.pre===o[0]?' checked':'')+'>'+o[1]+'</label>'; }).join('')+'</div>';
    if(c.pre!=='all')body+='<div class="cpr"><b>起訖</b><select data-cps="1" aria-label="請假開始">'+tm.slice(0,-1).map(function(t){ return '<option value="'+t+'"'+(t===c.s?' selected':'')+'>'+hm(t)+'</option>'; }).join('')+'</select>到<select data-cpe="1" aria-label="請假結束">'+tm.slice(1).map(function(t){ return '<option value="'+t+'"'+(t===c.e?' selected':'')+'>'+hm(t)+'</option>'; }).join('')+'</select><span>'+(p.err&&p.err!=='請選假別'?'<span class="cpw">'+esc(p.err)+'</span>':'共 <b>'+lvHr(p.hrs||0)+'</b> 小時（只算上班時段，跨午休已扣）')+'</span></div>';
    else body+='<div class="cpr"><b>起訖</b><span>'+hm(SM.wsOf(day.date))+'–'+hm(SM.wsOf(day.date)+RT.dayLen)+'，共 <b>'+(Math.round(RT.workMin/6)/10)+'</b> 小時</span></div>';
    if(c.mode==='new')body+='<div class="cpr cprt" role="radiogroup" aria-label="NUEIP">'+[['nu','這次要申請 NUEIP'],['pre','已申請 NUEIP，只記在這裡']].map(function(o){ var on=(c.rec?'pre':'nu')===o[0]; return '<label class="chip cpo'+(on?' on':'')+'"><input type="radio" name="cp-lvr" data-cplvr="'+o[0]+'"'+(on?' checked':'')+'><span>'+o[1]+'</span></label>'; }).join('')+'</div>'; /* v3.46 */
    if(c.mode==='new'&&!c.rec){ body+='<div class="cpr"><b>假別</b><select data-cptype="1" aria-label="假別"><option value="">請選假別（必選）</option>'+LV_TYPES.map(function(t){ return '<option'+(t===c.type?' selected':'')+'>'+esc(t)+'</option>'; }).join('')+'</select></div>';
      body+='<div class="cpr"><b>原因</b><input type="text" id="cp-why" maxlength="80" autocomplete="off" value="'+esc(c.why||'')+'" placeholder="選填，會寫進開場白"></div>'; } }
  else if(c.kind==='lvx'){ var e=EVX[c.id]; ttl='取消'+(e&&e.allday?'整天請假 ':'請假 ')+dTxt; var fs=nuForks(c.date).filter(function(f){return !f.lvSent&&!f.check});
    if(fs.length)body+=fs.map(function(f){ return '<label class="cpc"><input type="checkbox" data-cpfk="'+esc(f.id)+'"'+(c.keep&&c.keep[f.id]?'':' checked')+'>一併刪除未送出的「'+esc(f.title)+'」</label>'; }).join(''); }
  else if(c.kind==='lo'||c.kind==='eo'){ ttl=(c.date===model.today?'記錄':'補記')+(c.kind==='lo'?'午休加班 ':'晚上加班 ')+dTxt; { var rts=c.kind==='lo'?[['rec','只記錄，換提前下班'],['nu','申請 NUEIP 加班，換補休'],['pre','已申請 NUEIP，只記在這裡']]:[['nu','申請 NUEIP 加班，換補休'],['pre','已申請 NUEIP，只記在這裡']], rt0=c.kind==='lo'?'rec':'nu'; body+='<div class="cpr cprt" role="radiogroup" aria-label="這段加班換什麼">'+rts.map(function(o){ var on=(c.route||rt0)===o[0]; return '<label class="chip cpo'+(on?' on':'')+'"><input type="radio" name="cp-route" data-cproute="'+o[0]+'"'+(on?' checked':'')+'><span>'+o[1]+'</span></label>'; }).join('')+'</div>'; } } /* v3.28 規格【三】第 4 條 (a)：選項下不放小字，晚上加班不另寫說明句 */ else if(c.kind==='ots')ttl=c.nu?'午休加班改成申請 NUEIP '+dTxt:'午休加班改成只記錄 '+dTxt; else if(c.kind==='ea')ttl='提前下班 '+dTxt; else if(c.kind==='mk')ttl='改成工作日（補班） '+dTxt;
  var bad=!!p.err; /* v3.28 規格【三】第 4 條 (a)：不放頁尾說明句 */
  return '<section class="plan lvp cpp" id="cpp"><header><h2>'+esc(ttl)+'</h2><span class="hacts"><button type="button" class="btn primary" data-w data-cpgo="1"'+(bad?' disabled data-off="1"':'')+'>確認'+(c.kind==='lvx'?'取消':'寫入')+'</button><button type="button" class="btn" data-cpx="1">取消</button></span></header>'
    +'<div class="cpf">'+body+(p.lines&&p.lines.length?'<div><b>會寫入</b><ol>'+p.lines.map(function(l){return '<li>'+l+'</li>'}).join('')+'</ol></div>':'')+(bad?'<p class="cpn cpw">'+esc(p.err)+'</p>':'')+'</div></section>'; }
function cpShow(){ render(); setTimeout(function(){ var p=$('cpp'); if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest'}); var f=p&&p.querySelector('input,select'); if(f)try{ f.focus({preventScroll:true}); }catch(_){} },30); }
function cpOpenLv(mode,s,e){ var day=view.day; if(!day){ return; } if(!day.work&&mode!=='fillall'){ hint('這天不是工作日'); return; } preKeep(); var W=lvWins(day);
  CP={kind:'lv',mode:mode,date:day.date,pre:mode==='fillall'?'all':mode==='fill'?'cu':'am',s:s!=null?s:W[0][0],e:e!=null?e:W[0][1],type:'',why:'',rec:false}; cpShow(); }
function cpGo(){ if(!CP)return; var w=$('cp-why'); if(w)CP.why=w.value; var p=cpPlan(); if(p.err){ hint(p.err); render(); return; } CP=null; commit(p.ops,p.label); }
/* ---- v1.97 請假標註：家庭日曆的課程、看診、週日固定行程與週日固定行程可以請假；小孩課程、小孩課程沒有事件，從「當天設定」建紀錄。確認後一批寫入：①家庭日曆標記或紀錄 ②「開：請假 …」事件（開場白帶到 Claude 擬請假訊息）；整批可復原 ---- */
function canLv(e){ if(!e||e.calId!==FAM_ID||e.allday||e.lvDone||e.lvRec||e.pastFixed||!model)return false; if(e.date<model.today||(e.date===model.today&&e.e<=nowMin()))return false; return SM.LV_RE.test(e.title); }
function lvRoute(t){ t=String(t||''); /* 依序比對設定試算表 keywords 分頁的 leave_route 規則，第一個符合的用它的專案；都不符合走 leave_route_default；「開：請假」一律建在個人日曆 */
  for(var i=0;i<S.kw.leaveRoutes.length;i++){ var rr=S.kw.leaveRoutes[i]; if(new RegExp(rr.re).test(t))return {proj:PJ[rr.use],cal:ME_ID,calName:LBL.personal}; }
  return {proj:PJ[S.kw.leaveRouteDefault],cal:ME_ID,calName:LBL.personal}; }
function lvInfo(){ if(!LVP)return null; if(LVP.kind==='mark'){ var e=LVP.e; return {title:e.title,date:e.date,when:md(e.date)+'（週'+SM.wdName(e.date)+'）'+hm(e.s)+'–'+e.endTime,loc:(e.raw&&e.raw.location)||'',kid:false}; }
  return {title:LVP.rec,date:LVP.date,when:md(LVP.date)+'（週'+SM.wdName(LVP.date)+'）',loc:'',kid:true}; }
function lvForkTitle(t,d){ return '開：請假 '+t+' '+md(d); }
function lvOpener(i,r,why){ var nm='請假 '+i.title+' '+md(i.date), ft=lvForkTitle(i.title,i.date);
  return '在「'+r.proj+'」開新對話，名稱「'+nm+'」。\n上游：行程管理器｜回報到：本筆「'+ft+'」事件\n'
    +'要做的一件事：為 '+i.when+'「'+(i.kid?S.kid.name+i.title:i.title)+'」'+(i.loc?'（地點：'+i.loc+'）':'')+'擬請假訊息，討論後給我可直接貼到 '+S.leaveChannel+' 給對方的版本。\n'
    +'原因：'+(why||'未填，開頭先問我')+'。\n'
    +(i.kid?LBL.family+'日曆已建「（請假）'+i.title+'」全天紀錄。':LBL.family+'日曆已在原事件標題前加「（請假）」。')+'\n'
    +'開頭不讀任何文件；其他文件要讀之前先說為什麼。\n只做這件事；目標或標準不清楚先問。\n'
    +'我回報訊息已送出後，在本筆「'+ft+'」事件（'+r.calName+'日曆）的說明末尾加一行「YYYY-MM-DD HH:MM 對話標記已送出」（台北時間），讀回確認；這筆寫入照本開場白做，不必先載入收工；不改標題、顏色與其他內容，不做收工或結案的其他步驟、不寫定案報告，對話可刪。'; }
function lvHtml(){ var i=lvInfo(); if(!i)return ''; var r=lvRoute(i.title), ft=lvForkTitle(i.title,i.date), fork=LVP.fork!==false, dup=fork&&ALL.some(function(x){return x.lvFork&&!x.lvSent&&!x.check&&!x.done&&x.title===ft}), px=lvPx(), pw=lvPxWhat(px,!!LVP.keep);
  return '<section class="plan lvp" id="lvp"><header><h2>請假：'+esc(i.kid?S.kid.name+i.title:i.title)+'</h2><span class="cs">'+esc(i.when)+'｜'+esc(LBL.family)+'日曆</span><span class="hacts"><button type="button" class="btn primary" data-w data-lvgo="1"'+(dup?' disabled data-off="1"':'')+'>確認請假</button><button type="button" class="btn" data-lvcancel="1">取消</button></span></header>'
    +'<div class="lvf"><label class="lvck"><input type="checkbox" data-lvo="fork"'+(fork?' checked':'')+'>要擬請假訊息給對方</label>'
    +(fork?'<label for="lv-why">原因（選填，會寫進開場白）<input type="text" id="lv-why" maxlength="80" autocomplete="off" value="'+esc(LVP.why||'')+'" placeholder="例：當天全家去宜蘭"></label>':'')
    +(px?'<label class="lvck"><input type="checkbox" data-lvo="keep"'+(LVP.keep?' checked':'')+'>那晚我還是不在家（保留代記星星提醒）</label>':'')
    +'<ol><li>'+(i.kid?esc(LBL.family)+'日曆建全天「<b>（請假）'+esc(i.title)+'</b>」紀錄':esc(LBL.family)+'日曆「'+esc(i.title)+'」標題前加「<b>（請假）</b>」'+(LVP.e&&LVP.e.recur?'（只改這一次）':''))+'</li>'
    +(fork?'<li>'+esc(r.calName)+'日曆建今天全天的「<b>'+esc(ft)+'</b>」</li>':'')+(pw?'<li>'+pw+'</li>':'')+'</ol>'
    +(dup?'<p class="lvw">已經有一筆「'+esc(ft)+'」還沒送出，不重複建立。</p>':'')+'</div></section>'; } /* v3.28 規格【三】第 4 條 (a)：會寫入只寫日曆、標題、時段｜v3.91 規格 v4.40【三】第 11 條 (2)：兩個勾選 */
/* v3.91 規格 v4.40【三】第 11 條 (2)(3)、【八】第 1 條 (12)：請假的事跟 17:00–21:30 重疊、那天是星星工作日、晚上格還沒登記、那晚沒有別件會觸發代記的家庭事件時，面板多「那晚我還是不在家」；不勾＝同一批刪那晚的代記提醒，勾＝保留（說明加保留行，沒有提醒就建一筆） */
function lvPx(){ if(!LVP||LVP.kind!=='mark'||!model)return null; var e=LVP.e, d=e&&e.date; if(!e||e.allday||d<model.today||!pxWork(d))return null; if(!(e.s<PX_EVE[1]&&e.e>PX_EVE[0]))return null; if(R_HAS&&R_HAS[d+'|N'])return null;
  var fc=SM.CALS.filter(function(c){return c.id===FAM_ID})[0], fam=((fc&&state.events[fc.role])||[]).filter(function(ev){return ev.id!==e.id}); if(pxFam(fam,d).length)return null;
  var ti=SM.pxTitle(d,'N'), rem=ALL.filter(function(x){return x.isPxRem&&x.calId===ME_ID&&x.date===d&&x.title===ti})[0]||null;
  return {d:d,ti:ti,rem:rem,kept:!!(rem&&SM.PXKEEP_RE.test(plainDsc(rem)))}; }
function lvPxWhat(px,keep){ if(!px)return ''; if(!keep)return px.rem?esc(LBL.personal)+'日曆刪「<b>'+esc(px.ti)+'</b>」':''; if(px.rem)return px.kept?'':esc(LBL.personal)+'日曆「'+esc(px.ti)+'」說明加「<b>'+esc(SM.PXKEEP_LINE)+'</b>」'; return esc(LBL.personal)+'日曆建「<b>'+esc(px.ti)+'</b>」，說明加保留行'; }
function lvPxOps(px,keep){ if(!px)return []; if(!keep)return px.rem?[{type:'delete',calId:ME_ID,id:px.rem.id,ev:px.rem}]:[]; if(px.rem)return px.kept?[]:[{type:'pxkeep',calId:ME_ID,id:px.rem.id,ev:px.rem}];
  var s0=PX_EVE[0]; if(px.d===model.today&&nowMin()>=s0)s0=SM.toMin(new Date(Math.ceil((Date.now()+1000)/60000)*60000+288e5).toISOString().slice(11,16)); if(s0+15>1440)return [];
  return [{type:'create',calId:ME_ID,spec:{calId:ME_ID,summary:px.ti,description:SM.pxDesc(px.d,'N')+'\n'+SM.PXKEEP_LINE,allday:false,date:px.d,s:s0,e:s0+15,free:true,popup0:true}}]; }
document.addEventListener('change',function(ev){ var t=ev.target; if(!t||!t.dataset||!t.dataset.lvo||!LVP)return; var w=$('lv-why'); if(w)LVP.why=w.value; LVP[t.dataset.lvo]=!!t.checked; render(); });
function lvShow(){ render(); setTimeout(function(){ var p=$('lvp'); if(p&&p.scrollIntoView)p.scrollIntoView({block:'nearest'}); var w=$('lv-why'); if(w)try{ w.focus({preventScroll:true}); }catch(_){} },30); }
function lvGo(){ var i=lvInfo(); if(!i)return; var fork=LVP.fork!==false, keep=!!LVP.keep, why=($('lv-why')||{}).value; why=String(why==null?LVP.why||'':why).trim(); var r=lvRoute(i.title), ft=lvForkTitle(i.title,i.date), px=lvPx();
  if(fork&&ALL.some(function(x){return x.lvFork&&!x.lvSent&&!x.check&&!x.done&&x.title===ft})){ hint('已經有「'+ft+'」還沒送出，不重複建立'); return; }
  var ops=[];
  if(LVP.kind==='mark'){ var e=LVP.e; if(!canLv(e)){ hint('這件已無法請假（逾時或已標記）；請按「重新讀取」'); LVP=null; render(); return; } ops.push({type:'lvmark',calId:FAM_ID,id:e.id,ev:e}); }
  else { if(ALL.some(function(x){return x.lvRec&&x.date===i.date&&x.title.indexOf(i.title)>=0})){ hint(md(i.date)+' 已經有「（請假）'+i.title+'」'); return; }
    ops.push({type:'create',calId:FAM_ID,spec:{calId:FAM_ID,summary:'（請假）'+i.title,description:stampNote(S.kid.name+i.title+'請假紀錄'+(fork?'；請假訊息在「'+ft+'」的對話處理':'')),allday:true,date:i.date,free:true}}); }
  if(fork)ops.push({type:'create',calId:r.cal,spec:{calId:r.cal,summary:ft,description:'① '+r.proj+'｜無\n② 開場白：\n'+lvOpener(i,r,why),allday:true,date:model.today}});
  var pxo=lvPxOps(px,keep); ops=ops.concat(pxo);
  LVP=null; commit(ops,'請假：'+(i.kid?S.kid.name+i.title:i.title)+' '+md(i.date)+(fork?'，已建「'+ft+'」':'，不擬請假訊息')+(pxo.length?(keep?'，那晚的代記提醒保留':'，已刪那晚的代記提醒'):'')); } /* v3.91 規格 v4.40【三】第 11 條 (3) */
function lvCancel(id){ var e=EVX[id]||FX[id]; if(!e)return; var base=e.lvDone?e.title.replace(SM.LVMARK_RE,'').trim():e.lvRec?e.title.replace(SM.LVMARK_RE,'').trim():'', ops;
  if(e.lvDone)ops=[{type:'lvunmark',calId:e.calId,id:e.id,ev:e}]; else if(e.lvRec)ops=[{type:'delete',calId:e.calId,id:e.id,ev:e}]; else return;
  var ft=lvForkTitle(base,e.date), f=ALL.filter(function(x){return x.lvFork&&!x.check&&!x.done&&x.title===ft})[0];
  commit(ops,'取消請假：'+base+' '+md(e.date),false,false,f?(f.lvSent?'「'+ft+'」的訊息已送出，記得通知對方取消請假':'「'+ft+'」尚未送出，請回該對話處理或刪除事件'):''); }
function lvRecBtns(day){ var out={html:'',sum:[]}; if(!model||day.date<model.today)return out; var w=SM.weekday(day.date); if(w<1||w>5||day.off)return out; var h=[];
  S.kw.leaveRecords.map(function(r){ return [r.key,!r.wds||r.wds.indexOf(w)>=0]; }).forEach(function(k){ if(!k[1])return; var rec=day.events.filter(function(e){return e.lvRec&&e.title.indexOf(k[0])>=0})[0];
    if(rec){ out.sum.push(S.kid.name+k[0]+'請假'); h.push('<span class="dt-note">'+esc(S.kid.name)+k[0]+'已請假</span><button type="button" class="mini" data-w data-lvx="'+esc(rec.id)+'" data-c2="'+esc(LBL.family)+'日曆刪「（請假）'+k[0]+'」">取消'+k[0]+'請假</button>'); }
    else if(!(day.date===model.today&&nowMin()>=RT.am[1]))h.push('<button type="button" class="mini" data-w data-lvrec="'+k[0]+'" title="'+esc(LBL.family)+'日曆建全天「（請假）'+k[0]+'」；可選要不要建「開：請假」擬請假訊息">'+esc(S.kid.name)+k[0]+'請假…</button>'); });
  out.html=h.join(''); return out; }
var saving={}; /* v1.43：先動畫面再寫日曆，寫入中的卡片標「寫入中」 */
function hhmm(m){ return SM.pad(Math.floor(m/60))+':'+SM.pad(m%60); }
function optimistic(o){ var c=SM.CALS.filter(function(c){return c.id===o.calId})[0]; if(!c)return; var arr=state.events[c.role]||[], k=-1; arr.forEach(function(v,i){if(v.id===o.id)k=i}); if(k<0)return; var x=JSON.parse(JSON.stringify(arr[k])); arr[k]=x; /* 換成副本，不動頁面比對用的原物件 */
  var t=o.to; if(t.allday){ x.start={date:t.date+'T00:00:00Z'}; x.end={date:SM.addDays(t.date,1)+'T00:00:00Z'}; }
  else if(t.s!=null&&t.e!=null&&t.e<1440){ x.start={dateTime:t.date+'T'+hhmm(t.s)+':00+08:00'}; x.end={dateTime:t.date+'T'+hhmm(t.e)+':00+08:00'}; } }
var undoMerge=false;
/* v2.20：time 類寫入成功後，日期、全天／定時或所在時段有變的卡片收起 */
function slotKey(sh){ if(!sh||sh.allday)return (sh&&sh.date||'')+'|all'; var d=model&&model.days?model.days.filter(function(x){return x.date===sh.date})[0]:null; return sh.date+'|'+SM.column({allday:false,s:sh.s},d?d.work:SM.isWorkday(sh.date,OFFD,OVD),d?d.church:false); }
function collapseMoved(ops,done){ done.forEach(function(d){ var op=ops.filter(function(o){return o.id===d.id&&o.type==='time'})[0]; if(!op||!d.before||!d.after||!d.after.start)return;
  try{ if(slotKey(SM.freshShape(d.before))!==slotKey(SM.freshShape(d.after))){ xp[d.id]=false; if(SSEL===d.id)SSEL=null; } }catch(_){} }); } /* v2.27：格子面板同卡片自動收起 */
async function commit(ops,what,over,isUndo,warn,bopt){
  if(!ops.length){ note('<span class="st">沒有需要寫入的變動</span>'); render(); return; }
  if(busy||writing){ hint(writing?'正在寫入日曆，這筆寫完再按一次':'正在讀取日曆，讀完再按一次'); render(); return; } /* v3.83：寫入或讀取中按了不再沒反應 */
  if(!ops.every(allowed)){ status('<span class="err">本頁無法執行這個動作，未寫入日曆</span>'); render(); return; }
  writing=true; lock(true);
  var snap=null, opt=isUndo?[]:ops.filter(function(o){return o.type==='time'&&o.to});
  if(opt.length){ snap=JSON.stringify(state.events); saving={}; opt.forEach(function(o){ optimistic(o); saving[o.id]=1; }); render(); }
  status('<span class="st">寫入日曆 '+ops.length+' 筆</span><span>'+esc(what)+'。首次使用需允許寫入 Google 日曆，請留意畫面上方的提示</span>');
  var stamp=SM.nowTaipei(), res=null, err=null;
  try{ res=await SM.runBatch(api,ops,stamp,bopt); }catch(x){ err=x; res={done:x.done||[],updated:x.updated||[]}; }
  var failed=(res&&res.failed)||[]; if(!err&&failed.length)err={code:'partial',message:failed.length+' 件沒寫成：'+failed.slice(0,3).map(function(f){return '「'+f.title+'」'+f.code}).join('、')+(failed.length>3?'…':''),partial:true}; /* v2.87：跳過模式的單筆失敗 */
  saving={}; if(err&&snap){ try{ state.events=JSON.parse(snap); }catch(_){} } /* 失敗：畫面退回寫入前，再套上已寫成功的部分 */
  if(err&&err.fresh)res.updated=res.updated.concat([err.fresh]); /* v2.20：比對不符時以日曆現況換掉該筆 */
  res.updated.forEach(function(u){ var c=SM.CALS.filter(function(c){return c.id===u.calId})[0]; if(!c)return; var arr=state.events[c.role]||[];
    if(u.removed){ state.events[c.role]=arr.filter(function(x){return x.id!==u.id}); return; }
    var k=-1; arr.forEach(function(x,i){if(x.id===u.ev.id)k=i}); var s=slim(u.ev); if(k>=0)arr[k]=s; else arr.push(s); state.events[c.role]=arr; });
  if(!isUndo)collapseMoved(ops,res.done); /* v2.20 規格【三】第 3 條：移到別的時段或別天後收起 */
  wroteMark(res.updated); if(res.done.length)state.readAt=Date.now(); /* v2.19：寫入成功也算一次讀取，1 分鐘內不自動重讀 */
  save();
  if(isUndo)undo=null; else if(res.done.length)undo=(undoMerge&&undo)?undo.concat(res.done):res.done;
  writing=false; if(bopt&&bopt.keepUi&&document.querySelector('.dkc,.chatbtn.go,.chatnote,.chatta,.gatec')){ PENDR=true; lock(false); $('undo').hidden=!undo; if(undo)$('undo').innerHTML='復原<span class="lg">上一步（'+undo.length+' 筆）</span>'; } else render(); /* v3.89：開對話寫開始行後，畫面上還有開到的按鈕或手機第二步連結時先不重畫，切回頁面或下次重畫時更新 */
  if(err)logErr('寫入',errText(err));
  if(err) note('<span class="err">未能寫完：'+esc(errText(err))+(fix(err)?'｜'+esc(fix(err)):'')+'</span><span>已寫入 '+res.done.length+'/'+ops.length+' 筆'+(res.done.length&&!isUndo?'，可按「復原上一步」退回':'')+(err.fresh||err.partial?'</span>':'；按「重新讀取」核對</span>'));
  else { note('<span class="ok">已寫入 '+res.done.length+' 筆</span><span>'+esc(what)+'｜'+esc(stamp)+(over?'｜<b class="neg">有事件排超過時段結尾</b>':'')+(warn?'｜<b class="neg">'+esc(warn)+'</b>':'')+'</span>');
    /* v1.93：寫回日曆的打勾類（行動提醒打勾／取消、自建完成／取消）浮動訊息停 8 秒並附「復原」＝復原上一步 */
    if(!isUndo&&undo&&ops.every(function(o){return /^(?:tick|untick|selftick|selfuntick|lvsent|lvunsent)$/.test(o.type)})){ var tt=$('toast'); if(tt){ tt.insertAdjacentHTML('beforeend','<button class="btn tundo" id="tundo" type="button">復原</button>'); clearTimeout(toastT); toastT=setTimeout(function(){tt.hidden=true},8000); } } }
  return {err:err,done:res.done.length,total:ops.length,msg:err?(errText(err)+(fix(err)?'｜'+fix(err):'')):'',failed:failed,doneIds:res.done.map(function(d){return d.id}),noLine:res.done.filter(function(d){return d.noLine}).map(function(d){ var o=ops.filter(function(x){return x.id===d.id})[0]; return (o&&o.ev&&o.ev.summary)||''; })};
}

/* ---- 事件繫結 ---- */
document.addEventListener('click',function(ev){ var t=ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.dataset.c2&&t.dataset.arm&&Date.now()-(+t.dataset.armAt||0)<500)return; /* v3.47 規格【三】第 4 條 (b)：第二下距第一下不到 0.5 秒不算，快點兩下不會直接寫入 */
  if(t.dataset.c2&&!t.dataset.arm){ t.dataset.arm='1'; t.dataset.armAt=String(Date.now()); var c2o=t.innerHTML, c2n=document.createElement('span'); t.innerHTML='再按一次確認'; t.classList.add('armed'); c2n.className='c2n'; c2n.textContent='→ '+t.dataset.c2; t.insertAdjacentElement('afterend',c2n); setTimeout(function(){ if(c2n.parentNode)c2n.parentNode.removeChild(c2n); if(t.isConnected&&t.dataset.arm){ delete t.dataset.arm; t.innerHTML=c2o; t.classList.remove('armed'); } },4000); return; } /* 按鈕字縮短、結果放在按鈕後面，第二下不會因按鈕變寬換行而按空 */ /* v2.71 輕量確認：4 秒內再按一次才寫 */
  if(t.dataset.lvopen)return cpOpenLv('new');
  if(t.dataset.fullfill)return cpOpenLv('fillall');
  if(t.dataset.lvdel){ var xe=EVX[t.dataset.lvdel]; if(!xe||!xe.canDelete)return; preKeep(); var kp={}; nuForks(xe.date).forEach(function(f){ if(!nuForkHit(f,xe))kp[f.id]=1; }); CP={kind:'lvx',date:xe.date,id:xe.id,keep:kp}; return cpShow(); } /* v3.05 H6：只預設勾時段對得上的那張，其他不勾 */
  if(t.dataset.loopen){ var lom=+(($('lo-m')||{}).value||0); CP={kind:'lo',date:view.day.date,n:lom}; return cpShow(); }
  if(t.dataset.otsw){ CP={kind:'ots',date:view.day.date,nu:t.dataset.otsw==='nu'}; return cpShow(); } /* v3.27 午休加班切換路線 */
  if(t.dataset.eoopen){ var eom=+(($('eo-m')||{}).value||0); CP={kind:'eo',date:view.day.date,n:eom}; return cpShow(); } /* v3.27 晚上加班 */
  if(t.dataset.otb){ OTB=(OTB&&OTB.date===t.dataset.otb)?null:{date:t.dataset.otb,k:''}; return render(); } /* v3.27 補記：選日子，再按一次收起 */
  if(t.dataset.otk){ if(OTB)OTB.k=t.dataset.otk; return render(); }
  if(t.dataset.obopen){ if(!OTB||!OTB.k)return; var obm=+(($('ob-m')||{}).value||0); CP={kind:OTB.k,date:OTB.date,n:obm}; return cpShow(); }
  if(t.dataset.eaopen){ var eam=+(($('ea-m')||{}).value||0); CP={kind:'ea',date:view.day.date,n:eam}; return cpShow(); }
  if(t.dataset.cpgo)return cpGo();
  if(t.dataset.cpx){ CP=null; return render(); }
  if(t.dataset.psok){ var ps=PSEL; PSEL=null; if(!ps)return render(); if(ps.k==='ws')return wsSet(ps.date,ps.v); if(ps.k==='sleep')return setSleep(ps.date,ps.v); return setWake(ps.date,ps.v); }
  if(t.dataset.psx){ PSEL=null; return render(); }
  if(t.dataset.same){ var sp=t.dataset.same.split('|'), fe=EVX[sp[0]]||FX[sp[0]], pe=EVX[sp[1]]||FX[sp[1]]; if(!fe||!pe||!sameCands(fe).some(function(x){return x.id===pe.id})){ hint('這兩筆已無法標成同一件；請按「重新讀取」'); return; } return commit([{type:'samemark',calId:FAM_ID,id:fe.id,ev:fe,peer:pe.id,peerTitle:pe.title}],'視為同一件：'+fe.title+'＋'+pe.title+' '+md(fe.date)); } /* v3.09 */
  if(t.dataset.sameoff){ var fo=EVX[t.dataset.sameoff]||FX[t.dataset.sameoff]; if(!fo||!fo.sameId){ hint('這筆已沒有同一件標記；請按「重新讀取」'); return; } return commit([{type:'sameunmark',calId:FAM_ID,id:fo.id,ev:fo}],'取消同一件：'+fo.title+' '+md(fo.date)); }
  if(t.dataset.lv){ var le0=EVX[t.dataset.lv]||FX[t.dataset.lv]; if(le0&&canLv(le0)){ LVP={kind:'mark',e:le0,why:''}; lvShow(); } return; }
  if(t.dataset.lvrec){ LVP={kind:'rec',rec:t.dataset.lvrec,date:view.day.date,why:''}; lvShow(); return; }
  if(t.dataset.lvgo)return lvGo();
  if(t.dataset.lvcancel){ LVP=null; return render(); }
  if(t.dataset.lvx)return lvCancel(t.dataset.lvx);
  if(t.dataset.xp){ var id=t.dataset.xp, art=t.closest('.card'); xp[id]=!xp[id]; if(art&&EVX[id]){ art.outerHTML=card(EVX[id],art.dataset.col,view.day); lock(busy||writing); var nb=document.querySelector('.card[data-id="'+id+'"] [data-xp]'); if(nb)nb.focus(); } syncXpAll(); return; }
  if(t.dataset.sf){ sf=t.dataset.sf; return render(); }
  if(t.dataset.sc){ sc=t.dataset.sc; return render(); }
  if(t.dataset.stmore){ stripAll[view.day.date]=true; return render(); } /* v2.50：待安排「再顯示 N 件」 */
  if(t.id==='stamp'){ stOpen=!stOpen; stQuiet(); return; }
  if(t.id==='btn-rescan')return scan(); if(t.id==='undo')return doUndo(); if(t.id==='tundo'){ var tt=$('toast'); if(tt)tt.hidden=true; return doUndo(); } if(t.id==='btn-ask'){ if(pre||plan)return planFold(); if(PREK&&PREK.today===model.today){ /* v3.33：有收起的題目頁就一律還原，不看這台存著的排法 */ pre=PREK.pre; sel=PREK.sel; PREK=null; render(); window.scrollTo(0,0); return; } PREK=null; var ap=askClaude(false); if(ap&&ap.catch)ap.catch(askFail); return; }
  if(t.dataset.day!=null){ sel=+t.dataset.day; sf='all'; sc='all'; return render(); } /* 換天、重讀日曆都回到「全部」，不記住篩選 */
  if(t.dataset.mv)return moveWithin(t.dataset.id,+t.dataset.mv);
  if(t.dataset.to){ TO_LBL=t.dataset.ppl||''; return moveTo(t.dataset.id,t.dataset.to); } /* v3.78：按的是「拿掉時間」時，訊息照按鈕字寫 */
  if(t.dataset.del)return delMark(t.dataset.del);
  if(t.dataset.endp){ var pe=EVX[t.dataset.endp]; if(!pe)return; return commit([{type:'endpatch',calId:pe.calId,id:pe.id,ev:pe}],'結束：'+pe.title); } /* v2.23；v3.89 改名「結束」 */
  if(t.dataset.hold1){ if(!t.dataset.arm){ t.dataset.arm='1'; var ho=t.textContent; t.textContent='再按一次確認'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=ho; } },4000); return; } var he=EVX[t.dataset.hold1]; if(!he||!holdCan(he))return; HOLDF={id:he.id,who:'',why:'',ch:SM.addDays(model.today,3)}; render(); var hi=document.querySelector('input[data-holdf="who"]'); if(hi)try{ hi.focus({preventScroll:true}); }catch(_){} return; } /* v3.85 規格【十八】第 12 條：標為等候，4 秒內按兩次才展開三格 */
  if(t.dataset.holdx){ HOLDF=null; return render(); }
  if(t.dataset.holdgo){ var hg=EVX[t.dataset.holdgo], hf=HOLDF; if(!hg||!hf||hf.id!==hg.id)return render(); var hw=String(hf.who||'').trim(); if(!hw){ hint('先寫等誰（對象必填）'); var hw0=document.querySelector('input[data-holdf="who"]'); if(hw0)try{ hw0.focus(); }catch(_){} return; } var hc=/^\d{4}-\d{2}-\d{2}$/.test(hf.ch||'')?SM.md(hf.ch):''; return commit([{type:'holdset',calId:hg.calId,id:hg.id,ev:hg,who:hw,why:String(hf.why||'').trim(),chMd:hc}],'標為等候：'+hg.title).then(function(r){ if(r&&!r.err){ holdAtSet(hg.id,model.today); if(HOLDF&&HOLDF.id===hg.id)HOLDF=null; render(); } }); }
  if(t.dataset.holdok){ var hk=EVX[t.dataset.holdok]; if(!hk||!hk.hold)return; var hto=hk.movable?model.today:null; return commit([{type:'holddone',calId:hk.calId,id:hk.id,ev:hk,to:hto}],'等到了：'+hk.title+(hto?'（改到今天的待安排，不算延期）':'（這件不能改期，只拿掉等候行）')); } /* v3.85：同一批刪等候行、改到今天、寫調整行；可復原 */
  if(t.dataset.holdch){ var hq=EVX[t.dataset.holdch]; if(!hq)return; HOLDC={id:hq.id,v:SM.addDays(model.today,3)}; return render(); }
  if(t.dataset.holdcx){ HOLDC=null; return render(); }
  if(t.dataset.holdcgo){ var hz=EVX[t.dataset.holdcgo], hcv=(HOLDC&&HOLDC.id===t.dataset.holdcgo)?HOLDC.v:null; if(!hz||!hz.hold||hcv==null)return render(); var hcm=/^\d{4}-\d{2}-\d{2}$/.test(hcv)?SM.md(hcv):''; if(hcm===(hz.hold.chMd||'')){ HOLDC=null; hint('追蹤日沒有改動'); return render(); } return commit([{type:'holdchase',calId:hz.calId,id:hz.id,ev:hz,chMd:hcm}],(hcm?'改追蹤日到 '+hcm+'：':'取消追蹤日：')+hz.title).then(function(r){ if(r&&!r.err){ HOLDC=null; render(); } }); } /* v3.85：只改「追 MM/DD」，不寫調整行、不算延期 */
  if(t.dataset.fixd1){ if(!t.dataset.arm){ t.dataset.arm='1'; var o=t.textContent; t.textContent='再按一次確認固定'; setTimeout(function(){ if(t.isConnected){ delete t.dataset.arm; t.textContent=o; } },4000); return; } var fe1=EVX[t.dataset.fixd1]; if(!fe1)return; return commit([{type:'fixdate',calId:fe1.calId,id:fe1.id,ev:fe1}],'固定日期：'+fe1.summary); } /* v2.68 */
  if(t.dataset.fixd||t.dataset.unfixd){ var fe=EVX[t.dataset.fixd||t.dataset.unfixd]; if(!fe)return; return commit([{type:t.dataset.fixd?'fixdate':'unfixdate',calId:fe.calId,id:fe.id,ev:fe}],(t.dataset.fixd?'固定日期：':'取消固定：')+fe.summary); }
  if(t.dataset.apply)return applyPlan();
  if(t.dataset.tdapply)return applyToday();
  if(t.dataset.rest&&plan){ plan.restOpen=true; return render(); }
  if(t.dataset.restx&&plan){ plan.restOpen=false; if(plan.todayDone){ plan.restDone=true; plan.finished=true; } pcSave(plan); return render(); }
  if(t.dataset.addmore!=null&&plan){ addMore[t.dataset.addmore]=1; return render(); }
  if(t.dataset.rpick&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rpick]=t.dataset.v; pcSave(plan); var rid=t.dataset.rpick; render(); [].forEach.call(document.querySelectorAll('.rmx-r[data-rid]'),function(x){ if(x.dataset.rid===rid){ x.classList.add('flash'); setTimeout(function(){x.classList.remove('flash')},1100); } }); return; } /* v2.10 第 9 條 (8)：留在原位閃一下 */
  if(t.dataset.leave&&plan){ var lv=plan.leave; plan.leave=null; if(t.dataset.leave==='re'){ try{ sendR2(null); }catch(x){ askFail(x); } return; } if(t.dataset.leave==='drop'&&lv){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; return goStep(lv); } pcSave(plan); return render(); }
  if(t.dataset.step&&plan&&plan.tday)return goStep(+t.dataset.step);
  if(t.dataset.resume){ var rs=askClaude(false); if(rs&&rs.catch)rs.catch(askFail); return; }
  if(t.dataset.restgo)return applyRest();
  if(t.dataset.restback){ var rb=restBack(); if(rb&&rb.catch)rb.catch(askFail); return; }
  if(t.dataset.tdclr&&plan){ (plan.tday||[]).forEach(function(x){delete x.req}); plan.adds={}; plan.noteEd={}; plan.tnote=plan.tnoteSent||''; pcSave(plan); return render(); }

  if(t.dataset.tdre&&plan){ try{ sendR2(null); }catch(x){ askFail(x); } return; }
  if(t.dataset.stog){ if(view&&view.day&&view.day.date!==model.today){ stripOther=!stripOther; return render(); } setStrip(!stripOpen); return render(); }
  if(t.dataset.replan){ if(asking){ var ar=askClaude(true); return; } plan=null; var rp=askClaude(true); if(rp&&rp.catch)rp.catch(askFail); return; }
  if(t.dataset.dgo)return preGo(t.dataset.dgo==='skip');
  if(t.dataset.dpick&&pre){ if(t.dataset.dpick==='tmr'){ var t1=tmrDay(); if(!t1)return; pre.tmr=pre.date; pre.date=t1.date; pre.mode='full'; pre.a=dirLoad(t1.date); parApply(pre.a); /* v3.05 M14：規劃明天也沿用上一次的允許並行 */ pre.prev=null; pre.step='q'; sel=1; sf='all'; sc='all'; return render(); } /* v2.58 規劃明天：切到明天的頁籤、用規劃今天的題目（明天已排好的不重排） */ pre.step='q'; return render(); }
  if(t.dataset.rv&&pre){ pre.step='rv'; return render(); }
  if(t.dataset.dback&&pre){ var nb=$('dq-note'); if(nb)pre.a.note=nb.value; pre.step='pick'; if(pre.tmr){ pre.date=pre.tmr; delete pre.tmr; sel=0; if(model.days[0])preDay(model.days[0]); } return render(); }
  if(t.dataset.dclr){ return preClear(); } /* v3.32：題目頁「清空資料」 */
  if(t.dataset.pall!=null){ if(plan)plan.items.forEach(function(p,i){ var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(t.dataset.pall==='1'){ if((p.opts[p.def]||{}).act!=='keep'&&!p.on)p.pick=p.def; } else p.pick=ki; p.on=(p.opts[p.pick]||{}).act!=='keep'; syncPi(i); }); return; } /* v1.35：全部採用建議＝沒選的改選建議；全不選＝回到先不動 */
  if(t.dataset.lvq)return lvClick(t);
  if(t.dataset.nufill){ var nm2=String(t.dataset.nufill||'').split('-'); return cpOpenLv('fill',+nm2[0],+nm2[1]); } /* v2.71 補建先跳面板 */
  if(t.dataset.lunchot)return addLunchOT();
  /* v2.71：當天設定的提前下班改用 data-eaopen，卡片「提前到今天（待安排）」的 data-early 交給下方處理（原本在這裡被當成提前下班） */
  if(t.dataset.fullleave)return addFullLeave();
  if(t.dataset.makeup){ var mkd=view.day; if(!mkd)return; preKeep(); CP={kind:'mk',date:mkd.date}; return cpShow(); } /* v3.47 規格【三】第 4 條 (a)：補班改確認面板 */
  if(t.dataset.nochurch)return addNoChurch();
  if(t.dataset.noop)return addNoOp();
  if(t.dataset.pxm)return pxClick(t); /* v2.67 */
  if(t.dataset.tgo)return setTime(t.dataset.tgo);
  if(t.dataset.remfill){ var dy=model.days[sel], nl=noRem(dy); if(nl.length)commit(nl.map(function(e){return {type:'rem',calId:e.calId,id:e.id,ev:e,rem:SM.REM_DEFAULT}}),'補上提醒 '+nl.length+' 件（開始前 5 分）'); return; }
  if(t.dataset.early){ var ee=EVX[t.dataset.early], dd=model.days[sel]; if(ee)commit([{type:'time',calId:ee.calId,id:ee.id,ev:ee,to:{allday:true,date:dd.date}}],'提前到 '+md(dd.date)+'（待安排）'); return; }
  if(t.dataset.ppall)return applyPp();
  if(t.dataset.pp)return applyPp(t.dataset.pp,t.dataset.ppl);
  if(t.dataset.go){ var inp=$('d-'+t.dataset.go); if(inp&&inp.value)moveDate(t.dataset.go,inp.value); else hint('先按「選日期…」選一天'); }
});
document.addEventListener('change',function(ev){ var t=ev.target; if(t.dataset&&t.dataset.add!=null&&plan){ plan.adds=plan.adds||{}; if(t.checked)plan.adds[t.dataset.add]=1; else delete plan.adds[t.dataset.add]; if(plan.addOpen==null)plan.addOpen=true; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.dreq&&pre){ pre.req[t.dataset.dreq]=t.value; return; } if(t.dataset&&t.dataset.dmode&&pre){ pre.mode=t.dataset.dmode; render(); return; } if(t.dataset&&t.dataset.rsel!=null&&plan){ plan.rsel=plan.rsel||{}; plan.rsel[t.dataset.rsel]=t.value; pcSave(plan); render(); return; } if(t.dataset&&t.dataset.tdq!=null&&plan&&plan.tday){ var tq=plan.tday[+t.dataset.tdq], v=t.value; if(tq&&v){ if(v==='clear')delete tq.req; else if(v.indexOf('slot:')===0)tq.req={kind:'slot',slot:v.slice(5)}; else if(v.indexOf('move:')===0)tq.req={kind:'move',date:v.slice(5)}; else tq.req={kind:v}; var nt2=$('td-note'); if(nt2)plan.tnote=nt2.value; pcSave(plan); render(); } return; }
  if(t.dataset.lvs){ var fe2=EVX[t.dataset.lvs]; if(!fe2){ render(); return; } return commit([{type:t.checked?'lvsent':'lvunsent',calId:fe2.calId,id:fe2.id,ev:fe2}],t.checked?'請假訊息已送出：'+fe2.title:'取消已送出：'+fe2.title); } /* v1.97 */
  if(t.dataset.stk){ var se=EVX[t.dataset.stk]; if(!se){ render(); return; } return commit([{type:t.checked?'selftick':'selfuntick',calId:se.calId,id:se.id,ev:se}],t.checked?'標記完成（寫回日曆）':'取消完成標記'); }
  if(t.dataset.ign){ var gid=t.dataset.ign, ge=EVX[gid]; if(t.checked)ign[gid]={d:ge?ge.date:SM.nowTaipei().slice(0,10),c:0}; else delete ign[gid]; saveIgn(); render(); note('<span class="ok">'+(t.checked?'已忽略':'已取消忽略')+'</span><span>'+esc(ge?ge.summary:'')+'｜只記在這台裝置，日曆未更動'+(t.checked&&ge&&!ge.allday?'；預設不計時間，要計入請在卡片上修改':'')+'</span>'); return; }   if(t.dataset.igc){ var cid=t.dataset.igc, ce=EVX[cid]; if(ign[cid]){ ign[cid].c=t.value==='1'?1:0; saveIgn(); } render(); note('<span class="ok">'+(t.value==='1'?'這段時間計入':'這段時間不計')+'</span><span>'+esc(ce?ce.summary:'')+'</span>'); return; }   if(t.dataset.ld){ var lid=t.dataset.ld, le=EVX[lid]; if(t.checked)ldone[lid]=le?le.date:SM.nowTaipei().slice(0,10); else delete ldone[lid]; saveLd(); render(); note('<span class="ok">'+(t.checked?'已在本機標記完成':'已取消本機標記')+'</span><span>'+esc(le?le.summary:'')+'｜只記在這台裝置，日曆未更動</span>'); return; }
  if(t.classList.contains('tk'))return tick(t.dataset.tick,t.checked);
  if(t.dataset.mvall!=null){ var mvv=t.value, mvk={p:'place',s:'stack',d:'move'}[mvv.charAt(0)], mvc=t.closest('.card'), mvs=null; t.value=''; if(!mvk||mvv.charAt(1)!==':'||!mvc)return; [].some.call(mvc.querySelectorAll('.mvh select'),function(x){ if(x.dataset[mvk]===t.dataset.mvall){ mvs=x; return true; } return false; }); if(!mvs){ render(); return; } mvs.value=mvv.slice(2); mvs.dispatchEvent(new Event('change',{bubbles:true})); return; } /* v3.76：「移到…」轉給藏著的原選單，走原本的處理 */
  if(t.dataset.impset){ var ie=EVX[t.dataset.impset]; if(!ie)return; return commit([{type:'imp',calId:ie.calId,id:ie.id,ev:ie,imp:t.value}],'重要度：'+(t.value||'照規則')); }
  if(t.dataset.est)return setEstimate(t.dataset.est,t.value);
  if(t.dataset.tdur){ var tde=EVX[t.dataset.tdur], tdh=parseInt(t.value,10)/60; if(tde&&tde.allday&&!tde.holiday&&(tde.span||1)===1&&!tde.isLeave&&tde.movable&&!tde.finished&&SM.EST_OPTS.indexOf(tdh)>=0&&tde.est!==tdh)return setEstimate(t.dataset.tdur,String(tdh)); return; } /* v3.78：全天事件改「長度」＝改預計工時，當場寫入（同原本的預計選單）；定時事件照舊等按「改時間」 */
  if(t.dataset.stack){ var sv=t.value; t.value=''; if(sv)stackOn(t.dataset.stack,sv); return; } /* v2.23 */
  if(t.dataset.place){ if(t.value)moveTo(t.dataset.place,t.value); return; }
  if(t.dataset.pk!=null){ planPick(+t.dataset.pk,+t.value); return; }
  if(t.dataset.pon!=null){ planOn(+t.dataset.pon,t.checked); return; }
  if(t.dataset.dq){ if(!pre)return; var q=t.dataset.dq; if(q.indexOf('s_')===0)pre.a.slot[q.slice(2)]=t.value; else pre.a[q]=t.value; return; }
  if(t.id==='dq-note'){ if(pre)pre.a.note=t.value.trim(); return; }
  if(t.dataset.dparg){ if(!pre)return; var pgv=Math.max(1,Math.min(3,parseInt(t.value,10)||1)); if(pre.a.parW==null||pre.a.parO==null)parApply(pre.a); pre.a[t.dataset.dparg]=pgv; pre.a.par=pre.a.parW>1||pre.a.parO>1; parKeep2(pre.a.parW,pre.a.parO); return; } /* v2.23｜v3.34：「接下來」版本也寫 pre.a（題目頁與送出只讀 pre.a） */
  if(t.dataset.dfo!=null){ if(!pre)return; pre.a.fonly=t.checked; return; } /* v3.86 規格 v4.28【十三】第 3 條 (3)：只排這些專案 */
  if(t.dataset.df!=null){ if(!pre)return; var f=pre.a.focus, k2=t.dataset.df, ix=f.indexOf(k2); if(t.checked&&ix<0)f.push(k2); if(!t.checked&&ix>=0)f.splice(ix,1); return; }
  if(t.dataset.dskip!=null){ if(!pre)return; var skO=pre.a.skip; if(t.checked)skO[t.dataset.dskip]=1; else delete skO[t.dataset.dskip]; var li=t.closest('li'); if(li)li.classList.toggle('sk',t.checked); return; }
  if(t.id==='bufsel'){ bufSet(view.day.date,+t.value); return render(); } /* v2.58 */
  if(t.id==='nwcap'){ nwSet(view.day.date,+t.value); return render(); } /* v2.07 */
  if(t.dataset&&t.dataset.cproute){ if(CP){ CP.route=t.dataset.cproute; render(); } return; } /* v3.27 午休加班路線二選一 */
  if(t.id==='slpsel'){ var sd=view.day.date, sv2=+t.value; if(sv2===view.day.opt.sleep){ PSEL=null; return render(); } if(!alarmFor(SM.addDays(sd,1)).length){ PSEL=null; setSleep(sd,sv2); return; } PSEL={k:'sleep',date:sd,v:sv2}; return render(); } /* v3.27：前一晚有設鬧鐘提醒要動時才照 (c) 選後確定 */
  if(t.id==='wake'){ var wd=view.day.date, wv2=+t.value; if(wv2===view.day.opt.wake){ PSEL=null; return render(); } if(!wakeOps(wd,wv2).length){ PSEL=null; setWake(wd,wv2); return; } PSEL={k:'wake',date:wd,v:wv2}; dtOpen=true; return render(); } /* v2.71：會寫日曆時先確認 */
  if(t.dataset&&t.dataset.wssel){ var sd=t.dataset.wssel, sv2=+t.value; PSEL=(sv2===SM.wsOf(sd))?null:{k:'ws',date:sd,v:sv2}; if(PSEL)dtOpen=true; return render(); } /* v2.71：選後按確定才寫 */
  if(t.dataset&&t.dataset.cppre&&CP){ CP.pre=t.dataset.cppre; var dy2=cpDay(); if(dy2&&CP.pre!=='cu'&&CP.pre!=='all'){ var pr2=lvPreset(dy2,CP.pre); CP.s=pr2[0]; CP.e=pr2[1]; } var w2=$('cp-why'); if(w2)CP.why=w2.value; return render(); }
  if(t.dataset&&(t.dataset.cps||t.dataset.cpe)&&CP){ if(t.dataset.cps)CP.s=+t.value; else CP.e=+t.value; var dy3=cpDay(); if(dy3){ var am=lvPreset(dy3,'am'), pm=lvPreset(dy3,'pm'); CP.pre=(CP.s===am[0]&&CP.e===am[1])?'am':(CP.s===pm[0]&&CP.e===pm[1])?'pm':'cu'; } var w3=$('cp-why'); if(w3)CP.why=w3.value; return render(); }
  if(t.dataset&&t.dataset.cplvr&&CP){ CP.rec=t.dataset.cplvr==='pre'; var w5=$('cp-why'); if(w5)CP.why=w5.value; return render(); } /* v3.46 請假：要申請或已申請 */
  if(t.dataset&&t.dataset.cptype&&CP){ CP.type=t.value; var w4=$('cp-why'); if(w4)CP.why=w4.value; return render(); }
  if(t.dataset&&t.dataset.cpfk&&CP){ CP.keep=CP.keep||{}; if(t.checked)delete CP.keep[t.dataset.cpfk]; else CP.keep[t.dataset.cpfk]=1; return render(); }
  if(t.dataset.move!=null){ var id=t.dataset.move, v=t.value; if(/^nw:/.test(v)){ t.value=''; moveToDay(id,v.slice(3)); return; } if(v==='custom'){ var c=t.closest('.acts, .cx-g')||t.parentNode; /* v2.68：v2.72 版面後選單在 .cx-g，原本找 .acts 為 null 而中斷 */ if(!c.querySelector('.cust')){ c.insertAdjacentHTML('beforeend','<span class="cust"><input type="hidden" id="d-'+esc(id)+'"><button type="button" class="mini dp-btn" data-w data-dp="d-'+esc(id)+'" aria-label="自訂日期">選日期…</button><button type="button" class="mini" data-w data-go="'+esc(id)+'">移過去</button></span>'); } t.value=''; var db=c.querySelector('.cust [data-dp]'); if(db)setTimeout(function(){ db.click(); },0); /* v3.15：日期框改頁內小月曆（規格【三】第 17 條），選了「自訂日期…」直接打開 */ return; } if(v)moveDate(id,v); }
});
/* v1.27：點建議卡片空白處＝切換採用（框、選項、連結照常） */
document.addEventListener('click',function(ev){ var pi=ev.target.closest&&ev.target.closest('.pi[data-pi]'); if(!pi||!plan)return; if(ev.target.closest('label,input,button,a,select,textarea'))return; var i=+pi.dataset.pi, p=plan.items[i]; if(!p)return; var ki=p.opts.map(function(o){return o.act}).lastIndexOf('keep'); if(p.on){ planPick(i,ki); return; } if((p.opts[p.def]||{}).act==='keep'){ hint('這件沒有 Claude 建議，點選項即採用'); return; } planPick(i,p.def); });
/* 桌面拖曳；手機用「排到…」與上移下移。全天未排是上方橫列，往下拖到時段欄就排上時間 */
document.addEventListener('dragstart',function(ev){ var c=ev.target.closest&&ev.target.closest('.card[draggable],.gb.sb[draggable],.sl-row[draggable]'); if(!c||busy||writing)return; drag=c.dataset.id; c.classList.add('dragging'); var inPanel=!!c.closest('.spanel'); setTimeout(function(){ if(drag){ document.body.classList.add('is-drag'); markDrops(drag); if(SSEL){ SSEL=null; sPend=true; if(!inPanel){ document.querySelectorAll('.spanel').forEach(function(x){x.hidden=true}); var w=document.querySelector('.gwrap.slotw'); if(w)w.classList.remove('has-side'); } } } },0); /* v2.27 規格【十五】第 5 條：開始拖曳時關閉詳細面板（從面板內拖的，放下後才重畫） */ /* v1.39：延後切版面，避免 Chrome 在 dragstart 改版面時直接取消拖曳 */ try{ev.dataTransfer.setData('text/plain',drag);ev.dataTransfer.effectAllowed='move'}catch(x){} });
document.addEventListener('dragend',function(){ drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.dragging,.over-drop,.fit,.nofit,.ins').forEach(function(x){x.classList.remove('dragging','over-drop','fit','nofit','ins')}); if(sPend){ sPend=false; if(!writing&&!busy)render(); } });
/* v1.40：拖曳時把可以放的地方亮起來（虛線＋底色），時段排不下的標紅；上方日期頁籤＝改到那天的待安排 */
function needMin(e){ return Math.round(e.allday||e.overdue||e.stale?(e.est!=null?e.est:SM.EST_GUESS)*60:e.dur); }
function markDrops(id){ var e=EVX[id], day=model.days[sel]; if(!e||!day)return; var cur=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  document.querySelectorAll('[data-drop]').forEach(function(z){ var k=z.dataset.drop, ok;
    if(k==='all')ok=!(e.allday&&!e.overdue);
    else if(k===cur)ok=true;
    else { var sl=SM.slotOf(k,day.work,day.opt); ok=!!sl&&SM.slotCap(day.events,sl,day.date,model.today,nowMin()).left>=needMin(e); }
    z.classList.add(ok?'fit':'nofit'); });
  document.querySelectorAll('.day[data-day]').forEach(function(b){ var d=model.days[+b.dataset.day]; b.classList.add(d&&!(d.date===e.date&&e.allday&&!e.overdue)?'fit':'nofit'); }); }
function moveToDay(id,date){ var e=EVX[id]; if(!e||!e.movable||e.finished)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排'); }
document.addEventListener('dragover',function(ev){ var z=ev.target.closest&&(ev.target.closest('[data-drop]')||ev.target.closest('.day[data-day]')); if(!z||!drag)return; ev.preventDefault(); var ic=ev.target.closest('.col .card,.col .gb.sb,.col .sl-row'); document.querySelectorAll('.card.ins,.gb.sb.ins,.sl-row.ins').forEach(function(x){ if(x!==ic)x.classList.remove('ins'); }); if(ic&&ic.dataset.id!==drag)ic.classList.add('ins'); /* v1.58：插入位置的縫 */ document.querySelectorAll('.over-drop').forEach(function(x){if(x!==z)x.classList.remove('over-drop')}); z.classList.add('over-drop'); });
document.addEventListener('drop',function(ev){ var dt=ev.target.closest&&ev.target.closest('.day[data-day]'); if(dt&&drag){ ev.preventDefault(); var did=drag, dd=model.days[+dt.dataset.day]; drag=null; document.body.classList.remove('is-drag'); document.querySelectorAll('.over-drop,.fit,.nofit').forEach(function(x){x.classList.remove('over-drop','fit','nofit')}); if(dd)moveToDay(did,dd.date); return; }
  var z=ev.target.closest&&ev.target.closest('[data-drop]'); if(!z||!drag)return; ev.preventDefault(); var id=drag, to=z.dataset.drop, e=EVX[id], day=model.days[sel]; drag=null; z.classList.remove('over-drop'); document.body.classList.remove('is-drag');
  var before=ev.target.closest('.card,.gb.sb,.sl-row'); var bid=before&&before.dataset.id!==id?before.dataset.id:null;
  if(to==='all'){ if(!e.allday||e.overdue)moveTo(id,'all'); return; }
  var k=(e.allday||e.overdue||e.stale)?'all':SM.column(e,day.work,day.church);
  if(k===to){ var ids=colOcc(day,to).slice().sort(function(a,b){return a.s-b.s||a.e-b.e}).map(function(x){return x.id}).filter(function(x){return x!==id}); var at=bid?ids.indexOf(bid):-1; if(at<0)at=ids.length; ids.splice(at,0,id); var r=placeOps(day,to,ids,null,false,true); /* v1.58：照放下的位置排，固定行程之後的就排在它之後 */ var sw=SM.slotOf(to,day.work,day.opt).w, newOver=r.ops.some(function(o){ return o.to.e>sw[1]&&!(EVX[o.id].e>sw[1]); }); if(newOver){ fullNote(day,to,e); return; } /* v1.38：重排後有原本沒超出的事被擠出時段結尾，就不寫 */ commit(r.ops,'重排'+slotName(to,day.work),r.over); }
  else moveTo(id,to,bid);
});

/* ---- v1.90 找事件：搜尋框＋第 7–60 天清單。遠期資料打開面板時才讀、只存在這次開頁的記憶體；只供顯示、開連結與「改日期…」（改到 7 天內某天的待安排），不進排程模型 ---- */
var FOPEN={}, FIND={open:false,q:'',fc:'',ft:'',lim:10,far:null,from:'',loading:false,err:'',warn:'',at:'',n:0,tot:0}, FX={}, fOpen={};
function farFrom(){ return SM.addDays(state.today||SM.nowTaipei().slice(0,10),7); }
async function loadFar(){ if(FIND.loading)return; var from=farFrom(), to=SM.addDays(from,54); FIND.loading=true; FIND.fc=''; FIND.ft=''; FIND.lim=10; FIND.err=''; FIND.warn=''; FIND.n=0; FIND.tot=SM.CALS.length; FIND.far=null; findBody();
  try{ var res=await Promise.all(SM.CALS.map(function(c){ return scanCal(c.id,from,to).then(function(r){ FIND.n++; findBody(); return r; },function(e){ FIND.n++; if(c.ro)return {failed:e}; throw e; }); }));
    var far={}, w=[]; SM.CALS.forEach(function(c,i){ var r=res[i]; if(r&&r.failed){ w.push(c.name); far[c.name]=[]; } else far[c.name]=r.map(slim); });
    FIND.far=far; FIND.from=from; FIND.at=SM.nowTaipei().slice(11,16); FIND.warn=w.length?w.join('、')+'日曆讀不到，已略過':''; }
  catch(e){ FIND.err='讀取失敗：'+errText(e)+(fix(e)?'｜'+fix(e):''); }
  FIND.loading=false; findBody(); }
function findable(e){ return !e.skip&&!e.finished&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.isStarRem&&!e.isPxRem&&!e.isLunchOT&&!e.isEveOT&&!e.lvRec; }
function farEvents(){ if(!FIND.far)return []; var from=FIND.from, raw={}, out=[];
  SM.CALS.forEach(function(c){ (FIND.far[c.name]||[]).forEach(function(ev){ raw[ev.id]={ev:ev,c:c}; }); });
  SM.CALS.forEach(function(c){ (state.events[c.role]||[]).forEach(function(ev){ if(raw[ev.id]||SM.eventDate(ev).date>=from)raw[ev.id]={ev:ev,c:c}; }); }); /* 本頁寫過的以 state 為準：改到 7 天內的就不再列 */
  Object.keys(raw).forEach(function(id){ var x=raw[id], e=SM.parseEvent(x.ev,x.c,false); if(e.date<from||!findable(e))return; out.push(e); });
  var revs=ALL.concat(out).filter(function(r){return r.v2&&!r.v2rem&&r.taskDoc}); out.forEach(function(e){ if(e.v2rem&&!e.fork){ var r=revs.filter(function(x){return x.owner===e.owner})[0]; e.taskDoc=r?r.taskDoc:''; } });
  return out; }
function cmpE(a,b){ return a.date<b.date?-1:a.date>b.date?1:((a.allday?-1:a.s)-(b.allday?-1:b.s))||a.title.localeCompare(b.title); }
function dedupeRec(list){ var seen={}, out=[]; list.slice().sort(cmpE).forEach(function(e){ var r=e.raw&&e.raw.recurringEventId; if(r){ if(seen[r]){ seen[r].recN++; return; } seen[r]=e; } e.recN=1; out.push(e); }); return out; } /* 重複性事件同一系列只列下一次 */
function fMatch(e,terms){ var h=(e.summary+' '+(e.body||'')+' '+(e.owner||'')+' '+(e.project||'')+' '+e.cal).toLowerCase(); return terms.every(function(t){return h.indexOf(t)>=0}); }
/* v2.88 規格【三】第 10 條：任務＝行動提醒取歸屬（②），其餘取標題去掉「✓ 」「開：」「進行中：」與標註後第一個「｜」前；組依最早日期排，組內照日期 */
function fTask(e){ var t=(e.kind==='claude'&&!e.isRev&&!e.fork&&!e.liveEv&&e.owner&&!/^無$/.test(e.owner))?e.owner:dsum(e).replace(/^✓\s*/,'').replace(/^(?:開|進行中)[：:]\s*/,''); return String(t).split(/[｜|]/)[0].trim()||dsum(e); }
function fGroup(list){ var m={}, gs=[]; list.forEach(function(e){ var k=fTask(e); if(!m[k]){ m[k]={key:k,items:[]}; gs.push(m[k]); } m[k].items.push(e); }); return gs; }
function fType(e){ return e.fmtBad?'格式異常':e.liveEv?'進行中':e.isRev?'回訪':e.fork?'開對話':e.kind==='claude'?'提醒':(e.oldRev||e.legacy)?'舊對話事件':'自建行程'; }
var FT_ORD=['格式異常','回訪','開對話','提醒','自建行程','舊對話事件'], FC_ORD=SM.CALS.map(function(c){return c.name});
function findRow(e,near){ FX[e.id]=e;
  var dt=md(e.date)+' '+SM.wdName(e.date), sub=e.project||'', open=!!FOPEN[e.id];
  if(e.recur)sub=(sub?sub+'｜':'')+'重複'; var fw=wtOf(e); if(fw&&fw.k!=='open')sub=(sub?sub+'｜':'')+'等待中'; /* v3.06 規格【三】第 10 條 */
  var act=(e.movable&&!e.finished)?'<select class="mini" data-w data-fmove="'+esc(e.id)+'" aria-label="改到 7 天內哪天的待安排：'+esc(e.title)+'"><option value="">改日期…</option>'+model.days.filter(function(d){return !(e.allday&&!e.overdue&&d.date===e.date)}).map(function(d){ return '<option value="'+d.date+'">'+(d.date===model.today?'今天':md(d.date)+' 週'+SM.wdName(d.date))+(d.work?'｜剩 '+dur(Math.max(0,Math.round(d.left*60))):'｜非工作日')+'</option>'; }).join('')+(function(n){ return n&&!(e.allday&&!e.overdue&&n===e.date)?'<option value="'+n+'">'+nwLabel(n)+'</option>':''; })(nextWeekDay())+'</select>':'<span class="fd-fixed">固定</span>';
  var h='<div class="fd-r'+(open?' open':'')+'" data-fx="'+esc(e.id)+'" title="點一下顯示開對話與日曆連結"><span class="fd-dot '+e.g+'"></span><span class="fd-d'+(e.overdue?' late':'')+'"'+(e.overdue?' title="逾期"':'')+'>'+dt+'</span><span class="fd-ttl">'+(e.allday?'':hm(e.s)+' ')+esc(dsum(e))+(sub?'<span class="fd-p">'+esc(sub)+'</span>':'')+'</span>'+act+'</div>';
  if(open){ var who=e.kind==='claude'&&e.body&&e.body!==e.title?(e.isRev?'對話：':e.fork?'上游：':'歸屬：')+e.body:''; if(/^上游：無$/.test(who))who='';
    h+='<div class="fd-ex">'+evLinks(e).join('')+(who?'<span>'+esc(who)+'</span>':'')+(e.recN>1?'<span>60 天內共 '+e.recN+' 次</span>':'')+(!e.movable&&e.fixedWhy?'<span>不能改日期：'+esc(e.fixedWhy)+'</span>':'')+'</div>'; }
  return h; }
function fSel(kind,base){ var cur=kind==='c'?FIND.fc:FIND.ft, ord=kind==='c'?FC_ORD:FT_ORD, key=kind==='c'?function(e){return e.cal}:fType, other=kind==='c'?function(e){return !FIND.ft||fType(e)===FIND.ft}:function(e){return !FIND.fc||e.cal===FIND.fc};
  var pool=base.filter(other), n={}; pool.forEach(function(e){ var k=key(e); n[k]=(n[k]||0)+1; });
  var ks=ord.filter(function(k){return n[k]||k===cur}), lbl=kind==='c'?'日曆':'類型';
  return '<select data-ff="'+kind+'"'+(cur?' class="on"':'')+' aria-label="依'+lbl+'篩選"><option value="">'+lbl+'：全部 '+pool.length+'</option>'+ks.map(function(k){return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+(k===cur?lbl+'：':'')+esc(k)+' '+(n[k]||0)+'</option>'}).join('')+'</select>'; }
function findBody(){ var box=$('find-res'), cs=$('find-cs'), fl=$('find-fl'); if(!box||!model)return; FX={};
  var q=FIND.q.trim().toLowerCase(), terms=q?q.split(/\s+/):[], from=farFrom();
  if(FIND.err&&!terms.length){ box.innerHTML='<p class="fd-err">'+esc(FIND.err)+'　<button type="button" class="btn" data-freload="1">再讀一次</button></p>'; cs.textContent=''; if(fl)fl.innerHTML=''; return; }
  if(!terms.length&&(FIND.loading||!FIND.far)){ cs.textContent=FIND.loading?'讀取中 '+FIND.n+'/'+FIND.tot:''; box.innerHTML='<p class="fd-none">正在讀取第 7–60 天的事件…</p>'; if(fl)fl.innerHTML=''; return; }
  var near=ALL.filter(function(e){return findable(e)&&(e.overdue||(e.date>=model.today&&e.date<from))}); /* v3.68：7 天內與逾期，打字搜尋與沒打字的提示行共用 */
  var base=terms.length?dedupeRec(near.concat(farEvents())).filter(function(e){return fMatch(e,terms)}):dedupeRec(farEvents());
  if(fl)fl.innerHTML=fSel('c',base)+fSel('t',base);
  var list=base.filter(function(e){return (!FIND.fc||e.cal===FIND.fc)&&(!FIND.ft||fType(e)===FIND.ft)}), wk='', h='', gs=null;
  if(terms.length){ gs=fGroup(list); list=[]; gs.forEach(function(g){ list=list.concat(g.items); }); } /* v2.88 規格【三】第 10 條：有打字時依任務分組 */
  var shown=list.slice(0,FIND.lim);
  if(gs){ var at=0; gs.forEach(function(g){ var n0=at; at+=g.items.length; if(n0>=shown.length)return; var multi=g.items.length>1;
      if(multi){ var d0=g.items[0].date, d1=g.items[g.items.length-1].date; h+='<div class="fd-wk fd-gh">'+esc(g.key)+'｜'+g.items.length+' 件（'+(d0===d1?md(d0):md(d0)+'–'+md(d1))+'）</div>'; }
      g.items.slice(0,shown.length-n0).forEach(function(e){ var r=findRow(e,e.date<from&&!e.overdue); h+=multi?r.replace('<div class="fd-r','<div class="fd-r fd-in'):r; }); }); }
  else shown.forEach(function(e){ var w=weekOf(e.date<model.today?model.today:e.date), k=e.date<model.today?'逾期':md(w[0])+'–'+md(w[1]); if(k!==wk){ wk=k; h+='<div class="fd-wk">'+k+'</div>'; } h+=findRow(e,e.date<from&&!e.overdue); });
  if(list.length>shown.length)h+='<button type="button" class="fd-more" data-fmore="1">再顯示 '+(list.length-shown.length)+' 件'+(gs?'':'（到 '+md(list[list.length-1].date)+'）')+' ›</button>';
  var flt=FIND.fc||FIND.ft, nh='';
  if(!terms.length){ var nN=0, nM=0; dedupeRec(near).forEach(function(e){ if((FIND.fc&&e.cal!==FIND.fc)||(FIND.ft&&fType(e)!==FIND.ft))return; if(e.overdue&&e.date<model.today)nM++; else nN++; }); if(nN||nM)nh='<p class="fd-none fd-7">7 天內另有 '+nN+' 件、逾期 '+nM+' 件，打字可一起搜</p>'; } /* v3.68：沒打字時提示打字會多列幾件；同系列重複的最早一次必在 7 天內，只在 near 內去重即與打字搜尋同數；照日曆與類型篩選；「可開」借逾期位置但日期未過的算 7 天內，不算逾期 */
  cs.textContent=list.length+' 件'+(terms.length&&FIND.loading?'（遠期讀取中）':terms.length&&FIND.err?'（只含 7 天內與逾期）':!terms.length&&FIND.warn?'｜'+FIND.warn:'');
  box.innerHTML=nh+(h||'<p class="fd-none">'+(terms.length?'找不到符合「'+esc(FIND.q.trim())+'」'+(flt?'且符合篩選':'')+'的未結事件':flt?'沒有符合篩選的事件':'第 7–60 天沒有未結事件')+'</p>');
  lock(busy||writing); }
function findTop(){ try{ var f=$('find'); if(!f||f.hidden)return; var pin=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin-h'))||0, ft=f.getBoundingClientRect().top, hb=($('pin')||f).getBoundingClientRect().bottom, y=Math.max(0,Math.round(ft+window.scrollY-pin-8)); if(ft>=hb-1&&ft<=hb+24)return; /* v3.87：面板已緊接頁首下緣（停在頁頂時）就不捲，避免頁首由原位切成黏住而上移 */ if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y); }catch(_){} } /* v3.32 規格【三】第 10 條：打開找事件時捲到面板頂端、貼在頁首下方 */
function renderFind(){ var f=$('find'), b=$('btn-find'); if(b){ b.classList.toggle('on',FIND.open); b.setAttribute('aria-expanded',FIND.open?'true':'false'); }
  if(!f)return; if(!FIND.open||!state.today||!model){ f.innerHTML=''; f.hidden=true; return; } f.hidden=false;
  if(!$('find-q')){ f.innerHTML='<section class="find" aria-label="找事件"><div class="fd-q"><input type="search" id="find-q" autocomplete="off" placeholder="搜尋未結事件（含 7 天內與逾期）" aria-label="搜尋未結事件" title="未輸入時列出第 7–60 天；輸入後一併搜尋 7 天內與逾期"><span class="fd-fl" id="find-fl"></span><span class="fd-cnt" id="find-cs"></span></div><div id="find-res"></div></section>'; $('find-q').value=FIND.q; }
  findBody(); }
function farMove(e,date){ if(!e||!e.movable||e.finished||!date)return; if(e.allday&&!e.overdue&&e.date===date){ hint('這件已經在 '+md(date)+' 的待安排'); return; }
  commit([{type:'time',calId:e.calId,id:e.id,ev:e,to:{allday:true,date:date}}],'改到 '+md(date)+' 週'+SM.wdName(date)+' 的待安排（原 '+md(e.date)+'）'); }
document.addEventListener('click',function(ev){ var t=ev.target.closest&&ev.target.closest('button'); if(!t||t.disabled)return;
  if(t.id==='btn-find'){ FIND.open=!FIND.open; if(!FIND.open){ FIND.fc=''; FIND.ft=''; FIND.lim=10; FOPEN={}; } if(FIND.open&&!FIND.far&&!FIND.loading&&state.today){ renderFind(); loadFar(); } else renderFind(); if(FIND.open)findTop(); return; }
  if(t.dataset.freload){ loadFar(); return; }
  if(t.dataset.fclose){ FIND.open=false; FIND.fc=''; FIND.ft=''; FIND.lim=10; renderFind(); return; }
  if(t.dataset.fmore){ FIND.lim=1e9; findBody(); return; } });
document.addEventListener('click',function(ev){ var r=ev.target.closest&&ev.target.closest('.fd-r[data-fx]'); if(!r||ev.target.closest('select,a,button,input'))return; var id=r.dataset.fx; FOPEN[id]=!FOPEN[id]; findBody(); });
document.addEventListener('input',function(ev){ if(ev.target&&ev.target.id==='lv-why'&&LVP){ LVP.why=ev.target.value; return; } if(ev.target&&ev.target.id==='find-q'){ FIND.q=ev.target.value; FIND.lim=10; findBody(); } });
document.addEventListener('change',function(ev){ var t=ev.target; if(t&&t.dataset&&t.dataset.ff){ if(t.dataset.ff==='c')FIND.fc=t.value; else FIND.ft=t.value; FIND.lim=10; findBody(); return; } if(t&&t.dataset&&t.dataset.fmove!=null){ var e=FX[t.dataset.fmove]||EVX[t.dataset.fmove], v=t.value; t.value=''; if(v)farMove(e,v); } });

/* ---- v3.15 頁內選單（規格 v3.54【三】第 17 條）：所有下拉選單與自訂日期改由頁面自己畫，開在頁面看得到的範圍內，不再被 Claude 外框擋住 ---- */
(function(){
  var POP=null, SRC=null, SIG=null, DOWN=null, EAT=0, KIND='';
  var css=document.createElement('style');
  css.textContent='select{pointer-events:none}'
   +'.upk-bd{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.28)}'
   +'.upk{position:fixed;z-index:1001;box-sizing:border-box;display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--fg,#222);border:1px solid var(--line,#ccc);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.18);font:inherit;font-size:14px;overflow:hidden}'
   +'.upk.upk-sheet{left:0;right:0;bottom:0;border-radius:12px 12px 0 0;border-bottom:0;padding-bottom:calc(80px + env(safe-area-inset-bottom,0px))}' /* v3.74：最後幾個選項與月曆最後一排不壓在右下角浮動鈕底下 */
   +'.upk-h{flex:none;display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line-soft,#eee);font-size:13px;color:var(--muted,#666)}'
   +'.upk-h span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
   +'.upk-x{flex:none;border:0;background:none;color:var(--muted,#666);font:inherit;font-size:18px;line-height:1;padding:4px 6px;cursor:pointer}'
   +'.upk-l{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;padding:3px 0;outline:none;scrollbar-width:thin}'
   +'.upk-o{display:flex;align-items:baseline;gap:4px;width:100%;box-sizing:border-box;margin:0;padding:3px 12px 3px 6px;border:0;border-radius:0;background:none;color:inherit;font:inherit;line-height:1.45;text-align:left;white-space:nowrap;cursor:pointer}'
   +'.upk.wrap .upk-o{white-space:normal;overflow-wrap:anywhere}'
   +'.upk.upk-sheet .upk-o{min-height:44px;align-items:center;padding:8px 16px;font-size:15px}'
   +'.upk-o:hover,.upk-o.upk-act{background:var(--wash,#f0eee8)}'
   +'.upk-o .ck{flex:none;width:1.1em;text-align:center;font-size:.85em;color:var(--accent,#0f6e73)}'
   +'.upk-o.ov{color:var(--crit,#a8322a)}'
   +'.upk-o:disabled{color:var(--muted,#888);opacity:.55;cursor:default;background:none}'
   +'.upk-o.ph{color:var(--muted,#666);font-size:.92em}'
   +'.upk-cal{padding:8px 10px 10px}'
   +'.upk-cal-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-weight:500}'
   +'.upk-cal-h button{border:1px solid var(--line,#ccc);background:none;color:inherit;border-radius:4px;font:inherit;padding:2px 10px;cursor:pointer}'
   +'.upk-cal-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}'
   +'.upk-cal-h button:disabled{opacity:.3;cursor:default}'
   +'.upk-cal-g .wd{font-size:12px;color:var(--muted,#666);padding:2px 0}'
   +'.upk-cal-g button{border:1px solid transparent;border-radius:4px;background:none;color:inherit;font:inherit;padding:6px 0;cursor:pointer;font-variant-numeric:tabular-nums}'
   +'.upk.upk-sheet .upk-cal-g button{padding:10px 0;font-size:15px}'
   +'.upk-cal-g button.upk-off{color:var(--muted,#888)}'
   +'.upk-cal-g button.upk-td{border-color:var(--fg,#222)}'
   +'.upk-cal-g button.upk-on{background:var(--fg,#222);color:var(--surface,#fff)}'
   +'.upk-cal-g button:hover:not(:disabled){background:var(--wash,#f0eee8)}'
   +'.upk-cal-g button.upk-on:hover{background:var(--fg,#222)}'
   +'.upk-cal-g button:disabled{opacity:.3;cursor:default}'
   +'.upk-cal-n{margin-top:6px;font-size:12px;color:var(--muted,#666)}'
   +'.dp-btn{min-width:7em}.cust .dp-btn{flex:1 1 auto;text-align:left}';
  document.head.appendChild(css);

  function narrow(){ return (window.innerWidth||document.documentElement.clientWidth)<=620; }
  function vp(){ var v=window.visualViewport; return v?{t:v.offsetTop,l:v.offsetLeft,w:v.width,h:v.height}:{t:0,l:0,w:window.innerWidth,h:window.innerHeight}; }
  /* 用來在重畫後找回同一個選單：id、data-*、aria-label 都相同 */
  function sigOf(el){ var a=[el.tagName]; if(el.id)a.push('#'+el.id); Array.prototype.forEach.call(el.attributes,function(x){ if(/^data-/.test(x.name)||x.name==='aria-label')a.push(x.name+'='+x.value); }); return a.join('|'); }
  function refind(sig,tag){ var all=document.querySelectorAll(tag||'select'); for(var i=0;i<all.length;i++)if(sigOf(all[i])===sig)return all[i]; return null; }
  /* 指到的位置上有沒有選單：選單本身不吃點擊（pointer-events:none），改看最上層元素是不是包著它 */
  function hitSelect(x,y){ var top=document.elementFromPoint(x,y); if(!top||(POP&&POP.contains(top)))return null; var all=document.querySelectorAll('select'); for(var i=0;i<all.length;i++){ var s=all[i]; if(s.disabled||s.multiple||s.size>1)continue; var r=s.getBoundingClientRect(); if(!r.width||!r.height)continue; if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&(top===s||top.contains(s)))return s; } return null; }

  function close(back){ if(!POP)return; var s=SRC; if(POP._bd)POP._bd.remove(); POP.remove(); POP=null; SRC=null; SIG=null; KIND=''; if(back&&s&&s.isConnected&&!narrow())try{ s.focus({preventScroll:true}); }catch(_){} }

  function place(p,anchor){
    if(narrow()){ p.classList.add('upk-sheet'); var bd=document.createElement('div'); bd.className='upk-bd'; document.body.appendChild(bd); p._bd=bd; document.body.appendChild(p); var v0=vp(); p.style.maxHeight=Math.round(v0.h*0.72)+'px'; return; }
    document.body.appendChild(p);
    var v=vp(), r=anchor.getBoundingClientRect(), m=8;
    p.style.width='max-content'; var nat=p.offsetWidth+2, mx=v.w-2*m; var w=Math.min(Math.max(r.width,nat,p._minW||0),mx); if(nat>mx)p.classList.add('wrap'); p.style.width=w+'px'; p.style.maxWidth=mx+'px'; /* 寬度貼合選項文字，至少和欄位一樣寬，放不下才換行 */
    var left=Math.min(Math.max(v.l+m,r.left),v.l+v.w-w-m); p.style.left=left+'px';
    var cap=p._cap||1e9, need=Math.min(p.scrollHeight,cap), below=Math.min(v.t+v.h-r.bottom-(left+w>v.l+v.w-88?88:m),cap), above=Math.min(r.top-v.t-m,cap); /* 清單最高 _cap，多的在清單內捲動 */
    if(need<=below||below>=above){ p.style.top=(r.bottom+2)+'px'; p.style.maxHeight=Math.max(120,below-2)+'px'; }
    else { var h=Math.min(need,above-2); p.style.top=(r.top-2-h)+'px'; p.style.maxHeight=h+'px'; }
  }
  function head(title){ var h=document.createElement('div'); h.className='upk-h'; h.innerHTML='<span></span><button type="button" class="upk-x" aria-label="關閉">×</button>'; h.firstChild.textContent=title||''; h.lastChild.addEventListener('click',function(ev){ ev.stopPropagation(); close(true); }); return h; }

  /* ---- 下拉選單 ---- */
  function openSel(s){
    close(false); SRC=s; SIG=sigOf(s); KIND='sel';
    var p=document.createElement('div'); p.className='upk'; p.setAttribute('role','dialog');
    var title=s.getAttribute('aria-label')||''; if(narrow())p.appendChild(head(title));
    var l=document.createElement('div'); l.className='upk-l'; l.setAttribute('role','listbox'); l.tabIndex=-1; if(title)l.setAttribute('aria-label',title);
    var cur=null, ops=s.options;
    for(var i=0;i<ops.length;i++){ var o=ops[i], txt=o.text;
      var ph=o.value===''&&/…$/.test(txt); if(ph&&s.value==='')continue; /* 提示項（改日期…）沒有選別的值時不列，選了別的值才列出來當「清除」 */ var b=document.createElement('button'); b.type='button'; b.className='upk-o'+(o.className?' '+o.className:'')+(ph?' ph':''); b.setAttribute('role','option'); b.dataset.v=o.value; b.disabled=o.disabled;
      b.innerHTML='<span class="ck"></span><span></span>'; b.lastChild.textContent=txt;
      if(o.selected&&!ph){ b.firstChild.textContent='✓'; b.setAttribute('aria-selected','true'); cur=b; }
      l.appendChild(b); }
    p.appendChild(l);
    l.addEventListener('click',function(ev){ var b=ev.target.closest('.upk-o'); ev.stopPropagation(); if(!b||b.disabled)return; pick(b.dataset.v); });
    l.addEventListener('mousemove',function(ev){ var b=ev.target.closest('.upk-o'); if(b&&!b.disabled)act(l,b,false); });
    p.style.fontSize=getComputedStyle(s).fontSize; p._minW=0; p._cap=Math.round(13*parseFloat(p.style.fontSize||14)*1.45+8); place(p,s); POP=p; /* 字級跟欄位一樣；最多約 12 列高 */
    var first=cur||l.querySelector('.upk-o:not(:disabled)'); if(first){ act(l,first,true); }
    try{ l.focus({preventScroll:true}); }catch(_){}
    l.addEventListener('keydown',function(ev){ var bs=Array.prototype.filter.call(l.querySelectorAll('.upk-o'),function(x){return !x.disabled}), a=l.querySelector('.upk-o.upk-act'), i=bs.indexOf(a);
      if(ev.key==='ArrowDown'){ ev.preventDefault(); act(l,bs[Math.min(bs.length-1,i+1)]||bs[0],true); }
      else if(ev.key==='ArrowUp'){ ev.preventDefault(); act(l,bs[Math.max(0,i-1)]||bs[0],true); }
      else if(ev.key==='Home'){ ev.preventDefault(); act(l,bs[0],true); }
      else if(ev.key==='End'){ ev.preventDefault(); act(l,bs[bs.length-1],true); }
      else if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); if(a)pick(a.dataset.v); }
      else if(ev.key==='Escape'){ ev.preventDefault(); close(true); }
      else if(ev.key==='Tab'){ close(true); } });
  }
  function act(l,b,scroll){ if(!b)return; var o=l.querySelector('.upk-o.upk-act'); if(o)o.classList.remove('upk-act'); b.classList.add('upk-act'); if(scroll)try{ b.scrollIntoView({block:'nearest'}); }catch(_){} }
  function pick(v){ var s=SRC, sig=SIG; close(true); if(!s||!s.isConnected)s=refind(sig); if(!s){ hint('畫面剛更新，請再選一次'); return; } if(s.disabled){ hint('正在寫入或更新日曆，請稍後再選'); return; } if(s.value===v)return; s.value=v; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); }

  /* ---- 自訂日期：小月曆 ---- */
  function offMap(){ var m={}; try{ (state.holidays||[]).forEach(function(h){ if(/國定假日/.test(h.description||''))m[SM.eventDate(h).date]=h.summary||'國定假日'; }); }catch(_){} return m; }
  function openCal(btn){
    close(false); SRC=btn; SIG=sigOf(btn); KIND='upk-cal';
    var inp=document.getElementById(btn.dataset.dp), today=SM.nowTaipei().slice(0,10), val=(inp&&inp.value)||'', off=offMap();
    var mon=(val||today).slice(0,7);
    var p=document.createElement('div'); p.className='upk'; p.setAttribute('role','dialog'); p.setAttribute('aria-label','選日期');
    if(narrow())p.appendChild(head('自訂日期'));
    var c=document.createElement('div'); c.className='upk-cal'; c.tabIndex=-1; p.appendChild(c);
    function draw(){ var y=+mon.slice(0,4), mo=+mon.slice(5,7), d1=new Date(y,mo-1,1), n=new Date(y,mo,0).getDate(), h='';
      h+='<div class="upk-cal-h"><button type="button" data-cm="-1" aria-label="上個月"'+(mon<=today.slice(0,7)?' disabled':'')+'>‹</button><span>'+y+' 年 '+mo+' 月</span><button type="button" data-cm="1" aria-label="下個月">›</button></div><div class="upk-cal-g">';
      '日一二三四五六'.split('').forEach(function(w){ h+='<span class="wd">'+w+'</span>'; });
      for(var k=0;k<d1.getDay();k++)h+='<span></span>';
      for(var d=1;d<=n;d++){ var ds=mon+'-'+String(d).padStart(2,'0'), wd=new Date(y,mo-1,d).getDay(), isOff=wd===0||wd===6||!!off[ds];
        h+='<button type="button" data-cd="'+ds+'" class="'+(isOff?'upk-off ':'')+(ds===today?'upk-td ':'')+(ds===val?'upk-on':'')+'"'+(ds<today?' disabled':'')+' title="'+esc(md(ds)+' 週'+'日一二三四五六'[wd]+(off[ds]?'｜'+off[ds]:wd===0||wd===6?'｜週末':''))+'">'+d+'</button>'; }
      h+='</div><div class="upk-cal-n">灰字是週末或國定假日，今天加框</div>'; c.innerHTML=h; }
    draw();
    c.addEventListener('click',function(ev){ ev.stopPropagation(); var b=ev.target.closest('button'); if(!b||b.disabled)return;
      if(b.dataset.cm){ var y=+mon.slice(0,4), m=+mon.slice(5,7)+(+b.dataset.cm); if(m<1){m=12;y--;} if(m>12){m=1;y++;} mon=y+'-'+String(m).padStart(2,'0'); draw(); return; }
      if(b.dataset.cd){ var bt=SRC&&SRC.isConnected?SRC:refind(SIG,'button'), i2=bt&&document.getElementById(bt.dataset.dp); close(true); if(!bt||!i2){ hint('畫面剛更新，請再選一次'); return; } i2.value=b.dataset.cd; bt.textContent=md(b.dataset.cd)+' 週'+SM.wdName(b.dataset.cd); } });
    c.addEventListener('keydown',function(ev){ if(ev.key==='Escape'){ ev.preventDefault(); close(true); } });
    p._minW=280; place(p,btn); POP=p; try{ c.focus({preventScroll:true}); }catch(_){}
  }

  /* ---- 事件：一律在 window 捕捉階段先處理，原本頁面的點擊、拖曳不會看到這次點擊 ---- */
  function eat(ev){ ev.preventDefault(); ev.stopPropagation(); if(ev.stopImmediatePropagation)ev.stopImmediatePropagation(); }
  window.addEventListener('pointerdown',function(ev){
    if(POP){ if(POP.contains(ev.target))return; close(false); EAT=Date.now(); eat(ev); return; }
    if(ev.button>0)return;
    var s=hitSelect(ev.clientX,ev.clientY); if(!s)return;
    DOWN={s:s,x:ev.clientX,y:ev.clientY,id:ev.pointerId}; if(ev.pointerType==='mouse')eat(ev); else ev.stopPropagation();
  },true);
  window.addEventListener('mousedown',function(ev){ if(DOWN||(EAT&&Date.now()-EAT<800))eat(ev); },true);
  window.addEventListener('pointerup',function(ev){ if(!DOWN||ev.pointerId!==DOWN.id)return; var d=DOWN; DOWN=null; if(Math.abs(ev.clientX-d.x)>10||Math.abs(ev.clientY-d.y)>10)return; eat(ev); EAT=Date.now(); if(!d.s.disabled)openSel(d.s); },true);
  window.addEventListener('pointercancel',function(){ DOWN=null; },true);
  window.addEventListener('pointerup',function(ev){ if(POP||!(writing||busy))return; var x=ev.clientX, y=ev.clientY, el=document.elementFromPoint(x,y), b=el&&el.closest&&el.closest('[data-w]'); if(!(b&&b.disabled))b=Array.prototype.filter.call(document.querySelectorAll('select:disabled'),function(s){ var r=s.getBoundingClientRect(); return r.width&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom; })[0]||null; /* 選單本身不吃點擊，改看位置 */ if(b&&b.disabled)hint(writing?'正在寫入日曆，這筆寫完再選':'正在讀取日曆，讀完再選'); },true); /* v3.83：寫入或讀取中點到鎖住的選單或按鈕，跳提示，不再沒反應（維修行程管理器 12/12） */
  window.addEventListener('click',function(ev){
    if(EAT&&Date.now()-EAT<600){ EAT=0; eat(ev); return; } /* 打開那一下的點擊（手機會在手指放開後補一次 click）不能落到剛打開的清單上 */
    if(POP&&POP.contains(ev.target))return;
    var b=ev.target.closest&&ev.target.closest('[data-dp]'); if(b&&!b.disabled){ eat(ev); openCal(b); }
  },true);
  window.addEventListener('keydown',function(ev){ var t=ev.target; if(POP||!t||t.tagName!=='SELECT'||t.disabled)return;
    if(ev.key==='Enter'||ev.key===' '||ev.key==='ArrowDown'||ev.key==='ArrowUp'||ev.key==='F4'){ eat(ev); openSel(t); } },true);
  window.addEventListener('scroll',function(ev){ if(POP&&!POP.classList.contains('upk-sheet')&&!(ev.target&&ev.target.nodeType===1&&POP.contains(ev.target)))close(false); },true);
  window.addEventListener('resize',function(){ if(POP&&!POP.classList.contains('upk-sheet'))close(false); });
})();

/* ---- 開頁 ---- */
/* v1.94：開頁門檻——同一天、上次掃描不到 5 分鐘就只顯示快取，不重掃（星星提醒也一併略過）；換日、超過 5 分鐘、按「重讀日曆」照常讀 */
var FRESH_MIN=5;
function ageMin(st){ var t=Date.parse(String(st||'').replace(' ','T')+':00+08:00'); return isNaN(t)?1e9:Math.max(0,Math.floor((Date.now()-t)/60000)); }
SH=shLoad(); /* v3.06：先用這台裝置上次讀到的會議資料 */
var c=load(), age=c?ageMin(c.fullTime||c.stampTime):1e9; /* v2.13：開頁門檻只看上次完整掃描，不看切回分頁的輕量重讀 */
if(c&&c.today){ state=c; if(!state.events.company)state.events.company=[]; render();
  if(c.today===SM.nowTaipei().slice(0,10)&&age<FRESH_MIN){ status('<span class="ok">已更新</span><span>'+esc(c.stampTime||'')+'（'+age+' 分鐘前；'+FRESH_MIN+' 分鐘內重開不重新讀取；要最新資料請按「重新讀取」）</span>'); }
  else { status('<span class="st">先顯示上次結果（'+esc(c.stampTime||'')+'），正在重新讀取</span>'); scan(); } }
else { render(); scan(); }
})();

