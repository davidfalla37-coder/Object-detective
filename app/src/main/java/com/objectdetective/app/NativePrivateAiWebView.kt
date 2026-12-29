package com.objectdetective.app

import android.net.Uri
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.concurrent.Executors

/** Staged origin-scoped message bridge; never install it on file:// or on
 * external pages. The HTTPS local asset origin must not be activated until
 * existing local history/storage migration is designed and tested. */
internal class NativePrivateAiWebView(
    private val view:WebView,gateway:NativeAiGateway?,proEdition:Boolean
){
    companion object{
        const val ORIGIN="https://appassets.androidplatform.net"
        const val DOMAIN="appassets.androidplatform.net"
        const val PAGE="$ORIGIN/assets/index-2.html"
        const val NAME="AndroidPrivateAi"
        private val idPattern=Regex("[A-Za-z0-9_-]{1,70}")
    }
    private val loader=WebViewAssetLoader.Builder()
        .setDomain(DOMAIN).addPathHandler("/assets/",WebViewAssetLoader.AssetsPathHandler(view.context)).build()
    private val dispatch=NativeAiDispatch(gateway,proEdition)
    private val worker=Executors.newSingleThreadExecutor()
    private var installed=false
    private var closed=false
    init{
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            try{
                WebViewCompat.addWebMessageListener(view,NAME,setOf(ORIGIN),
                    object:WebViewCompat.WebMessageListener{
                        override fun onPostMessage(webView:WebView,message:WebMessageCompat,sourceOrigin:Uri,
                            isMainFrame:Boolean,replyProxy:JavaScriptReplyProxy){
                            if(closed||webView!==view||!isMainFrame||sourceOrigin.toString().trimEnd('/')!=ORIGIN||view.url!=PAGE)return
                            try{receive(message.data?:return,replyProxy)}catch(_:Exception){}
                        }
                    })
                installed=true
            }catch(_:Exception){/* Missing bridge remains fail-closed on the protected asset origin. */}
        }
    }
    private fun reply(proxy:JavaScriptReplyProxy,id:String,result:NativeAiGateway.Result){
        if(closed||view.url!=PAGE)return
        try{proxy.postMessage(NativeAiDispatch.response(id,result))}catch(_:Exception){}
    }
    private fun receive(raw:String,proxy:JavaScriptReplyProxy){
        if(raw.length>NativeAiGateway.MAX_REQUEST_BYTES+4096)return
        val message=JSONObject(raw)
        val id=message.opt("id") as? String?:return
        if(!idPattern.matches(id))return
        val operation=message.opt("operation") as? String?:return
        if(operation=="cancel"){
            if(message.keys().asSequence().all{it in setOf("id","operation")})dispatch.cancel(id)
            return
        }
        val payload=message.optJSONObject("payload")
        if(payload==null||message.keys().asSequence().any{it !in setOf("id","operation","payload")}){
            reply(proxy,id,NativeAiDispatch.error(400,"invalid_request"));return
        }
        val admission=dispatch.begin(id,operation,payload.toString())
        admission.error?.let{reply(proxy,id,it);return}
        val work=admission.work?:return
        try{
            worker.execute{
                val result=try{dispatch.run(work)}catch(_:Exception){NativeAiDispatch.error(503,"investigation_unavailable")}
                view.post{
                    dispatch.finish(work,result)?.let{reply(proxy,id,it)}
                }
            }
        }catch(_:Exception){
            dispatch.finish(work,NativeAiDispatch.error(503,"investigation_unavailable"))?.let{reply(proxy,id,it)}
        }
    }
    private fun blocked()=WebResourceResponse("text/plain","UTF-8",403,"Forbidden",
        mapOf("Cache-Control" to "no-store"),ByteArrayInputStream(ByteArray(0)))
    fun intercept(uri:Uri):WebResourceResponse?{
        if(uri.host==DOMAIN)return loader.shouldInterceptRequest(uri)?:blocked()
        // Defence in depth: private-mode WebView must not bypass the new quota
        // gate through the old public model functions or legacy recovery-key API.
        if(uri.host?.endsWith(".supabase.co")==true&&
            (uri.path?.startsWith("/functions/v1/investigate-object")==true||
             uri.path=="/functions/v1/founding-tester-entitlement"))return blocked()
        return null
    }
    fun pageChanged(){dispatch.invalidate()}
    fun close(){
        closed=true;dispatch.close();worker.shutdownNow()
        if(installed)try{WebViewCompat.removeWebMessageListener(view,NAME)}catch(_:Exception){}
    }
}
