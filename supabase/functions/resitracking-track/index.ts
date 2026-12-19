// @ts-nocheck
// Deployment is NOT performed by the web build. Secrets are read only in the Edge runtime.
import {projectDatabase,erpActions,valid,readERPSource} from '../_shared/lifecycle.js';
import {trackingEligible,trackingEventMeta,courierCodes} from '../_shared/trackingData.js';
const env=name=>Deno.env.get(name)||'';
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'',allowed=env('RESITRACKING_ORIGIN')||'https://radenrohman28-spec.github.io';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store',...(origin===allowed?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})};
 const answer=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&origin!==allowed)return answer({error:'Origin not allowed'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Max-Age':'600'}});
 if(req.method!=='POST')return answer({error:'POST required'},405);
 const auth=req.headers.get('Authorization')||'',base=env('SUPABASE_URL'),publicKey=env('RESITRACKING_PUBLIC_KEY')||env('SUPABASE_ANON_KEY');
 if(!auth.startsWith('Bearer ')||!base||!publicKey)return answer({error:'Authentication required'},401);
 try{
  const userResponse=await fetch(base+'/auth/v1/user',{headers:{Authorization:auth,apikey:publicKey},signal:AbortSignal.timeout(12000)}),user=await userResponse.json();
  if(!userResponse.ok||!user.id)return answer({error:'Session invalid'},401);
  const raw=await req.text();if(raw.length>2000)return answer({error:'Request too large'},413);const body=JSON.parse(raw||'{}');
  const permitted=env('RESITRACKING_TRACKING_OWNER')===user.id,key=env('BINDERBYTE_API_KEY');
  const configured=permitted&&env('RESITRACKING_TRACKING_ENABLED')==='true'&&!!key;
  const dbHeaders={Authorization:auth,apikey:publicKey,'Content-Type':'application/json'};
  async function api(path,options={}){const r=await fetch(base+'/rest/v1/'+path,{...options,headers:{...dbHeaders,...options.headers},signal:AbortSignal.timeout(18000)});const text=await r.text();if(!r.ok)throw Error('Database operation failed');return text?JSON.parse(text):null;}
  if(body.mode==='health'){let installed=false;if(configured){try{installed=(await api('rpc/resitracking_tracking_reserve',{method:'POST',body:JSON.stringify({p_code:'HEALTHCHECK',p_probe:true})}))===true;}catch{}}return answer({active:!!(configured&&installed)});}
  if(!configured)return answer({active:false,message:'Tracking belum diaktifkan di backend.'});
  if(body.mode!=='track'||!Array.isArray(body.codes)||!body.codes.length||body.codes.length>10||body.codes.some(c=>typeof c!=='string'||!valid(c)))return answer({error:'Use 1–10 valid tracking numbers'},400);
  const codes=[...new Set(body.codes)];
  const owner='user_id=eq.'+encodeURIComponent(user.id),filter='&code=in.('+codes.map(c=>'"'+c+'"').join(',')+')';
  const records=await api('resitracking_records?select=*&'+owner+encodeURI(filter));
  // Include all owner events to detect a return-link that superseded a queried original resi.
  let events=[];for(let offset=0;;offset+=500){const part=await api('resitracking_events?select=*&'+owner+'&order=created_at.asc,id.asc&limit=500&offset='+offset);events.push(...part);if(part.length<500)break;if(offset>100000)throw Error('Event history needs archiving');}
  const db=projectDatabase({version:1,records:records.map(r=>({code:r.code,status:r.status,note:r.note,created:r.created_at,updated:r.updated_at})),events:events.map(e=>({...e,at:e.created_at}))});
  const outcomes=[];
  for(const code of codes){const record=db.records.find(r=>r.code===code),courier=record&&courierCodes[record.carrier];
   const superseded=events.some(e=>e.action===erpActions.returnLink&&readERPSource(e.source).originalCode===code);
   if(!record||superseded||!trackingEligible(record)||!courier||!(env('RESITRACKING_COURIERS')||'jnt').split(',').map(s=>s.trim()).includes(courier)||record.cBasis==='prefix'){outcomes.push({code,status:'skipped'});continue;}
   const reserved=await api('rpc/resitracking_tracking_reserve',{method:'POST',body:JSON.stringify({p_code:code,p_probe:false})});
   if(reserved!==true){outcomes.push({code,status:'cooldown_or_daily_cap'});continue;}
   try{
    const url=new URL('https://api.binderbyte.com/v1/track');url.searchParams.set('api_key',key);url.searchParams.set('courier',courier);url.searchParams.set('awb',code);
    const response=await fetch(url,{signal:AbortSignal.timeout(18000),redirect:'error'}),result=await response.json();
    // Never include the URL, API key or provider error text in a response/log.
    if(!response.ok||result.status!==200||String(result.data?.summary?.awb||'').trim().toUpperCase()!==code)throw Error('Provider rejected tracking');
    // Reload owner events after provider I/O; a cancellation/receipt/link on another phone wins.
     let latest=[];for(let offset=0;;offset+=500){const part=await api('resitracking_events?select=*&'+owner+'&order=created_at.asc,id.asc&limit=500&offset='+offset);if(!Array.isArray(part))throw Error('Database response invalid');latest.push(...part);if(part.length<500)break;if(offset>=100000)throw Error('History too large');}
     const fresh=projectDatabase({version:1,records:db.records,events:latest.map(e=>({...e,at:e.created_at}))}).records.find(r=>r.code===code);
     if(!fresh||!trackingEligible(fresh)||fresh.carrier!==record.carrier||latest.some(e=>e.action===erpActions.returnLink&&readERPSource(e.source).originalCode===code)){outcomes.push({code,status:'changed_during_tracking'});continue;}
     const meta=trackingEventMeta(result.data),source='waktu scan '+meta.checkedAt+' · Binderbyte · ERP4:'+JSON.stringify(meta);
    await api('resitracking_events?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({id:crypto.randomUUID(),user_id:user.id,code,status:meta.trackingState==='returning'?'retur':record.status,action:erpActions.tracking,source})});
    outcomes.push({code,status:'updated'});
   }catch{outcomes.push({code,status:'provider_unavailable'});}
  }
  return answer({active:true,message:outcomes.filter(r=>r.status==='updated').length+' tracking diperbarui; lainnya cooldown, kuota, atau belum tersedia.',results:outcomes});
 }catch{return answer({error:'Tracking belum dapat diproses. Data paket tidak ditimpa.'},503);}
});
