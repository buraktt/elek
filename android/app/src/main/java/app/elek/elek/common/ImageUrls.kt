package app.elek.elek.common

/**
 * Thumbnail variant of an uploaded image: `.../name.jpg?x=1` becomes `.../name_t.jpg?x=1`.
 * Returns null for null or empty input.
 */
fun thumbnailUrl(url: String?): String? {
    if (url.isNullOrEmpty()) return null
    val queryStart = url.indexOf('?').let { if (it < 0) url.length else it }
    val base = url.substring(0, queryStart)
    val query = url.substring(queryStart)
    val dot = base.lastIndexOf('.')
    val slash = base.lastIndexOf('/')
    val thumb = if (dot > slash) base.substring(0, dot) + "_t" + base.substring(dot) else base + "_t"
    return thumb + query
}
