package com.objectdetective.app

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class TextRecognitionBridge(private val webView: WebView) {
    private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

    @JavascriptInterface
    fun extractText(imagesJson: String, callbackId: String) {
        if (!callbackId.matches(Regex("[A-Za-z0-9_-]{1,50}"))) return
        val urls = try {
            JSONArray(imagesJson)
        } catch (_: Exception) {
            deliver(callbackId, "[]")
            return
        }
        val count = minOf(urls.length(), 10)
        if (count == 0) {
            deliver(callbackId, "[]")
            return
        }

        val resultsByPhoto = mutableMapOf<Int, MutableList<String>>()
        val lock = Any()
        val completed = AtomicInteger(0)
        val delivered = AtomicBoolean(false)

        fun finishOne() {
            if (completed.incrementAndGet() != count || !delivered.compareAndSet(false, true)) return
            val output = synchronized(lock) {
                JSONArray().apply {
                    resultsByPhoto.toSortedMap().forEach { (photoIndex, texts) ->
                        put(
                            JSONObject()
                                .put("photoIndex", photoIndex)
                                .put("text", texts.distinct().joinToString("\n").take(1800))
                        )
                    }
                }.toString()
            }
            deliver(callbackId, output)
        }

        for (index in 0 until count) {
            var bitmap: Bitmap? = null
            try {
                val entry = urls.opt(index)
                val photoIndex: Int
                val dataUrl: String
                if (entry is JSONObject) {
                    photoIndex = entry.optInt("photoIndex", index / 2)
                    dataUrl = entry.optString("image", "")
                } else {
                    photoIndex = index
                    dataUrl = urls.optString(index)
                }
                val encoded = dataUrl.substringAfter(',', "")
                if (encoded.isBlank()) {
                    finishOne()
                    continue
                }
                val bytes = Base64.decode(encoded, Base64.DEFAULT)
                bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                if (bitmap == null) {
                    finishOne()
                    continue
                }
                val image = InputImage.fromBitmap(bitmap, 0)
                val imageBitmap = bitmap
                recognizer.process(image)
                    .addOnSuccessListener { recognized ->
                        val text = recognized.text.trim().take(1200)
                        if (text.isNotBlank()) {
                            synchronized(lock) {
                                resultsByPhoto.getOrPut(photoIndex) { mutableListOf() }.add(text)
                            }
                        }
                    }
                    .addOnCompleteListener {
                        imageBitmap.recycle()
                        finishOne()
                    }
            } catch (_: Exception) {
                bitmap?.recycle()
                finishOne()
            }
        }
    }

    private fun deliver(callbackId: String, resultJson: String) {
        val script = "window.onNativeOcrResult?.(" +
            JSONObject.quote(callbackId) + "," +
            JSONObject.quote(resultJson) + ");"
        webView.post { webView.evaluateJavascript(script, null) }
    }

    fun close() {
        recognizer.close()
    }
}
