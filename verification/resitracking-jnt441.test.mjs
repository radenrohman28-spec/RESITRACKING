import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
await import('./resitracking-cloud.test.mjs');
const file=f=>readFile('/workspace/sitekit/resitracking/src/'+f,'utf8'),uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const lifeURL=uri(await file('lifecycle.js')),life=await import(lifeURL);
const scanURL=uri((await file('scan.js')).replace("'./lifecycle.js'",JSON.stringify(lifeURL)));
const erpURL=uri((await file('erp.js')).replace("'./lifecycle.js'",JSON.stringify(lifeURL)).replace("'./scan.js'",JSON.stringify(scanURL)));
const erp=await import(erpURL),workflow=await import(uri((await file('workflow.js')).replace("'./lifecycle.js'",JSON.stringify(lifeURL)).replace("'./erp.js'",JSON.stringify(erpURL))));
const {CloudStore,validateBackup}=await import(uri((await file('cloud.js')).replace("'./lifecycle.js'",JSON.stringify(lifeURL))));
const idle=async s=>{for(let i=0;i<1000&&s.running;i++)await new Promise(r=>setTimeout(r,2));assert(!s.running);};
const store=new CloudStore();await store.sync();const db=()=>store.getSnapshot().db,find=code=>db().records.find(r=>r.code===code);
const base=erp.todayScans(db(),new Date(),'TikTok Shop').length;
for(const code of ['  jy441001  ','JX441001']){
 const out=erp.recordAutoERP(store,code,'pengiriman','Kamera');assert.equal(out.kind,'success');assert.equal(out.attribution.marketplace,'TikTok Shop');assert.equal(out.attribution.carrier,'J&T Express');await idle(store);
 const saved=find(code.trim().toUpperCase());assert.equal(saved.marketplace,'TikTok Shop');assert.equal(saved.mBasis,'prefix');assert.equal(saved.cBasis,'prefix');assert.equal(erp.bucket(saved),'pending');assert(!saved.receivedAt);
}
assert.equal(erp.todayScans(db(),new Date(),'TikTok Shop').length,base+2);
const count=db().records.length,total=erp.todayScans(db()).length,events=db().events.length;
assert.equal(erp.recordAutoERP(store,'JY441001','pengiriman').kind,'duplicate');assert.equal(store.state.queue.length,0);assert.equal(db().events.length,events);assert.equal(erp.todayScans(db()).length,total);assert.equal(db().records.length,count);
assert.equal(erp.recordAutoERP(store,'JY441001','gudang').kind,'success');await idle(store);assert.equal(erp.bucket(find('JY441001')),'ready');assert.equal(erp.todayScans(db()).length,total);
console.log('PASS normalized JY/JX → J&T/TikTok shop routing, true daily marketplace counts, same-status duplicate no-op and unchanged warehouse workflow');
// The saved carrier wins over a conflicting prefix, and saved marketplace/corrections win over shop defaults.
assert.equal(erp.resolveAttribution({records:[{code:'OTHER441',carrier:'J&T Express',marketplace:'',mBasis:'unknown',cBasis:'manual'}]},'OTHER441').marketplace,'TikTok Shop');
assert.equal(erp.resolveAttribution({records:[{code:'JYOTHER44',carrier:'JNE',marketplace:'',mBasis:'unknown',cBasis:'manual'}]},'JYOTHER44').marketplace,'');
assert.equal(erp.resolveAttribution({records:[{code:'JYSHOPEE44',carrier:'J&T Express',marketplace:'Shopee',mBasis:'saved',cBasis:'manual'}]},'JYSHOPEE44').marketplace,'Shopee');
assert.equal(erp.resolveAttribution({records:[{code:'JYUNKNOWN44',carrier:'J&T Express',marketplace:'',mBasis:'manual',cBasis:'manual'}]},'JYUNKNOWN44').marketplace,'');
for(const name of ['J&T','J&T Express','JNT','JNT EXPRESS'])assert(erp.isJNT(name));for(const name of ['J&T Cargo','JNE','','not jnt'])assert(!erp.isJNT(name));
assert.equal(erp.prefixHint('SPXID44101').marketplace,'Shopee');assert.equal(erp.prefixHint('ID44101').marketplace,'Shopee');assert.equal(erp.prefixHint('OTHER44101').marketplace,'');
erp.correctAttribution(store,'JY441001','Lazada','J&T Express');await idle(store);const mark=db().events.length;
assert.equal(erp.recordAutoERP(store,'JY441001','pengiriman').attribution.marketplace,'Lazada');assert.equal(db().events.length,mark);assert.equal(find('JY441001').marketplace,'Lazada');
console.log('PASS confirmed J&T without recognizable prefix defaults to TikTok; saved/imported marketplace, explicit unknown and alternate carrier take priority; Shopee rules unchanged');
// Legacy unknown J&T may be updated on explicit re-scan without inventing an intake/receipt fact.
const originalAt=new Date(Date.now()-3000).toISOString();
store.stage({code:'JYLEGACY441',status:'retur',note:'jangan hapus',created:originalAt,updated:originalAt},{id:crypto.randomUUID(),code:'JYLEGACY441',status:'retur',at:originalAt,action:life.actions.retur_diterima,source:erp.sourceFor('Kamera','','J&T Express',{mBasis:'unknown',cBasis:'prefix'})},null);await idle(store);
const received=find('JYLEGACY441').receivedAt,beforeRecords=db().records.length,beforeDaily=erp.todayScans(db()).length;
assert.equal(find('JYLEGACY441').marketplace,'');const out=erp.recordAutoERP(store,'JYLEGACY441','retur_diterima');assert.equal(out.kind,'duplicate');assert.equal(find('JYLEGACY441').marketplace,'TikTok Shop');assert.equal(find('JYLEGACY441').receivedAt,received);assert.equal(find('JYLEGACY441').note,'jangan hapus');assert.equal(db().records.length,beforeRecords);assert.equal(erp.todayScans(db()).length,beforeDaily);await idle(store);
const once=db().events.length;assert.equal(erp.recordAutoERP(store,'JYLEGACY441','retur_diterima').kind,'duplicate');assert.equal(db().events.length,once);assert.equal(store.state.queue.length,0);
console.log('PASS old unclassified J&T re-scan applies only metadata once, keeps duplicate result/audio and all history/status/receipt/count facts');
const csv=workflow.csvPreview('nomor_resi\nJYCSV441\nSPXIDCSV441\nJYCSV441','pengiriman');
const kinds=[];for(const row of csv.rows){kinds.push(workflow.executeCSVRow(store,row,'pengiriman',{autoDetect:true}).kind);await idle(store);}assert.deepEqual(kinds,['success','success','duplicate']);assert.equal(find('JYCSV441').marketplace,'TikTok Shop');assert.equal(find('SPXIDCSV441').marketplace,'Shopee');
const second=new CloudStore();await second.sync();assert.equal(second.getSnapshot().db.records.find(r=>r.code==='JYLEGACY441').marketplace,'TikTok Shop');assert.equal(second.getSnapshot().db.records.find(r=>r.code==='JY441001').marketplace,'Lazada');
const restored=life.projectDatabase(validateBackup(JSON.parse(JSON.stringify(db()))));assert.equal(restored.records.find(r=>r.code==='JYCSV441').marketplace,'TikTok Shop');assert.equal(restored.records.find(r=>r.code==='JYLEGACY441').receivedAt,received);
const app=await file('App.jsx');assert(app.includes('J&T / JY / JX → TikTok Shop'));assert(app.includes('ResiTrack ERP v4.4.1'));assert(!app.includes('Tes bunyi'));assert(!app.includes('Bunyi aktif'));
console.log('PASS CSV routes each resi using same shop policy; server/second-device and backup retain routing/corrections; scanner sound controls remain hidden');
console.log('v4.4.1 J&T/TikTok simulations passed. This is an owner-configured rule, not official marketplace verification. No live login, physical camera/audio, Binderbyte API or data migration was performed.');
