package com.donuttracker

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import android.os.Build
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.round

class PriceCheckWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val itemId = inputData.getString("itemId") ?: MainActivity.DEFAULT_ITEM_ID
        val prefs = applicationContext.getSharedPreferences("donut_prefs", Context.MODE_PRIVATE)
        val configStr = prefs.getString("config_json", null) ?: return Result.success()
        val cfg = try { JSONObject(configStr) } catch (_: Exception) { return Result.success() }
        if (!cfg.optBoolean("alertsEnabled", true)) return Result.success()

        val payload = try {
            fetchRaw(itemId)
        } catch (_: Exception) {
            return Result.retry()
        }
        val parsed = try { parseSvelteData(JSONObject(payload)) } catch (_: Exception) { return Result.success() }
        val price = parsed.optJSONObject("price") ?: return Result.success()
        val item = parsed.optJSONObject("item") ?: JSONObject()
        val name = item.optString("name", item.optString("itemName", "Item"))

        val lowest = price.optJSONObject("single")?.optDouble("price", Double.NaN) ?: Double.NaN
        val bestOrder = price.optJSONObject("order")?.optDouble("price", Double.NaN) ?: Double.NaN
        val change = price.optDouble("change24h", Double.NaN)
        val unit = if (price.optJSONObject("stack") != null) price.optJSONObject("stack")!!.optDouble("unitPrice", Double.NaN) else Double.NaN

        val buyBelow = cfg.optDouble("buyBelow", Double.NaN)
        val sellAbove = cfg.optDouble("sellAbove", Double.NaN)
        val changeThreshold = cfg.optDouble("changeThreshold", 3.0)
        val orderMode = cfg.optString("orderMode", "best+delta")
        val orderDelta = cfg.optDouble("orderDelta", 100.0)
        val orderTarget = cfg.optDouble("orderTarget", Double.NaN)

        val stackSize = price.optInt("stackSize", 64)

        if (buyBelow.isFinite() && lowest.isFinite() && lowest <= buyBelow) {
            notifyOnce(
                prefs,
                "buyBelow",
                10 * 60 * 1000,
                "🟢 COMPRA AHORA · $name",
                "Listing en ${fmt(lowest)}/u (≤ tu objetivo ${fmt(buyBelow)}/u). Compra ahora. Stack ref: ${fmt(lowest * stackSize)}."
            )
        }
        if (sellAbove.isFinite() && lowest.isFinite() && lowest >= sellAbove) {
            notifyOnce(
                prefs,
                "sellAbove",
                10 * 60 * 1000,
                "💰 VENDE AHORA · $name",
                "Listing en ${fmt(lowest)}/u (≥ tu objetivo ${fmt(sellAbove)}/u). Lista/vende ahora. Stack ref: ${fmt(lowest * stackSize)}."
            )
        }
        if (orderMode == "target" && orderTarget.isFinite() && bestOrder.isFinite() && bestOrder <= orderTarget) {
            val suggested = round(bestOrder + max(0.0, orderDelta)).toLong()
            notifyOnce(
                prefs,
                "orderTarget",
                10 * 60 * 1000,
                "📦 PON /ORDER · $name",
                "Best order: ${fmt(bestOrder)}/u (≤ ${fmt(orderTarget)}/u). Pon /order en ${fmt(suggested.toDouble())}/u para quedar primero."
            )
        }
        if (orderMode == "best+delta" && bestOrder.isFinite()) {
            val suggested = round(bestOrder + max(0.0, orderDelta)).toLong()
            val last = prefs.getLong("last_best_order", -1L)
            val threshold = max(50.0, if (last > 0) last * 0.01 else bestOrder * 0.01)
            if (last > 0 && abs(bestOrder - last) >= threshold) {
                notifyOnce(
                    prefs,
                    "orderDelta",
                    15 * 60 * 1000,
                    "📦 AJUSTA TU /ORDER · $name",
                    "Best order cambió: ${fmt(bestOrder)}/u. Pon /order en ${fmt(suggested.toDouble())}/u (best + ${fmt(orderDelta)}) para quedar arriba."
                )
            }
            prefs.edit().putLong("last_best_order", bestOrder.toLong()).apply()
        }
        if (change.isFinite() && abs(change) >= changeThreshold) {
            val dir = if (change > 0) "SUBIÓ" else "BAJÓ"
            val icon = if (change > 0) "📈" else "📉"
            val action = if (change > 0) "Buen momento para vender." else "Puede ser buen momento para comprar / poner /order."
            notifyOnce(
                prefs,
                "change_${if (change>0) "up" else "down"}",
                30 * 60 * 1000,
                "$icon $name $dir ${"%.2f".format(abs(change))}%",
                "Cambio 24h: ${"%.2f".format(change)}%. Precio actual: ${fmt(if (unit.isFinite()) unit else lowest)}/u. $action"
            )
        }

        // Save last snapshot for UI
        prefs.edit().putString("last_snapshot", parsed.toString()).putLong("last_snapshot_at", System.currentTimeMillis()).apply()
        return Result.success()
    }

    private fun fetchRaw(itemId: String): String {
        val url = URL("https://donut.auction/item/$itemId/__data.json")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15000
            readTimeout = 15000
            setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36")
            setRequestProperty("Accept", "application/json,*/*")
            setRequestProperty("Accept-Language", "en-US,en;q=0.9")
            setRequestProperty("Referer", "https://donut.auction/item/$itemId")
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val body = BufferedReader(InputStreamReader(stream)).use { it.readText() }
        conn.disconnect()
        if (code !in 200..299) throw RuntimeException("HTTP $code")
        return body
    }

    // Minimal SvelteKit devalue unflatten for this payload shape
    private fun parseSvelteData(json: JSONObject): JSONObject {
        val nodes = json.optJSONArray("nodes") ?: return JSONObject()
        for (i in 0 until nodes.length()) {
            val node = nodes.optJSONObject(i) ?: continue
            if (node.optString("type") != "data") continue
            val dataArr = node.optJSONArray("data") ?: continue
            val table = mutableListOf<Any?>()
            for (j in 0 until dataArr.length()) table.add(dataArr.get(j))
            try {
                val root = revive(table, 0, mutableMapOf()) as? Map<*, *> ?: continue
                val item = root["item"] as? Map<*, *> ?: continue
                val price = root["price"] as? Map<*, *> ?: continue
                return JSONObject().apply {
                    put("item", toJson(item))
                    put("price", toJson(price))
                }
            } catch (_: Exception) { }
        }
        return JSONObject()
    }

    private fun revive(table: List<Any?>, idx: Int, seen: MutableMap<Int, Any?>): Any? {
        if (seen.containsKey(idx)) return seen[idx]
        val v = table[idx]
        if (v == null || v == JSONObject.NULL) return null
        if (v is Number || v is String || v is Boolean) return v
        if (v is org.json.JSONArray) {
            val out = ArrayList<Any?>()
            seen[idx] = out
            for (i in 0 until v.length()) {
                val x = v.get(i)
                out.add(if (x is Int) revive(table, x, seen) else if (x is Number && x.toDouble() == x.toInt().toDouble()) revive(table, x.toInt(), seen) else x)
            }
            return out
        }
        if (v is JSONObject) {
            val out = LinkedHashMap<String, Any?>()
            seen[idx] = out
            val keys = v.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val x = v.get(k)
                out[k] = when (x) {
                    is Int -> revive(table, x, seen)
                    is Number -> if (x.toDouble() == x.toInt().toDouble()) revive(table, x.toInt(), seen) else x
                    else -> x
                }
            }
            return out
        }
        return v
    }

    private fun toJson(value: Any?): Any? {
        return when (value) {
            null -> JSONObject.NULL
            is Map<*, *> -> {
                val o = JSONObject()
                for ((k, v) in value) o.put(k.toString(), toJson(v))
                o
            }
            is List<*> -> {
                val a = org.json.JSONArray()
                for (v in value) a.put(toJson(v))
                a
            }
            else -> value
        }
    }

    private fun fmt(n: Double): String {
        val v = round(n).toLong()
        return "$" + String.format("%,d", v)
    }

    private fun notifyOnce(prefs: android.content.SharedPreferences, key: String, cooldownMs: Long, title: String, body: String) {
        val now = System.currentTimeMillis()
        val last = prefs.getLong("notified_$key", 0L)
        if (now - last < cooldownMs) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(applicationContext, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        }
        if (!NotificationManagerCompat.from(applicationContext).areNotificationsEnabled()) return
        val builder = NotificationCompat.Builder(applicationContext, MainActivity.CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
        try {
            NotificationManagerCompat.from(applicationContext).notify(key.hashCode(), builder.build())
            prefs.edit().putLong("notified_$key", now).apply()
        } catch (_: SecurityException) {}
    }
}
