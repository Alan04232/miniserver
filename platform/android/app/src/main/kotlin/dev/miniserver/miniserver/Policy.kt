package dev.miniserver.miniserver

import java.time.ZonedDateTime
import java.util.Locale

/** Pure policy: no Android, network, credentials or model-driven actions. */
object Policy {
    val commands = setOf("/start", "/help", "/ask", "/news", "/tech", "/research", "/jobs",
        "/status", "/battery", "/health", "/usage", "/settings", "/schedule", "/memory",
        "/logs", "/restart", "/update", "/briefing", "/model", "/setmorning", "/setevening",
        "/setbudget", "/confirm", "/cancel")

    fun authorized(owner: String, chat: String, sender: String, type: String, bot: Boolean): Boolean =
        owner.toLongOrNull()?.let { it > 0 } == true && owner == chat && owner == sender &&
            type == "private" && !bot

    fun normalize(text: String): String {
        val clean = text.trim().take(4000)
        if (clean.startsWith('/')) return clean.substringBefore(' ').substringBefore('@')
            .lowercase(Locale.ROOT) + clean.substringAfter(' ', "").let { if (it.isBlank()) "" else " $it" }
        val lower = clean.lowercase(Locale.ROOT)
        val aliases = mapOf("help" to "/help", "status" to "/status", "battery" to "/battery",
            "news" to "/news", "technology news" to "/tech", "research papers" to "/research",
            "jobs" to "/jobs", "settings" to "/settings", "health" to "/health")
        aliases[lower]?.let { return it }
        Regex("^set (morning|evening) (?:news )?to ([0-9]{2}:[0-9]{2})$").matchEntire(lower)?.let {
            return "/settings set ${it.groupValues[1]} ${it.groupValues[2]}"
        }
        Regex("^remind me in ([0-9]+) minutes? (.+)$", RegexOption.IGNORE_CASE).matchEntire(clean)?.let {
            return "/schedule add ${it.groupValues[1]} ${it.groupValues[2]}"
        }
        return "/ask $clean"
    }

    fun validSetting(key: String, value: String): Boolean = when (key) {
        "morning", "evening" -> Regex("^([01][0-9]|2[0-3]):[0-5][0-9]$").matches(value)
        "budget" -> value.toIntOrNull() in 100..1000000
        "inputLimit" -> value.toIntOrNull() in 256..8000
        "outputLimit" -> value.toIntOrNull() in 32..2000
        "lowBattery" -> value.toIntOrNull() in 5..50
        "hotBattery" -> value.toIntOrNull() in 35..60
        "model", "fallback" -> Regex("^[a-zA-Z0-9_.:/-]{1,120}$").matches(value)
        "topics", "jobQuery" -> value.length in 1..200 && !value.contains('\n')
        "alerts", "newsEnabled", "researchEnabled", "jobsEnabled" -> value in setOf("true", "false")
        else -> false
    }

    // Conservative UTF-8 byte reservation plus message envelope allowance, not a tokenizer.
    fun reservation(system: String, user: String, output: Int): Int =
        system.toByteArray(Charsets.UTF_8).size + user.toByteArray(Charsets.UTF_8).size + output + 256

    fun due(now: ZonedDateTime, time: String, lastDay: String): Boolean =
        now.toLocalDate().toString() != lastDay && now.toLocalTime() >= java.time.LocalTime.parse(time)

    fun backoff(attempt: Int): Long = (2000L shl attempt.coerceIn(0, 6)).coerceAtMost(120000L)
}
