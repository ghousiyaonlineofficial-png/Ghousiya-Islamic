package com.example.utils

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.util.Base64
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.InputStream
import kotlin.math.max

object ImageUploadHelper {

    /**
     * Compresses an image picked from the system Photo Picker into a compact JPEG Data URL.
     * Guaranteed to be well under [maxChars] (default 240,000 characters) to store reliably
     * inside Firestore documents on the free Firebase Spark plan without needing Cloud Storage.
     */
    suspend fun compressImageUriToDataUrl(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 512,
        maxChars: Int = 240_000
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            // First decode bounds
            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, options)
            } ?: throw IllegalArgumentException("Cannot open image stream from selected URI")

            val origWidth = options.outWidth
            val origHeight = options.outHeight
            if (origWidth <= 0 || origHeight <= 0) {
                throw IllegalArgumentException("Invalid image dimensions")
            }

            // Calculate sample size
            var inSampleSize = 1
            val maxEdge = max(origWidth, origHeight)
            while ((maxEdge / (inSampleSize * 2)) >= maxDimensionPx) {
                inSampleSize *= 2
            }

            // Decode sampled bitmap
            val decodeOptions = BitmapFactory.Options().apply {
                this.inSampleSize = inSampleSize
                inPreferredConfig = Bitmap.Config.RGB_565 // Memory-efficient
            }
            val sampledBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, decodeOptions)
            } ?: throw IllegalStateException("Failed to decode sampled bitmap")

            // Correct EXIF orientation if needed
            val orientedBitmap = applyExifOrientation(context, uri, sampledBitmap)

            // Scale precisely to maxDimensionPx
            val currentMax = max(orientedBitmap.width, orientedBitmap.height)
            val scaledBitmap = if (currentMax > maxDimensionPx) {
                val scale = maxDimensionPx.toFloat() / currentMax.toFloat()
                val targetW = (orientedBitmap.width * scale).toInt().coerceAtLeast(1)
                val targetH = (orientedBitmap.height * scale).toInt().coerceAtLeast(1)
                Bitmap.createScaledBitmap(orientedBitmap, targetW, targetH, true).also {
                    if (it != orientedBitmap && orientedBitmap != sampledBitmap) {
                        orientedBitmap.recycle()
                    }
                }
            } else {
                orientedBitmap
            }

            // Compress progressively down from quality 82 to 40 until within maxChars
            var quality = 82
            var base64Result: String? = null

            while (quality >= 38) {
                val stream = ByteArrayOutputStream()
                scaledBitmap.compress(Bitmap.CompressFormat.JPEG, quality, stream)
                val bytes = stream.toByteArray()
                val base64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                val dataUrl = "data:image/jpeg;base64,$base64"
                if (dataUrl.length <= maxChars) {
                    base64Result = dataUrl
                    break
                }
                quality -= 10
            }

            if (scaledBitmap != sampledBitmap) {
                scaledBitmap.recycle()
            }
            sampledBitmap.recycle()

            base64Result ?: throw IllegalStateException("Image is too large to compress under ${maxChars / 1000} KB")
        }
    }

    /**
     * Decodes a "data:image/...;base64,..." string directly into an Android ImageBitmap.
     */
    fun decodeDataUrlToImageBitmap(dataUrl: String): ImageBitmap? {
        return try {
            val commaIdx = dataUrl.indexOf(',')
            val base64Content = if (commaIdx != -1) dataUrl.substring(commaIdx + 1) else dataUrl
            val decodedBytes = Base64.decode(base64Content, Base64.DEFAULT)
            val bitmap = BitmapFactory.decodeByteArray(decodedBytes, 0, decodedBytes.size)
            bitmap?.asImageBitmap()
        } catch (_: Exception) {
            null
        }
    }

    private fun applyExifOrientation(context: Context, uri: Uri, bitmap: Bitmap): Bitmap {
        return try {
            val inputStream: InputStream? = context.contentResolver.openInputStream(uri)
            val exif = inputStream?.use { ExifInterface(it) } ?: return bitmap
            val orientation = exif.getAttributeInt(
                ExifInterface.TAG_ORIENTATION,
                ExifInterface.ORIENTATION_NORMAL
            )
            val matrix = Matrix()
            when (orientation) {
                ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
                ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
                ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
                ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
                ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
                else -> return bitmap
            }
            Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
        } catch (_: Exception) {
            bitmap
        }
    }
}
