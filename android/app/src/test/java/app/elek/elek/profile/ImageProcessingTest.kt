package app.elek.elek.profile

import androidx.exifinterface.media.ExifInterface
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ImageProcessingTest {
    @Test
    fun imagesBelowMinimumResolutionAreTooSmall() {
        assertTrue(ImageProcessing.isTooSmall(500, 500))
        assertTrue(ImageProcessing.isTooSmall(999, 3000))
        assertTrue(ImageProcessing.isTooSmall(3000, 999))
        assertFalse(ImageProcessing.isTooSmall(1000, 1000))
        assertFalse(ImageProcessing.isTooSmall(500, 500, minResolution = 0))
    }

    @Test
    fun largeImagesAreScaledToMaximumOnLongerSide() {
        assertEquals(Dimensions(2500, 2500), ImageProcessing.targetSize(3000, 3000))
        assertEquals(Dimensions(2500, 1250), ImageProcessing.targetSize(5000, 2500))
        assertEquals(Dimensions(1250, 2500), ImageProcessing.targetSize(2000, 4000))
    }

    @Test
    fun imagesWithinMaximumKeepTheirSize() {
        assertEquals(Dimensions(1500, 1500), ImageProcessing.targetSize(1500, 1500))
        assertEquals(Dimensions(2500, 1000), ImageProcessing.targetSize(2500, 1000))
    }

    @Test
    fun orientationsThatRotateByQuarterTurnsSwapAxes() {
        assertEquals(Dimensions(300, 400), ImageProcessing.orientedSize(400, 300, ExifInterface.ORIENTATION_ROTATE_90))
        assertEquals(Dimensions(300, 400), ImageProcessing.orientedSize(400, 300, ExifInterface.ORIENTATION_TRANSVERSE))
        assertEquals(Dimensions(400, 300), ImageProcessing.orientedSize(400, 300, ExifInterface.ORIENTATION_ROTATE_180))
        assertEquals(Dimensions(400, 300), ImageProcessing.orientedSize(400, 300, ExifInterface.ORIENTATION_NORMAL))
    }

    @Test
    fun orientationTransformMatchesExifSpecification() {
        assertEquals(OrientationTransform(0, false), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_NORMAL))
        assertEquals(OrientationTransform(90, false), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_ROTATE_90))
        assertEquals(OrientationTransform(180, false), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_ROTATE_180))
        assertEquals(OrientationTransform(270, false), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_ROTATE_270))
        assertEquals(OrientationTransform(0, true), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_FLIP_HORIZONTAL))
        assertEquals(OrientationTransform(180, true), ImageProcessing.orientationTransform(ExifInterface.ORIENTATION_FLIP_VERTICAL))
    }

    @Test
    fun sampleSizeNeverDropsBelowTarget() {
        assertEquals(1, ImageProcessing.sampleSize(3000, 3000, Dimensions(2500, 2500)))
        assertEquals(2, ImageProcessing.sampleSize(5000, 5000, Dimensions(2500, 2500)))
        assertEquals(4, ImageProcessing.sampleSize(12000, 9000, Dimensions(2500, 1875)))
        assertEquals(1, ImageProcessing.sampleSize(1500, 1500, Dimensions(1500, 1500)))
    }
}
