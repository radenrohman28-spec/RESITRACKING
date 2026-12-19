// Camera access stays on-device; no video or photo is uploaded.
const SCRIPT='resitracking-camera-library';
let loading,activeCamera=null;
export function cameraMessage(error){
 const name=error?.name||'',text=String(error?.message||error||'');
 if(name==='NotAllowedError'||name==='PermissionDeniedError'||/permission|notallowed/i.test(text))return 'Izin kamera ditolak. Ketuk ikon pengaturan situs di sebelah alamat browser → Izin → Kamera → Izinkan. Lalu tekan Coba lagi. Jika dibuka dari WhatsApp, buka tautannya di Chrome atau Safari.';
 if(name==='NotFoundError'||name==='DevicesNotFoundError')return 'Kamera tidak ditemukan. Pastikan HP memiliki kamera atau gunakan scanner / ketikan.';
 if(name==='NotReadableError'||name==='TrackStartError'||/could not start video/i.test(text))return 'Kamera sedang digunakan aplikasi lain. Tutup kamera, panggilan video, atau tab pemindai lain, lalu coba lagi.';
 if(name==='OverconstrainedError')return 'Kamera yang dipilih tidak tersedia. Pilih kamera lain atau gunakan pilihan Otomatis.';
 return text||'Kamera belum dapat dibuka. Periksa izin kamera, lalu coba lagi.';
}
export function scanBox(width,height){return {width:Math.max(50,Math.floor(Math.min(width*0.9,600))),height:Math.max(50,Math.floor(Math.min(height*0.55,240)))};}
export function loadCameraLibrary(){
 if(globalThis.Html5Qrcode)return Promise.resolve(globalThis);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{
  document.getElementById(SCRIPT)?.remove();
  const script=document.createElement('script');script.id=SCRIPT;script.src='https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';script.async=true;
  let done=false;const timer=setTimeout(()=>finish(Error('Pemindai kamera terlalu lama dimuat. Periksa internet, lalu Coba lagi.')),20000);
  function finish(error){if(done)return;done=true;clearTimeout(timer);script.onload=script.onerror=null;if(error){script.remove();loading=null;reject(error);}else resolve(globalThis);}
  script.onload=()=>finish(globalThis.Html5Qrcode?null:Error('Pemindai kamera tidak berhasil dimuat. Coba lagi.'));
  script.onerror=()=>finish(Error('Pemindai kamera gagal dimuat. Periksa internet, lalu Coba lagi.'));document.head.appendChild(script);
 });return loading;
}
// Serializes camera stop/start, including close while permission prompt is open.
export class CameraSession{
 constructor({elementId,load=loadCameraLibrary,onResult=()=>{},onState=()=>{},onCameras=()=>{}}){this.previous=activeCamera?activeCamera.close():Promise.resolve();activeCamera=this;this.elementId=elementId;this.load=load;this.onResult=onResult;this.onState=onState;this.onCameras=onCameras;this.closed=false;this.scanner=null;this.started=false;this.stopping=null;this.pending=null;}
 async stop(){if(this.stopping)return this.stopping;this.stopping=(async()=>{const q=this.scanner;if(!q)return;if(this.started){try{await q.stop();}catch{}this.started=false;}try{q.clear();}catch{}this.scanner=null;})();try{await this.stopping;}finally{this.stopping=null;}}
 start(deviceId=''){
  const run=this.run(deviceId);this.pending=run;return run;
 }
 async run(deviceId){
  try{
   await this.previous;if(this.closed)return;
   if(globalThis.isSecureContext===false)throw Error('Kamera hanya bisa dibuka melalui HTTPS. Buka alamat aplikasi GitHub Pages di Chrome atau Safari.');
   if(!globalThis.navigator?.mediaDevices?.getUserMedia)throw Error('Browser ini belum menyediakan akses kamera. Buka aplikasi langsung di Chrome atau Safari, bukan di browser dalam WhatsApp.');
   this.onState('loading','Meminta izin kamera. Pilih Izinkan saat browser bertanya.');
   const lib=await this.load();if(this.closed)return;
   const names=['CODE_128','CODE_39','CODE_93','ITF','EAN_13','EAN_8','UPC_A','UPC_E','CODABAR','QR_CODE','DATA_MATRIX','PDF_417'];
   const formats=names.map(n=>lib.Html5QrcodeSupportedFormats?.[n]).filter(n=>typeof n==='number');
   const q=this.scanner=new lib.Html5Qrcode(this.elementId,{verbose:false,...(formats.length?{formatsToSupport:formats}:{})});
   const config={fps:10,aspectRatio:1.45,disableFlip:false};
   const found=(text,result)=>{if(!this.closed)this.onResult(text,result);};
   try{await q.start(deviceId?{deviceId:{exact:deviceId}}:{facingMode:'environment'},config,found,()=>{});}
   catch(e){if(this.closed){try{q.clear();}catch{}return;}if(!deviceId&&['OverconstrainedError','NotFoundError'].includes(e?.name)){await q.start({facingMode:'user'},config,found,()=>{});}else throw e;}
   this.started=true;if(this.closed){await this.stop();return;}
   this.onState('ready','Kamera aktif. Arahkan satu barcode resi ke tengah bingkai.');
   try{const cameras=await lib.Html5Qrcode.getCameras();if(!this.closed)this.onCameras(cameras||[]);}catch{}
  }catch(e){if(!this.closed)this.onState('error',cameraMessage(e));if(this.scanner&&!this.started)await this.stop();}
 }
 async close(){this.closed=true;if(this.pending)try{await this.pending;}catch{}await this.stop();if(activeCamera===this)activeCamera=null;}
}
