// Founding tester recovery key verification. No account, payment, expiry or user profile.
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const json = (data: unknown, status=200) => new Response(JSON.stringify(data),{status,headers});
Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  try {
    // Restrict the body size even when Content-Length is not supplied.
    if(Number(req.headers.get("content-length")||0)>512) return json({error:"Invalid request"},400);
    const reader=req.body?.getReader();
    if(!reader) return json({error:"Invalid request"},400);
    let bytes=0;const decoder=new TextDecoder();let raw="";
    while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;
      if(bytes>512){await reader.cancel();return json({error:"Invalid request"},400);}
      raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    let input;try{input=JSON.parse(raw)}catch{return json({error:"Invalid request"},400);}
    const key=typeof input?.key==="string"?input.key.trim().toLowerCase():"";
    if(!/^[0-9a-f]{64}$/.test(key))return json({entitled:false});
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,"0")).join("");
    const url=Deno.env.get("SUPABASE_URL"), secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!secret)return json({error:"Verification unavailable"},503);
    const response=await fetch(url+"/rest/v1/rpc/od_verify_founding_tester",{method:"POST",headers:{"apikey":secret,"Authorization":"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify({p_token_hash:hash}),signal:AbortSignal.timeout(5000)});
    if(!response.ok)return json({error:"Verification unavailable"},503);
    const valid=await response.json();
    if(typeof valid!=="boolean")return json({error:"Verification unavailable"},503);
    return json({entitled:valid,plan:valid?"founding_tester_lifetime_pro":null,expires_at:null});
  }catch{return json({error:"Verification unavailable"},503);}
});
