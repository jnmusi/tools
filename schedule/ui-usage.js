/* 用量列、照理點、用量紀錄 */
'use strict';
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
/* GitHub v1.2.10 規格 v4.49【三】第 16 條 (13) ④：指定日期 D 的可用點數。剩下的額度（95 減 u0）照 t0 到週五 21:00 的醒著時間攤，取 D 那天分到的份；D 起床時已過週五 21:00 重置的，改用下一週期、從 0% 算（rs 為 true） */
function uzDayPts(u0,t0,D){ if(u0==null||!t0||!D)return null; var m0=uzlTs(t0), end=uzlTs(SM.addDays(uzCycle(t0),7)+' 21:00'), rs=false, tot=0, x=0; if(isNaN(m0))return null; if(uzWin(D)[0]>=end){ rs=true; u0=0; m0=end; end+=7*1440; }
  for(var d=SM.addDays(uzDs(m0),-1);d<=uzDs(end);d=SM.addDays(d,1)){ var w=uzWin(d), a=Math.max(m0,w[0]), b=Math.min(end,w[1]); if(b>a){ var y=(b-a)*(uzWk(d)?1:UZ_REST_W); tot+=y; if(d===D)x=y; } }
  return tot>0&&x>0?{m:Math.round(Math.max(0,UZ_FULL-u0)*x/tot),rs:rs}:null; }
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
