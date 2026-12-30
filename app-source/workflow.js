import {clean,valid,erpActions,parseCSV,findResiColumn} from './lifecycle.js';
import {bucket,sourceFor,resolveAttribution,recordERP,recordAutoERP,recordReturnReceipt} from './erp.js';
function writable(engine){const s=engine.getSnapshot();if(!s.session||!s.ready||engine.locked)throw Error('Masuk dan tunggu pemuatan data akun selesai.');return s;}
export function linkReturn(engine,rawOld,rawNew,source='Pengembalian manual',marketplace='',carrier=''){
 const originalCode=clean(rawOld),code=clean(rawNew),out={code,status:'retur',at:Date.now()};
 try{
  if(!valid(originalCode)||!valid(code)||originalCode===code)throw Error('Isi dua nomor resi valid yang berbeda.');
  const state=writable(engine),old=state.db.records.find(r=>r.code===originalCode),target=state.db.records.find(r=>r.code===code);
  if(old?.linkConflict||target?.linkConflict)throw Error('Ada konflik pasangan resi; periksa riwayat dahulu.');
  if(old?.originalCode||target?.replacedBy)throw Error('Rantai penggantian belum didukung. Gunakan satu pasangan resi kirim → resi retur.');
  if(old?.replacedBy&&old.replacedBy!==code)throw Error('Resi lama sudah terhubung ke '+old.replacedBy+'.');
  if(target?.originalCode&&target.originalCode!==originalCode)throw Error('Resi baru sudah dipakai untuk pengiriman lain.');
  if(state.db.records.some(r=>r.originalCode===originalCode&&r.code!==code))throw Error('Resi lama telah memiliki pasangan pengembalian lain.');
  if(target?.originalCode===originalCode)return {...out,kind:'duplicate',text:'Pasangan resi sudah tercatat. Tidak ditambah lagi.'};
  if(old?.flowStatus==='batal'||target?.flowStatus==='batal')throw Error('Resi dibatalkan sebelum pickup; periksa dahulu sebelum menghubungkan retur.');
  if(target?.hasShipment&&!target?.originalCode)throw Error('Resi baru sudah terdaftar sebagai pengiriman lain. Tidak digabung otomatis.');
  const inferred=resolveAttribution(state.db,code),at=new Date().toISOString(),record=target?{...target,updated:at}:{code,status:'retur',note:'',created:at,updated:at};
  // ONE durable operation on the new resi is the authoritative pair. The old row is never deleted/rewritten.
  const event={id:crypto.randomUUID(),code,status:'retur',at,action:erpActions.returnLink,source:sourceFor(source,target?.marketplace||marketplace||old?.marketplace||inferred.marketplace,target?.carrier||carrier||inferred.carrier||old?.carrier,{originalCode,mBasis:target?.mBasis||'manual',cBasis:target?.cBasis||'manual'})};
  engine.stage(record,event,target||null);
  return {...out,kind:engine.getSnapshot().storageError?'warning':'success',text:(target?.receivedAt?'Resi telah diterima fisik; waktu terima dipertahankan. ':'Resi baru masuk Retur Dalam Perjalanan. ')+'Resi lama dan riwayat tetap tersimpan. Tunggu sinkronisasi cloud.'};
 }catch(e){return {...out,kind:'error',text:e.message};}
}
export function approvePickup(engine,codes){
 writable(engine);const seen=new Set(),results=[];
 for(const raw of codes){const code=clean(raw);if(seen.has(code))continue;seen.add(code);const current=engine.getSnapshot().db.records.find(r=>r.code===code);
  if(!current||bucket(current)!=='ready'){results.push({code,kind:'error',text:'Bukan paket siap pickup saat ini.'});continue;}
  results.push(recordERP(engine,code,'pickup',current.marketplace,current.carrier,'Approve pickup satuan / massal'));
 }return results;
}
const normalized=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function csvPreview(text,mode='pengiriman',oldColumn=-1,newColumn=-1){
 const table=parseCSV(text);if(table.length<2)throw Error('CSV harus memiliki judul kolom dan setidaknya satu baris.');if(table.length>1001)throw Error('Maksimal 1.000 baris per proses. Pisahkan file.');
 const headers=table[0],norm=headers.map(normalized),mapping=mode==='pengembalian';
 const oldIndex=oldColumn>=0?oldColumn:norm.findIndex(s=>['resilama','nomorresilama','resiasal','resikirm','resikirim','originalawb','originalresi'].includes(s));
 const index=newColumn>=0?newColumn:mapping?norm.findIndex(s=>['resibaru','nomorresibaru','resiretur','resipengembalian','returnawb'].includes(s)):findResiColumn(headers);
 const rows=table.slice(1).map((row,i)=>{const read=n=>clean(row[n]||'').replace(/^'(?=[A-Z0-9])/,'');const code=read(index),originalCode=mapping?read(oldIndex):'';let error='';
 if(index<0||(mapping&&oldIndex<0))error='Pilih kolom resi.';else if(!valid(code)||/^[0-9.]+E[+-][0-9]+$/i.test(code)||(mapping&&(!valid(originalCode)||originalCode===code)))error='Resi tidak valid / sama / format angka ilmiah.';
 return {row:i+2,code,originalCode,error};});
 return {headers,index,oldIndex,rows};
}
export function executeCSVRow(engine,row,mode,options={}){
 if(row.error)return {code:row.code,kind:'error',text:row.error};
 if(mode==='pengembalian')return linkReturn(engine,row.originalCode,row.code,'CSV Pengembalian',options.market,options.carrier);
 const source=mode==='pengiriman'?'CSV Scan Resi':'CSV '+(mode==='retur'?'Laporan Retur di Jalan':mode==='retur_diterima'?'Penerimaan Retur Fisik':mode==='gudang'?'Scan Gudang':'Batal');
 if(mode==='retur_diterima')return recordReturnReceipt(engine,row.code,options.returnReceipt,options,source);
 return options.autoDetect===false?recordERP(engine,row.code,mode,options.market||'',options.carrier||'',source):recordAutoERP(engine,row.code,mode,source);
}
