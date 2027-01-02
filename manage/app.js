/* v14.0.0 成長管理室：底部三分頁「星星冒險／理財儲蓄／設定」。星星冒險按了一律回「現在」，頂列下面一排小分頁「現在／紀錄／本週」；
     原本右上選單的東西全部搬進「設定」（V.sub＝裡面的那一頁：news 在 ./news.js，music、lib、tickets 在 ./pages.js，其餘在這裡的 cfgHtml）。
     網址後面加 #news、#lib、#music、#tickets 直接開那一頁（#set 照舊開「本週」）。 */
/* （v13 的說明）星星管理室畫面：底部四分頁「現在／紀錄／本週／理財儲蓄」＋右上三條橫線選單；資料與動作全部在 ./core.js（window.MG）。
   「現在」頁不用捲動：主卡（步驟、碼表、現在完成幾顆、檢查、完成／暫停、回條）→ 接下來 → 三個數字 → 步驟格 → 最近一行。
   平板事件（他選了下一步、平板按暫停、平板沒回應）響提示音並唸一句（texts mgr_voice_*）；另一台手機的動作只跳頂部通知。每台手機各自開關（存本機）。
   程式只放中性的預設文字；步驟、時刻、提醒句都在設定試算表。
   v13.1.0：主卡「下一步」：平板選的 → 大人「換一步」選的 → 最近一個「現場完成」（eAt 最大；補登、手改時刻的不算）之後、照順序第一個還沒做的（排到最後再從頭，跳過 after 還沒輪到的）；
            右上選單「只看」（每台手機各自記，預設關）：主卡大按鈕變灰、出現「解鎖」，會寫入的動作一律擋下；
            紀錄頁點今天正在進行的那一格改到「現在」頁（試跑中先請結束試跑）；晚上開格與晚上試跑先選在家吃／外食；讀不到同步檔時狀態列有「去選檔」。
   v13.3.0：週六加星卡（設定表 meta sat_bonus_name、sat_bonus_stars；說明與按鈕字可由 texts sat_bonus_desc、sat_bonus_btn 覆寫）：真正的星期六才出現，
            在結算卡下面、今天卡上面；按下先確認，加上後 10 秒內一鍵撤回，之後小字「撤回」再確認；「本週」頁有入口。
            週末與放假日「今早」「今晚」兩張不用登記卡合成一張，兩個「還是要記」按鈕（時段限制照舊）；另一格的卡在週末與放假日不再標「未登記」。
   v13.4.0：存星目標由他在平板週六結算時選（本週頁只留小字「大人改目標」）；目標進度看可用星數。平板送來的申請（他想換／他想先存著）
            顯示在週六結算卡（「現在」頁，真正的週六）與本週頁的週六結算卡，分頁加紅點（週六在「現在」，週日到週五在「本週」）；
            有申請時「開始結算」先開預選好的確認頁（確認兌換／改選別的／存起來；按「先存著」的預選「他有提」），沒有申請照舊三步。
            兌換庫還沒上架時結算卡提醒「去上架」。平板送申請時響提示音並唸 texts mgr_voice_kidreq。
   v13.5.0：右上選單多一行「新聞」（畫面與動作在 ./news.js，這裡只留選單那一行與把抽屜、動作表交給它）。
   v13.6.0：「新聞」那一行從右上選單搬到「本週」分頁（兌換庫上面），選單不再有這一行。
   v13.7.3：重新打開時剛才在試跑先跳「剛才在試跑」抽屜（轉成正式／回到試跑／結束試跑，關掉就在「現在」頁留一張卡）；試跑中「現在」頁最上面一條說明（點了開「轉成正式／結束試跑」），
            試跑條多「轉成正式」；試跑抽屜標明練習、按鈕寫「試跑早上／試跑晚上」「在家吃（試跑）」，正式的格可以記時提醒去按「開始」；
            還沒選在家吃／外食時「開始今晚」「還是要記今晚」不再灰掉，按了跳抽屜問在家吃／外食。
   v13.7.4：晚歸找得到了：開始今晚（今晚卡、問在家吃／外食的抽屜、週末「還是要記今晚」、晚上試跑）在家吃／外食旁邊多一個「晚歸」開關，開格時一起帶進草稿；
            過了晚歸提問時刻（設定 ST.lateAsk，沒有就用晚上的 leave_n）還沒選晚歸時，改成大大的「今天晚歸嗎？」是／不是（都不預選），回答了才開始；
            記錄中的今晚，「現在」頁主卡下面一直有「晚歸 開／關」，還沒記任何一步、過了提問時刻又沒回答過時改問「今天晚歸嗎？」。
   v14.1.0：步驟設定照那一格的日期拿（steps from／until）；不給星的步驟（star_max 0）不寫 0 顆；平板暫停不限時的原因照實寫，不說會自動繼續。
   v14.2.0：手機直接調步驟與時間（資料與規則在 ./core.js、../star/engine.js）。點步驟格可以改時間（只管今天／以後都照新的）、今天不要這步；步驟格最後一格「＋」把今天沒有的步驟加進來；
            點三個數字格中間那格改離家、聽故事、熄燈的時刻（晚上步驟都做完就換成離熄燈幾分）；照參考時間來不及時那格變色、寫會超過幾分，每一格唸一次；
            這幾個時刻與起點、終點的「選時刻」都用同一個時鐘面板（ckHtml，24 小時制）；設定多一頁「步驟時間」（./pages.js）；到了開放時刻「開始今晚」自己亮起來。
   v14.3.0：「改這一格」沒改就離開不留草稿（./core.js reopenCell、leaveEdit）；已送出、又有修改還沒更新的格，今日卡、週末合卡、另一格的卡都標出來、可以點進去，
            現在頁上面多一條（更新日曆紀錄／放棄修改／不改了）。「步驟時間」分平日、假日，點步驟看檢查清單（planMinSheet）。 */
/* v13.7.0：等候中（等候步驟有 ends_on）且等的那一步還沒做、沒被 after 擋住時，主卡「下一步」預設就是那一步（大人「換一步」選的照舊優先）；
            計時步驟的主卡多一個「其他」（同點步驟格，有取消計時、其實是別步），原本只有完成／暫停。 */
/* v14.5.0 電腦版：視窗寬 1024 以上換一種排法（左選單、兩欄、抽屜變成中間的視窗），畫面在 ./pc.js、樣式在 ./pc.css；資料與動作同一套，1023 以下完全照舊。
            這裡只留接點：PC() 問現在是不是電腦版、renderAll 與 renderSheet 先問一次、跨過 1024 時換排法不丟打到一半的字、Esc 關視窗。
   v14.6.0 寬版：視窗寬 1600 以上，現在、紀錄、本週合成一頁四欄，理財儲蓄三欄（WIDE()，排法在 ./pc.js 的 star）。V.tab 還是記 now／log／week（最後用到哪一塊），縮窄時回到那一頁。 */
(function(){
'use strict';
var MG=window.MG, ST=MG.ST, E=MG.E, UI=MG.UI, RUN=MG.RUN, NET=MG.NET, ENV=window.MANAGE_ENV||{};
var esc=MG.esc, pad=MG.pad, md=MG.md, wd=MG.wd, nowTP=MG.nowTP, WD=MG.WD;
var $=function(id){ return document.getElementById(id); };
var HASH=String(location.hash||'').slice(1), SUBS=['news','lib','music','times','tickets'];
var V={tab:HASH==='set'?'week':SUBS.indexOf(HASH)>=0?'cfg':'now', sub:SUBS.indexOf(HASH)>=0?HASH:null, sheet:null, page:null, nextPick:{}, idleMode:null, late:null, tick:[], open:{}, pick:{}, simN:0, rangeSeen:false};
var MQ=window.matchMedia('(min-width:1024px)'), PCV=null; /* v14.5.0 電腦版的畫面（./pc.js） */
var WQ=window.matchMedia('(min-width:1600px)'); /* v14.6.0 寬版 */
function PC(){ return !!PCV&&MQ.matches; }
function WIDE(){ return PC()&&WQ.matches; }
function nowName(){ return WIDE()?'「星星冒險」':'「現在」頁'; }
/** 換頁後回到最上面；寬版的星星冒險是同一頁，改成把那一塊捲進來、給焦點（從左選單點的只回最上面） */
function toTop(el){ if(WIDE()&&starTab()&&!(el&&el.closest&&el.closest('#side'))){ PCV.go(V.tab); return; } var m=$('main'); if(m)m.scrollTop=0; }
function devName(){ return PC()?'這台電腦':'這支手機'; }

/* ---------- 小工具 ---------- */
var IC={
 menu:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
 x:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 now:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 3h6"/></svg>',
 log:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
 week:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
 money:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8v3l2.5 3v10a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V9L8 6z"/><path d="M8 6h8"/><circle cx="12" cy="14.5" r="2.6"/></svg>',
 cfg:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
 chk:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 car:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
};
var STAR='★';
function hmOf(ms){ return nowTP(ms).hm; }
function hmsOf(ms){ var t=nowTP(ms); return t.hm+':'+pad(t.sec); }
function mmss(s){ s=Math.max(0,Math.floor(s)); return pad(Math.floor(s/60))+':'+pad(s%60); }
function refTxt(ref){ return +ref>0&&+ref<1?Math.round(+ref*60)+' 秒':ref+' 分'; }
function shortName(df){ return df.short||Array.from(String(df.k)).slice(0,2).join(''); } /* 兩字短名：steps short，沒填取名稱前兩字 */
function starSfx(r){ return r&&r.stars!=null?' '+STAR+r.stars:''; }
function projTxt(r){ return r.noStar?'不計星':STAR+' '+(r.stars==null?'—':r.stars); }
function slotName(slot){ return slot==='M'?'早上':'晚上'; }
function slotWord(kp){ if(kp.date===(MG.M&&MG.M.today))return kp.slot==='M'?'今早':'今晚'; return md(kp.date)+' '+slotName(kp.slot); }
function T(k,vars,def){ var t=ST.texts[k]; return t?MG.T(k,vars):window.STAR_TEXT(def||'',vars||{}); }
function nm(st){ return E.nameOf(st); }
function btn(a,label,cls,attrs){ return '<button type="button" class="'+(cls||'opt')+'" data-a="'+a+'"'+(attrs||'')+'>'+label+'</button>'; }
function dA(o){ var s=''; Object.keys(o||{}).forEach(function(k){ if(o[k]!=null)s+=' data-'+k+'="'+esc(o[k])+'"'; }); return s; }
function counts(df){ return df&&(df.kind==='timed'||df.kind==='untimed'); }
/* v14.2.0 離家、聽故事、熄燈的時刻一律問引擎（MG.goalNow＝當天選的 > 長期 > 設定表；週末與放假日當天沒選就沒有），跟平板同一個來源 */
function goalName(g){ return g==='leave'?MG.R_NEW.out||'出門':g==='story'?MG.R_NEW.story||'故事':'熄燈'; }
function midGoal(x){ return x.slot==='M'?'leave':ST.sleepAt&&(nightDone(x)||E.storyState(ST,'N',x.date,x.d,Date.now())==='skip')?'sleep':'story'; } /* v14.7.0 記了沒聽故事就看熄燈 */
function minsUntil(hm){ var n=nowTP(), a=MG.hm2m(n.hm)*60+n.sec, b=MG.hm2m(hm)*60; return Math.ceil((b-a)/60); }

/* ---------- 提示音、震動、語音（每台手機各自開關，存本機） ---------- */
var CHIME_KEY='mg-chime', VOICE_KEY='mg-voice', CHIME_FRESH=120000, CH={ctx:null}, SEEN={};
function onKey(k){ try{ return localStorage.getItem(k)!=='0'; }catch(e){ return true; } }
function setKey(k,on){ try{ localStorage.setItem(k,on?'1':'0'); }catch(e){} }
/* v13.1.0「只看」：這台手機鎖住主卡（預設關；存 '1' 才是開） */
var LOCK_KEY='mg-viewonly';
function lockOn(){ try{ return localStorage.getItem(LOCK_KEY)==='1'; }catch(e){ return false; } }
function chimeReady(){ return !!(CH.ctx&&CH.ctx.state==='running'); }
function chimeUnlock(){ if(chimeReady())return; try{ var AC=window.AudioContext||window.webkitAudioContext; if(!AC)return; if(!CH.ctx)CH.ctx=new AC(); var c=CH.ctx;
  if(c.state!=='running'&&c.resume){ var pr=c.resume(); if(pr&&pr.then)pr.then(function(){},function(){}); }
  var b=c.createBuffer(1,1,22050), src=c.createBufferSource(); src.buffer=b; src.connect(c.destination); src.start(0); }catch(e){} }
document.addEventListener('pointerdown',chimeUnlock,true); document.addEventListener('click',chimeUnlock,true);
try{ if(navigator.userActivation&&navigator.userActivation.hasBeenActive)chimeUnlock(); }catch(e){}
var CH_CYCLE=0.7, CH_NOTES=[[880,0],[1175,0.14],[1568,0.28]], CH_PEAK=0.5;
function chimeRep(){ var n=+ST.alertRepeat; return n>=1&&n<=10?Math.round(n):4; }
function chimeVib(rep){ var p=[]; for(var i=0;i<rep;i++)p.push(250,100,250,100); p.pop(); return p; }
function chimeBeep(rep){ var c=CH.ctx; if(!chimeReady())return false; try{ var t0=c.currentTime+0.02, out=c.destination;
  if(c.createDynamicsCompressor){ if(!CH.comp){ CH.comp=c.createDynamicsCompressor(); CH.comp.threshold.value=-6; CH.comp.ratio.value=8; CH.comp.connect(c.destination); } out=CH.comp; }
  for(var r=0;r<rep;r++)CH_NOTES.forEach(function(n){ var o=c.createOscillator(), g=c.createGain(), t=t0+r*CH_CYCLE+n[1]; o.type='triangle'; o.frequency.value=n[0]; g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(CH_PEAK,t+0.015); g.gain.exponentialRampToValueAtTime(0.0001,t+0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t+0.32); });
  return true; }catch(e){ return false; } }
function say(t){ if(!t||!onKey(VOICE_KEY)||!('speechSynthesis' in window))return false; try{ window.speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(t); u.lang='zh-TW'; u.rate=1.05; window.speechSynthesis.speak(u); return true; }catch(e){ return false; } }
var EV_TXT={req:['mgr_voice_kidreq','平板送來結算申請','他在平板送出結算申請'],pick:['mgr_voice_kidpick','選了{step}','他選了「{step}」'],kpause:['mgr_voice_kidpause','平板按了暫停','他在平板按了暫停'],offline:['mgr_voice_offline','平板沒有回應','平板沒有回應'],move:['mgr_voice_move','','平板開始計時'],kpask:['mgr_voice_kpask','{step}暫停很久了','{step} 暫停很久了，還要停就按「繼續暫停」']}; /* v14.11.0 kpask：會問一句的暫停到了提醒那一刻（工單 SK-026） */
/* v14.2.0 照參考時間會來不及：這支手機每一格唸一次（記在本機，重新整理不重唸），照語音開關；別的話還在唸或排著就等一下。剛打開時先等同步檔讀到，免得拿舊草稿算 */
var OVER_KEY='mg-overplan', BOOT=Date.now();
function overTick(){ var key=MG.M&&MG.liveKey(), d=key&&MG.fdGet(key), kp, n, o={}; if(!d||d.sys!==12||d.submitted||!onKey(VOICE_KEY)||document.visibilityState!=='visible'||(!NET.liveReadAt&&Date.now()-BOOT<15000))return; kp=MG.fkParts(key);
  if(!kp.isTry&&!MG.liveNow(kp.date,kp.slot,d))return; n=E.planOver(ST,kp.slot,kp.date,d,Date.now()); if(!n)return; try{ o=JSON.parse(localStorage.getItem(OVER_KEY)||'{}')||{}; }catch(e){} if(!E.overSay(ST,n,o[key]))return; /* 超過 meta overplan_say_min 分才唸 */
  if(Date.now()<(CH.sayAt||0)||(window.speechSynthesis&&window.speechSynthesis.speaking))return; if(!say(T('mgr_voice_overplan',{min:n},'照參考時間算，會超過 {min} 分鐘。')))return;
  Object.keys(o).forEach(function(k){ if(MG.fkParts(k).date!==kp.date)delete o[k]; }); o[key]=1; try{ localStorage.setItem(OVER_KEY,JSON.stringify(o)); }catch(e){} (UI.chimeLog=UI.chimeLog||[]).push({kind:'over',key:key,at:Date.now(),voice:n}); }
/* 平板事件：同一件事只響一次；超過 2 分鐘才讀到的不響（例如重開頁面） */
function tabletEvent(kind,key,at,info){ if(SEEN[key])return; SEEN[key]=1; if(at&&Date.now()-at>CHIME_FRESH)return;
  var tx=EV_TXT[kind]||['','',''], vars={step:(info&&info.step)||''}, rep=chimeRep(), sound=false, vib=false, spoken='';
  if(onKey(CHIME_KEY)){ sound=chimeBeep(rep); try{ if(navigator.vibrate)vib=!!navigator.vibrate(chimeVib(rep)); }catch(e){} }
  var line=tx[0]?T(tx[0],vars,tx[1]):''; if(line&&onKey(VOICE_KEY)){ spoken=line; CH.sayAt=Date.now()+4000+(onKey(CHIME_KEY)?rep*CH_CYCLE*1000:0); setTimeout(function(){ say(line); },onKey(CHIME_KEY)?Math.round(rep*CH_CYCLE*1000):0); }
  (UI.chimeLog=UI.chimeLog||[]).push({kind:kind,key:key,at:Date.now(),sound:sound,vib:vib,rep:rep,voice:spoken}); if(UI.chimeLog.length>30)UI.chimeLog.shift();
  toast(window.STAR_TEXT(tx[2],vars),'平板 · '+hmOf(Date.now()),kind==='offline'?'bad':''); }

/* ---------- 頂部通知 ---------- */
var toastT=null;
function toast(txt,who,cls){ var el=$('toast'); if(!el)return; el.className='toast on'+(cls?' '+cls:''); el.innerHTML=(who?'<div class="who">'+esc(who)+'</div>':'')+'<div>'+esc(txt)+'</div>'; clearTimeout(toastT); toastT=setTimeout(function(){ el.className='toast'; },3600);
  (UI.toastLog=UI.toastLog||[]).push({who:who||'',txt:txt,at:Date.now()}); if(UI.toastLog.length>40)UI.toastLog.shift(); }
var statusMsg={t:'',err:false};
/* v13.1.0 第三個參數 'pick'：讀不到同步檔，訊息後面加「去選檔」；清空狀態時，同步檔還沒選好就留著這一行 */
function setStatus(t,err,act){ if(!t&&NET.needPick){ t=NET.lastErr||'讀不到兩台同步檔'; err=true; act='pick'; } statusMsg={t:t||'',err:!!err,act:act||''}; var el=$('statusline'); if(el){ el.hidden=!statusMsg.t; el.className='statusline'+(statusMsg.err?' err':''); el.innerHTML=esc(statusMsg.t)+(statusMsg.act==='pick'?' '+btn('pickfiles','去選檔','mini'):''); } }

/* ---------- 核心回呼 ---------- */
var renderQ=false;
function render(){ if(renderQ)return; renderQ=true; Promise.resolve().then(function(){ renderQ=false; renderAll(); }); }
MG.setHooks({ render:render, toast:function(t){ toast(t); }, status:setStatus, chime:tabletEvent,
  other:function(o){ toast(o.text,'另一台手機 · '+hmOf(Date.now())); MG.feed('另一台',o.text); },
  tryChanged:function(){ render(); } });

/* ---------- 「現在」頁 ---------- */
function todoList(x){ var d=x.d, out=[];
  x.defs.forEach(function(df){ if(['timed','untimed','wait'].indexOf(df.kind)<0)return; var st=MG.findSt(d,df.k+'|1');
    if(st&&st.hold&&!st.e&&!st.st){ out.push({df:df,st:st,held:true}); return; }
    if(df.kind==='wait'&&df.endsOn&&MG.isRecorded(MG.findSt(d,df.endsOn+'|1')))return; /* 等的那一步已經開始：不用再等 */
    if(!MG.isRecorded(st)&&!(st&&st.mv))out.push({df:df,st:null}); });
  return out; }
function anyStepRecorded(x){ return x.d.steps.some(function(st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); return df&&(df.kind==='timed'||df.kind==='untimed'||df.kind==='wait'||df.kind==='story')&&MG.isRecorded(st); }); }
function nextOf(x){ var d=x.d, defs=x.defs;
  var anc=defs.filter(function(df){return df.kind==='anchor'})[0]; if(anc&&!anyStepRecorded(x)){ var as=MG.findSt(d,anc.k+'|1'); if(!as||!as.e)return {type:'anchor',df:anc}; }
  var todo=todoList(x).filter(function(t){ return !E.waitIdle(ST,x.slot,x.date,d,t.df); }); /* v14.2.0 等的那幾步今天都拿掉了：不提議先等候 */
  if(todo.length){
    var kp=UI.kidPick&&!MG.runningOf(d,x)?todo.filter(function(t){return t.df.k===UI.kidPick})[0]:null;
    if(kp){ var w=todo.filter(function(t){ return t.df.kind==='wait'&&t.df.endsOn===kp.df.k&&!t.st; })[0]; return {type:'step',t:w||kp,kid:kp,wait:w||null}; }
    var man=V.nextPick[x.key], mp=man&&todo.filter(function(t){return t.df.k===man})[0]; if(mp)return {type:'step',t:mp};
    var ok=function(t){ return !t.held&&!E.blockedAll(ST,x.slot,x.date,d,t.df).length; };
    /* v13.7.0 等候中（等候步驟有 ends_on）：等的那一步還沒做、沒被 after 擋住，就是預設的下一步（不再照表格順序挑到別的小步驟） */
    var wt=MG.waitingOf(d,x), wdf=wt&&E.defOf(ST,x.slot,wt.k,x.date,x.d), we=wdf&&wdf.endsOn?todo.filter(function(t){ return t.df.k===wdf.endsOn; })[0]:null; if(we&&ok(we))return {type:'step',t:we};
    /* v13.1.0：從最近一個現場完成的步驟往後找（排到最後再從頭）；還沒有現場完成的照順序第一個 */
    var lst=lastLive(x); if(lst){ var ks=defs.map(function(df){ return df.k; }), i0=ks.indexOf(lst.k);
      if(i0>=0)for(var j=1;j<ks.length;j++){ var kk=ks[(i0+j)%ks.length], tt=todo.filter(function(t){ return t.df.k===kk; })[0]; if(tt&&ok(tt))return {type:'step',t:tt}; } }
    var free=todo.filter(ok)[0];
    return {type:'step',t:free||todo[0]}; }
  var sto=defs.filter(function(df){return df.kind==='story'})[0]; if(sto){ var ss=MG.findSt(d,sto.k+'|1'); if(!MG.isRecorded(ss))return {type:'story',df:sto}; }
  var pt=defs.filter(function(df){return df.kind==='point'})[0]; if(pt){ var ps=MG.findSt(d,pt.k+'|1'); if(!ps||!ps.e)return {type:'point',df:pt}; }
  return {type:'done'}; }
/* v13.1.0 最近一個現場完成的計時／不計時步驟：完成毫秒（eAt）最大、而且跟完成時刻對得上；補登與手改時刻的沒有 eAt，不算 */
function lastLive(x){ var best=null; x.d.steps.forEach(function(st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d); if(!counts(df)||st.st||!st.e||st.eAt==null||E.hmOfMs(+st.eAt)!==st.e)return; if(!best||+st.eAt>+best.eAt)best=st; }); return best; }
/* 現在完成會拿幾顆（照 engine 算，不自己算） */
function projStars(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d), t=Date.now(), c=Object.assign({},st,{e:nowTP(t).hm}); if(st.sAt)c.eAt=t; if(c.pausedAt){ c.pausedMs=(+c.pausedMs||0)+(t-c.pausedAt); c.pausedAt=null; } return MG.sStars(x,df,c,false); }
function projQuick(x,df){ var t=Date.now(), h=nowTP(t).hm; return MG.sStars(x,df,{k:df.k,rep:1,s:h,e:h,sAt:t,eAt:t,came:'yes'},false); }
function pastLeave(x){ var lc=E.leaveCapOf(ST,x.slot,x.date,x.d); return lc&&E.pastLeave(lc,nowTP().hm)?(ST.texts.mgr_past_leave||MG.LCAP_TAG):''; }
function echoHtml(){ var ok=NET.actAt&&Date.now()-NET.actAt<120000; if(!ok)return '<div class="echo"></div>';
  var pend=MG.pendingCount(); if(pend&&!(NET.syncOkAt>NET.actAt))return '<div class="echo">送出中…</div>';
  var tg=MG.tabletGot(), a='<span class="ok">'+IC.chk+'另一台已同步</span>';
  if(tg===true)a+='<span class="ok">'+IC.chk+'平板已收到</span>'; else if(tg===false&&MG.tabletState().known)a+='<span class="dim">平板還沒收到</span>';
  return '<div class="echo">'+a+'</div>'; }
function clockTick(id,s0,pms,pat,refMin,cd){ V.tick.push(function(){ var el=$(id); if(!el)return; var sec=((pat||Date.now())-s0-pms)/1000; el.textContent=cd?cdTxt(sec,refMin):mmss(sec); el.classList.toggle('over',!!refMin&&sec>refMin*60);
  if(cd&&$('hproj'))$('hproj').textContent=cdMsg(sec,refMin); }); }
/* v14.10.0 倒數型步驟（steps countdown）：主卡顯示剩下的時間，到 0:00 停住、提醒檢查進度 */
function cdTxt(sec,ref){ return mmss(Math.max(0,Math.ceil(ref*60-sec))); }
function cdMsg(sec,ref){ return sec>=ref*60?'檢查進度':'時間到就停'; }
function runCard(x,st){ var df=E.defOf(ST,x.slot,st.k,x.date,x.d), kd=df.kind, ref=kd==='timed'?E.refOf(df,st):null, paused=!!st.pausedAt, sk=MG.skey(st), s0=+st.sAt-MG.segNet(st), pms=MG.runPms(st);
  var cd=ref!=null&&df.countdown!=null, refL=cd?'倒數 '+refTxt(ref)+(x.slot==='M'&&ST.dl&&ST.dl.stop?'，最晚 '+ST.dl.stop+' 收':''):ref!=null?'參考 '+refTxt(ref)+(df.refAlt!=null&&st['var']==='alt'?'（'+esc(df.refAltLabel)+'）':''):(df.deadline&&ST.dl&&ST.dl.stop?'收尾 '+ST.dl.stop:'不計時');
  var ck=MG.checksOf(x,st), got=(st.chk||[]).filter(function(i){return i<ck.length}).length;
  var ckl=ck.length?'<div class="ckline">檢查 '+got+'/'+ck.length+'<span class="dots">'+ck.map(function(c,i){ return '<i class="'+((st.chk||[]).indexOf(i)>=0?'on':'')+'"></i>'; }).join('')+'</span><span>按完成時逐項確認</span></div>':'';
  clockTick('hclock',s0,pms,st.pausedAt||0,ref,cd);
  var p=projStars(x,st), lv=pastLeave(x);
  if(!cd)V.tick.push(function(){ var el=$('hproj'); if(!el)return; var q=projStars(x,st); el.textContent=projTxt(q); });
  var sec0=((st.pausedAt||Date.now())-s0-pms)/1000;
  if(paused){ var why=st.pzReason||((st.reasons||[]).slice(-1)[0])||'', kpb=st.kpb&&st.kpo===st.kpb.id;
    var ka=MG.kpAskOf(x,st), asked=!!ka&&Date.now()>=ka.ask, left=function(){ return mmss(Math.max(0,ka.end-Date.now())/1000); }; /* v14.11.0 會問一句的暫停：到了提醒那一刻多一顆「繼續暫停」，並寫還有多久接著計時 */
    V.tick.push(function(){ var el=$('hpz'); if(el)el.textContent=mmss((Date.now()-st.pausedAt)/1000); if(ka){ var e2=$('hpk'); if(e2)e2.textContent=left(); if(!asked&&Date.now()>=ka.ask)renderAll(); } });
    return '<div class="card hero pause" id="hero"><div><div class="hname">'+esc(nm(st))+'</div><div class="hsub">暫停中'+(why?' · '+esc(why):'')+(kpb?' · 平板的暫停，'+MG.kpbNote(st):'')+' · 已停 <span id="hpz" class="num">'+mmss((Date.now()-st.pausedAt)/1000)+'</span>'+(asked?' · <b><span id="hpk" class="num">'+left()+'</span> 後接著計時</b>':'')+'</div></div>'
      +'<div class="hline"><div class="clock" id="hclock">'+(cd?cdTxt(sec0,ref):mmss(sec0))+'</div><div class="proj">碼表停住<b>'+esc(refL)+'</b></div></div>'
      +'<div class="acts">'+btn('act','繼續','big b-warn',dA({act:'nresume',k:sk}))+(asked?btn('act','繼續暫停','big b-sec',dA({act:'nkpmore',k:sk})):'')+btn('step','其他','big b-sec',dA({k:sk}))+'</div>'+echoHtml()+'</div>'; }
  return '<div class="card hero run" id="hero"><div><div class="hname">'+esc(nm(st))+'</div><div class="hsub">'+esc(st.s)+' 開始'+(E.segsOf(st).length?'（補做）':'')+' · '+esc(refL)+'</div></div>'
    +'<div class="hline"><div class="clock'+(ref&&sec0>ref*60?' over':'')+'" id="hclock">'+(cd?cdTxt(sec0,ref):mmss(sec0))+'</div><div class="proj">'+(cd?'不計星':'現在完成')+(lv&&!cd?' <span class="tagw">'+esc(lv)+'</span>':'')+'<b id="hproj">'+(cd?cdMsg(sec0,ref):projTxt(p))+'</b></div></div>'
    +ckl+'<div class="acts">'+btn('done','完成','big b-pri',dA({k:sk}))+(kd==='timed'?btn('sheet','暫停','big b-sec',dA({s:'pause',k:sk})):'')+btn('step','其他','big b-sec',dA({k:sk}))+'</div>'+echoHtml()+'</div>'; }
function moveCard(x,st){ var sk=MG.skey(st), go=st.mv&&st.mv.go, df=E.defOf(ST,x.slot,st.k,x.date,x.d), ref=df.kind==='timed'?E.refOf(df,st):null;
  if(!go){ var au=MG.mvAuto(st); V.tick.push(function(){ var el=$('hmv'); if(el)el.textContent=String(Math.max(0,Math.ceil((au-Date.now())/1000))); });
    return '<div class="card hero wait" id="hero"><div><div class="hname">'+esc(nm(st))+'</div><div class="hsub">等他搬好平板、在平板按開始</div></div><div class="hline"><div class="clock"><span id="hmv">'+Math.max(0,Math.ceil((au-Date.now())/1000))+'</span><small> 秒</small></div><div class="proj">後自動開始'+(ref!=null?'<b>參考 '+refTxt(ref)+'</b>':'')+'</div></div><div class="acts">'+btn('act','現在開始','big b-pri',dA({act:'nmvgo',k:sk}))+btn('act','取消','big b-sec',dA({act:'nmvx',k:sk}))+'</div>'+echoHtml()+'</div>'; }
  var at=+st.sAt; V.tick.push(function(){ var el=$('hmv'); if(el)el.textContent=String(Math.max(0,Math.ceil((at-Date.now())/1000))); if(Date.now()>=at)render(); });
  return '<div class="card hero wait" id="hero"><div><div class="hname">'+esc(nm(st))+'</div><div class="hsub">平板倒數中，'+esc(hmsOf(at))+' 開始計時</div></div><div class="hline"><div class="clock"><span id="hmv">'+Math.max(0,Math.ceil((at-Date.now())/1000))+'</span><small> 秒</small></div><div class="proj">後開始'+(ref!=null?'<b>參考 '+refTxt(ref)+'</b>':'')+'</div></div><div class="acts">'+btn('act','取消開始','big b-sec wide',dA({act:'nmvx',k:sk}))+'</div>'+echoHtml()+'</div>'; }
function stepSub(x,df){ if(df.kind==='wait')return '等候，不計星'+(E.endsOn(df,x.d)?'，「'+esc(df.endsOn)+'」開始時結束':'');
  var a=[]; if(df.kind==='timed'){ var ref=E.refOf(df,{'var':x.d.refVar==='alt'?'alt':null}); a.push((df.countdown!=null?'倒數 ':'參考 ')+refTxt(ref)+(df.refBy==='day'?'（今天改的）':'')); } else a.push(df.deadline?'截止型'+(ST.dl&&ST.dl.stop?'，收尾 '+ST.dl.stop:''):'不計時，做完按一下');
  if(df.move)a.push('要先搬平板'); return a.join(' · '); }
function waitLine(x){ var w=MG.waitingOf(x.d,x); if(!w)return ''; return '<div class="waitln">等候「'+esc(nm(w))+'」中 · '+esc(w.s)+' 起'+btn('act','結束等候','mini',dA({act:'nfinish',k:MG.skey(w)}))+'</div>'; }
function heroHtml(x){ var d=x.d, ru=MG.runningOf(d,x), sb=MG.standbyOf(d);
  if(ru&&MG.mvPending(ru))return moveCard(x,ru);
  if(!ru&&sb)return moveCard(x,sb);
  if(ru)return runCard(x,ru);
  var n=nextOf(x);
  if(n.type==='anchor'){ var ob=d.obs||{}, sw=ob.wake||ob.selfWake||ob.wakeBy==='self', needMode=x.slot==='N'&&!d.modeSet, dis=needMode?' disabled':'';
    return '<div class="card hero" id="hero"><div class="hsub">先記</div><div><div class="hname">'+esc(n.df.k)+'</div><div class="hsub">'+(needMode?'先選在家吃或外食，再記時刻':'記下時刻，再開始第一步')+'</div></div>'
      +(x.slot==='M'?'<div class="seg">'+btn('act','叫醒的',(ob.wakeBy==='call'&&!sw?'on':''),dA({act:'nwakeby',v:'call'}))+btn('act','自己醒了',(sw?'on':''),dA({act:'nwakeby',v:'self'}))+'</div>':'')
      +(x.slot==='N'?modeSeg('act',d.modeSet?d.mode:null,function(m){ return {act:'nmode',v:m}; }):'')
      +'<div class="acts">'+btn('act','記現在 '+nowTP().hm,'big b-pri',dA({act:'nmark',k:n.df.k+'|1'})+dis)+btn('time','選時刻','big b-sec',dA({k:n.df.k+'|1',f:'e'})+dis)+'</div>'+echoHtml()+'</div>'; }
  if(n.type==='story'){ var lv=MG.goalNow(x,'story'), left=lv?minsUntil(lv):null;
    return '<div class="card hero run" id="hero"><div class="hsub">最後一步</div><div><div class="hname">'+esc(n.df.k)+'</div><div class="hsub">'+(lv?(left>0?'離 '+esc(lv)+' 還有 '+left+' 分，可以先開始':'時間到了'):'聽完記有聽或沒聽')+'</div></div>'+waitLine(x)
      +'<div class="acts">'+btn('heard','有聽','big b-pri',dA({k:n.df.k+'|1',v:'y'}))+btn('heard','沒聽','big b-sec grow1',dA({k:n.df.k+'|1',v:'n'}))+'</div>'+echoHtml()+'</div>'; }
  if(n.type==='point')return '<div class="card hero" id="hero"><div class="hsub">收尾</div><div><div class="hname">'+esc(n.df.k)+'</div><div class="hsub">記下時刻再收尾送出</div></div>'+waitLine(x)
      +'<div class="acts">'+btn('pointnow','記現在 '+nowTP().hm,'big b-pri',dA({k:n.df.k+'|1'}))+btn('time','選時刻','big b-sec',dA({k:n.df.k+'|1',f:'e'}))+'</div><div class="row1">'+btn('sheet','不記時刻，直接收尾','link',dA({s:'finish'}))+'</div>'+echoHtml()+'</div>';
  if(n.type==='done')return '<div class="card hero" id="hero"><div><div class="hname">步驟都記好了</div><div class="hsub">看一下總星與特殊狀況，再送出</div></div><div class="acts">'+btn('sheet','收尾送出','big b-dark',dA({s:'finish'}))+'</div>'+echoHtml()+'</div>';
  var t=n.t, df=t.df, k1=df.k+'|1', main;
  if(n.wait){ main=btn('act','開始等候','big b-pri',dA({act:'nstart',k:k1}))+btn('act','直接開始'+esc(n.kid.df.k),'big b-sec grow1',dA({act:'nstart',k:n.kid.df.k+'|1'})); }
  else if(t.held)main=btn('act','繼續','big b-pri',dA({act:'ndlgo',k:k1}))+btn('sheet','換一步','big b-sec',dA({s:'pick'}));
  else if(df.kind==='wait')main=btn('act','開始等候','big b-pri',dA({act:'nstart',k:k1}))+btn('sheet','換一步','big b-sec',dA({s:'pick'}));
  else if(df.kind==='untimed'&&!df.deadline&&!df.move){ var q=projQuick(x,df); main=btn('quick','做完了'+starSfx(q),'big b-pri',dA({k:k1}))+btn('sheet','換一步','big b-sec',dA({s:'pick'})); }
  else main=btn('act',df.kind==='timed'?'開始計時':'開始','big b-pri',dA({act:'nstart',k:k1}))+btn('sheet','換一步','big b-sec',dA({s:'pick'}));
  var lab=n.kid?'<span class="kid">平板：他選了'+(n.wait?'「'+esc(n.kid.df.k)+'」，先等候':'')+'</span>':t.held?'暫停中，可以繼續':'下一步';
  return '<div class="card hero" id="hero"><div class="hsub">'+lab+'</div><div><div class="hname">'+esc(df.k)+'</div><div class="hsub">'+stepSub(x,df)+'</div></div>'+waitLine(x)+'<div class="acts">'+main+'</div>'+echoHtml()+'</div>'; }
function nextCard(x){ var ru=MG.runningOf(x.d,x); if(!ru||MG.mvPending(ru))return '';
  var n=nextOf(x);
  if(n.type!=='step')return '<div class="card next"><div class="nb"><div class="lab">接下來</div><div class="nt">'+(n.type==='done'?'這步做完就收尾送出':esc(n.df.k))+'</div></div></div>';
  return '<div class="card next"><div class="nb"><div class="lab">'+(n.kid?'<span class="kid">平板：他選了</span>':'接下來')+'</div><div class="nt">'+esc(n.t.df.k)+'</div></div>'+btn('sheet','換','nbtn',dA({s:'pick'}))+'</div>'; }
/* v14.2.0 晚上的步驟都做完了（等候不算；晚歸只看晚歸也要做的） */
function nightDone(x){ return !MG.runningOf(x.d,x)&&!MG.standbyOf(x.d)&&!todoList(x).some(function(t){ return t.df.kind!=='wait'&&(!x.d.late||t.df.late); }); }
/* v14.2.0 三個數字格：大字、小字各固定行高，長短不同也對齊。中間那格點了改時刻；照參考時間來不及時變色、寫會超過幾分 */
function midParts(x){ var g=midGoal(x), at=MG.goalNow(x,g), left=at?minsUntil(at):0, ov=at&&g!=='sleep'?E.planOver(ST,x.slot,x.date,x.d,Date.now()):0;
  return {g:g,ov:ov,b:!at?'選時間':left>0?left+'<small> 分</small>':'到了',s:!at?'今天'+esc(goalName(g)):ov?'會超過 '+ov+' 分':'離'+esc(goalName(g))+' '+esc(at)}; }
function numsHtml(x){ var sc=x.sc, todo=todoList(x).filter(function(t){ return t.df.kind!=='wait'&&!t.held; }).length, m=midParts(x);
  V.tick.push(function(){ var el=$('nmid'); if(!el)return; var q=midParts(x), b=el.querySelector('b'), t=el.querySelector('span'); if(b.innerHTML!==q.b)b.innerHTML=q.b; if(t.textContent!==q.s)t.innerHTML=q.s; el.classList.toggle('ov',!!q.ov); });
  return '<div class="nums"><div class="num"><b>'+STAR+' '+sc.total+'<small> / '+sc.full+'</small></b><span>'+(x.slot==='M'?'今早':'今晚')+'已拿</span></div>'
    +'<button type="button" class="num tap'+(m.ov?' ov':'')+'" id="nmid" data-a="when"'+dA({g:m.g,key:x.key})+'><b>'+m.b+'</b><span>'+m.s+'</span><i class="vh">，點了改時刻</i></button>'
    +'<div class="num"><b>'+todo+'<small> 步</small></b><span>還沒做</span></div></div>'; }
function stripDefs(x){ return x.defs.filter(function(df){ return df.kind!=='anchor'&&df.kind!=='point'; }); }
function stripHtml(x){ var d=x.d;
  /* v14.2.0 今天拿掉的步驟留在原位變灰；最後一格「＋」今天加一步 */
  var off=E.offSteps(ST,x.slot,x.date,d).map(function(o){ return o.k; }), all=stripDefs(x).concat(E.offSteps(ST,x.slot,x.date,d)).sort(function(a,b){ return a.order-b.order; });
  return '<div class="card strip" id="strip">'+all.map(function(df){ if(off.indexOf(df.k)>=0)return '<button type="button" class="si off" data-a="step"'+dA({k:df.k+'|1'})+' aria-label="'+esc(df.k)+'，今天不要"><span class="e">'+esc(shortName(df))+'</span><i>不要</i></button>';
    var st=MG.findSt(d,df.k+'|1'), c='', lab='', r=st?MG.sStars(x,df,st,false):null;
    if(st){ if(st.st==='skip'){ c='skip'; lab=df.kind==='story'?'沒聽':'沒做'; }
      else if(st.st==='prev'){ c='done'; lab='前晚'; } else if(st.st==='adult'){ c='done'; lab='代做'; } else if(st.st==='early'){ c='done'; lab=starSfx(r).trim()||'早做'; }
      else if(df.kind==='story'&&st.heard){ c='done'; lab='有聽'; }
      else if(st.e){ c='done'; lab=df.kind==='wait'?(E.durOf(st)!=null?E.durOf(st)+'分':'好'):(r&&r.stars!=null?STAR+r.stars:'好'); }
      else if(st.hold||st.pausedAt){ c='pause'; lab='暫停'; }
      else if(st.mv&&!st.s){ c='run'; lab='待命'; }
      else if(st.s){ c='run'; lab=df.kind==='wait'?'等候':'計時'; } }
    if(!lab&&df.refBy){ lab=(df.refBy==='day'?'今天':'已改')+df.ref+'分'; if(lab.length>7)lab=lab.slice(0,-1); c+=' adj'; }
    return '<button type="button" class="si '+c+(UI.kidPick===df.k&&!(st&&st.e)?' kidp':'')+'" data-a="step"'+dA({k:df.k+'|1'})+' aria-label="'+esc(df.k)+'"><span class="e">'+esc(shortName(df))+'</span><i>'+esc(lab)+'</i></button>'; }).join('')+'<button type="button" class="si plus" data-a="sheet"'+dA({s:'add',key:x.key})+' aria-label="今天加一步"><span class="e">＋</span><i>加</i></button></div>'; }
function feedHtml(x){ var f=(UI.nflash||{})[x.key];
  if(f&&Date.now()-f.at<MG.UNDO_MS){ var st=f.sk?MG.findSt(x.d,f.sk):null, canU=st&&MG.canUnfin(x,st)&&UI.nundoF&&UI.nundoF.sk===f.sk&&Date.now()-UI.nundoF.at<MG.UNDO_MS, busy=st&&st.busy;
    V.tick.push(function(){ var el=$('undoN'); if(el)el.textContent=String(Math.max(0,Math.ceil((f.at+MG.UNDO_MS-Date.now())/1000))); if(Date.now()-f.at>=MG.UNDO_MS)render(); });
    return '<div class="flash" id="flash"><span>'+IC.chk+' '+esc(f.text)+(f.stars!=null?' '+STAR+f.stars:'')+'</span>'+(st&&counts(E.defOf(ST,x.slot,st.k,x.date,x.d))?btn('busy','大人沒空','ftg'+(busy?' on':''),dA({k:f.sk})):'')+(canU?btn('act','撤銷 <span id="undoN">'+Math.max(0,Math.ceil((f.at+MG.UNDO_MS-Date.now())/1000))+'</span>','fu',dA({act:'nunfin',k:f.sk})):'')+'</div>'; }
  var fd=UI.feed; return '<div class="feed" id="feed">'+(fd?'最近：<b>'+esc(fd.who)+'</b> '+esc(hmOf(fd.at))+' '+esc(fd.txt):'')+'</div>'; }
function liveCellHtml(x){ return lockHero(heroHtml(x))+liveLate(x)+nextCard(x)+numsHtml(x)+stripHtml(x)+feedHtml(x); }
/* v14.8.0（工單 SK-018）做到一半不做了：先列出哪幾步再確認。v14.9.0（工單 SK-022）入口從最下面的按鈕收進左上角的選單（slotSheet、daySheet），「記<名稱>」也是（名稱讀設定表） */
function gdCan(){ return !!MG.M&&!!MG.GDN&&!UI.try&&!MG.groundNow(); } /* 已經在記的那一筆：「現在」頁上面那張卡可以再記、撤回 */
function gdRow(){ return gdCan()?btn('sheet','記'+esc(MG.GDN)+'<span class="rv">›</span>','row',dA({s:'ground'})):''; }
function endRow(x){ var n=x.live&&!x.s?MG.restOf(x).length:0; return n?btn('sheet',(x.slot==='M'?'今早':'今晚')+'到這裡<span class="rv">剩 '+n+' 步 ›</span>','row',dA({s:'endrest',key:x.key})):''; }
function daySheet(){ return MG.M?H3(md(MG.M.today)+' 週'+WD[wd(MG.M.today)])+(gdRow()||'<div class="hsub">現在沒有可以按的</div>'):''; }
function endrestSheet(){ var key=sheetKey(), x=MG.nctx(key), rs=MG.restOf(x), w=x.slot==='M'?'今早':'今晚'; if(!x.live||!rs.length)return '';
  return H3(w+'到這裡？')+'<div class="meta">下面 '+rs.length+' 步會記「沒做」。已經做完的星星都保留。</div><div class="sums">'+rs.map(function(q){ return '<div class="sum"><span>'+esc(q.k)+(q.rep>1?'（第 '+q.rep+' 次）':'')+'</span><b>'+(q.on?'做到一半':'還沒做')+'</b></div>'; }).join('')+'</div>'
    +(x.defs.some(function(q){ return q.kind==='story'; })?'<div class="hint">故事不會跟著記，收尾時再選有聽或沒聽。</div>':'')+'<div class="g2 mt">'+btn('close','繼續做','opt')+btn('endrest','記沒做，去收尾','opt pri',dA({key:key}))+'</div>'; }
/* v14.8.0 在家規矩（名稱＝MG.GDN，沒填就不出現）：「現在」頁最上面一張卡；還沒有記時只留一顆小按鈕 */
function gdDay(d){ return (+d.slice(5,7))+'/'+(+d.slice(8,10))+'（'+WD[wd(d)]+'）'; }
function gdPay(g){ var e=MG.groundWeekEnd(g.date); return gdDay(MG.addDays(e,-6))+'到 '+gdDay(e)+'那週的零用錢不發'; }
function groundCard(){ var g=MG.groundNow(); if(!g)return ''; return '<div class="card idlecard" id="ground"><div class="irow"><div class="grow"><div class="t">'+esc(MG.GDN)+'到 '+gdDay(g.end)+'</div><div class="hsub">'+(g.reason?esc(g.reason)+'<br>':'')+(MG.M.today<=MG.groundWeekEnd(g.date)?gdPay(g)+'<br>':'')+'步驟和星星照常</div></div>'+btn('sheet','看','mini',dA({s:'groundsee'}))+'</div></div>'; }
function groundSheet(){ var M=MG.M; if(!M||!MG.GDN)return ''; var gd=V.gd||(V.gd={date:M.today,reason:''});
  return H3('記'+esc(MG.GDN))+'<div class="field"><label>哪天宣布的</label><div class="seg">'+['今天','昨天','前天'].map(function(t,i){ var d=MG.addDays(M.today,-i); return btn('gdate',t,gd.date===d?'on':'',dA({v:d})); }).join('')+'</div></div>'
    +'<div class="field"><label>原因（選填）</label><input type="text" id="gdwhy" maxlength="30" value="'+esc(gd.reason)+'"></div>'
    +'<div class="sums"><div class="sum"><span>'+esc(MG.GDN)+'到</span><b>'+gdDay(MG.groundEnd(gd.date))+'</b></div></div><div class="hint">'+gdPay(gd)+'。步驟和星星照常，平板不會顯示。</div>'
    +'<button type="button" class="primary" data-a="gdsave"'+(UI.gdBusy?' disabled':'')+'>寫進日曆</button>'; }
function groundseeSheet(){ var g=MG.groundNow(); if(!g)return ''; return H3(esc(MG.GDN)+'到 '+gdDay(g.end))+'<div class="sums"><div class="sum"><span>宣布</span><b>'+gdDay(g.date)+'</b></div><div class="sum"><span>原因</span><b>'+esc(g.reason||'沒有寫')+'</b></div></div><div class="hint">'+gdPay(g)+'。</div>'
    +btn('sheet','再記一次'+esc(MG.GDN),'opt wide mt',dA({s:'ground'}))+'<div class="g2 mt">'+(g.url?'<a class="opt" href="'+esc(g.url)+'" target="_blank" rel="noopener">在日曆打開</a>':'<span></span>')+btn('sheet','記錯了，撤回','opt danger',dA({s:'groundundo',key:g.id}))+'</div>'; }
function groundundoSheet(){ var id=V.sheet.key, g=(MG.M.ground||[]).filter(function(q){ return q.id===id; })[0]; if(!g)return ''; return H3('撤回這筆'+esc(MG.GDN)+'？')+'<div class="meta">會刪掉日曆上 '+gdDay(g.date)+'那一筆。</div><div class="g2">'+btn('close','保留','opt')+btn('gdundo','撤回','opt danger',dA({key:id}))+'</div>'; }
/* v13.1.0 晚餐在家吃／外食（樣式同早上的叫醒的／自己醒了）；cur＝已選的（null＝還沒選，兩個都不亮） */
function modeSeg(a,cur,data){ return '<div class="seg">'+['在家','外食'].map(function(m){ return btn(a,m==='在家'?'在家吃':'外食',cur===m?'on':'',dA(data(m))); }).join('')+'</div>'; }
/* v13.7.4 晚歸：過了提問時刻（ST.lateAsk，沒有用晚上的 leave_n）才大大地問；cur＝true／false／null（null＝還沒選） */
function lateAskAt(){ return ST.lateAsk||E.planVal('story',nowTP().date)||((ST.leave||{}).N||{}).at||null; }
function hasLateN(){ return E.hasLate(ST,'N',nowTP().date); } /* v14.1.0 今晚有沒有晚歸也要做的步驟 */
function lateAsk(){ var a=lateAskAt(); return !!(hasLateN()&&a&&MG.hm2m(nowTP().hm)>=MG.hm2m(a)); }
function lateRow(a,cur,data,ask){ if(!hasLateN())return '';
  if(ask)return '<div class="lateq"><div class="lq">今天晚歸嗎？</div><div class="seg">'+btn(a,'是，晚歸',cur===true?'on':'',dA(data(true)))+btn(a,'不是',cur===false?'on':'',dA(data(false)))+'</div></div>';
  return '<div class="laterow">'+btn(a,'晚歸 <b>'+(cur?'開':'關')+'</b>','latechip'+(cur?' on':''),dA(data(!cur)))+'<span>只算晚歸步驟</span></div>'; }
function idleLate(){ return lateRow('idlelate',V.late,function(v){ return {v:v?'1':'0'}; },lateAsk()); }
/* v13.7.4 記錄中的今晚：主卡下面的晚歸開關（還沒記步驟又過了提問時刻、沒回答過就問） */
/* v14.7.0 今晚沒有聽故事：等同故事那一步記「沒聽」，再按一次改回還沒記；記了有聽就不出現（工單 SK-017） */
function storyChip(x){ var df=x.defs.filter(function(q){ return q.kind==='story'; })[0], st=df&&MG.findSt(x.d,df.k+'|1'), off=!!st&&st.st==='skip'; if(!df||(st&&st.heard))return '';
  return btn('act','今晚沒有'+esc(df.k)+(off?' ✓':''),'latechip'+(off?' on':''),dA(off?{act:'nundo',k:df.k+'|1'}:{act:'nheard',k:df.k+'|1',v:'n'})+' aria-pressed="'+off+'"'); }
function liveLate(x){ var d=x.d, sc; if(x.slot!=='N')return ''; sc=storyChip(x); if(!hasLateN())return sc?'<div class="card latecard"><div class="laterow">'+sc+'</div></div>':''; var ask=lateAsk()&&!d.lateSet&&!d.late&&!d.steps.length;
  return '<div class="card latecard">'+(ask?lateRow('act',null,function(v){ return {act:'nlateset',v:v?'1':'0'}; },true):lateRow('act',!!d.late,function(){ return {act:'nlate'}; },false).replace(/<span>[^<]*<\/span><\/div>$/,sc+'</div>'))+'</div>'; }
/* v13.1.0「只看」：主卡大按鈕變灰、最下面一行「解鎖」（動作在點擊處理那裡擋） */
function lockHero(h){ if(!lockOn()||!h)return h; var i=h.lastIndexOf('</div>');
  return h.replace(/^<div class="card (hero|idlecard)/,'<div class="card $1 locked')
    .slice(0,i+(' locked'.length))+'<div class="lockrow"><span>只看中，主卡不能按</span>'+btn('unlock','解鎖','mini')+'</div></div>'; }

/* 不在記錄時段（補登、改已送出的格、過了時段的今天）：列出每一步，點了改 */
function editorHtml(key,inPage){ var x=MG.nctx(key), d=x.d, kp=MG.fkParts(key);
  var h='<div class="card edhd"><div class="irow"><div class="grow"><div class="t">'+md(x.date)+' 週'+WD[wd(x.date)]+' '+slotName(x.slot)+(d.asWed?'（照週三）':'')+'</div><div class="hsub">'+(x.local?(x.s?'日曆上 '+STAR+' '+x.s.n+'，下面的修改還沒更新':'草稿，還沒送出'):x.s?'日曆上的紀錄（改了會存成草稿）':'還沒登記')+(x.live?'':' · 補記：時刻用選的')+'</div></div><div class="bigstar">'+STAR+' '+x.sc.total+'<small> / '+x.sc.full+'</small></div></div>';
  if(x.slot==='N')h+='<div class="seg">'+['在家','外食'].map(function(m){ return btn('act',m==='在家'?'在家吃':'外食',d.mode===m?'on':'',dA({act:'nmode',v:m,key:key})); }).join('')+'</div>';
  h+='</div><div class="card list">';
  var shown={};
  x.defs.forEach(function(df){ var st=MG.findSt(d,df.k+'|1'); shown[df.k+'|1']=1; h+=rowHtml(x,df,st,key); });
  d.steps.forEach(function(st){ var sk=MG.skey(st); if(shown[sk])return; var df=E.defOf(ST,x.slot,st.k,x.date,x.d); if(!df)return; h+=rowHtml(x,df,st,key); });
  h+='</div><div class="g2">'+btn('sheet',x.s?'更新日曆紀錄':'收尾送出','opt pri',dA({s:'finish',key:key}))+(x.local?btn('sheet',x.s?'放棄修改':'清除草稿','opt danger',dA({s:'clear',key:key})):x.s?btn('editx','不改了','opt'):'<span></span>')+'</div>';
  return h; }
/* v14.3.0 已送出的格又打開來改（「現在」頁）：最上面說清楚日曆上已經有了、改的還沒更新 */
function sentBar(x){ if(x.isTry||!x.s)return ''; var w=x.slot==='M'?'今早':'今晚'; return '<div class="card idlecard okl" id="sentbar"><div class="irow"><div class="grow"><div class="t">'+w+'已送出 '+STAR+' '+x.s.n+' / '+x.s.full+'</div><div class="hsub">'+(x.local?'下面的修改還沒更新到日曆':'要改哪一步就點哪一步，沒改就離開不會留下東西')+'</div></div>'+(x.local?'<span class="badge run">有修改</span>':btn('editx','不改了','mini'))+'</div>'
  +(x.local?'<div class="g2">'+btn('sheet','更新日曆紀錄','opt pri',dA({s:'finish',key:x.key}))+btn('sheet','放棄修改','opt danger',dA({s:'clear',key:x.key}))+'</div>':'')+'</div>'; }
function stText(x,df,st){ if(!st)return ''; var r=MG.sStars(x,df,st,false), kd=df.kind;
  if(kd==='anchor'||kd==='point')return st.e||st.s||'';
  if(kd==='story')return st.heard?'有聽':st.st==='skip'?'沒聽':'';
  var stt={skip:'沒做',prev:'前晚做好',adult:'大人代做',early:'早醒先做'}[st.st]||'';
  var t=stt||(st.s&&st.e?MG.rangeText(st)+'（'+E.durOf(st)+' 分）':st.s?st.s+(st.hold?' 起，暫停中':kd==='wait'?' 起，等候中':st.pausedAt?' 起，暫停中':' 起，計時中'):st.mv?'待命中':kd==='untimed'&&st.e?(st.e!=='—'&&df.deadline?st.e+' 完成':'完成'):'');
  return t+(st.busy?' · 大人沒空':'')+(r.overridden?' · 改過':''); }
function rowHtml(x,df,st,key){ var r=st?MG.sStars(x,df,st,false):null, sk=st?MG.skey(st):df.k+'|1';
  return '<button type="button" class="lrow" data-a="step"'+dA({k:sk,key:key})+'><span class="ln">'+esc(st?nm(st):df.k)+'</span><span class="lv">'+esc(stText(x,df,st)||'—')+'</span><span class="ls">'+(r&&r.stars!=null?STAR+r.stars:'')+'</span></button>'; }

/* 舊制格（生效日前）的編輯 */
function oldEditorHtml(key){ var o=MG.oldCtx(key), d=o.d;
  var h='<div class="card edhd"><div class="irow"><div class="grow"><div class="t">'+md(o.date)+' 週'+WD[wd(o.date)]+' '+slotName(o.slot)+'（舊制）</div><div class="hsub">'+(o.local?'草稿，還沒送出':o.s?'日曆上的紀錄 '+o.slot+'+'+o.s.n:'還沒登記')+'</div></div></div>';
  if(o.slot==='N')h+='<div class="seg">'+['在家','外食'].map(function(m){ return btn('oact',m==='在家'?'在家吃':'外食',d.mode===m?'on':'',dA({key:key,op:'mode',v:m})); }).join('')+'</div>';
  if(o.slot==='M'){ var ob=d.obs||{}, sw=ob.wake||ob.selfWake||ob.wakeBy==='self'; h+='<div class="seg">'+btn('oact','叫醒的',ob.wakeBy==='call'&&!sw?'on':'',dA({key:key,op:'wakeby',v:'call'}))+btn('oact','自己醒了',sw?'on':'',dA({key:key,op:'wakeby',v:'self'}))+'</div><div class="seg">'+MG.MOODS.map(function(m){ return btn('oact',m,ob.mood===m?'on':'',dA({key:key,op:'mood',v:m})); }).join('')+'</div>'; }
  h+='</div><div class="card list">'+o.ord.map(function(k){ var v=d.st[k]||'', t=v==='略'?(MG.STORY[k]?'沒聽':'沒做'):v==='聽'?'有聽':v==='忘'?'忘了記':v||(d.mn[k]!=null?d.mn[k]+' 分':''); if(v&&v!=='略'&&v!=='聽'&&v!=='忘'&&d.mn[k]!=null)t+='（'+d.mn[k]+' 分）'; if(d.bz[k])t+=' · 大人沒空';
    return '<button type="button" class="lrow" data-a="ostep"'+dA({key:key,k:k})+'><span class="ln">'+esc(k)+'</span><span class="lv">'+esc(t||'—')+'</span><span class="ls"></span></button>'; }).join('')+'</div>';
  h+='<div class="card">';
  if(!o.s){ var n=d.n!=null?d.n:o.ref?o.ref.stars:null; h+='<div class="lab">星數（大人決定）</div><div class="g4">'+[0,1,2,3].map(function(q){ return btn('oact',STAR+' '+q+(o.ref&&o.ref.stars===q?'<small> 照時間</small>':''),n===q?'on':'',dA({key:key,op:'pickn',v:q})); }).join('')+'</div>'; }
  else h+='<div class="hsub">已登記 '+o.slot+'+'+o.s.n+'，這次只更新紀錄</div>';
  h+='<div class="hint">'+(o.ref?'照時間算是 '+o.ref.stars+' 顆：'+esc(o.ref.why)+'。':'時間不夠算不出建議，由大人決定。')+'</div>';
  if(o.F.ovs.length||o.F.keepOld.length)h+='<div class="lab">比平常久的步驟</div><div class="chips">'+o.F.ovs.map(function(v){ return btn('oact',esc(v.k)+' 多 '+v.over+' 分',d.sugOff[v.k]?'':'on',dA({key:key,op:'sug',k:v.k})); }).join('')+o.F.keepOld.map(function(k){ return btn('oact',esc(k)+'（之前記的）',d.sugOff[k]?'':'on',dA({key:key,op:'sug',k:k})); }).join('')+'</div>';
  h+='<div class="lab">特殊狀況</div><div class="chips">'+MG.SITU[o.slot].concat(d.situ.filter(function(t){return MG.SITU[o.slot].indexOf(t)<0})).map(function(t){ return btn('oact',esc(t),d.situ.indexOf(t)>=0?'on':'',dA({key:key,op:'situ',v:t})); }).join('')+'</div>';
  h+='<div class="field"><label>備註</label><input type="text" data-in="onote" data-key="'+esc(key)+'" value="'+esc(d.note||'')+'" placeholder="整格的備註（選填）"></div>';
  if(o.slot==='N'&&d.st[MG.R_OLD.story]==='略')h+='<div class="field"><label>沒聽時他的反應</label><input type="text" data-in="oreact" data-key="'+esc(key)+'" value="'+esc((d.obs||{}).react||'')+'"></div>';
  h+='<button type="button" class="primary" data-a="osubmit"'+dA({key:key})+'>'+(o.s?'更新日曆紀錄':'送出到日曆')+'</button>'+(o.local?btn('sheet',o.s?'放棄修改':'清除草稿','opt danger wide',dA({s:'clear',key:key})):'')+'</div>';
  return h; }

/* 還沒開始、已送出、試跑送出的卡 */
function otherSlotCard(key){ var M=MG.M, kp=MG.fkParts(key), o=kp.slot==='M'?'N':'M', ok=kp.date+'|'+o, s=M.byKey[ok], ex=M.exempt[ok];
  var nmw=o==='M'?'今早':'今晚', sub, badge;
  if(s&&MG.fdGet(ok)){ sub='已送出 '+STAR+' '+s.n+' / '+s.full+'，有修改還沒更新'; badge='<button type="button" class="badge run" data-a="page"'+dA({key:ok})+'>打開 ›</button>'; } /* v14.3.0 */
  else if(s){ sub='已送出 '+STAR+' '+s.n+' / '+s.full; badge='<span class="badge ok">已登記</span>'; }
  else if(ex){ sub='免登 · '+esc(ex.reason); badge='<span class="badge todo">免登</span>'; }
  else if(MG.fdGet(ok)){ sub='有草稿，還沒送出'; badge='<button type="button" class="badge todo" data-a="page"'+dA({key:ok})+'>打開</button>'; }
  else if(noRegDay(kp.date)){ var off=M.off[kp.date]; sub=freeTitle(off); badge=FREE_BADGE; } /* v13.3.0 週末與放假日不標「未登記」 */
  else { sub=o==='N'&&nowTP().hm<ST.open.N?ST.open.N+' 起可以開始':'還沒登記'; badge='<span class="badge todo">'+(o==='M'&&nowTP().hm>=ST.open.N?'未登記':'還沒開始')+'</span>'; }
  return '<div class="card irow"><div class="grow"><div class="t">'+nmw+'</div><div class="hsub">'+sub+'</div></div>'+badge+'</div>'; }
/* v13.13.1 週末與放假日的說法：可以玩，只是不強制；節日名稱放小字（有的很長） */
var FREE_BADGE='<span class="badge todo">不強制</span>';
function freeTitle(off){ return off?'今天放假，想玩再開始':'週末，想玩再開始'; }
function freeSub(off){ return (off?esc(off)+'｜':'')+'不玩不算漏記，玩了星星照算'; }
/* v13.3.0 週末或放假日（演練日除外）：不用登記 */
function noRegDay(d){ var w=wd(d); return (w===0||w===6||!!MG.M.off[d])&&ST.rehearsal.indexOf(d)<0; }
/* v13.3.0 週末合卡：今早、今晚合成一張，兩個「開始」按鈕（v13.13.1 前叫「還是要記」；早上照開放時刻；過了晚上開放時刻今早改成補登；晚上先選在家吃／外食） */
function wkSlotBtn(td,sl){ var M=MG.M, key=td+'|'+sl, nmw=sl==='M'?'今早':'今晚', s=M.byKey[key], ex=M.exempt[key], op=MG.slotOpen(td,sl);
  if(s&&MG.fdGet(key))return btn('page','<b>'+nmw+'已送出 '+STAR+' '+s.n+'</b><small>有修改還沒更新 ›</small>','opt two warn',dA({key:key})); /* v14.3.0 */
  if(s)return btn('sheet',nmw+'已送出 '+STAR+' '+s.n,'opt',dA({s:'detail',key:key}));
  if(ex)return '<button type="button" class="opt" disabled>'+nmw+'免登 · '+esc(ex.reason)+'</button>';
  if(MG.fdGet(key))return btn('page',nmw+'有草稿，打開','opt',dA({key:key}));
  if(!op||!MG.isNewCell(td))return '<button type="button" class="opt" disabled>'+(op?'開始'+nmw:nmw+' '+ST.open[sl]+' 起開放')+'</button>';
  if(sl==='M'&&nowTP().hm>=ST.open.N)return btn('sheet','補記今早','opt',dA({s:'cell',key:key})); /* 晚上開放後早上不是「現在」的格：照紀錄頁補登 */
  return sl==='N'?btn('sheet','開始今晚','opt',dA({s:'wkN',key:key})):btn('openslot','開始今早','opt',dA({key:key})); }
function weekendCard(td){ var off=MG.M.off[td];
  return lockHero('<div class="card idlecard"><div class="irow"><div class="grow"><div class="t">'+freeTitle(off)+'</div><div class="hsub">'+freeSub(off)+'</div></div>'+FREE_BADGE+'</div>'
    +'<div class="g2">'+wkSlotBtn(td,'M')+wkSlotBtn(td,'N')+'</div></div>'); }
/* v13.7.4 多晚歸：已選在家吃／外食只差晚歸 → 只問「今天晚歸嗎？」，按了就開始；都沒選 → 晚歸（過了提問時刻要先回答）＋在家吃／外食 */
function wkNSheet(){ var key=V.sheet.key, ask=lateAsk(), lv=V.late==null?null:V.late?'1':'0', h=H3(esc(V.sheet.t||'開始今晚'));
  if(V.idleMode&&ask&&V.late==null)return h+'<div class="lateq big"><div class="lq">今天晚歸嗎？</div></div><div class="meta">晚歸只算晚歸步驟。按了就開始今晚。</div><div class="g2">'+btn('openslot','是，晚歸','opt tall',dA({key:key,m:V.idleMode,l:'1'}))+btn('openslot','不是','opt tall',dA({key:key,m:V.idleMode,l:'0'}))+'</div>';
  var nl=ask&&V.late==null, dis=nl?' disabled':'';
  return h+lateRow('wklate',V.late,function(v){ return {v:v?'1':'0'}; },ask)+'<div class="meta mt">晚餐在家吃還是外食？選了才開始今晚。</div><div class="g2">'+btn('openslot','在家吃','opt tall',dA({key:key,m:'在家',l:lv})+dis)+btn('openslot','外食','opt tall',dA({key:key,m:'外食',l:lv})+dis)+'</div>'+(nl?'<div class="hint warn">先回答今天晚歸嗎</div>':''); }
/* v13.3.0 週六加星卡 */
function satCfg(){ return MG.satBonusCfg(); }
function satWhy(){ if(UI.try)return '試跑中不寫日曆，先結束試跑才能加星'; if(lockOn())return '只看中不能加星，先按「解鎖」'; return ''; }
function satCard(){ var M=MG.M, B=satCfg(); if(!M||!B||wd(M.today)!==6)return ''; var c=MG.cxOn(M.today), why=satWhy(), busy=!!UI.cxBusy, ttl=esc(B.name)+' +'+B.stars;
  if(c&&String(c.id).indexOf('pending-')!==0){ var u=UI.cxAddAt, cd=u&&u.id===c.id&&Date.now()-u.at<MG.UNDO_MS;
    if(cd)V.tick.push(function(){ var el=$('satU'); if(el)el.textContent=String(Math.max(0,Math.ceil((u.at+MG.UNDO_MS-Date.now())/1000))); if(Date.now()-u.at>=MG.UNDO_MS)render(); });
    return '<div class="card idlecard okl" id="satb"><div class="irow"><div class="grow"><div class="t">'+ttl+'</div><div class="hsub">'+(c.at?hmOf(c.at)+' 加上 · ':'')+'不算滿分</div></div><span class="badge ok">已加 '+c.n+' 顆 ✓</span></div>'
      +(cd?btn('satundo','撤回（<span id="satU">'+Math.max(0,Math.ceil((u.at+MG.UNDO_MS-Date.now())/1000))+'</span>）','opt wide',dA({id:c.id})+(why||busy?' disabled':''))
        :'<div class="irow"><span class="hsub grow">加錯了可以撤回</span>'+btn('sheet','撤回','link',dA({s:'satundo',id:c.id})+(why||busy?' disabled':''))+'</div>')
      +(why?'<div class="hint">'+esc(why)+'</div>':'')+'</div>'; }
  return '<div class="card idlecard" id="satb"><div class="irow"><div class="grow"><div class="t">'+ttl+'</div><div class="hsub">'+esc(T('sat_bonus_desc',{n:B.stars,name:B.name},'大人按完成加 {n} 顆（不算滿分）'))+'</div></div><span class="badge todo">未加</span></div>'
    +'<button type="button" class="opt wide" data-a="sheet" data-s="satadd"'+(why||busy?' disabled':'')+'>'+(busy?'寫入中…':esc(T('sat_bonus_btn',{n:B.stars,name:B.name},'完成了，加 {n} 顆')))+'</button>'
    +(why?'<div class="hint">'+esc(why)+'</div>':'')+'</div>'; }
function sataddSheet(){ var B=satCfg(); if(!B)return ''; return H3('加 '+B.stars+' 顆・'+esc(B.name)+'？')+'<div class="meta">加進本週與可用星數，不算滿分。加上後 10 秒內可以一鍵撤回。</div><div class="g2">'+btn('close','取消','opt')+'<button type="button" class="opt pri" data-a="satok"'+(UI.cxBusy?' disabled':'')+'>加上</button></div>'; }
function satundoSheet(){ var M=MG.M, c=M&&MG.cxOn(M.today), B=satCfg(); if(!c||!B)return ''; return H3('撤回這 '+c.n+' 顆？')+'<div class="meta">'+esc(B.name)+' +'+c.n+' 會從本週與可用星數扣回（刪掉日曆上那一筆）。</div><div class="g2">'+btn('close','保留','opt')+'<button type="button" class="opt danger" data-a="satundook"'+dA({id:c.id})+(UI.cxBusy?' disabled':'')+'>撤回</button></div>'; }
function missAlert(){ var M=MG.M, n=0, first=null; M.regDays.forEach(function(x){ ['N','M'].forEach(function(sl){ if(x['due'+sl]&&!x[sl]&&!x['ex'+sl]){ n++; first=x.date+'|'+sl; } }); });
  if(!n)return ''; var fp=MG.fkParts(first); return '<div class="alert">還有 '+n+' 格沒登記：'+md(fp.date)+' '+slotName(fp.slot)+(n>1?' 等':'')+(MG.started(first)&&MG.todayLive(first)?btn('golive','補登 ›','alink',dA({key:first})):btn('sheet','補登 ›','alink',dA({s:'cell',key:first})))+'</div>'; } /* v14.6.1 直接打開最早沒登記的那一格；正在記的那格就到那裡記 */
/* v13.4.0 目標進度看可用星數（跨週累積） */
function goalLeft(g,av){ return Math.max(0,g.price-av); }
function goalLine(g,av){ return g?'目標「'+esc(g.name)+'」'+(goalLeft(g,av)?'還差 '+goalLeft(g,av):'已達到'):'還沒選目標'; }
function goalBar(g,av){ return g?'<div class="bar"><div style="width:'+(g.price>0?Math.min(100,Math.round(av/g.price*100)):100)+'%"></div></div>':''; }
function weekBar(){ var M=MG.M, ws=MG.weekStart(M.today), n=MG.weekStars(ws,null,0), g=MG.goalOf(), av=MG.availNow();
  return '<div class="card wkbar"><div class="irow"><div class="grow t2">本週 '+STAR+' '+n+'</div><div class="hsub">'+goalLine(g,av)+'</div></div>'+goalBar(g,av)+'</div>'; }
/* v13.4.0 平板送來的申請（他想換／他想先存著）與他在平板換的目標 */
function reqBlock(sd){ var rq=MG.kidReq(sd), g=MG.goalOf(), av=MG.availNow(), kg=MG.kidGoalNote(), r='';
  var was=kg?(kg.prevName?'目標剛從「'+esc(kg.prevName)+'」換成這個':'目標是他在平板選的'):'';
  if(rq&&rq.kind==='redeem')r='<div class="req"><span class="kid">平板</span><span class="rq">他想換：<b>'+esc(rq.name||'（已下架的項目）')+'</b>'+(rq.price!=null?' '+STAR+rq.price:'')+'<small>'+(was?was+' · ':'')+'可用 '+av+(rq.price!=null?'，換完剩 '+(av-rq.price):'')+'</small></span></div>';
  else if(rq&&rq.kind==='save')r='<div class="req"><span class="kid">平板</span><span class="rq">他想先存著<small>'+(was?was+' · ':'')+goalLine(g,av)+'</small></span></div>';
  else if(kg&&g)r='<div class="req"><span class="kid">平板</span><span class="rq">他把目標換成<b>「'+esc(g.name)+'」</b>'+STAR+g.price+'<small>'+(kg.prevName?'原本「'+esc(kg.prevName)+'」 · ':'')+'可用 '+av+' · '+(goalLeft(g,av)?'還差 '+goalLeft(g,av):'已達到')+'</small></span></div>';
  else r='<div class="req plain"><span class="rq">平板還沒送出申請</span></div>';
  return '<div class="reqs">'+r+'</div>'; }
function noShelfAlert(){ return '<div class="alert">獎勵還沒上架，他選不了目標'+btn('gosub','去上架 ›','alink',dA({v:'lib'}))+'</div>'; }
function settleCard(noGoal){ /* noGoal＝同一頁已經有目標那張卡（寬版） */ var M=MG.M; if(wd(M.today)!==6)return ''; var s=M.sats.filter(function(z){ return z.date===M.today; })[0]; if(!s||s.rec.length)return '';
  var avail=MG.availNow(), g=MG.goalOf();
  return '<div class="card idlecard accl"><div><div class="t">今天週六，結算本週</div><div class="hsub">本週 '+STAR+s.week+' · 可用 '+avail+(g&&!noGoal?' · '+goalLine(g,avail):'')+'</div></div>'
    +(MG.shelfView().length||g?reqBlock(s.date):noShelfAlert())+btn('settle','開始結算','big b-pri',dA({sd:s.date}))+'</div>'; }
function resultCard(key){ var M=MG.M, s=M.byKey[key], kp=MG.fkParts(key), per=(s.score&&s.score.per)||[];
  var less=per.filter(function(p){ return p.r.counts&&p.r.stars!=null&&p.r.state==='done'&&p.r.stars<E.fullOf(ST,p.def); }).map(function(p){return p.def.k;});
  var skip=per.filter(function(p){ return p.r.state==='skip'; }).map(function(p){return p.def.k;});
  var sty=kp.slot==='N'?per.filter(function(p){ return p.def.kind==='story'; })[0]:null;
  var ws=MG.weekStart(M.today), n=MG.weekStars(ws,null,0), g=MG.goalOf(), av=MG.availNow(), at=(UI.sentAt||{})[key], lsd=RUN.lastSlotDone, tg=lsd&&lsd.date===kp.date&&lsd.slot===kp.slot&&!lsd['try']?MG.tabletGot():null;
  var rows=[['少拿星的步驟',less.join('、')||'沒有'],['今天沒做',skip.join('、')||'沒有']]; if(sty)rows.push([sty.def.k,sty.step&&sty.step.heard?'有聽':sty.step&&sty.step.st==='skip'?'沒聽':'忘了記']);
  rows.push(['本週',STAR+' '+n+(g?' · 目標還差 '+goalLeft(g,av):'')]);
  return '<div class="card idlecard okl" id="result"><div class="irow"><div class="grow"><div class="lab">'+(kp.slot==='M'?'今早':'今晚')+'已送出'+(at?' · '+hmOf(at):'')+'</div><div class="wbig">'+STAR+' '+s.n+'<small> / '+s.full+'</small></div></div><span class="badge ok">已寫日曆</span></div>'
    +'<div>'+rows.map(function(r){ return '<div class="sum"><span>'+esc(r[0])+'</span><b>'+esc(r[1])+'</b></div>'; }).join('')+'</div>'
    +(tg===true?'<div class="echo"><span class="ok">'+IC.chk+'平板已收到</span></div>':(tg===false&&MG.tabletState().known)?'<div class="echo"><span class="dim">平板還沒收到</span></div>':'')
    +(MG.sumOpen(kp.date,kp.slot)?btn('sumend','結束回顧（平板回到等待畫面）','big b-pri',dA({key:key})):'') /* v14.11.0 平板的總結留到大人按這顆（工單 SK-025） */
    +'<div class="g2">'+btn('sheet','看明細','opt',dA({s:'detail',key:key}))+btn('reopen','改這一格','opt',dA({key:key}))+'</div></div>'; }
/* v14.11.2 早上一送出，「現在」頁就改看今晚，剛送出的那張卡不會出現，「結束回顧」按不到（工單 SK-031）：
   平板還留著另一格的總結時，那張卡放最上面，按了「結束回顧」才收；那一格又有修改還沒更新時照舊用另一格的小卡 */
function recapCard(lk){ var kp=MG.fkParts(lk), o=kp.slot==='M'?'N':'M', ok=kp.date+'|'+o; return !kp.isTry&&MG.M.byKey[ok]&&!MG.fdGet(ok)&&UI.writing!==ok&&MG.sumOpen(kp.date,o)?resultCard(ok):''; }
function trySentCard(key){ var d=MG.fdGet(key)||{}, x=MG.nctx(key), sum=(UI.trySent&&UI.trySent.sum)||(RUN.lastSlotDone&&RUN.lastSlotDone['try']?RUN.lastSlotDone.sum:null)||MG.slotSummary(x,x.d);
  return '<div class="card idlecard tryl"><div class="irow"><div class="grow"><div class="lab">試跑送出（沒寫日曆）</div><div class="wbig">'+STAR+' '+sum.stars+'<small> / '+sum.full+'</small></div></div><span class="badge todo">試跑</span></div>'
    +'<div class="sum"><span>超時的步驟</span><b>'+esc((sum.over||[]).join('、')||'沒有')+'</b></div>'
    +'<div class="g2">'+btn('sheet','看會寫的內容','opt',dA({s:'finish',key:key}))+btn('sheet','結束試跑','opt danger',dA({s:'tryEnd'}))+'</div></div>'; }
function idleCard(key){ var M=MG.M, kp=MG.fkParts(key), td=M.today, w=wd(td), off=M.off[td], reh=ST.rehearsal.indexOf(td)>=0, op=MG.slotOpen(kp.date,kp.slot), nmw=kp.slot==='M'?'今早':'今晚';
  var h='<div class="card idlecard"><div class="irow"><div class="grow"><div class="t">'+nmw+'</div><div class="hsub">';
  if((w===0||w===6||off)&&!reh){ h+=freeTitle(off)+'<br>'+freeSub(off)+'</div></div>'+FREE_BADGE+'</div>';
    /* v13.1.0 紀錄頁點今天這一格會到這裡：要記還是可以記（晚上一樣先選在家吃／外食） */
    if(op&&MG.isNewCell(kp.date)){ var nm0=kp.slot==='N'&&(!V.idleMode||(lateAsk()&&V.late==null)); if(kp.slot==='N')h+=modeSeg('idlemode',V.idleMode,function(m){ return {v:m}; })+idleLate(); /* v13.7.4 晚歸 */ h+=nm0?btn('sheet','開始'+nmw,'opt wide',dA({s:'wkN',key:key})):btn('openslot','開始'+nmw,'opt wide',dA({key:key})); } /* v13.7.3 不灰掉，按了問在家吃／外食 */
    return lockHero(h+'</div>'); }
  /* v14.6.1 已經免登（晚上那格或整天）：不再請人開始；補登到一半的：打開接著補 */
  var ex=M.exempt[key]; if(ex)return h+'免登 · '+esc(ex.reason)+(ex.whole?'（整天）':'')+'</div></div><span class="badge todo">免登</span></div>'+btn('sheet','看免登','opt wide',dA({s:'cell',key:key}))+'</div>';
  if(MG.isMk(key))return lockHero(h+'補登到一半，還沒送出</div></div><span class="badge todo">有草稿</span></div>'+btn('page','打開，接著補登','big b-pri wide',dA({key:key}))+'</div>');
  h+=(op?'還沒開始':ST.open[kp.slot]+' 起可以開始')+'</div></div><span class="badge todo">還沒開始</span></div>';
  /* v13.1.0：晚上沒有預設，先選在家吃或外食才開格（沒選不建草稿，平板不會先出現只在家才有的步驟） */
  var needMode=kp.slot==='N'&&!V.idleMode, needLate=kp.slot==='N'&&lateAsk()&&V.late==null; /* v13.7.4 */
  if(kp.slot==='N')h+=modeSeg('idlemode',V.idleMode,function(m){ return {v:m}; })+idleLate();
  /* v13.7.3 還沒選在家吃／外食時「開始今晚」不再灰掉（灰的像壞了，只剩試跑能按）：按了跳抽屜問在家吃／外食 */
  h+=(op&&(needMode||needLate)?btn('sheet','開始'+nmw,'big b-pri wide',dA({s:'wkN',key:key,t:'開始'+nmw})):'<button type="button" class="big b-pri wide" data-a="openslot"'+dA({key:key})+(op?'':' disabled')+'>開始'+nmw+'</button>')+exLine(key,op&&(needMode||needLate)?'按了先'+(needMode?'選在家吃或外食':'回答今天晚歸嗎'):'',kp.isTry||UI.try||reh)+'</div>';
  return lockHero(h); }
/* v14.6.1 還沒開始的主卡最下面一行：左邊原本的說明，右邊「免登，說原因」（開跟紀錄頁同一個抽屜）；試跑中、演練日不放 */
function exLine(key,t,off){ return off?(t?'<div class="hint">'+t+'</div>':''):'<div class="irow exl"><span class="hint grow">'+(t||(MG.fkParts(key).slot==='M'?'今早':'今晚')+'沒有要記的話')+'</span>'+btn('sheet','免登，說原因','mini',dA({s:'exempt',key:key}))+'</div>'; }
function nowHtml(){ var M=MG.M; V.tick=[]; if(!M)return '<div class="card"><div class="hsub">讀取中…</div></div>';
  var lk=MG.liveKey(), kp=MG.fkParts(lk), d=MG.draftOf(lk), h=''; /* v14.3.0 按了「改這一格」、還沒改的也算 */
  if(UI.try&&!d){ setTimeout(function(){ MG.tryLeave(); },0); return ''; }
  if(kp.isTry)h+=tryNote(kp); else if(UI.tryAsk)h+=tryAskNote(); /* v13.7.3 */
  if(!kp.isTry)h+=settleCard();
  h+=groundCard(); /* v14.8.0 */
  h+=satCard(); /* v13.3.0 週六加星：結算卡下面、今天卡上面 */
  if(UI.writing===lk)return h+'<div class="card hero"><div class="hname">寫入中…</div><div class="hsub">已先記在畫面上，正在寫進日曆</div></div>';
  if(!kp.isTry&&!MG.isNewCell(kp.date)&&!M.byKey[lk]&&!(d&&d.sys===12)){ var tl=ST.texts.label_today_old?window.STAR_TEXT(ST.texts.label_today_old,{md:(+ST.effective.slice(5,7))+'/'+(+ST.effective.slice(8,10))}):'今天是舊制登記';
    return h+'<div class="card idlecard"><div class="t">'+esc(tl)+'</div><div class="hsub">舊制的格照時間記，送出時由大人選星數</div>'+btn('page',(d?'繼續記':'開始記')+(kp.slot==='M'?'今早':'今晚'),'big b-pri wide',dA({key:lk}))+'</div>'+otherSlotCard(lk)+missAlert()+tryRow(); }
  if(d&&!(kp.isTry&&d.submitted)){ var x=MG.nctx(lk); if(!x.live)return h+editorHtml(lk); return h+sentBar(x)+liveCellHtml(x); }
  if(kp.isTry&&d&&d.submitted)return h+trySentCard(lk);
  var rc=recapCard(lk), oth=rc?'':otherSlotCard(lk); h=rc+h; /* v14.11.2 */
  if(M.byKey[lk])return h+resultCard(lk)+oth+missAlert()+weekBar();
  if(!kp.isTry&&kp.date===M.today&&noRegDay(M.today))return h+weekendCard(M.today)+missAlert()+weekBar()+tryRow(); /* v13.3.0 週末合卡 */
  return h+idleCard(lk)+oth+missAlert()+weekBar()+tryRow(); }
/* v13.7.3 試跑中「現在」頁最上面：正式的那格被擋住的說明，點了開抽屜（轉成正式／結束試跑） */
function tryNote(kp){ var nm=kp.slot==='M'?'今早':'今晚'; return '<button type="button" class="alert tryalert" data-a="sheet" data-s="tryBusy">試跑中：下面記的是試跑，不算正式的'+nm+'。按這裡轉成正式或結束試跑，才能記正式的 ›</button>'; }
function tryAskNote(){ return '<button type="button" class="alert tryalert" data-a="tryask">剛才的試跑（'+(UI.tryAsk.slot==='M'?'今早':'今晚')+'，'+(UI.tryAsk.n||0)+' 步）還沒處理：按這裡回到試跑、轉成正式或結束 ›</button>'; }
function tryRow(){ return '<div class="g2">'+btn('sheet','試跑（不寫日曆）','opt',dA({s:'try'}))+btn('gotab','本週與結算 ›','opt',dA({v:'week'}))+'</div>'; }

/* ---------- 紀錄頁 ---------- */
function cellBtn(x,slot){ var M=MG.M, s=x[slot], ex=x['ex'+slot], key=x.date+'|'+slot;
  if(UI.writing===key)return '<div class="cell none">寫入中…</div>';
  if(s)return '<button type="button" class="cell'+(s.isNew?'':' oldc')+(PC()?PCV.selCls(key):'')+'" data-a="sheet"'+dA({s:'detail',key:key})+'>'+STAR+' '+s.n+(MG.fdGet(key)?'<small> 草稿</small>':'')+'</button>';
  if(ex)return '<button type="button" class="cell ex" data-a="sheet"'+dA({s:'cell',key:key})+'>免登 · '+esc(ex.reason)+'</button>';
  /* v13.1.0 今天正在進行的那一格：不開補登，改到「現在」頁（試跑中先請結束試跑） */
  if(MG.todayLive(key)&&MG.slotOpen(x.date,slot)&&!(x.off&&!x.rehearsal)&&(MG.started(key)||!MG.fdGet(key)&&!x['due'+slot]))return '<button type="button" class="cell live" data-a="golive"'+dA({key:key})+'>'+(MG.fdGet(key)?'進行中':'現在')+' ›</button>'; /* v14.6.1 過了登記時刻還沒開始、或補登到一半：不是進行中，照下面開補登／免登 */
  if(x['due'+slot])return '<button type="button" class="cell miss" data-a="sheet"'+dA({s:'cell',key:key})+'>'+(MG.fdGet(key)?'草稿':'未登記')+'</button>';
  if(x.off&&!x.rehearsal)return '<div class="cell none">'+esc(x.off)+'</div>';
  if(x.weekend)return '<button type="button" class="cell none" data-a="sheet"'+dA({s:'cell',key:key})+'>週末</button>';
  if(x.date===M.today&&!MG.slotOpen(x.date,slot))return '<div class="cell none">還沒開始</div>';
  return '<button type="button" class="cell none" data-a="sheet"'+dA({s:'cell',key:key})+'>'+(MG.fdGet(key)?'草稿':'—')+'</button>'; }
function logTable(){ return '<div class="card daylist"><div class="d dh"><span class="lab">最近兩週</span><span class="lab c">早上</span><span class="lab c">晚上</span></div>'
    +MG.M.days14.map(function(x){ return '<div class="d"><span class="dd">'+md(x.date)+' '+WD[x.w]+(x.rehearsal?'<small> 演練</small>':'')+'</span>'+cellBtn(x,'M')+cellBtn(x,'N')+'</div>'; }).join('')+'</div>'; }
function logHtml(){ var M=MG.M; if(!M)return '';
  var n=M.miss, h=(n?'<div class="alert">還有 '+n+' 格沒登記</div>':'')+logTable();
  return h+'<div class="hint">點星數看每一步的明細，也可以從明細改這一格；未登記的格可以補登或免登。</div>'; }

/* ---------- 本週頁 ---------- */
/* v14.5.0 內容拆成幾段（weekParts），手機照原本的順序接起來，電腦版分左右兩欄（./pc.js） */
function weekParts(){ var M=MG.M, ws=MG.weekStart(M.today), we=MG.addDays(ws,6), n=MG.weekStars(ws,null,0), g=MG.goalOf(), av=MG.availNow(), L=M.LG, c=MG.ledgerNow(L), b=L.bonus, wm=0, wn=0, P={ws:ws,we:we,n:n,g:g,av:av};
  M.stars.forEach(function(s){ if(s.date>=ws&&s.date<=we&&s.date>=ST.newLedgerStart){ if(s.slot==='M')wm+=s.n; else wn+=s.n; } });
  var cxw=(M.cx||[]).filter(function(q){ return q.date>=ws&&q.date<=we&&q.date>=ST.newLedgerStart; }), B=satCfg(); /* v13.3.0 週六加星 */
  P.sub='早 '+wm+' · 晚 '+wn+'<br>可用 '+(c.remain+b.left)+'（本月 '+c.earned+'，已換 '+c.redeemed+'）'+cxw.map(function(q){ return '<br>'+esc(q.name||(B?B.name:'加星'))+' +'+q.n; }).join('');
  P.notes=(c.carryIn?'<div class="hint">上月結轉 '+c.carryIn+'：'+(c.kept?'已併入本月，不歸零':c.open?'第一次結算前可用，剩 '+c.carryLeft:'已用 '+c.used+(c.expired?'，歸零 '+c.expired:''))+'</div>':'')
    +(b.total&&b.left?'<div class="hint">'+esc(b.list.map(function(x){return x.name}).join('、'))+' 剩 '+b.left+'（不歸零）</div>':'')
    +(M.keepOpen?'<div class="hint">舊星 '+M.oldLeft+' 顆（舊價目，用到 '+md(M.oldUntil)+'）</div>':'');
  P.lack=g?(goalLeft(g,av)?'還差 '+goalLeft(g,av):'已達到'):''; P.kid=!!(MG.kidGoalNote()&&g);
  var s=M.sats.filter(function(z){ return !z.future&&!z.rec.length; })[0]||null, fut=M.sats.filter(function(z){ return z.future; }).slice(-1)[0]||null, lastRec=M.sats.filter(function(z){ return z.rec.length; })[0]||null;
  P.settle='<div class="card'+(wd(M.today)===6&&s?' accl':'')+'"><div class="t">週六結算</div>'
    +(s?'<div class="hsub">'+md(s.date)+' 週六'+(s.ws<s.date?' · 可提早到 '+md(s.ws):'')+' · 本週 '+STAR+s.week+'</div>'+((MG.kidReq(s.date)||MG.kidGoalNote())?'<div class="mt">'+reqBlock(s.date)+'</div>':'')+btn('settle','開始結算','big b-pri wide mt',dA({sd:s.date}))
      :'<div class="hsub">'+(fut?md(fut.date)+' 週六開放'+(fut.ws<fut.date?'，可提早到 '+md(fut.ws):''):'沒有要結算的週')+(lastRec?'｜上次 '+md(lastRec.date)+' S-'+lastRec.rec[0].r+' '+esc(lastRec.rec[0].items.join('＋')):'')+'</div>')+'</div>';
  P.sat=''; if(B&&wd(M.today)===6){ var cxt=MG.cxOn(M.today); P.sat='<div class="card rows">'+btn('gosat',esc(B.name)+' +'+B.stars+'<span class="rv'+(cxt?' on':'')+'">'+(cxt?'已加':'未加')+' ›</span>','row')+'</div>'; }
  var shelf=MG.libItems().filter(function(it){ return it.onShelf&&it.status!=='刪除'&&it.status!=='已兌換'; }).length;
  P.more='<div class="card rows">'+btn('gosub','獎勵<span class="rv">上架 '+shelf+' 項 ›</span>','row',dA({v:'lib'}))+btn('sheet','回顧<span class="rv">得星率、常超時 ›</span>','row',dA({s:'review'}))+btn('sheet','過去各週結算<span class="rv">›</span>','row',dA({s:'past'}))+'</div>';
  return P; }
function weekHtml(){ if(!MG.M)return ''; var P=weekParts(), g=P.g;
  return '<div class="card"><div class="lab">本週 '+md(P.ws)+'–'+md(P.we)+'</div><div class="irow"><div class="wbig">'+STAR+' '+P.n+'</div><div class="hsub grow">'+P.sub+'</div></div>'+P.notes
    +'<div class="irow mt"><span class="hsub grow">'+(g?'目標「'+esc(g.name)+'」'+g.price+STAR:'還沒選目標')+'</span><span class="hsub">'+P.lack+'</span></div>'+goalBar(g,P.av)
    +(P.kid?'<div class="hint">他在平板把目標換成「'+esc(g.name)+'」</div>':'')
    +'<div class="g2 mt">'+btn('sheet','試算到週六','opt',dA({s:'sim'}))+btn('sheet','大人改目標','link sm',dA({s:'goal'}))+'</div>'
    +'<div class="hint">目標由他在週六結算時在平板選，一直有效到兌換或換掉；進度看可用星數。</div></div>'+P.settle+P.sat+P.more; }

/* ---------- 頂列、分頁 ---------- */
function slotChip(){ var M=MG.M; if(!M)return '<div class="slotchip">成長管理室</div>'; var lk=MG.liveKey(), kp=MG.fkParts(lk), d=MG.draftOf(lk);
  if(d&&d.sys===12&&!(kp.isTry&&d.submitted)){ var x=MG.nctx(lk), sub=[]; if(kp.slot==='N')sub.push(d.mode||'在家'); if(d.late)sub.push('晚歸'); if(d.asWed)sub.push('照週三'); if(d.refVar==='alt')sub.push('另一版參考');
    return '<button type="button" class="slotchip" data-a="sheet" data-s="slot">'+(kp.isTry?'試跑 ':'')+(kp.slot==='M'?'今早':'今晚')+' <small>'+esc(sub.join(' · '))+'</small><span class="car">'+IC.car+'</span></button>'; }
  var dt=md(M.today)+' <small>週'+WD[wd(M.today)]+'</small>'; /* v14.9.0 還沒開始記時點日期也有選單 */
  return gdCan()?'<button type="button" class="slotchip" data-a="sheet" data-s="day">'+dt+'<span class="car">'+IC.car+'</span></button>':'<div class="slotchip">'+dt+'</div>'; }
function pillHtml(){ var pend=window.STAR_SYNC_PENDING?window.STAR_SYNC_PENDING():0, raw=MG.pendingCount(), slow=raw&&NET.actAt&&Date.now()-NET.actAt>8000&&!(NET.syncOkAt>NET.actAt);
  if(UI.tabDown)return '<button type="button" class="stat bad" data-a="sheet" data-s="status"><i></i>平板沒回應</button>';
  if(pend||slow)return '<button type="button" class="stat warn" data-a="sheet" data-s="status"><i></i>'+(pend||raw)+' 筆待同步</button>';
  if(NET.lastErr)return '<button type="button" class="stat warn" data-a="sheet" data-s="status"><i></i>同步失敗</button>';
  if(UI.kidErr)return '<button type="button" class="stat warn" data-a="sheet" data-s="status"><i></i>平板出問題</button>';
  return '<button type="button" class="stat" data-a="sheet" data-s="status"><i></i>連線正常</button>'; }
function topHtml(){ return slotChip()+'<span class="grow"></span>'+pillHtml(); }
function topNow(){ return PC()?pillHtml():topHtml(); } /* 電腦版：格的名稱移到內容區，選單底部只放連線狀態 */
function starTab(){ return V.tab==='now'||V.tab==='log'||V.tab==='week'; }
function dots(){ var M=MG.M, rq=M?MG.kidReq():null, sat=M&&wd(M.today)===6; return {now:!!rq&&sat,log:!!M&&M.miss>0,week:!!rq&&!sat}; } /* v13.4.0 平板送來的申請：週六點「現在」、週日到週五點「本週」 */
/* v14.0.0 底部三分頁；星星冒險不管上次停在哪，按了都回「現在」 */
function tabsHtml(){ var o=dots(), nw=window.MG_NEWS?window.MG_NEWS.todo():0, t=function(v,on,ic,l,dot){ return '<button type="button" class="'+(on?'on':'')+'" data-a="gotab" data-v="'+v+'" aria-label="'+l+'">'+IC[ic]+l+(dot?'<span class="dot"></span>':'')+'</button>'; };
  return t('now',starTab(),'week','星星冒險',!starTab()&&(o.now||o.log||o.week))+t('money',V.tab==='money','money','理財儲蓄')+t('cfg',V.tab==='cfg','cfg','設定',nw>0); }
function subHtml(){ var o=dots(); return [['now','現在'],['log','紀錄'],['week','本週']].map(function(x){ return '<button type="button" class="'+(V.tab===x[0]?'on':'')+'" data-a="gotab" data-v="'+x[0]+'">'+x[1]+(o[x[0]]?'<span class="dot"></span>':'')+'</button>'; }).join(''); }

/* ---------- v14.0.0「設定」分頁 ---------- */
function cfgHead(t){ return PC()?PCV.subhd(t):'<div class="subhd">'+btn('gosub','‹ 設定','link',dA({v:''}))+'<h2>'+t+'</h2></div>'; }
function onoff(v,a,b){ return '<span class="rv '+(v?'on':'off')+'">'+(v?(a||'開'):(b||'關'))+'</span>'; }
function grpCard(t,rows){ return '<div class="grp cg">'+t+'</div><div class="card rows">'+rows.join('')+'</div>'; }
function cfgHtml(){ var P=window.MG_PAGES, N=window.MG_NEWS;
  if(V.sub){ try{ if(V.sub==='news')return cfgHead(N?N.title():'新聞')+(N?N.page():'<div class="card hsub">這一頁沒載到，請重新整理。</div>');
      if(P&&P[V.sub])return cfgHead(P.titles[V.sub])+P[V.sub](); }catch(e){ console.error(e); return cfgHead('設定')+'<div class="card"><div class="warnline">這一頁出錯了：'+esc(e&&e.message||e)+'</div></div>'; }
    return cfgHead('設定')+'<div class="card hsub">讀取中…</div>'; }
  return '<h2 class="cfgt">設定</h2>'+cfgList(); }
/* 設定的項目清單：手機是第一頁，電腦版固定在左邊（正在看的那一項標出來） */
function cfgList(){ var P=window.MG_PAGES, N=window.MG_NEWS, cur=function(v){ return PC()&&PCV.cfgSub()===v?' sel" aria-current="page':''; }, go=function(v,l,r){ return btn('gosub',l+'<span class="rv">'+(r||'')+' ›</span>','row'+cur(v),dA({v:v})); };
  return grpCard('平板內容',[go('news',N?esc(N.title()):'新聞',N?N.brief():''),go('lib','獎勵',P?P.libBrief():''),go('music','背景音樂',P?P.musicBrief():''),go('times','步驟時間',P?P.timesBrief():''),btn('goallock','孩子可以自己選目標'+onoff(!RUN.goalLock),'row')])
    +grpCard('平板聲音與提醒',[btn('music','平板音樂'+onoff(!RUN.musicOff),'row'),btn('mvol','平板音量<span class="rv">'+(RUN.musicQuiet?'小聲':'大聲')+'</span>','row'),btn('sheet','平板定時提醒<span class="rv">'+remCount()+' ›</span>','row'+cur('remind'),dA({s:'remind'}))])
    +grpCard(devName(),[btn('chime','平板有動作時響一聲、震動'+onoff(onKey(CHIME_KEY)),'row'),btn('voice','平板有動作時唸出來'+onoff(onKey(VOICE_KEY)),'row'),btn('theme','深色畫面<span class="rv">'+themeName()+'</span>','row'),btn('lock','只看，不能按'+onoff(lockOn()),'row')])
    +grpCard('其他',[go('tickets','問題回報',P?P.ticketBrief():''),btn('reload','重新讀取','row'),btn('signout','登出','row red')])
    +'<div class="hint center">成長管理室 v'+esc(ENV.version||'')+(MG.M?'':'｜還在讀取')+'</div>'; }
/* v14.9.0 深色畫面：按一下換下一種，只管這一台（./boot.js 的 MG_THEME） */
function themeName(){ return {auto:PC()?'跟電腦一樣':'跟手機一樣',dark:'開',light:'關'}[window.MG_THEME?window.MG_THEME.get():'auto']; }
function remCount(){ var n=RUN.remind?Object.keys(RUN.remind).length:0; return n?'改過 '+n+' 步':'照設定表'; }

/* ---------- 抽屜 ---------- */
function H3s(t){ return H3(t); }
function H3(t){ return '<div class="sh"><h3>'+t+'</h3><button type="button" class="x" data-a="close" aria-label="關閉">'+IC.x+'</button></div>'; }
var HOURS={M:[4,5,6,7,8,9,10,11],N:[15,16,17,18,19,20,21,22,23,0]};
function hmPicker(id,slot,v){ var hv=v?+v.slice(0,2):null, mv=v?+v.slice(3,5):null, hs=HOURS[slot].slice(), now=+nowTP().hm.slice(0,2); if(hs.indexOf(now)<0)hs.push(now); if(hv!=null&&hs.indexOf(hv)<0)hs.push(hv);
  if(hv==null){ hv=now; mv=+nowTP().hm.slice(3,5); }
  var o='<div class="hmp" id="'+id+'"><select aria-label="時" data-hp="h">'+hs.map(function(h){ return '<option value="'+h+'"'+(hv===h?' selected':'')+'>'+pad(h)+'</option>'; }).join('')+'</select><b>:</b><select aria-label="分" data-hp="m">';
  for(var m=0;m<60;m++)o+='<option value="'+m+'"'+(mv===m?' selected':'')+'>'+pad(m)+'</option>';
  return o+'</select></div>'; }
function hpVal(id){ if(id==='ck')return ckVal(); var el=$(id); if(!el)return null; var h=el.querySelector('[data-hp="h"]').value, m=el.querySelector('[data-hp="m"]').value; return pad(+h)+':'+pad(+m); }
/* ---------- v14.2.0 時鐘面板（起點、終點、醒來、離家、聽故事、熄燈共用；24 小時制，沒有上午下午） ----------
   V.ck＝{h 時, m 分, md 現在點的是 'h' 時還是 'm' 分, hs 可以選的時}。先點時、自動換成點分（5 分一格，−1／＋1 微調）；方向鍵也可以。確定鈕由各抽屜自己放（hpVal('ck') 拿值） */
/* ext＝記實際發生的時刻（起點、終點）：現在或原本記的不在那幾個鐘頭裡，也放得進鐘面就放；選目標時刻不放，超出就停在最後一個 */
function ckSet(hs,v,ext){ if(V.ck)return; var n=nowTP().hm, t=v||n, h=+t.slice(0,2); if(!ext&&hs.indexOf(h)<0)t=pad(hs[hs.length-1])+':55'; h=+t.slice(0,2); if(ext&&hs.indexOf(h)<0&&!hs.some(function(q){ return q%12===h%12; }))hs=hs.concat([h]); V.ck={h:h,m:+t.slice(3,5),md:'h',hs:hs}; }
function ckVal(){ return V.ck?pad(V.ck.h)+':'+pad(V.ck.m):null; }
function ckHtml(){ var c=V.ck, H=c.md==='h', it=H?c.hs.map(function(h){ return [h,h%12*30,String(h),h+' 點',h===c.h]; }):[0,5,10,15,20,25,30,35,40,45,50,55].map(function(m){ return [m,m*6,pad(m),m+' 分',m===c.m]; });
  return '<div class="ck" id="ck" role="group" aria-label="選時刻，現在選到 '+c.h+' 點 '+c.m+' 分"><div class="ckd">'+it.map(function(q){ var a=q[1]*Math.PI/180; return '<button type="button" class="ckn'+(q[4]?' on':'')+'" data-a="ckpick" data-v="'+q[0]+'" aria-label="'+q[3]+'" aria-pressed="'+!!q[4]+'" style="left:'+(50+Math.sin(a)*41).toFixed(2)+'%;top:'+(50-Math.cos(a)*41).toFixed(2)+'%">'+q[2]+'</button>'; }).join('')
    +'<div class="ckc"><div class="ckt">'+btn('ckmd',pad(c.h),H?'on':'',' data-v="h" aria-label="改時，現在 '+c.h+' 點" aria-pressed="'+H+'"')+'<b>:</b>'+btn('ckmd',pad(c.m),H?'':'on',' data-v="m" aria-label="改分，現在 '+c.m+' 分" aria-pressed="'+!H+'"')+'</div><span>'+(H?'先點幾點':'再點幾分')+'</span></div></div>'
    +'<div class="g3">'+btn('ckstep','−1 分','opt',' data-v="-1"')+btn('cknow','現在','opt')+btn('ckstep','＋1 分','opt',' data-v="1"')+'</div><span class="vh" role="status">'+c.h+' 點 '+c.m+' 分</span></div>'; }
function ckAdd(n){ var c=V.ck, t=c.h*60+c.m+n, h=Math.floor(((t+1440)%1440)/60); if(c.hs.indexOf(h)<0)return; c.h=h; c.m=(t+1440)%60; }
/* 重畫抽屜；面板裡按過的那顆（或選到的那一格）留著焦點，用鍵盤和讀屏才接得下去 */
function ckDraw(sel){ V.sheet.sig=''; renderSheet(); var c=$('ck'), el=c&&(c.querySelector(sel||'.ckn.on')||c.querySelector('.ckn.on')||c.querySelector('.ckt .on')); if(el)el.focus({preventScroll:true}); }
/* 時鐘可以選的時：起點照這一格的 HOURS；離家到 12 點、晚上的時刻不含午夜後 */
function ckHours(slot,g){ return g==='leave'?HOURS.M.concat([12]):g?HOURS.N.filter(function(h){ return h>=15; }):HOURS[slot].slice(); }
/* ---------- v14.2.0 改時刻（離家、聽故事、熄燈）。V.sheet.g 哪一個、sc 只管今天／以後；ever＝從設定頁來，只改長期的 ---------- */
function whenNext(){ var t=nowTP(Date.now()+30*60000).hm, m=Math.ceil(+t.slice(3,5)/5)*5; return m>=60?pad((+t.slice(0,2)+1)%24)+':00':t.slice(0,3)+pad(m); }
function foreverNote(){ return '<div class="hint warn">'+esc(T('mgr_adj_forever',{},'長期改時間，先跟另一位大人談好。'))+'</div>'; }
function whenSheet(){ var v=V.sheet, g=v.g, nm=esc(goalName(g)), h, at, why;
  if(v.ever){ var fr=MG.planFrom(g==='leave'?'M':'N'), sh=MG.sheetGoal(g), pv=E.planVal(g,fr); at=pv||sh; ckSet(ckHours(null,g),at||(g==='leave'?'08:00':'20:00')); var nv=ckVal();
    return H3('平日'+nm+'時刻')+'<div class="meta">現在 '+(at?esc(at):'沒有')+(pv?'（設定表 '+esc(sh||'沒有')+'）':'')+'。從 '+md(fr)+' 起的平日都照新的。</div>'+ckHtml()+foreverNote()
      +'<button type="button" class="primary" data-a="planok"'+dA({k:g,v:nv})+(nv===at?' disabled':'')+'>改成 '+nv+'</button>'+(pv?btn('planok','改回設定表'+(sh?'（'+esc(sh)+'）':''),'opt wide mt',dA({k:g,v:''})):''); }
  var key=sheetKey(), x=MG.nctx(key), adj=x.d.adj||{}, w=wd(x.date), free=w===0||w===6||!!MG.M.off[x.date], ks=dA({g:g,key:key}); at=MG.goalNow(x,g); h=H3('今天'+nm+'時刻');
  if(x.slot==='N'&&ST.sleepAt)h+='<div class="seg">'+['story','sleep'].map(function(q){ return btn('wheng',esc(goalName(q)),g===q?'on':'',dA({v:q})); }).join('')+'</div>';
  h+='<div class="meta mt">'+(at?(adj[g]?'今天改成 ':'現在 ')+esc(at):'今天沒有選')+(free?'。'+(w===0||w===6?'週末':'放假日')+'沒選就不倒數'+(g==='leave'?'、不扣星':''):'')+(g==='leave'&&ST.leaveCap?'。過了這個時刻才完成的步驟，每步少 1 顆':'')+'。</div>';
  why=MG.goalWhy(x,g,null); if(why)return h+'<div class="warnline">'+esc(why)+'。</div>'+btn('close','知道了','opt wide');
  ckSet(ckHours(x.slot,g),at&&!MG.goalWhy(x,g,at)?at:whenNext()); var val=ckVal(); why=val===at&&!v.sc?'':MG.goalWhy(x,g,val);
  h+=ckHtml()+(x.isTry?'':'<div class="seg mt">'+btn('whensc','只管今天',v.sc==='ever'?'':'on',dA({v:''}))+btn('whensc','以後平日都照新的',v.sc==='ever'?'on':'',dA({v:'ever'}))+'</div>');
  if(v.sc==='ever')h+=foreverNote(); if(why)h+='<div class="hint warn">'+esc(why)+'</div>';
  h+='<button type="button" class="primary" data-a="whenok"'+dA({g:g,key:key,v:val})+(why?' disabled':'')+'>'+'確定，'+(v.sc==='ever'?'以後都 ':'今天 ')+val+'</button>';
  var b=[]; if(at)b.push(btn('whenok',g==='leave'?'今天不選出門時間':'今天不選','opt',ks+' data-v="'+(free?'':'none')+'" data-sc="day"')); if(adj[g]&&!free)b.push(btn('whenok','改回原本','opt',ks+' data-v="" data-sc="day"'));
  return h+(b.length?'<div class="g'+Math.max(2,b.length)+' mt">'+b.join('')+(b.length<2?'<span></span>':'')+'</div>':''); }
/* ---------- v14.2.0 改分鐘：− ／＋ 與直接輸入（步驟抽屜與「步驟時間」頁共用）。V.adj＝{t 輸入框的字, cur 現在幾分, sc 只管今天／以後, k, key, ever} ---------- */
function adjV(){ var t=String(V.adj.t).trim(), n=/^\d{1,3}(\.\d+)?$/.test(t)?+t:NaN; return n>=1&&n<=120&&n*2%1===0?n:null; }
function stepper(){ return '<div class="stp">'+btn('adjstep','−','opt sq',' data-v="-1" aria-label="少一點"')+'<input type="text" inputmode="decimal" data-in="adjmin" aria-label="幾分鐘" maxlength="5" value="'+esc(V.adj.t)+'"><span>分</span>'+btn('adjstep','＋','opt sq',' data-v="1" aria-label="多一點"')+'</div>'; }
function adjGo(){ var a=V.adj, n=adjV(); if(+a.t===a.cur)return ''; if(n==null)return '<div class="hint warn">填 1 到 120 分，最小一格 0.5</div>';
  if(a.ever)return foreverNote()+btn('planok','改成 '+n+' 分','primary',dA({k:a.k,v:n}));
  return (a.tr?'':'<div class="seg mt">'+btn('adjsc','只管今天',a.sc==='ever'?'':'on',dA({v:''}))+btn('adjsc','以後都照新的',a.sc==='ever'?'on':'',dA({v:'ever'}))+'</div>')+(a.sc==='ever'?foreverNote():'')+btn('adjok',(a.sc==='ever'?'以後都 ':'今天 ')+n+' 分','primary',dA({k:a.k,key:a.key,v:n})); }
function adjDraw(){ var el=$('adjgo'); if(el)el.innerHTML=adjGo(); }
function adjRow(x,df,key){ var k=df.k, cur=E.refOf(df,{'var':x.d.refVar==='alt'?'alt':null}), sk=k+'|1'; if(!V.adj)V.adj={t:String(cur),cur:cur,sc:'',k:sk,key:key,tr:x.isTry}; else if(V.adj.cur!==cur){ V.adj.cur=cur; V.adj.t=String(cur); }
  return '<div class="adjb"><div class="irow"><div class="grow"><b>改時間</b><div class="hsub">目前 '+refTxt(cur)+(df.refBy?' <span class="tagw">'+(df.refBy==='day'?'今天 ':'已改 ')+df.ref+' 分</span>':'')+'</div></div>'+stepper()+'</div><div id="adjgo">'+adjGo()+'</div>'
    +(df.refBy&&!(x.isTry&&df.refBy==='plan')?btn('act',df.refBy==='day'?'改回原本（'+refTxt(MG.baseRef(x,k))+'）':'以後改回設定表（'+refTxt(MG.sheetRef(x.slot,k,x.date))+'）','link',dA({act:'nrefx',k:sk,key:key,close:1})):'')+'</div>'; }
function adjNote(x,df){ var w=MG.adjWhy(x,df.k), st=MG.findSt(x.d,df.k+'|1'); return df.kind==='timed'&&x.live&&w?'<div class="hint">'+esc(w)+'，不能改時間（這次照 '+refTxt(E.refOf(df,st))+'算）。'+(st&&!st.e&&!st.st?'要改先取消計時。':'要改先回到還沒做。')+'</div>':''; }
/* v14.3.0 dt＝「步驟時間」頁那一列照哪一天的版本；both＝平日、假日都有同名的這一步（長期調整照名稱記，改一次兩邊都變）；檢查清單只看不改 */
function planMinSheet(){ var d=V.sheet, p=d.k.split('|'), dt=d.dt, df=E.defOf(ST,p[0],p[1],dt), fr=MG.planFrom(p[0]); if(!df)return ''; if(df.from&&df.from>fr)fr=df.from; var sh=MG.sheetRef(p[0],p[1],dt), tm=df.kind==='timed'; if(tm&&!V.adj)V.adj={t:String(df.ref),cur:df.ref,ever:true,k:d.k};
  return H3(esc(p[1]))+'<div class="meta">'+slotName(p[0])+' · '+(tm?'現在 '+refTxt(df.ref)+(df.refBy==='plan'?'（設定表 '+refTxt(sh)+'）':'')+'。改了從 '+md(fr)+' 起都照新的'+(d.both?'，平日和假日的這一步一起變':'')+'。':'不計時，沒有參考時間可以改。')+'</div>'
    +'<div class="grp">檢查清單</div>'+(df.checks.length?'<ul class="cklist">'+df.checks.map(function(c){ return '<li>'+esc(c)+'</li>'; }).join('')+'</ul>':'<div class="hsub">這一步沒有檢查清單</div>')
    +(tm?'<div class="grp">參考時間</div><div class="irow center">'+stepper()+'</div><div id="adjgo">'+adjGo()+'</div>'+(df.refBy==='plan'?btn('planok','改回設定表（'+refTxt(sh)+'）','opt wide mt',dA({k:d.k,v:''})):''):''); }
/* v14.2.0 今天加一步 */
function addSheet(){ var key=sheetKey(), x=MG.nctx(key), L=E.addable(ST,x.slot,x.date,x.d);
  return H3('今天加一步')+(L.length?'<div class="meta">只加今天這一格，給星和滿分照那一步的規則。還沒做之前可以再拿掉。</div><div class="g2">'+L.map(function(df){ return btn('act','<b>'+esc(df.k)+'</b><small>'+(df.kind==='timed'?'參考 '+refTxt(df.ref):df.kind==='wait'?'等候，不計星':'不計時')+'</small>','opt two tall',dA({act:'nadd',k:df.k+'|1',key:key,close:1})); }).join('')+'</div>':'<div class="meta">這一格的步驟今天都有了，沒有可以加的。</div>'); }
function sheetKey(){ return (V.sheet&&V.sheet.key)||(V.page&&V.page.key)||MG.liveKey(); }
function stepSheet(){ var key=sheetKey(), sk=V.sheet.k, x=MG.nctx(key), d=x.d, p=sk.split('|'), k=p[0], df=E.defOf(ST,x.slot,k,x.date,x.d); if(!df)return H3('找不到這一步');
  var st=MG.findSt(d,sk), kd=df.kind, r=st?MG.sStars(x,df,st,false):null, h=H3(esc(st?nm(st):k)), ks=dA({k:sk,key:key}), more=!!V.sheet.more;
  var meta=function(t){ return '<div class="meta">'+t+'</div>'; };
  if(kd==='anchor'||kd==='point'){ h+=meta(st&&st.e?'記在 '+esc(st.e):'還沒記');
    if(x.live)h+=btn('act',(st&&st.e?'改成現在 ':'記現在 ')+nowTP().hm,'primary',dA({act:'nmark',k:sk,key:key,close:1}));
    h+=btn('time','選時刻','opt wide mt',dA({k:sk,f:'e',key:key})); /* v14.2.0 時鐘面板 */
    if(kd==='anchor'&&x.slot==='M'){ var ob=d.obs||{}, sw=ob.wake||ob.selfWake||ob.wakeBy==='self'; h+='<div class="lab mt">怎麼醒的</div><div class="seg">'+btn('act','叫醒的',ob.wakeBy==='call'&&!sw?'on':'',dA({act:'nwakeby',v:'call',key:key}))+btn('act','自己醒了',sw?'on':'',dA({act:'nwakeby',v:'self',key:key}))+'</div>'; if(sw)h+=btn('time','自己醒來幾點（選填）<span class="rv">'+esc(ob.wake||'還沒選')+' ›</span>','row',dA({k:sk,f:'wake',key:key})); }
    if(st&&st.e)h+=btn('act','清除時刻','opt danger wide mt',dA({act:'nundo',k:sk,key:key,close:1}));
    return h; }
  if(kd==='story'){ h+=meta(st&&st.heard?'有聽':st&&st.st==='skip'?'沒聽':'還沒記');
    h+='<div class="g2">'+btn('heard','有聽','opt'+(st&&st.heard?' on':''),dA({k:sk,v:'y',key:key,stay:1}))+btn('heard','沒聽','opt'+(st&&st.st==='skip'?' on':''),dA({k:sk,v:'n',key:key,stay:1}))+'</div>';
    if(st&&st.st==='skip')h+='<div class="field mt"><label>他的反應（一句，選填）</label><input type="text" data-in="nreact" data-key="'+esc(key)+'" value="'+esc((d.obs||{}).react||'')+'"></div>';
    if(MG.isRecorded(st))h+=btn('act','改回還沒記','opt danger wide mt',dA({act:'nundo',k:sk,key:key,close:1}));
    return h; }
  var marks=function(){ var a=[btn('act',kd==='wait'?'今天沒有':'今天沒做','opt',dA({act:'nstat',v:'skip',k:sk,key:key,close:1}))]; if(df.prevNight)a.push(btn('act','昨晚已做好','opt',dA({act:'nstat',v:'prev',k:sk,key:key,close:1}))); if(df.proxy)a.push(btn('act','大人代做（不給星）','opt',dA({act:'nstat',v:'adult',k:sk,key:key,close:1}))); return '<div class="g'+Math.max(2,a.length)+' mt">'+a.join('')+'</div>'; };
  var busyRow=function(){ return counts(df)?'<div class="grp">觀測</div>'+btn(st&&st.busy?'act':'busy','大人當時沒空<span class="rv '+(st&&st.busy?'on':'off')+'">'+(st&&st.busy?'是':'否')+'</span>','row',st&&st.busy?dA({act:'nbusy',k:sk,key:key}):dA({k:sk,key:key})):''; };
  var noteRow=function(){ return '<div class="field mt"><label>這一步的備註</label><input type="text" data-in="nsntext" data-k="'+esc(sk)+'" data-key="'+esc(key)+'" value="'+esc((st&&st.note)||'')+'" maxlength="120"></div>'; };
  if(st&&st.st){ h+=meta({skip:kd==='wait'?'記成今天沒有':'記成今天沒做',prev:'前晚做好',adult:'大人代做（不給星）',early:'早醒先做'+starSfx(r)}[st.st]||'')+adjNote(x,df); return h+btn('act','改回還沒做','primary',dA({act:'nundo',k:sk,key:key,close:1})); }
  var todo=!st||(!st.s&&!st.e&&!st.mv);
  if(x.live&&todo&&!x.defs.some(function(o){ return o.k===k; })&&E.adjHas(d,'off',k))return h+meta('今天不要這一步：平板不出現，滿分也不算。')+btn('act','加回來','primary',dA({act:'nback',k:sk,key:key,close:1})); /* v14.2.0 */
  if(todo){ h+=meta('還沒做 · '+stepSub(x,df));
    if(x.live){ if(kd==='untimed'&&!df.deadline&&!df.move){ var q=projQuick(x,df); h+=btn('quick','做完了'+starSfx(q),'primary',ks+' data-close="1"'); }
      else h+=btn('act',kd==='wait'?'開始等候':kd==='timed'?'開始計時':'開始','primary',dA({act:'nstart',k:sk,key:key,close:1})); }
    else { h+='<div class="lab">補記'+(kd==='timed'||kd==='wait'?'開始與完成':'完成')+'的時刻</div>';
      if(kd==='timed'||kd==='wait')h+='<div class="irow">開始 '+hmPicker('hps',x.slot,null)+'</div>';
      h+='<div class="irow">完成 '+hmPicker('hpe',x.slot,null)+'</div>';
      h+=btn('setboth','記下',kd==='untimed'&&!df.deadline?'primary':'primary',dA({k:sk,key:key,kind:kd,dl:df.deadline?1:''})); }
    if(!x.live)return h+marks();
    var added=df.added||(df.days==='wed'&&d.asWed&&wd(x.date)!==3);
    return h+(kd==='timed'?adjRow(x,df,key):'')+marks()+btn('act',added?'拿掉，今天不加這步':'今天不要這步','opt wide mt',dA({act:'noff',k:sk,key:key,close:1}))+(added||kd==='wait'?'':'<div class="hint">沒做：算 0 顆。不要：今天沒有這一步，滿分也跟著少。</div>'); }
  var running=!!st.s&&!st.e;
  if(st.mv&&!st.s){ h+=meta('等平板開始')+adjNote(x,df); return h+btn('act','取消開始','opt danger wide',dA({act:'nmvx',k:sk,key:key,close:1})); }
  if(running){ h+=meta((st.hold?'暫停中（等別的步驟）':st.pausedAt?'暫停中':kd==='wait'?'等候中':'計時中')+' · '+esc(st.s)+' 開始');
    if(st.hold)h+='<div class="g2">'+btn('act','繼續','opt pri',dA({act:'ndlgo',k:sk,key:key,close:1}))+btn('done','完成','opt',dA({k:sk,key:key}))+'</div>';
    if(kd==='wait')h+=btn('act','結束等候','primary',dA({act:'nfinish',k:sk,key:key,close:1}));
    h+='<div class="g3 mt">'+btn('sheet','改開始時刻','opt',dA({s:'time',k:sk,f:'s',key:key}))+(x.live&&kd!=='wait'?btn('sheet','其實是別步','opt',dA({s:'switch',k:sk,key:key})):'<span></span>')+btn('act','取消計時','opt danger',dA({act:'nundo',k:sk,key:key,close:1}))+'</div>';
    if(!x.live)h+='<div class="lab mt">補記完成時刻</div><div class="irow">'+hmPicker('hpe',x.slot,null)+btn('settime','確定','opt',dA({k:sk,f:'e',key:key,hp:'hpe'}))+'</div>';
    return h+adjNote(x,df)+busyRow(); }
  var used=E.durOf(st), pm=E.pauseMin(st);
  h+=meta((st.s?esc(MG.rangeText(st))+' · ':st.e&&st.e!=='—'?esc(st.e)+' 完成 · ':'')+(used!=null?'用了 '+used+' 分'+(pm?'（暫停 '+pm+' 分）':'')+(r&&r.ref!=null?'／參考 '+refTxt(r.ref):'')+' · ':'')+(r&&r.stars!=null?STAR+' '+r.stars:'')+(r&&r.leaveCap?' · '+esc(MG.LCAP_TAG):'')+(st.busy?' · 大人沒空':'')+(r&&r.overridden?' · 改過':'')+(E.repOf(st)>1?' · 第 '+E.repOf(st)+' 次只記時間':''));
  h+='<div class="g3">'+btn('sheet','改時刻','opt',dA({s:'times',k:sk,key:key}))+(r&&r.counts?btn('sheet','改星數','opt',dA({s:'stars',k:sk,key:key})):'<span></span>')+btn('sheet','整步重來','opt danger',dA({s:'redo',k:sk,key:key}))+'</div>';
  if(MG.canUnfin(x,st)&&(kd==='timed'||kd==='untimed')&&!x.d.steps.some(function(o){ return o!==st&&o.eAt&&st.eAt&&o.eAt>st.eAt; }))h+=btn('act','撤銷完成，接著計時','opt pri',dA({act:'nunfin',k:sk,key:key,close:1})); /* v13.7.4 SK-009：過了 10 秒也能撤銷完成、接著算（完成到撤銷之間算進這一步）；「改回沒做」改名整步重來、要先確認 */
  h+=busyRow()+adjNote(x,df);
  if(!more)return h+btn('more','其他記法：再做一次、接著補做、備註 ▾','link',dA({}));
  h+='<div class="grp">其他記法</div><div class="g2">'+(kd==='timed'?btn('act','再做一次','opt',dA({act:'nagain',k:sk,key:key,close:1})):'')+(MG.canUnfin(x,st)?btn('act','接著補做（中間不算）','opt',dA({act:'nmakeup',k:sk,key:key,close:1})):'')+'</div>'+noteRow();
  return h; }
function timeSheet(){ var key=sheetKey(), x=MG.nctx(key), sk=V.sheet.k, f=V.sheet.f, st=MG.findSt(x.d,sk), dft=E.defOf(ST,x.slot,sk.split('|')[0],x.date);
  if(dft&&(dft.kind==='anchor'||dft.kind==='point')){ var wk=f==='wake'; ckSet(ckHours(x.slot),wk?(x.d.obs||{}).wake:st&&st.e,true); /* v14.2.0 */
    return H3((wk?'自己醒來幾點':'選時刻 · '+esc(dft.k)))+ckHtml()+btn(wk?'setwake':'settime','確定 '+ckVal(),'primary',dA({k:sk,f:f,key:key,hp:'ck',close:1})); }
  return H3((f==='s'?'改開始時刻':'選時刻')+' · '+esc(st?nm(st):sk.split('|')[0]))+'<div class="irow">'+hmPicker('hpt',x.slot,st&&st[f])+'</div>'+btn('settime','確定','primary',dA({k:sk,f:f,key:key,hp:'hpt',close:1,then:V.sheet.then||''})); }
function timesSheet(){ var key=sheetKey(), x=MG.nctx(key), sk=V.sheet.k, st=MG.findSt(x.d,sk), df=E.defOf(ST,x.slot,sk.split('|')[0],x.date);
  var h=H3('改時刻 · '+esc(nm(st)))+'<div class="hint">手動改時刻改回整分鐘算星。</div>';
  if(st.s)h+='<div class="lab">開始</div><div class="irow">'+hmPicker('hts',x.slot,st.s)+btn('settime','改開始','opt',dA({k:sk,f:'s',key:key,hp:'hts'}))+'</div>';
  if(st.e&&st.e!=='—'||df.kind!=='untimed'||df.deadline)h+='<div class="lab mt">完成</div><div class="irow">'+hmPicker('hte',x.slot,st.e!=='—'?st.e:null)+btn('settime','改完成','opt',dA({k:sk,f:'e',key:key,hp:'hte'}))+'</div>';
  if(x.live&&st.e&&counts(df))h+=btn('act','完成改成現在 '+nowTP().hm,'opt wide mt',dA({act:'nnow',f:'e',k:sk,key:key,close:1}));
  return h; }
function starsSheet(){ var key=sheetKey(), x=MG.nctx(key), sk=V.sheet.k, st=MG.findSt(x.d,sk), df=E.defOf(ST,x.slot,sk.split('|')[0],x.date), full=E.fullOf(ST,df), a=[];
  for(var i=0;i<=Math.max(full,ST.starFull);i++)a.push(btn('act',STAR+' '+i,'opt'+(st.starsOverride===i?' on':''),dA({act:'nstar',n:i,k:sk,key:key,close:1})));
  return H3('改星數 · '+esc(nm(st)))+'<div class="g4">'+a.join('')+'</div>'+btn('act','照規則重算','opt wide mt',dA({act:'nstar',n:'',k:sk,key:key,close:1})); }
function busySheet(){ var key=sheetKey(), sk=V.sheet.k, x=MG.nctx(key), st=MG.findSt(x.d,sk);
  return H3('大人當時沒空')+'<div class="meta">他做完叫你、你晚一點才按完成，時間不該算他的。他是什麼時候叫你的？</div><div class="g3">'+[1,2,3,5,8].map(function(m){ return btn('busyat',m+' 分前','opt',dA({k:sk,key:key,m:m})); }).join('')+btn('more','選時刻','opt',dA({}))+'</div>'
    +(V.sheet.more?'<div class="irow mt">'+hmPicker('hpb',x.slot,null)+btn('busyat','確定','opt',dA({k:sk,key:key,hp:'hpb'}))+'</div>':'')
    +btn('busyat','只記沒空，時間不改','opt wide mt',dA({k:sk,key:key,m:0})); }
function checksSheet(){ var key=sheetKey(), x=MG.nctx(key), sk=V.sheet.k, st=MG.findSt(x.d,sk); if(!st)return H3('檢查');
  var c=MG.checksOf(x,st), on=st.chk||[], all=c.every(function(_,i){ return on.indexOf(i)>=0; }), left=c.filter(function(_,i){ return on.indexOf(i)<0; }).length;
  return H3(esc(nm(st))+' · 檢查')+c.map(function(t,i){ var y=on.indexOf(i)>=0; return '<button type="button" class="ckrow'+(y?' on':'')+'" data-a="act"'+dA({act:'nchk',k:sk,i:i,key:key,stay:1})+' aria-pressed="'+y+'"><span class="bx">'+(y?IC.chk:'')+'</span>'+esc(t)+'</button>'; }).join('')
    +btn('act','全部都好了','link',dA({act:'nchkall',k:sk,key:key,stay:1}))+'<button type="button" class="primary" data-a="donego"'+dA({k:sk,key:key})+(all?'':' disabled')+'>'+(all?'完成':'還差 '+left+' 項')+'</button>'; }
function pauseSheet(){ var key=sheetKey(), sk=V.sheet.k;
  var h=H3('暫停原因')+'<div class="g2">'+MG.PAUSE_REASONS.map(function(r){ return btn('act',esc(r),'opt',dA({act:'npausego',v:r,k:sk,key:key,close:1})); }).join('')+'</div>';
  if(MG.KPA)h+='<div class="grp">平板的暫停（'+esc(MG.kpaNote(MG.fkParts(key).date))+'）</div><div class="g2">'+MG.KPA.map(function(o){ return btn('act',esc(o.v),'opt',dA({act:'nkpause',v:o.v,k:sk,key:key,close:1})); }).join('')+'</div>';
  return h; }
function pickSheet(){ var key=sheetKey(), x=MG.nctx(key), todo=todoList(x);
  return H3('換一步')+(todo.length?'<div class="g2">'+todo.map(function(t){ return btn('pick',esc(t.df.k)+(t.held?'（繼續）':''),'opt'+(UI.kidPick===t.df.k?' on':''),dA({v:t.df.k,key:key})); }).join('')+'</div>':'<div class="meta">沒有其他還沒做的步驟</div>')+'<div class="hint">平板上他選的那一步會先排在主卡。</div>'; }
function switchSheet(){ var key=sheetKey(), x=MG.nctx(key), st=MG.findSt(x.d,V.sheet.k);
  var o=x.defs.filter(function(df){ return (df.kind==='timed'||df.kind==='untimed')&&df.k!==st.k&&!MG.isRecorded(MG.findSt(x.d,df.k+'|1')); });
  return H3('其實是別步')+'<div class="meta">「'+esc(nm(st))+'」會回到未做，新的一步從現在開始計時。</div>'+(o.length?'<div class="g2">'+o.map(function(df){ return btn('act',esc(df.k),'opt',dA({act:'nswitch',k:df.k+'|1',key:key,close:1})); }).join('')+'</div>':'<div class="meta">沒有其他還沒記的步驟</div>'); }
function askRunSheet(){ var q=UI.nask, key=q.key, x=MG.nctx(key), ru=MG.runningOf(x.d,x); if(!ru){ UI.nask=null; return ''; }
  return H3('「'+esc(nm(ru))+'」還在計時')+'<div class="meta">要開始「'+esc(q.k)+'」，先決定「'+esc(nm(ru))+'」怎麼處理：</div><div class="col">'+btn('act','「'+esc(nm(ru))+'」先完成，再開始','opt',dA({act:'naskyes',key:key,close:1}))+btn('act','剛剛記錯了，改記成「'+esc(q.k)+'」','opt',dA({act:'nswitch',k:q.k+'|'+(q.rep||1),key:key,close:1}))+btn('act','取消','opt',dA({act:'naskno',key:key,close:1}))+'</div>'; }
function askAfterSheet(){ var q=UI.nafter; return H3('還沒輪到')+'<div class="meta">「'+esc(q.k)+'」要在「'+esc(q.by)+'」之後，確定先做？</div><div class="g2">'+btn('act','確定先做','opt pri',dA({act:'naftergo',key:q.key,close:1}))+btn('act','取消','opt',dA({act:'nafterx',key:q.key,close:1}))+'</div>'; }
function slotSheet(){ var key=MG.liveKey(), x=MG.nctx(key), d=x.d, kp=MG.fkParts(key), h=H3('這一格 · '+(kp.isTry?'試跑 ':'')+(kp.slot==='M'?'今早':'今晚'));
  if(kp.slot==='N')h+='<div class="field"><label>晚餐</label>'+modeSeg('act',d.modeSet||d.mode==='外食'?d.mode:null,function(m){ return {act:'nmode',v:m,key:key}; })+'</div>';
  var anc=x.defs.filter(function(df){return df.kind==='anchor'})[0], ast=anc?MG.findSt(d,anc.k+'|1'):null;
  if(anc)h+=btn('step',esc(anc.k)+'<span class="rv">'+(ast&&ast.e?esc(ast.e):'還沒記')+' ›</span>','row',dA({k:anc.k+'|1',key:key}));
  if(E.hasLate(ST,kp.slot,kp.date))h+=btn('act','晚歸，只算晚歸步驟<span class="rv '+(d.late?'on':'off')+'">'+(d.late?'開':'關')+'</span>','row',dA({act:'nlate',key:key}));
  if(kp.slot==='N'){ var nd=MG.addDays(kp.date,1), wn=wd(nd); if(wn!==3&&wn!==0&&wn!==6){ var w=RUN.wedNext, on=kp.isTry?!!d.tryWedNext:!!(w&&w.date===nd&&w.on); h+=btn('act',esc(ST.texts.label_next_wed||'明早照週三排')+'<span class="rv '+(on?'on':'off')+'">'+(on?'開':'關')+'</span>','row',dA({act:'nwednext',key:key})); } }
  else if(wd(kp.date)!==3)h+=btn('act',esc(ST.texts.label_today_wed||'今天照週三排')+'<span class="rv '+(d.asWed?'on':'off')+'">'+(d.asWed?'開':'關')+'</span>','row',dA({act:'nwedtoday',key:key}));
  if(x.defs.some(function(df){ return df.refAlt!=null; })){ var alt=x.defs.filter(function(df){ return df.refAlt!=null; })[0]; h+=btn('act','參考時間<span class="rv">'+esc(d.refVar==='alt'?alt.refAltLabel:(alt.refLabel||'一般'))+' ›</span>','row',dA({act:'nrefvar',key:key})); }
  if(kp.slot==='M'){ var ne=d.steps.filter(function(q){ return q.st==='early'; }).length; h+=btn('sheet','早醒先做<span class="rv">'+ne+' 步 ›</span>','row',dA({s:'early',key:key})); }
  h+=endRow(x)+gdRow();
  h+=btn('sheet','清除這格草稿','row red',dA({s:'clear',key:key}));
  return h; }
function earlySheet(){ var key=sheetKey(), x=MG.nctx(key);
  return H3('早醒先做')+'<div class="meta">勾已經先做好的步驟（每步 '+ST.earlyStar+' 顆）</div>'+x.defs.filter(function(df){ return df.kind==='timed'||df.kind==='untimed'; }).map(function(df){ var st=MG.findSt(x.d,df.k+'|1'), y=!!(st&&st.st==='early'); return '<button type="button" class="ckrow'+(y?' on':'')+'" data-a="early"'+dA({k:df.k,key:key,v:y?'0':'1'})+'><span class="bx">'+(y?IC.chk:'')+'</span>'+esc(df.k)+'</button>'; }).join(''); }
function clearSheet(){ var key=sheetKey(), kp=MG.fkParts(key), s=MG.M.byKey[key];
  return H3(s?'放棄修改？':'清除這格草稿？')+'<div class="meta">'+(s?'這次的修改會丟掉，日曆上的紀錄不變。':'這一格記的步驟會清掉，兩台手機和平板一起清。')+'</div><div class="g2">'+btn('close','不要','opt')+btn('clear','清除','opt danger',dA({key:key}))+'</div>'; }
function finishSheet(){ var key=sheetKey(), x=MG.nctx(key), d=x.d, kp=MG.fkParts(key), sc=x.scF, c=sc.cnt, h=H3(kp.isTry&&d.submitted?'試跑送出的內容':'收尾送出');
  var ru=MG.runningOf(d,x);
  if(ru&&!d.submitted&&!V.sheet.anyway)h+='<div class="askbox"><div>還有「'+esc(nm(ru))+'」在計時</div><div class="g3">'+btn('finrun','先完成再送','opt pri',dA({k:MG.skey(ru),key:key}))+btn('anyway','仍要送出','opt',dA({key:key}))+btn('close','取消','opt')+'</div></div>';
  var sto=x.defs.filter(function(df){ return df.kind==='story'; })[0], sst=sto?MG.findSt(d,sto.k+'|1'):null;
  if(sto)h+='<div class="field"><label>'+esc(sto.k)+'</label><div class="seg">'+btn('heard','有聽',sst&&sst.heard?'on':'',dA({k:sto.k+'|1',v:'y',key:key,stay:1}))+btn('heard','沒聽',sst&&sst.st==='skip'?'on':'',dA({k:sto.k+'|1',v:'n',key:key,stay:1}))+'</div></div>';
  if(sst&&sst.st==='skip')h+='<div class="field"><label>他的反應（一句，選填）</label><input type="text" data-in="nreact" data-key="'+esc(key)+'" value="'+esc((d.obs||{}).react||'')+'" maxlength="80"></div>';
  var pt=x.defs.filter(function(df){ return df.kind==='point'; })[0], pst=pt?MG.findSt(d,pt.k+'|1'):null;
  if(pt)h+=btn('step',esc(pt.k)+'<span class="rv">'+(pst&&pst.e?esc(pst.e):'還沒記')+' ›</span>','row',dA({k:pt.k+'|1',key:key}));
  if(x.slot==='M'){ var ob=d.obs||{}; h+='<div class="field mt"><label>精神</label><div class="seg">'+MG.MOODS.map(function(m){ return btn('act',m,ob.mood===m?'on':'',dA({act:'nmood',v:m,key:key,stay:1})); }).join('')+'</div></div>'; }
  h+='<div class="sums"><div class="sum"><span>給星</span><b>'+c.star+' 步</b></div><div class="sum"><span>沒做</span><b>'+c.skip+' 步</b></div>'+(c.prev||c.adult?'<div class="sum"><span>前晚做好／大人代做</span><b>'+c.prev+'／'+c.adult+' 步</b></div>':'')
    +'<div class="sum"><span>空著，會記「忘了記」</span><b class="'+(c.forgot?'red':'')+'">'+c.forgot+' 步</b></div><div class="sum"><span>'+(x.slot==='M'?'今早':'今晚')+'</span><b>'+STAR+' '+sc.total+' / '+sc.full+'</b></div></div>';
  if(x.s)h+='<div class="hint">已登記 '+x.slot+'+'+x.s.n+'，送出後改成 '+x.slot+'+'+sc.total+'</div>';
  h+='<div class="field"><label>特殊狀況（可不選）</label><div class="chips">'+MG.SITU[x.slot].concat(d.situ.filter(function(t){ return MG.SITU[x.slot].indexOf(t)<0; })).map(function(t){ return btn('act',esc(t),'opt'+(d.situ.indexOf(t)>=0?' on':''),dA({act:'nsitu',v:t,key:key,stay:1})); }).join('')+'</div></div>';
  h+='<div class="field"><label>備註（可空白）</label><input type="text" data-in="nnotec" data-key="'+esc(key)+'" value="'+esc(d.note||'')+'" placeholder="'+esc(MG.T('note_placeholder')||'')+'"></div>';
  var needStory=!!sto&&!(sst&&(sst.heard||sst.st==='skip'));
  if(kp.isTry){ var desc=MG.nLines(x.slot,x.date,d).join('\n');
    h+='<details class="prev"'+(d.submitted?' open':'')+'><summary>會寫進日曆的內容</summary><div class="hint">標題 '+x.slot+'+'+sc.total+'</div><textarea readonly rows="'+Math.min(14,desc.split('\n').length+1)+'" id="trydesc">'+esc(desc)+'</textarea></details>';
    h+=d.submitted?'<div class="hint">已試跑送出，平板顯示總結</div>':'<button type="button" class="primary" data-a="send"'+dA({key:key})+(needStory?' disabled':'')+'>試跑送出（不寫日曆）</button>'; }
  else h+='<button type="button" class="primary" data-a="send"'+dA({key:key})+(needStory||MG.busy?' disabled':'')+'>'+(x.s?'更新日曆紀錄':'送出到日曆')+'</button>';
  if(needStory&&(!d.submitted||d.makeup))h+='<div class="hint">先選'+esc(sto.k)+'有聽或沒聽。</div>';
  return h; }
function statusSheet(){ var t=MG.tabletState(), pend=MG.pendingCount(), h=H3('連線狀態');
  var line=function(c,a,b){ return '<div class="stline"><i class="'+c+'"></i>'+a+'<span>'+b+'</span></div>'; };
  h+=line(pend?'w':'',PC()?'這台電腦':'這台手機',pend?pend+' 筆待同步':NET.syncOkAt?'已同步 · '+hmsOf(NET.syncOkAt):'這次開頁還沒寫過');
  h+=line(!t.known?'w':t.down?'b':'','平板',!t.known?(NET.kidReadAt?'沒有心跳資料':'還沒讀到'):t.down?Math.round(t.age/60000)+' 分鐘沒回報':'在線 · '+Math.round(t.age/1000)+' 秒前回報');
  if(UI.kidErr)h+=line('b','平板出問題',esc(UI.kidErr.hm+' '+UI.kidErr.msg));
  h+=line('','另一台手機',NET.otherAt?hmOf(NET.otherAt)+' 寫入':'這次開頁後沒有看到');
  h+=line(MG.UI.libLoadErr?'w':'','日曆與獎勵','讀取於 '+(NET.calAt||'—'));
  var msgs=[]; if(MG.S.msg)msgs.push(MG.S.msg); if(NET.lastErr)msgs.push(NET.lastErr); if(MG.UI.libLoadErr)msgs.push('獎勵讀取失敗：'+MG.UI.libLoadErr); if(window.LIBRARY&&window.LIBRARY.state.warn)msgs.push(window.LIBRARY.state.warn); if((ST.zyMissing||[]).length)msgs.push('駕駛艙有字還沒有注音（或音節數對不上）：'+ST.zyMissing.join('、'));
  if(msgs.length)h+='<div class="hint">'+msgs.map(esc).join('<br>')+'</div>';
  if(NET.needPick)h+=btn('pickfiles','去選檔','opt wide mt');
  return h+btn('reload','重新讀取','primary'); }
/* v13.7.3 試跑是練習：抽屜標明「不算正式、不寫日曆」，按鈕寫「試跑早上／試跑晚上」「在家吃（試跑）」；正式的格可以記時多一行提醒去按「開始」 */
function tryWarn(){ var M=MG.M; if(!M)return ''; var rk=MG.realKey(), kp=MG.fkParts(rk||''), rd=rk?MG.fdGet(rk):null; if(!rk||M.byKey[rk]||M.exempt[rk]||!MG.slotOpen(kp.date,kp.slot)||(noRegDay(kp.date)&&!rd))return '';
  if(rd&&!rd.submitted)return '<div class="hint warn">正式的'+(kp.slot==='M'?'今早':'今晚')+'已經在記；試跑時'+nowName()+'改看試跑，正式的那格先擋住。</div>';
  return '<div class="hint warn">要記正式的'+(kp.slot==='M'?'今早':'今晚')+'，請按「取消」，回去按「開始'+(kp.slot==='M'?'今早':'今晚')+'」（晚上先選在家吃或外食）。</div>'; }
function trySheet(){ if(V.sheet.tryN){ var ask=lateAsk(), tl=V.sheet.tryLate, nl=ask&&tl==null, lv=tl==null?null:tl?'1':'0', dis=nl?' disabled':''; /* v13.7.4 試跑晚上也能選晚歸 */
    return H3('試跑 · 晚上（練習）')+'<div class="meta">試跑不寫日曆、不算星星。晚餐在家吃還是外食？選了就開始試跑。</div>'+tryWarn()+lateRow('trylate',tl==null?null:tl,function(v){ return {v:v?'1':'0'}; },ask)+'<div class="g2 mt">'+btn('trygo','在家吃（試跑）','opt tall',dA({v:'N',m:'在家',l:lv})+dis)+btn('trygo','外食（試跑）','opt tall',dA({v:'N',m:'外食',l:lv})+dis)+'</div>'+(nl?'<div class="hint warn">先回答今天晚歸嗎</div>':'')+'<div class="right">'+btn('close','取消','opt pad')+'</div>'; }
  return H3('試跑（練習，不算正式）')+'<div class="meta">照常計時、平板照常說話，但不寫日曆、不算星星。</div>'+tryWarn()+'<div class="g2">'+btn('trygo','試跑早上','opt tall',dA({v:'M'}))+btn('trygo','試跑晚上','opt tall',dA({v:'N'}))+'</div><label class="cbx mt"><input type="checkbox" id="trywed">當作週三</label><div class="right">'+btn('close','取消','opt pad')+'</div>'; }
/* v13.7.3 轉成正式的按鈕：不能轉時灰掉並寫原因 */
function promoteBtn(){ var why=MG.tryPromoteWhy(), u=UI.try||UI.tryAsk, nm=u&&u.slot==='M'?'今早':'今晚';
  return '<button type="button" class="opt pri" data-a="trypromote"'+(why?' disabled':'')+'>把這次試跑轉成正式的'+nm+'</button>'+(why?'<div class="hint">'+esc(why)+'</div>':'<div class="hint">記過的步驟和正在計時的那一步原樣搬過去，接著記；送出時才寫日曆。</div>'); }
/* v13.1.0 試跑中點了今天正在進行的真格；v13.7.3 多「轉成正式」 */
function tryBusySheet(){ return H3('試跑中')+'<div class="meta">現在記的是試跑（不寫日曆、不算星星）。要記正式的，把試跑轉成正式，或結束試跑。</div>'+promoteBtn()+'<div class="g2 mt">'+btn('close','繼續試跑','opt')+btn('sheet','結束試跑','opt danger',dA({s:'tryEnd'}))+'</div>'; }
/* v13.7.3 重新打開時剛才在試跑：先問，不再默默回到試跑 */
function tryAskSheet(){ var u=UI.tryAsk; if(!u)return ''; var nm=u.slot==='M'?'今早':'今晚';
  return H3('剛才在試跑')+'<div class="meta">'+devName()+'剛才在試跑'+nm+'，記了 '+(u.n||0)+' 步。試跑不寫日曆、不算星星；正式的'+nm+'要另外記。</div>'
    +promoteBtn()+'<div class="g2 mt">'+btn('tryresume','回到試跑','opt')+btn('sheet','結束試跑，改記正式的','opt danger',dA({s:'tryEnd'}))+'</div>'; }
function redoSheet(){ var key=sheetKey(), sk=V.sheet.k; return H3('整步重來？')+'<div class="meta">「'+esc(sk.split('|')[0])+'」這次記的時間會清掉，回到還沒做；再按開始就從頭計時，平板語音引導也從第一段開始。只是不小心按到完成，請按「撤銷完成，接著計時」。</div><div class="g2">'+btn('close','返回','opt')+btn('act','整步重來','opt danger',dA({act:'nundo',k:sk,key:key,close:1}))+'</div>'; } /* v13.7.4 */
function tryEndSheet(){ return H3('結束試跑？')+'<div class="meta">試跑記的'+((UI.tryAsk&&UI.tryAsk.n)?' '+UI.tryAsk.n+' 步':'步驟')+'與計時會清掉、不能復原，兩台手機和平板一起離開試跑。要留著這些步驟，改按「轉成正式」。</div><div class="g2">'+btn('close',UI.tryAsk?'返回':'繼續試跑','opt')+btn('tryend','結束試跑','opt danger')+'</div>'; }
/* k0＝電腦版紀錄頁右邊那一塊直接指定的格（標題不帶關閉鈕） */
function detailSheet(k0){ var key=k0||V.sheet.key, H3=k0?PCV.h2:H3s, M=MG.M, s=M.byKey[key], kp=MG.fkParts(key); if(!s)return H3('沒有紀錄');
  var h=H3(md(kp.date)+' 週'+WD[wd(kp.date)]+' '+slotName(kp.slot)+' · '+STAR+s.n);
  if(s.isNew){ var x={slot:kp.slot,date:kp.date,d:{adj:s.adj,mode:s.time.mode,steps:s.nsteps}}, al=E.adjLine(ST,kp.slot,kp.date,x.d); h+='<div class="meta">從日曆說明還原'+(s.time.mode?' · '+esc(s.time.mode):'')+(s.late?' · 晚歸':'')+(s.asWed?' · 照週三':'')+' · 滿分 '+s.full+(al?'<br>'+esc(al):'')+'</div><div class="dt h"><span>步驟</span><span>開始</span><span>用時／參考</span><span class="r">星</span></div>';
    var rows=s.score.per.slice(); (s.nsteps||[]).forEach(function(st){ if(E.repOf(st)>1){ var df=E.defOf(ST,kp.slot,st.k,kp.date,x.d); if(df)rows.push({def:df,step:st,r:MG.sStars(x,df,st,true)}); } });
    h+=rows.map(function(p){ var st=p.step||{}, df=p.def, r=p.r, kd=df.kind, nmx=st.k?E.nameOf(st):df.k, tm='—', us='—', sv='', ov=false;
      if(kd==='anchor'||kd==='point'){ tm=st.e||st.s||'—'; }
      else if(kd==='story'){ sv=st.heard?'有聽':st.st==='skip'?'沒聽':'忘了記'; }
      else { tm=st.s||(st.e&&st.e!=='—'?st.e:'—'); var du=E.durOf(st); if(du!=null){ us=du+(r.ref!=null?' / '+r.ref:'')+' 分'; ov=!!r.over; if(k0&&ov)us+='，超時'; }
        sv=r.noStar&&(r.state==='done'||r.state==='early')?'不計':{skip:'沒做',prev:'前晚',adult:'代做',early:STAR+(r.stars!=null?r.stars:''),forgot:'忘了記',empty:'忘了記',rep:'只記時間'}[r.state]||(kd==='wait'?'不計':r.stars!=null?(k0?STAR+' ':'')+r.stars:''); }
      return '<div class="dt"><span>'+esc(nmx)+(st.busy?'<small> 大人沒空</small>':'')+'</span><span class="tm">'+esc(tm)+'</span><span class="us'+(ov?' over':'')+'">'+esc(us)+'</span><span class="st">'+esc(sv)+'</span></div>'; }).join(''); }
  else { h+='<div class="meta">舊制紀錄'+(s.ev?' · '+esc(s.ev.text):'')+'</div>'+(s.flow||[]).map(function(f){ return '<div class="dt"><span>'+esc(f.k)+'</span><span class="tm">'+esc(f.t||'—')+'</span><span class="us">'+(f.mn!=null?f.mn+' 分':'')+'</span><span class="st">'+(f.skip?'沒做':f.heard?'有聽':f.forgot?'忘了記':'')+'</span></div>'; }).join(''); }
  var ob=MG.obsText(s.obs), cs=MG.obsSteps(s);
  if(s.pickMs!=null)h+='<div class="sum"><span>選任務時間</span><b>合計 '+esc(MG.pickText(s.pickMs))+'</b></div>';
  if(ob||cs.bz)h+='<div class="sum"><span>觀測</span><b>'+esc([ob,cs.bz?'大人沒空 '+cs.bz+' 步':''].filter(Boolean).join('｜'))+'</b></div>';
  if(s.situ.length)h+='<div class="sum"><span>情況</span><b>'+esc(s.situ.join('、'))+'</b></div>';
  h+='<div class="sum"><span>備註</span><b>'+esc(s.note||'—')+'</b></div>';
  if(s.legacy)h+='<div class="hint">'+esc(s.legacy)+'</div>';
  return h+'<div class="g2 mt">'+btn('reopen','改這一格','opt',dA({key:key}))+(s.url?'<a class="opt" href="'+esc(s.url)+'" target="_blank" rel="noopener">在日曆打開</a>':'<span></span>')+'</div>'; }
function cellSheet(){ var key=V.sheet.key, M=MG.M, kp=MG.fkParts(key), ex=M.exempt[key], h=H3(md(kp.date)+' 週'+WD[wd(kp.date)]+' '+slotName(kp.slot)), op=MG.slotOpen(kp.date,kp.slot);
  if(ex)return h+'<div class="meta">免登原因：'+esc(ex.reason)+(ex.whole?'（整天）':'（只這格）')+'</div>'+(ex.url?'<a class="opt wide" href="'+esc(ex.url)+'" target="_blank" rel="noopener">在日曆打開</a>':'');
  return h+'<div class="col">'+(op?btn('page',MG.fdGet(key)?'繼續補登這一格':'補登這一格','primary',dA({key:key})):'<div class="meta">'+ST.open[kp.slot]+' 起才能登記</div>')+btn('sheet','免登，說原因','opt',dA({s:'exempt',key:key}))+'</div>'; }
function exemptSheet(){ var key=V.sheet.key, kp=MG.fkParts(key), M=MG.M, other=M.exempt[kp.date+'|'+(kp.slot==='M'?'N':'M')], lock=!!(other&&!other.whole), ed=V.ex||(V.ex={reason:'',scope:'slot'}); if(lock)ed.scope='slot';
  return H3('免登 · '+md(kp.date)+' '+slotName(kp.slot))+'<div class="g2">'+MG.EX_REASONS.map(function(r){ return btn('exr',esc(r),'opt'+(ed.reason===r?' on':''),dA({v:r})); }).join('')+'</div>'
    +'<div class="field mt"><label>或自填原因</label><input type="text" id="exfree" maxlength="20" value="'+esc(MG.EX_REASONS.indexOf(ed.reason)<0?ed.reason:'')+'"></div>'
    +'<div class="field"><label>範圍</label><div class="seg">'+btn('exs','只這格',ed.scope==='slot'?'on':'',dA({v:'slot'}))+(lock?'':btn('exs','整天',ed.scope==='day'?'on':'',dA({v:'day'})))+'</div></div>'
    +btn('exsave','寫入免登','primary',dA({key:key})); }
function settleSheet(){ var sd=V.sheet.sd, step=V.sheet.step||1, M=MG.M, s=M.sats.filter(function(z){ return z.date===sd; })[0]; if(!s)return H3('結算');
  var st=MG.setSt(sd), bk=MG.bookOf(s,st), B=M.bonusFor(sd,bk), av=M.availAt(st.date||s.defDate||sd,sd,bk), cap=av.avail+B.left, chk=MG.checkSet(s,st,av);
  if(step==='c')return confirmSheet(s,st,chk);
  if(step===1){ var h=H3('結算 1／3 · 怎麼結');
    if(s.isNew&&M.keepOpen){ var avN=M.availAt(st.date||s.defDate||sd,sd,'new'), nN=avN.avail+M.bonusFor(sd,'new').left; h+='<div class="field"><label>這次用</label><div class="seg">'+btn('setv','舊星 '+M.oldLeft+' 顆',bk==='old'?'on':'',dA({f:'book',v:'old'}))+btn('setv','新星 '+nN+' 顆',bk==='new'?'on':'',dA({f:'book',v:'new'}))+'</div></div>'; }
    h+='<div class="col">'+[['redeem','換冒險，選兌換項目'],['save','存起來'],['delay','延後兌換']].map(function(m){ return btn('setmode',m[1],'opt left'+(st.mode===m[0]?' on':''),dA({v:m[0]})); }).join('')+'</div>';
    h+='<div class="field mt"><label>他有沒有自己提起要存星星？</label><div class="seg">'+MG.ASKS.map(function(v){ return btn('setv',v==='有提'?'有':'沒有',st.ask===v?'on':'',dA({f:'ask',v:v})); }).join('')+'</div></div>';
    return h+'<div class="hint">可用 '+STAR+cap+(av.carryOpen&&av.carryLeft?'（含上月結轉 '+av.carryLeft+'）':'')+'</div>'; }
  if(step===2){ var cards=MG.cardsFor(bk!=='old'), byId={}; cards.forEach(function(q){ byId[q.id]=q; }); st.items=st.items.filter(function(i){ return byId[i]; });
    var chosen=st.items.map(function(i){ return byId[i]; }), used=chosen.reduce(function(n,q){ return n+q.n; },0), left=cap-used, scr=chosen.filter(function(q){ return q.screen; }).length;
    var h2=H3('結算 2／3 · 選項目')+'<div class="meta">可用 '+STAR+cap+(used?' · 選了 '+used+' · 還剩 '+left:'')+' · 每次最多 '+ST.maxItems+' 件</div>';
    if(!cards.length)h2+='<div class="meta">目前沒有上架的獎勵。</div>';
    var tiers=bk!=='old'?ST.tiers:[''];
    tiers.forEach(function(t){ var cs=cards.filter(function(q){ return q.tier===t; }); if(!cs.length)return; if(t){ var pr=ST.prices[t]; h2+='<div class="grp">'+esc(pr.label)+' · '+STAR+pr.price+(ST.priceTag?'（'+esc(ST.priceTag)+'）':'')+'</div>'; }
      h2+=cs.map(function(q){ var on=st.items.indexOf(q.id)>=0, why=on?'':st.items.length>=ST.maxItems?'最多 '+ST.maxItems+' 個':q.n>left?'還差 '+(q.n-left):(q.screen&&scr>=ST.screenPerWeek)?'螢幕一週 '+ST.screenPerWeek+' 次':'';
        return '<button type="button" class="row'+(on?' sel':'')+(why?' dis':'')+'" data-a="setpick"'+dA({i:q.id,dis:why?'1':''})+'>'+esc(q.name)+'<span class="rv">'+(on?'已選':why?esc(why):STAR+q.n)+'</span></button>'; }).join(''); });
    if(chk.msg)h2+='<div class="warnline">'+esc(chk.msg)+'</div>';
    return h2+'<button type="button" class="primary" data-a="setstep" data-v="3"'+(chk.ok?'':' disabled')+'>下一步</button>'; }
  var lab=st.mode==='save'?'存起來':st.mode==='delay'?'延後兌換':(chk.picks||[]).map(function(p){ return p.name; }).join('＋');
  var h3=H3('結算 3／3 · 確認')+'<div class="field"><label>結算日</label><div class="seg wrap">'+s.opts.map(function(d){ return btn('setv',MG.dateLabel(d),(st.date||s.defDate)===d?'on':'',dA({f:'date',v:d})); }).join('')+'</div></div>';
  h3+='<div class="sums"><div class="sum"><span>本週</span><b>'+STAR+' '+s.week+'</b></div><div class="sum"><span>方式</span><b>'+esc(lab)+'</b></div><div class="sum"><span>換掉</span><b>'+STAR+' '+(chk.total||0)+'</b></div><div class="sum"><span>結算後剩</span><b>'+STAR+' '+(chk.after!=null?chk.after:'—')+'</b></div></div>';
  if(chk.msg)h3+='<div class="warnline">'+esc(chk.msg)+'</div>';
  h3+='<div class="field"><label>結算備註</label><input type="text" data-in="snote" value="'+esc(st.note||'')+'" placeholder="可空白"></div>';
  return h3+'<button type="button" class="primary" data-a="writeset"'+dA({sd:sd})+(chk.ok&&!MG.busy?'':' disabled')+'>寫入結算</button>'+btn('setstep','上一步','link',dA({v:st.mode==='redeem'?2:1})); }
/* v13.4.0 有平板申請時的確認頁（預選好）：確認兌換／確認存起來；改選別的（到選項目）、存起來 */
function confirmSheet(s,st,chk){ var sd=s.date, rq=MG.kidReq(sd), red=st.mode==='redeem', nm0=red?(chk.picks||[]).map(function(p){ return p.name; }).join('＋'):'';
  var kn=rq?(rq.kind==='redeem'?'他在平板選了「'+esc(rq.name||'（已下架的項目）')+'」':'他在平板選了「先存著」'):'';
  var h=H3('結算 · 他的申請')+(kn?'<div class="kidnote">'+kn+'</div>':'');
  h+='<div class="field"><label>結算日</label><div class="seg wrap">'+s.opts.map(function(d){ return btn('setv',MG.dateLabel(d),(st.date||s.defDate)===d?'on':'',dA({f:'date',v:d})); }).join('')+'</div></div>';
  h+='<div class="field mt"><label>他有沒有自己提起要存星星？</label><div class="seg">'+MG.ASKS.map(function(v){ return btn('setv',v==='有提'?'有':'沒有',st.ask===v?'on':'',dA({f:'ask',v:v})); }).join('')+'</div></div>';
  h+='<div class="sums"><div class="sum"><span>本週</span><b>'+STAR+' '+s.week+'</b></div><div class="sum"><span>方式</span><b>'+esc(red?(nm0||'（沒有可換的項目）'):'存起來')+'</b></div><div class="sum"><span>換掉</span><b>'+STAR+' '+(chk.total||0)+'</b></div><div class="sum"><span>結算後剩</span><b>'+STAR+' '+(chk.after!=null?chk.after:'—')+'</b></div></div>';
  if(chk.msg)h+='<div class="warnline">'+esc(chk.msg)+'</div>'; else if(red&&!chk.ok)h+='<div class="warnline">這一項現在不能換（可能已下架），請改選別的。</div>';
  h+='<div class="field"><label>結算備註</label><input type="text" data-in="snote" value="'+esc(st.note||'')+'" placeholder="可空白"></div>';
  h+='<button type="button" class="primary" data-a="writeset"'+dA({sd:sd})+(chk.ok&&!MG.busy?'':' disabled')+'>'+(red?'確認兌換':'確認存起來')+'</button>';
  return h+'<div class="alt">'+btn('setmode',red?'改選別的':'改成兌換…','opt',dA({v:'redeem'}))+(red?btn('setmode','存起來','opt',dA({v:'save'})):'<span></span>')+'</div>'; }
function goalSheet(){ var g=MG.goalOf(), cards=MG.cardsFor(true);
  return H3('存星目標 · 大人改目標')+'<div class="col">'+cards.map(function(q){ return btn('goal',esc(q.name)+' · '+STAR+q.n,'opt left'+(g&&g.id===q.id?' on':''),dA({i:q.id})); }).join('')+(cards.length?'':'<div class="meta">目前沒有上架的獎勵。</div>')+(g?btn('goal','清除目標','opt danger',dA({i:''})):'')+'</div><div class="hint">平時由他在週六結算時在平板選目標；這裡只在需要時由大人代改。選了就一直有效，直到兌換或換掉。</div>'; }
function simSheet(){ var M=MG.M, tg=MG.simTarget(); if(!tg)return H3('試算到週六')+'<div class="meta">沒有要試算的週六。</div>';
  var sl=MG.simSlots(tg.sat), max=sl.reduce(function(n,x){ return n+x.full; },0), n=Math.max(0,Math.min(V.simN||0,max)); V.simN=n;
  var have=M.availAt(tg.sat,tg.sat).avail+M.bonusFor(tg.sat).left, tot=have+n, isNew=tg.sat>=ST.newLedgerStart, cards=MG.cardsFor(isNew);
  return H3('試算到 '+md(tg.sat)+' 週六')+'<div class="meta">現在有 '+have+' 顆；這週還沒登記的有 '+sl.length+' 格（全拿滿 '+max+' 顆）。不寫日曆。</div>'
    +'<div class="irow center">'+btn('sim','−','opt sq',dA({v:-1})+(n<=0?' disabled':''))+'<div class="wbig">+'+n+'</div>'+btn('sim','＋','opt sq',dA({v:1})+(n>=max?' disabled':''))+'</div>'
    +'<div class="g2">'+btn('sim','全拿滿','opt',dA({v:'max'}))+btn('sim','歸零','opt',dA({v:'0'}))+'</div><div class="hint">再拿 '+n+' 顆，週六共 '+STAR+tot+'</div>'
    +cards.map(function(q){ var ok=q.n<=tot, never=q.n>have+max; return '<div class="row'+(ok?' sel':'')+'">'+esc(q.name)+'<span class="rv">'+(ok?'換得到':never?'全拿滿也還差 '+(q.n-have-max):'還差 '+(q.n-tot))+'</span></div>'; }).join(''); }
function reviewSheet(){ var M=MG.M, U=MG.UI, start=MG.rangeStart(), wk=MG.weekRates(start), any=wk.some(function(x){ return x.M.n||x.N.n; }), ov=MG.overTop(start), rc=MG.redeemCount(start);
  var h=H3('回顧')+'<div class="seg">'+[['4w','近 4 週'],['3m','3 個月'],['all','全部']].map(function(r){ return btn('range',r[1],U.range===r[0]?'on':'',dA({v:r[0]})); }).join('')+'</div>';
  h+='<div class="lab mt">每週得星率（深：早上，淺：晚上）</div>'+(any?rateSvg(wk):'<div class="meta">這段期間還沒有紀錄。</div>');
  h+='<div class="grp">最常超時</div>'+(ov.length?ov.map(function(o){ return '<div class="sum"><span>'+esc(o.k)+'<small> '+slotName(o.slot)+(o.old?'｜舊制':'')+'</small></span><b>'+o.c+' 次'+(o.mn?' · 平均超 '+Math.round(o.ms/o.mn)+' 分':'')+'</b></div>'; }).join(''):'<div class="meta">沒有超過參考時間的步驟。</div>');
  h+='<div class="grp">兌換次數</div><div class="meta">'+rc.n+' 次結算：儲存 '+rc.saves+' 次、延後 '+rc.delays+' 次</div>'+rc.list.map(function(x){ return '<div class="sum"><span>'+esc(x.k)+(x.n!=null?'<small>（'+x.n+'）</small>':'')+'</span><b>'+x.c+' 次</b></div>'; }).join('');
  return h; }
function rateSvg(weeks){ var W=340,H=120,L=30,R=8,Tp=8,B=18, iw=W-L-R, ih=H-Tp-B, n=weeks.length, step=n>1?iw/(n-1):0, X=function(i){ return n>1?L+step*i:L+iw/2; }, Y=function(v){ return Tp+ih-v*ih; };
  var g=[0,0.5,1].map(function(v){ return '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" class="gl"/><text x="'+(L-4)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+Math.round(v*100)+'%</text>'; }).join('');
  ['M','N'].forEach(function(sl){ var pts=[]; weeks.forEach(function(x,i){ if(x[sl].f)pts.push([X(i),Y(Math.min(1,x[sl].s/x[sl].f))]); }); var cls=sl==='M'?'lm':'ln';
    if(pts.length>1)g+='<polyline class="'+cls+'" points="'+pts.map(function(q){ return q.join(','); }).join(' ')+'"/>'; pts.forEach(function(q){ g+='<circle class="'+cls+'" cx="'+q[0]+'" cy="'+q[1]+'" r="3"/>'; }); });
  var every=Math.max(1,Math.ceil(n/5)); weeks.forEach(function(x,i){ if(i%every===0)g+='<text x="'+X(i)+'" y="'+(H-4)+'" text-anchor="middle">'+md(x.w)+'</text>'; });
  return '<svg class="rate" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="每週得星率">'+g+'</svg>'; }
function pastSheet(){ var M=MG.M, h=H3('過去各週結算'), recs=M.sats.filter(function(s){ return s.rec.length; });
  h+=recs.map(function(s){ var r=s.rec[0], op=!!V.open['p'+s.date];
    return '<button type="button" class="row" data-a="toggle"'+dA({v:'p'+s.date})+'>'+md(s.date)+' · S-'+r.r+' '+esc(r.items.join('＋'))+(r.book==='old'?'（舊星）':'')+'<span class="rv">剩 '+(r.after!=null?r.after:'—')+(op?' ▾':' ›')+'</span></button>'
      +(op?'<div class="sub"><div class="sum"><span>結算日</span><b>'+MG.dateLabel(r.date)+'</b></div><div class="sum"><span>本週</span><b>'+s.week+'（早 '+s.wm+'／晚 '+s.wn+'）</b></div><div class="sum"><span>結算前可用</span><b>'+(r.avail!=null?r.avail:'—')+'</b></div>'+(r.q?'<div class="sum"><span>補回</span><b>'+r.q+'</b></div>':'')+(r.obs&&r.obs.ask?'<div class="sum"><span>提存</span><b>'+esc(r.obs.ask)+'</b></div>':'')+(r.note?'<div class="sum"><span>備註</span><b>'+esc(r.note)+'</b></div>':'')+(r.url?'<a class="link" href="'+esc(r.url)+'" target="_blank" rel="noopener">在日曆打開</a>':'')+'</div>':''); }).join('')||'<div class="meta">還沒有結算紀錄。</div>';
  var led=function(L,title){ return '<div class="grp">'+esc(title)+'</div><div class="dt h"><span>月份</span><span>累計</span><span>結轉／已換</span><span class="r">剩</span></div>'+Object.keys(L.months).sort().reverse().map(function(mk){ var r=L.months[mk]; return '<div class="dt"><span>'+mk+'</span><span class="tm">'+r.earned+'</span><span class="us">'+r.carryIn+'／'+r.redeemed+'</span><span class="st">'+r.remain+'</span></div>'; }).join('')+(L.bonus.total?'<div class="hint">補回 '+L.bonus.total+'，已用 '+L.bonus.used+'，剩 '+L.bonus.left+'</div>':''); };
  h+=led(M.LG,M.NEWL?'新帳本':'帳本');
  if(M.NEWL)h+=led(M.OLDL,M.keep?'舊星帳本（用到 '+md(M.oldUntil)+'）':'舊制帳本（到 '+md(MG.addDays(ST.newLedgerStart,-1))+'）');
  return h; }
function remindSheet(in0){ var M=MG.M, st=MG.remindStats(), rm=RUN.remind||{}, h=(in0?PCV.subhd('平板定時提醒'):H3('平板定時提醒'))+'<div class="meta">計時中每隔多久唸一次提醒句。「照設定表」照 steps 的 repeat_sec；其他選項兩台手機同步。旁邊是近 '+MG.RM_DAYS+' 天沒拿滿／做過的次數。</div>';
  ['M','N'].forEach(function(slot){ var list=MG.remindSteps(slot).map(function(df,i){ return {df:df,q:st[MG.remindKey(slot,df.k)]||{done:0,miss:0},i:i}; }); list.sort(function(a,b){ return b.q.miss-a.q.miss||a.i-b.i; });
    if(in0&&WIDE())h+=slot==='M'?'<div class="cg2"><section>':'</section><section>'; /* 寬版早晚並排 */
    h+='<div class="grp">'+slotName(slot)+'</div>'+(list.length?'':'<div class="meta">今天沒有計時步驟。</div>');
    list.forEach(function(x){ var k=MG.remindKey(slot,x.df.k), has=Object.prototype.hasOwnProperty.call(rm,k), cur=has?String(+rm[k]):'';
      h+='<div class="rmrow"><div class="irow"><span class="grow">'+esc(x.df.k)+(x.q.miss>=MG.RM_HOT?' <small class="tagw">常沒拿滿</small>':'')+'</span><small class="dim">沒拿滿 '+x.q.miss+'／做過 '+x.q.done+'</small></div><div class="chips">'+MG.RM_OPTS.map(function(o){ var lb=o[0]===''?o[1]:o[1]; return btn('remind',esc(lb),'mini'+(cur===o[0]?' on':''),dA({k:k,v:o[0]})); }).join('')+'</div></div>'; }); });
  if(in0&&WIDE())h+='</section></div>';
  return h; }
var MUS={1:{loaded:false,tracks:[],busy:false,err:'',ask:null},2:{loaded:false,tracks:[],busy:false,err:'',ask:null}};
function musApi(n){ var F=window.MUSICFILE; return !F?null:n===2?(F.song2||null):F; }
function musLoad(){ [1,2].forEach(function(n){ var F=musApi(n), g=MUS[n]; if(!F||!F.tracks)return; F.tracks().then(function(t){ g.tracks=t; g.loaded=true; g.err=''; render(); },function(e){ g.loaded=true; g.err='讀取失敗：'+MG.errText(e); render(); }); }); }
/* v13.12.0 駕駛艙音效：十個固定格子，檔名開頭的號碼（01–10）對到第幾格，可以一次全選 */
var SX={loaded:false,list:[],busy:'',err:''};
function sfxLoad(){ var F=window.SFXFILE; if(!F)return; F.list().then(function(l){ SX.list=l; SX.loaded=true; SX.err=''; render(); },function(e){ SX.loaded=true; SX.err='讀取失敗：'+MG.errText(e); render(); }); }
function sfxPut(fs){ var F=window.SFXFILE, n=0, bad=[], all=fs.length; if(!F||SX.busy||!all)return; SX.err='';
  (function next(){ var f=fs.shift(); if(!f){ SX.busy=''; if(bad.length)SX.err='沒有放進去：'+bad.join('、'); if(n)toast('已放好 '+n+' 個音效，平板下次登入開始用'); sfxLoad(); render(); return; }
    var i=F.slotOf(f.name); if(i<0){ bad.push(f.name+'（檔名開頭沒有 01–10）'); next(); return; } SX.busy='上傳中 '+(all-fs.length)+'／'+all; render();
    F.put(i,f).then(function(){ n++; next(); },function(x){ bad.push(f.name+'（'+MG.errText(x)+'）'); next(); }); })(); }
var SHEETS={status:statusSheet,slot:slotSheet,day:daySheet,step:stepSheet,time:timeSheet,times:timesSheet,stars:starsSheet,busy:busySheet,checks:checksSheet,pause:pauseSheet,pick:pickSheet,'switch':switchSheet,early:earlySheet,clear:clearSheet,finish:finishSheet,
  'try':trySheet,tryBusy:tryBusySheet,tryAsk:tryAskSheet,tryEnd:tryEndSheet,redo:redoSheet,detail:detailSheet,cell:cellSheet,exempt:exemptSheet,settle:settleSheet,satadd:sataddSheet,satundo:satundoSheet,wkN:wkNSheet,goal:goalSheet,sim:simSheet,review:reviewSheet,past:pastSheet,remind:remindSheet,when:whenSheet,add:addSheet,planmin:planMinSheet,ostep:ostepSheet,askrun:askRunSheet,askafter:askAfterSheet,endrest:endrestSheet,ground:groundSheet,groundsee:groundseeSheet,groundundo:groundundoSheet};
function ostepSheet(){ var key=V.sheet.key, k=V.sheet.k, o=MG.oldCtx(key), d=o.d, v=d.st[k]||'', isStory=!!MG.STORY[k], kp=MG.fkParts(key), h=H3(esc(k));
  if(isStory)return h+'<div class="g2">'+btn('oact','有聽','opt'+(v==='聽'?' on':''),dA({key:key,op:'heard',k:k,v:1,close:1}))+btn('oact','沒聽','opt'+(v==='略'?' on':''),dA({key:key,op:'heard',k:k,v:'',close:1}))+'</div>'+btn('oact','清除','opt danger wide mt',dA({key:key,op:'undo',k:k,close:1}));
  h+='<div class="meta">'+(v==='略'?'沒做':v&&v!=='忘'?'記在 '+esc(v):'還沒記')+(d.mn[k]!=null?' · '+d.mn[k]+' 分':'')+'</div>';
  if(MG.liveNow(kp.date,kp.slot))h+=btn('oact','記現在 '+nowTP().hm,'primary',dA({key:key,op:'now',k:k,close:1}));
  h+='<div class="lab mt">時刻</div><div class="irow">'+hmPicker('hpo',kp.slot,v&&/^\d/.test(v)?v:null)+btn('otime','確定','opt',dA({key:key,k:k,hp:'hpo'}))+'</div>';
  if(!MG.ANCHOR[k]&&!MG.LAST[k])h+='<div class="field mt"><label>或只填花幾分</label><input type="number" inputmode="numeric" min="0" max="240" data-in="omin" data-key="'+esc(key)+'" data-k="'+esc(k)+'" value="'+(d.mn[k]!=null?d.mn[k]:'')+'"></div>';
  h+='<div class="g3 mt">'+(!MG.ANCHOR[k]&&!MG.LAST[k]?btn('oact','沒做','opt',dA({key:key,op:'skip',k:k,close:1})):'<span></span>')+(!MG.ANCHOR[k]&&!MG.LAST[k]&&v&&v!=='略'?btn('oact','又一次','opt',dA({key:key,op:'again',k:k,close:1})):'<span></span>')+btn('oact','復原','opt danger',dA({key:key,op:'undo',k:k,close:1}))+'</div>';
  if(!MG.ANCHOR[k]&&!MG.LAST[k])h+=btn('oact','大人沒空<span class="rv '+(d.bz[k]?'on':'off')+'">'+(d.bz[k]?'是':'否')+'</span>','row',dA({key:key,op:'busy',k:k}));
  h+='<div class="field mt"><label>這一步的備註</label><input type="text" data-in="osnote" data-key="'+esc(key)+'" data-k="'+esc(k)+'" value="'+esc((d.sn||{})[k]||'')+'"></div>';
  return h; }

/* ---------- 頁面（補登、改紀錄） ---------- */
function pageHtml(){ var key=V.page.key, kp=MG.fkParts(key), M=MG.M; var isNew=kp.isTry||MG.isNewCell(kp.date,(M.byKey[key]||{}).desc)||((MG.fdGet(key)||{}).sys===12);
  return '<div class="phd">'+btn('pageclose','‹ 返回','link')+'<span class="grow"></span></div>'+(UI.writing===key?'<div class="card"><div class="hname">寫入中…</div></div>':isNew?editorHtml(key,true):oldEditorHtml(key)); }

/* ---------- 畫面組合 ---------- */
/* v13.8.0「理財儲蓄」分頁（投資模擬，畫面與動作在 ./money.js；那個檔沒載到時只有這一頁不能用） */
function moneyHtml(){ try{ return window.MG_MONEY?window.MG_MONEY.html():'<div class="card"><div class="hsub">讀取中…</div></div>'; }catch(e){ console.error(e); return '<div class="card"><div class="warnline">理財儲蓄這一頁出錯了：'+esc(e&&e.message||e)+'</div></div>'; } }
function drawPage(){ var pg=$('page'); if(V.page){ pg.hidden=false; var ps=pg.scrollTop, ae=document.activeElement; if(!(ae&&pg.contains(ae)&&/INPUT|TEXTAREA/.test(ae.tagName)&&ae.type!=='checkbox')){ pg.innerHTML=pageHtml(); pg.scrollTop=ps; } } else { pg.hidden=true; pg.innerHTML=''; } }
function tryBar(){ var tb=$('trybar'); if(UI.try){ tb.hidden=false; tb.innerHTML='<span>試跑中，不寫日曆</span>'+btn('sheet','轉成正式','tbtn',dA({s:'tryBusy'}))+btn('sheet','結束試跑','tbtn',dA({s:'tryEnd'})); /* v13.7.3 */ } else { tb.hidden=true; tb.innerHTML=''; } }
function renderAll(){ if(!$('main'))return; var M=MG.M;
  if(M&&V.page&&!MG.fdGet(V.page.key)&&UI.writing!==V.page.key&&V.pageWrote){ V.page=null; V.pageWrote=false; }
  UI.pageKey=V.page?V.page.key:null; /* v13.1.0 補登頁那一格一律不是進行中（core nctx） */
  if(PC()){ PCV.render(); return; } if(PCV)PCV.off(); /* v14.5.0 */
  $('top').innerHTML=topNow(); tryBar();
  var sb=$('subtabs'); if(sb){ sb.hidden=!starTab(); sb.innerHTML=starTab()?subHtml():''; }
  var main=$('main'); main.className='main'+(V.tab!=='now'?' scroll':'')+(V.tab==='cfg'?' cfg':'');
  V.tick=[];
  var sy=main.scrollTop;
  if(V.tab==='cfg'){ var ch=cfgHtml(); if(V.cfgSig!==ch||!main.querySelector('.cfgt,.subhd')){ V.cfgSig=ch; main.innerHTML=ch; } } /* v14.0.0 內容沒變就不重畫，手指按到一半的按鈕不會被換掉 */
  else { V.cfgSig=null; main.innerHTML=V.tab==='now'?nowHtml():V.tab==='log'?logHtml():V.tab==='money'?moneyHtml():weekHtml(); }
  if(V.tab==='now'&&main.scrollHeight>main.clientHeight+1)main.classList.add('tight'); /* v14.0.0 多了一排小分頁：放不下時收緊間距；還是放不下（多了警告或試跑條）才捲 */
  main.scrollTop=sy;
  drawPage();
  $('tabs').innerHTML=tabsHtml();
  renderSheet(); }
function renderSheet(){ if(PC())PCV.sheet(drawSheet); else drawSheet(); } /* 電腦版多管焦點（./pc.js） */
function drawSheet(){ var sh=$('sheet'), sc=$('scrim');
  if(!V.sheet&&UI.tryAsk&&!V.tryAskHide)V.sheet={s:'tryAsk',auto:1}; if(V.sheet&&V.sheet.s==='tryAsk'&&!UI.tryAsk)V.sheet=null; /* v13.7.3 */
  if(!V.sheet&&UI.nask)V.sheet={s:'askrun',auto:1}; if(!V.sheet&&UI.nafter)V.sheet={s:'askafter',auto:1};
  if(V.sheet&&V.sheet.s==='askrun'&&!UI.nask)V.sheet=null; if(V.sheet&&V.sheet.s==='askafter'&&!UI.nafter)V.sheet=null;
  if(!V.sheet){ sh.classList.remove('on'); sc.classList.remove('on'); sh.innerHTML=''; return; }
  var ae=document.activeElement; if(ae&&sh.contains(ae)&&(/TEXTAREA|SELECT/.test(ae.tagName)||(ae.tagName==='INPUT'&&ae.type!=='checkbox'))&&V.sheet.sig===sheetSig())return;
  var f=SHEETS[V.sheet.s], y=sh.scrollTop, html=f?f():'';
  if(!html){ V.sheet=null; sh.classList.remove('on'); sc.classList.remove('on'); sh.innerHTML=''; return; }
  V.sheet.sig=sheetSig(); sh.innerHTML=html; sh.classList.add('on'); sc.classList.add('on'); sh.scrollTop=y; }
function sheetSig(){ return V.sheet?V.sheet.s+'|'+(V.sheet.key||'')+'|'+(V.sheet.k2||''):''; }
function openSheet(k,o){ V.sheet=Object.assign({},o||{},{s:k}); V.ck=null; V.adj=null; if(k==='exempt')V.ex=null; if(k==='ground')V.gd=null; renderSheet(); var sh=$('sheet'); if(sh)sh.scrollTop=0; }
function closeSheet(){ if(V.sheet&&V.sheet.s==='tryAsk')V.tryAskHide=true; /* v13.7.3 關掉＝先不決定，「現在」頁留一張卡 */ V.sheet=null; UI.nask=null; UI.nafter=null; renderSheet(); }

/* v14.0.0 選檔的欄位放在畫面外：選檔時畫面在背景重畫，也不會把選好的檔弄丟。cb(檔案陣列) */
function pickFile(accept,multi,cb){ var t=$('mg-file'); if(!t){ t=document.createElement('input'); t.type='file'; t.id='mg-file'; t.style.display='none'; document.body.appendChild(t); } t.accept=accept; t.multiple=!!multi; t.value=''; t.onchange=function(){ var f=Array.prototype.slice.call(t.files||[]); if(f.length)cb(f); }; t.click(); }

/* 每秒：碼表、倒數、撤銷秒數；換日重讀 */
var lastDate=nowTP().date;
setInterval(function(){ V.tick.forEach(function(f){ try{ f(); }catch(e){} }); var td=nowTP().date; if(td!==lastDate){ lastDate=td; MG.refresh(); }
  var du=td+['M','N'].map(function(s){ return nowTP().hm>=ST.due[s]; }).join(); if(du!==V.dueSig){ if(V.dueSig&&MG.M)MG.refresh(); V.dueSig=du; } /* v14.6.1 到了登記時刻，沒開始的那格自己變「未登記」 */
  overTick(); var os=MG.slotOpen(td,'M')+'|'+MG.slotOpen(td,'N'); if(os!==V.openSig){ V.openSig=os; render(); } /* v14.2.0 到了開放時刻，「開始今晚」自己亮 */
  if((V.tab==='now'||WIDE()&&starTab())&&MG.M){ var lk=MG.liveKey(); if(lk!==V.lastLk){ V.lastLk=lk; render(); } }
  var p=$('top'); if(p&&V.pillSig!==pillHtml()){ V.pillSig=pillHtml(); $('top').innerHTML=topNow(); } },1000);

/* ---------- 動作 ---------- */
function ds(el){ return el.dataset||{}; }
function keyOf(el){ return ds(el).key||sheetKey(); }
function doAct(key,a,o){ var r=MG.act(key,a,o); if(r&&r.then)return r; if(r&&r.ask==='checks'){ openSheet('checks',{k:o.k||r.sk,key:key}); } return r; }
function pressDone(key,sk){ var x=MG.nctx(key), st=MG.findSt(x.d,sk); if(st&&MG.checksOf(x,st).length&&!MG.checksOk(x,st)){ openSheet('checks',{k:sk,key:key}); return; } doAct(key,'nfinish',{k:sk}); }
var A={
  close:function(){ closeSheet(); },
  gosub:function(el){ MG.leaveEdit(); V.tab='cfg'; V.sub=ds(el).v||null; V.sheet=null; V.page=null; if(window.MG_PAGES)window.MG_PAGES.leave(V.sub); renderAll(); var m=$('main'); if(m)m.scrollTop=0; },
  gotab:function(el){ MG.leaveEdit(); V.tab=ds(el).v; V.sub=null; V.sheet=null; V.page=null; if(window.MG_PAGES)window.MG_PAGES.leave(null); renderAll(); toTop(el); },
  sheet:function(el){ var d=ds(el), o={key:d.key,k:d.k,f:d.f,t:d.t}; /* v13.7.3 t＝抽屜標題（wkN） */ if(d.s==='finish'&&!d.key)o.key=MG.liveKey(); if(PC()&&PCV.inPlace(d.s,o))return; openSheet(d.s,o); },
  step:function(el){ var d=ds(el); openSheet('step',{k:d.k,key:d.key||((V.page&&V.page.key)||MG.liveKey())}); },
  more:function(){ if(V.sheet){ V.sheet.more=!V.sheet.more; V.sheet.sig=''; renderSheet(); } },
  act:function(el){ var d=ds(el), key=keyOf(el), r;
    if(d.act==='nstart'||d.act==='nswitch'||d.act==='ndlgo')delete V.nextPick[key];
    if(d.close)V.sheet=null;
    r=doAct(key,d.act,{k:d.k,v:d.v,i:d.i,n:d.n,f:d.f});
    if(d.close)renderSheet(); return r; },
  anyway:function(el){ var key=keyOf(el); doAct(key,'nsendprep',{}); if(V.sheet){ V.sheet.anyway=true; V.sheet.sig=''; } renderSheet(); },
  done:function(el){ var d=ds(el); pressDone(keyOf(el),d.k); },
  donego:function(el){ var d=ds(el), key=keyOf(el); closeSheet(); doAct(key,'nfinish',{k:d.k}); var q=UI.checkFor; if(q&&q.then){ UI.checkFor=null; if(q.then.a==='nquick')doAct(key,'nquick',{k:q.then.k+'|1'}); else doAct(key,'nstart',{k:q.then.k+'|'+(q.then.rep||1)}); } },
  quick:function(el){ var d=ds(el), key=keyOf(el); if(d.close)closeSheet(); delete V.nextPick[key]; doAct(key,'nquick',{k:d.k}); },
  heard:function(el){ var d=ds(el), key=keyOf(el); doAct(key,'nheard',{k:d.k,v:d.v}); if(!d.stay){ var x=MG.nctx(key); if(x.live||MG.fkParts(key).isTry)openSheet('finish',{key:key}); } },
  pointnow:function(el){ var d=ds(el), key=keyOf(el); doAct(key,'nmark',{k:d.k}); openSheet('finish',{key:key}); },
  finrun:function(el){ var d=ds(el), key=keyOf(el), x=MG.nctx(key), st=MG.findSt(x.d,d.k); if(st&&MG.checksOf(x,st).length&&!MG.checksOk(x,st)){ openSheet('checks',{k:d.k,key:key}); return; } doAct(key,'nfinish',{k:d.k}); V.sheet.sig=''; renderSheet(); },
  time:function(el){ var d=ds(el); openSheet('time',{k:d.k,f:d.f,key:d.key||MG.liveKey()}); },
  when:function(el){ var d=ds(el); openSheet('when',{g:d.g,key:d.key||MG.liveKey(),ever:!!d.ever}); }, /* v14.2.0 改離家、聽故事、熄燈時刻 */
  wheng:function(el){ V.sheet.g=ds(el).v; V.ck=null; V.sheet.sig=''; renderSheet(); },
  whensc:function(el){ V.sheet.sc=ds(el).v; V.sheet.sig=''; renderSheet(); },
  whenok:function(el){ var d=ds(el), sc=d.sc||V.sheet.sc||'day', key=keyOf(el), nm=goalName(d.g), x, r; closeSheet(); r=doAct(key,'ngoal',{g:d.g,v:d.v,sc:sc}); if(r&&r.no)return; x=MG.nctx(key); toast((sc==='ever'?'以後平日':'今天')+nm+'：'+(sc==='ever'?d.v:MG.goalNow(x,d.g)||'不選')); },
  ckpick:function(el){ var v=+ds(el).v, c=V.ck; if(c.md==='h'){ c.h=v; c.md='m'; } else c.m=v; ckDraw(); },
  ckmd:function(el){ V.ck.md=ds(el).v; ckDraw('[data-a="ckmd"][data-v="'+V.ck.md+'"]'); },
  ckstep:function(el){ var v=ds(el).v; ckAdd(+v); ckDraw('[data-a="ckstep"][data-v="'+v+'"]'); },
  cknow:function(){ var n=nowTP().hm; if(V.ck.hs.indexOf(+n.slice(0,2))<0){ toast('現在 '+n+'，不在可以選的鐘頭裡'); return; } V.ck.h=+n.slice(0,2); V.ck.m=+n.slice(3,5); ckDraw('[data-a="cknow"]'); },
  adjstep:function(el){ var a=V.adj, n=parseFloat(a.t), v=+ds(el).v; if(!isFinite(n))n=a.cur; a.t=String(E.normMin(n+v*(n<3||(n===3&&v<0)?0.5:1))); var i=$('sheet').querySelector('[data-in="adjmin"]'); if(i)i.value=a.t; adjDraw(); },
  adjsc:function(el){ V.adj.sc=ds(el).v; adjDraw(); },
  adjok:function(el){ var d=ds(el), sc=V.adj.sc==='ever'?'ever':'day', r; closeSheet(); r=doAct(d.key,'nref',{k:d.k,v:d.v,sc:sc}); if(r&&r.no)return; toast('「'+d.k.split('|')[0]+'」'+(sc==='ever'?'以後都 ':'今天 ')+d.v+' 分'); },
  planmin:function(el){ var d=ds(el); openSheet('planmin',{k:d.k,dt:d.dt,both:!!d.both}); },
  planok:function(el){ var d=ds(el), g=d.k.indexOf('|')<0; closeSheet(); MG.setPlan(d.k,d.v===''?null:g?d.v:+d.v); toast((g?'平日'+goalName(d.k):'「'+d.k.split('|')[1]+'」')+(d.v===''?'改回設定表':'以後都 '+d.v+(g?'':' 分'))); },
  settime:function(el){ var d=ds(el), key=keyOf(el), hm=hpVal(d.hp); if(!hm)return; MG.setTime(key,d.k,d.f,hm); if(d.close)closeSheet(); else { V.sheet.sig=''; renderSheet(); } },
  setboth:function(el){ var d=ds(el), key=keyOf(el), s=hpVal('hps'), e=hpVal('hpe'); closeSheet(); if(s)MG.setTime(key,d.k,'s',s); if(e)MG.setTime(key,d.k,'e',e); },
  setwake:function(el){ var d=ds(el), hm=hpVal(d.hp); if(hm)MG.setWake(keyOf(el),hm); if(d.close){ closeSheet(); return; } V.sheet.sig=''; renderSheet(); },
  busy:function(el){ var d=ds(el); openSheet('busy',{k:d.k,key:keyOf(el)}); },
  busyat:function(el){ var d=ds(el), key=keyOf(el), hm=d.hp?hpVal(d.hp):null; closeSheet(); MG.busyAt(key,d.k,+d.m||0,hm); },
  pick:function(el){ var d=ds(el), key=keyOf(el); V.nextPick[key]=d.v; closeSheet(); render(); },
  early:function(el){ var d=ds(el); MG.setEarly(keyOf(el),d.k,d.v==='1'); V.sheet.sig=''; },
  clear:function(el){ var key=keyOf(el); closeSheet(); MG.clearDraft(key); if(V.page&&V.page.key===key)V.page=null; },
  send:function(el){ var key=keyOf(el), kp=MG.fkParts(key); if(kp.isTry){ doAct(key,'ntrysubmit',{}); closeSheet(); toast('試跑送出：平板顯示總結，沒有寫日曆'); return; }
    closeSheet(); if(V.page&&V.page.key===key)V.pageWrote=true; var r=doAct(key,'nsubmit',{}); if(r&&r.then)r.then(function(ok){ if(ok&&V.page&&V.page.key===key){ V.page=null; } render(); }); },
  openslot:function(el){ var key=ds(el).key, isN=MG.fkParts(key).slot==='N'; if(ds(el).l)V.late=ds(el).l==='1'; if(ds(el).m){ V.idleMode=ds(el).m; closeSheet(); } if(isN&&!V.idleMode){ toast('先選在家吃或外食'); return; }
    if(isN&&lateAsk()&&V.late==null){ openSheet('wkN',{key:key,t:'開始今晚'}); return; } /* v13.7.4 過了提問時刻先問晚歸 */
    MG.openCell(key,isN?V.idleMode:null,isN&&hasLateN()?V.late:null); V.idleMode=null; V.late=null; MG.feed('你','開始'+(MG.fkParts(key).slot==='M'?'今早':'今晚')); toast('已開始'+(MG.fkParts(key).slot==='M'?'今早':'今晚')+'，平板出現圖卡'); },
  idlemode:function(el){ V.idleMode=ds(el).v; render(); },
  idlelate:function(el){ V.late=ds(el).v==='1'; render(); }, /* v13.7.4 */
  wklate:function(el){ V.late=ds(el).v==='1'; V.sheet.sig=''; renderSheet(); },
  trylate:function(el){ V.sheet.tryLate=ds(el).v==='1'; V.sheet.sig=''; renderSheet(); },
  reopen:function(el){ var key=ds(el).key; closeSheet(); if(UI.try&&MG.todayLive(key)){ openSheet('tryBusy'); return; } MG.reopenCell(key); if(key===MG.liveKey()&&!UI.try){ V.tab='now'; V.page=null; renderAll(); if(WIDE())toTop(); return; } V.page={key:key}; renderAll(); },
  page:function(el){ var key=ds(el).key; closeSheet(); var M=MG.M, kp=MG.fkParts(key);
    if(MG.todayLive(key)){ if(UI.try){ openSheet('tryBusy'); return; } if(MG.started(key)&&(MG.isNewCell(kp.date)||(MG.fdGet(key)||{}).sys===12))return A.golive(el); } V.page={key:key}; renderAll(); },
  pageclose:function(){ V.page=null; MG.leaveEdit(); renderAll(); },
  editx:function(){ V.page=null; MG.leaveEdit(); renderAll(); }, /* v14.3.0 沒改就離開 */
  /* v13.1.0 今天正在進行的那一格：到「現在」頁（試跑中先請結束試跑） */
  golive:function(){ if(UI.try){ openSheet('tryBusy'); return; } MG.leaveEdit(); V.sheet=null; V.page=null; V.tab='now'; renderAll(); toTop(); toast('這一格正在進行，在'+(WIDE()?'最左邊那一欄':'「現在」頁')+'記'); },
  unlock:function(){ setKey(LOCK_KEY,false); toast('已解鎖，可以操作'); renderAll(); },
  lock:function(){ setKey(LOCK_KEY,!lockOn()); toast(lockOn()?'只看：主卡不能按，要操作先按「解鎖」':'已解鎖，可以操作'); renderAll(); },
  pickfiles:function(){ var F=ST.files||{}, ids=[F.live,F.kid].filter(Boolean), go=function(){ location.href='../setup/'; };
    if(!ids.length||!ENV.pick){ go(); return; }
    ENV.pick(ids,'選取兩台同步檔').then(function(r){ if(!r){ go(); return; } if(r.action==='picked'){ toast('已選檔，重新讀取同步檔'); MG.retrySync(); } },function(e){ toast('選檔沒有完成：'+MG.errText(e)+'，改到設定頁選檔',null,'bad'); setTimeout(go,1500); }); },
  ostep:function(el){ var d=ds(el); openSheet('ostep',{key:d.key,k:d.k}); },
  oact:function(el){ var d=ds(el); MG.oldAct(d.key,d.op,d.k,d.v===''?'':d.v); if(d.close)closeSheet(); else { if(V.sheet)V.sheet.sig=''; render(); } },
  otime:function(el){ var d=ds(el), hm=hpVal(d.hp); if(hm)MG.oldAct(d.key,'time',d.k,hm); closeSheet(); },
  osubmit:function(el){ var key=ds(el).key; V.pageWrote=true; var r=MG.writeFlow(key); if(r&&r.then)r.then(function(ok){ if(ok)V.page=null; render(); }); },
  exr:function(el){ V.ex.reason=ds(el).v; V.sheet.sig=''; renderSheet(); },
  exs:function(el){ V.ex.scope=ds(el).v; V.sheet.sig=''; renderSheet(); },
  exsave:function(el){ var key=ds(el).key, kp=MG.fkParts(key), fr=$('exfree'); if(fr&&fr.value.trim())V.ex.reason=fr.value.trim(); if(!V.ex.reason){ toast('先選或填免登原因'); return; } var ex=V.ex; closeSheet(); MG.writeExempt(kp.date,ex.scope==='slot'?kp.slot:'',ex.reason); },
  settle:function(el){ var sd=ds(el).sd, rq=MG.kidReq(sd); if(!rq){ openSheet('settle',{sd:sd,step:1}); return; }
    /* v13.4.0 有平板申請：預選好的確認頁；按「先存著」＝他自己提了（預選有提），按「換！」不預選 */
    var st=MG.setSt(sd); st.mode=rq.kind==='redeem'?'redeem':'save'; st.items=rq.kind==='redeem'?[rq.id]:[]; st.ask=rq.kind==='save'?'有提':''; openSheet('settle',{sd:sd,step:'c'}); },
  /* v14.8.0 */
  endrest:function(el){ var key=keyOf(el); closeSheet(); doAct(key,'nendrest',{}); openSheet('finish',{key:key}); },
  gdate:function(el){ var i=$('gdwhy'); if(i)V.gd.reason=i.value; V.gd.date=ds(el).v; V.sheet.sig=''; renderSheet(); },
  gdsave:function(){ var i=$('gdwhy'), g=V.gd; if(!g)return; if(i)g.reason=i.value; closeSheet(); MG.writeGround(g.date,g.reason); },
  gdundo:function(el){ var id=ds(el).key; closeSheet(); MG.groundUndo(id); },
  satok:function(){ if(satWhy()){ toast(satWhy()); return; } closeSheet(); MG.satBonusAdd(); render(); },
  satundo:function(el){ if(satWhy()){ toast(satWhy()); return; } MG.satBonusUndo(ds(el).id); render(); },
  satundook:function(el){ if(satWhy()){ toast(satWhy()); return; } closeSheet(); MG.satBonusUndo(ds(el).id); render(); },
  gosat:function(){ V.tab='now'; V.sheet=null; V.page=null; renderAll(); var c=$('satb'); if(c&&c.scrollIntoView)c.scrollIntoView({block:'center'}); },
  setmode:function(el){ var st=MG.setSt(V.sheet.sd); st.mode=ds(el).v; if(st.mode!=='redeem')st.items=[]; V.sheet.step=st.mode==='redeem'?2:3; V.sheet.sig=''; renderSheet(); $('sheet').scrollTop=0; },
  setv:function(el){ var d=ds(el), st=MG.setSt(V.sheet.sd); if(d.f==='book'){ st.book=d.v; st.items=[]; } else if(d.f==='ask')st.ask=st.ask===d.v?'':d.v; else st[d.f]=d.v; V.sheet.sig=''; renderSheet(); },
  setpick:function(el){ var d=ds(el), st=MG.setSt(V.sheet.sd), pos=st.items.indexOf(d.i); if(pos>=0)st.items.splice(pos,1); else if(!d.dis)st.items.push(d.i); V.sheet.sig=''; renderSheet(); },
  setstep:function(el){ V.sheet.step=+ds(el).v; V.sheet.sig=''; renderSheet(); $('sheet').scrollTop=0; },
  writeset:function(el){ var sd=ds(el).sd; closeSheet(); MG.writeSet(sd); },
  goal:function(el){ var id=ds(el).i; if(!id){ MG.setGoal(null); toast('已清除目標'); } else { var q=MG.cardsFor(true).filter(function(c){ return c.id===id; })[0]; if(q){ MG.setGoal(q); toast('目標：'+q.name); } } closeSheet(); },
  sim:function(el){ var v=ds(el).v; V.simN=v==='max'?9999:v==='0'?0:(V.simN||0)+(+v); V.sheet.sig=''; renderSheet(); },
  libcreate:function(){ MG.libCreate(); },
  range:function(el){ MG.UI.range=ds(el).v; V.sheet.sig=''; renderSheet(); },
  toggle:function(el){ var v=ds(el).v; V.open[v]=!V.open[v]; if(V.sheet){ V.sheet.sig=''; renderSheet(); } else renderAll(); },
  remind:function(el){ var d=ds(el); MG.setRemind(d.k,d.v); },
  music:function(){ MG.setRun('musicOff',!RUN.musicOff); toast('平板音樂'+(RUN.musicOff?'關了':'開了')); },
  mvol:function(){ MG.setRun('musicQuiet',!RUN.musicQuiet); toast('平板音樂改'+(RUN.musicQuiet?'小聲':'大聲')); },
  sumend:function(el){ var kp=MG.fkParts(ds(el).key); if(MG.sumEndNow(kp.date,kp.slot))toast('平板的回顧結束了'); else renderAll(); },
  goallock:function(){ MG.setRun('goalLock',!RUN.goalLock); toast(RUN.goalLock?'平板上不能自己選目標了':'平板上可以自己選目標了'); },
  theme:function(){ var H=window.MG_THEME; if(!H)return; H.set({auto:'dark',dark:'light',light:'auto'}[H.get()]); renderAll(); },
  chime:function(){ var on=!onKey(CHIME_KEY); setKey(CHIME_KEY,on); if(on){ chimeUnlock(); chimeBeep(1); } renderAll(); },
  voice:function(){ var on=!onKey(VOICE_KEY); setKey(VOICE_KEY,on); if(on)say(T('mgr_voice_on',{},'語音告知已開啟')); renderAll(); },
  reload:function(){ closeSheet(); MG.load(); MG.libLoad(); MG.pullLive(); },
  signout:function(){ if(ENV.signOut)ENV.signOut().then(function(){ location.reload(); }); else location.reload(); },
  trygo:function(el){ var d=ds(el), w=$('trywed');
    if(d.v==='N'&&!d.m){ V.sheet.tryN=true; V.sheet.tryWed=!!(w&&w.checked); V.sheet.sig=''; renderSheet(); return; } /* v13.1.0 晚上先問在家吃／外食 */
    var wed=d.m?!!V.sheet.tryWed:!!(w&&w.checked); closeSheet(); MG.tryEnter(d.v,wed,d.m||null,d.v==='N'&&d.l?d.l==='1':null); V.tab='now'; toast('試跑開始'); },
  tryend:function(){ closeSheet(); MG.tryEnd(); },
  /* v13.7.3 剛才在試跑：回到試跑／轉成正式；「現在」頁的卡再打開問句 */
  tryresume:function(){ V.sheet=null; V.tryAskHide=false; MG.tryResumeGo(); V.tab='now'; renderAll(); },
  trypromote:function(){ toast('先確認另一台有沒有記…'); Promise.resolve(MG.pullLive()).then(function(){ var why=MG.tryPromoteWhy(); /* v13.7.3 先讀一次同步檔，免得蓋掉另一台剛記的 */
    if(why){ toast(why,null,'bad'); if(V.sheet)V.sheet.sig=''; renderSheet(); return; } V.sheet=null; V.tryAskHide=false; if(MG.tryPromote()){ V.tab='now'; V.page=null; } renderAll(); }); },
  tryask:function(){ V.tryAskHide=false; openSheet('tryAsk'); }
};
/* 回報問題的「現場」：最多 8 行「名稱：值」 */
function scene(){ var a=[], lk=MG.liveKey(), kp=MG.fkParts(lk||''), d=lk?MG.fdGet(lk):null;
  a.push('畫面：'+(WIDE()&&starTab()?'星星冒險（寬版）':{now:'現在',log:'紀錄',week:'本週',money:'理財儲蓄',cfg:'設定'+(V.sub?'／'+({news:'新聞',lib:'獎勵',music:'背景音樂',times:'步驟時間',tickets:'問題回報'}[V.sub]||V.sub):'')}[V.tab]||V.tab)+(V.page?'／補登頁':''));
  a.push('格：'+(lk?md(kp.date)+' '+slotName(kp.slot)+(d?d.makeup?'（補登中）':'（記錄中）':MG.M&&MG.M.byKey[lk]?'（已送出）':'（還沒開始）'):'沒開'));
  a.push('試跑：'+(UI.try?'是':UI.tryAsk?'待選（剛才在試跑）':'否')); /* v13.7.3 */
  var ru=null; if(d&&d.sys===12){ var x=MG.nctx(lk); ru=MG.runningOf(x.d,x); }
  if(ru){ a.push('計時中：'+E.nameOf(ru)+(ru.pausedAt?'（暫停中）':'')); a.push('計時：第 '+Math.max(0,Math.floor(((ru.pausedAt||Date.now())-(+ru.sAt-MG.segNet(ru))-MG.runPms(ru))/1000))+' 秒'); }
  else a.push('計時中：沒有');
  var t=MG.tabletState(); a.push('平板：'+(!t.known?'沒有心跳資料':t.down?Math.round(t.age/60000)+' 分鐘沒回報':'在線（'+Math.round(t.age/1000)+' 秒前）'));
  a.push('同步：'+(MG.pendingCount()?MG.pendingCount()+' 筆待同步':'正常')+(NET.lastErr?'；'+NET.lastErr:''));
  return a.slice(0,8); }

/* v13.1.0「只看」開著時擋下會寫入的動作（看分頁、看紀錄、開抽屜照常） */
var LOCKED={act:1,quick:1,done:1,donego:1,heard:1,pointnow:1,finrun:1,anyway:1,settime:1,setboth:1,setwake:1,busyat:1,early:1,clear:1,send:1,openslot:1,reopen:1,oact:1,otime:1,osubmit:1,exsave:1,writeset:1,goal:1,remind:1,music:1,mvol:1,trygo:1,tryend:1,satok:1,satundo:1,satundook:1,trypromote:1,tryresume:1,whenok:1,adjok:1,planok:1,endrest:1,gdsave:1,gdundo:1};
function lockBlock(a){ if(!lockOn()||!LOCKED[a])return false; toast('只看中，先按「解鎖」才能操作'); return true; }
document.addEventListener('click',function(e){ var t=e.target.closest&&e.target.closest('[data-a]'); if(!t||t.disabled)return; var f=A[t.dataset.a]; if(!f)return; e.preventDefault(); if(lockBlock(t.dataset.a))return; try{ f(t); }catch(err){ console.error(err); toast('出錯了：'+(err&&err.message||err),null,'bad'); } });
document.addEventListener('change',function(e){ var t=e.target;
  if(t&&t.dataset&&t.dataset['in']==='omin'&&lockBlock('oact'))return;
  if(t&&t.dataset&&t.dataset['in']==='omin'){ var v=String(t.value).trim(); if(v===''||(/^\d{1,3}$/.test(v)&&+v<=240))MG.oldAct(t.dataset.key,'min',t.dataset.k,v); else toast('分鐘請填 0–240 的整數'); } });
document.addEventListener('input',function(e){ var t=e.target, k=t&&t.dataset&&t.dataset['in']; if(!k)return; if(k!=='snote'&&lockOn()){ lockBlock('act'); return; }
  if(k==='nsntext'||k==='nnotec'||k==='nreact'||k==='nmoodn'){ MG.setText(t.dataset.key,k,t.dataset.k,t.value); var td=$('trydesc'); if(td){ var kp=MG.fkParts(t.dataset.key); if(kp.isTry)td.value=MG.nLines(kp.slot,kp.date,MG.curND(t.dataset.key)).join('\n'); } }
  else if(k==='adjmin'){ if(V.adj){ V.adj.t=t.value.replace(/[^\d.]/g,''); adjDraw(); } }
  else if(k==='onote')MG.oldAct(t.dataset.key,'note',null,t.value);
  else if(k==='oreact')MG.oldAct(t.dataset.key,'react',null,t.value);
  else if(k==='osnote')MG.oldAct(t.dataset.key,'snote',t.dataset.k,t.value);
  else if(k==='snote'&&V.sheet&&V.sheet.sd)MG.setSt(V.sheet.sd).note=t.value; });
/* v14.2.0 時鐘面板的方向鍵：點時的時候換上一個、下一個可以選的時，點分的時候差 1 分 */
document.addEventListener('keydown',function(e){ var d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key], c=V.ck; if(!d||!c||!e.target.closest||!e.target.closest('.ckd'))return; e.preventDefault();
  if(c.md==='h'){ var i=c.hs.indexOf(c.h); c.h=c.hs[Math.min(c.hs.length-1,Math.max(0,i+d))]; ckDraw(); } else { ckAdd(d); ckDraw(); } });
/* v14.5.0 電腦版：Esc 關視窗；沒有視窗時離開「改這一格」（同按「返回」：改過的留成草稿） */
document.addEventListener('keydown',function(e){ if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||!PC())return; if(V.sheet)closeSheet(); else if(V.page)A.pageclose(); else return; e.preventDefault(); });
$('scrim').addEventListener('click',closeSheet);
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ try{ if(CH.ctx&&CH.ctx.state!=='running'&&CH.ctx.resume)CH.ctx.resume(); }catch(e){} render(); } });
window.MG_APP={V:V, render:renderAll, openSheet:openSheet, closeSheet:closeSheet, scene:scene, tabletEvent:tabletEvent,
  /* v13.5.0 給 ./news.js：抽屜表、動作表、「只看」要擋的動作、共用的小工具 */
  renderSheet:renderSheet, SHEETS:SHEETS, A:A, LOCKED:LOCKED, btn:btn, dA:dA, H3:H3, T:T, toast:toast, lockOn:lockOn,
  /* v14.0.0 給 ./pages.js：音效與歌單的狀態、選檔 */
  PC:PC, WIDE:WIDE, nowName:nowName, devName:devName, pcv:function(){ return PCV; }, /* v14.5.0 給 ./pages.js、./money.js 排電腦版 */
  MUS:MUS, SX:SX, musApi:musApi, musLoad:musLoad, sfxLoad:sfxLoad, sfxPut:sfxPut, IC:IC, onoff:onoff, pickFile:pickFile, hmOf:hmOf};
function hashDone(){ try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){} } /* 用過就拿掉，下次同一個連結才還有用 */
if(SUBS.indexOf(HASH)>=0)hashDone();
window.addEventListener('hashchange',function(){ var h=String(location.hash||'').slice(1); if(SUBS.indexOf(h)<0)return; hashDone(); MG.leaveEdit(); V.tab='cfg'; V.sub=h; V.sheet=null; V.page=null; if(window.MG_PAGES)window.MG_PAGES.leave(h); renderAll(); });
if(window.MG_PC){ PCV=window.MG_PC({V:V,A:A,$:$,MQ:MQ,WQ:WQ,WIDE:WIDE,logTable:logTable,IC:IC,STAR:STAR,btn:btn,dA:dA,T:T,starSfx:starSfx,shortName:shortName,slotName:slotName,pillHtml:pillHtml,slotChip:slotChip,dots:dots,starTab:starTab,cfgHtml:cfgHtml,cfgList:cfgList,moneyHtml:moneyHtml,weekParts:weekParts,goalBar:goalBar,
  logHtml:logHtml,detailSheet:detailSheet,remindSheet:remindSheet,drawPage:drawPage,tryBar:tryBar,openSheet:openSheet,renderSheet:renderSheet,render:renderAll,todoList:todoList,nextOf:nextOf,stripDefs:stripDefs,
  groundCard:groundCard,heroHtml:heroHtml,lockHero:lockHero,liveLate:liveLate,nextCard:nextCard,numsHtml:numsHtml,feedHtml:feedHtml,tryNote:tryNote,tryAskNote:tryAskNote,settleCard:settleCard,satCard:satCard,sentBar:sentBar,editorHtml:editorHtml,trySentCard:trySentCard,resultCard:resultCard,recapCard:recapCard,otherSlotCard:otherSlotCard,missAlert:missAlert,weekBar:weekBar,weekendCard:weekendCard,noRegDay:noRegDay,idleCard:idleCard}); }
renderAll();
MG.start();
})();
