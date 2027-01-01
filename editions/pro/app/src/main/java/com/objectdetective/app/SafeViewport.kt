package com.objectdetective.app

import android.graphics.Color
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

// The native root owns all safe space, including the keyboard. Consuming
// insets here prevents a second offset inside the WebView or camera preview.
internal fun ComponentActivity.installViewport(root: View, dark: Boolean) {
    val style = if (dark) SystemBarStyle.dark(Color.TRANSPARENT)
                else SystemBarStyle.light(Color.TRANSPARENT, Color.BLACK)
    enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = style)
    root.setBackgroundColor(if (dark) Color.BLACK else Color.WHITE)
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
        val safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() or
            WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
        view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
        WindowInsetsCompat.CONSUMED
    }
    setContentView(root)
    ViewCompat.requestApplyInsets(root)
}
