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
    private var documentResult: MethodChannel.Result? = null

    @Deprecated("Android compatibility callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode !in listOf(61, 62)) return
        val result = documentResult ?: return
        documentResult = null
        val uri = data?.data
        if (resultCode != RESULT_OK || uri == null) { result.success("Cancelled"); return }
        try {
            val config = getSharedPreferences("config", MODE_PRIVATE)
            if (requestCode == 61) {
                val stream = contentResolver.openOutputStream(uri, "wt") ?: error("Unavailable")
                stream.use { it.write(SettingsBackup.export(config).toByteArray(Charsets.UTF_8)) }
                result.success("Settings exported without credentials or personal data")
            } else {
                check(!ServerService.active)
                val bytes = contentResolver.openInputStream(uri)?.use { input ->
                    val output = java.io.ByteArrayOutputStream()
                    val buffer = ByteArray(4096)
                    while (true) {
                        val count = input.read(buffer); if (count < 0) break
                        check(output.size() + count <= 32768); output.write(buffer, 0, count)
                    }; output.toByteArray()
                } ?: error("Unavailable")
                SettingsBackup.restore(config, String(bytes, Charsets.UTF_8))
                result.success("Settings restored. Credentials and ownership were preserved.")
            }
        } catch (_: Exception) { result.error("BACKUP", "Could not read or write a valid settings backup", null) }
    }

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
                        "exportSettings", "importSettings" -> {
                            check(documentResult == null && !ServerService.active)
                            val export = call.method == "exportSettings"
                            val intent = Intent(if (export) Intent.ACTION_CREATE_DOCUMENT else Intent.ACTION_OPEN_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                            if (export) intent.putExtra(Intent.EXTRA_TITLE, "miniserver-settings.json")
                            documentResult = result
                            @Suppress("DEPRECATION")
                            startActivityForResult(intent, if (export) 61 else 62)
                        }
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
                    if (call.method == "exportSettings" || call.method == "importSettings") documentResult = null
                    result.error("SYSTEM", "Operation failed. Check configuration and device access.", null)
                }
            }
    }
}
