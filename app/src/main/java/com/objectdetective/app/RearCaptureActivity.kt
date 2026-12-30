package com.objectdetective.app

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.provider.MediaStore
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat

// Only the native photo picker starts this non-exported activity.
class RearCaptureActivity : ComponentActivity() {
    private lateinit var viewfinder: PreviewView
    private lateinit var shutter: Button
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        if (it) startRearPreview() else fail("Camera permission denied. You can still choose a gallery photo.")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setResult(RESULT_CANCELED)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.BLACK)
            setOnApplyWindowInsetsListener { v, insets ->
                v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
                insets
            }
        }
        viewfinder = PreviewView(this).apply { scaleType = PreviewView.ScaleType.FIT_CENTER }
        layout.addView(viewfinder, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        val controls = LinearLayout(this)
        val cancel = Button(this).apply { text = "Cancel"; setOnClickListener { finish() } }
        shutter = Button(this).apply { text = "Take photo"; isEnabled = false }
        controls.addView(cancel, LinearLayout.LayoutParams(0, -2, 1f))
        controls.addView(shutter, LinearLayout.LayoutParams(0, -2, 2f))
        layout.addView(controls)
        setContentView(layout)
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
            startRearPreview()
        else if (savedInstanceState == null) permission.launch(Manifest.permission.CAMERA)
    }

    private fun startRearPreview() {
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            if (isDestroyed || isFinishing) return@addListener
            try {
                val provider = future.get()
                val rear = CameraSelector.DEFAULT_BACK_CAMERA
                if (!provider.hasCamera(rear)) {
                    fail("No rear camera available. Choose a gallery photo.")
                    return@addListener
                }
                val preview = Preview.Builder().build().apply { setSurfaceProvider(viewfinder.surfaceProvider) }
                val capture = ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build()
                val camera = provider.bindToLifecycle(this, rear, preview, capture)
                camera.cameraInfo.cameraState.observe(this) { state ->
                    if (state.error != null) fail("Rear camera unavailable. Close other camera apps or choose a gallery photo.")
                }
                shutter.setOnClickListener { savePhoto(capture) }
                shutter.isEnabled = true
            } catch (_: Exception) {
                fail("Unable to open the rear camera. Choose a gallery photo.")
            }
        }, ContextCompat.getMainExecutor(this))
    }

    @Suppress("DEPRECATION")
    private fun savePhoto(capture: ImageCapture) {
        shutter.isEnabled = false
        val uri = intent.getParcelableExtra<android.net.Uri>(MediaStore.EXTRA_OUTPUT)
        if (uri == null || uri.scheme != "content") return fail("Photo destination unavailable.")
        val stream = try { contentResolver.openOutputStream(uri, "w") } catch (_: Exception) { null }
        if (stream == null) return fail("Unable to save the photograph.")
        try {
            capture.targetRotation = viewfinder.display.rotation
            capture.takePicture(ImageCapture.OutputFileOptions.Builder(stream).build(),
                ContextCompat.getMainExecutor(this), object : ImageCapture.OnImageSavedCallback {
                    override fun onImageSaved(output: ImageCapture.OutputFileResults) {
                        try { stream.close() } catch (_: Exception) { return fail("Unable to save the photograph.") }
                        if (!isFinishing && !isDestroyed) {
                            setResult(RESULT_OK)
                            finish()
                        }
                    }
                    override fun onError(error: ImageCaptureException) {
                        runCatching { stream.close() }
                        fail("Could not capture the photograph. Please try again.")
                    }
                })
        } catch (_: Exception) {
            runCatching { stream.close() }
            fail("Could not capture the photograph. Please try again.")
        }
    }

    private fun fail(message: String) {
        if (isFinishing || isDestroyed) return
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
        finish()
    }
}
