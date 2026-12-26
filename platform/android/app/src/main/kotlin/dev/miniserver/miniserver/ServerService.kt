package dev.miniserver.miniserver

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.SharedPreferences
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.time.ZonedDateTime
import java.time.ZoneId
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.thread

/** Single worker across service generations; no Flutter engine is retained in the background. */
class ServerService : Service() {
    companion object {
        @Volatile var active = false
        @Volatile var startedAt = 0L
        private val workerLock = ReentrantLock()
    }
    private val live = AtomicBoolean(false)
    private var worker: Thread? = null
    private val network = Network()
    private lateinit var config: SharedPreferences
    private lateinit var store: LocalStore
    private lateinit var assistant: Assistant
    private lateinit var router: CommandRouter
    private var lastMaintenance = 0L

    override fun onBind(intent: Intent?): IBinder? = null
    override fun onCreate() {
        super.onCreate()
        config = getSharedPreferences("config", MODE_PRIVATE)
        store = LocalStore(this)
        assistant = Assistant(this, config, store, network)
        router = CommandRouter(assistant)
        if (Build.VERSION.SDK_INT >= 26) {
            (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(
                NotificationChannel("miniserver", "MiniServer service", NotificationManager.IMPORTANCE_LOW))
        }
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, "miniserver") else Notification.Builder(this)
        startForeground(41, builder.setSmallIcon(android.R.drawable.stat_notify_sync).setContentTitle("MiniServer active")
            .setContentText("Telegram assistant running").setOngoing(true).build())
        live.set(true)
        worker = thread(name = "miniserver-worker", isDaemon = true) {
            var locked = false
            try {
                workerLock.lockInterruptibly(); locked = true
                if (live.get()) {
                    active = true; startedAt = SystemClock.elapsedRealtime()
                    val unexpected = config.getBoolean("workerRunning", false)
                    config.edit().putBoolean("workerRunning", true)
                        .putInt("unexpectedRestarts", config.getInt("unexpectedRestarts", 0) + if (unexpected) 1 else 0).commit()
                    store.log("SERVICE_START"); runLoop()
                }
            } catch (_: InterruptedException) { Thread.currentThread().interrupt() }
            finally {
                if (locked) {
                    active = false; config.edit().putBoolean("workerRunning", false).commit(); workerLock.unlock()
                }
                store.close()
            }
        }
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!config.getBoolean("enabled", false)) { stopSelf(); return START_NOT_STICKY }
        return START_STICKY
    }
    override fun onDestroy() {
        live.set(false); network.cancel(); worker?.interrupt(); super.onDestroy()
    }
    override fun onTimeout(startId: Int, fgsType: Int) {
        config.edit().putString("error", "Android foreground-service time limit reached").apply(); stopSelf()
    }
    private fun runLoop() {
        var attempt = 0
        while (live.get() && !Thread.currentThread().isInterrupted) {
            try {
                val token = SecretStore(this).read("bot")
                val chat = config.getString("chatId", "").orEmpty()
                if (token.isBlank() || chat.isBlank()) { Thread.sleep(10000); continue }
                config.edit().putString("heartbeat", ZonedDateTime.now(ZoneId.of("Asia/Kolkata")).toString()).apply()
                if (SystemClock.elapsedRealtime() - lastMaintenance >= 60000 || lastMaintenance == 0L) {
                    assistant.maintain(chat); lastMaintenance = SystemClock.elapsedRealtime()
                }
                flush(token, chat); poll(token, chat); flush(token, chat)
                if (assistant.restartRequested) {
                    assistant.restartRequested = false; router = CommandRouter(assistant)
                    lastMaintenance = 0; store.log("WORKER_RESTART")
                }
                attempt = 0; config.edit().putString("error", "None").apply()
            } catch (_: InterruptedException) { break }
            catch (e: Exception) {
                if (!live.get()) break
                config.edit().putString("error", if (e is ApiFailure) e.message else "Request unavailable")
                    .putInt("apiFailures", config.getInt("apiFailures", 0) + 1).apply()
                store.log("API_FAILURE ${if (e is ApiFailure) e.status else 0}")
                var left = maxOf(Policy.backoff(attempt++), if (e is ApiFailure) e.retrySeconds * 1000 else 0)
                while (left > 0 && live.get()) {
                    val step = minOf(left, 30000L); Thread.sleep(step); left -= step
                    val chat = config.getString("chatId", "").orEmpty()
                    if (chat.isNotBlank()) assistant.maintain(chat, allowNews = false)
                }
            }
        }
    }
    private fun telegram(token: String, route: String, body: JSONObject): JSONObject {
        val response = JSONObject(network.request("https://api.telegram.org/bot$token/$route", body.toString()))
        if (!response.optBoolean("ok")) throw ApiFailure(response.optInt("error_code", 0),
            response.optJSONObject("parameters")?.optLong("retry_after", 0)?.coerceIn(0, 86400) ?: 0)
        return response
    }
    private fun flush(token: String, chat: String) {
        for (item in store.pending()) {
            if (!live.get()) return
            if (item.chat != chat) { store.delivered(item.id); continue }
            for (chunk in item.body.chunked(3500)) telegram(token, "sendMessage", JSONObject()
                .put("chat_id", chat).put("text", chunk).put("disable_web_page_preview", true))
            store.delivered(item.id)
        }
    }
    private fun poll(token: String, chat: String) {
        val result = telegram(token, "getUpdates", JSONObject().put("offset", config.getLong("tgOffset", 0))
            .put("timeout", 18).put("limit", 12).put("allowed_updates", JSONArray().put("message")))
            .optJSONArray("result") ?: return
        for (i in 0 until result.length()) {
            if (!live.get()) return
            val update = result.getJSONObject(i)
            val id = update.optLong("update_id", -1)
            if (id < config.getLong("tgOffset", 0)) continue
            // At-most-once execution: a crash after this commit may lose a command, never repeat a charged call.
            if (!config.edit().putLong("tgOffset", id + 1).commit()) throw ApiFailure()
            val message = update.optJSONObject("message") ?: continue
            val from = message.optJSONObject("from") ?: continue
            val source = message.optJSONObject("chat") ?: continue
            if (!Policy.authorized(chat, source.optString("id"), from.optString("id"),
                source.optString("type"), from.optBoolean("is_bot", true))) continue
            if (message.has("forward_origin") || message.has("forward_from") || message.has("sender_chat")) continue
            val text = message.optString("text").trim().take(4000)
            if (text.isBlank()) continue
            val response = try { router.handle(text) } catch (_: Exception) { "Request unavailable. Check /health and try later." }
            store.enqueue(chat, response, "reply:$id")
        }
    }
}
