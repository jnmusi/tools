/* 頁面共用的狀態與存在這台裝置的資料（事件、選到哪天、完成標記、提示） */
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
var mcp=null, busy=false, writing=false, asking=null, smLock=false; var PLAN='Max'; /* v3.86 規格 v4.28【三】第 16 條 (13)：目前方案。改方案時改這個常數（'Ultra' 或 'Max'）；'Max' 時才生效的限制見 RS.MAX */ /* v3.86：asking 已不再設定（規劃排程不呼叫 Claude），留著給沿用的判斷式 */ /* v1.85：smLock＝規劃排程進行中（問方向、等 Claude、排法未寫入），下方版面反灰不可點 */
var state={events:{},holidays:[],today:'',stampTime:''};
var EVX={}, sel=0, undo=null, model=null, drag=null, tips=loadTips(), view=null;
var LETTER=['A','B','C'];
var toastT=null, xp={}, sf='all', sc='all'; /* v1.45：sc＝待安排第二排的分類（日曆）篩選 */
/* v1.12：既定事件（不是 Claude 建的）可「本機標記完成」，只記在這個瀏覽器、不改日曆，用來清待辦與容量 */
var LD_KEY='tools-schedule-localdone-v1', ldone=(function(){ try{return JSON.parse(localStorage.getItem(LD_KEY)||'{}')||{}}catch(e){return {}} })();
function saveLd(){ try{ var cut=SM.addDays(SM.nowTaipei().slice(0,10),-60); Object.keys(ldone).forEach(function(k){ if(ldone[k]<cut)delete ldone[k]; }); localStorage.setItem(LD_KEY,JSON.stringify(ldone)); }catch(e){} }
/* v1.86：只讀日曆（公司帳號、家庭）的事件可「忽略」：收進已完成；定時事件逐筆選照扣或不計時間，預設不扣；只記在這台裝置，保留 60 天 */ var IGN_KEY='tools-schedule-ignore-v1', ign=(function(){ try{return JSON.parse(localStorage.getItem(IGN_KEY)||'{}')||{}}catch(e){return {}} })(); function saveIgn(){ try{ var cut=SM.addDays(SM.nowTaipei().slice(0,10),-60); Object.keys(ign).forEach(function(k){ if(!ign[k]||ign[k].d<cut)delete ign[k]; }); localStorage.setItem(IGN_KEY,JSON.stringify(ign)); }catch(e){} } function canIgn(e){ return !!e.ro&&!e.holiday&&!e.isLeave&&!e.isMakeup&&!e.lvDone&&!e.lvRec&&!e.isStarRem; } /* v2.65：小孩日曆改唯讀後，星星提醒仍不給任何框（星星冒險規格第九章第 10 條） */ function ignTk(e){ var on=!!e.ignored, h='<label class="ldl'+(on?' on':'')+'" title="略過這件並收進已完成；只記在這台裝置，不改日曆"><input type="checkbox" class="tk ld" data-w data-ign="'+esc(e.id)+'"'+(on?' checked':'')+' aria-label="'+(on?'取消忽略：':'忽略：')+esc(e.title)+'">'+(on?'已忽略':'忽略')+'</label>'; if(on&&!e.allday)h+='<select class="igc" data-w data-igc="'+esc(e.id)+'" aria-label="這段時間要不要扣：'+esc(e.title)+'"><option value="0"'+(e.keepCount?'':' selected')+'>不計時間</option><option value="1"'+(e.keepCount?' selected':'')+'>計入時間</option></select>'; return h; } function canSelf(e){ return canLocal(e)&&!e.ro&&!e.localDone&&e.fixedWhy!=='有其他與會者'&&e.fixedWhy!=='由他人發起'&&(e.allday||e.overdue); } /* v1.26：全天或逾期的純自建事件，完成寫回日曆 */
function canLocal(e){ return !e.fmtBad&&!e.legacy&&!e.noCount&&!e.pastFixed&&!e.holiday&&e.kind!=='claude'&&!e.oldRev&&!e.isLeave&&!e.isMakeup&&!e.isAlarm&&!e.isNoChurch&&!e.isNoOp&&!e.isWs&&!e.check&&!e.done; } /* v1.10：待安排篩選（全部／逾時／逾期／今天） */ /* v1.9：卡片預設收合，xp 記住展開的卡 */

function save(){ try{localStorage.setItem(CACHE_KEY,JSON.stringify(state))}catch(e){} }
function load(){ try{var s=localStorage.getItem(CACHE_KEY);return s?JSON.parse(s):null}catch(e){return null} }
function loadTips(){ try{return JSON.parse(localStorage.getItem(TIP_KEY)||'{}')||{}}catch(e){return {}} }
function saveTips(){ try{ var k=Object.keys(tips); if(k.length>400)k.slice(0,k.length-400).forEach(function(x){delete tips[x]}); localStorage.setItem(TIP_KEY,JSON.stringify(tips)); }catch(e){} }
function hash(s){ var h=0; s=String(s||''); for(var i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0} return (h>>>0).toString(36); }
function tipKey(e){ return e.id+'|'+hash(e.summary+'\n'+e.dsc.slice(0,600)); }
