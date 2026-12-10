package com.example.anatomyapp

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#11151D")
        window.navigationBarColor = Color.parseColor("#11151D")

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#11151D"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#11151D"))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                loadWithOverviewMode = true
                useWideViewPort = true
                builtInZoomControls = false
                displayZoomControls = false
                cacheMode = WebSettings.LOAD_DEFAULT
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }
            webChromeClient = WebChromeClient()
            addJavascriptInterface(AnatomyBridge(this@MainActivity), "Android")
        }

        root.addView(webView)
        setContentView(root)

        webView.loadUrl("https://appassets.androidplatform.net/assets/viewer/anatomy-viewer.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onResume() { super.onResume(); webView.onResume() }
    override fun onPause() { super.onPause(); webView.onPause() }
    override fun onDestroy() { webView.destroy(); super.onDestroy() }

    inner class AnatomyBridge(private val context: Context) {
        private val prefs = context.getSharedPreferences("anatomy_prefs", Context.MODE_PRIVATE)

        @JavascriptInterface
        fun showToast(message: String) {
            runOnUiThread { Toast.makeText(context, message, Toast.LENGTH_SHORT).show() }
        }

        @JavascriptInterface
        fun toggleFavorite(name: String, systemKey: String): Boolean {
            val current = prefs.getStringSet("favorites", emptySet())?.toMutableSet() ?: mutableSetOf()
            val entry = "$systemKey:$name"
            val added = if (current.contains(entry)) { current.remove(entry); false } else { current.add(entry); true }
            prefs.edit().putStringSet("favorites", current).apply()
            return added
        }

        @JavascriptInterface
        fun getFavorites(): String {
            return (prefs.getStringSet("favorites", emptySet()) ?: emptySet()).joinToString(",")
        }

        @JavascriptInterface
        fun submitQuizAnswer(isCorrect: Boolean): Int {
            val score = prefs.getInt("quiz_score", 0) + if (isCorrect) 1 else 0
            prefs.edit().putInt("quiz_score", score).apply()
            return score
        }
    }
}
