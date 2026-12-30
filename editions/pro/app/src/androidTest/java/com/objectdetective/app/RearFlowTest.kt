package com.objectdetective.app

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.SystemClock
import android.provider.MediaStore
import android.widget.Button
import androidx.core.content.FileProvider
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assert.*
import org.junit.Test

class RearFlowTest {
    @Test fun captureCancelReopen() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val ctx = inst.targetContext
        inst.uiAutomation.grantRuntimePermission(ctx.packageName, android.Manifest.permission.CAMERA)
        val dir = File(ctx.cacheDir,"rear-capture").apply { mkdirs() }
        for (cancel in listOf(false,true,false)) {
            val file = File.createTempFile("test-", ".jpg", dir)
            val uri = FileProvider.getUriForFile(ctx,ctx.packageName+".capture",file)
            val intent = Intent(ctx,RearCaptureActivity::class.java).putExtra(MediaStore.EXTRA_OUTPUT,uri)
            ActivityScenario.launchActivityForResult<RearCaptureActivity>(intent).use { scenario ->
                val until = SystemClock.elapsedRealtime()+25000
                var clicked = false
                while (!clicked && SystemClock.elapsedRealtime()<until) {
                    SystemClock.sleep(250)
                    scenario.onActivity { activity ->
                        val views = ArrayList<android.view.View>()
                        activity.window.decorView.findViewsWithText(views,"Take photo",android.view.View.FIND_VIEWS_WITH_CONTENT_DESCRIPTION)
                        val shutter = views.filterIsInstance<Button>().single()
                        if (shutter.isEnabled) {
                            clicked = true
                            if (cancel) {
                                views.clear()
                                activity.window.decorView.findViewsWithText(views,"Cancel",android.view.View.FIND_VIEWS_WITH_TEXT)
                                views.filterIsInstance<Button>().single().performClick()
                            } else shutter.performClick()
                        }
                    }
                }
                assertTrue("No streaming preview",clicked)
                assertEquals(if (cancel) Activity.RESULT_CANCELED else Activity.RESULT_OK,scenario.result.resultCode)
                if (cancel) assertEquals(0L,file.length()) else {
                    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeFile(file.absolutePath,opts)
                    assertEquals("image/jpeg",opts.outMimeType)
                    assertTrue(opts.outWidth>0 && opts.outHeight>0)
                }
            }
            file.delete()
        }
    }
}
