package com.example.ui.components

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage

private val DRIVE_PATH_ID_REGEX = Regex("/d/([a-zA-Z0-9_-]{10,})")
private val DRIVE_QUERY_ID_REGEX = Regex("[?&]id=([a-zA-Z0-9_-]{10,})")

fun extractDriveFileId(rawUrl: String): String? {
    val trimmed = rawUrl.trim()
    if (trimmed.isEmpty()) return null
    DRIVE_PATH_ID_REGEX.find(trimmed)?.groupValues?.getOrNull(1)?.let { return it }
    DRIVE_QUERY_ID_REGEX.find(trimmed)?.groupValues?.getOrNull(1)?.let { return it }
    return null
}

fun safeHttpsUrl(rawUrl: String?): String? {
    val trimmed = rawUrl?.trim().orEmpty()
    if (!trimmed.startsWith("https://")) return null
    return trimmed
}

fun isLibraryImageFile(rawUrl: String, fileType: String? = null): Boolean {
    if (fileType.equals("image", ignoreCase = true)) return true
    val clean = rawUrl.substringBefore('?').substringBefore('#').lowercase()
    return clean.endsWith(".jpg") || clean.endsWith(".jpeg") || clean.endsWith(".png") ||
        clean.endsWith(".webp") || clean.endsWith(".gif")
}

fun toDrivePreviewUrl(rawUrl: String): String? {
    val safe = safeHttpsUrl(rawUrl) ?: return null
    if (safe.contains("drive.google.com/drive/folders") || safe.contains("docs.google.com/forms")) {
        return safe
    }
    val id = extractDriveFileId(safe)
    if (id != null) {
        return when {
            safe.contains("docs.google.com/document") -> "https://docs.google.com/document/d/$id/preview"
            safe.contains("docs.google.com/spreadsheets") -> "https://docs.google.com/spreadsheets/d/$id/preview"
            safe.contains("docs.google.com/presentation") -> "https://docs.google.com/presentation/d/$id/preview"
            else -> "https://drive.google.com/file/d/$id/preview"
        }
    }
    val pathWithoutQuery = safe.substringBefore('?').substringBefore('#').lowercase()
    return if (pathWithoutQuery.endsWith(".pdf")) {
        "https://docs.google.com/gview?embedded=true&url=${java.net.URLEncoder.encode(safe, "UTF-8")}"
    } else {
        safe
    }
}

fun toDriveDownloadUrl(rawUrl: String): String? {
    val safe = safeHttpsUrl(rawUrl) ?: return null
    if (safe.contains("docs.google.com/") || safe.contains("drive.google.com/drive/folders")) {
        return safe
    }
    val id = extractDriveFileId(safe)
    if (id != null) return "https://drive.google.com/uc?export=download&id=$id"
    if (safe.contains("res.cloudinary.com/") && !safe.contains("/fl_attachment/")) {
        if (safe.contains("/image/upload/")) return safe.replace("/image/upload/", "/image/upload/fl_attachment/")
        if (safe.contains("/video/upload/")) return safe.replace("/video/upload/", "/video/upload/fl_attachment/")
    }
    return safe
}

fun openDriveExternalUrl(context: Context, url: String) {
    val safe = safeHttpsUrl(url) ?: return
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safe)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, "Unable to open link", Toast.LENGTH_SHORT).show()
    }
}

fun shareLibraryItem(
    context: Context,
    title: String,
    url: String,
    description: String? = null,
    appName: String = "Ghousiya Islamic"
) {
    val safe = safeHttpsUrl(url) ?: return
    val text = buildString {
        append(title)
        if (!description.isNullOrBlank()) {
            append("\n")
            append(description.trim())
        }
        append("\n\n")
        append(safe)
        append("\n— ")
        append(appName.ifBlank { "Ghousiya Islamic" })
    }
    try {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, text)
        }
        context.startActivity(Intent.createChooser(sendIntent, title))
    } catch (_: Exception) {
        Toast.makeText(context, "Unable to share link", Toast.LENGTH_SHORT).show()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun DriveViewerDialog(
    title: String,
    driveUrl: String,
    isUrdu: Boolean,
    fileType: String? = null,
    description: String? = null,
    brandingLogoUrl: String? = null,
    appName: String = "Ghousiya Islamic",
    logoStamped: Boolean = false,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val isImage = remember(driveUrl, fileType) { isLibraryImageFile(driveUrl, fileType) }
    val isDirectPdf = remember(driveUrl, fileType) {
        val safe = safeHttpsUrl(driveUrl) ?: ""
        val isDrive = extractDriveFileId(safe) != null
        val looksPdf = fileType.equals("pdf", ignoreCase = true) ||
            safe.substringBefore('?').substringBefore('#').lowercase().endsWith(".pdf")
        safe.startsWith("https://") && !isDrive && looksPdf
    }
    var useWebFallback by remember(driveUrl) { mutableStateOf(false) }
    val previewUrl = remember(driveUrl, isImage) {
        if (isImage) safeHttpsUrl(driveUrl) else toDrivePreviewUrl(driveUrl)
    }
    val downloadUrl = remember(driveUrl) { toDriveDownloadUrl(driveUrl) }
    var isLoading by remember { mutableStateOf(!isImage && !isDirectPdf) }

    androidx.compose.runtime.LaunchedEffect(previewUrl) {
        if (previewUrl == null) {
            onDismiss()
        }
    }
    if (previewUrl == null) {
        return
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        BackHandler { onDismiss() }
        Scaffold(
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.primary,
                        titleContentColor = Color.White,
                        navigationIconContentColor = Color.White,
                        actionIconContentColor = Color.White
                    ),
                    navigationIcon = {
                        IconButton(onClick = onDismiss) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = if (isUrdu) "بند کریں" else "Close reader"
                            )
                        }
                    },
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            if (!brandingLogoUrl.isNullOrBlank()) {
                                AsyncImage(
                                    model = brandingLogoUrl,
                                    contentDescription = appName,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(28.dp)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(Color.White)
                                )
                            }
                            Column {
                                Text(
                                    text = title,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    style = MaterialTheme.typography.titleSmall
                                )
                                Text(
                                    text = appName,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White.copy(alpha = 0.8f)
                                )
                            }
                        }
                    },
                    actions = {
                        IconButton(
                            onClick = { shareLibraryItem(context, title, driveUrl, description, appName) }
                        ) {
                            Icon(
                                imageVector = Icons.Default.Share,
                                contentDescription = if (isUrdu) "شیئر کریں" else "Share file"
                            )
                        }
                        if (downloadUrl != null) {
                            IconButton(onClick = { openDriveExternalUrl(context, downloadUrl) }) {
                                Icon(
                                    imageVector = Icons.Default.Download,
                                    contentDescription = if (isUrdu) "ڈاؤنلوڈ کریں" else "Download file"
                                )
                            }
                        }
                        IconButton(onClick = { openDriveExternalUrl(context, previewUrl) }) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                                contentDescription = if (isUrdu) "براؤزر میں کھولیں" else "Open in browser"
                            )
                        }
                    }
                )
            }
        ) { padding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(if (isImage) Color(0xFF0D1613) else MaterialTheme.colorScheme.background)
                ) {
                    if (isImage) {
                        AsyncImage(
                            model = previewUrl,
                            contentDescription = title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(12.dp)
                        )
                        if (!logoStamped && !brandingLogoUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = brandingLogoUrl,
                                contentDescription = appName,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(16.dp)
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(Color.White)
                                    .border(2.dp, Color(0xFFC89B3C), CircleShape)
                                    .padding(2.dp)
                            )
                        }
                    } else if (isDirectPdf && !useWebFallback) {
                        NativePdfViewer(
                            pdfUrl = safeHttpsUrl(driveUrl) ?: previewUrl,
                            isUrdu = isUrdu,
                            onFallbackToWebView = {
                                isLoading = true
                                useWebFallback = true
                            },
                            onOpenExternal = { openDriveExternalUrl(context, previewUrl) }
                        )
                    } else {
                        AndroidView(
                            modifier = Modifier.fillMaxSize(),
                            factory = { ctx ->
                                WebView(ctx).apply {
                                    settings.javaScriptEnabled = true
                                    settings.domStorageEnabled = true
                                    settings.allowFileAccess = false
                                    settings.allowContentAccess = false
                                    settings.builtInZoomControls = true
                                    settings.displayZoomControls = false
                                    webViewClient = object : WebViewClient() {
                                        override fun onPageFinished(view: WebView?, url: String?) {
                                            isLoading = false
                                        }

                                        override fun shouldOverrideUrlLoading(
                                            view: WebView?,
                                            request: WebResourceRequest?
                                        ): Boolean {
                                            val nextUrl = request?.url?.toString().orEmpty()
                                            return !nextUrl.startsWith("https://")
                                        }
                                    }
                                    loadUrl(previewUrl)
                                }
                            }
                        )
                        if (isLoading) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .align(Alignment.Center)
                                    .padding(24.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Spacer(Modifier.weight(1f))
                                CircularProgressIndicator()
                                Spacer(Modifier.width(12.dp))
                                Text(
                                    text = if (isUrdu) "لوڈ ہو رہا ہے..." else "Loading viewer...",
                                    style = MaterialTheme.typography.bodyMedium
                                )
                                Spacer(Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
        }
    }
}
