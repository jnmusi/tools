/* 星星管理室 v12 平板畫面（星星駕駛艙 star/kid/ 載入）：只顯示正在計時的那一步、往上數的 mm:ss 與「參考 N 分」；
   沒在計時時顯示 texts.tablet_idle；一步完成時顯示 texts.tablet_done 10 秒。不顯示當天累計星數。
   每 meta.tablet_poll_sec 秒讀一次 live.json（手機寫的）。語音用 speechSynthesis（zh-TW）：開始、過一半、到參考時間各講一次。
   計時以 running.s 與本機時鐘算，兩台時鐘差不處理。 */
(function(){
'use strict';
var ST=window.STAR, SY=window.SYNC, AUTH=window.STAR_AUTH, fillT=window.STAR_TEXT;
var $=function(id){return document.getElementById(id)};
var POLL=Math.max(1,+ST.tabletPollSec||2)*1000, DONE_MS=10000;
var S={running:null,lastDoneKey:null,first:true,spoken:{},doneUntil:0,doneText:'',authLost:false,unlocked:false,lastRead:'',err:'',timer:null};
function T(key,vars){ return fillT(ST.texts[key]||'',Object.assign({kid:ST.kidName},vars||{})); }
function pad(n){ return String(n).padStart(2,'0'); }
function todayTP(){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day; }
function stepName(r){ return r.k+((+r.rep||1)>1?'（第'+r.rep+'次）':''); }

/* ---------- 語音：選 zh-TW 的聲音，沒有就任一 zh，再沒有用預設；utterance.lang 一律 zh-TW ---------- */
function pickVoice(){ try{ var vs=window.speechSynthesis.getVoices()||[], norm=function(v){return String(v.lang||'').replace('_','-');};
  return vs.filter(function(v){return /^zh-TW/i.test(norm(v))})[0]||vs.filter(function(v){return /^zh/i.test(norm(v))})[0]||null; }catch(e){ return null; } }
function speak(text){ if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return; try{ var u=new SpeechSynthesisUtterance(text); u.lang='zh-TW'; var v=pickVoice(); if(v)u.voice=v; window.speechSynthesis.speak(u); }catch(e){} }
/* iOS／Android 要使用者手勢才放行語音：登入後第一次點擊先講一個空字串 */
document.addEventListener('click',function(){ if(S.unlocked)return; S.unlocked=true; speak(''); render(); },true);

/* ---------- 螢幕保持亮 ---------- */
var lock=null;
async function keepAwake(){ try{ if(navigator.wakeLock&&document.visibilityState==='visible'){ lock=await navigator.wakeLock.request('screen'); } }catch(e){ lock=null; } }
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ keepAwake(); if(!S.authLost)poll(); } });

/* ---------- 每一步只講一次（鍵＝date|slot|k|rep|s） ---------- */
function voiceTick(now){ var r=S.running; if(!r)return; var key=[r.date,r.slot,r.k,r.rep||1,r.s].join('|'), el=now-Date.parse(r.s), sp=S.spoken[key];
  if(!sp){ sp=S.spoken[key]={start:true,half:false,ref:false};
    speak(r.untimed?T('voice_start_untimed',{step:stepName(r)}):T('voice_start',{step:stepName(r),min:r.ref}));
    if(!r.untimed&&r.ref){ if(el>=r.ref*30000)sp.half=true; if(el>=r.ref*60000)sp.ref=true; }
    return; }
  if(r.untimed||!r.ref)return;
  if(!sp.half&&el>=r.ref*30000){ sp.half=true; if(el<r.ref*60000){ speak(T('voice_half',{step:stepName(r)})); return; } }
  if(!sp.ref&&el>=r.ref*60000){ sp.ref=true; speak(T('voice_ref',{step:stepName(r)})); } }

function render(){ var now=Date.now(), r=S.running, step=$('tb-step'), clk=$('tb-clock'), ref=$('tb-ref'), dn=$('tb-done');
  var showDone=S.doneUntil>now;
  dn.hidden=!showDone; dn.textContent=showDone?S.doneText:'';
  if(r){ var el=Math.max(0,Math.floor((now-Date.parse(r.s))/1000));
    step.className='tb-step'; step.textContent=stepName(r);
    clk.hidden=false; clk.textContent=Math.floor(el/60)+':'+pad(el%60); clk.classList.toggle('over',!r.untimed&&!!r.ref&&el>r.ref*60);
    ref.hidden=!(!r.untimed&&r.ref); ref.textContent=!r.untimed&&r.ref?'參考 '+r.ref+' 分':''; }
  else { step.className='tb-step idle'; step.textContent=showDone?'':T('tablet_idle'); clk.hidden=true; clk.textContent=''; ref.hidden=true; }
  $('tb-try').hidden=!((r&&r['try'])||(showDone&&S.doneTry));
  $('tb-foot').textContent=(S.unlocked?'':'點一下畫面啟用語音｜')+'平板｜每 '+(POLL/1000)+' 秒更新'+(S.lastRead?'｜'+S.lastRead:'')+(S.err?'｜'+S.err:''); }
function tick(){ voiceTick(Date.now()); render(); }
setInterval(tick,250);

/* ---------- 讀 live.json ---------- */
async function poll(){ clearTimeout(S.timer); if(S.authLost)return;
  try{ var f=await SY.read(); S.err='';
    var t=new Date(); S.lastRead=pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds());
    S.running=f&&f.running?f.running:null;
    if(S.running&&S.running.date!==todayTP())S.running=null; /* 前一天沒按完成留下的，不顯示 */
    var ld=f&&f.lastDone?f.lastDone:null, lk=ld?JSON.stringify(ld):null;
    if(!S.first&&lk&&lk!==S.lastDoneKey){ S.doneText=T('tablet_done',{step:ld.k,stars:ld.stars==null?'—':ld.stars}); S.doneTry=!!ld['try']; S.doneUntil=Date.now()+DONE_MS; }
    if(!ld&&S.doneTry){ S.doneUntil=0; S.doneTry=false; } /* 結束試跑清掉了，平板也不再顯示試跑的完成 */
    S.lastDoneKey=lk; S.first=false; tick();
  }catch(e){
    if(AUTH.isAuthLost(e)){ authLost(); return; }
    S.err='讀不到同步檔（'+(e&&e.message?e.message:String(e))+'）';
    render(); }
  S.timer=setTimeout(poll,POLL); }
/* 權杖失效：全螢幕「點一下繼續」，點了重新登入再繼續輪詢 */
function authLost(){ S.authLost=true; clearTimeout(S.timer); var c=$('tb-cover'); c.hidden=false; c.textContent='點一下繼續'; }
$('tb-cover').addEventListener('click',async function(){ var c=$('tb-cover'); c.textContent='登入中…';
  try{ await AUTH.relogin(); S.authLost=false; c.hidden=true; keepAwake(); poll(); }
  catch(e){ c.textContent='點一下繼續（'+(e&&e.message?e.message:'登入沒有完成')+'）'; } });

keepAwake(); render(); poll();
window.STAR_TABLET={ state:S, poll:poll };
})();
