package com.objectdetective.app

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.SystemClock
import android.provider.MediaStore
import android.widget.Button
import androidx.core.content.FileProvider
import android.app.Application
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.*
import org.junit.Test

class RearFlowTest {
    @Test fun captureCancelReopen() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val ctx = inst.targetContext
        val app = ctx.applicationContext as Application
        val main = Handler(Looper.getMainLooper())
        Log.i("ODTEST","starting capture test")
        val dir = File(ctx.cacheDir,"rear-capture").apply { mkdirs() }
        for (cancel in listOf(false,true,false)) {
            val file = File.createTempFile("test-", ".jpg", dir)
            val uri = FileProvider.getUriForFile(ctx,ctx.packageName+".capture",file)
            val intent = Intent(ctx,RearCaptureActivity::class.java).putExtra(MediaStore.EXTRA_OUTPUT,uri)
            val done = CountDownLatch(1)
            val problem = AtomicReference<Throwable?>(null)
            var clicked=false
            val listener=object : Application.ActivityLifecycleCallbacks {
                override fun onActivityCreated(a:Activity, b:Bundle?) {
                    if (a !is RearCaptureActivity) return
                    Log.i("ODTEST","created cancel=$cancel")
                    val until=SystemClock.elapsedRealtime()+25000
                    val poll=object:Runnable{
                        override fun run(){
                            if(a.isFinishing || a.isDestroyed) return
                            try {
                                check(SystemClock.elapsedRealtime()<until){"No streaming preview"}
                                val views=ArrayList<android.view.View>()
                                a.window.decorView.findViewsWithText(views,"Take photo",android.view.View.FIND_VIEWS_WITH_CONTENT_DESCRIPTION)
                                val shutter=views.filterIsInstance<Button>().single()
                                if (!shutter.isEnabled) { main.postDelayed(this,250);return }
                                Log.i("ODTEST","streaming cancel=$cancel")
                                if(cancel){
                                    views.clear()
                                    a.window.decorView.findViewsWithText(views,"Cancel",android.view.View.FIND_VIEWS_WITH_TEXT)
                                    clicked=views.filterIsInstance<Button>().single().performClick()
                                }else clicked=shutter.performClick()
                                Log.i("ODTEST","clicked=$clicked")
                            }catch(e:Throwable){problem.set(e);a.finish()}
                        }
                    }
                    main.postDelayed(poll,500)
                }
                override fun onActivityDestroyed(a:Activity){if(a is RearCaptureActivity)done.countDown()}
                override fun onActivityStarted(a:Activity){}
                override fun onActivityResumed(a:Activity){}
                override fun onActivityPaused(a:Activity){}
                override fun onActivityStopped(a:Activity){}
                override fun onActivitySaveInstanceState(a:Activity,b:Bundle){}
            }
            app.registerActivityLifecycleCallbacks(listener)
            try {
                ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                assertTrue("Activity failed to finish",done.await(40,TimeUnit.SECONDS))
                problem.get()?.let { throw it }
                assertTrue("No button interaction",clicked)
                Log.i("ODTEST","finished cancel=$cancel bytes="+file.length())
                if (cancel) assertEquals(0L,file.length()) else {
                    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeFile(file.absolutePath,opts)
                    assertEquals("image/jpeg",opts.outMimeType)
                    assertTrue(opts.outWidth>0 && opts.outHeight>0)
                }
            } finally { app.unregisterActivityLifecycleCallbacks(listener) }
            file.delete()
        }
    }
}
