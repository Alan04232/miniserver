package dev.miniserver.miniserver

import android.content.SharedPreferences
import android.util.Xml
import org.xmlpull.v1.XmlPullParser
import java.util.Locale

class NewsSource(private val store: LocalStore, private val network: Network, private val config: SharedPreferences) {
    data class Headline(val title: String, val url: String) {
        val id: String get() = RustCore.digest(title.lowercase(Locale.ROOT).trim())
    }
    private fun feeds(category: String): List<String> = when (category) {
        "research" -> listOf("https://rss.arxiv.org/rss/cs.AI", "https://rss.arxiv.org/rss/cs.RO")
        "jobs" -> listOf("https://weworkremotely.com/categories/remote-programming-jobs.rss")
        "tech" -> listOf("https://feeds.arstechnica.com/arstechnica/technology-lab", "https://hackaday.com/blog/feed/", "https://www.nasa.gov/feed/")
        else -> listOf("https://feeds.bbci.co.uk/news/technology/rss.xml", "https://www.nasa.gov/feed/",
            "https://hnrss.org/frontpage", "https://hackaday.com/blog/feed/")
    }
    fun headlines(category: String, onlyNew: Boolean = false): List<Headline> {
        val items = ArrayList<Headline>(); val seen = HashSet<String>()
        val filters = config.getString(if (category == "jobs") "jobQuery" else "topics", "").orEmpty()
            .lowercase(Locale.ROOT).split(',').map { it.trim() }.filter { it.isNotEmpty() }
        for (feed in feeds(category)) {
            if (Thread.currentThread().isInterrupted) break
            try {
                val xml = store.cached(feed) ?: network.request(feed, timeout = 15000).also { store.cache(feed, it, 900000) }
                for (item in parse(xml)) if (seen.add(item.id) && (!onlyNew || store.unseen(item.id)) &&
                    (filters.isEmpty() || filters.any { item.title.lowercase(Locale.ROOT).contains(it) })) items.add(item)
            } catch (_: Exception) { store.log("FEED_UNAVAILABLE") }
        }
        return items.take(12)
    }
    fun parse(xml: String): List<Headline> {
        require(!xml.contains("<!DOCTYPE", ignoreCase = true) && !xml.contains("<!ENTITY", ignoreCase = true))
        val parser = Xml.newPullParser(); parser.setInput(xml.reader())
        val items = ArrayList<Headline>()
        var inside = false; var title = ""; var link = ""; var event = parser.eventType
        while (event != XmlPullParser.END_DOCUMENT && items.size < 50) {
            if (event == XmlPullParser.START_TAG) when (parser.name.lowercase(Locale.ROOT)) {
                "item", "entry" -> { inside = true; title = ""; link = "" }
                "title" -> if (inside) title = parser.nextText().trim().take(200)
                "link" -> if (inside) {
                    val rel = parser.getAttributeValue(null, "rel"); val href = parser.getAttributeValue(null, "href")
                    if (rel == null || rel == "alternate") link = (href ?: parser.nextText()).trim().take(500)
                }
            } else if (event == XmlPullParser.END_TAG && parser.name.lowercase(Locale.ROOT) in listOf("item", "entry")) {
                inside = false
                if (title.isNotBlank() && link.startsWith("https://")) items.add(Headline(title, link))
            }
            event = parser.next()
        }
        return items
    }
    fun render(items: List<Headline>): String = if (items.isEmpty()) "No matching headlines available. Feeds may be unavailable."
        else items.joinToString("\n\n", "Source headlines (untrusted external content):\n") { "• ${it.title}\n${it.url}" }
}
