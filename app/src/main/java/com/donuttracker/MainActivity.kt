package com.donuttracker

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        webView.evaluateJavascript("window.__onNativeNotifPermission && window.__onNativeNotifPermission($granted)", null)
        if (granted) scheduleBackgroundChecks()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createNotificationChannel()
        scheduleBackgroundChecks()

        webView = WebView(this)
        setContentView(webView)

        val ws: WebSettings = webView.settings
        ws.javaScriptEnabled = true
        ws.domStorageEnabled = true
        ws.allowFileAccess = true
        ws.allowContentAccess = true
        ws.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        ws.databaseEnabled = true
        ws.cacheMode = WebSettings.LOAD_DEFAULT

        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(WebAppBridge(this), "AndroidBridge")
        webView.loadUrl("file:///android_asset/index.html")
    }

    override fun onBackPressed() {
        if (this::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Alertas de precios",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alertas de compra/venta/order para Donut Tracker"
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    private fun scheduleBackgroundChecks() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val req = PeriodicWorkRequestBuilder<PriceCheckWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "donut_price_check",
            ExistingPeriodicWorkPolicy.UPDATE,
            req
        )
    }

    fun requestNotifPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                webView.post { webView.evaluateJavascript("window.__onNativeNotifPermission && window.__onNativeNotifPermission(true)", null) }
                scheduleBackgroundChecks()
            } else {
                runOnUiThread { notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
            }
        } else {
            webView.post { webView.evaluateJavascript("window.__onNativeNotifPermission && window.__onNativeNotifPermission(true)", null) }
            scheduleBackgroundChecks()
        }
    }

    companion object {
        const val CHANNEL_ID = "donut_alerts"
        const val DEFAULT_ITEM_ID = "dcfb3245-d126-43df-b62d-6fb7df8515f5"
    }
}

class WebAppBridge(private val activity: MainActivity) {

    @JavascriptInterface
    fun fetchItem(itemId: String): String {
        return try {
            val safeId = if (Regex("^[a-zA-Z0-9-]{5,100}$").matches(itemId)) itemId else MainActivity.DEFAULT_ITEM_ID
            val urlStr = "https://donut.auction/item/$safeId/__data.json"
            val url = URL(urlStr)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15000
                readTimeout = 15000
                setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36")
                setRequestProperty("Accept", "application/json,*/*")
                setRequestProperty("Accept-Language", "en-US,en;q=0.9,es;q=0.8")
                setRequestProperty("Referer", "https://donut.auction/item/$safeId")
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = BufferedReader(InputStreamReader(stream)).use { it.readText() }
            conn.disconnect()
            if (code !in 200..299) {
                return JSONObject().put("ok", false).put("error", "HTTP $code: ${body.take(200)}").toString()
            }
            JSONObject().put("ok", true).put("raw", body).put("fetchedAt", java.time.Instant.now().toString()).toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", (e.message ?: e.toString())).toString()
        }
    }

    @JavascriptInterface
    fun notify(title: String, body: String, tag: String) {
        try {
            val ctx = activity.applicationContext
            val enabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled()
            if (!enabled) return
            val builder = NotificationCompat.Builder(ctx, MainActivity.CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
            val nm = NotificationManagerCompat.from(ctx)
            val id = (tag.hashCode().takeIf { it != 0 } ?: System.currentTimeMillis().toInt())
            nm.notify(id, builder.build())
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        activity.requestNotifPermission()
    }

    @JavascriptInterface
    fun hasNotificationPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(activity).areNotificationsEnabled()
        }
    }

    @JavascriptInterface
    fun saveConfig(json: String) {
        try {
            val prefs = activity.getSharedPreferences("donut_prefs", Context.MODE_PRIVATE)
            prefs.edit().putString("config_json", json).apply()
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun loadConfig(): String {
        return try {
            val prefs = activity.getSharedPreferences("donut_prefs", Context.MODE_PRIVATE)
            prefs.getString("config_json", "") ?: ""
        } catch (_: Exception) { "" }
    }

    @JavascriptInterface
    fun getAppVersion(): String = "1.0.0"
}
