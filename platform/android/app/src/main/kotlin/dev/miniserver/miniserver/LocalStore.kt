package dev.miniserver.miniserver

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/** Bounded SQLite state. Message bodies are local app-private data; Android backup is disabled. */
class LocalStore(context: Context) : SQLiteOpenHelper(context, "miniserver.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, tag TEXT UNIQUE, chat TEXT NOT NULL, body TEXT NOT NULL)")
        db.execSQL("CREATE TABLE memory (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL)")
        db.execSQL("CREATE TABLE reminders (id INTEGER PRIMARY KEY AUTOINCREMENT, due INTEGER NOT NULL, body TEXT NOT NULL)")
        db.execSQL("CREATE TABLE seen (id TEXT PRIMARY KEY, at INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE cache (id TEXT PRIMARY KEY, body TEXT NOT NULL, expires INTEGER NOT NULL)")
        db.execSQL("CREATE TABLE logs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, event TEXT NOT NULL)")
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
    private fun prune(table: String, limit: Int) {
        writableDatabase.execSQL("DELETE FROM $table WHERE rowid NOT IN (SELECT rowid FROM $table ORDER BY rowid DESC LIMIT $limit)")
    }
    fun enqueue(chat: String, body: String, tag: String? = null) {
        writableDatabase.insertWithOnConflict("outbox", null, ContentValues().apply {
            put("chat", chat); put("body", body.take(14000)); if (tag != null) put("tag", tag)
        }, SQLiteDatabase.CONFLICT_IGNORE)
        prune("outbox", 200)
    }
    data class Pending(val id: Long, val chat: String, val body: String)
    fun pending(): List<Pending> = readableDatabase.rawQuery("SELECT id,chat,body FROM outbox ORDER BY id LIMIT 10", null).use { c ->
        buildList { while (c.moveToNext()) add(Pending(c.getLong(0), c.getString(1), c.getString(2))) }
    }
    fun delivered(id: Long) { writableDatabase.delete("outbox", "id=?", arrayOf(id.toString())) }
    fun remember(text: String) {
        writableDatabase.insertOrThrow("memory", null, ContentValues().apply { put("body", text.take(500)) }); prune("memory", 30)
    }
    fun memories(): String = readableDatabase.rawQuery("SELECT id,body FROM memory ORDER BY id DESC LIMIT 30", null).use { c ->
        buildList { while (c.moveToNext()) add("${c.getLong(0)}: ${c.getString(1)}") }.joinToString("\n")
    }
    fun forget() { writableDatabase.delete("memory", null, null); writableDatabase.delete("cache", null, null) }
    fun reminder(minutes: Int, text: String): Long = writableDatabase.insertOrThrow("reminders", null, ContentValues().apply {
        put("due", System.currentTimeMillis() + minutes * 60000L); put("body", text.take(500))
    }).also { prune("reminders", 100) }
    fun reminders(): String = readableDatabase.rawQuery("SELECT id,due,body FROM reminders ORDER BY due LIMIT 100", null).use { c ->
        buildList { while (c.moveToNext()) add("${c.getLong(0)}: ${java.time.Instant.ofEpochMilli(c.getLong(1))} ${c.getString(2)}") }.joinToString("\n")
    }
    fun cancelReminder(id: Long): Boolean = writableDatabase.delete("reminders", "id=?", arrayOf(id.toString())) > 0
    fun queueDue(chat: String, now: Long = System.currentTimeMillis()) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.rawQuery("SELECT id,body FROM reminders WHERE due<=?", arrayOf(now.toString())).use { c ->
                while (c.moveToNext()) enqueue(chat, "Reminder: ${c.getString(1)}", "reminder:${c.getLong(0)}")
            }
            db.delete("reminders", "due<=?", arrayOf(now.toString()))
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
    }
    fun unseen(id: String): Boolean = readableDatabase.rawQuery("SELECT 1 FROM seen WHERE id=?", arrayOf(id)).use { !it.moveToFirst() }
    fun markSeen(id: String) {
        writableDatabase.insertWithOnConflict("seen", null, ContentValues().apply {
            put("id", id); put("at", System.currentTimeMillis())
        }, SQLiteDatabase.CONFLICT_REPLACE)
        writableDatabase.execSQL("DELETE FROM seen WHERE at<?", arrayOf(System.currentTimeMillis() - 30L * 86400000))
        prune("seen", 2000)
    }
    fun cached(id: String): String? = readableDatabase.rawQuery("SELECT body FROM cache WHERE id=? AND expires>?", arrayOf(id, System.currentTimeMillis().toString())).use {
        if (it.moveToFirst()) it.getString(0) else null
    }
    fun cache(id: String, body: String, ttl: Long = 3600000) {
        writableDatabase.insertWithOnConflict("cache", null, ContentValues().apply {
            put("id", id); put("body", body.take(1048576)); put("expires", System.currentTimeMillis() + ttl)
        }, SQLiteDatabase.CONFLICT_REPLACE); prune("cache", 30)
    }
    fun log(event: String) {
        // Callers supply fixed event codes only; no exception text, prompts or credentials.
        require(Regex("^[A-Z_0-9 :.-]{1,100}$").matches(event))
        writableDatabase.insertOrThrow("logs", null, ContentValues().apply {
            put("at", System.currentTimeMillis()); put("event", event)
        }); prune("logs", 200)
    }
    fun logs(): String = readableDatabase.rawQuery("SELECT at,event FROM logs ORDER BY id DESC LIMIT 25", null).use { c ->
        buildList { while (c.moveToNext()) add("${java.time.Instant.ofEpochMilli(c.getLong(0))} ${c.getString(1)}") }.joinToString("\n")
    }
}
