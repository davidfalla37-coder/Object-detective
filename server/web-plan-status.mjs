// Mount only behind the same-origin web account service. resolveSession must
// validate the signed, HttpOnly session and read credentials from server storage.
// No account IDs, bearer or Google purchase tokens are accepted from the page.
export function createWebPlanStatus({origin,resolveSession,entitlementStatus,now=Date.now}={}){
 if(new URL(origin).origin!==origin||!origin.startsWith('https://')||
    typeof resolveSession!=='function'||typeof entitlementStatus!=='function')throw Error('Invalid account service');
 return async req=>{
  const reply=(status,data)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','vary':'Cookie'}});
  if(req.method!=='POST'||req.headers.get('origin')!==origin||new URL(req.url).origin!==origin||
     req.body!==null||new URL(req.url).search||req.headers.has('authorization'))return reply(403,{error:'invalid_request'});
  try{
   const session=await resolveSession(req.headers.get('cookie')||'');
   if(!session||!session.bearer||!session.accountId||!Number.isFinite(session.expiresAt)||session.expiresAt<=now())return reply(401,{error:'sign_in_required'});
   const result=await entitlementStatus(new Request(origin+'/internal/plan',{
    method:'POST',headers:{authorization:'Bearer '+session.bearer},
    body:JSON.stringify({purchaseToken:session.purchaseToken})
   }));
   if(result.status!==200)return reply(result.status===401?401:result.status===403?403:503,{error:'verification_required'});
   const data=await result.json();
   const until=Math.min(Date.parse(data.validUntil),session.expiresAt,now()+60000);
   if(data.accountId!==session.accountId||!['free','complimentary','pro'].includes(data.tier)||!Number.isFinite(until)||until<=now())throw Error('Unverified');
   return reply(200,{tier:data.tier,validUntil:new Date(until).toISOString()});
  }catch{return reply(503,{error:'verification_unavailable'})}
 };
}
