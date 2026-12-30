import {projectDatabase,actions,isFactAction,wireStatus,clean,valid,eventTime} from './lifecycle.js';
// Public browser connection only. No admin keys; every table request uses the signed-in user's JWT.
export const PROJECT_URL='https://cmdbtfchtxshiwqtmvxa.supabase.co';
const PUBLIC_KEY='sb_publishable_eiN8V_-jC5uzO8N6tjXI-Q_NmhS26Qq';
const AUTH='resitracking-auth-v2';
const RECOVERY='resitracking-password-recovery-v1',RESET_WAIT='resitracking-reset-after-v1';
export const APP_URL='https://radenrohman28-spec.github.io/RESITRACKING/';
const STORE=id=>'resitracking-cloud-v2:'+id;
const empty=()=>({version:1,records:[],events:[]});
const uuid=()=>crypto.randomUUID();
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
const row=r=>({code:r.code,status:r.status,note:r.note||'',created:r.created_at,updated:r.updated_at,_version:r.updated_at});
const eventRow=e=>({id:e.id,code:e.code,status:e.status,action:e.action,source:e.source,at:e.created_at});
const same=(a,b)=>a&&b&&a.status===b.status&&(a.note||'')===(b.note||'');
const message=e=>{
 const s=e?.message||String(e);
 if(e?.code==='42P01'||e?.code==='PGRST205')return 'Tabel ResiTracking belum ditemukan. Pastikan SQL dijalankan di proyek yang benar.';
 if(e?.code==='42501')return 'Akses database ditolak. Periksa aturan RLS dan izin tabel ResiTracking.';
 if(/Invalid login credentials/i.test(s))return 'Email atau kata sandi tidak cocok.';
 if(/Email not confirmed/i.test(s))return 'Email belum dikonfirmasi. Periksa kotak masuk dan spam, lalu masuk kembali.';
 if(e?.code==='over_email_send_rate_limit'||/email.*rate limit/i.test(s))return 'Pengiriman email dari server sedang dibatasi. Email pemulihan belum dapat dikirim; menekan ulang tidak melewati batas ini. Tunggu hingga batas server berakhir atau periksa pengaturan email Supabase.';
 if(e?.status===429||/rate limit|too many/i.test(s))return 'Permintaan sedang dibatasi oleh server. Jangan mencoba berulang; tunggu hingga batas server berakhir.';
 if(['otp_expired','bad_jwt','session_not_found','refresh_token_not_found'].includes(e?.code)||e?.status===401)return 'Tautan pemulihan sudah kedaluwarsa atau tidak berlaku. Minta tautan baru dari menu Lupa kata sandi.';
 if(e?.code==='same_password')return 'Gunakan kata sandi baru yang berbeda dari kata sandi sebelumnya.';
 if(e?.code==='weak_password')return 'Kata sandi belum memenuhi aturan keamanan server. Gunakan kata sandi lebih kuat (minimal 8 karakter).';
 if(/signup.*disabled/i.test(s))return 'Pendaftaran akun dinonaktifkan di proyek Supabase ini.';
 if(/fetch|network|abort|timed out/i.test(s))return 'Belum terhubung ke server. Periksa internet; data antrean tetap disimpan di HP ini.';
 if(/Invalid API key/i.test(s))return 'Koneksi proyek belum cocok. Periksa URL proyek dan kunci publik.';
 return s.slice(0,300);
};
// Recovery tokens stay in this tab only, never in the ordinary login session/outbox.
export function readRecovery(){
 let cached=null;try{cached=JSON.parse(globalThis.sessionStorage?.getItem(RECOVERY)||'null');}catch{}
 const location=globalThis.location;if(!location)return null;
 const hash=new URLSearchParams(location.hash?.replace(/^#/,'')),query=new URLSearchParams(location.search||'');
 const isRecovery=hash.get('type')==='recovery';
 const hasError=hash.has('error')||hash.has('error_code')||query.has('error')||query.has('error_code');
 if(isRecovery||hasError){
  let recovery;
  const expires=Number(hash.get('expires_at'))||Math.floor(Date.now()/1000)+Math.min(Number(hash.get('expires_in'))||3600,86400);
  if(hasError||!hash.get('access_token')||expires<=Date.now()/1000)recovery={error:'Tautan pemulihan sudah kedaluwarsa atau tidak berlaku. Kembali ke Lupa kata sandi untuk meminta tautan baru.'};
  else recovery={token:hash.get('access_token'),expiresAt:expires};
  try{if(recovery.token)sessionStorage.setItem(RECOVERY,JSON.stringify(recovery));else sessionStorage.removeItem(RECOVERY);}catch{}
  // Remove credentials from the address bar before any user interaction.
  try{const safe=new URL(location.href);safe.hash='';for(const key of ['error','error_code','error_description'])safe.searchParams.delete(key);globalThis.history?.replaceState(null,'',safe.pathname+safe.search);}catch{try{location.hash='';}catch{}}
  return recovery;
 }
 if(cached?.token&&Number.isFinite(cached.expiresAt)){if(cached.expiresAt>Date.now()/1000)return cached;try{sessionStorage.removeItem(RECOVERY);}catch{}return {error:'Tautan pemulihan sudah kedaluwarsa. Minta tautan baru.'};}
 return null;
}
export function validateBackup(x){
 if(x?.version!==1||!Array.isArray(x.records)||!Array.isArray(x.events))throw Error('Format cadangan tidak sesuai.');
 const codes=new Set();
 const records=x.records.map(r=>{const code=String(r.code||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9._/-]{3,79}$/.test(code)||!['sampai','retur'].includes(r.status)||codes.has(code)||!Number.isFinite(Date.parse(r.created))||!Number.isFinite(Date.parse(r.updated)))throw Error('Cadangan mengandung resi tidak valid atau ganda.');codes.add(code);return {code,status:r.status,note:String(r.note||'').slice(0,500),created:r.created,updated:r.updated};});
 const events=x.events.map(e=>{const code=String(e.code||'').trim().toUpperCase();if(!codes.has(code)||!['sampai','retur'].includes(e.status)||!Number.isFinite(Date.parse(e.at)))throw Error('Riwayat cadangan tidak valid.');return {id:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.id||'')?e.id:uuid(),code,status:e.status,at:e.at,action:String(e.action||'Diimpor').slice(0,100),source:String(e.source||'Cadangan').slice(0,1000)};});
 return {version:1,records,events};
}
export class CloudStore {
 constructor(){this.recovery=readRecovery();this.resetBusy=false;this.listeners=new Set();this.session=read(AUTH,null);this.state={remote:empty(),queue:[]};this.running=false;this.refreshing=null;this.remoteSig=null;this.ready=false;this.error='';this.storageError=false;this.lastSync=null;this.feedback='';this.view={};this.switchUser(this.session);}
 subscribe=(fn)=>{this.listeners.add(fn);return()=>this.listeners.delete(fn);};
 getSnapshot=()=>this.view;
 emit(){
  const records=new Map(this.state.remote.records.map(r=>[r.code,r])),events=new Map(this.state.remote.events.map(e=>[e.id,e]));
  for(const q of this.state.queue){if(!q.conflict)records.set(q.record.code,q.record);for(const e of q.events||[])if(!q.conflict)events.set(e.id,e);}
  this.view={recovery:this.recovery?{error:this.recovery.error||'',done:!!this.recovery.done}:null,session:this.session,db:projectDatabase({version:1,records:[...records.values()],events:[...events.values()].sort((a,b)=>b.at.localeCompare(a.at))}),pending:this.state.queue.length,conflicts:this.state.queue.filter(q=>q.conflict),syncing:this.running,ready:this.ready,error:this.error,storageError:this.storageError,lastSync:this.lastSync,feedback:this.feedback};
  this.listeners.forEach(fn=>fn());
 }
 persist(){if(!this.session)return;try{localStorage.setItem(STORE(this.session.user.id),JSON.stringify(this.state));this.storageError=false;}catch{this.storageError=true;}}
 switchUser(s){this.session=s?.access_token&&s?.user?.id?s:null;const cached=this.session?read(STORE(this.session.user.id),null):null;this.state=cached?.remote&&Array.isArray(cached.queue)?cached:{remote:empty(),queue:[]};this.ready=false;this.remoteSig=null;this.lastSync=null;this.error='';this.emit();}
 async request(path,{method='GET',body,headers={},token}={}){
  // Only account/data endpoints remain. No provider/Edge-function tracking calls.
  if(typeof path!=='string'||!/^\/(?:auth|rest)\/v1\//.test(path))throw Error('Pengecekan tracking API sudah dihapus; hanya login dan sinkronisasi data tersedia.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{const r=await fetch(PROJECT_URL+path,{method,signal:controller.signal,headers:{apikey:PUBLIC_KEY,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});const text=await r.text();let data=null;try{data=text?JSON.parse(text):null;}catch{throw Error('Server mengirim respons tidak valid.');}if(!r.ok){const e=Error(data?.msg||data?.error_description||data?.message||data?.error||'Server menolak permintaan ('+r.status+').');e.code=data?.code||data?.error_code;e.status=r.status;e.retryAfter=Number(r.headers?.get?.('Retry-After'))||0;throw e;}return data;}finally{clearTimeout(timer);}
 }
 saveSession(s){const session={...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600)};try{localStorage.setItem(AUTH,JSON.stringify(session));}catch{this.storageError=true;}this.session=session;return session;}
 async token(){
  if(!this.session)throw Error('Silakan masuk terlebih dahulu.');
  if(this.session.expires_at>Date.now()/1000+90)return this.session.access_token;
  if(this.refreshing)return this.refreshing;
  const refresh=async()=>{const saved=read(AUTH,null);if(saved?.user?.id===this.session?.user.id&&saved.expires_at>Date.now()/1000+90){this.session=saved;return saved.access_token;}const s=await this.request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:this.session.refresh_token}});return this.saveSession(s).access_token;};
  this.refreshing=(globalThis.navigator?.locks?navigator.locks.request('resitracking-auth-refresh',refresh):refresh()).catch(e=>{if(e.status===400||e.status===401){this.error='Sesi berakhir. Masuk kembali dengan akun yang sama; antrean HP tetap tersimpan.';try{localStorage.removeItem(AUTH);}catch{}this.switchUser(null);}throw e;}).finally(()=>{this.refreshing=null;});return this.refreshing;
 }
 async api(table,query='',options={}){const owner=this.session?.user?.id,generation=this.generation||0;const token=await this.token();if(this.session?.user?.id!==owner||(this.generation||0)!==generation)throw Error('Akun telah berubah.');const result=await this.request('/rest/v1/'+table+(query?'?'+query:''),{...options,token});if(this.session?.user?.id!==owner||(this.generation||0)!==generation)throw Error('Akun telah berubah.');return result;}
 async authenticate(email,password,signup=false){
  try{const s=await this.request(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:{email:email.trim(),password}});
   if(!s?.access_token)return 'Akun didaftarkan. Buka email konfirmasi terlebih dahulu, lalu masuk di aplikasi ini. Jika akun sudah ada, gunakan tab Masuk.';
   this.saveSession(s);this.switchUser(this.session);this.sync();return '';
  }catch(e){throw Error(message(e));}
 }
 resetAvailableAt(){return Number(read(RESET_WAIT,0))||0;}
 async requestPasswordReset(email){
  email=String(email||'').trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Masukkan alamat email akun yang valid.');
  if(this.resetBusy)throw Error('Permintaan pemulihan sedang diproses.');
  const wait=this.resetAvailableAt();if(wait>Date.now())throw Error('Tunggu '+Math.ceil((wait-Date.now())/1000)+' detik sebelum meminta email lagi.');
  const pause=seconds=>{try{localStorage.setItem(RESET_WAIT,JSON.stringify(Date.now()+seconds*1000));}catch{}};
  this.resetBusy=true;try{
   await this.request('/auth/v1/recover?redirect_to='+encodeURIComponent(APP_URL),{method:'POST',body:{email}});pause(60);
   return 'Permintaan diterima server. Jika email ini terdaftar dan pengiriman tersedia, tautan pemulihan akan dikirim. Periksa kotak masuk dan Spam; ini belum memastikan email sudah sampai.';
  }catch(e){if(e.status===429)pause(Math.max(60,e.retryAfter||0));throw Error(message(e));}finally{this.resetBusy=false;}
 }
 async updateRecoveredPassword(password,confirmation){
  if(typeof password!=='string'||password.length<8)throw Error('Kata sandi baru minimal 8 karakter.');
  if(password!==confirmation)throw Error('Konfirmasi kata sandi belum sama.');
  if(!this.recovery?.token||this.recovery.done)throw Error('Buka tautan pemulihan yang dikirim ke email terlebih dahulu.');
  if(this.recovery.expiresAt<=Date.now()/1000)throw Error('Tautan pemulihan sudah kedaluwarsa. Minta tautan baru.');
  const token=this.recovery.token;
  try{const user=await this.request('/auth/v1/user',{method:'PUT',token,body:{password}});
   if(!user?.id)throw Error('Server belum mengonfirmasi perubahan kata sandi.');
   try{sessionStorage.removeItem(RECOVERY);}catch{}
   this.recovery={done:true};this.emit();
  }catch(e){throw Error(message(e));}
 }
 async finishRecovery(){
  try{globalThis.sessionStorage?.removeItem(RECOVERY);localStorage.removeItem(AUTH);}catch{}
  this.generation=(this.generation||0)+1;this.recovery=null;this.switchUser(null);
 }
 async signOut(){if(this.state.queue.length&&!globalThis.confirm('Masih ada data belum terkirim. Antrean tetap ada di HP ini dan hanya dikirim setelah masuk kembali dengan akun yang sama. Tetap keluar?'))return;try{localStorage.removeItem(AUTH);}catch{}this.generation=(this.generation||0)+1;this.switchUser(null);}
 stage(record,event,base){
  if(this.locked)throw Error('Tutup tab ResiTracking lain lalu muat ulang tab ini.');
  if(!this.session||!this.ready)throw Error('Tunggu hingga data server pertama selesai dimuat.');
  if(this.state.queue.some(q=>q.record.code===record.code))throw Error('Resi ini masih dalam antrean. Tunggu tersinkron sebelum mengubahnya lagi.');
  this.state.queue.push({id:event.id,record:{...record},base:base?{...base}:null,events:[{...event}],phase:'record',conflict:false});this.persist();this.emit();this.sync();
 }
 stageFlow(code,kind,source='Scanner / ketikan'){
  code=clean(code);if(!valid(code)||!actions[kind])throw Error('Nomor resi atau jenis scan tidak valid.');
  const old=this.getSnapshot().db.records.find(r=>r.code===code);
  if(kind==='pengiriman'?old?.hasShipment:old?.flowStatus===kind)throw Error(code+' sudah tercatat. Tidak diduplikasi.');
  const at=new Date().toISOString(),record=old?{...old,updated:at}:{code,status:wireStatus(kind),note:'',created:at,updated:at};
  const event={id:uuid(),code,status:wireStatus(kind),at,action:actions[kind],source};
  this.stage(record,event,old||null);
 }
 importShipments(items,source='Impor Excel'){
  if(this.locked)throw Error('Tutup tab ResiTracking lain lalu muat ulang tab ini.');
  if(!this.session||!this.ready)throw Error('Tunggu hingga data server selesai dimuat.');
  const records=new Map(this.getSnapshot().db.records.map(r=>[r.code,r])),queued=new Set(this.state.queue.map(q=>q.record.code));
  const result={added:0,matched:0,already:0,pending:0,invalid:0};
  for(const item of items){const code=clean(item.code);if(!valid(code)){result.invalid++;continue;}if(queued.has(code)){result.pending++;continue;}const old=records.get(code);if(old?.hasShipment){result.already++;continue;}
   const at=new Date().toISOString(),id=uuid(),record=old?{...old}:{code,status:'sampai',note:'',created:at,updated:at};
   const event={id,code,status:'sampai',at,action:actions.pengiriman,source:source.slice(0,200)};
   this.state.queue.push({id,record,base:old?{...old}:null,events:[event],phase:'record',conflict:false});queued.add(code);old?result.matched++:result.added++;
  }
  this.persist();this.emit();this.sync();return result;
 }
 importData(x){
  if(this.locked)throw Error('Tutup tab ResiTracking lain lalu muat ulang tab ini.');
  if(!this.session||!this.ready)throw Error('Tunggu hingga data server selesai dimuat.');const data=validateBackup(x),existing=new Set([...this.state.remote.records.map(r=>r.code),...this.state.queue.map(q=>q.record.code)]);let n=0;
  for(const record of data.records){if(existing.has(record.code))continue;existing.add(record.code);const id=uuid(),at=new Date().toISOString();const history=data.events.filter(e=>e.code===record.code).map(e=>({...e,id:uuid(),source:'Impor · waktu asli '+eventTime(e)+' · '+e.source}));history.push({id,code:record.code,status:record.status,action:'Impor data perangkat / cadangan',source:'Migrasi tanpa menimpa resi yang sudah ada',at});this.state.queue.push({id,record,base:null,events:history,phase:'record',conflict:false});n++;}
  this.feedback=n+' resi masuk antrean unggah. Resi yang sudah ada tidak ditimpa. Data lama di perangkat tidak dihapus.';this.persist();this.emit();this.sync();return n;
 }
 async all(table,order){let result=[];for(let offset=0;;offset+=500){const part=await this.api(table,'select=*&user_id=eq.'+encodeURIComponent(this.session.user.id)+'&order='+order+'&limit=500&offset='+offset);if(!Array.isArray(part))throw Error('Data server tidak valid.');result=result.concat(part);if(part.length<500)return result;}}
 async pull(force=false){
  const user='user_id=eq.'+encodeURIComponent(this.session.user.id);
  const [rs,es]=await Promise.all([this.api('resitracking_records',user+'&select=code,updated_at&order=updated_at.desc,code.asc&limit=1'),this.api('resitracking_events',user+'&select=id,created_at&order=created_at.desc,id.asc&limit=1')]);
  const sig=JSON.stringify([rs,es]);if(force||sig!==this.remoteSig){const [records,events]=await Promise.all([this.all('resitracking_records','updated_at.desc,code.asc'),this.all('resitracking_events','created_at.desc,id.asc')]);this.state.remote={version:1,records:records.map(row),events:events.map(eventRow)};this.remoteSig=sig;}
 }
 async send(q){
  if(q.phase==='confirmed')return;
  const user=this.session.user.id,filter='user_id=eq.'+encodeURIComponent(user)+'&code=eq.'+encodeURIComponent(q.record.code);
  if(q.phase==='record'){
   const factOnly=q.events?.length===1&&isFactAction(q.events[0].action)&&(!q.base||(q.record.note||'')===(q.base.note||''));
   if(factOnly&&q.base){q.phase='events';this.persist();}
   else {
   let result;
   if(!q.base){result=await this.api('resitracking_records','on_conflict=user_id,code',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:{user_id:user,code:q.record.code,status:q.record.status,note:q.record.note||'',created_at:q.record.created}});}
   else{result=await this.api('resitracking_records',filter+'&updated_at=eq.'+encodeURIComponent(q.base._version||q.base.updated),{method:'PATCH',headers:{Prefer:'return=representation'},body:{status:q.record.status,note:q.record.note||'',updated_at:'now'}});}
   if(!result?.length){const remote=await this.api('resitracking_records',filter+'&select=*');const r=remote?.[0];
    // An interrupted request may already have committed. Identical intent is safe to continue.
    if(!r||(!factOnly&&!same(r,q.record))){q.conflict=true;q.server=r?row(r):null;this.feedback=q.record.code+' berubah di HP lain. Pilih data server atau tinjau perubahan Anda; tidak ditimpa otomatis.';this.persist();this.emit();return;}
    q.record=row(r);
   }else q.record=row(result[0]);
   q.phase='events';this.persist();
   }
  }
  if(q.conflict)return;
  // Event UUIDs make retries idempotent. Server time is used for synchronization;
  // original imported timestamps remain in source, never silently discarded.
  for(let i=0;i<q.events.length;i+=100){await this.api('resitracking_events','on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates'},body:q.events.slice(i,i+100).map(e=>({id:e.id,user_id:user,code:e.code,status:e.status,action:e.action,source:isFactAction(e.action)&&!/(?:waktu scan|waktu asli) \d{4}-/.test(e.source||'')?'waktu scan '+e.at+' · '+(e.source||'Aplikasi'):e.source}))});}
  // Keep the optimistic row visible until a successful pull acknowledges the write.
  q.phase='confirmed';this.persist();this.emit();
 }
 async sync(){
  if(this.running||!this.session||this.locked||this.recovery)return;this.running=true;this.error='';this.emit();const generation=this.generation||0;
  try{if(globalThis.navigator?.onLine===false)throw Error('Network offline');let wrote=false;
   for(const q of [...this.state.queue]){if((this.generation||0)!==generation)return;if(!q.conflict){await this.send(q);wrote=true;}}
   if((this.generation||0)!==generation)return;await this.pull(wrote||!this.ready);if((this.generation||0)!==generation)return;
   const remoteEvents=new Set(this.state.remote.events.map(e=>e.id)),remoteCodes=new Set(this.state.remote.records.map(r=>r.code));
   this.state.queue=this.state.queue.filter(q=>q.phase!=='confirmed'||!remoteCodes.has(q.record.code)||!q.events.every(e=>remoteEvents.has(e.id)));
   this.ready=true;this.lastSync=new Date().toISOString();this.persist();
  }catch(e){if((this.generation||0)===generation)this.error=message(e);}finally{this.running=false;this.emit();}
 }
 resolve(id,useLocal){const q=this.state.queue.find(x=>x.id===id);if(!q)return;
  if(useLocal){if(!q.server)throw Error('Data server tidak ditemukan. Muat ulang dahulu.');q.base=q.server;q.conflict=false;q.phase='record';}
  else this.state.queue=this.state.queue.filter(x=>x.id!==id);
  this.feedback=useLocal?'Perubahan Anda dikirim ulang dengan pemeriksaan versi server terbaru.':'Data server dipakai. Konflik tidak menimpa data HP lain.';this.persist();this.emit();this.sync();
 }
 legacy(){try{return validateBackup(read('resitracking-v1',null));}catch{return empty();}}
 start(){
  let stopped=false,release,cleanup=()=>{};
  const activate=()=>{if(stopped)return;const tick=()=>{if(document.visibilityState!=='hidden')this.sync();};const change=e=>{if(e.key===AUTH){const s=read(AUTH,null);if(s?.user?.id!==this.session?.user?.id){this.generation=(this.generation||0)+1;this.switchUser(s);this.sync();}else if(s)this.session=s;}};window.addEventListener('online',tick);document.addEventListener('visibilitychange',tick);window.addEventListener('storage',change);const timer=setInterval(tick,7000);cleanup=()=>{clearInterval(timer);window.removeEventListener('online',tick);document.removeEventListener('visibilitychange',tick);window.removeEventListener('storage',change);};this.error='';this.sync();};
  // A single active writer per browser prevents two tabs from replacing the same local outbox.
  if(globalThis.navigator?.locks){this.locked=true;navigator.locks.request('resitracking-single-writer',{ifAvailable:true},async lock=>{if(stopped)return;if(!lock){this.error='ResiTracking sedang terbuka di tab lain. Tutup tab lain lalu muat ulang halaman ini.';this.emit();return;}this.locked=false;activate();await new Promise(resolve=>{release=resolve;});}).catch(()=>{if(!stopped){this.locked=false;activate();}});}
  else activate();
  return()=>{stopped=true;cleanup();release?.();};
 }
}
