package dev.miniserver.miniserver

import android.content.SharedPreferences
import org.json.JSONObject

/** Portable configuration only. Never exports tokens, ownership, history, notes or pending messages. */
object SettingsBackup {
    private val defaults: Map<String, Any> = mapOf("model" to "openrouter/free", "fallback" to "openrouter/free",
        "morning" to "07:00", "evening" to "16:30", "budget" to 6000, "inputLimit" to 2000,
        "outputLimit" to 300, "lowBattery" to 20, "hotBattery" to 45, "alerts" to true,
        "newsEnabled" to true, "researchEnabled" to false, "jobsEnabled" to false)
    fun export(config: SharedPreferences): String {
        val values = JSONObject()
        for ((key, default) in defaults) values.put(key, config.all[key] ?: default)
        for (key in listOf("topics", "jobQuery")) config.getString(key, "")?.takeIf { it.isNotBlank() }?.let { values.put(key, it) }
        return JSONObject().put("version", 1).put("settings", values).toString(2)
    }
    fun restore(config: SharedPreferences, text: String) {
        require(text.toByteArray(Charsets.UTF_8).size <= 32768)
        val root = JSONObject(text); require(root.getInt("version") == 1)
        val values = root.getJSONObject("settings")
        val keys = values.keys().asSequence().toList()
        require(keys.all { it in defaults || it in listOf("topics", "jobQuery") })
        require(keys.all { Policy.validSetting(it, values.get(it).toString()) })
        val editor = config.edit()
        for (key in keys) when (defaults[key]) {
            is Int -> editor.putInt(key, values.get(key).toString().toInt())
            is Boolean -> editor.putBoolean(key, values.get(key).toString().toBooleanStrict())
            else -> editor.putString(key, values.getString(key))
        }
        check(editor.commit())
    }
}
