package com.example.utils

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.util.Base64
import android.util.Log
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.concurrent.TimeUnit
import kotlin.math.max

object ImageUploadHelper {

    private const val TAG = "ImageUploadHelper"
    private const val CLOUDINARY_CLOUD_NAME = "ahhs5h8y"
    private const val CLOUDINARY_UPLOAD_PRESET = "ml_default"
    private const val CLOUDINARY_UPLOAD_URL =
        "https://api.cloudinary.com/v1_1/$CLOUDINARY_CLOUD_NAME/image/upload"

    private val httpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .build()
    }

    /**
     * Uploads an image selected via the Android Photo Picker to Cloudinary (unsigned preset)
     * and returns its HTTPS `secure_url`. If the network or Cloudinary upload fails, falls back
     * seamlessly to a compact Firestore-safe JPEG Data URL.
     */
    suspend fun uploadImage(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 1280
    ): Result<String> = withContext(Dispatchers.IO) {
        val cloudResult = runCatching {
            val jpegBytes = decodeAndCompressToJpegBytes(
                context = context,
                uri = uri,
                maxDimensionPx = maxDimensionPx,
                quality = 85
            )
            uploadBytesToCloudinary(jpegBytes)
        }
        if (cloudResult.isSuccess) {
            return@withContext cloudResult
        }
        Log.w(
            TAG,
            "Cloudinary upload failed, falling back to Firestore data URL: ${cloudResult.exceptionOrNull()?.message}"
        )
        compressImageUriToDataUrl(context, uri)
    }

    private fun uploadBytesToCloudinary(jpegBytes: ByteArray): String {
        val requestBody = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("upload_preset", CLOUDINARY_UPLOAD_PRESET)
            .addFormDataPart(
                "file",
                "ghousiya_${System.currentTimeMillis()}.jpg",
                jpegBytes.toRequestBody("image/jpeg".toMediaType())
            )
            .build()

        val request = Request.Builder()
            .url(CLOUDINARY_UPLOAD_URL)
            .post(requestBody)
            .build()

        httpClient.newCall(request).execute().use { response ->
            val bodyString = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                throw IllegalStateException("Cloudinary HTTP ${response.code}: $bodyString")
            }
            val json = JSONObject(bodyString)
            val secureUrl = json.optString("secure_url", "").trim()
            if (!secureUrl.startsWith("https://")) {
                throw IllegalStateException("Cloudinary response missing secure_url")
            }
            return secureUrl
        }
    }

    /**
     * Compresses an image picked from the system Photo Picker into a compact JPEG Data URL.
     * Guaranteed to be well under [maxChars] (default 240,000 characters) to store reliably
     * inside Firestore documents as a fallback when offline or if Cloudinary is unavailable.
     */
    suspend fun compressImageUriToDataUrl(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int = 512,
        maxChars: Int = 240_000
    ): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val scaledBitmap = decodeOrientedScaledBitmap(context, uri, maxDimensionPx)
            try {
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

                base64Result
                    ?: throw IllegalStateException("Image is too large to compress under ${maxChars / 1000} KB")
            } finally {
                if (!scaledBitmap.isRecycled) {
                    scaledBitmap.recycle()
                }
            }
        }
    }

    private fun decodeAndCompressToJpegBytes(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int,
        quality: Int
    ): ByteArray {
        val scaledBitmap = decodeOrientedScaledBitmap(context, uri, maxDimensionPx)
        return try {
            val stream = ByteArrayOutputStream()
            scaledBitmap.compress(Bitmap.CompressFormat.JPEG, quality, stream)
            stream.toByteArray()
        } finally {
            if (!scaledBitmap.isRecycled) {
                scaledBitmap.recycle()
            }
        }
    }

    private fun decodeOrientedScaledBitmap(
        context: Context,
        uri: Uri,
        maxDimensionPx: Int
    ): Bitmap {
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

        var inSampleSize = 1
        val maxEdge = max(origWidth, origHeight)
        while ((maxEdge / (inSampleSize * 2)) >= maxDimensionPx) {
            inSampleSize *= 2
        }

        val decodeOptions = BitmapFactory.Options().apply {
            this.inSampleSize = inSampleSize
            inPreferredConfig = Bitmap.Config.RGB_565
        }
        val sampledBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOptions)
        } ?: throw IllegalStateException("Failed to decode sampled bitmap")

        val orientedBitmap = applyExifOrientation(context, uri, sampledBitmap)
        if (orientedBitmap != sampledBitmap && !sampledBitmap.isRecycled) {
            sampledBitmap.recycle()
        }

        val currentMax = max(orientedBitmap.width, orientedBitmap.height)
        return if (currentMax > maxDimensionPx) {
            val scale = maxDimensionPx.toFloat() / currentMax.toFloat()
            val targetW = (orientedBitmap.width * scale).toInt().coerceAtLeast(1)
            val targetH = (orientedBitmap.height * scale).toInt().coerceAtLeast(1)
            Bitmap.createScaledBitmap(orientedBitmap, targetW, targetH, true).also {
                if (it != orientedBitmap && !orientedBitmap.isRecycled) {
                    orientedBitmap.recycle()
                }
            }
        } else {
            orientedBitmap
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
