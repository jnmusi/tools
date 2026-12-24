/* RS：規則排程。純邏輯、不碰畫面，載入前要有 SM；測試在 tests/schedule */
/* ========== v3.86 規格 v4.28【十三】第 18 條：規則排程（規劃排程不呼叫 Claude；純函式，不碰畫面，可在 node 測試）。同一份資料每次排出一樣：不用亂數與現在時刻，比較一律用字碼順序 ========== */
var RS=(function(){
'use strict';
var IR={'高':0,'中':1,'低':2};
var MAX={par:5,barW:36,barR:11,over:2,ahead:10}; /* 方案為 Max 時才生效（【三】第 16 條 (13)）：② 可重疊類同一時刻最多 5 件；⑥ 每日最多棒數 工作日 36、非工作日 11（暫代值，待第 12 步換算：任務新結構第 12 步，量 12/11 21:00–12/18 21:00）；③ 已排點數－可用點數 ≥ 2 算超出；⑦ 超前 10 點以上 */
var EARLY_MIN=15, EARLY_FULL=3, EARLY_DEF=2, EARLY_FOCUS=10; /* 第 18 條 (4)：建議提前 */
var SLOTN={morn:'晨間',am:'上午',pm:'下午',eve:'晚上',church:window.SETTINGS.rt.churchLabel};
function pad(n){ return (n<10?'0':'')+n; }
function hm(m){ m=Math.round(m); return pad(Math.floor(m/60))+':'+pad(m%60); }
function md(d){ return d?d.slice(5,7)+'/'+d.slice(8,10):''; }
function durT(m){ m=Math.max(0,Math.round(m)); var h=Math.floor(m/60), r=m%60; return h?h+' 時'+(r?' '+r+' 分':''):r+' 分'; }
function sc(a,b){ a=String(a==null?'':a); b=String(b==null?'':b); return a<b?-1:a>b?1:0; }
function imp(x){ var v=IR[x.imp]; return v==null?1:v; }
/* 排程備註固定選項（【八】第 7 條）：今天不排／排上午／排下午／排晚上／不早於 MM/DD；其他字樣＝自由文字，不影響排法 */
var NOTE_OPTS=['今天不排','排上午','排下午','排晚上'];
function noteKind(text,on,day){ var t=String(text||'').trim(), o={raw:t,on:on||'',k:'free'};
  if(t==='今天不排')o.k=(on&&day&&on!==day)?'old':'none'; else if(t==='排上午')o.k='am'; else if(t==='排下午')o.k='pm'; else if(t==='排晚上')o.k='eve';
  else { var m=t.match(/^不早於\s*(\d{1,2})\/(\d{1,2})$/); if(m&&on){ var y=+on.slice(0,4); if(+m[1]<+on.slice(5,7))y++; o.k='after'; o.d=y+'-'+pad(+m[1])+'-'+pad(+m[2]); } }
  if(!t)o.k='';
  return o; }
function noteLabel(n){ return !n||!n.raw?'':n.raw; }
/* 時段偏好（第 18 條 (2)）：公司、品牌 只排上午下午；家庭、小孩排晨間與晚上；其他照 prefSlots（工作日：等人回覆的先下午；非工作日上午、下午、晚上） */
function prefOf(it,work){ var c=it.cal, wk=c==='ctx'||c==='ndess'||c==='company', P; if(work)P=wk?['am','pm']:['eve']; else P=['am','pm','eve']; /* GitHub v1.2.6 規格 v4.46：晨間不排（2026-12-17：晨間沒辦法好好做事），晨間已排的事照舊當固定 */
  if(it.rcK&&P.indexOf(it.rcK)>0)P=[it.rcK].concat(P.filter(function(k){return k!==it.rcK})); return P; } /* GitHub v1.1.2 試用（2026-12-14 定，規格未寫入）：工作日白天（上午、下午）只排 CTX、NDESS 的事；個人、家庭、兒子日曆的事只排晨間與晚上，排滿就改期、不回頭佔白天。非工作日 CTX 不排（前面已擋），其餘全天可排。今天已排的定時事件只在原時段合乎規則時先留原時段 */
function isWork(it){ return it.cal==='ctx'||it.cal==='ndess'; } /* it.cal＝日曆 role（toIt 帶 e.crole） */
function isFam(it){ return it.cal==='family'||it.cal==='kid'; }
/* 同任務前後棒：同一步依 N 執行→各子棒 N-M（逐層比數字）→N 審查；不同主序號依數字比（同【十三】第 9 條 (9)） */
function stepCmp(a,b){ var x=String(a.n).split('-').map(Number), y=String(b.n).split('-').map(Number); if(x[0]!==y[0])return x[0]-y[0]; var g=function(p,w){ return p.length>1?1:(w==='審查'?2:0); }, ga=g(x,a.w), gb=g(y,b.w); if(ga!==gb)return ga-gb; if(ga===1){ for(var i=1;i<Math.max(x.length,y.length);i++){ var p=x[i]==null?-1:x[i], q=y[i]==null?-1:y[i]; if(p!==q)return p-q; } return (a.w==='審查'?1:0)-(b.w==='審查'?1:0); } return 0; }
/* 排序鍵（第 18 條 (1)）：① 本人 親自指定 ② 方向題（清理積壓：逾期逾時先；先做別人在等的：會卡住別人先；陪伴家人：家庭、小孩日曆的事先） ③ 重要度 ④ 會卡住別人 ⑤ 優先推進 ⑥ 回訪先於「開：」與提醒（v4.41） ⑦ 原日期早 ⑧ 工時短 ⑨ 標題字典序、事件 id */
function cmpOf(opt){ var dir=(opt&&opt.dir)||''; return function(a,b){
  return ((b.must?1:0)-(a.must?1:0))
    ||(dir==='清理積壓'?((b.overdue||b.stale?1:0)-(a.overdue||a.stale?1:0)):dir==='先做別人在等的'?((b.block?1:0)-(a.block?1:0)):dir==='陪伴家人'?((isFam(b)?1:0)-(isFam(a)?1:0)):0)
    ||(imp(a)-imp(b))||((b.block?1:0)-(a.block?1:0))||((b.focus?1:0)-(a.focus?1:0))||((b.rev?1:0)-(a.rev?1:0))||sc(a.date,b.date)||((a.min||0)-(b.min||0))||sc(a.title,b.title)||sc(a.id,b.id); }; }
function order(items,opt){ var cmp=cmpOf(opt), L=items.slice().sort(cmp);
  if(opt&&opt.dir==='照原本的排'){ var M=L.filter(function(x){return x.must}), R=L.filter(function(x){return !x.must&&x.rc}).sort(function(a,b){ return (a.rcS-b.rcS)||cmp(a,b); }), O=L.filter(function(x){return !x.must&&!x.rc}); L=M.concat(R,O); } /* 照原本的排：今天已排的事保留原先後，排在指定的事之後、其他待安排之前 */
  var by={}; L.forEach(function(it,i){ if(it.stepK)(by[it.stepK]=by[it.stepK]||[]).push(i); });
  Object.keys(by).sort().forEach(function(k){ var ix=by[k]; if(ix.length<2)return; var mem=ix.map(function(i){return L[i]}).sort(function(a,b){ return stepCmp({n:a.stepN,w:a.stepW},{n:b.stepN,w:b.stepW})||cmp(a,b); }); ix.forEach(function(i,j){ L[i]=mem[j]; }); }); /* 同任務的棒互換位置，前一棒在前 */
  return L; }
/* 理由用的排序標記：只寫實際起作用的鍵 */
function tagsOf(it,opt){ var t=[], dir=(opt&&opt.dir)||''; if(it.must)t.push('你指定：'+(it.mustWhy||'排進今天')); if(dir==='清理積壓'&&(it.overdue||it.stale))t.push(it.stale?'逾時先清':'逾期先清'); if(dir==='先做別人在等的'&&it.block)t.push('別人在等，先做'); if(dir==='陪伴家人'&&isFam(it))t.push('陪伴家人・家庭的事先'); t.push((it.imp||'中')+((it.impWhy&&it.imp!=='中'&&!it.block)?'（'+it.impWhy+'）':'')); if(it.block&&dir!=='先做別人在等的')t.push('他人在等這件'); if(it.focus)t.push('優先推進'); if(it.rev)t.push('回訪'); if(it.overdue&&dir!=='清理積壓')t.push('逾期 '+md(it.date)); return t.join('・'); }
function ivMaxOvl(busy,s,e){ var pts=[s]; busy.forEach(function(z){ if(z.ovl&&z.s>s&&z.s<e)pts.push(z.s); }); var mx=0; pts.forEach(function(p){ var n=0; busy.forEach(function(z){ if(z.ovl&&z.s<=p&&z.e>p)n++; }); if(n>mx)mx=n; }); return mx; }
/* 放得下：不允許並行時不可重疊；允許並行時可重疊類可疊在任何事上（方案為 Max 時同一時刻最多 parMax 件），獨立類只疊在可重疊類上（同【十四】第 2、14 條） */
function fitsAt(busy,s,e,it,loose,parMax){ if(busy.some(function(z){ return z.hard&&!(e<=z.s||s>=z.e); }))return false; /* GitHub v1.2.5 規格 v4.45【十三】第 18 條 (2)：日期固定預留不讓任何事疊上 */ if(!loose)return busy.every(function(z){ return e<=z.s||s>=z.e; }); if(it.ovl){ if(!(parMax<Infinity))return true; return ivMaxOvl(busy,s,e)<parMax; } return busy.every(function(z){ return z.ovl||e<=z.s||s>=z.e; }); }
function plan(inp){
  var opt=inp.opt||{}, work=!!inp.work, lo=inp.lo||0, day=inp.date, par=!!opt.par, isMax=opt.plan==='Max', parMax=Math.min(isMax?MAX.par:Infinity,SM.PAR_MAX), dir=opt.dir||'';
  var slots=(inp.slots||[]).filter(function(x){ return !x.fixed&&(!x.dir||x.dir!=='留白不排'); }), SL={}; slots.forEach(function(x){ SL[x.k]=x; });
  var busy=(inp.busy||[]).map(function(z){ return {s:z.s,e:z.e,ovl:!!z.ovl,hard:!!z.hard,id:z.id||''}; });
  var today=[], rest=[], placedBy={}, restBy={}, bars=+(opt.usedBars||0), quota=null, nofit=0;
  if(isMax){ var cap=work?MAX.barW:MAX.barR; quota=cap; if(opt.usageBars!=null)quota=Math.min(cap,Math.max(0,opt.usageBars)); } /* ⑥ 配額＝每日棒數與用量棒數（本週到 95% 還能開幾棒）較小者 */
  var ahead=isMax&&!!opt.ahead;
  var parBy=opt.parBy||null; function capOf(k){ var c=parMax; if(parBy){ var g=(work&&(k==='am'||k==='pm'))?parBy.work:parBy.off; if(g!=null)c=Math.min(c,Math.max(1,+g||1)); } return c; } /* GitHub v1.2.0 規格 v4.41【十四】第 14 條：同時件數分上班時段（工作日上午、下午）與上班以外（晨間、晚上、非工作日整天），1＝那段不疊 */
  function allowed(it,k){ var sl=SL[k]; if(!sl)return false; if(sl.dir==='排工作'&&!isWork(it))return false; if(sl.dir==='排家庭與孩子'&&!isFam(it))return false; return true; }
  function find(it,keys,floor,maxS){ var d=it.min||30; for(var pass=0;pass<(par?2:1);pass++){ for(var i=0;i<keys.length;i++){ var k=keys[i]; if(!allowed(it,k))continue; var cap=capOf(k); if(pass===1&&cap<=1)continue; var sl=SL[k], a=Math.max(sl.w[0],lo,floor||0), b=sl.w[1];
      var cs=[a].concat(busy.map(function(z){return z.e}).filter(function(t){return t>a&&t<b})).sort(function(x,y){return x-y});
      for(var j=0;j<cs.length;j++){ var s=Math.ceil(cs[j]/5)*5; /* GitHub v1.1.2 試用：起點對齊到 5 分 */ if(maxS!=null&&s>=maxS)break; if(s+d<=b&&fitsAt(busy,s,s+d,it,pass===1,cap))return {k:k,s:s,e:s+d,ki:i,par:pass===1&&!busy.every(function(z){return s+d<=z.s||s>=z.e})}; } } } return null; }
  function freeMin(){ var f=0; slots.forEach(function(sl){ if(sl.dir==='留白不排')return; var a=Math.max(sl.w[0],lo), b=sl.w[1]; if(b<=a)return; var iv=busy.filter(function(z){return z.e>a&&z.s<b}).map(function(z){return [Math.max(a,z.s),Math.min(b,z.e)]}).sort(function(x,y){return x[0]-y[0]}), used=0, c=a; iv.forEach(function(v){ if(v[1]<=c)return; used+=v[1]-Math.max(c,v[0]); c=v[1]; }); f+=b-a-used; }); return f; }
  function slotTxt(k){ var s=SL[k]; return s?(s.t||SLOTN[k]||k):(SLOTN[k]||k); }
  function toRest(it,code,why,x){ var r={id:it.id,code:code,why:why}; if(x)for(var q in x)r[q]=x[q]; rest.push(r); restBy[it.id]=r; }
  function put(it,p,why,early){ busy.push({s:p.s,e:p.e,ovl:!!it.ovl,id:it.id}); var t={id:it.id,slot:p.k,s:p.s,e:p.e,why:why,early:!!early,par:!!p.par}; today.push(t); placedBy[it.id]=t; if(it.claude)bars++; return t; }
  function where(p,keys,lead){ var nm=slotTxt(p.k), skip=keys.slice(0,p.ki).filter(function(k){return SL[k]}).map(slotTxt); return (lead||'')+'→ '+nm+(skip.length?' '+hm(p.s)+'（'+skip.join('、')+'已滿）':'第一個放得下的空檔 '+hm(p.s))+(p.par?'（並行）':''); }
  var stepEnd={}, stepOut={};
  var L=order(inp.items||[],opt), reqA=opt.req&&opt.req.a, reqB=opt.req&&opt.req.b, reqRel=opt.req&&opt.req.rel;
  if(reqA&&reqB&&reqRel==='after'){ var ia=-1, ib=-1; L.forEach(function(x,i){ if(x.id===reqA)ia=i; if(x.id===reqB)ib=i; }); if(ia>=0&&ib>ia){ var A=L.splice(ia,1)[0]; L.splice(ib,0,A); } } /* A 排在 B 之後：A 移到 B 後面再放 */
  var rank={}; L.forEach(function(x,i){ rank[x.id]=i+1; });
  /* GitHub v1.2.5 規格 v4.45【十三】第 18 條 (2)、第 19 條 (1)：日期固定的事先在時段最前面預留時間（公司、品牌 從上午起，其他從晨間、晚上起；非工作日全天），不讓其他事疊上、不寫日曆；放不下的只計件數 */
  var resv=[], resvMiss=[]; (inp.resv||[]).forEach(function(r){ var it={id:r.id,cal:r.cal,min:Math.max(5,r.min||30),ovl:true}, p=find(it,prefOf(it,work),0,null); /* GitHub v1.2.7 規格 v4.47：預留占一條道，照該時段的同時件數，先找不重疊的空檔、找不到才疊；選 1 件的時段不疊 */
    if(!p){ resvMiss.push(r.id); return; } busy.push({s:p.s,e:p.e,ovl:true,id:r.id}); resv.push({id:r.id,slot:p.k,s:p.s,e:p.e}); });
  var minS={};
  L.forEach(function(it){ var tg='#'+rank[it.id]+'｜'+tagsOf(it,opt)+' ', n=it.note||null, lk=it.lock||null;
    if(lk&&lk.kind==='drop'){ toRest(it,'drop','你要：今天不排'); return; }
    if(n&&n.k==='none'&&!lk&&!it.must){ toRest(it,'note','備註：今天不排'); return; }
    if(n&&n.k==='after'&&n.d>day&&!lk&&!it.must){ toRest(it,'after','備註：不早於 '+md(n.d),{minD:n.d}); return; }
    if(it.cal==='ctx'&&!work&&!lk){ toRest(it,'ctx','非工作日不排公司的事'); return; }
    if(it.carry&&!it.must){ toRest(it,'carry',it.carry); return; }
    if(ahead&&it.heavy&&!it.must&&!it.rc&&!lk){ toRest(it,'heavy','用量超前 '+opt.aheadN+' 點，「重」的事不排'+(opt.dw||'今天'),{win:true}); return; }
    if(it.stepK&&stepOut[it.stepK]&&!lk){ toRest(it,'step','前一棒「'+stepOut[it.stepK]+'」沒排進今天，這棒跟著改期'); return; }
    if(it.blockedBy&&!lk){ toRest(it,'step','前一棒「'+it.blockedBy+'」排在之後，這棒不排今天'); if(it.stepK)stepOut[it.stepK]=stepOut[it.stepK]||it.title; return; }
    if(isMax&&it.claude&&quota!=null&&bars+1>quota&&!it.must){ toRest(it,'quota',String(opt.dw||'今天').trim()+' Claude 對話已到配額 '+quota+' 棒'); if(it.stepK)stepOut[it.stepK]=it.title; return; }
    var keys=prefOf(it,work), floor=Math.max(it.minStart||0,it.stepK&&stepEnd[it.stepK]||0,minS[it.id]||0), maxS=null, lead='';
    if(it.rc&&dir==='照原本的排'&&!lk){ keys=slots.map(function(x){return x.k}).filter(function(k){ return prefOf(it,work).indexOf(k)>=0; }); floor=Math.max(floor,stepEnd.__rc||0); lead='照原本順序 '; }
    if(n&&(n.k==='am'||n.k==='pm'||n.k==='eve')&&!lk){ keys=[n.k]; lead='備註：'+n.raw+' '; }
    if(lk&&lk.kind==='slot'){ keys=[lk.slot]; lead='你要：排到'+slotTxt(lk.slot)+' '; }
    if(lk&&lk.kind==='earlier'){ var ix=slots.map(function(x){return x.k}).indexOf(lk.slot); keys=slots.slice(0,ix+1).map(function(x){return x.k}).reverse(); maxS=lk.ps; lead='你要：排早一點 '; }
    if(lk&&lk.kind==='later'){ var ix2=slots.map(function(x){return x.k}).indexOf(lk.slot); keys=slots.slice(Math.max(0,ix2)).map(function(x){return x.k}); floor=Math.max(floor,lk.ps+5); lead='你要：排晚一點 '; }
    if(reqA===it.id&&reqB){ var bz=opt.reqFixed||placedBy[reqB]; if(reqRel==='after'){ if(bz)floor=Math.max(floor,bz.e); else if(!opt.reqFixed){ toRest(it,'req','要排在「'+(opt.reqBT||'')+'」之後，那件沒排進今天'); return; } } else if(reqRel==='before'&&bz){ maxS=Math.min(maxS==null?Infinity:maxS,bz.s-(it.min||30)+1); } lead+='你要：排在「'+(opt.reqBT||'')+'」'+(reqRel==='before'?'之前 ':'之後 '); }
    var p=find(it,keys,floor,maxS);
    if(!p&&lk&&(lk.kind==='earlier'||lk.kind==='later')&&lk.slot){ p=find(it,[lk.slot],lk.kind==='later'?lk.ps:0,null); if(p)lead+='（找不到更'+(lk.kind==='earlier'?'早':'晚')+'的空檔）'; }
    if(!p){ var ks=keys.filter(function(k){return SL[k]}).map(slotTxt); nofit++; toRest(it,'nofit','排不下（'+(ks.length?ks.join(''):'可用時段')+(ks.length?'已滿':'都不能用')+'）',{lockFail:!!lk}); if(it.stepK)stepOut[it.stepK]=it.title; return; }
    var t=put(it,p,tg+where(p,keys,lead)+((n&&(n.k==='free'||n.k==='old'))?'｜備註 '+md(n.on)+'：'+n.raw+'（不影響排法）':'')); if(it.stepK)stepEnd[it.stepK]=p.e; if(it.rc&&dir==='照原本的排')stepEnd.__rc=p.e;
    if(reqA===it.id&&reqRel==='before'&&reqB)minS[reqB]=p.e; });
  /* 建議提前（第 18 條 (4)）：待安排全部放完、還剩 15 分鐘以上空檔、方向不是從容進行 */
  var free0=freeMin(), eN=0, eF=0, early=[], lim=dir==='全力推進'?EARLY_FULL:EARLY_DEF, why0='';
  if(dir==='從容進行')why0='從容進行：不提前'; else if(nofit)why0='待安排還有 '+nofit+' 件排不下，不提前'; else if(free0<EARLY_MIN)why0='今天剩的空檔不到 '+EARLY_MIN+' 分，不提前';
  else (inp.early||[]).forEach(function(it){ if(placedBy[it.id]||restBy[it.id])return; if(opt.focusOnly&&!it.focus)return; if(it.focus){ if(eF>=EARLY_FOCUS)return; } else if(eN>=lim)return;
    if(it.wait||it.dep||(!work&&it.cal==='ctx')||(ahead&&it.heavy))return; if(it.blockedBy)return; if(it.stepK&&stepOut[it.stepK])return;
    var n=it.note; if(n&&(n.k==='none'||(n.k==='after'&&n.d>day)))return; if(isMax&&it.claude&&quota!=null&&bars+1>quota)return;
    var fr=freeMin(); if(fr<EARLY_MIN)return; var keys=(n&&(n.k==='am'||n.k==='pm'||n.k==='eve'))?[n.k]:prefOf(it,work), p=find(it,keys,it.stepK&&stepEnd[it.stepK]||0,null); if(!p)return;
    put(it,p,'可提前：今天還空 '+durT(fr)+'，原排 '+md(it.date)+(it.focus?'（優先推進）':'')+' '+where(p,keys,''),true); early.push(it.id); if(it.stepK)stepEnd[it.stepK]=p.e; if(it.focus)eF++; else eN++; });
  /* ③ 方案為 Max：今天已排點數－今天可用 ≥ 2 時，從排序最後面的 Claude 對話往後移（不動 本人 指定的） */
  var overN=0; if(isMax&&opt.avail!=null&&opt.bar>0){ var all=(inp.items||[]).concat(inp.early||[]), byId={}; all.forEach(function(x){ byId[x.id]=x; }); var tl=today.slice().reverse();
    for(var i=0;i<tl.length&&(bars*opt.bar-opt.avail)>=MAX.over;i++){ var t=tl[i], it=byId[t.id]; if(!it||!it.claude||it.must||it.lock)continue; today.splice(today.indexOf(t),1); delete placedBy[t.id]; bars--; overN++; busy=busy.filter(function(z){return z.id!==t.id}); if(t.early){ early.splice(early.indexOf(t.id),1); continue; } toRest(it,'over','用量超出：已排 '+(Math.round((bars+1)*opt.bar*10)/10)+' 點、'+(opt.dw||'今天')+'可用 '+opt.avail+' 點，往後移',{over:true}); } }
  today.sort(function(a,b){ return a.s-b.s||sc(a.id,b.id); });
  return {today:today,rest:rest,early:early,rank:rank,free:freeMin(),bars:bars,quota:quota,overN:overN,earlyWhy:why0,nofit:nofit,resv:resv,resvMiss:resvMiss}; }
/* 改期預選（【十三】第 9 條 (3)、第 16 條 (4)）：從明天起，先在放得下的工作日選最空（寬裕度最高）的一天，同樣空選較早；工作日都放不下才選放得下的非工作日；公司 的事不選非工作日；同事整天請假的日子跳過；都放不下選最空的工作日。o.fits(d)、o.slk(d)、o.peer(d) 由頁面給 */
function pickDay(cols,o){ var c0=cols.filter(function(d){ return !o.minD||d.date>=o.minD; }), fit=c0.filter(function(d){ return (!o.ctx||d.work)&&o.fits(d.date)&&!o.peer(d.date); }), fitW=fit.filter(function(d){return d.work}), pool=fitW.length?fitW:fit.length?fit:c0.filter(function(d){ return d.work&&!o.peer(d.date); }), best=null; pool.forEach(function(d){ if(!best||o.slk(d.date)>o.slk(best.date))best=d; }); return best?best.date:''; }
var DIRS={'全力推進':'空檔排滿，可提前的事最多 3 件','清理積壓':'逾期與逾時的事先排','穩健進行':'照重要度排，可提前最多 2 件','從容進行':'只排待安排，不提前之後的事','陪伴家人':window.SETTINGS.cal.family.name+'、'+window.SETTINGS.cal.kid.name+'日曆的事先排，其餘照重要度，可提前最多 2 件','照原本的排':'今天已排的事保留原先後，整串往前補空檔','先做別人在等的':'會卡住別人的事先排'};
function summary(res,opt){ var d=(opt&&opt.dir)||'', s=(d?'依「'+d+'」：'+DIRS[d]:'沒選方向：照重要度排，可提前最多 2 件')+'。排進'+(opt&&opt.tmr?'這天':'今天')+' '+res.today.length+' 件'+(res.early.length?'（含提前 '+res.early.length+' 件）':'')+'，改期 '+res.rest.length+' 件'+(res.nofit?'（其中 '+res.nofit+' 件排不下）':'')+'。';
  if(res.resv&&res.resv.length){ var rm=res.resv.reduce(function(n,r){ return n+r.e-r.s; },0); s+='先預留日期固定的事 '+res.resv.length+' 件共 '+durT(rm)+'。'; } if(res.resvMiss&&res.resvMiss.length)s+='另有 '+res.resvMiss.length+' 件日期固定的事放不下預留。';
  if(res.earlyWhy&&!res.early.length)s+=res.earlyWhy+'。'; if(res.overN)s+='用量超出：自動移走 '+res.overN+' 件。'; return s; }
return {plan:plan,order:order,cmpOf:cmpOf,stepCmp:stepCmp,noteKind:noteKind,noteLabel:noteLabel,NOTE_OPTS:NOTE_OPTS,prefOf:prefOf,fitsAt:fitsAt,ivMaxOvl:ivMaxOvl,summary:summary,pickDay:pickDay,MAX:MAX,EARLY_MIN:EARLY_MIN,durT:durT};
})();
