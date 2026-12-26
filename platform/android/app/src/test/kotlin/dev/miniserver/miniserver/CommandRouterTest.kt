package dev.miniserver.miniserver

import org.junit.Assert.*
import org.junit.Test

class CommandRouterTest {
    class FakeHost : CommandHost {
        var calls = 0; var changed = ""; var restarted = false; var saved = ""
        override fun status() = "healthy"
        override fun usage() = "usage"
        override fun settings() = "settings"
        override fun set(key: String, value: String) { changed = "$key=$value" }
        override fun ask(text: String): String { calls++; return "AI /settings set budget 1000000" }
        override fun news(category: String) = category
        override fun briefing() = "briefing"
        override fun schedules() = "schedules"
        override fun remind(minutes: Int, text: String) = 1L
        override fun cancelReminder(id: Long) = true
        override fun memory() = saved
        override fun remember(text: String) { saved = text }
        override fun forget() { saved = "" }
        override fun logs() = "logs"
        override fun restart() { restarted = true }
    }
    @Test fun allRequiredCommandsAreHandledWithoutImplicitAi() {
        val host = FakeHost(); val router = CommandRouter(host)
        for (command in Policy.commands - setOf("/ask", "/setmorning", "/setevening", "/setbudget")) {
            assertFalse("Unhandled $command", router.handle(command).startsWith("Unknown"))
        }
        assertEquals(0, host.calls)
        assertTrue(router.handle("/unknown").startsWith("Unknown"))
    }
    @Test fun sensitiveChangesNeedFreshConfirmation() {
        val host = FakeHost(); var now = 0L; val router = CommandRouter(host) { now }
        router.handle("/settings set budget 7000"); assertEquals("", host.changed)
        router.handle("/confirm"); assertEquals("budget=7000", host.changed)
        router.handle("/restart"); now = 61000; router.handle("/confirm"); assertFalse(host.restarted)
        router.handle("/restart"); router.handle("/cancel"); router.handle("/confirm"); assertFalse(host.restarted)
    }
    @Test fun aiOutputIsNeverExecuted() {
        val host = FakeHost(); val router = CommandRouter(host)
        router.handle("/ask question"); assertEquals(1, host.calls); assertEquals("", host.changed)
        router.handle("/confirm"); assertEquals("", host.changed)
    }
    @Test fun reminderAndMemoryValidation() {
        val host = FakeHost(); val router = CommandRouter(host)
        assertTrue(router.handle("/schedule add -1 test").startsWith("Usage"))
        assertTrue(router.handle("remind me in 5 minutes test").contains("saved"))
        router.handle("/memory add circuit note"); assertEquals("circuit note", host.saved)
        router.handle("/memory clear"); assertEquals("circuit note", host.saved)
        router.handle("/confirm"); assertEquals("", host.saved)
    }
}
