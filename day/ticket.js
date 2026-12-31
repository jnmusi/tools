/* 這頁有問題：記成工單、看進度、補充、退回重修、附截圖、開始修。做法照「成品工單 規格」，和成長管理室（manage/ticket.js、manage/pages.js）同一套欄位與狀態 */
'use strict';
/* 設定（boot.js 從設定試算表 meta 帶進來）：工單表 id、代號、環節選單。沒有工單表 id 時照舊只開維修對話 */
var TKC=window.DAYTK||{};
(function(){
var TAB='工單', PEND='tools-day-ticket-pending-v1', FOLDER='每日行程｜工單截圖', PRODUCT='每日行程', MAX=4;
var DRIVE='https://www.googleapis.com/drive/v3/files', UP='https://www.googleapis.com/upload/drive/v3/files';
/* 環節照看得到的畫面分（同成長管理室 v14.9.0） → 行程管理 規格的條號；設定試算表有填就照那邊的 */
var PARTS='今天→【三】第 13、16、18 條、【十四】|點開一件事→【二】第 5 條、【五】到【八】|待排→【三】第 18 條、【十八】|會議→【二十】第 2 條|規劃與收尾→【十三】|找、新增、更多→【三】第 4、10 條、【二十】第 1、3 條|想加新功能→【二十】';
var K=NV.TK={v:'list',L:[],at:0,busy:false,err:'',pick:{},multi:false,id:'',form:null,note:null,out:null,sending:false};
K.on=function(){ return !!TKC.sheet; };
K.parts=function(){ return String(TKC.parts||PARTS).split(/[|｜\n]/).map(function(x){ var m=x.trim().split(/\s*(?:→|->)\s*/); return {n:m[0],r:m[1]||''}; }).filter(function(p){return p.n}); };
function ref(n){ var p=K.parts().filter(function(x){return x.n===n})[0]; return p?p.r:''; }
function pad(n){ return String(n).padStart(3,'0'); }
function col(i){ var s=''; i++; while(i>0){ var m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; }
function js(m,b){ return {method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}; }
function base(){ return 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(TKC.sheet); }
function rg(a){ return base()+'/values/'+encodeURIComponent("'"+TAB+"'!"+a); }
function get(a){ return TKC.sheets(rg(a)+'?majorDimension=ROWS').then(function(r){ return r.values||[]; }); }
function put(c){ return TKC.sheets(base()+'/values:batchUpdate',js('POST',{valueInputOption:'RAW',data:c.map(function(x){ return {range:"'"+TAB+"'!"+x[0],majorDimension:'ROWS',values:[[x[1]]]}; })})); }
function trim(r){ return (r||[]).map(function(h){ return String(h==null?'':h).trim(); }); }
/* 表頭；要用的欄不在就加在最後 */
async function head(want){ var H=trim((await get('1:1'))[0]); if(!H.length)throw new Error('工單表第一列沒有表頭'); var miss=want.filter(function(k){ return H.indexOf(k)<0; }); if(miss.length){ await put(miss.map(function(k,i){ return [col(H.length+i)+'1',k]; })); H=H.concat(miss); } return H; }
async function add(f){ var H=await head(f.shots.length?['截圖']:[]), val={'送出時間':f.at,'頁面版本':window.DAY_VERSION,'螢幕寬度':String(Math.round(window.innerWidth||0)),'環節':f.part,'問題':f.text,'現在就要修':f.fix?'是':'','現場':f.scene.join('\n'),'狀態':f.fix?'已收':'新','截圖':f.shots.join('\n')};
  var r=await TKC.sheets(rg('A1')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',js('POST',{majorDimension:'ROWS',values:[H.map(function(h){ return val[h]||''; })]})), m=String((r.updates||{}).updatedRange||'').match(/![A-Z]+(\d+)/), n=m?+m[1]:0, id=n?TKC.code+'-'+pad(n-1):'';
  if(n&&H.indexOf('編號')>=0)try{ await put([[col(H.indexOf('編號'))+n,id]]); }catch(_){ /* 編號＝列號減一，讀的時候算得回來 */ }
  return {id:id,row:n,part:f.part,text:f.text,more:''}; }
async function list(){ var v=await get('A:Z'), H=trim(v[0]); return v.slice(1).map(function(r,i){ var a=function(k){ var j=H.indexOf(k); return j<0?'':String(r[j]==null?'':r[j]).trim(); }; return {row:i+2,id:a('編號')||TKC.code+'-'+pad(i+1),at:a('送出時間'),part:a('環節'),text:a('問題'),st:a('狀態')||'新',log:a('處理紀錄'),more:a('補充'),shots:a('截圖').split(/\s+/).filter(function(u){ return /^https:\/\//.test(u); })}; }).filter(function(t){return t.text}).reverse(); }
/* 改一張：先重讀那一列，還是同一張才寫；只動狀態、補充、截圖 */
async function upd(t,p){ var shots=p.shots||[], H=await head([].concat(p.more?['補充']:[],shots.length?['截圖']:[])), r=(await get(t.row+':'+t.row))[0]||[], old=function(k){ var x=r[H.indexOf(k)]; return String(x==null?'':x); };
  if(old('問題').trim()!==t.text||(old('編號').trim()&&old('編號').trim()!==t.id))throw new Error('這張工單在表上的內容變了，請重新整理清單'); var c=[], app=function(k,s){ c.push([col(H.indexOf(k))+t.row,(old(k)?old(k)+'\n':'')+s]); };
  if(p.st)c.push([col(H.indexOf('狀態'))+t.row,p.st]); if(p.more)app('補充',p.more); if(shots.length)app('截圖',shots.join('\n')); await put(c); }
/* 截圖縮到長邊 2000，存進自己的雲端硬碟。只有附截圖時才要硬碟的權限 */
function shrink(f){ return new Promise(function(ok,no){ var u=URL.createObjectURL(f), im=new Image(); im.onload=function(){ var k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas'); c.width=Math.max(1,Math.round(im.naturalWidth*k)); c.height=Math.max(1,Math.round(im.naturalHeight*k)); var g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); c.toBlob(function(b){ ok(b||f); },'image/jpeg',.86); }; im.onerror=function(){ URL.revokeObjectURL(u); no(new Error('有一張截圖打不開')); }; im.src=u; }); }
async function upload(F){ var out=[]; if(!F.length)return out; var q=await TKC.drive(DRIVE+'?q='+encodeURIComponent("name='"+FOLDER+"' and mimeType='application/vnd.google-apps.folder' and trashed=false")+'&fields=files(id)&pageSize=1'), d=((q.files||[])[0]||{}).id||(await TKC.drive(DRIVE+'?fields=id',js('POST',{name:FOLDER,mimeType:'application/vnd.google-apps.folder'}))).id;
  for(var i=0;i<F.length;i++){ var b=await shrink(F[i].f), bd='day'+Math.random().toString(36).slice(2), r=await TKC.drive(UP+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body:new Blob(['--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:'工單截圖 '+SM.nowTaipei().slice(0,16).replace(':','')+' '+(i+1)+'.jpg',parents:[d],mimeType:'image/jpeg'})+'\r\n--'+bd+'\r\nContent-Type: image/jpeg\r\n\r\n',b,'\r\n--'+bd+'--'])}); out.push('https://drive.google.com/file/d/'+r.id+'/view'); } return out; }
function pend(v){ try{ if(v===undefined)return JSON.parse(localStorage.getItem(PEND)||'null'); if(v)localStorage.setItem(PEND,JSON.stringify(v)); else localStorage.removeItem(PEND); }catch(_){} return null; }
/* 現場：自動記，不顯示在表單上 */
function scene(){ var d=view&&view.day, e=errsGet().slice(-1)[0]; return ['畫面：'+fixScreen(),'正在看：'+(d?d.date+' 週'+SM.wdName(d.date):'還沒讀到日曆'),'裝置：'+(IS_PHONE?'手機':'電腦'),'共用程式：v'+window.SCHEDULE_VERSION,'會議：'+({ok:'讀好了',off:'沒讀到'}[NV.meetSt]||'讀取中'),'最近錯誤：'+(e?e.at+' '+e.k+'：'+e.m:'無')]; }
/* 維修對話的開場白（成品工單 規格第四節第 1 條） */
function lead(nm){ return ['指定對話名稱：'+PRODUCT+'｜工單 '+nm,'上游：'+PRODUCT+'｜回報到：工單 '+nm,'頁面：'+PRODUCT+' v'+window.DAY_VERSION+' '+location.origin+location.pathname,'原始碼：repo jnmusi/tools 的 day/（畫面）與 schedule/（讀寫日曆），各檔第 1 行寫了它管什麼；版本號只改 version.js，改版說明寫 CHANGELOG.md；推送前跑 tests/ 裡的檢查。']; }
function opening(L){ var ids=L.map(function(t){return t.id}), nm=ids.length>3?ids[0]+'～'+ids[ids.length-1].replace(/^.*-/,'')+'（共 '+ids.length+' 張）':ids.join('、'), rs=L.map(function(t){return ref(t.part)}).filter(function(x,i,a){return x&&a.indexOf(x)===i}).join('、')||'（環節沒有綁條號，先問我要讀哪一條）';
  var a=lead(nm).concat(['要做的一件事：修工單 '+ids.join('、')+'。','開頭只讀：工單表（ID '+TKC.sheet+'）第 '+L.map(function(t){return t.row}).join('、')+' 列（含「補充」「截圖」欄）；行程管理 規格（ID '+S.urls.specDoc+'；頁面對應 v'+window.SCHEDULE_SPEC+'）的 '+rs+'，先存檔再擷取。其他條文與頁面原始碼要讀之前先說為什麼。','只做這件事；目標或標準不清楚先問；改頁面與規格前先說明改動等我確認；做完照成品工單規格第四節第 3 條逐張回寫工單，然後結案。']);
  L.forEach(function(t){ var h=L.length>1?t.id+'｜':''; a.push(h+'問題：'+t.text); if(t.more)a.push(h+'補充：'+t.more); }); return a.join('\n'); }
function openingFail(F,sc,err){ return lead('（沒有寫成）').concat(['要做的一件事：修下面這'+(F.length>1?F.length+' 件':'件')+'。工單沒有寫成（'+err+'），以下是表單全文。','規格：行程管理 規格（ID '+S.urls.specDoc+'）'],F.map(function(f,i){ return (i+1)+'. '+f.part+'（'+(ref(f.part)||'沒有綁條號')+'）：'+f.text; }),['現場：'],sc,['目標或標準不清楚先問；改頁面與規格前先說明改動等我確認；做完結案。']).join('\n'); }
var fo=fixOpener; fixOpener=function(){ return K.v==='out'&&K.out&&NV.pop==='fix'?K.out.open:fo(); }; /* 開維修對話沿用原本那顆：電腦預填、手機分兩步 */
function why(e){ return e&&e.status===403?'沒有權限寫工單表，重新登入並勾選全部權限':e&&e.status===404?'找不到工單表':String(e&&e.message||e); }
K.load=function(){ if(K.busy)return; K.busy=true; K.at=Date.now(); list().then(function(l){ K.L=l; K.err=''; },function(e){ K.err=why(e); }).then(function(){ K.busy=false; if(NV.pop==='fix')render(); else NV.tkMark(); }); };
/* 還沒處理的張數（狀態「新」，含退回重修；開始修的不算）標在「更多」和「這頁有問題」。背後讀，開頁讀一次、之後超過十分鐘或剛送出過才重讀；登入過期時不讀，免得自己跳登入視窗 */
NV.tkMark=function(){ if(!K.on())return; var n=K.L.filter(function(t){return t.st==='新'}).length; document.querySelectorAll('[data-nv="pop"]:is([data-x="more"],[data-x="fix"])').forEach(function(b){ var o=b.querySelector('.tkn'); if(o)o.remove(); if(b.classList.contains('mm'))b.setAttribute('aria-label','更多'+(n?'，'+n+' 張工單還沒處理':'')); if(n)b.insertAdjacentHTML('beforeend','<i class="tkn" title="'+n+' 張工單還沒處理">'+n+'</i>'); });
  if(!K.busy&&!K.sending&&Date.now()-K.at>600000&&document.visibilityState!=='hidden'&&(!TKC.ok||TKC.ok()))K.load(); };
var by=function(id){ return K.L.filter(function(t){return t.id===id})[0]; }, open=function(t){ return t.st!=='已修'&&t.st!=='不修'; }, nl=function(s){ return esc(s).replace(/\n/g,'<br>'); };
var B=function(a,t,x,c,off){ return '<button type="button" class="b '+(c||'')+'" data-nv="'+a+'"'+(x!=null?' data-x="'+esc(String(x))+'"':'')+(off?' disabled':'')+'>'+t+'</button>'; };
function badge(t){ var back=t.st==='新'&&/｜還沒好｜/.test(t.more), s={'新':back?'退回重修':'還沒處理','已收':'處理中','已修':'修好了','不修':'不修'}[t.st]||t.st; return '<span class="tk-s'+(open(t)?' on':'')+'">'+esc(s)+'</span>'; }
function rowH(t){ var s=t.text.replace(/\s+/g,' '), on=K.pick[t.id]; return '<button type="button" class="tk-r" data-nv="'+(K.multi?'tkpick':'tkone')+'" data-x="'+esc(t.id)+'"'+(K.multi?' aria-pressed="'+!!on+'"':'')+'>'+(K.multi?'<i>'+(on?'✓':'')+'</i>':'')+'<span><b>'+esc(t.id)+'</b> '+esc(t.part)+(t.shots.length?'，圖 '+t.shots.length:'')+'<small>'+esc(s.length>50?s.slice(0,50)+'…':s)+'</small></span>'+badge(t)+'</button>'; }
function shots(f,i){ return '<div class="tk-p">'+f.files.map(function(x,j){ return '<button type="button" data-nv="tkshx" data-x="'+i+'|'+j+'" aria-label="拿掉這張截圖"><img src="'+x.u+'" alt=""><span>✕</span></button>'; }).join('')+(f.files.length<MAX?'<label class="b s">加截圖<input type="file" accept="image/*" multiple data-tkf="'+i+'"></label>':'')+'</div>'; }
function oldGo(t){ return '<div class="acts"><button type="button" class="b '+(t?'p':'t')+'" id="btn-fix">'+(t||'不記工單，直接開維修對話')+'</button><div id="fixbox" hidden></div></div>'; }
var W={
  list:function(){ if(!K.busy&&(!K.at||Date.now()-K.at>120000))K.load(); var o=K.L.filter(open), d=K.L.filter(function(t){return !open(t)}), n=Object.keys(K.pick).length;
    return (pend()?'<p class="uw">上次有沒送出的回報，內容還在，按「回報問題」接著寫。</p>':'')+B('tknew','回報問題',null,'p tk-w')+(K.err?'<p class="uw">讀不到工單：'+esc(K.err)+'</p>'+B('tkload','再試一次'):'')
      +(K.L.length?'<h3>還沒好，'+o.length+' 張</h3>'+(o.map(rowH).join('')||'<p class="m">都處理完了。</p>')+(o.length>1||K.multi?'<div class="acts two">'+(K.multi?B('tkgo',n?'修這 '+n+' 張':'先勾要修的',null,'p',!n||K.sending)+B('tkall',o.every(function(t){return K.pick[t.id]})?'全部取消':'全選 '+o.length+' 張')+B('tkmulti','取消'):B('tkmulti','挑幾張一起修'))+'</div>':'')+(d.length?'<details class="tk-d"><summary>處理完的，'+d.length+' 張</summary>'+d.map(rowH).join('')+'</details>':''):K.err?'':'<p class="m">'+(K.busy?'讀取中…':'還沒有工單。')+'</p>')
      +'<p class="m">工單不會自己被處理。按「開始修」會帶著內容開一條 Claude 對話。</p>'+oldGo(); },
  form:function(){ var F=K.form, P=K.parts(), n=F.items.length; return F.items.map(function(f,i){ return '<div class="tk-f">'+(n>1?'<div class="tk-h"><b>第 '+(i+1)+' 件</b>'+B('tkdel','拿掉',i,'s')+'</div>':'')+'<p class="tk-l" id="tk-pl-'+i+'">哪個部分</p><div class="tk-g" role="radiogroup" aria-labelledby="tk-pl-'+i+'">'+P.map(function(p){ return '<label class="chip"><input type="radio" name="tk-part-'+i+'" value="'+esc(p.n)+'"'+(f.part===p.n?' checked':'')+'>'+esc(p.n)+'</label>'; }).join('')+'</div><label for="tk-text-'+i+'">問題</label><textarea id="tk-text-'+i+'" rows="4" placeholder="看到什麼？本來應該怎樣？">'+esc(f.text)+'</textarea>'+shots(f,i)+'</div>'; }).join('')
      +(n<8?B('tkadd','還有別的問題，另開一張',null,'t tk-w'):'')+'<label class="tk-c"><input type="checkbox" id="tk-fix"'+(F.fix?' checked':'')+'>現在就要修</label>'+(F.err?'<p class="uw">'+esc(F.err)+'</p>':'')+'<div class="acts two">'+B('tksend',K.sending?'送出中…':n>1?'送出 '+n+' 張':'送出',null,'p',K.sending)+B('tkback','回清單')+'</div>'; },
  one:function(){ var t=by(K.id); if(!t)return W.list(); return '<div class="tk-h"><b>'+esc(t.id)+' '+esc(t.part)+'</b>'+badge(t)+'</div><p class="m">'+esc(t.at)+' 送出</p><p>'+nl(t.text)+'</p>'+(t.shots.length?'<p>'+t.shots.map(function(u,i){ return '<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">截圖 '+(i+1)+' ↗</a>'; }).join('　')+'</p>':'')+'<h3>處理結果</h3><p>'+(t.log?nl(t.log):'<span class="m">還沒有紀錄。</span>')+'</p>'+(t.more?'<h3>後來補充的</h3><p>'+nl(t.more)+'</p>':'')+(K.err?'<p class="uw">'+esc(K.err)+'</p>':'')
      +'<div class="acts">'+(open(t)?B('tkfix','開始修',t.id,'p',K.sending):B('tknote','還沒好，退回重修','back'))+B('tknote','補充說明','')+B('tkback','回清單',null,'t')+'</div>'; },
  note:function(){ var F=K.note; return '<label for="tk-note">'+(F.back?esc(K.id)+' 哪裡還沒好？':'補充 '+esc(K.id))+'</label><textarea id="tk-note" rows="4">'+esc(F.text)+'</textarea>'+shots(F,'n')+(F.err?'<p class="uw">'+esc(F.err)+'</p>':'')+'<div class="acts two">'+B('tknsend',K.sending?'送出中…':F.back?'退回重修':'加上去',null,'p',K.sending)+B('tkone','取消',K.id)+'</div>'; },
  out:function(){ return '<p>'+esc(K.out.t)+'</p>'+(K.out.w?'<p class="uw">'+esc(K.out.w)+'</p>':'')+oldGo('開維修對話')+B('tkback','回清單',null,'t tk-w'); } };
var p0=NV.fixPop; NV.fixPop=function(){ return K.on()?'<div class="tk">'+(W[K.v]||W.list)()+'</div>':p0(); };
function blank(){ return {part:'',text:'',files:[]}; }
function form(){ if(!K.form){ var p=pend(); K.form={items:p?p.items.map(function(x){ return {part:x.part,text:x.text,files:[]}; }):[blank()],fix:!!(p&&p.fix),err:p?'上次 '+p.at+' 沒有送成。截圖要重選。':''}; } return K.form; }
function drop(L){ L.forEach(function(x){ URL.revokeObjectURL(x.u); }); }
function files(i){ return i==='n'?K.note:K.form.items[+i]; }
async function send(){ var F=K.form, at=SM.nowTaipei().slice(0,16), sc=scene(), made=[], err='', w='';
  while(F.items.length&&!err){ var f=F.items[0], u=[]; try{ u=await upload(f.files); }catch(e){ w='截圖沒有傳上去（'+why(e)+'），可以打開工單按「補充說明」再附。'; }
    try{ made.push(await add({part:f.part,text:f.text.trim(),fix:F.fix,at:at,scene:sc,shots:u})); drop(f.files); F.items.shift(); }catch(e){ err=why(e); } }
  var left=F.items.map(function(f){ return {part:f.part,text:f.text.trim()}; }), ids=made.map(function(t){return t.id}).join('、'), miss=left.length?'還有 '+left.length+' 件沒寫成：'+err+'。內容還在，可以再送。':''; pend(left.length?{items:left,fix:F.fix,at:at}:null);
  if(F.fix)K.out={t:ids?ids+' 送出了。':'工單沒有寫成，照樣可以開對話修。',w:w+miss,open:made.length?opening(made):openingFail(left,sc,err)}; else F.err=miss; var fix=F.fix; if(!left.length)K.form=null; K.v=fix?'out':left.length?'form':'list'; K.at=0; if(!fix)hint((ids?ids+' 送出了。':'')+w+miss); }
async function begin(L){ for(var i=0;i<L.length;i++)if(L[i].st==='新')await upd(L[i],{st:'已收'}); L=L.slice().sort(function(a,b){return a.row-b.row}); K.out={t:'準備好了：'+L.map(function(t){return t.id}).join('、'),w:'',open:opening(L)}; K.v='out'; K.at=0; K.multi=false; K.pick={}; }
function run(p,bad){ K.sending=true; render(); p.catch(function(e){ bad(why(e)); }).then(function(){ K.sending=false; render(); }); return 1; }
var A={ tknew:function(){ form(); K.v='form'; }, tkback:function(){ K.v='list'; K.err=''; }, tkload:function(){ K.at=0; }, tkone:function(x){ K.id=x; K.v='one'; K.err=''; if(K.note){ drop(K.note.files); K.note=null; } },
  tkall:function(){ var L=K.L.filter(open), all=L.every(function(t){return K.pick[t.id]}); K.pick={}; if(!all)L.forEach(function(t){ K.pick[t.id]=1; }); },
  tkmulti:function(){ K.multi=!K.multi; K.pick={}; }, tkpick:function(x){ if(K.pick[x])delete K.pick[x]; else K.pick[x]=1; }, tkadd:function(){ K.form.items.push(blank()); }, tkdel:function(x){ drop(K.form.items.splice(+x,1)[0].files); },
  tkshx:function(x){ x=x.split('|'); drop(files(x[0]).files.splice(+x[1],1)); }, tknote:function(x){ K.note={back:x==='back',text:'',files:[],err:''}; K.v='note'; },
  tksend:function(){ if(K.sending)return 1; var F=K.form; if(F.items.some(function(f){ return !f.part||!f.text.trim(); })){ F.err='每一件都要選部分、寫問題。'; return; } F.err=''; return run(send(),function(e){ F.err=e; }); },
  tkgo:function(){ return K.sending?1:run(begin(K.L.filter(function(t){return K.pick[t.id]})),function(e){ K.err='沒有改成處理中：'+e; K.v='list'; }); }, tkfix:function(x){ return K.sending?1:run(begin([by(x)]),function(e){ K.err='沒有改成處理中：'+e; }); },
  tknsend:function(){ if(K.sending)return 1; var F=K.note, t=by(K.id); if(!F.text.trim()){ F.err=F.back?'寫一下哪裡還沒好。':'先寫要補充的內容。'; return; } F.err='';
    return run((async function(){ var u=await upload(F.files); await upd(t,{st:F.back?'新':'',more:SM.nowTaipei().slice(0,16)+'｜'+(F.back?'還沒好':'補充')+'｜'+F.text.trim().replace(/\n+/g,' '),shots:u}); drop(F.files); K.note=null; K.v='list'; K.at=0; hint(F.back?t.id+' 退回了，打開它按「開始修」就會開對話':'加上去了'); })(),function(e){ F.err='沒有送出：'+e+'。內容還在。'; }); } };
Object.assign(NV.A,A);
/* 每次從「更多」打開都先看清單；寫到一半的留著 */
var pop0=NV.A.pop; NV.A.pop=function(x){ if(x==='fix'&&K.v!=='form'&&K.v!=='note')K.v='list'; return pop0(x); };
document.addEventListener('input',function(ev){ var t=ev.target, m=/^tk-text-(\d+)$/.exec(t.id||''); if(m&&K.form)K.form.items[+m[1]].text=t.value; else if(t.id==='tk-note'&&K.note)K.note.text=t.value; });
document.addEventListener('change',function(ev){ var t=ev.target, m=/^tk-part-(\d+)$/.exec(t.name||''); if(m&&K.form)K.form.items[+m[1]].part=t.value; else if(t.id==='tk-fix'&&K.form)K.form.fix=t.checked; else if(t.dataset&&t.dataset.tkf!=null){ var f=files(t.dataset.tkf); [].slice.call(t.files||[]).slice(0,MAX-f.files.length).forEach(function(x){ f.files.push({f:x,u:URL.createObjectURL(x)}); }); render(); } });
/* 背後重讀日曆會重畫：打到一半的游標放回原位 */
var lay0=NV.lay; NV.lay=function(d,y){ var a=document.activeElement; if(!d){ K.f=a&&/^(tk-(text|note)|nv-c[nt]$)/.test(a.id||'')?[a.id,a.selectionStart,a.selectionEnd]:null; return lay0(d,y); } lay0(d,y); var e=K.f&&$(K.f[0]); if(e){ e.focus({preventScroll:true}); e.setSelectionRange(K.f[1],K.f[2]); } K.f=null; };
NV.tkMark();
})();
