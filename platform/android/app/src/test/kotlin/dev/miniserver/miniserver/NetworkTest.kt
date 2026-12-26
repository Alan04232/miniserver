package dev.miniserver.miniserver

import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL

class FakeConnection(private val code: Int = 200, private val response: String = "{}") : HttpURLConnection(URL("https://example.invalid")) {
    var closed = false
    val written = ByteArrayOutputStream()
    override fun connect() = Unit
    override fun disconnect() { closed = true }
    override fun usingProxy() = false
    override fun getResponseCode() = code
    override fun getInputStream() = ByteArrayInputStream(response.toByteArray())
    override fun getOutputStream() = written
    override fun getHeaderField(name: String): String? = if (name == "Retry-After") "60" else null
}
class NetworkTest {
    @Test fun requestEncodesJsonAndDisallowsRedirects() {
        val connection = FakeConnection()
        assertEquals("{}", Network { connection }.request("https://example.invalid", "{\"a\":1}"))
        assertEquals("{\"a\":1}", connection.written.toString("UTF-8"))
        assertFalse(connection.instanceFollowRedirects); assertTrue(connection.closed)
    }
    @Test fun errorBodiesNeverEscapeAndRetryAfterIsCaptured() {
        for (code in listOf(301, 401, 403, 429, 500)) {
            val connection = FakeConnection(code, "untrusted sensitive response")
            try { Network { connection }.request("https://example.invalid"); fail("Expected failure") }
            catch (e: ApiFailure) { assertEquals("HTTP $code", e.message); assertEquals(60L, e.retrySeconds) }
            assertTrue(connection.closed)
        }
    }
    @Test fun rejectsCleartextAndOversizedResponses() {
        var connected = false
        try { Network { connected = true; FakeConnection() }.request("http://example.invalid"); fail() }
        catch (_: ApiFailure) { assertFalse(connected) }
        try { Network { FakeConnection(response = "x".repeat(1048577)) }.request("https://example.invalid"); fail() }
        catch (e: ApiFailure) { assertEquals(0, e.status) }
    }
    @Test fun timeoutMessageIsSanitized() {
        try { Network { throw java.net.SocketTimeoutException("secret-bearing URL") }.request("https://example.invalid"); fail() }
        catch (e: ApiFailure) { assertEquals("Network request unavailable", e.message) }
    }
}
