import {clean,valid,erpActions,readERPSource,eventTime,actions,normalizeReturnCourier} from './lifecycle.js';
import {recordScan} from './scan.js';
export const marketplaces=['Shopee','TikTok Shop','Lazada'];
export const carriers=['J&T Express','Shopee Express','Lazada Express','SiCepat','JNE','Anteraja','Lainnya'];
export const sourceFor=(source,marketplace,carrier='',attribution={})=>source+' · ERP4:'+JSON.stringify({...(['',...marketplaces].includes(marketplace)?{marketplace}:{}),...(carrier?{carrier:carrier.slice(0,50)}:{}),...attribution});
export function localDay(value){const d=new Date(value);return Number.isFinite(d.getTime())?[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-'):'';}
export function todayScans(db,date=new Date(),marketplace=''){
 const day=localDay(date),latest=new Map();
 for(const e of db.events){if(localDay(eventTime(e))!==day||/Impor|Migrasi|Cadangan/i.test(e.source||'')||![actions.pengiriman,erpActions.shipmentScan].includes(e.action))continue;const old=latest.get(e.code);if(!old||eventTime(e)>eventTime(old))latest.set(e.code,e);}
 const records=new Map(db.records.map(r=>[r.code,r]));return [...latest.values()].sort((a,b)=>eventTime(b).localeCompare(eventTime(a))).map(e=>({...records.get(e.code),code:e.code,scannedAt:eventTime(e),scanAction:e.action})).filter(r=>!marketplace||(marketplace==='unknown'?!marketplaces.includes(r.marketplace):r.marketplace===marketplace));
}
export function bucket(record){
 if(record.linkConflict)return 'review';if(record.replacedBy)return 'linked';
 if(record.flowStatus==='batal')return 'batal';if(record.flowStatus==='sampai')return 'delivered';
 if(['retur','retur_diterima'].includes(record.flowStatus))return 'returns';
 if(record.pickedUpAt)return 'transit';if(record.warehouseAt)return 'ready';return 'pending';
}
export function dashboard(db,date=new Date()){
 return {today:todayScans(db,date),ready:db.records.filter(r=>bucket(r)==='ready'),pending:db.records.filter(r=>bucket(r)==='pending'),transit:db.records.filter(r=>bucket(r)==='transit'),delivered:db.records.filter(r=>bucket(r)==='delivered'),returns:db.records.filter(r=>bucket(r)==='returns'),batal:db.records.filter(r=>bucket(r)==='batal'),unmatched:db.records.filter(r=>r.flowStatus==='retur_diterima'&&!r.hasShipment&&!r.linkedShipment),awaitingReturn:db.records.filter(r=>bucket(r)==='returns'&&r.flowStatus==='retur')};
}
export const statusText=r=>({review:'Konflik pasangan resi · periksa',linked:'Dialihkan ke resi pengembalian',batal:'Batal sebelum pickup',delivered:'Diterima',returns:r.flowStatus==='retur_diterima'?'Retur diterima':'Retur dalam perjalanan',transit:'Dalam perjalanan',ready:'Siap pickup kurir',pending:'Belum scan gudang'})[bucket(r)];
export function carrierPerformance(db){
 const groups=new Map();for(const r of db.records){const name=r.carrier||'Belum diisi',g=groups.get(name)||{name,total:0,delivered:0};g.total++;if(bucket(r)==='delivered')g.delivered++;groups.set(name,g);}return [...groups.values()].sort((a,b)=>b.total-a.total).map(g=>({...g,percentage:Math.round(g.delivered/g.total*100)}));
}
export function recordERP(engine,raw,kind,marketplace='',carrier='',source='Scanner / ketikan',attribution={}){
 const snapshot=engine.getSnapshot(),existing=snapshot.db.records.find(r=>r.code===clean(raw));
 if(existing?.linkConflict)return {code:clean(raw),status:kind,kind:'error',text:'Pasangan resi bertentangan. Periksa riwayat sebelum memproses.',at:Date.now()};
 if(existing?.replacedBy)return {code:clean(raw),status:kind,kind:'error',text:'Resi lama tetap diarsip. Gunakan resi pengembalian '+existing.replacedBy+'.',at:Date.now()};
 if(kind==='batal'&&existing&&(existing.pickedUpAt||['sampai','retur','retur_diterima'].includes(existing.flowStatus)))return {code:clean(raw),status:kind,kind:'error',text:'Paket sudah dikirim / retur. Gunakan Retur, bukan batal sebelum pickup.',at:Date.now()};
 if(kind==='sampai'&&existing&&['retur','retur_diterima'].includes(existing.flowStatus))return {code:existing.code,status:kind,kind:'error',text:'Ini resi retur. Terima melalui scan Retur Fisik, bukan Diterima pembeli.',at:Date.now()};
  if(existing?.receivedAt&&!['pengiriman','retur','retur_diterima'].includes(kind))return {code:existing.code,status:kind,kind:'error',text:'Retur sudah diterima fisik; status tidak diturunkan.',at:Date.now()};
  if(kind==='retur'&&existing?.receivedAt)return {code:clean(raw),status:kind,kind:'duplicate',text:'Retur sudah diterima fisik; laporan di jalan tidak menurunkan status.',at:Date.now()};
 const sourceMetadata={mBasis:existing?.mBasis||'manual',cBasis:existing?.cBasis||'manual',...attribution,...(kind==='pengiriman'?{scanScope:'shipment'}:{})};
 if(kind==='pengiriman'&&existing?.hasShipment){
  const already=todayScans(snapshot.db).some(r=>r.code===existing.code);
  if(already||bucket(existing)!=='pending')return {code:existing.code,status:kind,kind:'duplicate',text:'Double scan: resi sudah dicatat / diproses. Data tidak ditambah.',at:Date.now()};
  try{const at=new Date().toISOString();engine.stage({...existing,updated:at},{id:crypto.randomUUID(),code:existing.code,status:existing.status,at,action:erpActions.shipmentScan,source:sourceFor(source,existing.marketplace||marketplace,existing.carrier||carrier,sourceMetadata)},existing);return {code:existing.code,status:kind,kind:engine.getSnapshot().storageError?'warning':'success',text:'Scan pengiriman dicatat untuk hari ini. Tunggu sinkronisasi cloud.',at:Date.now()};}catch(e){return {code:existing.code,status:kind,kind:'error',text:e.message,at:Date.now()};}
 }
 if(!['gudang','pickup'].includes(kind))return recordScan(engine,raw,kind,sourceFor(source,existing?.marketplace||marketplace,existing?.carrier||carrier,sourceMetadata));
 const code=clean(raw),out={code,status:kind,at:Date.now()};const state=engine.getSnapshot(),old=state.db.records.find(r=>r.code===code);
 if(!valid(code))return {...out,kind:'error',text:'Nomor resi tidak valid. Gunakan 4–80 karakter tanpa spasi.'};
 if(!state.session||!state.ready||engine.locked)return {...out,kind:'error',text:'Belum dicatat. Masuk dan tunggu data cloud selesai dimuat.'};
 if(old&&['batal','sampai','retur','retur_diterima'].includes(old.flowStatus))return {...out,kind:'error',text:'Status paket sudah '+statusText(old)+'. Periksa riwayat; tidak ditimpa oleh scan gudang/pickup.'};
 if((kind==='gudang'&&(old?.warehouseAt||old?.pickedUpAt))||(kind==='pickup'&&old?.pickedUpAt))return {...out,kind:'duplicate',text:'Double scan: '+code+' sudah '+(kind==='gudang'?'dipindai gudang':'diserahkan ke kurir')+'. Data tidak ditambah.'};
 if(kind==='pickup'&&!old?.warehouseAt)return {...out,kind:'error',text:'Scan gudang dahulu sebelum mengonfirmasi serah ke kurir.'};
 const at=new Date().toISOString(),record=old?{...old,updated:at}:{code,status:'sampai',note:'',created:at,updated:at},event={id:crypto.randomUUID(),code,status:record.status,at,action:erpActions[kind],source:sourceFor(source,old?.marketplace||marketplace,old?.carrier||carrier,{mBasis:old?.mBasis||'manual',cBasis:old?.cBasis||'manual',...attribution})};
 try{engine.stage(record,event,old||null);const after=engine.getSnapshot(),saved=after.db.records.find(r=>r.code===code);if(!(kind==='gudang'?saved?.warehouseAt:saved?.pickedUpAt))throw Error('Hasil pencatatan belum terkonfirmasi.');if(after.storageError)return {...out,kind:'warning',text:'Hanya tersimpan di memori. Penyimpanan HP gagal; jangan tutup halaman.'};return {...out,kind:'success',text:code+' dicatat di HP · '+(kind==='gudang'?'Siap pickup':'Dalam perjalanan')+'. Tunggu sinkronisasi cloud.'};}catch(e){return {...out,kind:'error',text:e.message};}
}
export function splitBatch(text){const lines=String(text).split(/\r?\n|\t|,|;/).map(s=>s.trim()).filter(Boolean);if(lines.length>1000)throw Error('Maksimal 1.000 resi per proses. Pisahkan menjadi beberapa bagian.');return lines;}

// Shop-specific hints supplied by the owner, NOT verified courier/marketplace identifiers.
export function prefixHint(raw){
 const code=clean(raw);if(!valid(code))return {marketplace:'',carrier:'',prefix:'',returnHint:false};
 const prefix=['SPXID','JDCV','JY','JX','ID','SX','X'].find(p=>code.startsWith(p))||'';
 if(prefix==='SPXID'||prefix==='ID')return {marketplace:'Shopee',carrier:'Shopee Express',prefix,returnHint:prefix==='ID'};
 if(prefix==='JY'||prefix==='JX')return {marketplace:'TikTok Shop',carrier:'J&T Express',prefix,returnHint:true};
 if(['JDCV','SX','X'].includes(prefix))return {marketplace:'TikTok Shop',carrier:'',prefix,returnHint:false};
 return {marketplace:'',carrier:'',prefix:'',returnHint:false};
}
// Owner-defined shop routing, not an assertion about all J&T shipments.
export const isJNT=value=>['JT','JTEXPRESS','JNT','JNTEXPRESS'].includes(String(value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,''));
export function resolveAttribution(db,raw){
 const code=clean(raw),old=db.records.find(r=>r.code===code),hint=prefixHint(code);
 // An explicit manual correction, including unknown, overrides a prefix hint.
 const knownMarket=!!old&&(!!old.marketplace||old.mBasis==='manual');
 const knownCarrier=!!old&&(!!old.carrier||old.cBasis==='manual');
 const carrier=knownCarrier?old.carrier:hint.carrier;
 const hintedMarket=isJNT(carrier)?'TikTok Shop':(!knownCarrier||!hint.carrier||carrier===hint.carrier)?hint.marketplace:'';
 // Remaining valid waybills default to Lazada per owner policy, without guessing a courier.
 const marketplace=knownMarket?old.marketplace:valid(code)?hintedMarket||'Lazada':'';
 return {marketplace,carrier,mBasis:knownMarket?(old.mBasis||'saved'):(marketplace?'prefix':'unknown'),cBasis:knownCarrier?(old.cBasis||'saved'):(carrier?'prefix':'unknown'),prefix:hint.prefix,returnHint:hint.returnHint};
}
export function recordAutoERP(engine,raw,kind,source='Scanner / ketikan'){
 const before=engine.getSnapshot(),existing=before.db.records.find(r=>r.code===clean(raw)),resolved=resolveAttribution(before.db,raw);
 const {marketplace,carrier,...attribution}=resolved;
 const result=recordERP(engine,raw,kind,marketplace,carrier,source,attribution);
 // When an old unclassified waybill is re-scanned, apply the owner routing rule
 // as metadata only: no extra shipment, no new daily scan, no return/status change.
 if(result.kind==='duplicate'&&existing&&!existing.marketplace&&existing.mBasis!=='manual'&&marketplaces.includes(marketplace)&&!existing.replacedBy&&!existing.linkConflict){
  try{
   if(!before.session||!before.ready||engine.locked)throw Error('Masuk dan tunggu data akun selesai dimuat.');
   const prior=before.db.events.filter(e=>e.code===existing.code).map(e=>Date.parse(eventTime(e))).filter(Number.isFinite);
   const at=new Date(Math.max(Date.now(),...prior.map(t=>t+1))).toISOString();
   engine.stage({...existing,updated:at},{id:crypto.randomUUID(),code:existing.code,status:existing.status,at,action:erpActions.metadata,source:sourceFor('Aturan toko → '+marketplace+' saat scan ulang',marketplace,carrier,attribution)},existing);
   const saved=engine.getSnapshot();
   if(saved.storageError)return {...result,kind:'warning',text:'Marketplace diperbarui di memori, tetapi penyimpanan HP gagal. Jangan tutup halaman.',attribution:resolved};
   return {...result,text:'Double scan: tidak menambah paket. Marketplace yang sebelumnya belum diketahui diperbarui ke '+marketplace+' sesuai aturan toko. Tunggu sinkronisasi cloud.',attribution:resolved};
  }catch(error){return {...result,kind:'error',text:'Tidak menambah paket. Koreksi marketplace belum tersimpan: '+error.message,attribution:existing};}
 }
 return {...result,attribution:resolved};
}
export function correctAttribution(engine,raw,marketplace,carrier){
 if(!['',...marketplaces].includes(marketplace)||typeof carrier!=='string'||carrier.length>50)throw Error('Marketplace atau ekspedisi tidak valid.');
 const state=engine.getSnapshot(),code=clean(raw),old=state.db.records.find(r=>r.code===code);if(!old)throw Error('Resi belum ada.');
 const at=new Date().toISOString(),event={id:crypto.randomUUID(),code,status:old.status,at,action:erpActions.metadata,source:sourceFor('Koreksi manual',marketplace,carrier,{carrier,mBasis:'manual',cBasis:'manual'})};
 engine.stage({...old,updated:at},event,old);
}

// Receipt attribution belongs to the accepted physical-receipt event, not to a UI label.
export function validateReturnReceipt(session,owner){
 const courier=normalizeReturnCourier(session?.courierName);
 if(!owner||session?.owner!==owner||!courier||!session?.id||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.id)||!Number.isFinite(Date.parse(session?.startedAt)))throw Error('Isi nama kurir pembawa dan tekan Mulai penerimaan sebelum scan retur fisik.');
 return {returnCourier:courier,returnBatch:session.id,returnStartedAt:session.startedAt};
}
export function recordReturnReceipt(engine,raw,session,options={},source='Scanner / ketikan'){
 const state=engine.getSnapshot(),code=clean(raw),out={code,status:'retur_diterima',at:Date.now()};
 try{
  const receipt=validateReturnReceipt(session,state.session?.user?.id);
  const assigned=options.autoDetect===false?{marketplace:options.market||'',carrier:options.carrier||'',mBasis:'manual',cBasis:'manual'}:resolveAttribution(state.db,raw);
  const {marketplace,carrier,...basis}=assigned;
  const result=recordERP(engine,raw,'retur_diterima',marketplace,carrier,source,{...basis,...receipt});
  const saved=engine.getSnapshot().db.records.find(r=>r.code===code);
  return {...result,attribution:assigned,returnCourier:saved?.returnCourier||'',returnBatch:saved?.returnBatch||''};
 }catch(error){return {...out,kind:'error',text:error.message};}
}
