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
import android.widget.TextView
import android.view.Gravity
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.graphics.drawable.GradientDrawable
import androidx.camera.core.FocusMeteringAction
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
    private lateinit var status: TextView
    private lateinit var light: Button
    private var saving = false
    private fun dp(size: Int) = (resources.displayMetrics.density * size).toInt()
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
        status = TextView(this).apply {
            text = "Opening rear camera…"
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding(0, dp(8), 0, dp(8))
        }
        layout.addView(status)
        viewfinder = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FIT_CENTER
        }
        layout.addView(viewfinder, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        val controls = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), dp(12), dp(4), dp(12))
        }
        fun control(label: String) = Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.TRANSPARENT)
            minHeight = dp(48)
        }
        val cancel = control("Cancel").apply { setOnClickListener { if (!saving) finish() } }
        shutter = Button(this).apply {
            contentDescription = "Take photo"
            isEnabled = false
            alpha = 0.45f
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.WHITE)
                setStroke(dp(5), Color.rgb(85, 175, 255))
            }
        }
        light = control("Flash off").apply { isEnabled = false }
        controls.addView(cancel, LinearLayout.LayoutParams(0, -2, 1f))
        controls.addView(shutter, LinearLayout.LayoutParams(dp(72), dp(72)))
        controls.addView(light, LinearLayout.LayoutParams(0, -2, 1f))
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
                val scale = ScaleGestureDetector(this, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
                    override fun onScale(detector: ScaleGestureDetector): Boolean {
                        val zoom = camera.cameraInfo.zoomState.value ?: return false
                        val ratio = (zoom.zoomRatio * detector.scaleFactor).coerceIn(zoom.minZoomRatio, zoom.maxZoomRatio)
                        camera.cameraControl.setZoomRatio(ratio)
                        return true
                    }
                })
                var pinch = false
                viewfinder.setOnTouchListener { _, event ->
                    if (!saving) {
                        if (event.actionMasked == MotionEvent.ACTION_DOWN) pinch = false
                        if (event.pointerCount > 1) pinch = true
                        scale.onTouchEvent(event)
                        if (!pinch && event.actionMasked == MotionEvent.ACTION_UP && shutter.isEnabled) {
                            val point = viewfinder.meteringPointFactory.createPoint(event.x, event.y)
                            val action = FocusMeteringAction.Builder(point).build()
                            if (camera.cameraInfo.isFocusMeteringSupported(action)) camera.cameraControl.startFocusAndMetering(action)
                        }
                    }
                    true
                }
                if (camera.cameraInfo.hasFlashUnit()) {
                    light.isEnabled = true
                    light.setOnClickListener {
                        val on = capture.flashMode != ImageCapture.FLASH_MODE_ON
                        capture.flashMode = if (on) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF
                        light.text = if (on) "Flash on" else "Flash off"
                    }
                } else light.text = "No flash"
                viewfinder.previewStreamState.observe(this) { state ->
                    if (!saving) {
                        val ready = state == PreviewView.StreamState.STREAMING
                        shutter.isEnabled = ready
                        shutter.alpha = if (ready) 1f else 0.45f
                        status.text = if (ready) "Rear camera  ·  Tap to focus  ·  Pinch to zoom" else "Opening rear camera…"
                    }
                }
                shutter.setOnClickListener {
                    if (!saving && shutter.isEnabled) {
                        saving = true
                        light.isEnabled = false
                        status.text = "Saving photo…"
                        savePhoto(capture)
                    }
                }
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
