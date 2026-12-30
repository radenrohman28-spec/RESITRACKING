import React,{useEffect,useRef,useState} from 'react';
import {X,RefreshCw} from 'lucide-react';
import {CameraSession} from './camera';
import {ScanGate} from './scan';
import {clean} from './lifecycle';
const button='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700';
export default function CameraScanner({status,onBarcode,onClose,feedback}){
 const [state,setState]=useState('loading'),[message,setMessage]=useState('Membuka kamera…'),[attempt,setAttempt]=useState(0);
 const root=useRef(null),cameraRef=useRef(null),stateRef=useRef('loading'),callback=useRef(onBarcode),closeCallback=useRef(onClose),gate=useRef(new ScanGate()),statusRef=useRef(status);
 callback.current=onBarcode;closeCallback.current=onClose;statusRef.current=status;
 useEffect(()=>{gate.current.reset();},[status]);
 useEffect(()=>{
  let active=true;stateRef.current='loading';setState('loading');setMessage('Membuka kamera…');
  const camera=new CameraSession({elementId:'camera-reader',onState:(next,text)=>{if(active){stateRef.current=next;setState(next);setMessage(text);}},onResult:raw=>{
   if(!active)return;const code=clean(raw);if(!gate.current.accept(statusRef.current+'|'+code))return;
   const result=callback.current(code,'Kamera');gate.current.outcome(result?.kind||'error');
  }});cameraRef.current=camera;camera.start();
  const hide=()=>{if(document.hidden&&['ready','preview','decoder-error'].includes(stateRef.current))closeCallback.current();};const leave=()=>closeCallback.current();
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',leave);
  return()=>{active=false;document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',leave);camera.close();if(cameraRef.current===camera)cameraRef.current=null;};
 },[attempt]);
 useEffect(()=>{root.current?.scrollIntoView?.({block:'nearest',behavior:'instant'});},[]);
 function recover(){gate.current.reset();if(state==='blocked')cameraRef.current?.activate();else if(state==='decoder-error')cameraRef.current?.startDecoder();else setAttempt(n=>n+1);}
 return <section ref={root} aria-label="Scan barcode dengan kamera" className="space-y-2"><div className="relative aspect-[1.45] w-full overflow-hidden rounded-[22px] bg-slate-950"><div id="camera-reader" className="absolute inset-0 h-full w-full"/><div aria-hidden="true" className="pointer-events-none absolute inset-x-[7%] top-1/2 h-[2px] bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)]"/><button type="button" aria-label="Tutup kamera" onClick={()=>closeCallback.current()} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white focus-visible:ring-2 focus-visible:ring-white"><X size={26}/></button>{state!=='ready'&&<p role={state==='error'?'alert':'status'} className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/75 p-3 text-xs leading-5 text-white">{message}</p>}</div>{state==='ready'&&<p role="status" className="text-[11px] text-slate-500">Kamera aktif</p>}{['error','waiting','blocked','decoder-error'].includes(state)&&<button type="button" className={button+' w-full'} onClick={recover}><RefreshCw size={16}/>{state==='blocked'?'Aktifkan kamera':state==='decoder-error'?'Coba pemindai lagi':'Coba lagi'}</button>}{feedback}</section>;
}
