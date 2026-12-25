import test from "node:test";
import assert from "node:assert/strict";
import {createSupabaseAuthenticator} from "./supabase-authenticator.mjs";
const config={projectUrl:"https://fixture.supabase.co",publishableKey:"fixture-key"};
test("identity obtained from provider, not token claims",async()=>{const auth=createSupabaseAuthenticator({...config,fetchImpl:async(url,init)=>{assert.equal(url,"https://fixture.supabase.co/auth/v1/user");assert.equal(init.headers.authorization,"Bearer fixture-token");assert.equal(init.redirect,"error");return {ok:true,json:async()=>({id:"verified-user",is_anonymous:false,email:"unused@example.invalid"})}}});assert.deepEqual(await auth("fixture-token"),{id:"verified-user"})});
test("anonymous account cannot purchase",async()=>{const auth=createSupabaseAuthenticator({...config,fetchImpl:async()=>({ok:true,json:async()=>({id:"user",is_anonymous:true})})});assert.equal(await auth("fixture-token"),null)});
test("invalid token rejected",async()=>{const auth=createSupabaseAuthenticator({...config,fetchImpl:async()=>({status:401})});assert.equal(await auth("fixture-token"),null)});
test("identity provider failure cannot authenticate",async()=>{const auth=createSupabaseAuthenticator({...config,fetchImpl:async()=>({status:500,ok:false})});await assert.rejects(auth("fixture-token"))});
