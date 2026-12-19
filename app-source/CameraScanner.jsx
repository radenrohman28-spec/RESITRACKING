import React,{useEffect,useRef,useState} from 'react';
import {X,RefreshCw} from 'lucide-react';
import {CameraSession} from './camera';
import {ScanGate} from './scan';
import {clean,labels} from './lifecycle';
const button='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700';
export default function CameraScanner({status,onBarcode,onClose,feedback}){
 const [state,setState]=useState('loading'),[message,setMessage]=useState('Menyiapkan pemindai…'),[devices,setDevices]=useState([]),[device,setDevice]=useState(''),[attempt,setAttempt]=useState(0);
 const callback=useRef(onBarcode),closeCallback=useRef(onClose),gate=useRef(new ScanGate()),statusRef=useRef(status),closing=useRef(Promise.resolve());callback.current=onBarcode;closeCallback.current=onClose;statusRef.current=status;
 useEffect(()=>{gate.current.reset();},[status]);
 useEffect(()=>{
  let active=true;setState('loading');setMessage('Meminta izin dan membuka kamera…');
  const camera=new CameraSession({elementId:'camera-reader',onState:(next,text)=>{if(active){setState(next);setMessage(text);}},onCameras:rows=>{if(active)setDevices(rows);},onResult:raw=>{
   if(!active)return;const code=clean(raw);if(!gate.current.accept(statusRef.current+'|'+code))return;
   const result=callback.current(code,'Kamera');gate.current.outcome(result?.kind||'error');
  }});
  closing.current.catch(()=>{}).then(()=>{if(active)camera.start(device);});
  const hide=()=>{if(document.hidden)closeCallback.current();};document.addEventListener('visibilitychange',hide);
  return()=>{active=false;document.removeEventListener('visibilitychange',hide);closing.current=camera.close();};
 },[device,attempt]);
 return <section aria-label="Scan barcode dengan kamera" className="space-y-2"><div className="relative aspect-[1.45] w-full overflow-hidden rounded-[22px] bg-slate-950"><div id="camera-reader" className="absolute inset-0 h-full w-full"/><div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/15"/><div aria-hidden="true" className="pointer-events-none absolute inset-x-[7%] top-1/2 h-[2px] bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)]"/><button type="button" aria-label="Tutup kamera" onClick={()=>closeCallback.current()} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white focus-visible:ring-2 focus-visible:ring-white"><X size={26}/></button>{state!=='ready'&&<p role={state==='error'?'alert':'status'} className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/75 p-3 text-xs leading-5 text-white">{message}</p>}</div><p role="status" className={'text-[11px] leading-4 '+(state==='error'?'text-amber-800':'text-slate-500')}>{state==='ready'?'Kamera aktif · '+(labels[status]||{gudang:'Scan gudang',pickup:'Serah ke kurir'}[status]||status)+'. Sejajarkan barcode dengan garis merah.':state==='error'?'Periksa izin kamera atau coba lagi.':'Pilih Izinkan saat browser meminta akses kamera.'}</p>{state==='error'&&<button type="button" className={button+' w-full'} onClick={()=>{gate.current.reset();setAttempt(n=>n+1);}}><RefreshCw size={16}/>Coba lagi</button>}{feedback}<details className="text-[11px] leading-5 text-slate-500"><summary className="flex min-h-11 cursor-pointer items-center">Pilihan kamera & petunjuk</summary>{devices.length>1&&<label className="mb-3 block">Pilih kamera<select value={device} onChange={e=>setDevice(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-800"><option value="">Otomatis · kamera belakang</option>{devices.map((d,i)=><option key={d.id} value={d.id}>{d.label||'Kamera '+(i+1)}</option>)}</select></label>}<p>Pastikan seluruh barcode terlihat dan cahaya cukup. Jauhkan barcode sekitar 1 detik sebelum memindai nomor yang sama lagi; double scan berbunyi berbeda. Garis merah hanya panduan, bukan bukti barcode sudah tersimpan.</p><p className="mt-2">Gambar diproses di HP, tidak diunggah. Kamera berhenti saat ditutup atau saat aplikasi berpindah ke latar belakang.</p></details></section>;
}
