/* 讀日曆、星星提醒、切回分頁重讀、過時順延 */
'use strict';
/* ---- 掃描：5 個日曆（含公司帳號，唯讀）＋假日日曆，今天到往後 6 天 ---- */
async function scanCal(cal,start,end){ var out=[],token=null,pages=0,evs;
  do{ var inp={calendarId:cal,startTime:start+'T00:00:00+08:00',endTime:end+'T00:00:00+08:00',pageSize:250,orderBy:'startTime',timeZone:'Asia/Taipei'}; if(token)inp.pageToken=token;
      var p=await read('list_events',inp); evs=(p&&p.events)||[]; out=out.concat(evs); token=(p&&p.nextPageToken)||null; pages++;
  }while(token&&evs.length&&pages<12); if(token&&evs.length){ try{ logErr('掃描','日曆讀到 '+out.length+' 筆就停了（'+start+'～'+end+'），後面的事件沒讀到'); hint('有日曆事件太多、沒讀完（'+out.length+' 筆），見最近錯誤'); }catch(_){} } return out; } /* v3.05 L16：上限由 4 頁（約 1,000 筆）放寬到 12 頁，還有下一頁時記最近錯誤，不再靜靜截斷 */
function tpeT(x){ if(!x||!x.dateTime)return x; var d=String(x.dateTime); if(/\+08:00$/.test(d))return x; var t=Date.parse(d); if(isNaN(t))return x; var y={}; for(var k in x)y[k]=x[k]; y.dateTime=new Date(t+288e5).toISOString().slice(0,19)+'+08:00'; return y; } /* v2.71：建立回應的時間是 UTC，畫面一律換成台北時間，否則剛建的定時事件顯示成 00:30–04:00、後續合併算錯 */
function slim(ev){ return {updated:ev.updated||'',location:ev.location||'',useDefaultReminders:ev.useDefaultReminders,overrideReminders:ev.overrideReminders||null,id:ev.id,summary:ev.summary,description:ev.description,colorId:ev.colorId||'',start:tpeT(ev.start),end:tpeT(ev.end),htmlLink:ev.htmlLink,transparency:ev.transparency||(ev.availability==='AVAILABILITY_FREE'?'transparent':''),attendees:(ev.attendees||[]).map(function(a){return {email:a.email,self:!!a.self,resource:!!a.resource,responseStatus:a.responseStatus||''}}),organizer:ev.organizer?{email:ev.organizer.email,self:!!ev.organizer.self}:null,recurringEventId:ev.recurringEventId||'',recurrence:ev.recurrence||null,attachments:(ev.attachments||[]).map(function(a){return {fileUrl:a.fileUrl,title:a.title}})}; }
/* ---- 漏登與結算提醒：v2.41 起照「星星冒險 規格 v1.16」第九章（提醒規則 v1.10），參考實作為星星管理室頁的 remind，照抄不另定 ---- */
var remWarn='', R_HAS=null, R_OFF=null; /* v2.67：remind 讀到的星數／免登與國定假日 */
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
