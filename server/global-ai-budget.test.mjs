import test from "node:test";
import assert from "node:assert/strict";
import {validGlobalDailyLimit,readGlobalDailyLimit} from "./global-ai-budget.mjs";
import {configureStagedAiHandler} from "./staged-ai-handler.mjs";
test("global daily investigation limit is explicitly configured with no default",()=>{
 for(const v of [undefined,null,"50","",0,-1,1.1,100001,Infinity])assert.equal(validGlobalDailyLimit(v),false);
 for(const n of [1,50,100000])assert.equal(validGlobalDailyLimit(n),true);
 for(const v of [undefined,null,"0","-1","1.5","100001"," 50","050","5e1",50])assert.equal(readGlobalDailyLimit({OD_AI_GLOBAL_DAILY_LIMIT:v}),null);
 assert.equal(readGlobalDailyLimit({OD_AI_GLOBAL_DAILY_LIMIT:"50"}),50);
 assert.equal(readGlobalDailyLimit({OD_AI_GLOBAL_DAILY_LIMIT:"100000"}),100000);
});
test("flags alone cannot activate the gated model route without an explicit service-wide ceiling",()=>{
 assert.throws(()=>configureStagedAiHandler({env:{OD_BILLING_ENABLED:"true",OD_AI_LIMITS_APPROVED:"true",OD_AI_GATE_ENABLED:"true"}}),/Daily AI capacity not configured/);
});
