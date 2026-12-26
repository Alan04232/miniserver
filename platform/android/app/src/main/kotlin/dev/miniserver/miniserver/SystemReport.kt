package dev.miniserver.miniserver

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.os.BatteryManager
import android.os.SystemClock
import android.os.StatFs
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import java.time.LocalDate
import java.time.ZoneId

object SystemReport {
    private val ist = ZoneId.of("Asia/Kolkata")

    fun status(context: Context, config: SharedPreferences): Map<String, Any?> {
        val battery = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = battery?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = battery?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
        val temp = battery?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1
        val batteryStatus = battery?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mem = ActivityManager.MemoryInfo()
        manager.getMemoryInfo(mem)
        val store = StatFs(context.filesDir.absolutePath)
        val today = LocalDate.now(ist).toString()
        val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val connected = connectivity.activeNetwork?.let { connectivity.getNetworkCapabilities(it) }
            ?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ?: false
        @Suppress("DEPRECATION")
        val rssi = try {
            (context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager)
                .connectionInfo?.rssi?.takeIf { it in -126..-1 }
        } catch (_: Exception) { null }
        return mapOf(
            "running" to ServerService.active,
            "battery" to (if (level >= 0 && scale > 0) level * 100 / scale else "Unavailable"),
            "charging" to (if (batteryStatus < 0 || batteryStatus == BatteryManager.BATTERY_STATUS_UNKNOWN) null else
                batteryStatus == BatteryManager.BATTERY_STATUS_CHARGING || batteryStatus == BatteryManager.BATTERY_STATUS_FULL),
            "temperature" to (if (temp >= 0) temp / 10.0 else "Unavailable"),
            "memoryMB" to (mem.availMem / 1048576),
            "diskFreeMB" to (store.availableBytes / 1048576),
            "diskUsedMB" to ((store.totalBytes - store.availableBytes) / 1048576),
            "voltageMv" to battery?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, -1)?.takeIf { it > 0 },
            "wifiRssiDbm" to rssi,
            "internetValidated" to connected,
            "cpuTemperature" to null,
            "cpuUtilization" to null,
            "appUptimeSeconds" to (if (ServerService.active) (SystemClock.elapsedRealtime() - ServerService.startedAt) / 1000 else 0),
            "unexpectedRestarts" to config.getInt("unexpectedRestarts", 0),
            "apiFailures" to config.getInt("apiFailures", 0),
            "nativeRust" to RustCore.available,
            "uptimeHours" to (SystemClock.elapsedRealtime() / 3600000),
            "chatId" to (config.getString("chatId", "") ?: ""),
            "model" to (config.getString("model", "openrouter/free") ?: "openrouter/free"),
            "morning" to (config.getString("morning", "07:00") ?: "07:00"),
            "evening" to (config.getString("evening", "16:30") ?: "16:30"),
            "budget" to config.getInt("budget", 6000),
            "tokens" to (if (config.getString("usageDay", "") == today) config.getInt("tokens", 0) else 0),
            "heartbeat" to (config.getString("heartbeat", "Never") ?: "Never"),
            "error" to (config.getString("error", "None") ?: "None")
        )
    }
}
