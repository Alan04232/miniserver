package dev.miniserver.miniserver

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class ApiFailure(val status: Int = 0, val retrySeconds: Long = 0) : IOException(
    if (status == 0) "Network request unavailable" else "HTTP $status")

/** No remote error body or URL enters an exception. Redirects cannot leak bearer credentials. */
class Network(private val connect: (URL) -> HttpURLConnection = { it.openConnection() as HttpURLConnection }) {
    @Volatile private var current: HttpURLConnection? = null
    fun cancel() { current?.disconnect() }
    fun request(url: String, body: String? = null, key: String? = null, timeout: Int = 25000): String {
        var connection: HttpURLConnection? = null
        try {
            val endpoint = URL(url)
            require(endpoint.protocol == "https" && endpoint.userInfo == null)
            connection = connect(endpoint)
            current = connection
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 12000
            connection.readTimeout = timeout
            connection.requestMethod = if (body == null) "GET" else "POST"
            connection.setRequestProperty("User-Agent", "MiniServer/0.2")
            if (key != null) connection.setRequestProperty("Authorization", "Bearer $key")
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
            val code = connection.responseCode
            if (code !in 200..299) throw ApiFailure(code,
                connection.getHeaderField("Retry-After")?.toLongOrNull()?.coerceIn(0, 86400) ?: 0)
            val bytes = ByteArrayOutputStream()
            connection.inputStream.use { stream ->
                val buffer = ByteArray(8192)
                while (true) {
                    if (Thread.currentThread().isInterrupted) throw ApiFailure()
                    val count = stream.read(buffer)
                    if (count < 0) break
                    if (bytes.size() + count > 1048576) throw ApiFailure()
                    bytes.write(buffer, 0, count)
                }
            }
            return bytes.toString("UTF-8")
        } catch (e: ApiFailure) { throw e }
        catch (_: Exception) { throw ApiFailure() }
        finally { current = null; connection?.disconnect() }
    }
}
