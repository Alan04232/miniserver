package dev.miniserver.miniserver

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "dev.miniserver/control"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 51)
        }
    }

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                val config = getSharedPreferences("config", MODE_PRIVATE)
                try {
                    when (call.method) {
                        "status" -> result.success(SystemReport.status(this, config))
                        "configure" -> {
                            val chat = call.argument<String>("chatId")?.trim() ?: ""
                            val model = call.argument<String>("model")?.trim() ?: ""
                            val morning = call.argument<String>("morning") ?: "07:00"
                            val evening = call.argument<String>("evening") ?: "16:30"
                            val budget = call.argument<Int>("budget") ?: 6000
                            val time = Regex("^([01][0-9]|2[0-3]):[0-5][0-9]$")
                            if (ServerService.active) {
                                result.error("RUNNING", "Stop the server before editing local configuration", null)
                            } else if ((chat.toLongOrNull() ?: 0) <= 0 || !Policy.validSetting("model", model) ||
                                !time.matches(morning) || !time.matches(evening) || budget !in 100..1000000) {
                                result.error("INPUT", "Invalid chat ID, model, schedule, or budget", null)
                            } else {
                                SecretStore(this).apply {
                                    write("bot", call.argument<String>("botToken") ?: "")
                                    write("router", call.argument<String>("aiKey") ?: "")
                                }
                                config.edit().putString("chatId", chat).putString("model", model)
                                    .putString("morning", morning).putString("evening", evening)
                                    .putInt("budget", budget).commit()
                                result.success("Settings saved securely")
                            }
                        }
                        "start" -> {
                            if (SecretStore(this).read("bot").isBlank() || config.getString("chatId", "").isNullOrBlank()) {
                                result.error("SETUP", "Save a Telegram token and authorized chat ID first", null)
                            } else {
                                config.edit().putBoolean("enabled", true).apply()
                                val service = Intent(this, ServerService::class.java)
                                if (Build.VERSION.SDK_INT >= 26) startForegroundService(service) else startService(service)
                                result.success("Server starting")
                            }
                        }
                        "stop" -> {
                            config.edit().putBoolean("enabled", false).apply()
                            stopService(Intent(this, ServerService::class.java))
                            result.success("Server stopped")
                        }
                        else -> result.notImplemented()
                    }
                } catch (_: Exception) {
                    result.error("SYSTEM", "Operation failed. Check configuration and device access.", null)
                }
            }
    }
}
