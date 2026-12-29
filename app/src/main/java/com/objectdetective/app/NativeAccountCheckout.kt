package com.objectdetective.app

import android.app.Activity
import android.app.AlertDialog
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.widget.EditText
import android.widget.Toast
import java.net.URL
import java.util.concurrent.Executors

// Staging only: no JS receives account identifiers, credentials or purchases.
// The current builds cannot create this controller (hardcoded disabled).
internal class NativeAccountCheckout private constructor(
    private val activity:Activity,private val auth:NativeAccountAuth,
    private val endpoint:URL,private val productId:String,aiTransport:NativeAiGateway.Transport
) {
    private val handler=Handler(Looper.getMainLooper())
    private val worker=Executors.newSingleThreadExecutor()
    private val store=NativeRecoveryStore(activity)
    private val session=NativeCheckoutSession()
    val aiGateway=NativeAiGateway(session,aiTransport)
    private var checkout:PlayCheckout?=null
    private var checkoutTicket:NativeCheckoutSession.Ticket?=null
    private var dialog:AlertDialog?=null
    private var generation=0L
    private var busy=false
    private var closed=false
    private fun alive()=!closed&&!activity.isFinishing&&!activity.isDestroyed
    private fun toast(message:String){if(alive())Toast.makeText(activity,message,Toast.LENGTH_LONG).show()}
    private fun open(builder:AlertDialog.Builder){
        if(!alive())return
        dialog?.dismiss()
        dialog=builder.create().also{d->d.setOnDismissListener{if(dialog===d)dialog=null};d.show()}
    }
    // Completion and credential adoption happen only on main thread and
    // only in the generation that started the operation.
    private fun <T> work(task:()->T,done:(T)->Unit){
        if(!alive()||busy)return
        busy=true
        val attempt=++generation
        worker.execute{
            try{
                val result=task()
                handler.post{if(alive()&&attempt==generation){busy=false;done(result)}}
            }catch(_:Exception){
                handler.post{if(alive()&&attempt==generation){busy=false;toast("Account service unavailable. Please try again.")}}
            }
        }
    }
    fun show():Boolean{
        if(!alive())return false
        if(dialog?.isShowing==true)return true
        if(busy){toast("Checking your account. Please wait.");return true}
        val ticket=session.current()
        if(ticket!=null){showMenu(ticket);return true}
        resetCheckout()
        work({store.read()?.let{auth.refresh(it)}}){result->
            when(result){
                null->promptEmail()
                is NativeAccountAuth.RefreshResult.Verified->adopt(result.login)
                NativeAccountAuth.RefreshResult.Rejected->{store.clear();promptEmail()}
                NativeAccountAuth.RefreshResult.Unavailable->open(AlertDialog.Builder(activity)
                    .setTitle("Account unavailable")
                    .setMessage("Your saved account could not be checked. Try again when connected, or sign in again.")
                    .setPositiveButton("Try again"){_,_->handler.post{show()}}
                    .setNeutralButton("Sign in again"){_,_->handler.post{promptEmail()}}
                    .setNegativeButton("Cancel",null))
            }
        }
        return true
    }
    private fun promptEmail(){
        val input=EditText(activity).apply{
            inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            hint="Email address";isSingleLine=true
        }
        open(AlertDialog.Builder(activity).setTitle("Sign in to Object Detective")
            .setMessage("Use the same email to restore your subscription on another device. We'll email you a sign-in code.")
            .setView(input).setNegativeButton("Cancel",null).setPositiveButton("Send code"){_,_->
                val email=NativeAccountAuth.normalizeEmail(input.text.toString())
                if(email==null){toast("Enter a valid email address.");handler.post{promptEmail()}}
                else{toast("Requesting sign-in code…");work({auth.sendCode(email)}){ok->
                    if(ok)promptCode(email)else{toast("The code could not be sent. Please try again later.");promptEmail()}
                }}
            })
    }
    private fun promptCode(email:String){
        val input=EditText(activity).apply{
            inputType=InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
            hint="Email code";isSingleLine=true
        }
        open(AlertDialog.Builder(activity).setTitle("Enter your email code")
            .setMessage("Check your email. Never share your sign-in code.")
            .setView(input).setNegativeButton("Cancel",null)
            .setNeutralButton("Change email"){_,_->handler.post{promptEmail()}}
            .setPositiveButton("Verify"){_,_->
                val code=input.text.toString().trim();input.text.clear()
                if(!code.matches(Regex("[0-9]{6,10}"))){toast("Enter the code from your email.");handler.post{promptCode(email)}}
                else{toast("Checking your sign-in code…");work({auth.verifyCode(email,code)}){login->
                    if(login!=null)adopt(login)else{toast("The code could not be verified. Try again or request another code.");promptCode(email)}
                }}
            })
    }
    private fun adopt(login:NativeAccountAuth.VerifiedLogin){
        resetCheckout()
        val persisted=store.write(login.recovery())
        val ticket=try{session.installVerifiedAccount(login.userId,login.bearer,login.expiresAt)}
            catch(_:Exception){store.clear();toast("Please sign in again.");promptEmail();return}
        if(!persisted)toast("This device could not save account recovery. Keep your email available to sign in again.")
        showMenu(ticket)
    }
    private fun showMenu(ticket:NativeCheckoutSession.Ticket){
        if(!session.isCurrent(ticket)){handler.post{show()};return}
        open(AlertDialog.Builder(activity).setTitle("Object Detective Pro")
            .setItems(arrayOf("View subscription plans","Restore purchases","Sign out")){_,index->
                when(index){0->checkoutFor(ticket)?.showPlans();1->checkoutFor(ticket)?.restore();2->signOut()}
            }.setNegativeButton("Close",null))
    }
    private fun checkoutFor(ticket:NativeCheckoutSession.Ticket):PlayCheckout?{
        if(!session.isCurrent(ticket)){handler.post{show()};return null}
        if(checkoutTicket!==ticket){
            resetCheckout()
            checkout=PlayCheckout(activity,endpoint,session,ticket,endpoint.host,productId,true,::toast)
            checkoutTicket=ticket
        }
        return checkout
    }
    private fun resetCheckout(){checkout?.close();checkout=null;checkoutTicket=null}
    private fun signOut(){
        val bearer=session.current()?.bearer
        ++generation
        resetCheckout()
        session.signOut();store.clear();busy=false
        toast("Signed out on this device.")
        if(bearer!=null)work({auth.signOut(bearer)}){}
    }
    fun close(){
        closed=true;++generation;dialog?.dismiss();dialog=null;resetCheckout();session.signOut();worker.shutdownNow()
    }
    companion object{
        fun create(activity:Activity,enabled:Boolean,origin:String,key:String,billingUrl:String,productId:String):NativeAccountCheckout?{
            if(!enabled||activity.packageName!="com.objectdetective.app")return null
            return try{
                val auth=NativeAccountAuth(SupabaseNativeAuthTransport(origin,key))
                val authOrigin=URL(origin);val endpoint=URL(billingUrl)
                require(endpoint.protocol=="https"&&endpoint.host==authOrigin.host&&endpoint.userInfo==null&&
                    endpoint.query==null&&endpoint.ref==null&&endpoint.port in listOf(-1,443)&&
                    endpoint.path.matches(Regex("/functions/v1/[a-z0-9-]+")))
                require(productId.matches(Regex("[a-z0-9][a-z0-9._]{0,99}")))
                NativeAccountCheckout(activity,auth,endpoint,productId,SupabaseNativeAiTransport(origin,key))
            }catch(_:Exception){null}
        }
    }
}
