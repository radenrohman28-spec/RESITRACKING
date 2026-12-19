import {clean,valid,labels} from './lifecycle.js';
// One recording path for camera, hardware scanner and typed Enter.
// A decoded barcode is NOT a successful save until the store accepts it.
export function recordScan(engine,raw,status,source='Scanner / ketikan'){
 const code=clean(raw),result={code,status,at:Date.now()};
 if(!valid(code)||!labels[status])return {...result,kind:'error',text:'Nomor resi harus 4–80 karakter: huruf, angka, titik, garis, atau garis miring.'};
 const snapshot=engine.getSnapshot();
 if(!snapshot.session)return {...result,kind:'error',text:'Belum dicatat. Masuk ke akun aplikasi terlebih dahulu.'};
 if(!snapshot.ready||engine.locked)return {...result,kind:'error',text:snapshot.error||'Belum dicatat. Tunggu data awal selesai dimuat, lalu scan ulang.'};
 const old=snapshot.db.records.find(r=>r.code===code);
 if(status==='pengiriman'?old?.hasShipment:old?.flowStatus===status)return {...result,kind:'duplicate',text:'Double scan: '+code+' sudah tercatat sebagai '+labels[status]+'. Data tidak ditambah lagi.'};
 try{
  engine.stageFlow(code,status,source);
  const after=engine.getSnapshot(),record=after.db.records.find(r=>r.code===code);
  if(!record||(status==='pengiriman'?!record.hasShipment:record.flowStatus!==status))return {...result,kind:'error',text:'Pencatatan belum dapat dipastikan. Periksa Data dan antrean sebelum scan ulang.'};
  if(after.storageError)return {...result,kind:'warning',text:code+' hanya tercatat di memori sesi ini; penyimpanan HP gagal. Jangan tutup halaman. Periksa sinkronisasi atau cadangkan data.'};
  return {...result,kind:'success',text:code+' dicatat di HP · '+labels[status]+'. Menunggu konfirmasi sinkronisasi cloud.'};
 }catch(error){return {...result,kind:'error',text:'Belum dicatat. '+(error?.message||'Pencatatan gagal. Silakan scan ulang.')};}
}
// Suppress continuous camera frames, not intentional rescans. Failed saves can retry.
export class ScanGate{
 constructor(){this.reset();}
 reset(){this.key=null;this.lastSeen=0;this.lastEmit=0;this.failed=false;}
 accept(key,now=Date.now()){
  const gap=now-this.lastSeen,same=key===this.key;this.lastSeen=now;
  if(same&&gap<1100&&!(this.failed&&now-this.lastEmit>=2200))return false;
  this.key=key;this.lastEmit=now;this.failed=false;return true;
 }
 outcome(kind){this.failed=kind==='error';}
}
