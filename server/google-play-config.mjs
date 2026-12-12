import {createSign} from "node:crypto";
// Server-only adapter. Credentials are supplied by the deployment secret store.
// Neither the private key nor Google access tokens may reach the Android client.
const endpoint="https://oauth2.googleapis.com/token";
const scope="https://www.googleapis.com/auth/androidpublisher";
const b64=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
export function createGooglePlayConfigProvider({serviceAccount,productId,fetchImpl=fetch,now=Date.now}={}){
 if(!/^[a-z0-9][a-z0-9._]{0,99}$/.test(productId||"")||!serviceAccount?.client_email||!serviceAccount?.private_key)throw new Error("Missing Play service account or product ID");
 let cached=null,active=null;
 return async function getConfig(){
  if(cached&&cached.expires>now()+60000)return {packageName:"com.objectdetective.app",productId,accessToken:cached.token};
  if(!active)active=(async()=>{
   const issued=Math.floor(now()/1000);
   const data=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:serviceAccount.client_email,scope,aud:endpoint,iat:issued,exp:issued+3600});
   const signer=createSign("RSA-SHA256");signer.update(data);signer.end();
   const assertion=data+"."+signer.sign(serviceAccount.private_key).toString("base64url");
   const response=await fetchImpl(endpoint,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),redirect:"error",signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw new Error("Play authorization unavailable");
   const token=await response.json();
   if(typeof token.access_token!=="string"||!token.access_token||!Number.isFinite(Number(token.expires_in))||Number(token.expires_in)<=0)throw new Error("Invalid OAuth response");
   cached={token:token.access_token,expires:now()+Math.min(Number(token.expires_in),3600)*1000};
   return {packageName:"com.objectdetective.app",productId,accessToken:cached.token};
  })().finally(()=>{active=null});
  return active;
 };
}
