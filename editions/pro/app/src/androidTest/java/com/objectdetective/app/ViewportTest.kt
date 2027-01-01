package com.objectdetective.app

import android.content.Intent
import android.graphics.Insets
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.WebView
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test

class ViewportTest {
    @Test fun barsCutoutKeyboardAndReset() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val intent = Intent(inst.targetContext, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val activity = inst.startActivitySync(intent)
        try {
            inst.waitForIdleSync()
            inst.runOnMainSync {
                val root = activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup
                assertTrue(root.getChildAt(0) is WebView)
                val real = requireNotNull(root.rootWindowInsets)
                val bars = real.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                assertTrue(root.paddingTop >= bars.top && root.paddingBottom >= bars.bottom)
                fun apply(left: Int, keyboard: Int, bottom: Int) {
                    val simulated = WindowInsets.Builder()
                        .setInsets(WindowInsets.Type.statusBars(), Insets.of(0,54,0,0))
                        .setInsets(WindowInsets.Type.navigationBars(), Insets.of(0,0,0,bottom))
                        .setInsets(WindowInsets.Type.displayCutout(), Insets.of(left,0,0,0))
                        .setInsets(WindowInsets.Type.ime(), Insets.of(0,0,0,keyboard))
                        .setVisible(WindowInsets.Type.ime(), keyboard > 0)
                        .build()
                    assertTrue(root.dispatchApplyWindowInsets(simulated).isConsumed)
                    assertEquals(listOf(left,54,0,maxOf(bottom,keyboard)),
                        listOf(root.paddingLeft,root.paddingTop,root.paddingRight,root.paddingBottom))
                }
                apply(0,0,44)
                apply(75,540,44)
                apply(75,540,44)
                apply(0,0,18)
                root.dispatchApplyWindowInsets(real)
            }
        } finally {
            inst.runOnMainSync { activity.finish() }
        }
    }
}
