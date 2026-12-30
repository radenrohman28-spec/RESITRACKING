import {actions,eventTime,valid,readERPSource} from './lifecycle.js';
const localDay=value=>{const d=new Date(value);return value&&Number.isFinite(d.getTime())?[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'):'';};
export {localDay as returnDay};
export const returnType=kind=>kind==='retur_diterima'?'Retur diterima fisik':'Laporan retur / gagal kirim';
export function validReturnDay(day){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&localDay(day+'T12:00:00')===day;}
export const returnDayLabel=day=>validReturnDay(day)?new Date(day+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}):'Semua tanggal';
// Read-only history: event timestamps, not latest record edit time or courier status.
// Keep real historical scans even if the parcel later changes state or becomes an archive.
export function returnScanRows(db,{day='',kind='retur_diterima',returnBatch=''}={}){
 if((day&&!validReturnDay(day))||!['retur','retur_diterima'].includes(kind))return [];
 const records=new Map((db.records||[]).map(r=>[r.code,r])),candidates=[],receiptEvents=new Set();
 for(const e of db.events||[]){
  if(e.action===actions.retur_diterima&&localDay(eventTime(e)))receiptEvents.add(e.code);
  if(e.action!==actions[kind]||!records.has(e.code)||!valid(e.code))continue;
  const at=eventTime(e);if(!localDay(at))continue;candidates.push({record:records.get(e.code),at,meta:readERPSource(e.source),eventId:e.id});
 }
 if(kind==='retur_diterima')for(const r of records.values())if(!receiptEvents.has(r.code)&&valid(r.code)&&localDay(r.receivedAt))candidates.push({record:r,at:r.receivedAt,meta:{returnCourier:r.returnCourier,returnBatch:r.returnBatch,returnStartedAt:r.returnStartedAt},eventId:''});
 const unique=new Map();
 for(const {record:r,at,meta={},eventId=''} of candidates){const scannedDay=localDay(at);if(day&&scannedDay!==day)continue;const key=scannedDay+'|'+r.code,old=unique.get(key);if(!old||Date.parse(at)<Date.parse(old.scannedAt)||(at===old.scannedAt&&String(eventId).localeCompare(old.eventId)<0))unique.set(key,{code:r.code,marketplace:r.marketplace||'Belum diketahui',scannedAt:at,day:scannedDay,kind,eventId,returnCourier:kind==='retur_diterima'?meta.returnCourier||'':'',returnBatch:kind==='retur_diterima'?meta.returnBatch||'':'',returnStartedAt:kind==='retur_diterima'?meta.returnStartedAt||'':''});}
 return [...unique.values()].filter(row=>!returnBatch||(returnBatch==='unassigned'?!row.returnBatch:row.returnBatch===returnBatch)).sort((a,b)=>Date.parse(b.scannedAt)-Date.parse(a.scannedAt)||a.code.localeCompare(b.code));
}
// Operational return lists use the same accepted scan time as dated history.
// Do not promote an old parcel just because its note/marketplace was edited.
export function newestReturnRecords(records,events=[],kind='retur'){
 const times=new Map();for(const row of returnScanRows({records,events},{kind}))if(!times.has(row.code))times.set(row.code,row.scannedAt);
 const stamp=r=>Number.isFinite(Date.parse(r.returnScannedAt))?Date.parse(r.returnScannedAt):-Infinity;
 return records.map(r=>({...r,returnScannedAt:times.get(r.code)||''})).sort((a,b)=>{
  const ta=stamp(a),tb=stamp(b);return ta===tb?a.code.localeCompare(b.code):ta>tb?-1:1;
 });
}
const oneLine=value=>String(value||'').replace(/[\r\n\t\u0000-\u001f\u007f]/g,' ').slice(0,80);
export function returnShareText(rows,{day='',kind='retur_diterima',part=0,parts=1,offset=0,total=rows.length,pending=0}={}){
 const title=['HASIL SCAN RETUR — ResiTracking',returnDayLabel(day),returnType(kind),'Jumlah: '+total+' resi-tanggal unik'];
 const names=[...new Set(rows.map(r=>oneLine(r.returnCourier)).filter(Boolean))];
 if(kind==='retur_diterima'&&names.length===1)title.push('Kurir pembawa: '+names[0]);
 if(kind==='retur_diterima'&&rows[0]?.returnBatch&&rows.every(r=>r.returnBatch===rows[0].returnBatch))title.push('Serahan: '+rows[0].returnBatch+' · mulai '+new Date(rows[0].returnStartedAt||rows[0].scannedAt).toLocaleString('id-ID'));
 if(parts>1)title.push('Bagian '+(part+1)+'/'+parts+' · '+rows.length+' baris di bagian ini');
 title.push('Marketplace mengikuti data tersimpan saat dibagikan.');
 if(pending>0)title.push('Catatan: ada perubahan lokal akun yang masih menunggu sinkronisasi cloud.');
 const lines=rows.map((r,i)=>(offset+i+1)+'. '+oneLine(r.code)+' | '+oneLine(r.marketplace)+' | '+new Date(r.scannedAt).toLocaleString('id-ID',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+(kind==='retur_diterima'?' | Pembawa: '+oneLine(r.returnCourier||'Belum dicatat'):''));
 return [...title,'',...lines].join('\n');
}
// Explicit numbered parts keep WhatsApp URLs short; never silently omit any resi.
export function returnShareParts(rows,options={}){
 if(!rows.length)return [];
 const chunks=[];let chunk=[],size=0;
 for(const row of rows){const n=encodeURIComponent(oneLine(row.code)+' | '+oneLine(row.marketplace)+' | '+oneLine(row.returnCourier)).length+100;if(chunk.length&&(chunk.length>=25||size+n>4000)){chunks.push(chunk);chunk=[];size=0;}chunk.push(row);size+=n;}if(chunk.length)chunks.push(chunk);
 let offset=0;return chunks.map((items,index)=>{const text=returnShareText(items,{...options,part:index,parts:chunks.length,offset,total:rows.length});offset+=items.length;return {text,count:items.length,url:'https://wa.me/?text='+encodeURIComponent(text)};});
}
export async function shareReturnFile(rows,options={},nav=globalThis.navigator){
 const day=validReturnDay(options.day)?options.day:'semua-tanggal',filename='hasil-scan-retur-'+(options.kind==='retur'?'laporan-':'fisik-')+day+'.txt';
 const text=returnShareText(rows,options),file=new File([text],filename,{type:'text/plain'});
 if(!rows.length)return {state:'empty'};
 if(!nav?.share||!nav?.canShare?.({files:[file]}))return {state:'unsupported',file};
 try{await nav.share({files:[file],title:'Hasil scan retur'});return {state:'shared'};}catch(error){return {state:error?.name==='AbortError'?'cancelled':'failed',file};}
}
export function downloadReturnText(rows,options={}){
 const text=returnShareText(rows,options),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='hasil-scan-retur-'+(options.kind==='retur'?'laporan-':'fisik-')+(validReturnDay(options.day)?options.day:'semua-tanggal')+'.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
