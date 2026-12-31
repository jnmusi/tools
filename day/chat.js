/* 開對話的補充：自動帶模型、認得「要用電腦」、在「新增」裡寫好一條 Claude 對話。開啟與寫開始行都走 schedule/ui-chat.js 那一份 */
'use strict';
(function(){
var CF=window.DAYCF||{};
/* ---- 模型：claude.ai/new 吃 model 參數（2026-12-31 實測），effort 沒有對應的參數。代號隨新模型出來會變，設定試算表 meta 的 day_model_ids 有填就照那邊的 ---- */
var MID={}; String(CF.models||'Opus=claude-opus-5-6|Sonnet=claude-sonnet-5-6|Haiku=claude-haiku-5-5|Fable=claude-fable-5-2').split(/[|｜\n]/).forEach(function(x){ var m=x.trim().split(/\s*[=＝]\s*/); if(m[0]&&/^[\w.-]+$/.test(m[1]||''))MID[m[0].toLowerCase()]=m[1]; });
var DEF='Opus/中', ctx='', full='';
/* 開場白第一行「建議模型：Opus/高」→ {t:'Opus/高', id:網址用的代號}；沒寫就照頁面預設 */
NV.mdl=function(text){ var L=String(text||'').split('\n').filter(function(l){return l.trim()})[0]||'', m=L.match(/建議模型[：:]\s*([A-Za-z]+(?:\s*[\/／]\s*[^\s（(]+)?)/), t=(m?m[1]:ctx||DEF).replace(/\s*[\/／]\s*/,'/'); return {t:t,id:MID[(t.match(/^[A-Za-z]+/)||[''])[0].toLowerCase()]||''}; };
var url0=chatUrl; chatUrl=function(proj,text){ var u=url0(proj,text), id=NV.mdl(text||full).id; return id?u+(u.indexOf('?')<0?'?':'&')+'model='+id:u; };
var btn0=chatBtn0; chatBtn0=function(proj,text){ full=text; try{ return btn0(proj,text); }finally{ full=''; } }; /* 開場白太長時網址不帶開場白，模型照樣要對 */
var btn1=chatBtn; chatBtn=function(proj,text,e){ ctx=e&&!uzPgModel(e)?uzDefModel(e):''; try{ return btn1(proj,text,e); }finally{ ctx=''; } };
/* 桌面版和手機帶不進模型：在「開場白已複製」後面寫該選哪個 */
function tail(el,text,ok){ if(el&&ok&&text)el.textContent+='；模型選 '+NV.mdl(text).t; }
var done0=dkDone; dkDone=function(sp,s,ok){ done0(sp,s,ok); tail(sp.querySelector('.gmsg'),s.text,ok); };
var open0=chatOpen; chatOpen=function(b,c,ok){ var box=b.parentNode; open0(b,c,ok); if(!c.long)tail(box&&box.querySelector('.chatnote'),c.text,ok); };

/* ---- 要用電腦：開場白的「建議模型：Opus/中（要用電腦）」；0.11.0 另起一行的「要用電腦：是」照認 ---- */
var PC=/(^|\n)(?=[^\n]*建議模型[：:][^\n]*[（(]要用電腦[）)]|[ \t]*要用電腦[：:][ \t]*是)[^\n]*/;
/* 用量超前降階時整個值會換掉，標記補回去 */
var dg0=uzDgApply; uzDgApply=function(text){ var r=dg0(text); if(r&&NV.isPc(text)&&!NV.isPc(r.text))r.text=r.text.replace(/建議模型[：:][^\n]*/,function(m){ return m+'（要用電腦）'; }); return r; };
NV.isPc=function(text){ return PC.test(String(text||'')); };
NV.pcs=function(){ return String(CF.pcs||'家裡電腦|公司電腦').split(/[|｜\n]/).map(function(x){return x.trim()}).filter(Boolean); };
/* 電腦上：每次都問，不套用上次記住的開法（app.js 會來問這裡） */
NV.pcAsk=function(sp){ var s=sp&&sp._b&&dkSrc(sp._b); if(!s||!NV.isPc(s.text))return false; if(!sp.dataset.pc){ sp.dataset.pc='1'; sp.querySelector('.gmsg').textContent='這件要用電腦，開到：'; var n=document.createElement('span'); n.className='pcn'; n.innerHTML='桌面版：會連上這台電腦；開場白自己貼，模型選 '+esc(NV.mdl(s.text).t)+'<br>瀏覽器：開場白和模型都帶好；送出前在「＋」的「裝置」確認電腦有打勾'; sp.appendChild(n); } return true; };
/* 手機、平板：先選要用哪一台，寫進開場白，讓對話第一則回覆核對。網址沒有指定裝置的寫法 */
window.addEventListener('click',function(ev){ if(!IS_PHONE||ev.defaultPrevented||!ev.target.closest)return; var pk=ev.target.closest('[data-pcpick]');
  if(pk){ ev.preventDefault(); ev.stopPropagation(); var sp=pk.closest('.gatec'), b=sp._b, c=CHATS[b.dataset.chatcopy], v=pk.dataset.pcpick; sp.replaceWith(b); if(!v||!c)return; c.pc=v; c.text=c.text.replace(PC,function(m){ return m+'\n要用的電腦:'+v+'(第一則回覆先確認連到的是這台,不是就停下來說)'; }); if(b.dataset.ev)EVOK[b.dataset.ev]=Date.now(); b.click(); return; }
  var t=ev.target.closest('button.chatbtn[data-chatcopy]'), k=t&&CHATS[t.dataset.chatcopy]; if(!k||k.pc||!NV.isPc(k.text))return;
  ev.preventDefault(); ev.stopPropagation(); var s=document.createElement('span'); s.className='gatec'; s._b=t; s.innerHTML='<span class="gmsg">這件要用電腦，用哪一台？</span>'+NV.pcs().map(function(x){ return '<button type="button" class="mini" data-pcpick="'+esc(x)+'">'+esc(x)+'</button>'; }).join('')+'<button type="button" class="mini" data-pcpick="">取消</button><span class="pcn">貼上後，在「＋」的「裝置」選同一台再送出</span>'; t.replaceWith(s); },true);
/* 點開一件事 → 更多：自己勾。只在開場白有「建議模型」那一行時給，接在模型後面 */
NV.pcCan=function(e){ return e.kind==='claude'&&(e.isRev||e.fork)&&!e.finished&&!e.lvFork&&!!uzPgModel(e)&&NV.addCals().some(function(x){return x[0]===e.calId}); };
NV.pcDesc=function(d,on){ d=String(d||''); var off=d.replace(/(?:\n|<br\s*\/?>)[ \t]*要用電腦[：:][^\n<]*/g,'').replace(/(建議模型[：:][^\n<]*?)[（(]要用電腦[）)]/,'$1'); return on?off.replace(/(建議模型[：:][^\n<]*?)([ \t]*)(?=\n|<|$)/,'$1（要用電腦）$2'):off; };
NV.pcGo=async function(id){ var e=EVX[id], on=e&&!NV.isPc(e.opener); if(!e)return; if(busy||writing)return hint('正在讀寫日曆，等一下再按一次'); writing=true; lock(true); status('<span class="st">寫入日曆</span>');
  try{ var g=await api.get(e.calId,id), d=NV.pcDesc(g.description,on); if(d===String(g.description||''))throw {code:'changed',message:'日曆上的內容變了，請重新讀取'}; if(d.length>8000)throw {code:'long',message:'說明太長，寫不下'}; await api.update({calendarId:e.calId,eventId:id,description:d,notificationLevel:'NONE'}); var ev=await api.get(e.calId,id), role=NV.roleOf(e.calId);
    state.events[role]=(state.events[role]||[]).map(function(x){ return x.id===id?slim(ev):x; }); wroteMark([{calId:e.calId,id:id,ev:ev}]); undo=null; save(); writing=false; render(); note('<span class="ok">'+(on?'記下了，開的時候會先問用哪裡開':'拿掉了，照平常的方式開')+'</span>'); }
  catch(x){ writing=false; logErr('要用電腦',errText(x)); render(); note('<span class="err">沒有寫入：'+esc(errText(x))+'</span>'); } };

/* ---- 新增 → 開 Claude 對話：專案、名稱、需求寫好，在日曆記一筆「開：」（格式照收工本體第四節） ---- */
var PKEY='tools-day-newchat-proj-v1', C=NV.C={p:'',n:'',t:'',m:DEF,pc:false,cal:'',err:''};
try{ C.p=localStorage.getItem(PKEY)||''; }catch(_){}
NV.ncProjs=function(){ return Object.keys(PROJ_ID).filter(function(k){return PROJ_ID[k]}); };
/* 放哪本日曆：這個專案的事現在大多在哪本，就放哪本 */
NV.ncCal=function(){ var L=NV.addCals(), k={}, a=L.filter(function(x){return x[1]===C.cal})[0]; if(a)return a[0]; (ALL||[]).forEach(function(e){ if(C.p&&e.project===C.p&&L.some(function(x){return x[0]===e.calId}))k[e.calId]=(k[e.calId]||0)+1; }); return Object.keys(k).sort(function(x,y){return k[y]-k[x]})[0]||L[0][0]; };
NV.ncChips=function(){ var c=NV.ncCal(); return NV.addCals().map(function(x){ return '<button type="button" class="chp" data-nv="nccal" data-x="'+esc(x[1])+'" aria-pressed="'+(x[0]===c)+'">'+esc(x[1])+'</button>'; }).join(''); };
NV.ncPop=function(){ var P=NV.ncProjs(); if(P.indexOf(C.p)<0)C.p='';
  return '<div class="nc"><label for="nv-cp">在哪個專案</label><select class="inp" id="nv-cp"><option value="">選一個專案</option>'+P.map(function(p){ return '<option'+(p===C.p?' selected':'')+'>'+esc(p)+'</option>'; }).join('')+'</select>'
    +'<label for="nv-cn">對話名稱</label><input class="inp" id="nv-cn" maxlength="80" value="'+esc(C.n)+'">'
    +'<label for="nv-ct">需求</label><textarea id="nv-ct" rows="4" maxlength="4000" placeholder="要做什麼、為什麼、做到怎樣算完成">'+esc(C.t)+'</textarea><label class="tk-c"><input type="checkbox" id="nv-cpc"'+(C.pc?' checked':'')+'>這件要用到電腦</label>'
    +'<p class="ncl2">模型</p><div class="chs">'+['Opus/中','Opus/高','Sonnet/中','Fable/高'].map(function(m){ return '<button type="button" class="chp" data-nv="ncm" data-x="'+m+'" aria-pressed="'+(m===C.m)+'">'+m+'</button>'; }).join('')+'</div>'
    +'<p class="ncl2">記在哪本日曆</p><div class="chs" id="nv-cc">'+NV.ncChips()+'</div>'
    +(C.err?'<p class="uw" role="alert">'+esc(C.err)+'</p>':'')+'<div class="acts two"><button type="button" class="b p" data-w data-nv="ncgo" data-x="now">現在開</button><button type="button" class="b" data-w data-nv="ncgo" data-x="later">先放待排</button></div></div>'; };
/* 需求裡像機器行的（日期開頭、①②、預計工時…）前面加「・」，不然讀回來會被當成紀錄行拿掉 */
var MARK=/^\s*(?:\d{4}-\d{2}-\d{2}|[①-⑥]|預計工時|日期固定|等候|重要度|上游歸屬|儀表板|建議模型|要用電腦|回訪事件|日曆[：:])/;
NV.ncBody=function(){ var td=SM.nowTaipei(), en=function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }, n=C.n.trim().replace(/\s+/g,' ');
  var o=['建議模型：'+C.m+(C.pc?'（要用電腦）':'')].concat(['命名：本對話名稱「'+en(n)+'」，第一則回覆開頭與結尾各用程式碼區塊給一次','上游：每日行程｜回報到：無','要做的一件事：'+en(n),'需求：'],en(C.t.trim()).split('\n').map(function(l){ return MARK.test(l)?'・'+l.trim():l; }),['只做這件事；目標或標準不清楚先問；做完結案。']);
  return {calendarId:NV.ncCal(),summary:'開：'+n,description:'① '+C.p+'｜無\n② '+o.join('\n')+'\n'+td+' 行程頁新增',notificationLevel:'NONE',useDefaultReminders:false,availability:'AVAILABILITY_BUSY',allDay:true,startTime:td.slice(0,10)+'T00:00:00Z',endTime:SM.addDays(td.slice(0,10),1)+'T00:00:00Z'}; };
NV.ncGo=async function(how){ C.err=!C.p?'先選在哪個專案。':!C.n.trim()?'寫一下對話名稱。':C.t.trim().length<5?'需求多寫一點，Claude 才知道要做什麼。':''; if(C.err)return render(); if(busy||writing)return hint('正在讀寫日曆，等一下再按一次');
  var b=NV.ncBody(); if(b.description.length>7500){ C.err='需求太長，日曆記不下，縮短一點。'; return render(); }
  try{ localStorage.setItem(PKEY,C.p); }catch(_){}
  writing=true; lock(true); status('<span class="st">寫入日曆</span>');
  try{ var ev=await NV.mkEv(b); }catch(x){ writing=false; logErr('新增對話',errText(x)); C.err='沒有寫入：'+errText(x)+'。內容還在，可以再按一次。'; return render(); }
  C.n=C.t=C.cal=''; C.pc=false; C.m=DEF; NV.pop=''; writing=false;
  if(how!=='now'){ render(); note('<span class="ok">放進待排了</span><span>'+esc(b.summary)+'</span><button type="button" class="b" data-nv="addundo">復原</button>'); return; }
  /* 現在開：點開這一件，替他按「開對話」。被瀏覽器擋住時按鈕還在畫面上 */
  NV.v='today'; NV.d=0; NV.sid=ev.id; render(); note('<span class="ok">記好了</span><span>沒有自動開的話，按「開對話」</span>'); var k=b.calendarId+'|'+ev.id, x=[].filter.call(document.querySelectorAll('.chatbtn[data-ev]'),function(q){return q.dataset.ev===k})[0]; if(x){ EVOK[k]=Date.now(); x.click(); } };
NV.CA={ addk:function(x){ NV.addK=x; C.err=''; }, ncm:function(x){ C.m=x; }, nccal:function(x){ C.cal=x; }, ncgo:function(x){ NV.ncGo(x); return 1; }, pc:function(x){ NV.pcGo(x); return 1; } };
document.addEventListener('input',function(ev){ var t=ev.target; if(t.id==='nv-cn')C.n=t.value; else if(t.id==='nv-ct')C.t=t.value; });
document.addEventListener('change',function(ev){ var t=ev.target; if(t.id==='nv-cp'){ C.p=t.value; var q=$('nv-cc'); if(q)q.innerHTML=NV.ncChips(); } else if(t.id==='nv-cpc')C.pc=t.checked; });
})();
