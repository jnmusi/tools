/* 星星管理室 v12 平板畫面（星星駕駛艙 star/kid/ 載入）。四種畫面：
   等待（大人還沒開格：下一格還沒做的步驟像小星球在星空裡慢慢飄）→ 圖卡（大人開了今天的格、沒在計時：他選下一步）
   → 計時（大圖、注音名稱、mm:ss 與「參考 N 分」，暫停時停住）→ 完成（tablet_done 10 秒）。
   每 meta.tablet_poll_sec 秒讀 live.json（只讀）；他選的下一步只寫 kid.json，不碰 live.json。不顯示當天累計星數。
   插圖來自設定試算表 steps.art（SVG 原始碼），只用 <img src="data:..."> 顯示；含 script、事件屬性或外部連結的一律不用，改用 icon，再沒有用 ⭐。
   語音（zh-TW）：開始、過一半、到參考時間（都照扣掉暫停的實際時間，暫停中不講）、暫停、繼續、完成幾顆、整格完成。兩台時鐘差不處理。
   v12.4.0：畫面上每個中文字都帶注音（window.ZY）；計時時鐘外圍一圈進度環，到參考時間剛好填滿，超過停在滿格換顏色、不出聲，不計時的步驟不顯示；
   錯誤只顯示「連不上，請找爸爸媽媽（S1）」，原文寫到主控台與 kid.json 的 err（大人頁今天的新制面板顯示）。 */
(function(){
'use strict';
var ST=window.STAR, SY=window.SYNC, KF=window.KIDFILE, AUTH=window.STAR_AUTH, fillT=window.STAR_TEXT, E=window.STAR_ENGINE, ZY=window.ZY;
var $=function(id){return document.getElementById(id)};
var POLL=Math.max(1,+ST.tabletPollSec||2)*1000, DONE_MS=10000;
var S={running:null,cell:null,live:null,pick:null,pickCell:null,lastDoneKey:null,slotDoneKey:null,lastDone:null,first:true,spoken:{},doneUntil:0,doneTry:false,authLost:false,unlocked:false,lastRead:'',err:'',timer:null,tilesSig:'',floatSig:'',mainSig:'',doneSig:'',view:'',refSig:'',hintSig:'',waitSig:'',footSig:'',ringSig:'',kpick:null,kerr:null,kerrSent:0};
function T(key,vars){ return fillT(ST.texts[key]||'',Object.assign({kid:ST.kidName},vars||{})); }
function pad(n){ return String(n).padStart(2,'0'); }
function tpParts(){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value}); return p; }
function todayTP(){ var p=tpParts(); return p.year+'-'+p.month+'-'+p.day; }
function hmTP(){ var p=tpParts(); return p.hour+':'+p.minute; }
function stepName(r){ return r.k+((+r.rep||1)>1?'（第'+r.rep+'次）':''); }
function defOf(slot,k){ return E.defOf(ST,slot,String(k).replace(/（第\d+次）$/,'')); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]}); }
/* 扣掉暫停的實際經過毫秒；暫停中停在暫停那一刻 */
function actualMs(r,now){ return Math.max(0,(r.paused&&r.pausedAt?+r.pausedAt:now)-Date.parse(r.s)-(+r.pausedMs||0)); }

/* ---------- 插圖：只收單純的 SVG；用 data: 圖片顯示，腳本不會執行 ---------- */
function safeArt(a){ a=String(a||'').trim(); if(/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(a))return a; if(!/^<svg[\s>]/i.test(a))return ''; if(/<script|<foreignObject|\son\w+\s*=|javascript:/i.test(a))return ''; if(/(?:xlink:)?href\s*=\s*["']?(?!#)/i.test(a))return ''; return a; }
function artHtml(df,cls){ var a=df?safeArt(df.art):''; if(a)return '<img class="art'+(cls?' '+cls:'')+'" alt="" draggable="false" src="'+(/^data:image\//.test(a)?a:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(a))+'">';
  return '<span class="art emo'+(cls?' '+cls:'')+'" aria-hidden="true">'+esc(df&&df.icon?df.icon:'⭐')+'</span>'; }
/* ---------- 注音（v12.4.0 改由 window.ZY 統一畫）：步驟名稱用 steps 的 zhuyin 欄；設定試算表的提示用 texts 的 zhuyin 欄 ---------- */
function stepSeg(k,df){ df=df||null; return ZY.seg(k,df&&df.zhuyin); }
function nameHtml(name,df,rep){ var sg=stepSeg(name,df), plain=sg.h.indexOf('class="zc"')<0&&ZY.count(name)>0;
  var tail=rep>1?'<span class="zrep">'+ZY.join(['（','第',' '+rep+' ','次','）'])+'</span>':'';
  return '<span class="zname'+(plain?' plain':'')+'" data-step="'+esc(name)+'" role="text" aria-label="'+esc(name)+(rep>1?'（第'+rep+'次）':'')+'">'+sg.h+tail+'</span>'; }
function TZ(key,vars){ var t=ST.texts[key]||''; return ZY.tpl(t,(ST.textsZy||{})[key]||'',Object.assign(/\{kid\}/.test(t)?{kid:ZY.seg(ST.kidName,'')}:{},vars||{})); }
function reasonSeg(r){ var m=ZY.listSegs(ST.texts.pause_reasons,(ST.textsZy||{}).pause_reasons); return m[r]||ZY.seg(r,''); }
function setHtml(el,key,html){ if(S[key]===html)return; S[key]=html; el.innerHTML=html; }

/* ---------- 語音：選 zh-TW 的聲音，沒有就任一 zh，再沒有用預設；utterance.lang 一律 zh-TW ---------- */
function pickVoice(){ try{ var vs=window.speechSynthesis.getVoices()||[], norm=function(v){return String(v.lang||'').replace('_','-');};
  return vs.filter(function(v){return /^zh-TW/i.test(norm(v))})[0]||vs.filter(function(v){return /^zh/i.test(norm(v))})[0]||null; }catch(e){ return null; } }
function speak(text){ if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return; try{ var u=new SpeechSynthesisUtterance(text); u.lang='zh-TW'; var v=pickVoice(); if(v)u.voice=v; window.speechSynthesis.speak(u); }catch(e){} }
/* iOS／Android 要使用者手勢才放行語音：登入後第一次點擊先講一個空字串 */
document.addEventListener('click',function(){ if(S.unlocked)return; S.unlocked=true; speak(''); render(); },true);

/* ---------- 螢幕保持亮 ---------- */
async function keepAwake(){ try{ if(navigator.wakeLock&&document.visibilityState==='visible')await navigator.wakeLock.request('screen'); }catch(e){} }
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ keepAwake(); if(!S.authLost)poll(); } });

/* ---------- 語音時機：每一步只講一次（鍵＝date|slot|k|rep|s） ---------- */
function voiceTick(now){ var r=S.running; if(!r)return; var key=[r.date,r.slot,r.k,r.rep||1,r.s].join('|'), el=actualMs(r,now), sp=S.spoken[key];
  if(!sp){ sp=S.spoken[key]={half:false,ref:false,paused:!!r.paused};
    speak(r.untimed?T('voice_start_untimed',{step:stepName(r)}):T('voice_start',{step:stepName(r),min:r.ref}));
    if(!r.untimed&&r.ref){ if(el>=r.ref*30000)sp.half=true; if(el>=r.ref*60000)sp.ref=true; }
    return; }
  if(!!r.paused!==sp.paused){ sp.paused=!!r.paused; speak(T(r.paused?'voice_pause':'voice_resume',{step:stepName(r)})); return; }
  if(r.untimed||!r.ref||r.paused)return;
  if(!sp.half&&el>=r.ref*30000){ sp.half=true; if(el<r.ref*60000){ speak(T('voice_half',{step:stepName(r)})); return; } }
  if(!sp.ref&&el>=r.ref*60000){ sp.ref=true; speak(T('voice_ref',{step:stepName(r)})); } }

/* ---------- 今天開著的格：live.json 有今天的新制草稿（含試跑）、還沒送出 ---------- */
function cellOf(f,k){ var p=k.split('|'), isTry=p[0]==='try'; return {key:k,date:isTry?p[1]:p[0],slot:isTry?p[2]:p[1],'try':isTry,d:f.drafts[k]}; }
function openCell(f){ var today=todayTP(), best=null, lsd=f&&f.lastSlotDone;
  Object.keys((f&&f.drafts)||{}).forEach(function(k){ var c=cellOf(f,k), d=c.d;
    if(c.date!==today||!d||d.sys!==12||d.submitted)return;
    if(lsd&&lsd.date===c.date&&lsd.slot===c.slot&&!!lsd['try']===c['try']&&(Date.parse(lsd.at)||0)>=(d.at||0))return;
    if(!best||(d.at||0)>(best.d.at||0))best=c; });
  return best; }
/* 等待畫面要飄的步驟：下一格（12 點前早上，之後晚上）還沒做的；晚上起點還沒記之前不知道在家或外食，先都放；週末沒草稿就只有星空 */
function nextSlotSteps(f){ var p=tpParts(), date=p.year+'-'+p.month+'-'+p.day, slot=+p.hour<12?'M':'N', d=null, w=new Date(date+'T00:00:00Z').getUTCDay();
  Object.keys((f&&f.drafts)||{}).forEach(function(k){ var c=cellOf(f,k); if(c.date===date&&c.slot===slot&&c.d&&c.d.sys===12&&(!d||(c.d.at||0)>(d.at||0)))d=c.d; });
  if(!d&&(w===0||w===6)&&(ST.rehearsal||[]).indexOf(date)<0)return {slot:slot,steps:[]};
  var dr=d||{steps:[],mode:''}; if(slot==='N'&&!E.settled(E.firstOf(dr,R_ANCHOR('N'))))dr=Object.assign({},dr,{mode:''});
  return {slot:slot,steps:E.daySteps(ST,slot,date,dr.mode,dr.asWed).filter(function(df){ return (df.kind==='timed'||df.kind==='untimed')&&!E.settled(E.firstOf(dr,df.k)); })}; }
function R_ANCHOR(slot){ var a=ST.steps['new'][slot].filter(function(o){return o.kind==='anchor'})[0]; return a?a.k:''; }
function writePick(k){ if(!KF||!S.cell)return; var c=S.cell; S.kpick={date:c.date,slot:c.slot,'try':c['try'],pick:k||null,at:new Date().toISOString()}; writeKid(); }
/* kid.json＝他選的下一步＋最近一次錯誤（大人頁今天的新制面板顯示）；錯誤同一則一分鐘最多寫一次 */
function writeKid(){ if(!KF)return; var o=Object.assign({date:null,slot:null,'try':false,pick:null,at:null},S.kpick||{},S.kerr?{err:S.kerr.code+'：'+S.kerr.msg,errAt:S.kerr.at}:{err:null,errAt:null}); KF.now(function(){ return o; }); }
function reportErr(code,msg){ var now=Date.now(), same=S.kerr&&S.kerr.code===code&&S.kerr.msg===msg; S.kerr={code:code,msg:String(msg).slice(0,300),at:same?S.kerr.at:new Date(now).toISOString()}; if(same&&now-S.kerrSent<60000)return; S.kerrSent=now; writeKid(); }

/* ---------- 畫面 ---------- */
function show(view){ if(S.view===view)return; var from=S.view; S.view=view; ['wait','tiles','main'].forEach(function(v){ var el=$('tb-'+v); if(el)el.hidden=v!==view; });
  if(view==='tiles'&&from==='wait'){ var g=$('tb-tilebox'); g.classList.remove('settle'); void g.offsetWidth; g.classList.add('settle'); } /* 從飄著的星球落進圖卡 */ }
function tilesHtml(c){ var t=E.kidTiles(ST,c.slot,c.date,c.d), i=0, n=t.pick.length+t.locked.length;
  var tile=function(df,cls,extra){ return '<button type="button" class="tile'+cls+'" data-k="'+esc(df.k)+'" style="--i:'+(i++)+'"'+(cls.indexOf('locked')>=0?' disabled aria-disabled="true"':'')+'><span class="port">'+artHtml(df)+'</span>'+nameHtml(df.k,df,1)+(extra||'')+'</button>'; };
  var h='<div class="tgrid'+(n>6?' many':'')+'" id="tb-grid">'+t.pick.map(function(df){ return tile(df,S.pick===df.k?' picked':''); }).join('')+t.locked.map(function(x){ return tile(x.def,' locked','<span class="tl">🔒 '+ZY.join([stepSeg(x.after,defOf(c.slot,x.after)),'之後'])+'</span>'); }).join('')+'</div>';
  h+='<div class="tdone" id="tb-strip">'+t.done.map(function(x){ return '<span class="dn" data-k="'+esc(x.def.k)+'"><span class="port sm">'+artHtml(x.def)+'</span><span class="ds">'+(x.r.stars!=null?'★'+x.r.stars:'✓')+'</span></span>'; }).join('')+'</div>';
  return {html:h,pick:t.pick}; }
function floatsHtml(list){ return list.map(function(df,i){ return '<span class="fl" style="--i:'+i+';--x:'+((i*37+11)%84+4)+'%;--y:'+((i*53+23)%68+12)+'%;--d:'+(16+(i*7)%11)+'s" data-k="'+esc(df.k)+'"><span class="port">'+artHtml(df)+'</span></span>'; }).join(''); }
function render(){ var now=Date.now(), r=S.running, showDone=S.doneUntil>now;
  $('tb-try').hidden=!((r&&r['try'])||(showDone&&S.doneTry)||(!r&&S.cell&&S.cell['try']));
  if(showDone||r){ show('main'); var step=$('tb-step'), clk=$('tb-clock'), ref=$('tb-ref'), dn=$('tb-done'), ic=$('tb-icon'), sig;
    if(showDone){ var ld=S.lastDone, dd=defOf(ld.slot,ld.k); sig='d|'+JSON.stringify(ld);
      if(S.mainSig!==sig){ S.mainSig=sig; ic.innerHTML=artHtml(dd,'big'); step.innerHTML=nameHtml(ld.k,dd,1); step.setAttribute('data-step',ld.k); dn.innerHTML='<span class="dtxt">'+(ld.stars==null?ZY.fixed('完成'):ZY.join([ld.stars+' ','顆']))+'</span>'+(ld.stars!=null?'<span class="dstars">'+'★'.repeat(Math.max(0,+ld.stars))+'</span>':''); }
      dn.hidden=false; $('tb-ring').hidden=true; ref.hidden=true; }
    else { var df=defOf(r.slot,r.k), el=Math.floor(actualMs(r,now)/1000); sig='r|'+r.k+'|'+(r.rep||1)+'|'+r.s;
      if(S.mainSig!==sig){ S.mainSig=sig; ic.innerHTML=artHtml(df,'big'); step.innerHTML=nameHtml(r.k,df,+r.rep||1); step.setAttribute('data-step',stepName(r)); }
      dn.hidden=true; $('tb-ring').hidden=false; clk.textContent=Math.floor(el/60)+':'+pad(el%60); clk.classList.toggle('over',!r.untimed&&!!r.ref&&el>r.ref*60); clk.classList.toggle('paused',!!r.paused);
      ringDraw(r,now);
      ref.hidden=!(r.paused||(!r.untimed&&r.ref));
      setHtml(ref,'refSig',r.paused?ZY.join(['暫停中'].concat(r.reason?['（',reasonSeg(r.reason),'）']:[])):(!r.untimed&&r.ref?ZY.join(['參考 ',r.ref+' ','分']):'')); $('tb-main').classList.toggle('paused',!!r.paused); } }
  else if(S.cell){ show('tiles'); var tl=tilesHtml(S.cell);
    if(S.pick&&!tl.pick.some(function(df){return df.k===S.pick}))S.pick=null;
    setHtml($('tb-hint'),'hintSig',S.pick?TZ('kid_picked',{step:stepSeg(S.pick,defOf(S.cell.slot,S.pick))}):TZ('kid_pick_hint'));
    if(tl.html!==S.tilesSig){ S.tilesSig=tl.html; $('tb-tilebox').innerHTML=tl.html; } }
  else { show('wait'); setHtml($('tb-wtitle'),'waitSig',TZ('kid_wait_title')); $('tb-wclock').textContent=hmTP(); if(!S.wsubSet){ S.wsubSet=1; $('tb-wsub').innerHTML=TZ('tablet_idle'); }
    var ns=nextSlotSteps(S.live), fs=ns.slot+'|'+ns.steps.map(function(d){return d.k}).join(',');
    if(fs!==S.floatSig){ S.floatSig=fs; $('tb-floats').innerHTML=floatsHtml(ns.steps); } }
  setHtml($('tb-foot'),'footSig',(S.unlocked?'':ZY.fixed('點一下畫面，就有聲音')+'<span class="fsep"></span>')+(S.lastRead?'<span class="fnum">↻ '+S.lastRead+'</span>':'')+(S.err?'<span class="fsep"></span>'+ZY.fixed('連不上，請找爸爸媽媽')+'<span class="fnum">（'+S.err+'）</span>':'')); }
/* 進度環：扣掉暫停的經過時間／參考時間，到參考時間剛好填滿；超過停在滿格換顏色；不計時或沒有參考時間的步驟不顯示 */
function ringDraw(r,now){ var ring=$('tb-ring'), fg=$('tb-rfg'), on=!r.untimed&&!!r.ref, p=on?Math.min(1,actualMs(r,now)/(r.ref*60000)):0, over=on&&actualMs(r,now)>r.ref*60000;
  var sig=(on?1:0)+'|'+Math.round(p*1000)+'|'+(over?1:0)+'|'+(r.paused?1:0); if(S.ringSig===sig)return; S.ringSig=sig;
  ring.classList.toggle('nor',!on); ring.classList.toggle('over',over); ring.classList.toggle('paused',!!r.paused); fg.setAttribute('stroke-dasharray',(p*100).toFixed(1)+' 100'); }
function tick(){ voiceTick(Date.now()); render(); }
setInterval(tick,250);
/* 他點圖卡：選下一步（大人按開始前都可以換）；只寫 kid.json */
$('tb-tiles').addEventListener('click',function(e){ var b=e.target.closest('.tile'); if(!b||b.disabled||!S.cell)return; S.pick=b.dataset.k; S.pickCell=S.cell.key; writePick(S.pick); render(); });

/* ---------- 讀 live.json ---------- */
async function poll(){ clearTimeout(S.timer); if(S.authLost)return;
  try{ var f=await SY.read(); S.err=''; S.live=f; if(S.kerr){ S.kerr=null; S.kerrSent=0; writeKid(); }
    var t=new Date(); S.lastRead=pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds());
    var prevRun=S.running;
    S.running=f&&f.running?f.running:null;
    if(S.running&&S.running.date!==todayTP())S.running=null; /* 前一天沒按完成留下的，不顯示 */
    if(S.running&&!prevRun&&S.pick){ S.pick=null; writePick(null); } /* 大人開始了：他選的清掉 */
    S.cell=openCell(f);
    if(!S.cell||S.cell.key!==S.pickCell){ S.pick=null; S.pickCell=S.cell?S.cell.key:null; }
    var ld=f&&f.lastDone?f.lastDone:null, lk=ld?JSON.stringify(ld):null;
    if(!S.first&&lk&&lk!==S.lastDoneKey){ S.lastDone=ld; S.doneTry=!!ld['try']; S.doneUntil=Date.now()+DONE_MS; if(ld.stars!=null)speak(T('voice_done',{step:ld.k,stars:ld.stars})); }
    if(!ld&&S.doneTry){ S.doneUntil=0; S.doneTry=false; } /* 結束試跑清掉了，也不再顯示試跑的完成 */
    S.lastDoneKey=lk;
    var sd=f&&f.lastSlotDone?f.lastSlotDone:null, sk=sd?JSON.stringify(sd):null;
    if(!S.first&&sk&&sk!==S.slotDoneKey&&sd.date===todayTP())speak(T('voice_slot_done',{slotname:sd.slot==='M'?'早上':'晚上'}));
    S.slotDoneKey=sk; S.first=false; tick();
  }catch(e){
    if(AUTH.isAuthLost(e)){ authLost(); return; }
    var em=e&&e.message?e.message:String(e); console.error('讀不到同步檔（S1）',e); S.err='S1'; reportErr('S1','讀不到同步檔（'+em+'）');
    render(); }
  S.timer=setTimeout(poll,POLL); }
/* 權杖失效：全螢幕「點一下繼續」，點了重新登入再繼續輪詢 */
function authLost(){ S.authLost=true; clearTimeout(S.timer); var c=$('tb-cover'); c.hidden=false; c.innerHTML=ZY.fixed('點一下繼續'); }
$('tb-cover').addEventListener('click',async function(){ var c=$('tb-cover'); c.innerHTML=ZY.fixed('正在登入…');
  try{ await AUTH.relogin(); S.authLost=false; c.hidden=true; keepAwake(); poll(); }
  catch(e){ console.error('重新登入沒有完成（L1）',e); c.innerHTML=ZY.fixed('點一下繼續')+'<span class="fnum">（L1）</span>'; } });

keepAwake(); render(); poll();
window.STAR_TABLET={ state:S, poll:poll, safeArt:safeArt, nameHtml:nameHtml, zyMissing:ZY.missing };
})();
