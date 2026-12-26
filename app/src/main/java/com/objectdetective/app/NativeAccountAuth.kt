package com.objectdetective.app

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.URI
import java.time.Instant
import javax.net.ssl.HttpsURLConnection

// Native-only email-code login. Validate identity through the provider rather
// than trusting client-decoded JWT claims. No secrets are exposed to WebView.
internal class NativeAccountAuth(private val transport:Transport, private val now:()->Instant=Instant::now) {
    internal class Reply(val status:Int,val json:JSONObject?)
    internal fun interface Transport {
        fun request(method:String,path:String,body:JSONObject?,bearer:String?):Reply
    }
    internal class Recovery(val userId:String,val refreshToken:String)
    internal class VerifiedLogin(val userId:String,val bearer:String,val refreshToken:String,val expiresAt:Instant) {
        fun recovery()=Recovery(userId,refreshToken)
    }
    internal sealed class RefreshResult {
        class Verified(val login:VerifiedLogin):RefreshResult()
        object Rejected:RefreshResult()
        object Unavailable:RefreshResult()
    }
    companion object {
        internal fun normalizeEmail(value:String):String? {
            val email=value.trim()
            return email.takeIf{it.length in 3..254&&!it.any{c->c.isWhitespace()||c.isISOControl()}&&Regex("[^@]+@[^@]+\\.[^@]+").matches(it)}
        }
        internal fun validToken(value:String)=value.isNotBlank()&&value.length<=8185&&value.none{it.isWhitespace()||it.isISOControl()}
        internal fun validUserId(value:String)=value.isNotBlank()&&value.length<=256&&value.none{it.isWhitespace()||it.isISOControl()}
    }
    fun sendCode(email:String):Boolean {
        val clean=normalizeEmail(email)?:return false
        return try{transport.request("POST","/auth/v1/otp",JSONObject().put("email",clean).put("create_user",true),null).status in 200..299}
        catch(_:Exception){false}
    }
    fun verifyCode(email:String,code:String):VerifiedLogin? {
        val clean=normalizeEmail(email)?:return null
        if(!code.matches(Regex("[0-9]{6,10}")))return null
        return try{
            val result=transport.request("POST","/auth/v1/verify",JSONObject().put("email",clean).put("token",code).put("type","email"),null)
            if(result.status==200)verified(result.json,null,clean)else null
        }catch(_:Exception){null}
    }
    fun refresh(recovery:Recovery):RefreshResult {
        if(!validUserId(recovery.userId)||!validToken(recovery.refreshToken))return RefreshResult.Rejected
        return try{
            val result=transport.request("POST","/auth/v1/token?grant_type=refresh_token",JSONObject().put("refresh_token",recovery.refreshToken),null)
            when(result.status){
                400,401,403->RefreshResult.Rejected
                200->verified(result.json,recovery.userId,null)?.let{RefreshResult.Verified(it)}?:RefreshResult.Unavailable
                else->RefreshResult.Unavailable
            }
        }catch(_:Exception){RefreshResult.Unavailable}
    }
    fun signOut(bearer:String) {
        if(validToken(bearer))try{transport.request("POST","/auth/v1/logout?scope=local",JSONObject(),bearer)}catch(_:Exception){}
    }
    private fun verified(record:JSONObject?,expectedUserId:String?,expectedEmail:String?):VerifiedLogin? {
        record?:return null
        val bearer=record.opt("access_token") as? String?:return null
        val refresh=record.opt("refresh_token") as? String?:return null
        val rawTtl=record.opt("expires_in") as? Number?:return null
        val ttl=rawTtl.toLong()
        if(!validToken(bearer)||!validToken(refresh)||ttl !in 1..604800||rawTtl.toDouble()!=ttl.toDouble())return null
        val reply=transport.request("GET","/auth/v1/user",null,bearer)
        val user=reply.json?:return null
        if(reply.status!=200||user.opt("is_anonymous")!=false)return null
        val id=user.opt("id") as? String?:return null
        if(!validUserId(id)||expectedUserId!=null&&expectedUserId!=id)return null
        val mail=user.opt("email") as? String?:return null
        if(normalizeEmail(mail)==null||expectedEmail!=null&&!expectedEmail.equals(mail,ignoreCase=true))return null
        val confirmed=user.opt("email_confirmed_at") as? String?:return null
        try{Instant.parse(confirmed)}catch(_:Exception){return null}
        val returnedUser=record.optJSONObject("user")
        if(returnedUser!=null&&returnedUser.opt("id")!=id)return null
        return VerifiedLogin(id,bearer,refresh,now().plusSeconds(ttl))
    }
}
internal class SupabaseNativeAuthTransport(projectOrigin:String,private val publishableKey:String):NativeAccountAuth.Transport {
    private val origin=URI(projectOrigin)
    init{
        require(origin.scheme=="https"&&origin.host?.matches(Regex("[a-z0-9-]+\\.supabase\\.co"))==true&&
            origin.userInfo==null&&origin.port in listOf(-1,443)&&origin.path in listOf("","/")&&origin.query==null&&origin.fragment==null)
        require(publishableKey.matches(Regex("sb_publishable_[A-Za-z0-9_-]{16,200}")))
    }
    override fun request(method:String,path:String,body:JSONObject?,bearer:String?):NativeAccountAuth.Reply {
        require((method=="GET"&&path=="/auth/v1/user"&&body==null&&bearer!=null)||
            (method=="POST"&&path in setOf("/auth/v1/otp","/auth/v1/verify","/auth/v1/token?grant_type=refresh_token")&&body!=null&&bearer==null)||
            (method=="POST"&&path=="/auth/v1/logout?scope=local"&&body!=null&&bearer!=null))
        require(bearer==null||NativeAccountAuth.validToken(bearer))
        val connection=origin.resolve(path).toURL().openConnection() as HttpsURLConnection
        try{
            connection.instanceFollowRedirects=false
            connection.requestMethod=method
            connection.connectTimeout=8000
            connection.readTimeout=15000
            connection.setRequestProperty("apikey",publishableKey)
            connection.setRequestProperty("Accept","application/json")
            connection.setRequestProperty("Cache-Control","no-store")
            if(bearer!=null)connection.setRequestProperty("Authorization","Bearer "+bearer)
            if(body!=null){
                val bytes=body.toString().toByteArray(Charsets.UTF_8)
                require(bytes.size<=16384)
                connection.doOutput=true
                connection.setRequestProperty("Content-Type","application/json")
                connection.outputStream.use{it.write(bytes)}
            }
            val status=connection.responseCode
            if(status !in 200..299)return NativeAccountAuth.Reply(status,null)
            val response=ByteArrayOutputStream()
            connection.inputStream.use{stream->
                val buffer=ByteArray(4096)
                while(true){val n=stream.read(buffer);if(n<0)break
                    if(response.size()+n>65536)return NativeAccountAuth.Reply(502,null)
                    response.write(buffer,0,n)
                }
            }
            return NativeAccountAuth.Reply(status,if(response.size()==0)null else JSONObject(response.toString("UTF-8")))
        }finally{connection.disconnect()}
    }
}
