package com.objectdetective.app

import org.json.JSONObject

/** Single in-flight operation per protected WebView. Cancelling suppresses
 * delivery but does not promise to reverse an already reserved server unit. */
internal class NativeAiDispatch(
    private val gateway:NativeAiGateway?,
    private val proEdition:Boolean
){
    internal class Work(
        val id:String,val route:NativeAiGateway.Route,val payload:String,
        val credentials:NativeCheckoutSession.RequestCredentials
    ){
        @Volatile var cancelled=false
            internal set
    }
    internal class Admission(val work:Work?=null,val error:NativeAiGateway.Result?=null)
    private var active:Work?=null
    private var closed=false
    private val idPattern=Regex("[A-Za-z0-9_-]{1,70}")
    companion object{
        fun error(status:Int,reason:String)=NativeAiGateway.Result(status,JSONObject().put("error",reason))
        fun response(id:String,result:NativeAiGateway.Result):String{
            val out=JSONObject().put("id",id).put("status",result.status).put("body",result.json)
            result.remaining?.let{out.put("remaining",it)}
            return out.toString()
        }
    }
    @Synchronized fun begin(id:String,operation:String,payload:String):Admission{
        if(closed||gateway==null)return Admission(error=error(503,"investigation_unavailable"))
        if(!idPattern.matches(id)||payload.length>NativeAiGateway.MAX_REQUEST_BYTES)return Admission(error=error(400,"invalid_request"))
        val route=when(operation){
            "identify"->if(proEdition)NativeAiGateway.Route.PRO_IDENTIFY else NativeAiGateway.Route.FREE_IDENTIFY
            "chat"->if(proEdition)NativeAiGateway.Route.PRO_CHAT else NativeAiGateway.Route.FREE_CHAT
            else->return Admission(error=error(400,"invalid_request"))
        }
        if(active!=null)return Admission(error=error(503,"busy"))
        val credentials=gateway.captureCredentials()?:return Admission(error=error(401,"unauthorized"))
        return Admission(work=Work(id,route,payload,credentials).also{active=it})
    }
    @Synchronized fun cancel(id:String){if(active?.id==id)active?.cancelled=true}
    @Synchronized fun invalidate(){active?.cancelled=true}
    @Synchronized fun close(){closed=true;invalidate()}
    fun run(work:Work):NativeAiGateway.Result{
        if(work.cancelled)return error(503,"investigation_unavailable")
        return gateway?.execute(work.route,work.payload,work.credentials)?:error(503,"investigation_unavailable")
    }
    // Main-thread completion rechecks credentials again; a logout or reauth
    // between transport return and WebView callback must not expose old data.
    @Synchronized fun finish(work:Work,result:NativeAiGateway.Result):NativeAiGateway.Result?{
        if(active!==work)return null
        active=null
        if(closed||work.cancelled)return null
        if(gateway?.same(work.credentials)!=true)return error(401,"unauthorized")
        return result
    }
}
