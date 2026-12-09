package com.example.anatomyapp

import android.os.Bundle
import android.util.Log
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.material3.MaterialTheme
import androidx.lifecycle.viewbinding.ViewBinding
import com.google.accompanist.material3.navigationbar.ScaffoldNavigator
import com.google.accompanist.material3.tabbarotabnavigation.TabBarOTabNavigation
import com.google.accompanist.material3.tabbarotabnavigationhorizontal.TabBarOTabNavigationHorizontal
import kotlinx.android.synthetic.main.activity_main.*

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private val sharedPreferences = getSharedPreferences("anatomy_app", MODE_PRIVATE)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Set content view - XML layout with WebView
        setContentView(R.layout.activity_main)

        // Initialize views
        webView = findViewById(R.id.anatomyWebView)
        progressBar = findViewById(R.id.progressBar)

        // Configure WebView for offline 3D rendering
        configureWebView()

        // Load the offline Three.js viewer
        webView.loadUrl("file:///android_asset/viewer/anatomy-viewer.html")

        // Set up WebView client for navigation
        webView.setWebViewClient(object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: android.webkit.WebViewRequest?
            ): Boolean {
                if (request != null) {
                    Log.d("AnatomyApp", "URL loading: ${request.url}")
                }
                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progressBar.visibility = android.view.View.GONE
                Log.d("AnatomyApp", "WebView loaded: $url")
            }

            override fun onReceivedError(view: WebView?, errorCode: Int, description: String, failingUrl: String?) {
                super.onReceivedError(view, errorCode, description, failingUrl)
                Log.e("AnatomyApp", "WebView error: $description")
            }
        })

        // Set up WebChromeClient for JavaScript interactions
        webView.setWebChromeClient(object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                if (newProgress >= 100) {
                    progressBar.visibility = android.view.View.GONE
                } else {
                    progressBar.visibility = android.view.View.VISIBLE
                }
            }

            // Handle JavaScript alerts, prompts, and confirms
            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: android.webkit.JsResult?
            ): Boolean {
                // Can customize alert handling
                return super.onJsAlert(view, url, message, result)
            }
        })

        // Add JavaScript interface for Kotlin ↔ Three.js communication
        webView.addJavascriptInterface(object : Object() {

            // Structure selection from Three.js
            @JavascriptInterface
            fun selectStructure(structureName: String, systemKey: String) {
                runOnUiThread {
                    // Highlight the structure in 3D
                    executeJavaScript("highlightStructure('$structureName')")

                    // Show detailed info bottom sheet
                    showStructureBottomSheet(structureName, systemKey)
                }
            }

            // Favorite/Bookmark structure
            @JavascriptInterface
            fun toggleFavorite(structureName: String, systemKey: String) {
                runOnUiThread {
                    toggleStructureFavorite(structureName, systemKey)
                    // Update fav icon in UI
                    updateFavoriteBadge()
                }
            }

            // Search query from UI
            @JavascriptInterface
            fun performSearch(query: String) {
                runOnUiThread {
                    webView.evaluateJavascript("searchStructures('$query')", { result ->
                        Log.d("AnatomyApp", "Search result: $result")
                    })
                }
            }

            // Navigate to specific system
            @JavascriptInterface
            fun navigateToSystem(systemKey: String) {
                runOnUiThread {
                    // Fade all systems, show selected one
                    val systems = mapOf(
                        "skeletal" to "Skeletal",
                        "muscular" to "Muscular",
                        "cardiovascular" to "Cardiovascular",
                        "nervous" to "Nervous",
                        "respiratory" to "Respiratory",
                        "digestive" to "Digestive"
                    )

                    val systemName = systems[systemKey] ?: "Unknown"
                    executeJavaScript("filterSystem('$systemKey')")

                    // Show toast or snackbar
                    Log.d("AnatomyApp", "Navigating to system: $systemName")
                }
            }

            // Get study quiz question
            @JavascriptInterface
            fun getQuizQuestion(): String {
                return generateQuizQuestion()
            }

            // Submit quiz answer
            @JavascriptInterface
            fun submitQuizAnswer(isCorrect: Boolean) {
                runOnUiThread {
                    updateQuizScore(isCorrect)
                    updateQuizBadge()
                }
            }

            // Get study progress
            @JavascriptInterface
            fun getStudyProgress(): String {
                val total = sharedPreferences.getInt("quiz_total", 0)
                val correct = sharedPreferences.getInt("quiz_correct", 0)
                return "Progress: $correct/$total"
            }

            // Reset all views
            @JavascriptInterface
            fun resetView() {
                runOnUiThread {
                    executeJavaScript("resetScene()")
                    // Reset UI state
                    clearSelection()
                }
            }

            // Export current view as image
            @JavascriptInterface
            fun exportCurrentView() {
                runOnUiThread {
                    webView.evaluateJavascript(
                        "exportSceneAsImage()",
                        { result -> Log.d("AnatomyApp", "Exported: $result") }
                    )
                }
            }
        }, "Android")

        // Setup bottom navigation
        bottomNav.setOnItemSelectedListener { item ->
            when (item.itemId) {
                R.id.nav_home -> {
                    webView.reload()
                    true
                }
                R.id.nav_search -> {
                    // Focus search in WebView
                    webView.evaluateJavascript("focusSearch()", { _ -> true })
                    true
                }
                R.id.nav_favorites -> {
                    showFavoritesFragment()
                    true
                }
                R.id.nav_settings -> {
                    showSettingsFragment()
                    true
                }
            }
        }
    }

    /** ---- WebView Configuration ---- */

    private fun configureWebView() {
        webView.apply {
            // Enable JavaScript
            settings.javaScriptEnabled = true

            // Enable DOM storage
            settings.domStorageEnabled = true

            // Set built-in zoom controls
            setBuiltInZoomControls(true)
            setDisplayZoomControls(false)

            // Loads images for better anatomy detail
            setLoadsImagesAutomatically(true)

            // Mixed content mode - we're offline so cleartext is fine for assets
            // But network_security_config handles this

            // Support multiple windows
            setMixedContentMode(WebView.MIXED_CONTENT_ALWAYS_ALLOW)

            // cache enable for offline
            setCacheSize(10 * 1024 * 1024) // 10MB

            // WebViewClient is already set above
        }
    }

    /** ---- Bottom Sheet Functions ---- */

    private fun showStructureBottomSheet(structureName: String, systemKey: String) {
        // Get structure details from our anatomical data
        val system = when (systemKey) {
            "skeletal" -> anatomicalSystems["skeletal"]
            "muscular" -> anatomicalSystems["muscular"]
            "cardiovascular" -> anatomicalSystems["cardiovascular"]
            "nervous" -> anatomicalSystems["nervous"]
            "respiratory" -> anatomicalSystems["respiratory"]
            "digestive" -> anatomicalSystems["digestive"]
            else -> null
        }

        val name = structureName ?: "Unknown Structure"
        val latin = system?.latin ?: "N/A"
        val desc = system?.description ?: "No description available"
        val functions = system?.functions?.joinToString("\n") { "• $it" } ?: "No functions listed"
        val structures = system?.structures?.joinToString("\n") { "• $it" } ?: "No structures listed"

        // Get colors for the system
        val color = when (systemKey) {
            "skeletal" -> "#f8f9fa"
            "muscular" -> "#dc143c"
            "cardiovascular" -> "#ff0000"
            "nervous" -> "#ffff00"
            "respiratory" -> "#1e90ff"
            "digestive" -> "#ff69b4"
            else -> "#888888"
        }

        // Build and show bottom sheet using material components
        // Since we're in AppCompatActivity, use a simple AlertDialog approach
        // or inflate a bottom sheet layout

        // For now, let's log the details and show a toast-like approach
        Log.d("AnatomyApp", "Structure selected: $name ($systemKey)")
        Log.d("AnatomyApp", "Latin: $latin")
        Log.d("AnatomyApp", "Description: $desc")

        // In a full implementation, we'd inflate a bottom sheet layout
        // and populate it with the structure details
    }

    private fun toggleStructureFavorite(structureName: String, systemKey: String) {
        // Toggle favorite in SharedPreferences
        val editor = sharedPreferences.edit()

        val favoritesKey = "favorites_$systemKey"
        var currentFavorites = sharedPreferences.getStringSet(favoritesKey, mutableSetOf()) as Set<String>

        if (currentFavorites.contains(structureName)) {
            currentFavorites.remove(structureName)
        } else {
            currentFavorites.add(structureName)
        }

        editor.putStringSet(favoritesKey, currentFavorites).apply()
    }

    private fun updateFavoriteBadge() {
        // Count total favorites across all systems
        var totalFavorites = 0
        val keys = sharedPreferences.allKeys
        for (key in keys) {
            if (key.startsWith("favorites_")) {
                totalFavorites += sharedPreferences.getStringSet(key, mutableSetOf()).size
            }
        }
        // Update UI - in a real app, this would update the menu item
        Log.d("AnatomyApp", "Total favorites: $totalFavorites")
    }

    private fun generateQuizQuestion(): String {
        // Pick a random system and structure
        val systems = listOf("skeletal", "muscular", "cardiovascular", "nervous", "respiratory", "digestive")
        val system = systems.random()

        val structures = when (system) {
            "skeletal" -> listOf("Skull", "Femur", "Humerus", "Ribcage", "Spine", "Clavicle")
            "muscular" -> listOf("Biceps", "Triceps", "Quadriceps", "Gastrocnemius", "Deltoid", "Latissimus")
            "cardiovascular" -> listOf("Heart", "Aorta", "Pulmonary artery", "Vena cava", "Capillary", "Veins")
            "nervous" -> listOf("Brain", "Spinal cord", "Cranial nerve III", "Sciatic nerve", "Optic nerve", "Cerebellum")
            "respiratory" -> listOf("Trachea", "Bronchi", "Alveoli", "Lungs", "Diaphragm", "Larynx")
            "digestive" -> listOf("Mouth", "Esophagus", "Stomach", "Small intestine", "Large intestine", "Liver")
            else -> emptyList()
        }

        val structure = structures.random()
        val correctIndex = structures.indexOf(structure)

        // Generate 3 random distractors
        val allStructures = structures + structures.filter { it != structure }
            .takeRandom(3 - structures.size + 1)
            .map { it }

        // Shuffle options
        val options = (listOf(structure) + allStructures.shuffle()).shuffle()

        return "$system|${structure}|${options.joinToString("|")}|$correctIndex"
    }

    private fun updateQuizScore(isCorrect: Boolean) {
        val editor = sharedPreferences.edit()
        val total = sharedPreferences.getInt("quiz_total", 0) + 1
        val currentCorrect = sharedPreferences.getInt("quiz_correct", 0)
        val newCorrect = if (isCorrect) currentCorrect + 1 else currentCorrect

        editor.putInt("quiz_total", total).putInt("quiz_correct", newCorrect).apply()
        Log.d("AnatomyApp", "Quiz score updated: $newCorrect/$total")
    }

    private fun clearSelection() {
        webView.evaluateJavascript("hideInfoPanel()", { _ -> })
        selectedStructure = null
    }

    // Flag for tracking selected structure in Kotlin
    private var selectedStructure: Any? = null
}