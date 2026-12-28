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
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties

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
    return if (id != null) "https://drive.google.com/uc?export=download&id=$id" else safe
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

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun DriveViewerDialog(
    title: String,
    driveUrl: String,
    isUrdu: Boolean,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val previewUrl = remember(driveUrl) { toDrivePreviewUrl(driveUrl) }
    val downloadUrl = remember(driveUrl) { toDriveDownloadUrl(driveUrl) }
    var isLoading by remember { mutableStateOf(true) }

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
                        Text(
                            text = title,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    actions = {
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
                                contentDescription = if (isUrdu) "ڈرائیو میں کھولیں" else "Open in browser"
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
                Box(modifier = Modifier.fillMaxSize()) {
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
                                text = if (isUrdu) "لوڈ ہو رہا ہے..." else "Loading Google Drive viewer...",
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
