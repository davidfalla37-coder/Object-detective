package com.objectdetective.app

import org.json.JSONObject
import org.json.JSONArray
import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class NativeAiGatewayTest {
    private val time=Instant.parse("2026-12-26T20:30:00Z")
    private val access="native-access-fixture"
    private val purchase="native-purchase-fixture"
    private val s=NativeCheckoutSession{time}
    private class Call(val route:NativeAiGateway.Route,val body:JSONObject,val bearer:String)
    private class Fake(private val result:(Call)->NativeAiGateway.Reply):NativeAiGateway.Transport{
        val calls=mutableListOf<Call>()
        override fun send(route:NativeAiGateway.Route,body:JSONObject,bearer:String):NativeAiGateway.Reply{
            val call=Call(route,JSONObject(body.toString()),bearer);calls.add(call);return result(call)
        }
    }
    private fun login(paid:Boolean=false):NativeCheckoutSession.Ticket{
        val t=s.installVerifiedAccount("verified-account",access,time.plusSeconds(600))
        if(paid)assertTrue(s.acceptVerifiedPurchase(t,t.accountId,purchase,time.plusSeconds(600)))
        return t
    }
    private fun gateway(f:Fake)=NativeAiGateway(s,f){time}
    private fun imageBody(n:Int)=JSONObject().put("mode","multi-angle-accuracy").put("photoCount",n)
        .put("images",JSONArray(List(if(n<=5)n else (n+2)/3){"data:image/jpeg;base64,AAAA"}))
    private fun chatBody()=JSONObject().put("mode","chat").put("question","What is this?").put("messages",JSONArray()).put("context",JSONObject())
    private fun response()=NativeAiGateway.Reply(200,JSONObject().put("object","fixture").put("engine_revision","identity-v3"),"2")
    @Test fun signedOutCannotSendOrQueryStatus(){
        val f=Fake{response()}
        assertEquals(401,gateway(f).execute(NativeAiGateway.Route.FREE_IDENTIFY,imageBody(1).toString()).status)
        assertNull(gateway(f).status());assertTrue(f.calls.isEmpty())
    }
    @Test fun nativeCredentialsOnlyAndFourFixedRoutes(){
        login(true);val f=Fake{response()};val g=gateway(f)
        for(route in listOf(NativeAiGateway.Route.FREE_IDENTIFY,NativeAiGateway.Route.PRO_IDENTIFY,NativeAiGateway.Route.FREE_CHAT,NativeAiGateway.Route.PRO_CHAT)){
            val input=if(route.photoLimit>0)imageBody(route.photoLimit)else chatBody()
            val result=g.execute(route,input.toString());assertEquals(200,result.status);assertEquals(2,result.remaining)
            val call=f.calls.last();assertEquals(route,call.route);assertEquals(access,call.bearer);assertEquals(purchase,call.body.getString("purchaseToken"))
            assertFalse(result.json.toString().contains(purchase));assertFalse(input.has("purchaseToken"))
        }
        assertEquals(4,f.calls.size)
    }
    @Test fun forgedTokensModeOrPhotoCountsAreRejectedBeforeNetwork(){
        login();val f=Fake{response()};val g=gateway(f)
        for(body in listOf(imageBody(1).put("purchaseToken","forged"),imageBody(1).put("accountId","forged"),
            imageBody(1).put("tier","pro"),imageBody(1).put("mode","chat"),imageBody(6),
            imageBody(2).put("photoCount",2.5),imageBody(2).put("images",JSONArray(listOf("one"))))){
            assertEquals(400,g.execute(NativeAiGateway.Route.FREE_IDENTIFY,body.toString()).status)
        }
        assertEquals(400,g.execute(NativeAiGateway.Route.PRO_IDENTIFY,imageBody(16).toString()).status)
        assertTrue(f.calls.isEmpty())
    }
    @Test fun serverDenialOrWrongServiceNoFallback(){
        login(true)
        for(status in listOf(401,403,429,503)){
            val f=Fake{NativeAiGateway.Reply(status,JSONObject().put("error","pro_required"))}
            val r=gateway(f).execute(NativeAiGateway.Route.PRO_IDENTIFY,imageBody(15).toString())
            assertEquals(status,r.status);assertEquals(1,f.calls.size)
        }
        val bad=Fake{NativeAiGateway.Reply(200,JSONObject().put("object","wrong service"))}
        assertEquals(502,gateway(bad).execute(NativeAiGateway.Route.PRO_IDENTIFY,imageBody(15).toString()).status)
        assertEquals(1,bad.calls.size)
    }
    @Test fun staleResultAfterLogoutOrAccountSwitchNeverDelivered(){
        login(true)
        val f=Fake{s.signOut();response()}
        assertEquals(401,gateway(f).execute(NativeAiGateway.Route.PRO_IDENTIFY,imageBody(15).toString()).status)
        login(true)
        val other=Fake{s.installVerifiedAccount("other",access,time.plusSeconds(300));response()}
        assertEquals(401,gateway(other).execute(NativeAiGateway.Route.PRO_IDENTIFY,imageBody(15).toString()).status)
    }
    @Test fun currentStatusMatchesVerifiedProviderAccountAndBoundedLease(){
        val t=login(true)
        val f=Fake{NativeAiGateway.Reply(200,JSONObject().put("accountId",t.accountId).put("tier","pro").put("validUntil",time.plusSeconds(60).toString()))}
        val status=gateway(f).status()!!;assertEquals(NativeAiGateway.Tier.PRO,status.tier)
        assertEquals(time.plusSeconds(60),status.validUntil)
        assertEquals(NativeAiGateway.Route.STATUS,f.calls.single().route);assertEquals(purchase,f.calls.single().body.getString("purchaseToken"))
    }
    @Test fun forgedOrExpiredStatusNeverUnlocksPro(){
        val t=login()
        val bad=listOf(
            JSONObject().put("accountId",t.accountId).put("tier","pro").put("validUntil",time.plusSeconds(60).toString()),
            JSONObject().put("accountId","other").put("tier","complimentary").put("validUntil",time.plusSeconds(60).toString()),
            JSONObject().put("accountId",t.accountId).put("tier","complimentary").put("validUntil",time.toString()),
            JSONObject().put("accountId",t.accountId).put("tier","complimentary").put("validUntil",time.plusSeconds(121).toString()))
        for(json in bad){
            val f=Fake{NativeAiGateway.Reply(200,json)}
            assertNull(gateway(f).status())
        }
        val good=Fake{NativeAiGateway.Reply(200,JSONObject().put("accountId",t.accountId).put("tier","complimentary").put("validUntil",time.plusSeconds(60).toString()))}
        assertEquals(NativeAiGateway.Tier.COMPLIMENTARY,gateway(good).status()!!.tier)
    }
    @Test fun tokenRevokedDuringOperationDiscardsResultAndNeverRetries(){
        val t=login(true);val f=Fake{s.clearVerifiedPurchase(t);response()}
        assertEquals(401,gateway(f).execute(NativeAiGateway.Route.PRO_CHAT,chatBody().toString()).status)
        assertEquals(1,f.calls.size)
    }
    @Test fun rejectUnexpectedOriginsAndPrivilegedKeys(){
        val key="sb_publishable_01234567890123456789"
        for(o in listOf("http://project.supabase.co","https://project.supabase.co.evil.invalid","https://project.supabase.co:444","https://project.supabase.co/path","https://project.supabase.co?x=y")){
            try{SupabaseNativeAiTransport(o,key);fail("untrusted origin accepted")}catch(_:IllegalArgumentException){}
        }
        try{SupabaseNativeAiTransport("https://project.supabase.co","sb_secret_test");fail("secret key accepted")}catch(_:IllegalArgumentException){}
        SupabaseNativeAiTransport("https://project.supabase.co",key)
    }
}
