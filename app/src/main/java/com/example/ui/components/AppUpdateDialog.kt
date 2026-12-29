package com.example.ui.components

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.BuildConfig
import com.example.data.AppUpdateSettings
import com.example.data.BrandingSettings

fun resolveSafeUpdateUrl(settings: AppUpdateSettings, branding: BrandingSettings): String? {
    val candidates = listOf(
        settings.updateUrl,
        branding.playStoreUrl,
        branding.androidApkUrl,
        branding.webAppUrl
    )
    val raw = candidates
        .mapNotNull { it?.trim() }
        .firstOrNull { it.startsWith("https://") }
        ?: return null
    val driveId = Regex("/d/([a-zA-Z0-9_-]{10,})").find(raw)?.groupValues?.getOrNull(1)
        ?: Regex("[?&]id=([a-zA-Z0-9_-]{10,})").find(raw)?.groupValues?.getOrNull(1)
    return if (driveId != null &&
        (raw.contains("drive.google.com", ignoreCase = true) ||
            raw.contains("drive.usercontent.google.com", ignoreCase = true))
    ) {
        "https://drive.usercontent.google.com/download?id=$driveId&export=download&confirm=t"
    } else {
        raw
    }
}

fun isUpdateAvailable(settings: AppUpdateSettings): Boolean =
    settings.updateEnabled && settings.latestVersionCode > BuildConfig.VERSION_CODE

fun isForceUpdateRequired(settings: AppUpdateSettings): Boolean =
    isUpdateAvailable(settings) &&
        (settings.forceUpdate || BuildConfig.VERSION_CODE < settings.minSupportedVersionCode)

@Composable
fun AppUpdateDialog(
    settings: AppUpdateSettings,
    branding: BrandingSettings,
    isUrdu: Boolean,
    onTrackDownload: (isApk: Boolean) -> Unit = {},
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val forceUpdate = isForceUpdateRequired(settings)
    val targetUrl = resolveSafeUpdateUrl(settings, branding)
    val versionName = settings.latestVersionName?.takeIf { it.isNotBlank() } ?: "${settings.latestVersionCode}.0"
    val title = settings.updateTitle?.takeIf { it.isNotBlank() }
        ?: if (isUrdu) "نیا اپ ڈیٹ دستیاب ہے" else "New Update Available"
    val message = settings.updateMessage?.takeIf { it.isNotBlank() }
        ?: if (isUrdu) {
            "نئے فیچرز اور بہتر کارکردگی کے لیے براہ کرم Ghousiya Islamic ایپ اپ ڈیٹ کریں۔"
        } else {
            "Please update Ghousiya Islamic to enjoy the latest features, layouts, and improvements."
        }
    val notes = if (isUrdu) {
        settings.updateNotesUr?.takeIf { it.isNotBlank() } ?: settings.updateNotesEn
    } else {
        settings.updateNotesEn?.takeIf { it.isNotBlank() } ?: settings.updateNotesUr
    }

    val pulseTransition = rememberInfiniteTransition(label = "update_icon_pulse")
    val iconScale by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.09f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200),
            repeatMode = RepeatMode.Reverse
        ),
        label = "update_icon_scale"
    )

    Dialog(
        onDismissRequest = {
            if (!forceUpdate) onDismiss()
        },
        properties = DialogProperties(
            dismissOnBackPress = !forceUpdate,
            dismissOnClickOutside = !forceUpdate
        )
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.4f)),
            tonalElevation = 6.dp,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("app_update_dialog")
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 580.dp)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.horizontalGradient(
                                listOf(
                                    MaterialTheme.colorScheme.primary,
                                    MaterialTheme.colorScheme.primary.copy(alpha = 0.84f)
                                )
                            )
                        )
                        .padding(horizontal = 20.dp, vertical = 18.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(50.dp)
                                .graphicsLayer {
                                    scaleX = iconScale
                                    scaleY = iconScale
                                }
                                .background(
                                    color = Color.White.copy(alpha = 0.18f),
                                    shape = RoundedCornerShape(14.dp)
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = if (forceUpdate) Icons.Default.WarningAmber else Icons.Default.SystemUpdate,
                                contentDescription = title,
                                tint = Color.White,
                                modifier = Modifier.size(28.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = if (isUrdu) {
                                    "نیا ورژن v$versionName (Build ${settings.latestVersionCode}) • موجودہ v${BuildConfig.VERSION_NAME}"
                                } else {
                                    "v$versionName (Build ${settings.latestVersionCode}) • Installed v${BuildConfig.VERSION_NAME}"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.88f)
                            )
                        }
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 20.dp, vertical = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Text(
                        text = message,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    if (!notes.isNullOrBlank()) {
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = if (isUrdu) "نیا کیا ہے:" else "What's New:",
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = notes,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    if (forceUpdate) {
                        Text(
                            text = if (isUrdu) {
                                "ایپ کا استعمال جاری رکھنے کے لیے یہ اپ ڈیٹ ضروری ہے۔"
                            } else {
                                "This update is required to continue using the app."
                            },
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 20.dp, end = 20.dp, bottom = 20.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (!forceUpdate) {
                        OutlinedButton(
                            onClick = onDismiss,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("app_update_later_button")
                        ) {
                            Text(text = if (isUrdu) "بعد میں" else "Later")
                        }
                    }

                    Button(
                        onClick = {
                            if (targetUrl != null) {
                                val opened = runCatching {
                                    context.startActivity(
                                        Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl))
                                    )
                                }.isSuccess
                                if (!opened) {
                                    Toast.makeText(
                                        context,
                                        if (isUrdu) "اپ ڈیٹ لنک نہیں کھل سکا" else "Could not open update link",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                } else {
                                    val isApk = !targetUrl.contains("play.google.com", ignoreCase = true) &&
                                        (targetUrl.contains("drive.google", ignoreCase = true) ||
                                            targetUrl.contains("drive.usercontent", ignoreCase = true) ||
                                            targetUrl.lowercase().endsWith(".apk"))
                                    onTrackDownload(isApk)
                                    if (!forceUpdate) onDismiss()
                                }
                            } else {
                                Toast.makeText(
                                    context,
                                    if (isUrdu) "اپ ڈیٹ لنک ابھی سیٹ نہیں ہوا" else "Update link is not configured yet",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        },
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("app_update_now_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(text = if (isUrdu) "اپ ڈیٹ کریں" else "Update Now")
                    }
                }
            }
        }
    }
}
