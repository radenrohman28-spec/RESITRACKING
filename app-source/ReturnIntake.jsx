import React,{useEffect,useState} from 'react';
import {normalizeReturnCourier} from './lifecycle.js';
import {validateReturnReceipt} from './erp.js';
import {returnScanRows,returnDay,returnDayLabel} from './returnHistory.js';
const btn='min-h-11 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-800 disabled:opacity-40';
const key=owner=>'resitracking-return-intake-v1:'+owner;
export function useReturnIntake(owner){
 const [state,setState]=useState({owner:null,session:null});
 useEffect(()=>{let session=null;try{if(owner){const s=JSON.parse(sessionStorage.getItem(key(owner))||'null');validateReturnReceipt(s,owner);session=s;}}catch{}setState({owner,session});},[owner]);
 const active=state.owner===owner?state.session:null;
 function setActive(session){if(!owner)return;setState({owner,session});try{if(session)sessionStorage.setItem(key(owner),JSON.stringify(session));else sessionStorage.removeItem(key(owner));}catch{}}
 return [active,setActive];
}
export default function ReturnIntake({owner,active,onChange,busy,ready,db,onBegin,onReview}){
 const [name,setName]=useState('');
 useEffect(()=>setName(''),[owner]);
 const count=active?returnScanRows(db,{kind:'retur_diterima'}).filter(r=>r.returnBatch===active.id).length:0;
 function start(){const courierName=normalizeReturnCourier(name);if(!courierName||!owner||!ready||busy)return;const session={id:crypto.randomUUID(),owner,courierName,startedAt:new Date().toISOString()};onChange(session);setName('');onBegin();}
 return <section className="space-y-3 rounded-2xl border border-purple-300 bg-purple-50 p-3"><h3 className="text-sm font-bold text-purple-950">Kurir pembawa retur</h3>{active?<><p className="text-xs leading-5 text-purple-900">Penerimaan dari <strong className="break-words">{active.courierName}</strong><br/>{returnDayLabel(returnDay(active.startedAt))} · mulai {new Date(active.startedAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}<br/><strong>{count} resi unik diterima</strong> pada serahan ini.</p><div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!count} className={btn+' !bg-emerald-600 !text-white'} onClick={()=>onReview(active.id)}>Selesai scan / bagikan WhatsApp</button><button type="button" disabled={busy} className={btn} onClick={()=>{if(count&&!window.confirm('Akhiri serahan '+active.courierName+'? Hasilnya tetap ada di riwayat; serahan berikutnya memakai nama baru.'))return;onChange(null);onBegin(false);}}>Kurir / serahan berikutnya</button></div><p className="text-[10px] leading-4 text-purple-900">Nama dikunci selama serahan aktif agar resi tidak tertukar. Selesai/bagikan tidak menandai pesan sudah terkirim. Gunakan serahan berikutnya saat berganti kurir.</p></>:<><label className="block text-xs font-semibold">Nama yang membawa retur<input value={name} maxLength={80} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();start();}}} placeholder="Contoh: Pak Budi" autoComplete="off" className="mt-1 min-h-12 w-full rounded-xl border border-purple-200 bg-white px-3 text-base"/></label><button type="button" disabled={busy||!ready||!owner||!normalizeReturnCourier(name)} className={btn+' w-full !bg-purple-600 !text-white'} onClick={start}>Mulai penerimaan</button><p className="text-[11px] leading-5 text-purple-900">Isi nama dahulu. Setiap scan fisik berikutnya melekat pada serahan ini; satu atau banyak resi bisa langsung dibagikan. Nama bukan pilihan ekspedisi atau bukti identitas terverifikasi.</p></>}</section>;
}
