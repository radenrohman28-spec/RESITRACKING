// Conservative Binderbyte normalization. Never infer physical warehouse receipt from courier delivery.
export const courierCodes={'J&T Express':'jnt','Shopee Express':'spx','SiCepat':'sicepat','JNE':'jne','Anteraja':'anteraja'};
export function trackingState(value){const status=String(value||'').trim().toUpperCase().replace(/[ -]+/g,'_');
 if(['RETURN','RETURNED','RETURN_TO_SENDER','RETURN_IN_TRANSIT','RETURNED_TO_SENDER','RETURN_TO_SELLER','DIKEMBALIKAN_KE_PENJUAL','DIKEMBALIKAN_KE_PENGIRIM','RTS'].includes(status))return 'returning';
 if(['DELIVERED'].includes(status))return 'delivered';
 if(['ON_PROCESS','ON_TRANSIT','IN_TRANSIT','PICKED_UP','OUT_FOR_DELIVERY'].includes(status))return 'transit';return 'unknown';}
export function trackingEligible(r){return !r.replacedBy&&!r.linkConflict&&!r.receivedAt&&!r.cancelledAt&&(r.flowStatus==='retur'||(!!r.pickedUpAt&&!['sampai','batal','retur_diterima'].includes(r.flowStatus)));}
export function trackingCandidates(db,now=Date.now()){return db.records.filter(r=>trackingEligible(r)&&(!r.tracking?.checkedAt||now-Date.parse(r.tracking.checkedAt)>=6*3600000));}
export function trackingEventMeta(data,now=new Date().toISOString()){
 if(!data?.summary||typeof data.summary.status!=='string')throw Error('Respons tracking tidak valid.');
 return {trackingState:trackingState(data.summary.status),trackingStatus:data.summary.status.slice(0,100),trackingDesc:String(data.history?.[0]?.desc||'').slice(0,250),checkedAt:now,providerAt:String(data.history?.[0]?.date||data.summary.date||'').slice(0,60)};
}
