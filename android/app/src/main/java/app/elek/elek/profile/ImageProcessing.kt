package app.elek.elek.profile

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

/** Outcome of preparing a profile photo for upload. */
sealed class ImageResult {
    class Ready(val jpeg: ByteArray) : ImageResult()
    object TooSmall : ImageResult()
    object Failed : ImageResult()
}

/** Rotation in degrees (clockwise) followed by an optional horizontal mirror, as derived from EXIF. */
data class OrientationTransform(val degrees: Int, val mirror: Boolean)

data class Dimensions(val width: Int, val height: Int)

/**
 * Profile photo preparation, same rules as iOS `AccountScreen.processImage`: at least [MIN_RESOLUTION] pixels on both
 * sides, at most [MAX_RESOLUTION] on the longer side, JPEG quality 0.8. The math is pure so it runs on the JVM.
 */
object ImageProcessing {
    const val MIN_RESOLUTION = 1000
    const val MAX_RESOLUTION = 2500
    const val JPEG_QUALITY = 80

    fun isTooSmall(width: Int, height: Int, minResolution: Int = MIN_RESOLUTION): Boolean = width < minResolution || height < minResolution

    /** Scales the image down so that its longer side is [MAX_RESOLUTION]; smaller images keep their size. */
    fun targetSize(width: Int, height: Int): Dimensions {
        val longest = max(width, height)
        if (longest <= MAX_RESOLUTION) return Dimensions(width, height)
        val scale = MAX_RESOLUTION.toDouble() / longest
        return Dimensions(max(1, (width * scale).roundToInt()), max(1, (height * scale).roundToInt()))
    }

    private fun swapsAxes(orientation: Int) = orientation in SWAPPING_ORIENTATIONS

    /** Size of the image after the EXIF orientation is applied. */
    fun orientedSize(width: Int, height: Int, orientation: Int): Dimensions = if (swapsAxes(orientation)) Dimensions(height, width) else Dimensions(width, height)

    fun orientationTransform(orientation: Int): OrientationTransform = when (orientation) {
        ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> OrientationTransform(0, true)
        ExifInterface.ORIENTATION_ROTATE_180 -> OrientationTransform(180, false)
        ExifInterface.ORIENTATION_FLIP_VERTICAL -> OrientationTransform(180, true)
        ExifInterface.ORIENTATION_TRANSPOSE -> OrientationTransform(90, true)
        ExifInterface.ORIENTATION_ROTATE_90 -> OrientationTransform(90, false)
        ExifInterface.ORIENTATION_TRANSVERSE -> OrientationTransform(270, true)
        ExifInterface.ORIENTATION_ROTATE_270 -> OrientationTransform(270, false)
        else -> OrientationTransform(0, false)
    }

    /** Largest power-of-two `inSampleSize` that keeps the decoded image at least as large as [target]. */
    fun sampleSize(width: Int, height: Int, target: Dimensions): Int {
        var sample = 1
        while (width / (sample * 2) >= target.width && height / (sample * 2) >= target.height) sample *= 2
        return sample
    }

    /** Decodes a picked image (downsampled), applies its EXIF rotation, scales and compresses it. */
    fun fromUri(resolver: ContentResolver, uri: Uri, minResolution: Int = MIN_RESOLUTION): ImageResult = try {
        val orientation = resolver.openInputStream(uri)?.use {
            ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        } ?: ExifInterface.ORIENTATION_NORMAL
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        val oriented = orientedSize(bounds.outWidth, bounds.outHeight, orientation)
        when {
            bounds.outWidth <= 0 || bounds.outHeight <= 0 -> ImageResult.Failed

            isTooSmall(oriented.width, oriented.height, minResolution) -> ImageResult.TooSmall

            else -> {
                val target = targetSize(oriented.width, oriented.height)
                val rawTarget = if (swapsAxes(orientation)) Dimensions(target.height, target.width) else target
                val options = BitmapFactory.Options().apply {
                    inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, rawTarget)
                }
                val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
                if (decoded == null) ImageResult.Failed else render(decoded, orientation, target)
            }
        }
    } catch (e: java.io.IOException) {
        ImageResult.Failed
    } catch (e: OutOfMemoryError) {
        ImageResult.Failed
    }

    /** Prepares an already oriented bitmap (for example a camera capture). */
    fun fromBitmap(bitmap: Bitmap, minResolution: Int = MIN_RESOLUTION): ImageResult = try {
        if (isTooSmall(bitmap.width, bitmap.height, minResolution)) {
            ImageResult.TooSmall
        } else {
            render(bitmap, ExifInterface.ORIENTATION_NORMAL, targetSize(bitmap.width, bitmap.height))
        }
    } catch (e: OutOfMemoryError) {
        ImageResult.Failed
    }

    private fun render(source: Bitmap, orientation: Int, target: Dimensions): ImageResult {
        val transform = orientationTransform(orientation)
        val matrix = Matrix()
        matrix.postRotate(transform.degrees.toFloat())
        if (transform.mirror) matrix.postScale(-1f, 1f)
        val rotatedWidth = if (swapsAxes(orientation)) source.height else source.width
        val scale = target.width.toFloat() / rotatedWidth
        if (scale < 1f) matrix.postScale(scale, scale)
        val result = Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
        val output = ByteArrayOutputStream()
        val compressed = result.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, output)
        return if (compressed) ImageResult.Ready(output.toByteArray()) else ImageResult.Failed
    }

    private val SWAPPING_ORIENTATIONS = setOf(
        ExifInterface.ORIENTATION_TRANSPOSE,
        ExifInterface.ORIENTATION_ROTATE_90,
        ExifInterface.ORIENTATION_TRANSVERSE,
        ExifInterface.ORIENTATION_ROTATE_270
    )
}
