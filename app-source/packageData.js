import {bucket,statusText,marketplaces} from './erp.js';
// Filters are read-only projections: no resi/history mutation or network request.
export function dateKey(value){if(!value)return '';const d=new Date(value);return Number.isFinite(d.getTime())?[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'):'';}
export const packageTime=r=>r.created||r.shipmentAt||r.warehouseAt||r.updated||'';
export function filterPackages(records,{query='',marketplace='all',day='',status='all'}={}){
 const term=String(query).trim().toLocaleLowerCase('id-ID');
 return records.filter(r=>(marketplace==='all'||(marketplace==='unknown'?!marketplaces.includes(r.marketplace):r.marketplace===marketplace))&&(!day||dateKey(packageTime(r))===day)&&(status==='all'||bucket(r)===status)&&(!term||[r.code,r.originalCode,r.replacedBy,r.note,r.marketplace,r.carrier].some(v=>String(v||'').toLocaleLowerCase('id-ID').includes(term)))).slice().sort((a,b)=>String(packageTime(b)).localeCompare(String(packageTime(a)))||String(a.code).localeCompare(String(b.code)));
}
export function groupPackages(records){const groups=new Map();for(const r of records){const key=dateKey(packageTime(r))||'unknown';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}return [...groups.entries()].sort(([a],[b])=>a==='unknown'?1:b==='unknown'?-1:b.localeCompare(a)).map(([key,rows])=>({key,rows}));}
export const groupLabel=key=>key==='unknown'?'Tanggal belum tersedia':new Date(key+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
export const returnGroups=records=>({waiting:records.filter(r=>bucket(r)==='returns'&&r.flowStatus==='retur'),received:records.filter(r=>bucket(r)==='returns'&&r.flowStatus==='retur_diterima').slice().sort((a,b)=>String(b.receivedAt||b.updated||'').localeCompare(String(a.receivedAt||a.updated||''))),unmatched:records.filter(r=>r.flowStatus==='retur_diterima'&&!r.hasShipment&&!r.linkedShipment)});
function cell(value){let s=String(value??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function packagesCSV(records){
 const headers=['Nomor resi','Marketplace','Ekspedisi','Status pencatatan','Data pengiriman tersedia','Dicatat pertama kali','Data pengiriman diinput','Scan gudang','Diserahkan ke kurir','Retur diterima fisik','Pembatalan','Catatan','Sumber status','Kurir pembawa retur','ID serahan retur'];
 const rows=records.map(r=>[String(r.code||'').match(/^\d+$/)?"'"+r.code:r.code,r.marketplace||'',r.carrier||'',statusText(r),r.hasShipment?'Ya':'Belum',r.created||'',r.shipmentAt||'',r.warehouseAt||'',r.pickedUpAt||'',r.receivedAt||'',r.cancelledAt||'',r.note||'',r.tracking?'Arsip tracking lama; dicek '+r.tracking.checkedAt:'Pencatatan manual / scan; API tracking dihapus',r.returnCourier||'',r.returnBatch||'']);
 return '\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function downloadCSV(records){const url=URL.createObjectURL(new Blob([packagesCSV(records)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='resitrack-paket-'+dateKey(new Date())+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
