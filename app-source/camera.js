// Camera access stays on-device; no video or photo is uploaded.
const SCRIPT='resitracking-camera-library';
let loading,activeCamera=null;
export function cameraMessage(error){
 const name=error?.name||'',text=String(error?.message||error||'');
 if(name==='NotAllowedError'||name==='PermissionDeniedError'||/permission|notallowed/i.test(text))return 'Izin kamera ditolak. Ketuk ikon pengaturan situs di sebelah alamat browser → Izin → Kamera → Izinkan. Lalu tekan Coba lagi. Jika dibuka dari WhatsApp, buka tautannya di Chrome atau Safari.';
 if(name==='NotFoundError'||name==='DevicesNotFoundError')return 'Kamera tidak ditemukan. Pastikan HP memiliki kamera atau gunakan scanner / ketikan.';
 if(name==='NotReadableError'||name==='TrackStartError'||/could not start video/i.test(text))return 'Kamera sedang digunakan aplikasi lain. Tutup kamera, panggilan video, atau tab pemindai lain, lalu coba lagi.';
 if(name==='OverconstrainedError')return 'Kamera yang dipilih tidak tersedia. Pilih kamera lain atau gunakan pilihan Otomatis.';
 if(name==='PlaybackError')return 'Tampilan kamera belum berjalan. Ketuk Coba lagi. Gunakan Chrome/Safari langsung dan tutup kamera aplikasi lain.';
 if(name==='SecurityError')return 'Akses kamera dibatasi browser. Buka tautan aplikasi langsung di Chrome/Safari, bukan di dalam aplikasi lain.';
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
 constructor({elementId,load=loadCameraLibrary,onResult=()=>{},onState=()=>{},onCameras=()=>{}}){this.previous=activeCamera?activeCamera.close():Promise.resolve();activeCamera=this;this.elementId=elementId;this.load=load;this.onResult=onResult;this.onState=onState;this.onCameras=onCameras;this.closed=false;this.scanner=null;this.started=false;this.stopping=null;this.pending=null;this.native=null;this.cancelled=new Promise(resolve=>{this.cancelStart=resolve;});}
 async stop(){if(this.stopping)return this.stopping;this.stopping=(async()=>{const native=this.native;this.native=null;if(native){clearTimeout(native.timer);stopStream(native.stream);if(native.video){try{native.video.pause();}catch{}native.video.srcObject=null;native.video.remove();}}const q=this.scanner;if(!q)return;if(this.started){try{await q.stop();}catch{}this.started=false;}try{q.clear();}catch{}this.scanner=null;})();try{await this.stopping;}finally{this.stopping=null;}}
 start(deviceId='',options={}){
  const run=this.run(deviceId,options);this.pending=run;return run;
 }
 async run(deviceId,options={}){
  let watchdog;try{
   await this.previous;if(this.closed)return;
   if(globalThis.isSecureContext===false)throw Error('Kamera hanya bisa dibuka melalui HTTPS. Buka alamat aplikasi GitHub Pages di Chrome atau Safari.');
   if(!globalThis.navigator?.mediaDevices?.getUserMedia)throw Error('Browser ini belum menyediakan akses kamera. Buka aplikasi langsung di Chrome atau Safari, bukan di browser dalam WhatsApp.');
   this.onState('loading','Membuka kamera. Pilih Izinkan saat browser bertanya.');
   watchdog=setTimeout(()=>{if(!this.closed)this.onState('waiting','Masih menunggu izin kamera atau pemindai. Periksa pertanyaan izin browser; Anda dapat menutup lalu mencoba lagi.');},12000);
   const detector=options.compatibility?null:await nativeDetector();if(this.closed)return;
   if(detector){await this.runNative(deviceId,detector,()=>clearTimeout(watchdog));return;}
   this.onState('loading','Menyiapkan pemindai kompatibel. Memerlukan internet; pilih Izinkan saat kamera diminta.');
   const lib=await this.load();if(this.closed)return;
   const names=['CODE_128','CODE_39','CODE_93','ITF','EAN_13','EAN_8','UPC_A','UPC_E','CODABAR','QR_CODE','DATA_MATRIX','PDF_417'];
   const formats=names.map(n=>lib.Html5QrcodeSupportedFormats?.[n]).filter(n=>typeof n==='number');
   const q=this.scanner=new lib.Html5Qrcode(this.elementId,{verbose:false,...(formats.length?{formatsToSupport:formats}:{})});
   const config={fps:10,aspectRatio:1.45,disableFlip:false};
   const found=(text,result)=>{if(!this.closed)this.onResult(text,result);};
   try{await q.start(deviceId?{deviceId:{exact:deviceId}}:{facingMode:'environment'},config,found,()=>{});}
   catch(e){if(this.closed){try{q.clear();}catch{}return;}if(!deviceId&&['OverconstrainedError','NotFoundError'].includes(e?.name)){await q.start({facingMode:'user'},config,found,()=>{});}else throw e;}
   this.started=true;if(this.closed){await this.stop();return;}
   clearTimeout(watchdog);this.onState('ready','Kamera aktif. Arahkan satu barcode resi ke tengah bingkai.');
   try{const cameras=await lib.Html5Qrcode.getCameras();if(!this.closed)this.onCameras(cameras||[]);}catch{}
  }catch(e){if(!this.closed)this.onState('error',cameraMessage(e));if(this.native||(this.scanner&&!this.started))await this.stop();}finally{clearTimeout(watchdog);}
 }
 async runNative(deviceId,detector,onReady){
   const native=this.native={stream:null,video:null,timer:null,failures:0};
   const acquire=constraints=>{
    const request=navigator.mediaDevices.getUserMedia({audio:false,video:constraints});
    request.then(stream=>{if(this.closed)stopStream(stream);},()=>{});
    return Promise.race([request,this.cancelled]);
   };
   let stream;
   try{stream=await acquire(deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}});}
   catch(error){if(this.closed)return;if(!deviceId&&['OverconstrainedError','NotFoundError'].includes(error?.name))stream=await acquire({facingMode:{ideal:'user'}});else throw error;}
   if(!stream||this.closed){stopStream(stream);return;}native.stream=stream;
   const host=document.getElementById(this.elementId);if(!host)throw Error('Area kamera belum tersedia. Tutup kamera lalu buka lagi.');
   const video=native.video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;video.setAttribute('playsinline','');video.setAttribute('muted','');video.setAttribute('autoplay','');video.srcObject=stream;host.appendChild(video);
   let timer;try{await Promise.race([video.play(),this.cancelled,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('Video belum berjalan'),{name:'PlaybackError'})),12000);})]);}finally{clearTimeout(timer);}
   if(this.closed){await this.stop();return;}onReady();this.onState('ready','Kamera HP aktif. Sejajarkan barcode dengan garis merah.');
   const read=async()=>{
    if(this.closed||this.native!==native)return;
    if(!document.hidden&&video.readyState>=2){
     try{const found=await detector.detect(video);native.failures=0;for(const result of found){if(this.closed||this.native!==native)break;if(result.rawValue)this.onResult(result.rawValue,result);}}
     catch{native.failures++;if(native.failures>=5){this.onState('error','Pemindai bawaan HP tidak dapat membaca gambar. Pilih Gunakan pemindai kompatibel.');await this.stop();return;}}
    }
    if(!this.closed&&this.native===native)native.timer=setTimeout(read,160);
   };native.timer=setTimeout(read,0);
   try{const cameras=await navigator.mediaDevices.enumerateDevices?.();if(!this.closed)this.onCameras((cameras||[]).filter(c=>c.kind==='videoinput').map(c=>({id:c.deviceId,label:c.label})));}catch{}
 }
 async close(){this.closed=true;this.cancelStart?.(null);if(this.pending)try{await this.pending;}catch{}await this.stop();if(activeCamera===this)activeCamera=null;}
}

function stopStream(stream){for(const track of stream?.getTracks?.()||[])try{track.stop();}catch{}}
// Prefer the phone's built-in decoder when it supports shipping barcode formats.
// Browsers without it (including many iPhones) keep the pinned compatible decoder.
export async function nativeDetector(){
 const Detector=globalThis.BarcodeDetector;if(!Detector)return null;
 let timer;try{
  const supported=typeof Detector.getSupportedFormats==='function'?await Promise.race([Detector.getSupportedFormats(),new Promise(resolve=>{timer=setTimeout(()=>resolve([]),1500);})]):['code_128','code_39','itf','qr_code'];
  const formats=['code_128','code_39','code_93','itf','ean_13','ean_8','upc_a','upc_e','codabar','qr_code','data_matrix','pdf417'].filter(f=>supported.includes(f));
  if(!formats.includes('code_128'))return null;return new Detector({formats});
 }catch{return null;}finally{clearTimeout(timer);}
}
export function prepareCamera(){nativeDetector().then(detector=>{if(!detector)loadCameraLibrary().catch(()=>{});}).catch(()=>{});}
