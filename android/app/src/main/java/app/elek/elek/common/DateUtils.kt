package app.elek.elek.common

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private val TURKISH = Locale("tr", "TR")

private val isoPatterns = listOf("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", "yyyy-MM-dd'T'HH:mm:ssXXX")

/** Parses the API's ISO-8601 timestamps (with or without fractional seconds). Null when malformed. */
fun String.parseIsoDate(): Date? {
    // The server may send more than 3 fractional digits; SimpleDateFormat only understands millis.
    val normalized = replace(Regex("(\\.\\d{3})\\d+"), "$1")
    for (pattern in isoPatterns) {
        try {
            val format = SimpleDateFormat(pattern, Locale.US)
            format.isLenient = false
            format.parse(normalized)?.let { return it }
        } catch (_: Exception) {
            // try the next pattern
        }
    }
    return null
}

/** Formats a date like the API expects (UTC, millisecond precision). */
fun Date.toIsoString(): String {
    val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    format.timeZone = TimeZone.getTimeZone("UTC")
    return format.format(this)
}

private fun sameDay(a: Calendar, b: Calendar) = a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR)

/** Turkish relative day label, the same rules as iOS `Date.timeAgoDisplay()`. */
fun Date.timeAgoDisplay(now: Date = Date()): String {
    val target = Calendar.getInstance().also { it.time = this }
    val today = Calendar.getInstance().also { it.time = now }
    val yesterday = Calendar.getInstance().also {
        it.time = now
        it.add(Calendar.DAY_OF_YEAR, -1)
    }
    return when {
        sameDay(target, today) -> "Bugün"

        sameDay(target, yesterday) -> "Dün"

        target.get(Calendar.YEAR) == today.get(Calendar.YEAR) &&
            target.get(Calendar.WEEK_OF_YEAR) == today.get(Calendar.WEEK_OF_YEAR) ->
            SimpleDateFormat("EEEE", TURKISH).format(this)

        else -> SimpleDateFormat("d MMMM yyyy", TURKISH).format(this)
    }
}

/** "HH:mm" in the device time zone. */
fun Date.toHourAndMinute(): String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(this)
