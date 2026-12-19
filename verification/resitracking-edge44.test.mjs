import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base='/workspace/resitracking-backend/supabase/functions/',uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const lifecycle=await readFile(base+'_shared/lifecycle.js','utf8'),tracking=await readFile(base+'_shared/trackingData.js','utf8'),life=await import(uri(lifecycle));
const edge=(await readFile(base+'resitracking-track/index.ts','utf8')).replace("'../_shared/lifecycle.js'",JSON.stringify(uri(lifecycle))).replace("'../_shared/trackingData.js'",JSON.stringify(uri(tracking)));
const env={SUPABASE_URL:'https://owner-db.test',SUPABASE_ANON_KEY:'test-public',RESITRACKING_TRACKING_OWNER:'owner-1',RESITRACKING_TRACKING_ENABLED:'true',BINDERBYTE_API_KEY:'test-server-only-not-real'};let handler;
globalThis.Deno={env:{get:n=>env[n]},serve:fn=>{handler=fn;}};await import(uri(edge));
const origin='https://radenrohman28-spec.github.io',code='TRACKEDGE44',time='2026-12-19T01:00:00.000Z';
const initial=[{id:'meta',code,status:'sampai',created_at:time,action:life.erpActions.metadata,source:'ERP4:{"marketplace":"Shopee","carrier":"J&T Express","cBasis":"manual"}'},{id:'pickup',code,status:'sampai',created_at:time,action:life.erpActions.pickup,source:'Konfirmasi'}];
let events,providerCalls,writes,reserves,owner,cap,badProvider,lateReceipt,calls;
function reset(){events=structuredClone(initial);providerCalls=0;writes=[];reserves=0;owner='owner-1';cap=true;badProvider=false;lateReceipt=false;calls=[];env.RESITRACKING_TRACKING_ENABLED='true';}
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,options={})=>{
 const url=new URL(input);calls.push({url:url.href,options});
 if(url.pathname==='/auth/v1/user')return options.headers.Authorization==='Bearer valid-session'?response({id:owner}):response({error:'invalid'},401);
 if(url.hostname==='api.binderbyte.com'){providerCalls++;assert.equal(url.protocol,'https:');assert.equal(url.searchParams.get('api_key'),env.BINDERBYTE_API_KEY);assert.equal(url.searchParams.get('awb'),code);assert.equal(options.redirect,'error');if(lateReceipt)events.push({id:'receipt',code,status:'retur',created_at:new Date().toISOString(),action:life.actions.retur_diterima,source:'Gudang'});return badProvider?response({status:400,message:env.BINDERBYTE_API_KEY},400):response({status:200,data:{summary:{awb:code,status:'DELIVERED',date:'2026-12-19 08:00:00'},history:[{date:'2026-12-19 08:00:00',desc:'Paket terkirim'}]}});}
 assert.equal(url.origin,env.SUPABASE_URL);assert.equal(options.headers.Authorization,'Bearer valid-session');assert.equal(options.headers.apikey,'test-public');
 if(url.pathname.endsWith('/rpc/resitracking_tracking_reserve')){const b=JSON.parse(options.body);if(!b.p_probe)reserves++;return response(b.p_probe?true:cap);}
 if(options.method!=='POST')assert.equal(url.searchParams.get('user_id'),'eq.'+owner);
 if(url.pathname.endsWith('/resitracking_records'))return response([{code,status:'sampai',note:'',created_at:time,updated_at:time}]);
 if(url.pathname.endsWith('/resitracking_events')){if(options.method==='POST'){const row=JSON.parse(options.body);writes.push(row);assert.equal(row.user_id,owner);assert.equal(row.action,life.erpActions.tracking);return new Response(null,{status:201});}return response(events);}
 throw Error('Unexpected path '+url.pathname);
};
async function call(body,authorization='Bearer valid-session',source=origin){const r=await handler(new Request('https://edge.test/resitracking-track',{method:'POST',headers:{Authorization:authorization,Origin:source,'Content-Type':'application/json'},body:JSON.stringify(body)}));const data=await r.json();assert(!JSON.stringify(data).includes(env.BINDERBYTE_API_KEY));return {r,data};}
reset();let result=await call({mode:'health'});assert.equal(result.data.active,true);assert.equal(providerCalls,0);assert.equal(reserves,0);
env.RESITRACKING_TRACKING_ENABLED='false';result=await call({mode:'track',codes:[code]});assert.equal(result.data.active,false);assert.equal(providerCalls,0);
reset();owner='other-owner';result=await call({mode:'track',codes:[code]});assert.equal(result.data.active,false);assert.equal(providerCalls,0);assert.equal(writes.length,0);
reset();result=await call({mode:'track',codes:[code]},'Bearer invalid');assert.equal(result.r.status,401);assert.equal(providerCalls,0);result=await call({mode:'health'},'Bearer valid-session','https://attacker.test');assert.equal(result.r.status,403);
result=await call({mode:'track',codes:Array(11).fill(code)});assert.equal(result.r.status,400);assert.equal(providerCalls,0);
console.log('PASS backend health without billable request, disabled/other-owner denial, mandatory Auth, exact CORS origin and ten-waybill request cap');
reset();result=await call({mode:'track',codes:[code]});assert.equal(providerCalls,1);assert.equal(reserves,1);assert.equal(writes.length,1);const meta=life.readERPSource(writes[0].source);assert.equal(meta.trackingState,'delivered');assert(meta.checkedAt);assert.equal(result.data.results[0].status,'updated');assert(!calls.some(c=>c.url.includes('service_role')));
reset();cap=false;await call({mode:'track',codes:[code]});assert.equal(providerCalls,0);assert.equal(writes.length,0);
reset();badProvider=true;result=await call({mode:'track',codes:[code]});assert.equal(writes.length,0);assert.equal(providerCalls,1);assert.equal(result.data.results[0].status,'provider_unavailable');
reset();events[0].source='ERP4:{"carrier":"J&T Express","cBasis":"prefix"}';await call({mode:'track',codes:[code]});assert.equal(providerCalls,0);
console.log('PASS fixed HTTPS destination, same-user DB requests/writes, protected provider key, atomic-quota RPC honored, uncertain courier and provider errors never change status');
reset();lateReceipt=true;result=await call({mode:'track',codes:[code]});assert.equal(providerCalls,1);assert.equal(writes.length,0);assert.equal(result.data.results[0].status,'changed_during_tracking');
reset();events.push({id:'new-link',code:'NEWRET44',status:'retur',created_at:time,action:life.erpActions.returnLink,source:'ERP4:{"originalCode":"'+code+'"}'});await call({mode:'track',codes:[code]});assert.equal(providerCalls,0);
const sql=await readFile('/workspace/resitracking-backend/supabase/migrations/20261219_resitracking_tracking_gate.sql','utf8');for(const snippet of ['security definer','auth.uid()','enable row level security','interval \'6 hours\'','attempts<100','revoke all','on conflict'])assert(sql.toLowerCase().includes(snippet),snippet);
globalThis.fetch=originalFetch;delete globalThis.Deno;
console.log('PASS revalidation after provider call protects concurrent physical receipts and superseded originals; SQL source has owner scope, RLS, atomic six-hour gate and conservative daily cap');
console.log('Edge HTTP behavior tested with mocked Auth/database/provider only. No Postgres execution, real migration, deployment, real Binderbyte key, or paid API call occurred.');
