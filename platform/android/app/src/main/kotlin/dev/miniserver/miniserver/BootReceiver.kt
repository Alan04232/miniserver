package dev.miniserver.miniserver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        if (!context.getSharedPreferences("config", Context.MODE_PRIVATE).getBoolean("enabled", false)) return
        // Android 15+ prohibits a dataSync foreground service launched from BOOT_COMPLETED.
        if (Build.VERSION.SDK_INT >= 35) {
            context.getSharedPreferences("config", Context.MODE_PRIVATE).edit()
                .putString("error", "Open MiniServer to start after reboot on Android 15+").apply()
            return
        }
        val service = Intent(context, ServerService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(service)
            else context.startService(service)
        } catch (_: Exception) {
            // Some OEMs block background starts; launch app manually in that case.
        }
    }
}
