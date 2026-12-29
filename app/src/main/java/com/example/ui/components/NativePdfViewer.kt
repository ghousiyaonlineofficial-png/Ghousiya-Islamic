package com.example.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.NavigateBefore
import androidx.compose.material.icons.automirrored.filled.NavigateNext
import androidx.compose.material.icons.filled.ZoomOutMap
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

private const val PDF_PREFS = "ghousiya_official_pdf_prefs"
private const val MAX_PDF_CACHE_BYTES = 80L * 1024L * 1024L

private fun urlHash(url: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(url.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }.take(24)
}

private fun isValidPdfFile(file: File): Boolean {
    if (!file.exists() || file.length() < 8) return false
    return try {
        val header = ByteArray(5)
        file.inputStream().use { it.read(header) }
        String(header, Charsets.US_ASCII).startsWith("%PDF-")
    } catch (_: Exception) {
        false
    }
}

private fun savedPageFor(context: Context, pdfUrl: String): Int {
    return context.getSharedPreferences(PDF_PREFS, Context.MODE_PRIVATE)
        .getInt("page_${urlHash(pdfUrl)}", 0)
}

private fun savePageFor(context: Context, pdfUrl: String, pageIndex: Int) {
    context.getSharedPreferences(PDF_PREFS, Context.MODE_PRIVATE)
        .edit()
        .putInt("page_${urlHash(pdfUrl)}", pageIndex)
        .apply()
}

private suspend fun downloadPdfToCache(
    context: Context,
    pdfUrl: String,
    onProgress: (Float?) -> Unit
): File = withContext(Dispatchers.IO) {
    val cacheDir = File(context.cacheDir, "official_pdfs").apply { mkdirs() }
    val targetFile = File(cacheDir, "${urlHash(pdfUrl)}.pdf")
    if (isValidPdfFile(targetFile)) {
        onProgress(1f)
        return@withContext targetFile
    }

    val tempFile = File(cacheDir, "${urlHash(pdfUrl)}.tmp")
    val conn = (URL(pdfUrl).openConnection() as HttpURLConnection).apply {
        connectTimeout = 15_000
        readTimeout = 45_000
        instanceFollowRedirects = true
        setRequestProperty("Accept", "application/pdf,*/*")
    }
    try {
        val code = conn.responseCode
        if (code !in 200..299) {
            throw IllegalStateException("HTTP $code")
        }
        val total = conn.contentLengthLong
        var downloaded = 0L
        conn.inputStream.use { input ->
            FileOutputStream(tempFile).use { output ->
                val buffer = ByteArray(16 * 1024)
                while (true) {
                    val read = input.read(buffer)
                    if (read <= 0) break
                    downloaded += read
                    if (downloaded > MAX_PDF_CACHE_BYTES) {
                        throw IllegalStateException("PDF exceeds maximum cache size")
                    }
                    output.write(buffer, 0, read)
                    if (total > 0) {
                        onProgress((downloaded.toFloat() / total.toFloat()).coerceIn(0f, 1f))
                    } else {
                        onProgress(null)
                    }
                }
            }
        }
        if (!isValidPdfFile(tempFile)) {
            tempFile.delete()
            throw IllegalStateException("Downloaded file is not a valid PDF")
        }
        if (targetFile.exists()) targetFile.delete()
        if (!tempFile.renameTo(targetFile)) {
            tempFile.copyTo(targetFile, overwrite = true)
            tempFile.delete()
        }
        targetFile
    } catch (e: Exception) {
        tempFile.delete()
        throw e
    } finally {
        conn.disconnect()
    }
}

@Composable
fun NativePdfViewer(
    pdfUrl: String,
    isUrdu: Boolean,
    onFallbackToWebView: () -> Unit,
    onOpenExternal: () -> Unit
) {
    val context = LocalContext.current
    var loading by remember(pdfUrl) { mutableStateOf(true) }
    var progress by remember(pdfUrl) { mutableStateOf<Float?>(null) }
    var errorMsg by remember(pdfUrl) { mutableStateOf<String?>(null) }
    var cachedFile by remember(pdfUrl) { mutableStateOf<File?>(null) }

    LaunchedEffect(pdfUrl) {
        loading = true
        errorMsg = null
        progress = null
        try {
            cachedFile = downloadPdfToCache(context, pdfUrl) { p ->
                progress = p
            }
        } catch (e: Exception) {
            errorMsg = e.message ?: "Unable to load PDF"
        } finally {
            loading = false
        }
    }

    if (loading) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.height(14.dp))
            Text(
                text = if (isUrdu) "قرآن پاک PDF لوڈ ہو رہا ہے..." else "Opening official PDF...",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                textAlign = TextAlign.Center
            )
            if (progress != null) {
                Spacer(Modifier.height(12.dp))
                LinearProgressIndicator(
                    progress = { progress ?: 0f },
                    modifier = Modifier.fillMaxWidth(0.75f)
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "${((progress ?: 0f) * 100).toInt()}%",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        return
    }

    if (errorMsg != null || cachedFile == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = if (isUrdu) "براہِ راست PDF ریڈر نہیں کھل سکا۔" else "Direct PDF viewer could not load this file.",
                style = MaterialTheme.typography.titleMedium,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = if (isUrdu) "متبادل ویور یا براؤزر میں کھول کر پڑھیں۔" else "Try the alternate viewer or open in your browser.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = onFallbackToWebView) {
                    Text(if (isUrdu) "متبادل ویور" else "Alt Viewer")
                }
                OutlinedButton(onClick = onOpenExternal) {
                    Text(if (isUrdu) "براؤزر میں کھولیں" else "Open External")
                }
            }
        }
        return
    }

    val pdfFile = cachedFile!!
    val renderMutex = remember(pdfFile) { Mutex() }
    var descriptor by remember(pdfFile) { mutableStateOf<ParcelFileDescriptor?>(null) }
    var renderer by remember(pdfFile) { mutableStateOf<PdfRenderer?>(null) }
    var pageCount by remember(pdfFile) { mutableIntStateOf(0) }
    var currentPage by remember(pdfFile) { mutableIntStateOf(savedPageFor(context, pdfUrl)) }
    var pageBitmap by remember(pdfFile) { mutableStateOf<Bitmap?>(null) }
    var pageRendering by remember(pdfFile) { mutableStateOf(true) }
    var showJumpDialog by remember { mutableStateOf(false) }
    var jumpInput by remember { mutableStateOf("") }

    // Zoom & pan state
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    val transformState = rememberTransformableState { zoomChange, panChange, _ ->
        val nextScale = (scale * zoomChange).coerceIn(1f, 4f)
        scale = nextScale
        offset = if (nextScale > 1f) offset + panChange else Offset.Zero
    }

    DisposableEffect(pdfFile) {
        var fd: ParcelFileDescriptor? = null
        var pdfR: PdfRenderer? = null
        try {
            fd = ParcelFileDescriptor.open(pdfFile, ParcelFileDescriptor.MODE_READ_ONLY)
            pdfR = PdfRenderer(fd)
            descriptor = fd
            renderer = pdfR
            pageCount = pdfR.pageCount
            if (currentPage >= pageCount) currentPage = 0
        } catch (e: Exception) {
            errorMsg = e.message ?: "Corrupt PDF"
            pdfR?.close()
            fd?.close()
        }
        onDispose {
            try {
                renderer?.close()
            } catch (_: Exception) {
            }
            try {
                descriptor?.close()
            } catch (_: Exception) {
            }
            renderer = null
            descriptor = null
        }
    }

    LaunchedEffect(renderer, currentPage, pageCount) {
        val activeRenderer = renderer ?: return@LaunchedEffect
        if (pageCount <= 0) return@LaunchedEffect
        val safePage = currentPage.coerceIn(0, pageCount - 1)
        pageRendering = true
        scale = 1f
        offset = Offset.Zero
        savePageFor(context, pdfUrl, safePage)

        val rendered = withContext(Dispatchers.IO) {
            renderMutex.withLock {
                try {
                    activeRenderer.openPage(safePage).use { page ->
                        val targetWidth = 1440
                        val ratio = targetWidth.toFloat() / page.width.toFloat().coerceAtLeast(1f)
                        val targetHeight = (page.height * ratio).toInt().coerceIn(400, 2600)
                        val bmp = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888)
                        bmp.eraseColor(AndroidColor.WHITE)
                        page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        bmp
                    }
                } catch (_: Exception) {
                    null
                }
            }
        }
        pageBitmap = rendered
        pageRendering = false
    }

    if (showJumpDialog && pageCount > 0) {
        AlertDialog(
            onDismissRequest = { showJumpDialog = false },
            title = { Text(if (isUrdu) "صفحہ نمبر درج کریں" else "Go to Page") },
            text = {
                OutlinedTextField(
                    value = jumpInput,
                    onValueChange = { jumpInput = it.filter { ch -> ch.isDigit() } },
                    label = { Text("1 - $pageCount") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val n = jumpInput.toIntOrNull()
                        if (n != null && n in 1..pageCount) {
                            currentPage = n - 1
                        }
                        showJumpDialog = false
                    }
                ) {
                    Text(if (isUrdu) "کھولیں" else "Go")
                }
            },
            dismissButton = {
                TextButton(onClick = { showJumpDialog = false }) {
                    Text(if (isUrdu) "منسوخ" else "Cancel")
                }
            }
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(Color(0xFF1A2420))
                .pointerInput(Unit) {
                    detectTapGestures(
                        onDoubleTap = {
                            if (scale > 1.2f) {
                                scale = 1f
                                offset = Offset.Zero
                            } else {
                                scale = 2.2f
                            }
                        }
                    )
                }
                .transformable(state = transformState),
            contentAlignment = Alignment.Center
        ) {
            val bmp = pageBitmap
            if (bmp != null) {
                Image(
                    bitmap = bmp.asImageBitmap(),
                    contentDescription = "Page ${currentPage + 1} of $pageCount",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(6.dp)
                        .graphicsLayer(
                            scaleX = scale,
                            scaleY = scale,
                            translationX = offset.x,
                            translationY = offset.y
                        )
                )
            }
            if (pageRendering && bmp == null) {
                CircularProgressIndicator(color = Color.White)
            }
        }

        // Bottom page controls
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 4.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(
                    onClick = { if (currentPage > 0) currentPage -= 1 },
                    enabled = currentPage > 0
                ) {
                    Icon(
                        Icons.AutoMirrored.Filled.NavigateBefore,
                        contentDescription = if (isUrdu) "پچھلا صفحہ" else "Previous page"
                    )
                }

                Surface(
                    shape = RoundedCornerShape(50),
                    color = MaterialTheme.colorScheme.primaryContainer,
                    onClick = {
                        jumpInput = "${currentPage + 1}"
                        showJumpDialog = true
                    }
                ) {
                    Text(
                        text = if (pageCount > 0) "${currentPage + 1} / $pageCount" else "—",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (scale > 1.05f) {
                        IconButton(
                            onClick = {
                                scale = 1f
                                offset = Offset.Zero
                            }
                        ) {
                            Icon(
                                Icons.Default.ZoomOutMap,
                                contentDescription = if (isUrdu) "زوم ری سیٹ" else "Reset zoom",
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                    Spacer(Modifier.width(4.dp))
                    IconButton(
                        onClick = { if (currentPage < pageCount - 1) currentPage += 1 },
                        enabled = currentPage < pageCount - 1
                    ) {
                        Icon(
                            Icons.AutoMirrored.Filled.NavigateNext,
                            contentDescription = if (isUrdu) "اگلا صفحہ" else "Next page"
                        )
                    }
                }
            }
        }
    }
}
