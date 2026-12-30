package com.objectdetective.app

import android.app.Activity
import android.app.AlertDialog
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.view.WindowInsets
import android.view.ViewGroup
import android.widget.FrameLayout
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import java.io.IOException

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var textRecognitionBridge: TextRecognitionBridge? = null
    private val playCatalogue by lazy { PlayCatalogue(this) }
    private var accountCheckout: NativeAccountCheckout? = null
    private var privateAi: NativePrivateAiWebView? = null
    private val appPage: String get() = if (BuildConfig.OD_PRIVATE_AI_ENABLED) NativePrivateAiWebView.PAGE else "file:///android_asset/index-2.html"
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraImageUri: Uri? = null
    private lateinit var appUpdateManager: AppUpdateManager
    private var updatePromptShown = false
    private var downloadedUpdateDialogShown = false

    private val updateListener = InstallStateUpdatedListener { state ->
        if (state.installStatus() == InstallStatus.DOWNLOADED) {
            runOnUiThread { showDownloadedUpdateDialog() }
        }
    }

    companion object {
        private const val FILE_REQUEST_CODE = 1001
        private const val UPDATE_REQUEST_CODE = 1002
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        accountCheckout = NativeAccountCheckout.create(this, BuildConfig.OD_NATIVE_CHECKOUT_ENABLED,
            BuildConfig.OD_AUTH_ORIGIN, BuildConfig.OD_AUTH_PUBLISHABLE_KEY,
            BuildConfig.OD_BILLING_ENDPOINT, BuildConfig.PLAY_PRO_PRODUCT_ID)

        appUpdateManager = AppUpdateManagerFactory.create(this)
        appUpdateManager.registerListener(updateListener)

        webView = WebView(this)
        if (BuildConfig.OD_PRIVATE_AI_ENABLED) privateAi = NativePrivateAiWebView(webView, accountCheckout?.aiGateway, true)
        webView.addJavascriptInterface(BarcodeScannerBridge(this, webView), "AndroidScanner")
        webView.addJavascriptInterface(ObjectEvidenceBridge(webView), "AndroidEvidence")
        textRecognitionBridge = TextRecognitionBridge(webView)
        webView.addJavascriptInterface(textRecognitionBridge!!, "AndroidOcr")
        webView.addJavascriptInterface(ProReportBridge(), "AndroidReport")
        webView.addJavascriptInterface(object {
            @android.webkit.JavascriptInterface
            fun showPlans() {
                runOnUiThread {
                    if (webView.url == appPage && !isFinishing && !isDestroyed)
                        if (accountCheckout?.show() != true) playCatalogue.showPlans()
                }
            }
        }, "AndroidPlayCatalogue")
        val appRoot = FrameLayout(this)
        appRoot.clipToPadding = true
        appRoot.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(appRoot)
        // Keep the native system-bar contrast consistent with the light inset.
        appRoot.setBackgroundColor(android.graphics.Color.WHITE)
        @Suppress("DEPRECATION")
        window.statusBarColor = android.graphics.Color.WHITE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.setSystemBarsAppearance(
                android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS,
                android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = window.decorView.systemUiVisibility or android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        }

        // Apply Android's system-bar insets to the native root, not the WebView.
        // This makes the WebView's actual viewport end above the gesture/navigation
        // area, so CSS fixed bottom navigation cannot sit underneath Android controls.
        appRoot.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(
                    insets.systemWindowInsetLeft,
                    insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight,
                    insets.systemWindowInsetBottom
                )
            }
            insets
        }
        appRoot.requestApplyInsets()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = !BuildConfig.OD_PRIVATE_AI_ENABLED
            allowContentAccess = !BuildConfig.OD_PRIVATE_AI_ENABLED
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                privateAi?.intercept(request.url) ?: super.shouldInterceptRequest(view, request)
            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                privateAi?.pageChanged()
                super.onPageStarted(view, url, favicon)
            }
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
    val uri = request.url
    val scheme = uri.scheme?.lowercase()
    if (BuildConfig.OD_PRIVATE_AI_ENABLED) {
        if (!request.isForMainFrame) return true
        if (uri.toString() == appPage) return false
        if (scheme == "http" || scheme == "https") {
            try { startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (_: Exception) {}
        }
        return true
    }

    return if (scheme == "http" || scheme == "https") {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
            true
        } catch (_: Exception) {
            false
        }
    } else {
        false
    }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread { request.grant(request.resources) }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback

                val captureEnabled = fileChooserParams?.isCaptureEnabled == true

                return try {
                    if (captureEnabled) {
                        val cameraUri = createCameraImageUri()
                        cameraImageUri = cameraUri
                        val cameraIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                            // The file input requests capture="environment". External camera apps
                            // may remember the selfie lens, so request the rear lens explicitly.
                            // These compatibility hints are advisory; verify on physical devices.
                            putExtra("android.intent.extras.CAMERA_FACING", 0)
                            putExtra("android.intent.extra.USE_FRONT_CAMERA", false)
                            putExtra("camerafacing", "back")
                            putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                        }
                        startActivityForResult(cameraIntent, FILE_REQUEST_CODE)
                    } else {
                        val allowMultiple =
                            fileChooserParams?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE
                        val galleryIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                            type = "image/*"
                            addCategory(Intent.CATEGORY_OPENABLE)
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                        }
                        startActivityForResult(
                            Intent.createChooser(galleryIntent, "Choose photos"),
                            FILE_REQUEST_CODE
                        )
                    }
                    true
                } catch (_: Exception) {
                    cameraImageUri?.let { contentResolver.delete(it, null, null) }
                    cameraImageUri = null
                    fileCallback?.onReceiveValue(null)
                    fileCallback = null
                    Toast.makeText(
                        this@MainActivity,
                        if (captureEnabled) "Unable to open the camera." else "Unable to open the gallery.",
                        Toast.LENGTH_SHORT
                    ).show()
                    false
                }
            }
        }

        webView.loadUrl(appPage)
        webView.post { checkForAppUpdate() }
    }

    private var reportWebView: WebView? = null

    private inner class ProReportBridge {
        @android.webkit.JavascriptInterface
        fun printReport(payload: String) {
            if (payload.length > 20_000_000) {
                runOnUiThread { Toast.makeText(this@MainActivity, "Report is too large.", Toast.LENGTH_LONG).show() }
                return
            }
            runOnUiThread {
                if (webView.url != appPage || isFinishing || isDestroyed) return@runOnUiThread
                try {
                    val data = org.json.JSONObject(payload)
                    val report = android.text.TextUtils.htmlEncode(data.optString("report").take(30000))
                    val photos = data.optJSONArray("photos")
                    val html = StringBuilder("<!doctype html><html><head><meta charset='utf-8'><style>body{font-family:sans-serif;color:#17243a;margin:32px}h1{color:#075f80}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px sans-serif;line-height:1.5}figure{break-inside:avoid;margin:18px 0}img{max-width:100%;max-height:520px;object-fit:contain}</style></head><body><h1>Object Detective PRO</h1><pre>")
                    html.append(report).append("</pre><h2>Investigation photographs</h2>")
                    if (photos != null) {
                        for (i in 0 until minOf(photos.length(),15)) {
                            val image = photos.optString(i)
                            if (image.length < 2_000_000 && image.matches(Regex("^data:image/jpeg;base64,[A-Za-z0-9+/=]+$"))) {
                                html.append("<figure><figcaption>Photo ").append(i+1).append("</figcaption><img src='").append(image).append("'></figure>")
                            }
                        }
                    }
                    html.append("</body></html>")
                    reportWebView?.destroy()
                    val printView = WebView(this@MainActivity)
                    reportWebView = printView
                    printView.settings.javaScriptEnabled = false
                    printView.settings.allowFileAccess = false
                    printView.settings.allowContentAccess = false
                    printView.settings.blockNetworkLoads = true
                    printView.webViewClient = object : WebViewClient() {
                        private var printed = false
                        override fun onPageFinished(view: WebView, url: String?) {
                            if (printed || isFinishing || isDestroyed) return
                            printed = true
                            val manager = getSystemService(PRINT_SERVICE) as android.print.PrintManager
                            manager.print("Object Detective PRO report", view.createPrintDocumentAdapter("Object Detective PRO report"), android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build())
                        }
                    }
                    printView.loadDataWithBaseURL(null, html.toString(), "text/html", "UTF-8", null)
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Could not prepare the PDF report.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun checkForAppUpdate() {
        appUpdateManager.appUpdateInfo
            .addOnSuccessListener { updateInfo ->
                if (updateInfo.installStatus() == InstallStatus.DOWNLOADED) {
                    showDownloadedUpdateDialog()
                    return@addOnSuccessListener
                }

                val options = AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build()
                if (
                    updateInfo.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE ||
                    !updateInfo.isUpdateTypeAllowed(options) ||
                    updatePromptShown || isFinishing || isDestroyed
                ) {
                    return@addOnSuccessListener
                }

                updatePromptShown = true
                AlertDialog.Builder(this)
                    .setTitle("Update available")
                    .setMessage("A newer version of Object Detective is ready. You can download it now while continuing to use the app.")
                    .setPositiveButton("Update now") { _, _ ->
                        try {
                            appUpdateManager.startUpdateFlowForResult(
                                updateInfo,
                                this,
                                options,
                                UPDATE_REQUEST_CODE
                            )
                        } catch (_: Exception) {
                            Toast.makeText(
                                this,
                                "The update could not be started. Please try again later.",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                    }
                    .setNegativeButton("Not now", null)
                    .show()
            }
    }

    private fun showDownloadedUpdateDialog() {
        if (downloadedUpdateDialogShown || isFinishing || isDestroyed) return
        downloadedUpdateDialogShown = true

        AlertDialog.Builder(this)
            .setTitle("Update ready")
            .setMessage("Object Detective has downloaded the update. Restart the app to finish installing it.")
            .setPositiveButton("Restart now") { _, _ -> appUpdateManager.completeUpdate() }
            .setNegativeButton("Later") { _, _ -> downloadedUpdateDialogShown = false }
            .setOnCancelListener { downloadedUpdateDialogShown = false }
            .show()
    }

    override fun onDestroy() {
        privateAi?.close()
        privateAi = null
        if (::webView.isInitialized) webView.removeJavascriptInterface("AndroidOcr")
        textRecognitionBridge?.close()
        textRecognitionBridge = null
        accountCheckout?.close()
        accountCheckout = null
        playCatalogue.close()
        reportWebView?.destroy()
        reportWebView = null
        if (::appUpdateManager.isInitialized) {
            appUpdateManager.unregisterListener(updateListener)
        }
        super.onDestroy()
    }

    private fun createCameraImageUri(): Uri {
        val values = ContentValues().apply {
            put(
                MediaStore.Images.Media.DISPLAY_NAME,
                "ObjectDetective_${System.currentTimeMillis()}.jpg"
            )
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            put(
                MediaStore.Images.Media.RELATIVE_PATH,
                Environment.DIRECTORY_PICTURES + "/ObjectDetective"
            )
        }

        return contentResolver.insert(
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            values
        ) ?: throw IOException("A camera image could not be created.")
    }

    private fun decodeBitmap(sourceUri: Uri): Bitmap {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val source = ImageDecoder.createSource(contentResolver, sourceUri)
            ImageDecoder.decodeBitmap(source) { decoder, _, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
        } else {
            contentResolver.openInputStream(sourceUri)?.use { stream ->
                BitmapFactory.decodeStream(stream)
                    ?: throw IOException("The selected image could not be decoded.")
            } ?: throw IOException("The selected image could not be opened.")
        }
    }

    private fun convertToJpeg(sourceUri: Uri): Uri {
        val bitmap = decodeBitmap(sourceUri)
        val values = ContentValues().apply {
            put(
                MediaStore.Images.Media.DISPLAY_NAME,
                "ObjectDetective_${System.currentTimeMillis()}.jpg"
            )
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            put(
                MediaStore.Images.Media.RELATIVE_PATH,
                Environment.DIRECTORY_PICTURES + "/ObjectDetective"
            )
            put(MediaStore.Images.Media.IS_PENDING, 1)
        }

        val outputUri = contentResolver.insert(
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            values
        ) ?: throw IOException("A JPEG copy could not be created.")

        try {
            contentResolver.openOutputStream(outputUri)?.use { output ->
                if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 92, output)) {
                    throw IOException("The JPEG conversion failed.")
                }
            } ?: throw IOException("The JPEG copy could not be opened.")

            values.clear()
            values.put(MediaStore.Images.Media.IS_PENDING, 0)
            contentResolver.update(outputUri, values, null, null)
            return outputUri
        } catch (error: Exception) {
            contentResolver.delete(outputUri, null, null)
            throw error
        } finally {
            bitmap.recycle()
        }
    }

    @Deprecated("Uses the compatibility activity-result callback")
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        super.onActivityResult(requestCode, resultCode, data)

        if (requestCode != FILE_REQUEST_CODE) return

        val callback = fileCallback
        fileCallback = null

        if (resultCode != RESULT_OK) {
            cameraImageUri?.let { contentResolver.delete(it, null, null) }
            cameraImageUri = null
            callback?.onReceiveValue(null)
            return
        }

        val selectedUris = mutableListOf<Uri>()
        data?.clipData?.let { clip ->
            for (index in 0 until clip.itemCount) {
                val uri = clip.getItemAt(index).uri
                if (uri !in selectedUris) selectedUris.add(uri)
            }
        }
        data?.data?.let { uri ->
            if (uri !in selectedUris) selectedUris.add(uri)
        }
        if (selectedUris.isEmpty()) {
            cameraImageUri?.let(selectedUris::add)
        }

        try {
            if (selectedUris.isEmpty()) {
                throw IOException("No image was selected.")
            }

            val readyUris = selectedUris.map { uri ->
                if (uri == cameraImageUri) uri else convertToJpeg(uri)
            }
            cameraImageUri = null
            callback?.onReceiveValue(readyUris.toTypedArray())
        } catch (_: Exception) {
            cameraImageUri?.let { contentResolver.delete(it, null, null) }
            cameraImageUri = null
            callback?.onReceiveValue(null)
            Toast.makeText(
                this,
                "That image could not be opened.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    @Deprecated("Uses the compatibility back callback")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}

