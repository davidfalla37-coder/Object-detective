# WebView invokes these methods by name from the local HTML.
-keepattributes RuntimeVisibleAnnotations
-keepclassmembers class com.objectdetective.app.** {
    @android.webkit.JavascriptInterface <methods>;
}
