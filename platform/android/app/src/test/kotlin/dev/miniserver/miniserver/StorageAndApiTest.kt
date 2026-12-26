package dev.miniserver.miniserver

import android.content.Context
import android.content.Intent
import android.os.BatteryManager
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28])
class StorageAndApiTest {
    private lateinit var context: Context
    private lateinit var store: LocalStore
    @Before fun prepare() {
        context = RuntimeEnvironment.getApplication()
        context.deleteDatabase("miniserver.db")
        context.getSharedPreferences("config", 0).edit().clear().commit()
        store = LocalStore(context)
    }
    @After fun close() { store.close() }
    @Test fun offlineQueueSurvivesReopenAndDeduplicates() {
        store.enqueue("1", "pending alert", "battery")
        store.enqueue("1", "pending alert", "battery")
        store.close(); store = LocalStore(context)
        assertEquals(1, store.pending().size)
        val item = store.pending().first(); assertEquals("pending alert", item.body)
        store.delivered(item.id); assertTrue(store.pending().isEmpty())
    }
    @Test fun dueRemindersMoveTransactionallyToOutbox() {
        store.reminder(1, "check circuit")
        store.queueDue("1", System.currentTimeMillis() + 61000)
        store.queueDue("1", System.currentTimeMillis() + 61000)
        assertEquals(1, store.pending().size); assertEquals("", store.reminders())
    }
    @Test fun memoryAndNewsDeduplicationPersist() {
        store.remember("preference"); store.markSeen("headline")
        store.close(); store = LocalStore(context)
        assertTrue(store.memories().contains("preference")); assertFalse(store.unseen("headline"))
        store.forget(); assertEquals("", store.memories())
    }
    @Test fun cacheExpiresAndLogsRejectSensitiveFreeText() {
        store.cache("x", "cached", -1); assertNull(store.cached("x"))
        try { store.log("https://credential.invalid"); fail() } catch (_: IllegalArgumentException) { }
        repeat(250) { store.log("EVENT $it") }
        assertEquals(25, store.logs().lines().size)
    }
    @Test fun rssAndAtomParseWithSourceLinks() {
        val source = NewsSource(store, Network(), context.getSharedPreferences("config", 0))
        val rss = "<rss><channel><item><title>Circuit</title><link>https://example.invalid/article</link></item></channel></rss>"
        assertEquals("Circuit", source.parse(rss).single().title)
        val atom = "<feed><entry><title>Paper</title><link href=\"https://example.invalid/paper\" rel=\"alternate\"/></entry></feed>"
        assertEquals("https://example.invalid/paper", source.parse(atom).single().url)
        try { source.parse("<!DOCTYPE x><rss/>"); fail() } catch (_: IllegalArgumentException) { }
    }
    @Test fun feedsAreDeduplicatedAndCachedWithMockResponses() {
        var requests = 0
        val rss = "<rss><channel><item><title>Robotics</title><link>https://example.invalid/article</link></item></channel></rss>"
        val source = NewsSource(store, Network { requests++; FakeConnection(response = rss) }, context.getSharedPreferences("config", 0))
        assertEquals(1, source.headlines("news").size)
        source.headlines("news"); assertEquals(4, requests)
        store.markSeen(RustCore.digest("robotics")); assertTrue(source.headlines("news", true).isEmpty())
    }
    @Test fun feedFailureDoesNotCrashOtherCommands() {
        val source = NewsSource(store, Network { FakeConnection(500) }, context.getSharedPreferences("config", 0))
        assertTrue(source.headlines("research").isEmpty())
    }
    @Test fun aiReservationAndResponseCacheAreDurable() {
        var requests = 0
        val config = context.getSharedPreferences("config", 0)
        val network = Network { requests++; FakeConnection(response = "{\"choices\":[{\"message\":{\"content\":\"answer\"}}],\"usage\":{\"total_tokens\":30}}") }
        val assistant = Assistant(context, config, store, network) { "mock-placeholder" }
        assertEquals("answer", assistant.ask("question"))
        val used = config.getInt("tokens", 0); assertTrue(used > 30)
        assertEquals("answer", assistant.ask("question")); assertEquals(1, requests)
        assertEquals(used, config.getInt("tokens", 0))
        config.edit().putInt("budget", 100).commit()
        assertTrue(assistant.ask("another question").contains("insufficient")); assertEquals(1, requests)
    }
    @Test fun failedAiKeepsReservationAndAppliesCooldown() {
        var requests = 0
        val config = context.getSharedPreferences("config", 0)
        val assistant = Assistant(context, config, store, Network { requests++; FakeConnection(429) }) { "mock-placeholder" }
        assertTrue(assistant.ask("question").contains("unavailable"))
        assertTrue(config.getInt("tokens", 0) > 0)
        assertTrue(assistant.ask("question").contains("cooling down")); assertEquals(1, requests)
    }
    @Test fun configurationSurvivesRecreation() {
        val config = context.getSharedPreferences("config", 0)
        Assistant(context, config, store, Network()).set("model", "openrouter/free")
        assertTrue(Assistant(context, context.getSharedPreferences("config", 0), store, Network()).settings().contains("openrouter/free"))
    }
    @Test fun backupExcludesCredentialsAndRejectsUnknownFieldsAtomically() {
        val config = context.getSharedPreferences("config", 0)
        config.edit().putString("chatId", "1").putString("botToken", "mock-placeholder").putInt("budget", 7000).commit()
        val backup = SettingsBackup.export(config)
        assertFalse(backup.contains("chatId")); assertFalse(backup.contains("botToken")); assertFalse(backup.contains("mock-placeholder"))
        config.edit().putInt("budget", 1000).commit()
        SettingsBackup.restore(config, backup); assertEquals(7000, config.getInt("budget", 0))
        try { SettingsBackup.restore(config, "{\"version\":1,\"settings\":{\"budget\":8000,\"botToken\":\"x\"}}"); fail() }
        catch (_: IllegalArgumentException) { assertEquals(7000, config.getInt("budget", 0)) }
    }
    @Suppress("DEPRECATION")
    @Test fun hardwareAlertsArePersistedWithoutNetwork() {
        context.sendStickyBroadcast(Intent(Intent.ACTION_BATTERY_CHANGED)
            .putExtra(BatteryManager.EXTRA_LEVEL, 10).putExtra(BatteryManager.EXTRA_SCALE, 100)
            .putExtra(BatteryManager.EXTRA_TEMPERATURE, 460).putExtra(BatteryManager.EXTRA_VOLTAGE, 3700)
            .putExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_DISCHARGING))
        val config = context.getSharedPreferences("config", 0)
        var requests = 0
        val assistant = Assistant(context, config, store, Network { requests++; FakeConnection(500) })
        assistant.maintain("1", allowNews = false)
        assertEquals(0, requests); assertEquals(2, store.pending().size)
        assistant.maintain("1", allowNews = false); assertEquals(2, store.pending().size)
        val status = SystemReport.status(context, config)
        assertEquals(10, status["battery"]); assertEquals(46.0, status["temperature"])
        assertEquals(3700, status["voltageMv"]); assertNull(status["cpuTemperature"])
    }
}
