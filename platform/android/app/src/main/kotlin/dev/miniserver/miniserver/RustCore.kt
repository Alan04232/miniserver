package dev.miniserver.miniserver

/** Rust fast path with Java fallback when native library is unavailable. */
object RustCore {
    val available: Boolean = try {
        System.loadLibrary("miniserver_core")
        true
    } catch (_: UnsatisfiedLinkError) { false }

    @JvmStatic private external fun fingerprint(text: String): Long

    fun digest(text: String): String {
        if (available) return java.lang.Long.toUnsignedString(fingerprint(text), 16)
        // Identical FNV-1a fallback preserves persistent deduplication across native availability.
        var state = 0xcbf29ce484222325UL
        for (byte in text.toByteArray(Charsets.UTF_8)) {
            state = (state xor byte.toUByte().toULong()) * 0x100000001b3UL
        }
        return state.toString(16)
    }
}
