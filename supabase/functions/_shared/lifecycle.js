// Append-only owner-scoped facts; legacy wire status remains compatible.
export const labels={pengiriman:'Resi pengiriman',sampai:'Berhasil sampai',retur:'Retur di jalan',batal:'Batal sebelum pickup',retur_diterima:'Retur barang diterima'};
export const actions={pengiriman:'Data pengiriman diinput',sampai:'Paket berhasil sampai',retur:'Retur dalam perjalanan',batal:'Dibatalkan sebelum pickup ekspedisi',retur_diterima:'Retur barang diterima'};
export const erpActions={gudang:'Paket dipindai di gudang',pickup:'Paket diserahkan ke kurir',shipmentScan:'Resi pengiriman di-scan',metadata:'Marketplace dan ekspedisi dikoreksi',returnLink:'Resi pengembalian dihubungkan',tracking:'Pembaruan tracking Binderbyte'};
export const isFactAction=action=>[...Object.values(actions),...Object.values(erpActions)].includes(action);
export function sourceJSON(source){const text=String(source||''),at=text.indexOf('ERP4:');if(at<0)return null;const start=at+5;if(text[start]!=='{')return null;let depth=0,quoted=false,escaped=false;for(let i=start;i<text.length;i++){const c=text[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){try{return JSON.parse(text.slice(start,i+1));}catch{return null;}}}return null;}
export function readERPSource(source){try{const raw=sourceJSON(source);if(!raw)return {};return {marketplace:['Shopee','TikTok Shop','Lazada',''].includes(raw.marketplace)?raw.marketplace:undefined,carrier:typeof raw.carrier==='string'?raw.carrier.slice(0,50):undefined,...(['prefix','saved','manual','unknown'].includes(raw.mBasis)?{mBasis:raw.mBasis}:{}),...(['prefix','saved','manual','unknown'].includes(raw.cBasis)?{cBasis:raw.cBasis}:{}),...(typeof raw.prefix==='string'?{prefix:raw.prefix.slice(0,8)}:{}),...(raw.returnHint===true?{returnHint:true}:{}),...(typeof raw.originalCode==='string'&&valid(raw.originalCode)?{originalCode:raw.originalCode}:{}),...(raw.scanScope==='shipment'?{scanScope:'shipment'}:{}),...(typeof raw.returnCourier==='string'?{returnCourier:normalizeReturnCourier(raw.returnCourier)}:{}),...(typeof raw.returnBatch==='string'&&/^[0-9a-f-]{36}$/i.test(raw.returnBatch)?{returnBatch:raw.returnBatch}:{}),...(typeof raw.returnStartedAt==='string'&&Number.isFinite(Date.parse(raw.returnStartedAt))?{returnStartedAt:raw.returnStartedAt}:{}),...(['transit','delivered','returning','unknown'].includes(raw.trackingState)?{trackingState:raw.trackingState}:{}),...(typeof raw.trackingStatus==='string'?{trackingStatus:raw.trackingStatus.slice(0,100)}:{}),...(typeof raw.trackingDesc==='string'?{trackingDesc:raw.trackingDesc.slice(0,250)}:{}),...(typeof raw.checkedAt==='string'&&Number.isFinite(Date.parse(raw.checkedAt))?{checkedAt:raw.checkedAt}:{}),...(typeof raw.providerAt==='string'?{providerAt:raw.providerAt.slice(0,60)}:{})};}catch{return {};}}
export const normalizeReturnCourier=value=>String(value||'').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
export const clean=s=>String(s??'').trim().toUpperCase();
export const valid=s=>/^[A-Z0-9][A-Z0-9._/-]{3,79}$/.test(s);
export const wireStatus=s=>s==='retur'||s==='retur_diterima'?'retur':'sampai';
export const eventKind=e=>Object.keys(actions).find(k=>actions[k]===e.action)||null;
export const eventStatus=e=>eventKind(e)||e.status;
export const eventTime=e=>String(e.source||'').split('ERP4:')[0].match(/(?:waktu asli|waktu scan) (\d{4}-\d\d-\d\dT[^ ]+)/)?.[1]||e.at;
export function projectDatabase(db){
 const groups=new Map();for(const e of db.events){if(!groups.has(e.code))groups.set(e.code,[]);groups.get(e.code).push(e);}
 const records=db.records.map(r=>{
  const history=(groups.get(r.code)||[]).slice().sort((a,b)=>eventTime(a).localeCompare(eventTime(b))||a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
  let flow=null,shipmentAt=null,receivedAt=null,cancelledAt=null,typed=false,warehouseAt=null,pickedUpAt=null,marketplace='',carrier='',mBasis='',cBasis='',prefix='',returnHint=false,originalCode='',linkConflict=false,tracking=null,returnCourier='',returnBatch='',returnStartedAt='';
  for(const e of history){const meta=readERPSource(e.source);
   if(meta.marketplace!==undefined){marketplace=meta.marketplace;mBasis=meta.mBasis||(/Impor|Migrasi/.test(e.source||'')?'saved':'manual');}if(meta.carrier!==undefined){carrier=meta.carrier;cBasis=meta.cBasis||'manual';}if(meta.prefix)prefix=meta.prefix;if(meta.returnHint)returnHint=true;
   if(e.action===erpActions.metadata)continue;if(e.action===erpActions.shipmentScan){typed=true;shipmentAt=shipmentAt||eventTime(e);continue;}
   if(e.action===erpActions.returnLink){typed=true;if(meta.originalCode){if(originalCode&&originalCode!==meta.originalCode)linkConflict=true;originalCode=originalCode||meta.originalCode;if(!receivedAt)flow='retur';}continue;}
   if(e.action===erpActions.tracking){typed=true;tracking={status:meta.trackingStatus||'',description:meta.trackingDesc||'',state:meta.trackingState||'unknown',checkedAt:meta.checkedAt||eventTime(e),providerAt:meta.providerAt||''};if(!cancelledAt&&!receivedAt){if(meta.trackingState==='returning')flow='retur';else if(meta.trackingState==='delivered'&&flow!=='retur'&&!originalCode)flow='sampai';}continue;}
   if(e.action===erpActions.gudang){typed=true;warehouseAt=warehouseAt||eventTime(e);continue;}if(e.action===erpActions.pickup){typed=true;pickedUpAt=pickedUpAt||eventTime(e);continue;}
   const k=eventKind(e);if(k){typed=true;if(k==='pengiriman'){shipmentAt=shipmentAt||eventTime(e);continue;}if(k==='retur'&&receivedAt)continue;flow=k;if(k==='retur_diterima'&&!receivedAt){receivedAt=eventTime(e);returnCourier=meta.returnCourier||'';returnBatch=meta.returnBatch||'';returnStartedAt=meta.returnStartedAt||'';}if(k==='batal')cancelledAt=cancelledAt||eventTime(e);}
   else if(['Resi ditambahkan','Status diperbarui'].includes(e.action)){flow=e.status;if(e.status==='sampai')shipmentAt=shipmentAt||eventTime(e);}
  }
  if(!typed&&!shipmentAt&&r.status==='sampai')shipmentAt=r.created;
  const latest=history.reduce((at,e)=>e.at>at?e.at:at,r.updated);
  return {...r,flowStatus:flow||(typed&&(shipmentAt||warehouseAt||pickedUpAt)?'pengiriman':r.status),hasShipment:!!shipmentAt,shipmentAt,receivedAt,cancelledAt,warehouseAt,pickedUpAt,marketplace,carrier,mBasis,cBasis,prefix,returnHint,originalCode,linkConflict,replacedBy:'',linkedShipment:false,tracking,returnCourier,returnBatch,returnStartedAt,updated:latest};
 });
 const byCode=new Map(records.map(r=>[r.code,r])),links=new Map();
 for(const r of records)if(r.originalCode){if(!links.has(r.originalCode))links.set(r.originalCode,[]);links.get(r.originalCode).push(r);r.linkedShipment=!!byCode.get(r.originalCode)?.hasShipment;}
 for(const [code,returns] of links){const old=byCode.get(code),conflict=returns.length>1||returns.some(r=>r.linkConflict||r.originalCode===r.code||byCode.get(r.originalCode)?.originalCode||r.replacedBy);if(old){old.replacedBy=returns.length===1?returns[0].code:'';old.linkConflict=old.linkConflict||conflict;}if(conflict)for(const r of returns)r.linkConflict=true;}
 return {...db,records:records.sort((a,b)=>b.updated.localeCompare(a.updated))};
}
export function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0]||'';
 const delimiter=[';',',','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted||cell==='')quoted=!quoted;else cell+=c;}
  else if(c===delimiter&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('CSV memiliki tanda kutip yang belum ditutup.');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;
}
const header=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function findResiColumn(headers){const names=['nomorresi','noresi','resi','resipengiriman','nomorresipengiriman','nomorpelacakan','trackingnumber','trackingno','shipmenttrackingnumber','airwaybill','awb'];return headers.findIndex(h=>names.includes(header(h)));}
export function previewShipments(table,column,db){
 const existing=new Map(db.records.map(r=>[r.code,r])),seen=new Set(),items=[],invalid=[];let duplicates=0,matched=0,already=0;
 for(let i=1;i<table.length;i++){const raw=String(table[i]?.[column]??'');if(!raw.trim())continue;const code=clean(raw);if(!valid(code)||/^[0-9.]+E[+-][0-9]+$/i.test(code)){invalid.push({row:i+1,value:raw.slice(0,80)});continue;}if(seen.has(code)){duplicates++;continue;}seen.add(code);const old=existing.get(code);if(old?.hasShipment)already++;else if(old)matched++;items.push({code,row:i+1,exists:!!old,hasShipment:!!old?.hasShipment});}
 return {items,invalid,duplicates,matched,already,newCount:items.filter(r=>!r.exists).length};
}
