/* 成長管理室 問題回報：寫工單、看進度、補充、退回、附截圖（照「成品工單 規格」；畫面在 ./pages.js）。
   工單表：meta ticket_sheet_id（分頁「工單」，照第一列表頭名稱讀寫；只附加列，改的時候只改那一張的「狀態」「補充」）；編號＝meta ticket_code＋「-」＋三位流水號（列號減一）。
   v14.0.0：表尾多兩欄「補充」「截圖」（沒有就由這裡加在最後）。退回＝狀態改回「新」、補充記一行「還沒好」。
   截圖存進回報人自己的雲端硬碟（drive.file，資料夾「成長管理室｜工單截圖」），回報人不是 meta library_owner 時分享給他檢視；連結寫進「截圖」欄。
   存取權：drive.file（工單表要先用選檔授權給這個網站）。環節選單：texts ticket_parts（「環節名→條號」，用「|」或換行分隔；畫面只顯示環節名）。 */
(function(){
'use strict';
var ST=window.STAR, ENV=window.MANAGE_ENV||{}, META=ST.meta||{};
var SHEETS='https://sheets.googleapis.com/v4/spreadsheets/', DRIVE='https://www.googleapis.com/drive/v3/files', UPLOAD='https://www.googleapis.com/upload/drive/v3/files', TAB='工單', PEND_KEY='mg-ticket-pending', FOLDER='成長管理室｜工單截圖';
var DEF_PARTS=['孩子的平板→【六之一】','現在頁→【八之一】第 2、9、14、15 條','紀錄與本週→【八之一】第 4、13 條','理財儲蓄→【八之一】第 1 條','設定→【八之一】第 7、8 條','想加新功能→【連動】'], SPEC_NAME='星星冒險 規格', MAX_SHOTS=4;
function product(){ return String(META.ticket_product||'').trim()||'成長管理室'; }
function sheetId(){ return String(ENV.ticketId||META.ticket_sheet_id||'').trim(); }
function code(){ return String(META.ticket_code||'').trim(); }
/** 環節選單：[{name, refs}] */
function parts(){ var t=String((ST.texts||{}).ticket_parts||'').trim()||DEF_PARTS.join('|'); /* v14.9.0 照看得到的畫面分六個（工單 SK-021） */
  return t.split(/[|｜\n]/).map(function(x){ x=x.trim(); if(!x)return null; var m=x.split(/\s*(?:→|->|＞|>)\s*/); return {name:m[0].trim(),refs:(m[1]||'').trim()}; }).filter(function(o){ return o&&o.name; }); }
function refsOf(name){ var p=parts().filter(function(q){ return q.name===name; })[0]; return p?p.refs:''; }
function pad3(n){ return String(n).padStart(3,'0'); }
function tpNow(){ var p={}; new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value}); return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute; }
function colName(i){ var s=''; i++; while(i>0){ var m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; }
function gf(url,init){ return ENV.googleFetch(url,[ENV.DRIVE_FILE_SCOPE],init); }
function json(method,b){ return {method:method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}; }
function pendGet(){ try{ return JSON.parse(localStorage.getItem(PEND_KEY)||'null'); }catch(e){ return null; } }
function pendSet(v){ try{ if(v)localStorage.setItem(PEND_KEY,JSON.stringify(v)); else localStorage.removeItem(PEND_KEY); }catch(e){} }
function base(){ var id=sheetId(); if(!id)throw new Error('設定試算表 meta 沒有 ticket_sheet_id（工單表）'); return SHEETS+encodeURIComponent(id); }
function q(a1){ return encodeURIComponent("'"+TAB+"'!"+a1); }
function get(a1){ return gf(base()+'/values/'+q(a1)+'?majorDimension=ROWS').then(function(r){ return r.values||[]; }); }
function put(cells){ return gf(base()+'/values:batchUpdate',json('POST',{valueInputOption:'RAW',data:cells.map(function(c){ return {range:"'"+TAB+"'!"+c[0],majorDimension:'ROWS',values:[[c[1]]]}; })})); }
/** 表頭；want 裡缺的欄加在最後 */
async function head(want){ var H=((await get('1:1'))[0]||[]).map(function(h){ return String(h||'').trim(); }); if(!H.length)throw new Error('工單表「'+TAB+'」分頁第一列沒有表頭');
  var miss=(want||[]).filter(function(k){ return H.indexOf(k)<0; }); if(miss.length){ await put(miss.map(function(k,i){ return [colName(H.length+i)+'1',k]; })); H=H.concat(miss); } return H; }
/** 寫一列：回 {row, id, numErr} */
async function writeRow(f){ var H=await head(f.shots&&f.shots.length?['截圖']:[]);
  var val={'編號':'','送出時間':f.at,'頁面版本':f.ver,'螢幕寬度':String(f.width),'環節':f.part,'問題':f.text,'現在就要修':f.fix?'是':'','現場':f.scene.join('\n'),'狀態':f.fix?'已收':'新','處理紀錄':'','截圖':(f.shots||[]).join('\n')};
  var r=await gf(base()+'/values/'+q('A1')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',json('POST',{majorDimension:'ROWS',values:[H.map(function(h){ return val[h]!=null?val[h]:''; })]}));
  var m=String((r.updates&&r.updates.updatedRange)||'').match(/![A-Z]+(\d+)/), n=m?+m[1]:0, out={row:n,id:'',numErr:''}; if(!n)return out;
  out.id=(code()||'?')+'-'+pad3(n-1); var ci=H.indexOf('編號');
  if(ci>=0){ try{ await put([[colName(ci)+n,out.id]]); }catch(e){ out.numErr=String(e&&e.message||e); } }
  return out; }

/* ---------- 看工單 ---------- */
/** 全部工單（新的在前）：[{row,id,at,part,text,fix,scene,status,log,more,shots[]}] */
async function list(){ var v=await get('A:Z'), H=(v[0]||[]).map(function(h){ return String(h||'').trim(); }), at=function(r,k){ var i=H.indexOf(k); return i<0?'':String(r[i]==null?'':r[i]).trim(); };
  return v.slice(1).map(function(r,i){ var row=i+2; return {row:row,id:at(r,'編號')||(code()+'-'+pad3(row-1)),at:at(r,'送出時間'),part:at(r,'環節'),text:at(r,'問題'),fix:at(r,'現在就要修')==='是',scene:at(r,'現場'),status:at(r,'狀態'),log:at(r,'處理紀錄'),more:at(r,'補充'),shots:at(r,'截圖').split(/\s+/).filter(function(u){ return /^https:\/\//.test(u); })}; }).filter(function(t){ return t.text; }).reverse(); }
function isOpen(t){ return t.status!=='已修'&&t.status!=='不修'; }
/** 改一張：寫之前重讀那一列，編號對得上才寫。patch：{status, more:要加的一行, shots:[連結]} */
async function update(t,patch){ var H=await head([].concat(patch.more?['補充']:[],patch.shots&&patch.shots.length?['截圖']:[])), r=(await get(t.row+':'+t.row))[0]||[], cell=function(k){ return String(r[H.indexOf(k)]==null?'':r[H.indexOf(k)]); };
  if(cell('問題').trim()!==t.text||(cell('編號').trim()&&cell('編號').trim()!==t.id))throw new Error('這張工單在表上的位置或內容變了，正在重新讀取'); var c=[], add=function(k,line){ var old=cell(k); c.push([colName(H.indexOf(k))+t.row,(old?old+'\n':'')+line]); };
  if(patch.status&&H.indexOf('狀態')>=0)c.push([colName(H.indexOf('狀態'))+t.row,patch.status]); if(patch.more)add('補充',patch.more); if(patch.shots&&patch.shots.length)add('截圖',patch.shots.join('\n'));
  if(c.length)await put(c); }
/** 補充說明；back＝還沒好、退回重修 */
function addNote(t,text,shots,back){ return update(t,{status:back?'新':null,more:tpNow()+'｜'+(back?'還沒好':'補充')+'｜'+String(text||'').replace(/\n+/g,' '),shots:shots}); }

/* ---------- 截圖 ---------- */
function shrink(file){ return new Promise(function(res){ var u=URL.createObjectURL(file), im=new Image(); im.onload=function(){ var k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas'); c.width=Math.max(1,Math.round(im.naturalWidth*k)); c.height=Math.max(1,Math.round(im.naturalHeight*k)); var g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(u); c.toBlob(function(b){ res(b||file); },'image/jpeg',.86); }; im.onerror=function(){ URL.revokeObjectURL(u); res(null); }; im.src=u; }); }
async function folder(){ var r=await gf(DRIVE+'?q='+encodeURIComponent("name='"+FOLDER+"' and mimeType='application/vnd.google-apps.folder' and trashed=false")+'&fields='+encodeURIComponent('files(id)')+'&pageSize=1'), f=(r.files||[])[0]; if(f)return f.id;
  return (await gf(DRIVE+'?fields=id',json('POST',{name:FOLDER,mimeType:'application/vnd.google-apps.folder'}))).id; }
/** 上傳幾張截圖 → 連結；owner 不是自己就分享給他檢視。任何一張失敗就丟出（訊息帶第幾張） */
async function upload(files){ var out=[]; if(!files||!files.length)return out; var dir=await folder(), owner=String(ENV.owner||'').trim().toLowerCase(), me=String(ENV.email||'').trim().toLowerCase();
  for(var i=0;i<files.length;i++){ var b=await shrink(files[i]); if(!b)throw new Error('第 '+(i+1)+' 張截圖打不開'); var bd='mg'+Math.random().toString(36).slice(2), nm='工單截圖 '+tpNow().replace(':','')+' '+(i+1)+'.jpg';
    var body=new Blob(['--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:nm,parents:[dir],mimeType:'image/jpeg'})+'\r\n--'+bd+'\r\nContent-Type: image/jpeg\r\n\r\n',b,'\r\n--'+bd+'--']);
    var r=await gf(UPLOAD+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body:body}); if(!r.id)throw new Error('第 '+(i+1)+' 張截圖沒有上傳成功');
    if(owner&&owner!==me)await gf(DRIVE+'/'+encodeURIComponent(r.id)+'/permissions?sendNotificationEmail=false',json('POST',{role:'reader',type:'user',emailAddress:ENV.owner}));
    out.push('https://drive.google.com/file/d/'+r.id+'/view'); }
  return out; }

/* ---------- 維修對話的開場白（成品工單 規格第四節第 1 條） ---------- */
function names(ids){ return ids.length>3?ids[0]+'～'+ids[ids.length-1].replace(/^.*-/,'')+'（共 '+ids.length+' 張）':ids.join('、'); }
function lead(){ var P=product(), pageUrl=String(META.url_manage||'').trim()||(location.origin+location.pathname); return [P+'要修','頁面：'+pageUrl+'（v'+(ENV.version||'')+'）','規格：'+SPEC_NAME+' v'+(ENV.specVersion||'')+' https://docs.google.com/document/d/'+encodeURIComponent(ST.specDocId)+'/edit']; }
/** 一張或多張一起修 */
function openingFor(L,when){ var P=product(), ids=L.map(function(t){ return t.id; }), nm=names(ids), refs=L.map(function(t){ return refsOf(t.part); }).filter(function(x,i,a){ return x&&a.indexOf(x)===i; }).join('、')||'（環節沒有綁條號）';
  var a=['指定對話名稱：'+P+'｜工單 '+nm,'上游：'+P+'｜回報到：工單 '+nm].concat(lead()); if(when)a.push(when);
  a.push('要做的一件事：修工單 '+ids.join('、')+'。');
  a.push('開頭只讀：工單表（ID '+sheetId()+'）第 '+L.map(function(t){ return t.row; }).join('、')+' 列（含「補充」「截圖」欄）；'+SPEC_NAME+'（ID '+ST.specDocId+'）的 '+refs+'，先存檔再擷取。其他條文與頁面原始碼要讀之前先說為什麼。');
  a.push('只做這件事；目標或標準不清楚先問；做完照成品工單規格第四節第 3 條逐張回寫工單，然後結案。');
  L.forEach(function(t){ a.push((L.length>1?t.id+'｜':'')+'問題：'+t.text); if(t.more)a.push((L.length>1?t.id+'｜':'')+'補充：'+t.more); });
  return a.join('\n'); }
function whenLine(f){ return '當下：'+f.at+'，'+(f.scene.filter(function(s){ return /^格：/.test(s); })[0]||'格：沒開').replace(/^格：/,'開著 '); }
function openingFail(F,err){ var a=lead(); a.push('工單沒有寫成（'+(err||'寫入失敗')+'），以下是表單全文：'); F.forEach(function(f,i){ a.push((F.length>1?'第 '+(i+1)+' 件｜':'')+'環節：'+f.part+'（'+(refsOf(f.part)||'環節沒有綁條號')+'）'); a.push('問題：'+f.text); });
  a.push('現在就要修：是'); a.push('現場：'); (F[0].scene||[]).forEach(function(s){ a.push('  '+s); }); a.push('先讀規格與頁面現行版；改頁面前先用白話說明要改什麼，我確認後再發布。'); return a.join('\n'); }
async function copyText(t){ try{ await navigator.clipboard.writeText(t); return true; }catch(e){ return false; } }
function errOf(e){ var ng=!!e&&(e.status===403||e.status===404); return {ng:ng,msg:ng?'工單表還沒授權給這個網站（要先選檔）':String(e&&e.message||e)}; }
/** 送出：items＝[{part, text, files[]}]，一件一張；回 {ok, made:[{id,row,...}], left:[沒寫成的], err, notGranted, shotErr, opening, copied} */
async function submit(items,fix,scene){ var at=tpNow(), ver=ENV.version||'', width=Math.round(window.innerWidth||0), sc=(scene||[]).slice(0,8), res={ok:false,made:[],left:[],err:'',shotErr:''}, F=items.map(function(x){ return {part:x.part,text:x.text,files:x.files||[],fix:!!fix,at:at,ver:ver,width:width,scene:sc}; });
  for(var i=0;i<F.length;i++){ var f=F[i];
    if(res.err){ res.left.push(items[i]); continue; }
    try{ f.shots=await upload(f.files); }catch(e){ f.shots=[]; res.shotErr=errOf(e).msg; }
    try{ var w=await writeRow(f); res.made.push({id:w.id,row:w.row,part:f.part,text:f.text}); }catch(e){ var er=errOf(e); res.err=er.msg; res.notGranted=er.ng; res.left.push(items[i]); } }
  res.ok=!res.left.length; pendSet(res.ok?null:{items:res.left.map(function(x){ return {part:x.part,text:x.text}; }),fix:!!fix,at:at});
  if(fix){ res.opening=res.made.length?openingFor(res.made,whenLine(F[0])):openingFail(F,res.err); res.copied=await copyText(res.opening); }
  return res; }
/** 開始修選的幾張：還是「新」的改成「已收」，複製開場白 */
async function start(L){ for(var i=0;i<L.length;i++)if(L[i].status==='新'||!L[i].status)await update(L[i],{status:'已收'}); var o=openingFor(L.slice().reverse()); return {opening:o,copied:await copyText(o)}; }
window.MG_TICKET={ sheetId:sheetId, grant:function(){ return ENV.pick?ENV.pick([sheetId()],'選取工單表'):Promise.resolve(null); }, parts:parts, submit:submit, list:list, isOpen:isOpen, addNote:addNote, upload:upload, start:start, errOf:errOf, MAX_SHOTS:MAX_SHOTS, pending:pendGet, clearPending:function(){ pendSet(null); }, product:product, reportProject:function(){ return ST.reportProject||''; } };
})();
