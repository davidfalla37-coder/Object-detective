package com.objectdetective.app

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class NativeAccountAuthTest {
    private val now=Instant.parse("2026-12-26T20:00:00Z")
    private val email="test@example.invalid"
    private val id="provider-authenticated-id"
    private val access="access-test-secret"
    private val refresh="rotated-test-secret"
    private class Call(val method:String,val path:String,val body:JSONObject?,val bearer:String?)
    private class Fake:NativeAccountAuth.Transport {
        val calls=mutableListOf<Call>()
        val replies=ArrayDeque<NativeAccountAuth.Reply>()
        override fun request(method:String,path:String,body:JSONObject?,bearer:String?):NativeAccountAuth.Reply{
            calls.add(Call(method,path,body,bearer));return replies.removeFirst()
        }
        fun add(status:Int,json:JSONObject?=null){replies.add(NativeAccountAuth.Reply(status,json))}
    }
    private fun token()=JSONObject().put("access_token",access).put("refresh_token",refresh).put("expires_in",3600).put("user",JSONObject().put("id",id))
    private fun user()=JSONObject().put("id",id).put("email",email).put("is_anonymous",false).put("email_confirmed_at","2026-12-26T19:59:00Z")
    private fun auth(fake:Fake)=NativeAccountAuth(fake){now}
    @Test fun explicitOtpRequestDoesNotSendCredentials(){
        val f=Fake();f.add(200);assertTrue(auth(f).sendCode("  "+email+" "))
        val c=f.calls.single()
        assertEquals("POST",c.method);assertEquals("/auth/v1/otp",c.path)
        assertEquals(email,c.body!!.getString("email"));assertTrue(c.body.getBoolean("create_user"));assertNull(c.bearer)
    }
    @Test fun malformedEmailAndCodeNeverRequestNetwork(){
        val f=Fake();val a=auth(f)
        for(bad in listOf("","abc","a@b","a b@example.invalid","a\n@example.invalid")){
            assertFalse(a.sendCode(bad));assertNull(a.verifyCode(bad,"123456"))
        }
        for(code in listOf("123","12345x","12345678901","123 456"))assertNull(a.verifyCode(email,code))
        assertTrue(f.calls.isEmpty())
    }
    @Test fun codeVerificationIndependentlyChecksProviderIdentity(){
        val f=Fake();f.add(200,token());f.add(200,user())
        val login=auth(f).verifyCode(email.uppercase(),"123456")!!
        assertEquals(id,login.userId);assertEquals(access,login.bearer);assertEquals(refresh,login.refreshToken)
        assertEquals(now.plusSeconds(3600),login.expiresAt)
        assertEquals(listOf("/auth/v1/verify","/auth/v1/user"),f.calls.map{it.path})
        assertEquals("email",f.calls[0].body!!.getString("type"));assertEquals("123456",f.calls[0].body!!.getString("token"))
        assertEquals(access,f.calls[1].bearer);assertNull(f.calls[1].body)
        assertFalse(login.toString().contains(access));assertFalse(login.recovery().toString().contains(refresh))
    }
    @Test fun incompleteOrMalformedSessionRejectedBeforeUserRequest(){
        val malformed=listOf(token().put("access_token",""),token().put("access_token",42),token().put("access_token","a b"),
            token().put("access_token","a".repeat(8186)),token().put("refresh_token",true),
            token().put("expires_in",0),token().put("expires_in",3600.5),token().put("expires_in","3600"),token().put("expires_in",604801))
        for(record in malformed){
            val f=Fake();f.add(200,record);assertNull(auth(f).verifyCode(email,"123456"));assertEquals(1,f.calls.size)
        }
    }
    @Test fun anonymousUnconfirmedAndMismatchedUsersCannotLogIn(){
        val malformed=listOf(user().put("is_anonymous",true),user().put("is_anonymous","false"),
            user().apply{remove("is_anonymous")},user().put("email_confirmed_at",JSONObject.NULL),
            user().put("email_confirmed_at","not-a-date"),user().put("email","other@example.invalid"),
            user().put("id","other"),user().put("id",42))
        for(record in malformed){
            val f=Fake();f.add(200,token());f.add(200,record)
            assertNull(auth(f).verifyCode(email,"123456"));assertEquals(2,f.calls.size)
        }
        val f=Fake();f.add(200,token());f.add(401,user());assertNull(auth(f).verifyCode(email,"123456"))
    }
    @Test fun refreshRotatesAndRevalidatesAccount(){
        val f=Fake();f.add(200,token());f.add(200,user())
        val result=auth(f).refresh(NativeAccountAuth.Recovery(id,"old-refresh")) as NativeAccountAuth.RefreshResult.Verified
        assertEquals(refresh,result.login.recovery().refreshToken);assertEquals(id,result.login.userId)
        assertEquals("/auth/v1/token?grant_type=refresh_token",f.calls[0].path)
        assertEquals("old-refresh",f.calls[0].body!!.getString("refresh_token"));assertEquals("/auth/v1/user",f.calls[1].path)
    }
    @Test fun refreshDistinguishesRevokedFromTemporaryAndAccountMismatch(){
        for(status in listOf(400,401,403,429,500)){
            val f=Fake();f.add(status);val result=auth(f).refresh(NativeAccountAuth.Recovery(id,"old-refresh"))
            if(status in listOf(400,401,403))assertSame(NativeAccountAuth.RefreshResult.Rejected,result)
            else assertSame(NativeAccountAuth.RefreshResult.Unavailable,result)
        }
        val f=Fake();f.add(200,token());f.add(200,user())
        assertSame(NativeAccountAuth.RefreshResult.Unavailable,auth(f).refresh(NativeAccountAuth.Recovery("different-id","old-refresh")))
        val invalid=Fake();assertSame(NativeAccountAuth.RefreshResult.Rejected,auth(invalid).refresh(NativeAccountAuth.Recovery(id,"not valid")))
        assertTrue(invalid.calls.isEmpty())
    }
    @Test fun transportRejectsUnexpectedOriginsAndPrivilegedKeysBeforeNetwork(){
        val key="sb_publishable_12345678901234567890"
        fun rejected(o:String,k:String){
            try{SupabaseNativeAuthTransport(o,k);fail("Unexpected configuration accepted")}catch(_:IllegalArgumentException){}
        }
        for(origin in listOf("http://test.supabase.co","https://test.supabase.co.evil.invalid","https://test.supabase.co@evil.invalid",
            "https://test.supabase.co:444","https://test.supabase.co/path","https://test.supabase.co?x=1","https://test.supabase.co/#fragment"))rejected(origin,key)
        for(secret in listOf("","sb_secret_12345678901234567890","eyJ.test.signature"))rejected("https://test.supabase.co",secret)
        val transport=SupabaseNativeAuthTransport("https://test.supabase.co",key)
        try{transport.request("GET","/rest/v1/private",null,access);fail("Unexpected path accepted")}catch(_:IllegalArgumentException){}
    }
    @Test fun signoutUsesLocalScopeAndCannotExposeCredentialInStatus(){
        val f=Fake();f.add(204);val a=auth(f);a.signOut(access)
        assertEquals("/auth/v1/logout?scope=local",f.calls.single().path);assertEquals(access,f.calls.single().bearer)
        a.signOut("not valid");assertEquals(1,f.calls.size)
    }
}
