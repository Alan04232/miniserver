package dev.miniserver.miniserver

interface CommandHost {
    fun status(): String
    fun usage(): String
    fun settings(): String
    fun set(key: String, value: String)
    fun ask(text: String): String
    fun news(category: String): String
    fun briefing(): String
    fun schedules(): String
    fun remind(minutes: Int, text: String): Long
    fun cancelReminder(id: Long): Boolean
    fun memory(): String
    fun remember(text: String)
    fun forget()
    fun logs(): String
    fun restart()
}

/** Every state-changing sensitive request is explicit and confirmed; AI output is never routed here. */
class CommandRouter(private val host: CommandHost, private val now: () -> Long = { System.currentTimeMillis() }) {
    private var pending: (() -> Unit)? = null
    private var pendingAt = 0L
    private fun confirm(description: String, action: () -> Unit): String {
        pending = action; pendingAt = now()
        return "$description\nSend /confirm within 60 seconds, or /cancel."
    }
    fun handle(raw: String): String {
        val text = Policy.normalize(raw)
        val command = text.substringBefore(' ')
        val arg = text.substringAfter(' ', "").trim()
        return when (command) {
            "/start", "/help" -> "MiniServer: " + Policy.commands.sorted().joinToString(" ") +
                "\n/ask question; /settings set key value; /schedule add minutes text; " +
                "/schedule cancel id; /memory add text; /memory clear. Private owner chat only. " +
                "Never send credentials. News and AI content cannot change settings."
            "/status", "/battery", "/health" -> host.status()
            "/usage" -> host.usage()
            "/news", "/tech", "/research", "/jobs" -> host.news(command.drop(1))
            "/briefing" -> host.briefing()
            "/ask" -> if (arg.isBlank()) "Usage: /ask question" else host.ask(arg)
            "/model" -> if (arg.isEmpty()) host.settings() else setting("model", arg)
            "/setmorning", "/setevening", "/setbudget" -> setting(command.removePrefix("/set"), arg)
            "/settings" -> {
                val parts = arg.split(' ', limit = 3)
                if (arg.isEmpty()) host.settings()
                else if (parts.size == 3 && parts[0] == "set") setting(parts[1], parts[2])
                else "Usage: /settings set key value\n${host.settings()}"
            }
            "/schedule" -> {
                val parts = arg.split(' ', limit = 3)
                when {
                    arg.isEmpty() -> host.schedules()
                    parts.size == 3 && parts[0] == "add" && parts[1].toIntOrNull() in 1..525600 && parts[2].isNotBlank() ->
                        "Reminder ${host.remind(parts[1].toInt(), parts[2])} saved. Delivery may be delayed by Android or network outages."
                    parts.size == 2 && parts[0] == "cancel" && parts[1].toLongOrNull() != null ->
                        if (host.cancelReminder(parts[1].toLong())) "Reminder cancelled." else "Reminder not found."
                    else -> "Usage: /schedule add minutes text, /schedule cancel id"
                }
            }
            "/memory" -> when {
                arg == "clear" -> confirm("Clear saved memory and AI response cache?") { host.forget() }
                arg.startsWith("add ") && arg.length > 4 -> { host.remember(arg.drop(4)); "Memory saved locally. Included in future AI questions." }
                arg.isEmpty() -> host.memory().ifBlank { "No saved memory. Use /memory add text." }
                else -> "Usage: /memory, /memory add text, /memory clear"
            }
            "/logs" -> host.logs().ifBlank { "No local events." }
            "/restart" -> confirm("Restart the worker after this reply?") { host.restart() }
            "/update" -> "Install updates manually from the trusted repository Actions artifacts. " +
                "Verify the signing certificate matches the installed app before updating. " +
                "No remote download, shell execution or silent installation is supported."
            "/confirm" -> {
                val action = pending; pending = null
                if (action == null || now() - pendingAt !in 0..60000) "No active confirmation."
                else { action(); "Confirmed." }
            }
            "/cancel" -> { pending = null; "Pending action cancelled." }
            else -> "Unknown command. Use /help."
        }
    }
    private fun setting(key: String, value: String): String =
        if (!Policy.validSetting(key, value)) "Invalid setting. Use /settings to see supported keys."
        else confirm("Set $key to $value?") { host.set(key, value) }
}
