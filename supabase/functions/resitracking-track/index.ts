// Tracking permanently disabled in this repository at the owner's request (v4.4.5).
// This replacement has no environment/secret reads, external requests, DB writes or scheduler.
// Updating source is NOT deployment to Supabase.
Deno.serve(req=>new Response(req.method==='OPTIONS'?null:JSON.stringify({active:false,removed:true,message:'Pengecekan API tracking dihapus atas permintaan pemilik.'}),{status:req.method==='OPTIONS'?204:410,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}));
