// Validate identity through Supabase Auth; never trust client-decoded JWT claims.
// URL and publishable key come from server configuration, not request data.
export function createSupabaseAuthenticator({projectUrl,publishableKey,fetchImpl=fetch}={}){
 const url=new URL(projectUrl);
 if(url.protocol!=="https:"||!url.hostname.endsWith(".supabase.co")||url.username||url.password||url.port||url.pathname!=="/"||url.search||url.hash||!publishableKey)throw Error("Invalid identity provider configuration");
 const endpoint=url.origin+"/auth/v1/user";
 return async bearer=>{
  const response=await fetchImpl(endpoint,{method:"GET",headers:{apikey:publishableKey,authorization:"Bearer "+bearer},redirect:"error",signal:AbortSignal.timeout(8000)});
  if(response.status===401||response.status===403)return null;
  if(!response.ok)throw Error("Identity provider unavailable");
  const user=await response.json();
  // Require recoverable, non-anonymous account for purchases and restoration.
  if(typeof user.id!=="string"||!user.id||user.is_anonymous!==false)return null;
  return {id:user.id};
 };
}
