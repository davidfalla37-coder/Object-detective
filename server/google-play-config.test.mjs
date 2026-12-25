import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,createVerify} from "node:crypto";
import {createGooglePlayConfigProvider} from "./google-play-config.mjs";
const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const serviceAccount={client_email:"fixture@example.invalid",private_key:privateKey};
test("signed OAuth request uses official endpoint and cached server token",async()=>{
 let calls=0;const now=()=>1797033600000;
 const get=createGooglePlayConfigProvider({serviceAccount,productId:"fixture_pro",now,fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,"https://oauth2.googleapis.com/token");assert.equal(init.redirect,"error");
  const jwt=init.body.get("assertion");const [a,b,c]=jwt.split(".");
  const claim=JSON.parse(Buffer.from(b,"base64url"));
  assert.equal(claim.scope,"https://www.googleapis.com/auth/androidpublisher");assert.equal(claim.aud,url);assert.equal(claim.exp-claim.iat,3600);
  const verify=createVerify("RSA-SHA256");verify.update(a+"."+b);assert.ok(verify.verify(publicKey,Buffer.from(c,"base64url")));
  return {ok:true,json:async()=>({access_token:"fixture-token",expires_in:3600})};
 }});
 const [a,b]=await Promise.all([get(),get()]);assert.deepEqual(a,b);assert.equal(a.accessToken,"fixture-token");await get();assert.equal(calls,1);
});
test("missing configuration cannot enable billing",()=>assert.throws(()=>createGooglePlayConfigProvider({})));
test("OAuth errors fail closed",async()=>{const get=createGooglePlayConfigProvider({serviceAccount,productId:"fixture_pro",fetchImpl:async()=>({ok:false})});await assert.rejects(get(),/authorization unavailable/)});

test("invalid product identifiers cannot enable billing",()=>{
 for(const productId of ["fixture-pro","Fixture_pro","", "_fixture", "x".repeat(101)]) assert.throws(()=>createGooglePlayConfigProvider({serviceAccount,productId}),/Missing Play service account or product ID/);
});
