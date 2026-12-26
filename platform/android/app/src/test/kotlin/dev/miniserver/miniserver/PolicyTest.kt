package dev.miniserver.miniserver

import org.junit.Assert.*
import org.junit.Test
import java.time.ZonedDateTime

class PolicyTest {
    @Test fun authorizationRequiresPrivateOwnerAndMatchingSender() {
        assertTrue(Policy.authorized("1", "1", "1", "private", false))
        assertFalse(Policy.authorized("1", "1", "2", "private", false))
        assertFalse(Policy.authorized("1", "2", "1", "private", false))
        assertFalse(Policy.authorized("1", "1", "1", "group", false))
        assertFalse(Policy.authorized("1", "1", "1", "private", true))
        assertFalse(Policy.authorized("", "", "", "private", false))
        assertFalse(Policy.authorized("-1", "-1", "-1", "private", false))
    }
    @Test fun schedulingIncludesExactTimeAndCatchesUpOncePerDay() {
        val now = ZonedDateTime.parse("2026-01-02T07:00:00+05:30[Asia/Kolkata]")
        assertTrue(Policy.due(now, "07:00", "2026-01-01"))
        assertFalse(Policy.due(now, "07:00", "2026-01-02"))
        assertFalse(Policy.due(now, "16:30", ""))
        assertTrue(Policy.due(now.plusHours(10), "16:30", ""))
    }
    @Test fun inputValidationAndUtf8Budget() {
        assertFalse(Policy.validSetting("morning", "24:00"))
        assertFalse(Policy.validSetting("botToken", "anything"))
        assertFalse(Policy.validSetting("budget", "99"))
        assertTrue(Policy.validSetting("model", "openrouter/free"))
        assertEquals(561, Policy.reservation("a", "😀", 300))
        assertEquals(120000L, Policy.backoff(100))
    }
    @Test fun deterministicNaturalLanguage() {
        assertEquals("/settings set morning 08:00", Policy.normalize("Set morning news to 08:00"))
        assertEquals("/schedule add 5 check server", Policy.normalize("remind me in 5 minutes check server"))
        assertEquals("/status", Policy.normalize("/STATUS@miniserver"))
        assertEquals("/ask explain circuits", Policy.normalize("explain circuits"))
    }
    @Test fun stableNativeFallbackFingerprint() {
        assertEquals("cbf29ce484222325", RustCore.digest(""))
        assertEquals("a430d84680aabd0b", RustCore.digest("hello"))
    }
}
