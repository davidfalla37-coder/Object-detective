package com.objectdetective.app

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.URI
import java.time.Instant
import javax.net.ssl.HttpsURLConnection

// No WebView or UI receives a bearer or Play token. Each fixed operation is
// routed to a private, individually authenticated and quota-gated server handler.
// This gateway is staged; no private endpoint is deployed/activated by this code.
internal class NativeAiGateway(
    private val session:NativeCheckoutSession,
    private val transport:Transport,
    private val now:()->Instant=Instant::now
) {
    internal enum class Route(val functionName:String,val mode:String?,val photoLimit:Int){
        STATUS("od-entitlement-status",null,0),
        FREE_IDENTIFY("od-private-free-identify","multi-angle-accuracy",5),
        PRO_IDENTIFY("od-private-pro-identify","multi-angle-accuracy",15),
        FREE_CHAT("od-private-free-chat","chat",0),
        PRO_CHAT("od-private-pro-chat","chat",0)
    }
    internal enum class Tier { FREE, PRO, COMPLIMENTARY }
    internal class Reply(val status:Int,val json:JSONObject?,val remaining:String?=null)
    internal fun interface Transport {
        fun send(route:Route,body:JSONObject,bearer:String):Reply
    }
    internal class Status(val tier:Tier,val validUntil:Instant)
    internal class Result(val status:Int,val json:JSONObject,val remaining:Int?=null)
    companion object {
        const val MAX_REQUEST_BYTES=20*1024*1024
        const val MAX_RESPONSE_BYTES=4*1024*1024
        private val safeErrors=setOf("unauthorized","invalid_request","invalid_json","request_too_large","pro_required","purchase_not_verified",
            "purchase_not_complete","purchase_not_bound","restore_required","billing_unavailable","entitlement_unavailable",
            "authentication_unavailable","entitlement_or_usage_unavailable","usage_unavailable","monthly_limit_reached","daily_service_capacity_reached",
            "model_unavailable","investigation_unavailable","access_unavailable")
        private fun failure(status:Int,reason:String)=Result(status,JSONObject().put("error",reason))
    }
    fun captureCredentials()=session.credentialsForAi()
    fun same(expected:NativeCheckoutSession.RequestCredentials):Boolean {
        val current=session.credentialsForAi()?:return false
        return current.ticket===expected.ticket&&current.purchaseToken==expected.purchaseToken
    }
    fun status():Status?{
        val credentials=session.credentialsForAi()?:return null
        return try{
            val body=JSONObject()
            credentials.purchaseToken?.let{body.put("purchaseToken",it)}
            val reply=transport.send(Route.STATUS,body,credentials.ticket.bearer)
            if(!same(credentials)||reply.status!=200)return null
            val info=reply.json?:return null
            if(info.opt("accountId")!=credentials.ticket.accountId)return null
            val tier=when(info.opt("tier")){
                "free"->Tier.FREE
                "pro"->if(credentials.purchaseToken!=null)Tier.PRO else return null
                "complimentary"->Tier.COMPLIMENTARY
                else->return null
            }
            val expiry=Instant.parse(info.opt("validUntil") as? String?:return null)
            val time=now()
            if(!expiry.isAfter(time)||expiry.isAfter(time.plusSeconds(120)))return null
            Status(tier,minOf(expiry,credentials.ticket.expiresAt))
        }catch(_:Exception){null}
    }
    fun execute(route:Route,rawPayload:String,expected:NativeCheckoutSession.RequestCredentials?=captureCredentials()):Result{
        val credentials=expected?:return failure(401,"unauthorized")
        if(!same(credentials))return failure(401,"unauthorized")
        if(route.mode==null||rawPayload.length>MAX_REQUEST_BYTES)return failure(400,"invalid_request")
        val payload=try{JSONObject(rawPayload)}catch(_:Exception){return failure(400,"invalid_request")}
        val allowed=if(route.photoLimit>0)setOf("mode","images","photoCount","extractedEvidence")
            else setOf("mode","question","context","messages")
        if(payload.keys().asSequence().any{it !in allowed}||payload.opt("mode")!=route.mode)return failure(400,"invalid_request")
        if(route.photoLimit>0){
            val count=payload.opt("photoCount") as? Number?:return failure(400,"invalid_request")
            val n=count.toInt()
            if(count.toDouble()!=n.toDouble()||n !in 1..route.photoLimit)return failure(400,"invalid_request")
            val images=payload.optJSONArray("images")?:return failure(400,"invalid_request")
            if(images.length()!=(if(n<=5)n else (n+2)/3))return failure(400,"invalid_request")
        }
        credentials.purchaseToken?.let{payload.put("purchaseToken",it)}
        if(payload.toString().toByteArray(Charsets.UTF_8).size>MAX_REQUEST_BYTES)return failure(413,"request_too_large")
        return try{
            if(!same(credentials))return failure(401,"unauthorized")
            val reply=transport.send(route,payload,credentials.ticket.bearer)
            if(!same(credentials))return failure(401,"unauthorized")
            val json=reply.json
            if(reply.status==200&&json!=null){
                val remaining=reply.remaining?.toIntOrNull()
                if(remaining==null||remaining !in 0..29)return failure(502,"investigation_unavailable")
                // An upstream model response must not expose native credential
                // fields to callers; these are not part of the model contract.
                for(key in listOf("purchaseToken","access_token","refresh_token","authorization","accountId"))json.remove(key)
                Result(200,json,remaining)
            }else{
                val reason=json?.opt("error") as? String
                failure(if(reply.status in setOf(400,401,403,413,429,502,503))reply.status else 503,
                    if(reason!=null&&reason in safeErrors)reason else "investigation_unavailable")
            }
        }catch(_:Exception){failure(503,"investigation_unavailable")}
    }
}

internal class SupabaseNativeAiTransport(projectOrigin:String,private val publishableKey:String):NativeAiGateway.Transport {
    private val origin=URI(projectOrigin)
    init{
        require(origin.scheme=="https"&&origin.host?.matches(Regex("[a-z0-9-]+\\.supabase\\.co"))==true&&
            origin.userInfo==null&&origin.port in listOf(-1,443)&&origin.path in listOf("","/")&&origin.query==null&&origin.fragment==null)
        require(publishableKey.matches(Regex("sb_publishable_[A-Za-z0-9_-]{16,200}")))
    }
    override fun send(route:NativeAiGateway.Route,body:JSONObject,bearer:String):NativeAiGateway.Reply {
        require(NativeAccountAuth.validToken(bearer))
        val bytes=body.toString().toByteArray(Charsets.UTF_8)
        require(bytes.size<=NativeAiGateway.MAX_REQUEST_BYTES)
        val connection=origin.resolve("/functions/v1/"+route.functionName).toURL().openConnection() as HttpsURLConnection
        try{
            connection.instanceFollowRedirects=false
            connection.requestMethod="POST"
            connection.connectTimeout=8000
            connection.readTimeout=if(route==NativeAiGateway.Route.STATUS)15000 else 85000
            connection.setRequestProperty("Authorization","Bearer "+bearer)
            connection.setRequestProperty("apikey",publishableKey)
            connection.setRequestProperty("Content-Type","application/json")
            connection.setRequestProperty("Accept","application/json")
            connection.setRequestProperty("Cache-Control","no-store")
            connection.doOutput=true;connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use{it.write(bytes)}
            val status=connection.responseCode
            if(status in 300..399)return NativeAiGateway.Reply(503,null)
            val response=ByteArrayOutputStream()
            val input=if(status in 200..299)connection.inputStream else connection.errorStream
            input?.use{stream->
                val buffer=ByteArray(8192)
                while(true){val n=stream.read(buffer);if(n<0)break
                    if(response.size()+n>NativeAiGateway.MAX_RESPONSE_BYTES)return NativeAiGateway.Reply(502,null)
                    response.write(buffer,0,n)
                }
            }
            val json=if(response.size()==0)null else JSONObject(response.toString("UTF-8"))
            return NativeAiGateway.Reply(status,json,connection.getHeaderField("x-od-remaining"))
        }finally{connection.disconnect()}
    }
}
