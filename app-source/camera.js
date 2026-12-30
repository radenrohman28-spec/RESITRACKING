// On-device preview first. Barcode decoding never owns or reopens the camera.
let loading=null,activeCamera=null;
const DECODERS=['https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js','https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'];
export function cameraMessage(error){
 const name=error?.name||'',text=String(error?.message||error||'');
 if(name==='NotAllowedError'||name==='PermissionDeniedError'||/permission|notallowed/i.test(text))return 'Izin kamera belum diberikan. Izinkan Kamera untuk situs ini, lalu ketuk Coba lagi.';
 if(name==='NotFoundError'||name==='DevicesNotFoundError')return 'Kamera tidak ditemukan. Gunakan scanner atau ketik resi.';
 if(name==='NotReadableError'||name==='TrackStartError')return 'Kamera sedang digunakan aplikasi lain. Tutup kamera atau tab pemindai lain, lalu Coba lagi.';
 if(name==='OverconstrainedError')return 'Kamera yang diminta belum tersedia. Ketuk Coba lagi.';
 return text||'Kamera belum dapat dibuka. Ketuk Coba lagi.';
}
export function scanBox(width,height){return {width:Math.max(50,Math.floor(Math.min(width*.9,600))),height:Math.max(50,Math.floor(Math.min(height*.55,240)))};}
export function loadBarcodeDecoder(){
 if(globalThis.ZXing?.MultiFormatReader)return Promise.resolve(globalThis.ZXing);
 if(loading)return loading;
 loading=(async()=>{
  for(const url of DECODERS){try{return await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=url;script.async=true;let done=false;
   const finish=error=>{if(done)return;done=true;clearTimeout(timer);script.onload=script.onerror=null;if(error){script.remove();reject(error);}else resolve(globalThis.ZXing);};
   const timer=setTimeout(()=>finish(Error('Pemindai belum selesai dimuat.')),8000);
   script.onload=()=>finish(globalThis.ZXing?.MultiFormatReader?null:Error('Pemindai belum tersedia.'));
   script.onerror=()=>finish(Error('Pemindai belum dapat dimuat.'));document.head.appendChild(script);
  });}catch{}}
  throw Error('Kamera sudah terbuka, tetapi pemindai belum termuat. Periksa internet lalu ketuk Coba pemindai lagi.');
 })().catch(error=>{loading=null;throw error;});return loading;
}
// Kept as a loader alias for code importing the old helper, not a second camera owner.
export const loadCameraLibrary=loadBarcodeDecoder;
export async function nativeDetector(){
 const Detector=globalThis.BarcodeDetector;if(!Detector)return null;let timer;
 try{const supported=typeof Detector.getSupportedFormats==='function'?await Promise.race([Detector.getSupportedFormats(),new Promise(resolve=>{timer=setTimeout(()=>resolve([]),800);})]):['code_128','code_39','itf','qr_code'];
 const formats=['code_128','code_39','code_93','itf','ean_13','ean_8','upc_a','upc_e','codabar','qr_code','data_matrix','pdf417'].filter(f=>supported.includes(f));
 return formats.includes('code_128')?new Detector({formats}):null;}catch{return null;}finally{clearTimeout(timer);}
}
export function prepareCamera(){if(!globalThis.BarcodeDetector)loadBarcodeDecoder().catch(()=>{});}
function stopStream(stream){for(const track of stream?.getTracks?.()||[])try{track.stop();}catch{}}
export class CameraSession{
 constructor({elementId,load=loadBarcodeDecoder,onResult=()=>{},onState=()=>{},onCameras=()=>{}}){
  this.previous=activeCamera?activeCamera.close():Promise.resolve();activeCamera=this;
  Object.assign(this,{elementId,load,onResult,onState,onCameras,closed:false,native:null,options:{},decoderTask:null});
  this.cancelled=new Promise(resolve=>{this.cancelStart=resolve;});
 }
 emit(state,text){if(!this.closed)this.onState(state,text);}
 start(deviceId='',options={}){this.options=options;return this.run(deviceId);}
 async acquire(constraints){const request=navigator.mediaDevices.getUserMedia({audio:false,video:constraints});request.then(stream=>{if(this.closed)stopStream(stream);},()=>{});return Promise.race([request,this.cancelled]);}
 async run(deviceId){
  let watchdog;try{
   await this.previous;if(this.closed)return;
   if(globalThis.isSecureContext===false)throw Error('Kamera memerlukan HTTPS. Buka alamat aplikasi di Chrome atau Safari.');
   if(!globalThis.navigator?.mediaDevices?.getUserMedia)throw Error('Buka aplikasi langsung di Chrome atau Safari untuk memakai kamera.');
   this.emit('loading','Membuka kamera… Pilih Izinkan bila diminta.');
   watchdog=setTimeout(()=>this.emit('waiting','Menunggu izin kamera dari browser…'),10000);
   // Start capture before waiting for native feature detection or decoder downloads.
   let stream;try{stream=await this.acquire(deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}});}
   catch(error){if(this.closed)return;if(!deviceId&&['OverconstrainedError','NotFoundError'].includes(error?.name))stream=await this.acquire({facingMode:{ideal:'user'}});else throw error;}
   clearTimeout(watchdog);if(!stream||this.closed){stopStream(stream);return;}
   const native=this.native={stream,video:null,timer:null,reader:null,canvas:null,cleanups:[]};
   const host=document.getElementById(this.elementId);if(!host)throw Error('Area kamera belum siap. Tutup lalu buka kamera.');
   const video=native.video=document.createElement('video');
   video.muted=true;video.defaultMuted=true;video.autoplay=true;video.playsInline=true;
   for(const name of ['playsinline','webkit-playsinline','muted','autoplay'])video.setAttribute(name,'');
   video.setAttribute('aria-label','Pratinjau kamera pemindai resi');host.appendChild(video);video.srcObject=stream;
   const replay=()=>{if(!this.closed&&this.native===native&&video.paused)try{Promise.resolve(video.play()).catch(()=>{});}catch{}};
   for(const event of ['loadedmetadata','canplay']){video.addEventListener?.(event,replay);native.cleanups.push(()=>video.removeEventListener?.(event,replay));}
   await this.activate();
   try{const devices=await navigator.mediaDevices.enumerateDevices?.();if(!this.closed)this.onCameras((devices||[]).filter(d=>d.kind==='videoinput').map(d=>({id:d.deviceId,label:d.label})));}catch{}
  }catch(error){if(!this.closed)this.emit('error',cameraMessage(error));await this.stop();}finally{clearTimeout(watchdog);}
 }
 async firstFrame(native,timeout=4500){
  const video=native.video;let timer;const started=Date.now();
  try{return await Promise.race([this.cancelled,new Promise(resolve=>{const check=()=>{
   if(this.closed||this.native!==native)return resolve(false);
   if(video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0)return resolve(true);
   if(Date.now()-started>=timeout)return resolve(false);timer=setTimeout(check,60);
  };check();})]);}finally{clearTimeout(timer);}
 }
 async activate(){
  const native=this.native;if(!native||this.closed)return;
  // play() is called synchronously when this method is invoked from a real tap.
  let playback;try{playback=Promise.resolve(native.video.play());playback.catch(()=>{});}catch{this.emit('blocked','Ketuk Aktifkan kamera untuk menampilkan gambar.');return;}
  this.emit('loading','Menampilkan kamera…');
  let timer;try{await Promise.race([playback,this.cancelled,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('playback timeout')),4500);})]);}
  catch{if(!this.closed)this.emit('blocked','Ketuk Aktifkan kamera. Tidak perlu memuat ulang halaman.');return;}finally{clearTimeout(timer);}
  if(this.closed)return;
  let ready=await this.firstFrame(native);
  // One automatic reattach/replay repairs a stalled iOS preview without another camera request.
  if(!ready&&!this.closed){native.video.srcObject=null;native.video.srcObject=native.stream;try{Promise.resolve(native.video.play()).catch(()=>{});}catch{}ready=await this.firstFrame(native);}
  if(!ready||this.closed){if(!this.closed)this.emit('blocked','Gambar belum berjalan. Ketuk Aktifkan kamera, tanpa refresh halaman.');return;}
  this.emit('preview','Kamera terbuka · menyiapkan pembaca barcode…');
  this.startDecoder();
 }
 startDecoder(){if(this.closed||!this.native||this.decoderTask)return this.decoderTask;this.decoderTask=this.decodeLoop().finally(()=>{this.decoderTask=null;});return this.decoderTask;}
 async decodeLoop(){
  const native=this.native;if(!native||this.closed)return;let detector=null,reader=null,failures=0;
  try{
   if(!this.options.compatibility)detector=await Promise.race([nativeDetector(),this.cancelled]);
   if(this.closed||this.native!==native)return;
   if(!detector)reader=await this.compatibleReader(native);
   if(this.closed||this.native!==native)return;
   this.emit('ready','Kamera aktif');
   const read=async()=>{
    if(this.closed||this.native!==native)return;
    const video=native.video;
    if(!document.hidden&&video.readyState>=2&&video.videoWidth>0){
     try{
      let results;
      if(detector)results=await detector.detect(video);
      else{const canvas=native.canvas||(native.canvas=document.createElement('canvas')),width=Math.min(video.videoWidth,1280),height=Math.round(width*video.videoHeight/video.videoWidth);canvas.width=width;canvas.height=height;
       const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(video,0,0,width,height);const pixels=context.getImageData(0,0,width,height).data,luma=new Uint8ClampedArray(width*height);
       for(let i=0,j=0;i<luma.length;i++,j+=4)luma[i]=(306*pixels[j]+601*pixels[j+1]+117*pixels[j+2])>>10;
       const lib=native.lib,result=reader.decodeWithState(new lib.BinaryBitmap(new lib.HybridBinarizer(new lib.RGBLuminanceSource(luma,width,height))));results=result?[{rawValue:result.getText()}]:[];
      }
      failures=0;for(const result of results||[])if(!this.closed&&this.native===native&&result.rawValue)this.onResult(result.rawValue,result);
     }catch(error){
      // ZXing uses these exceptions for ordinary frames without a readable barcode.
      if(detector&&++failures>=4){detector=null;this.emit('preview','Kamera tetap aktif · menyesuaikan pemindai…');try{reader=await this.compatibleReader(native);if(this.closed)return;this.emit('ready','Kamera aktif');}catch(e){this.emit('decoder-error',e.message);return;}}
      else if(!detector&&!['NotFoundException','ChecksumException','FormatException'].some(name=>(typeof native.lib?.[name]==='function'&&error instanceof native.lib[name])||error?.name===name)){this.emit('decoder-error','Pemindai belum berhasil. Ketuk Coba pemindai lagi.');return;}
     }
    }
    if(!this.closed&&this.native===native)native.timer=setTimeout(read,detector?140:240);
   };native.timer=setTimeout(read,0);
  }catch(error){if(!this.closed)this.emit('decoder-error',error.message||'Pemindai belum termuat. Ketuk Coba pemindai lagi.');}
 }
 async compatibleReader(native){
  const lib=await Promise.race([this.load(),this.cancelled]);if(!lib||this.closed||this.native!==native)return null;
  const hints=new Map(),formats=['CODE_128','CODE_39','CODE_93','ITF','EAN_13','EAN_8','UPC_A','UPC_E','CODABAR','QR_CODE','DATA_MATRIX','PDF_417'].map(k=>lib.BarcodeFormat[k]).filter(v=>v!==undefined);
  hints.set(lib.DecodeHintType.POSSIBLE_FORMATS,formats);hints.set(lib.DecodeHintType.TRY_HARDER,true);
  const reader=new lib.MultiFormatReader();reader.setHints(hints);native.lib=lib;native.reader=reader;return reader;
 }
 async stop(){const native=this.native;this.native=null;if(!native)return;clearTimeout(native.timer);for(const remove of native.cleanups||[])remove();stopStream(native.stream);try{native.reader?.reset();native.video?.pause();}catch{}if(native.video){native.video.srcObject=null;native.video.remove();}}
 async close(){if(this.closed)return;this.closed=true;this.cancelStart(null);await this.stop();if(activeCamera===this)activeCamera=null;}
}
