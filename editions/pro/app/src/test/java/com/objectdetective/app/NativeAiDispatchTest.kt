package com.objectdetective.app

import org.json.JSONObject
import org.json.JSONArray
import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class NativeAiDispatchTest {
    private val now=Instant.parse("2026-12-29T07:00:00Z")
    private val session=NativeCheckoutSession{now}
    private val calls=mutableListOf<NativeAiGateway.Route>()
    private var callback:()->Unit={}
    private val gateway=NativeAiGateway(session,NativeAiGateway.Transport { route,_,_ ->
        calls.add(route);callback()
        NativeAiGateway.Reply(200,JSONObject().put("object","fixture").put("engine_revision","identity-v3"),"2")
    }){now}
    private fun signIn(paid:Boolean=false){
        val ticket=session.installVerifiedAccount("fixture-user","fixture-access",now.plusSeconds(300))
        if(paid)assertTrue(session.acceptVerifiedPurchase(ticket,ticket.accountId,"fixture-purchase",now.plusSeconds(300)))
    }
    private fun imageBody(n:Int)=JSONObject().put("mode","multi-angle-accuracy").put("photoCount",n)
        .put("images",JSONArray(List(if(n<=5)n else (n+2)/3){"data:image/jpeg;base64,AAAA"})).toString()
    private fun chatBody()=JSONObject().put("mode","chat").put("question","What is it?").put("messages",JSONArray()).put("context",JSONObject()).toString()
    @Test fun unavailableOrSignedOutNeverStartsNetwork(){
        assertEquals(503,NativeAiDispatch(null,false).begin("id-1","identify",imageBody(1)).error!!.status)
        val d=NativeAiDispatch(gateway,false)
        assertEquals(401,d.begin("id-2","identify",imageBody(1)).error!!.status);assertTrue(calls.isEmpty())
    }
    @Test fun editionSelectsFixedRouteNotWebViewOrPayload(){
        signIn(true)
        for(pro in listOf(false,true)){
            val d=NativeAiDispatch(gateway,pro)
            val identify=d.begin("id-1","identify",imageBody(if(pro)15 else 5)).work!!
            assertEquals(200,d.finish(identify,d.run(identify))!!.status)
            val chat=d.begin("id-2","chat",chatBody()).work!!
            assertEquals(200,d.finish(chat,d.run(chat))!!.status)
            assertEquals(400,d.begin("id-3","paid_route",chatBody()).error!!.status)
        }
        assertEquals(listOf(NativeAiGateway.Route.FREE_IDENTIFY,NativeAiGateway.Route.FREE_CHAT,
            NativeAiGateway.Route.PRO_IDENTIFY,NativeAiGateway.Route.PRO_CHAT),calls)
    }
    @Test fun neverSwitchesToProFromFreePayloadAndRejectsForgedKeys(){
        signIn(true);val d=NativeAiDispatch(gateway,false)
        val w=d.begin("id-1","identify",imageBody(15)).work!!
        assertEquals(400,d.finish(w,d.run(w))!!.status)
        val f=d.begin("id-2","identify",JSONObject(imageBody(1)).put("purchaseToken","forged").toString()).work!!
        assertEquals(400,d.finish(f,d.run(f))!!.status)
        assertTrue(calls.isEmpty())
    }
    @Test fun cancelledWorkBeforeNetworkNeverInvokesAndRemainsBusyUntilFinished(){
        signIn();val d=NativeAiDispatch(gateway,false)
        val first=d.begin("id-1","identify",imageBody(1)).work!!
        d.cancel("unrelated")
        assertFalse(first.cancelled)
        d.cancel("id-1");assertTrue(first.cancelled)
        val denied=d.begin("id-2","identify",imageBody(1))
        assertEquals("busy",denied.error!!.json.getString("error"))
        assertNull(d.finish(first,d.run(first)));assertTrue(calls.isEmpty())
        val second=d.begin("id-2","identify",imageBody(1)).work!!
        assertEquals(200,d.finish(second,d.run(second))!!.status);assertEquals(1,calls.size)
    }
    @Test fun cancellationDuringTransportSuppressesLateReplyAndNeverRetries(){
        signIn();val d=NativeAiDispatch(gateway,false)
        val w=d.begin("id-1","identify",imageBody(1)).work!!
        callback={d.cancel("id-1")}
        assertNull(d.finish(w,d.run(w)));assertEquals(1,calls.size)
    }
    @Test fun accountSwitchBeforeDispatchOrAfterNetworkNeverReturnsPreviousResult(){
        signIn(true);val d=NativeAiDispatch(gateway,true)
        val old=d.begin("id-1","identify",imageBody(1)).work!!
        signIn(true)
        assertEquals(401,d.finish(old,d.run(old))!!.status);assertTrue(calls.isEmpty())
        val current=d.begin("id-2","identify",imageBody(1)).work!!
        val returned=d.run(current);assertEquals(200,returned.status)
        session.signOut()
        assertEquals(401,d.finish(current,returned)!!.status);assertEquals(1,calls.size)
    }
    @Test fun pageChangeAndCloseDiscardRepliesAndDuplicateFinishCannotReappear(){
        signIn();val d=NativeAiDispatch(gateway,false)
        val w=d.begin("id-1","identify",imageBody(1)).work!!
        val result=d.run(w);d.invalidate();assertNull(d.finish(w,result));assertNull(d.finish(w,result))
        val next=d.begin("id-2","chat",chatBody()).work!!
        d.close();assertNull(d.finish(next,d.run(next)));assertEquals(503,d.begin("id-3","chat",chatBody()).error!!.status)
        assertEquals(1,calls.size)
    }
    @Test fun responseIncludesOnlyResultAndRemainingNotAccountOrPurchase(){
        signIn(true);val d=NativeAiDispatch(gateway,true)
        val w=d.begin("id-1","identify",imageBody(1)).work!!
        val body=JSONObject(NativeAiDispatch.response(w.id,d.finish(w,d.run(w))!!))
        assertEquals(setOf("id","status","body","remaining"),body.keys().asSequence().toSet())
        assertFalse(body.toString().contains("fixture-access"));assertFalse(body.toString().contains("fixture-purchase"))
    }
}
