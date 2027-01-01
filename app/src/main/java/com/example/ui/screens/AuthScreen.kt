package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AddLocationAlt
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import com.example.ui.components.SupportLegalCard
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import coil.compose.AsyncImage
import com.example.BuildConfig
import com.example.R
import com.example.data.AppUpdateSettings
import com.example.data.BrandingSettings
import com.example.data.attemptAutoSignIn
import com.example.data.onGoogleSignInClicked
import com.example.ui.components.SmartImage
import com.example.ui.components.BrandLogoImage
import com.example.ui.components.ErrorBanner
import com.example.ui.components.LanguageToggleChip
import com.example.ui.components.isUpdateAvailable
import com.example.ui.components.toDriveDownloadUrl
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.LocalGhousiyaPalette

@Composable
fun AuthScreen(
    isUrdu: Boolean,
    onToggleLanguage: () -> Unit,
    onAuthSuccess: () -> Unit,
    logoUrl: String? = null,
    backgroundUrl: String? = null,
    promptMessage: String? = null,
    onDismiss: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }
    val strings = LocalAppStrings.current
    val palette = LocalGhousiyaPalette.current

    if (onDismiss != null) {
        BackHandler(onBack = onDismiss)
    }

    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            scope = scope,
            onAuthSuccess = onAuthSuccess,
            onUnauthenticated = { /* Stay on sign-in screen */ }
        )
    }

    val bgPreview = if (LocalInspectionMode.current) painterResource(R.drawable.img_splash_pattern) else null

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.onPrimaryContainer)
    ) {
        val authBgUrl = backgroundUrl?.trim()?.takeIf {
            it.startsWith("https://") || it.startsWith("data:image/")
        }
        AsyncImage(
            model = R.drawable.img_splash_pattern,
            contentDescription = null,
            placeholder = bgPreview,
            error = bgPreview,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
        if (authBgUrl != null) {
            SmartImage(
                model = authBgUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            palette.onPrimaryContainer.copy(alpha = 0.55f),
                            palette.primary.copy(alpha = 0.72f),
                            palette.onPrimaryContainer.copy(alpha = 0.94f)
                        )
                    )
                )
        )

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = maxHeight)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 24.dp, vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    if (onDismiss != null) {
                        IconButton(
                            onClick = onDismiss,
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .testTag("auth_back_button")
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = strings.back,
                                tint = Color.White
                            )
                        }
                    }
                    LanguageToggleChip(
                        onToggle = onToggleLanguage,
                        onDarkSurface = true,
                        modifier = Modifier.align(Alignment.TopEnd)
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

            Column(
                modifier = Modifier.widthIn(max = 420.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(100),
                    color = palette.primary.copy(alpha = 0.6f),
                    border = BorderStroke(2.dp, palette.secondary.copy(alpha = 0.85f)),
                    modifier = Modifier.padding(4.dp)
                ) {
                    BrandLogoImage(
                        logoUrl = logoUrl,
                        size = 112.dp,
                        modifier = Modifier.padding(6.dp)
                    )
                }

                Spacer(Modifier.height(22.dp))

                Text(
                    text = strings.authWelcomeTitle,
                    style = MaterialTheme.typography.displaySmall,
                    color = palette.secondary,
                    textAlign = TextAlign.Center
                )

                Spacer(Modifier.height(8.dp))

                Text(
                    text = strings.authWelcomeSubtitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White.copy(alpha = 0.92f),
                    textAlign = TextAlign.Center
                )

                Spacer(Modifier.height(22.dp))

                if (!promptMessage.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = palette.secondary.copy(alpha = 0.16f),
                        border = BorderStroke(1.dp, palette.secondary.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = promptMessage,
                            style = MaterialTheme.typography.bodyMedium,
                            color = palette.secondary,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                }

                if (errorMessage != null) {
                    ErrorBanner(message = errorMessage ?: "")
                    Spacer(Modifier.height(14.dp))
                }

                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = Color.White.copy(alpha = 0.1f),
                    border = BorderStroke(1.dp, palette.secondary.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Button(
                            onClick = {
                                errorMessage = null
                                isLoading = true
                                onGoogleSignInClicked(
                                    context = context,
                                    credentialManager = credentialManager,
                                    scope = scope,
                                    onAuthSuccess = {
                                        isLoading = false
                                        onAuthSuccess()
                                    },
                                    onAuthError = { msg ->
                                        isLoading = false
                                        errorMessage = msg
                                    },
                                    onAuthCancelled = { detail ->
                                        isLoading = false
                                        errorMessage = if (!detail.isNullOrBlank()) {
                                            "${strings.authCancelledNote}\n[$detail]"
                                        } else {
                                            strings.authCancelledNote
                                        }
                                    }
                                )
                            },
                            enabled = !isLoading,
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = palette.secondary,
                                contentColor = palette.onPrimaryContainer
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(54.dp)
                                .testTag("google_sign_in_button")
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(22.dp),
                                    strokeWidth = 2.5.dp,
                                    color = palette.onPrimaryContainer
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Default.AccountCircle,
                                    contentDescription = null,
                                    modifier = Modifier.size(22.dp)
                                )
                                Spacer(Modifier.width(10.dp))
                                Text(
                                    text = strings.signInWithGoogle,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        Spacer(Modifier.height(14.dp))

                        Text(
                            text = strings.authNote,
                            style = MaterialTheme.typography.bodySmall,
                            color = Color.White.copy(alpha = 0.8f),
                            textAlign = TextAlign.Center
                        )

                        if (onDismiss != null) {
                            Spacer(Modifier.height(8.dp))
                            TextButton(
                                onClick = onDismiss,
                                modifier = Modifier.testTag("auth_continue_guest_button")
                            ) {
                                Text(
                                    text = if (strings.isUrdu) "لاگ ان کے بغیر جاری رکھیں" else "Continue as Guest",
                                    color = palette.secondary,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }
            }

                Spacer(Modifier.height(20.dp))
            }
        }
    }
}

@Composable
fun GuestProfileScreen(
    isUrdu: Boolean,
    branding: BrandingSettings = BrandingSettings(),
    appUpdateSettings: AppUpdateSettings = AppUpdateSettings(),
    allowShareDownload: Boolean = true,
    onTrackDownload: (isApk: Boolean) -> Unit = {},
    onCheckForUpdates: () -> Unit = {},
    onSignInClick: () -> Unit,
    onToggleLanguage: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenAbout: () -> Unit = {},
    onOpenTerms: () -> Unit = {}
) {
    val strings = LocalAppStrings.current
    val palette = LocalGhousiyaPalette.current
    val context = LocalContext.current
    Scaffold(
        topBar = {
            com.example.ui.components.GhousiyaTopBar(title = strings.profileTitle)
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = palette.onPrimaryContainer,
                border = BorderStroke(1.dp, palette.secondary.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(22.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    BrandLogoImage(
                        logoUrl = branding.resolvedMobileIconUrl(),
                        size = 76.dp,
                        contentDescription = branding.appName ?: strings.appTitle
                    )
                    Text(
                        text = branding.appName?.trim()?.takeIf { it.isNotEmpty() }
                            ?: if (isUrdu) "مہمان صارف (بغیر لاگ ان)" else "Guest Mode",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = palette.secondary
                    )
                    Text(
                        text = if (isUrdu) {
                            "آپ تمام مساجد، نماز کے اوقات، قرآن، قبلہ، تسبیح، ہجری اور رمضان کیلنڈر بغیر لاگ ان استعمال کر سکتے ہیں۔ نئی مسجد شامل کرنے اور آفیشل ممبر کارڈ کے لیے گوگل سے سائن ان کریں۔"
                        } else {
                            "Browse masjids, prayer timings, Quran, Qibla, Tasbeeh, Hijri & Ramadan calendars without signing in. Sign in with Google to add a new masjid, request timing updates, or view your Official Member ID."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.88f),
                        textAlign = TextAlign.Center
                    )
                    Button(
                        onClick = onSignInClick,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.secondary,
                            contentColor = palette.onPrimaryContainer
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("guest_sign_in_button")
                    ) {
                        Icon(Icons.Default.AccountCircle, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(strings.signInWithGoogle, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = if (isUrdu) "سائن ان کے فوائد" else "Unlocked with Google Sign-In",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(Icons.Default.AddLocationAlt, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text(
                            text = if (isUrdu) "نئی مسجد شامل کرنا اور اوقات کی تبدیلی کی درخواست" else "Add new masjids & submit timing update requests",
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(Icons.Default.VerifiedUser, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text(
                            text = if (isUrdu) "آفیشل تصدیق شدہ ممبر پروفائل اور تصویر" else "Official verified member ID card & profile photo",
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    androidx.compose.material3.Surface(
                        onClick = onOpenNotifications,
                        color = Color.Transparent,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.NotificationsActive, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(Modifier.width(12.dp))
                            Text(strings.notifications, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null)
                        }
                    }
                    androidx.compose.material3.HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                    androidx.compose.material3.Surface(
                        onClick = onToggleLanguage,
                        color = Color.Transparent,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.Language, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(Modifier.width(12.dp))
                            Text(strings.languageLabel, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                            Text(strings.langToggleLabel, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                        }
                    }
                    val apkDownloadUrl = remember(branding.androidApkUrl) {
                        branding.androidApkUrl?.trim()?.let { toDriveDownloadUrl(it) }
                    }
                    val storeUrl = remember(branding.playStoreUrl) {
                        branding.playStoreUrl?.trim()?.takeIf { it.startsWith("https://") }
                    }
                    val downloadUrl = apkDownloadUrl ?: storeUrl
                    val isApkDownload = apkDownloadUrl != null
                    val webUrl = remember(branding.webAppUrl) {
                        branding.webAppUrl?.trim()?.takeIf { it.startsWith("https://") }
                    }
                    if (allowShareDownload && (downloadUrl != null || webUrl != null)) {
                        androidx.compose.material3.HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                        androidx.compose.material3.Surface(
                            onClick = {
                                val lines = buildList {
                                    add(branding.appName?.trim()?.takeIf { it.isNotEmpty() } ?: strings.appTitle)
                                    if (downloadUrl != null) add("Android App: $downloadUrl")
                                    if (webUrl != null) add("Web App: $webUrl")
                                }
                                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, lines.joinToString("\n"))
                                }
                                runCatching {
                                    context.startActivity(Intent.createChooser(sendIntent, if (isUrdu) "ایپ لنک شیئر کریں" else "Share App Link"))
                                }.onFailure {
                                    Toast.makeText(
                                        context,
                                        if (isUrdu) "شیئر نہیں ہو سکا" else "Unable to open share sheet",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            },
                            color = Color.Transparent,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("guest_share_app_row")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.Share, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                Spacer(Modifier.width(12.dp))
                                Text(
                                    text = if (isUrdu) "ایپ ڈاؤنلوڈ / شیئر لنک" else "Share / Download App",
                                    modifier = Modifier.weight(1f),
                                    style = MaterialTheme.typography.bodyLarge
                                )
                                if (downloadUrl != null) {
                                    IconButton(
                                        onClick = {
                                            onTrackDownload(isApkDownload)
                                            runCatching {
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(downloadUrl)))
                                            }.onFailure {
                                                Toast.makeText(
                                                    context,
                                                    if (isUrdu) "ڈاؤنلوڈ لنک نہیں کھل سکا" else "Could not open download link",
                                                    Toast.LENGTH_SHORT
                                                ).show()
                                            }
                                        }
                                    ) {
                                        Icon(
                                            Icons.Default.Download,
                                            contentDescription = if (isUrdu) "ڈاؤنلوڈ" else "Download",
                                            tint = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                } else {
                                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null)
                                }
                            }
                        }
                    }
                    val updateReady = isUpdateAvailable(appUpdateSettings)
                    val targetVersion = appUpdateSettings.latestVersionName?.takeIf { it.isNotBlank() }
                        ?: "${appUpdateSettings.latestVersionCode}.0"
                    androidx.compose.material3.HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                    androidx.compose.material3.Surface(
                        onClick = {
                            if (updateReady) {
                                onCheckForUpdates()
                            } else {
                                Toast.makeText(
                                    context,
                                    if (isUrdu) {
                                        "آپ پہلے سے تازہ ترین ورژن v${BuildConfig.VERSION_NAME} استعمال کر رہے ہیں۔"
                                    } else {
                                        "You are on the latest version (v${BuildConfig.VERSION_NAME})."
                                    },
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        },
                        color = if (updateReady) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f) else Color.Transparent,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("guest_check_update_row")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.SystemUpdate, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (isUrdu) "ایپ اپ ڈیٹ چیک کریں" else "Check for Updates",
                                    style = MaterialTheme.typography.bodyLarge
                                )
                                Text(
                                    text = if (updateReady) {
                                        if (isUrdu) "نیا ورژن v$targetVersion دستیاب ہے" else "New update v$targetVersion available"
                                    } else {
                                        if (isUrdu) "موجودہ ورژن v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})"
                                        else "Installed v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null)
                        }
                    }
                }
            }

            SupportLegalCard(
                branding = branding,
                isUrdu = isUrdu,
                onOpenAbout = onOpenAbout,
                onOpenTerms = onOpenTerms
            )
        }
    }
}
