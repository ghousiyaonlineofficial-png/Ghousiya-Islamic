package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PendingActions
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.TouchApp
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.R
import com.example.data.AppUpdateSettings
import com.example.data.BrandingSettings
import com.example.data.CustomPage
import com.example.data.DefaultPrayerSchedule
import com.example.data.FeatureControlsSettings
import com.example.data.HomeSection
import com.example.data.LiveBanner
import com.example.data.LocalUserPrefs
import com.example.ui.components.BrandLogoImage
import com.example.ui.components.LanguageToggleChip
import com.example.ui.components.SmartImage
import com.example.ui.components.isUpdateAvailable
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.LocalGhousiyaPalette
import com.example.utils.HijriCalendarUtil
import com.example.utils.TimeUtils
import java.util.Calendar

private data class HomeShortcut(
    val title: String,
    val icon: ImageVector,
    val tag: String,
    val isGoldAccent: Boolean = false,
    val onClick: () -> Unit
)

@Composable
fun HomeScreen(
    prefs: LocalUserPrefs,
    globalHijriOffset: Int,
    unreadAnnouncementCount: Int = 0,
    banners: List<LiveBanner> = emptyList(),
    homeSections: List<HomeSection> = emptyList(),
    defaultPrayerSchedules: List<DefaultPrayerSchedule> = emptyList(),
    featureControls: FeatureControlsSettings = FeatureControlsSettings(),
    customPages: List<CustomPage> = emptyList(),
    branding: BrandingSettings = BrandingSettings(),
    appUpdateSettings: AppUpdateSettings = AppUpdateSettings(),
    onOpenUpdateDialog: () -> Unit = {},
    onToggleLanguage: () -> Unit,
    onOpenMasjids: () -> Unit,
    onOpenPrayerTimings: () -> Unit,
    onOpenQibla: () -> Unit,
    onOpenTasbeeh: () -> Unit,
    onOpenHijriCalendar: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenRamadan: () -> Unit,
    onOpenMyRequests: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenCommunity: () -> Unit = {},
    onOpenMasnoonDuas: () -> Unit = {},
    onOpenCustomPage: (String) -> Unit = {}
) {
    val strings = LocalAppStrings.current
    val todayCal = remember { Calendar.getInstance() }
    val gregorianText = remember(strings.isUrdu) {
        HijriCalendarUtil.formatGregorianDate(todayCal, strings.isUrdu)
    }
    val hijriDate = remember(globalHijriOffset, prefs.personalHijriOffset) {
        HijriCalendarUtil.todayHijri(globalHijriOffset, prefs.personalHijriOffset)
    }
    val primaryDefaultSchedule = remember(defaultPrayerSchedules) {
        defaultPrayerSchedules.firstOrNull { it.active && it.isDefault }
            ?: defaultPrayerSchedules.firstOrNull { it.active }
    }
    var selectedScheduleId by remember(defaultPrayerSchedules) {
        mutableStateOf(primaryDefaultSchedule?.id ?: "")
    }
    val displayedSchedule = remember(defaultPrayerSchedules, selectedScheduleId, primaryDefaultSchedule) {
        defaultPrayerSchedules.firstOrNull { it.id == selectedScheduleId } ?: primaryDefaultSchedule
    }
    val hasSelectedMasjidTimings = prefs.fajrTime.isNotBlank() && prefs.ishaTime.isNotBlank()
    val nextPrayerSourceLabel = if (hasSelectedMasjidTimings) {
        prefs.selectedMasjidName
    } else {
        displayedSchedule?.localizedTitle(strings.isUrdu).orEmpty()
    }
    val nextPrayer = remember(
        prefs.fajrTime,
        prefs.zuhrTime,
        prefs.asrTime,
        prefs.maghribTime,
        prefs.ishaTime,
        displayedSchedule
    ) {
        if (prefs.fajrTime.isNotBlank() && prefs.ishaTime.isNotBlank()) {
            TimeUtils.nextPrayer(
                prefs.fajrTime,
                prefs.zuhrTime,
                prefs.asrTime,
                prefs.maghribTime,
                prefs.ishaTime
            )
        } else if (displayedSchedule != null) {
            TimeUtils.nextPrayer(
                displayedSchedule.fajr,
                displayedSchedule.zuhr,
                displayedSchedule.asr,
                displayedSchedule.maghrib,
                displayedSchedule.isha
            )
        } else null
    }

    val shortcuts = remember(strings, featureControls, customPages) {
        buildList {
            if (featureControls.enableCommunity) {
                add(HomeShortcut(if (strings.isUrdu) "کمیونٹی گروپس" else "Community", Icons.Default.Groups, "shortcut_community", true, onOpenCommunity))
            }
            if (featureControls.enableMasjidDirectory) {
                add(HomeShortcut(strings.nearbyMasjids, Icons.Default.Mosque, "shortcut_masjids", false, onOpenMasjids))
                add(HomeShortcut(strings.prayerTimings, Icons.Default.AccessTime, "shortcut_timings", true, onOpenPrayerTimings))
            }
            if (featureControls.enableQibla) {
                add(HomeShortcut(strings.qiblaCompass, Icons.Default.Explore, "shortcut_qibla", false, onOpenQibla))
            }
            if (featureControls.enableTasbeeh) {
                add(HomeShortcut(strings.tasbeehCounter, Icons.Default.TouchApp, "shortcut_tasbeeh", true, onOpenTasbeeh))
            }
            if (featureControls.enableHijriCalendar) {
                add(HomeShortcut(strings.hijriCalendar, Icons.Default.CalendarMonth, "shortcut_hijri", false, onOpenHijriCalendar))
            }
            if (featureControls.enableQuran) {
                add(HomeShortcut(strings.arabicQuran, Icons.Default.MenuBook, "shortcut_quran", true, onOpenQuran))
            }
            if (featureControls.enableMasnoonDuas) {
                add(HomeShortcut(if (strings.isUrdu) "مسنون دعائیں" else "Masnoon Duain", Icons.Default.Favorite, "shortcut_duas", true, onOpenMasnoonDuas))
            }
            if (featureControls.enableRamadanCalendar) {
                add(HomeShortcut(strings.ramadanCalendar, Icons.Default.NightsStay, "shortcut_ramadan", false, onOpenRamadan))
            }
            if (featureControls.enableMasjidSubmission || featureControls.enableTimingRequests) {
                add(HomeShortcut(strings.myRequests, Icons.Default.PendingActions, "shortcut_requests", false, onOpenMyRequests))
            }
            customPages.filter { it.showInQuickServices }.forEach { page ->
                add(
                    HomeShortcut(
                        title = page.localizedTitle(strings.isUrdu),
                        icon = Icons.Default.AutoAwesome,
                        tag = "shortcut_custom_${page.id}",
                        isGoldAccent = true,
                        onClick = { onOpenCustomPage(page.id) }
                    )
                )
            }
        }
    }

    val heroPreview = if (LocalInspectionMode.current) painterResource(R.drawable.img_home_banner) else null
    var contentVisible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { contentVisible = true }

    val pulseTransition = rememberInfiniteTransition(label = "home_pulse")
    val livePulseScale by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.07f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500),
            repeatMode = RepeatMode.Reverse
        ),
        label = "live_pulse_scale"
    )
    val badgePulseScale by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.12f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1100),
            repeatMode = RepeatMode.Reverse
        ),
        label = "badge_pulse_scale"
    )
    val palette = LocalGhousiyaPalette.current
    val themePrimary = MaterialTheme.colorScheme.primary
    val themeSecondary = MaterialTheme.colorScheme.secondary

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(bottom = 28.dp)
    ) {
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(276.dp)
                    .background(themePrimary)
            ) {
                val heroBannerUrl = branding.resolvedHeroBannerUrl()
                AsyncImage(
                    model = R.drawable.img_home_banner,
                    contentDescription = if (heroBannerUrl == null) "${branding.appName ?: strings.appTitle} hero banner" else null,
                    placeholder = heroPreview,
                    error = heroPreview,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                if (heroBannerUrl != null) {
                    SmartImage(
                        model = heroBannerUrl,
                        contentDescription = "${branding.appName ?: strings.appTitle} hero banner",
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
                                    themePrimary.copy(alpha = 0.72f),
                                    themePrimary.copy(alpha = 0.36f),
                                    themePrimary.copy(alpha = 0.92f)
                                )
                            )
                        )
                )

                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .padding(horizontal = 20.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            BrandLogoImage(
                                logoUrl = branding.resolvedMobileIconUrl()
                                    ?: prefs.cachedBrandLogoUrl.takeIf { it.isNotBlank() },
                                size = 44.dp,
                                contentDescription = branding.appName ?: strings.appTitle
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = branding.appName?.trim()?.takeIf { it.isNotEmpty() } ?: strings.appTitle,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = palette.secondary,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = branding.tagline?.trim()?.takeIf { it.isNotEmpty() } ?: strings.assalamuAlaikum,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color.White.copy(alpha = 0.88f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            androidx.compose.material3.BadgedBox(
                                badge = {
                                    if (unreadAnnouncementCount > 0) {
                                        androidx.compose.material3.Badge(
                                            containerColor = themeSecondary,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                            modifier = Modifier.graphicsLayer {
                                                scaleX = badgePulseScale
                                                scaleY = badgePulseScale
                                            }
                                        ) {
                                            Text(
                                                text = if (unreadAnnouncementCount > 9) "9+" else unreadAnnouncementCount.toString()
                                            )
                                        }
                                    }
                                }
                            ) {
                                androidx.compose.material3.IconButton(
                                    onClick = onOpenNotifications,
                                    modifier = Modifier.testTag("home_notifications_bell")
                                ) {
                                    Icon(
                                        Icons.Default.NotificationsActive,
                                        contentDescription = strings.notifications,
                                        tint = if (unreadAnnouncementCount > 0) palette.secondary else Color.White.copy(alpha = 0.85f),
                                        modifier = Modifier.size(24.dp)
                                    )
                                }
                            }
                            LanguageToggleChip(
                                onToggle = onToggleLanguage,
                                onDarkSurface = true
                            )
                        }
                    }

                    AnimatedVisibility(
                        visible = contentVisible,
                        enter = fadeIn(tween(380)) + slideInVertically(tween(420)) { it / 3 }
                    ) {
                        Column {
                            Text(
                                text = hijriDate.format(strings.isUrdu),
                                style = MaterialTheme.typography.headlineMedium,
                                color = Color.White
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = gregorianText,
                                style = MaterialTheme.typography.bodyMedium,
                                color = Gold200Safe
                            )
                        }
                    }
                }
            }
        }

        // Live Super Admin announcement bar (optional)
        val announcementText = branding.announcementBarText?.trim()?.takeIf { it.isNotEmpty() }
        if (announcementText != null) {
            item(key = "announcement_bar") {
                Surface(
                    color = MaterialTheme.colorScheme.secondaryContainer,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .padding(top = 12.dp)
                        .testTag("home_announcement_bar")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Campaign,
                            contentDescription = if (strings.isUrdu) "اعلان" else "Announcement",
                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = announcementText,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        if (featureControls.maintenanceMode) {
            item(key = "maintenance_mode_banner") {
                val msg = if (strings.isUrdu) {
                    featureControls.maintenanceMessageUr?.trim()?.takeIf { it.isNotEmpty() }
                        ?: featureControls.maintenanceMessageEn?.trim()?.takeIf { it.isNotEmpty() }
                        ?: "سسٹم مینٹیننس جاری ہے۔ کچھ فیچرز عارضی طور پر بند ہو سکتے ہیں۔"
                } else {
                    featureControls.maintenanceMessageEn?.trim()?.takeIf { it.isNotEmpty() }
                        ?: "System maintenance is underway. Some features may be temporarily paused."
                }
                Surface(
                    color = MaterialTheme.colorScheme.errorContainer,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.5f)),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .padding(top = 12.dp)
                        .testTag("home_maintenance_banner")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.WarningAmber,
                            contentDescription = if (strings.isUrdu) "مینٹیننس" else "Maintenance",
                            tint = MaterialTheme.colorScheme.onErrorContainer,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // Live App Update banner when a newer build is configured by Super Admin
        if (isUpdateAvailable(appUpdateSettings)) {
            item(key = "app_update_banner") {
                val verName = appUpdateSettings.latestVersionName?.takeIf { it.isNotBlank() }
                    ?: "${appUpdateSettings.latestVersionCode}.0"
                Surface(
                    onClick = onOpenUpdateDialog,
                    color = MaterialTheme.colorScheme.primaryContainer,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .padding(top = 12.dp)
                        .testTag("home_update_banner")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.SystemUpdate,
                            contentDescription = if (strings.isUrdu) "نیا اپ ڈیٹ" else "New Update",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(24.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (strings.isUrdu) "نیا ورژن v$verName دستیاب ہے" else "New Update v$verName Available",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Text(
                                text = if (strings.isUrdu) "اپ ڈیٹ کرنے کے لیے ٹیپ کریں" else "Tap to view details & update now",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                            )
                        }
                    }
                }
            }
        }

        // Next prayer summary card overlapping bottom slightly
        item {
            AnimatedVisibility(
                visible = contentVisible,
                enter = fadeIn(tween(320, delayMillis = 80)) + slideInVertically(tween(380, delayMillis = 80)) { it / 4 }
            ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(top = 14.dp)
            ) {
                Surface(
                    onClick = {
                        if (prefs.selectedMasjidId.isNotBlank()) {
                            onOpenNotifications()
                        } else if (featureControls.enableMasjidDirectory) {
                            onOpenMasjids()
                        } else {
                            onOpenNotifications()
                        }
                    },
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 2.dp,
                    border = BorderStroke(1.dp, themeSecondary.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("next_prayer_card")
                ) {
                    Row(
                        modifier = Modifier.padding(18.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(50.dp)
                                .graphicsLayer {
                                    if (nextPrayer != null) {
                                        scaleX = livePulseScale
                                        scaleY = livePulseScale
                                    }
                                }
                                .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.NotificationsActive,
                                contentDescription = strings.notifications,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(26.dp)
                            )
                        }
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            if (nextPrayer != null) {
                                Text(
                                    text = if (nextPrayerSourceLabel.isNotBlank()) {
                                        "${strings.nextPrayer} • $nextPrayerSourceLabel"
                                    } else strings.nextPrayer,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = "${strings.prayerName(nextPrayer.key)} — ${TimeUtils.format12Hour(nextPrayer.time24h)}",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            } else {
                                Text(
                                    text = strings.prayerTimings,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = strings.selectMasjidForTimings,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (nextPrayer != null) {
                            Surface(
                                color = MaterialTheme.colorScheme.secondaryContainer,
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text(
                                    text = TimeUtils.formatCountdown(nextPrayer.minutesRemaining),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                }
            }
            }
        }

        if (displayedSchedule != null) {
            item(key = "default_prayer_schedule_card") {
                DefaultPrayerScheduleCard(
                    schedules = defaultPrayerSchedules,
                    displayed = displayedSchedule,
                    isUrdu = strings.isUrdu,
                    onSelectSchedule = { selectedScheduleId = it.id }
                )
            }
        }

        if (banners.isNotEmpty()) {
            item(key = "live_banners_section") {
                Spacer(Modifier.height(16.dp))
                LiveBannerSection(
                    banners = banners,
                    isUrdu = strings.isUrdu
                )
            }
        }

        item {
            Spacer(Modifier.height(22.dp))
            Text(
                text = strings.quickServices,
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.padding(horizontal = 18.dp)
            )
            Spacer(Modifier.height(12.dp))
        }

        // 2-column grid of spacious community shortcuts
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                shortcuts.chunked(2).forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        pair.forEach { shortcut ->
                            HomeShortcutTile(
                                shortcut = shortcut,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (pair.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        if (homeSections.isNotEmpty()) {
            item(key = "home_custom_sections") {
                Spacer(Modifier.height(22.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    homeSections.forEach { section ->
                        val titleText = if (strings.isUrdu) {
                            section.titleUr?.trim()?.takeIf { it.isNotEmpty() } ?: section.titleEn
                        } else {
                            section.titleEn
                        }
                        val contentText = if (strings.isUrdu) {
                            section.contentUr?.trim()?.takeIf { it.isNotEmpty() } ?: section.contentEn
                        } else {
                            section.contentEn
                        }
                        val safeImg = section.imageUrl?.trim()?.takeIf {
                            it.startsWith("https://") || it.startsWith("data:image/")
                        }
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.7f)),
                            tonalElevation = 1.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("home_custom_section_card")
                        ) {
                            Column {
                                if (safeImg != null) {
                                    SmartImage(
                                        model = safeImg,
                                        contentDescription = titleText,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(168.dp)
                                    )
                                }
                                Column(
                                    modifier = Modifier.padding(16.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = titleText,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                    Text(
                                        text = contentText,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        val secondaryCustomPages = customPages.filter { !it.showInQuickServices }
        if (secondaryCustomPages.isNotEmpty()) {
            item(key = "home_more_custom_pages") {
                Spacer(Modifier.height(22.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = if (strings.isUrdu) "مزید فیچرز اور گائیڈز" else "More Features & Guides",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    secondaryCustomPages.forEach { page ->
                        val titleText = page.localizedTitle(strings.isUrdu)
                        val subtitleText = page.localizedSubtitle(strings.isUrdu)
                        Surface(
                            onClick = { onOpenCustomPage(page.id) },
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp)
                                .testTag("home_custom_page_card_${page.id}")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.AutoAwesome,
                                    contentDescription = titleText,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(22.dp)
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = titleText,
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    if (!subtitleText.isNullOrBlank()) {
                                        Text(
                                            text = subtitleText,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DefaultPrayerScheduleCard(
    schedules: List<DefaultPrayerSchedule>,
    displayed: DefaultPrayerSchedule,
    isUrdu: Boolean,
    onSelectSchedule: (DefaultPrayerSchedule) -> Unit
) {
    val palette = LocalGhousiyaPalette.current
    val itemsList = remember(displayed, isUrdu) {
        buildList {
            add((if (isUrdu) "فجر" else "Fajr") to TimeUtils.format12Hour(displayed.fajr))
            add((if (isUrdu) "ظہر" else "Zuhr") to TimeUtils.format12Hour(displayed.zuhr))
            add((if (isUrdu) "عصر" else "Asr") to TimeUtils.format12Hour(displayed.asr))
            add((if (isUrdu) "مغرب" else "Maghrib") to TimeUtils.format12Hour(displayed.maghrib))
            add((if (isUrdu) "عشاء" else "Isha") to TimeUtils.format12Hour(displayed.isha))
            val jummah = displayed.jummah?.takeIf { it.isNotBlank() }
            if (jummah != null) {
                add((if (isUrdu) "جمعہ" else "Jummah") to TimeUtils.format12Hour(jummah))
            }
        }
    }

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .padding(top = 12.dp)
            .testTag("home_default_prayer_schedule_card")
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.AccessTime,
                    contentDescription = if (isUrdu) "نماز کے اوقات" else "Prayer Times",
                    tint = palette.primary,
                    modifier = Modifier.size(20.dp)
                )
                Text(
                    text = displayed.localizedTitle(isUrdu),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (schedules.size > 1) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(schedules, key = { it.id }) { sched ->
                        val selected = sched.id == displayed.id
                        Surface(
                            onClick = { onSelectSchedule(sched) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("home_schedule_chip_${sched.id}")
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = sched.localizedTitle(isUrdu),
                                    style = MaterialTheme.typography.labelLarge,
                                    color = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(itemsList, key = { it.first }) { (label, time) ->
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                        border = BorderStroke(1.dp, palette.primary.copy(alpha = 0.18f))
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = FontWeight.SemiBold
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = time,
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

private val Gold200Safe = Color(0xFFF3E4B2)

@Composable
private fun HomeShortcutTile(
    shortcut: HomeShortcut,
    modifier: Modifier = Modifier
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.94f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "shortcut_press_scale"
    )
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f)),
        modifier = modifier
            .height(112.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(RoundedCornerShape(18.dp))
            .clickable(
                interactionSource = interactionSource,
                indication = androidx.compose.material3.ripple(),
                onClick = shortcut.onClick
            )
            .testTag(shortcut.tag)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .background(
                        if (shortcut.isGoldAccent) {
                            MaterialTheme.colorScheme.secondaryContainer
                        } else {
                            MaterialTheme.colorScheme.primaryContainer
                        },
                        RoundedCornerShape(12.dp)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = shortcut.icon,
                    contentDescription = shortcut.title,
                    tint = if (shortcut.isGoldAccent) {
                        MaterialTheme.colorScheme.onSecondaryContainer
                    } else {
                        MaterialTheme.colorScheme.primary
                    },
                    modifier = Modifier.size(24.dp)
                )
            }
            Text(
                text = shortcut.title,
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun LiveBannerSection(
    banners: List<LiveBanner>,
    isUrdu: Boolean
) {
    BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
        val containerWidth = maxWidth
        if (banners.size == 1) {
            LiveBannerCard(
                banner = banners.first(),
                isUrdu = isUrdu,
                cardWidth = (containerWidth - 36.dp).coerceAtLeast(220.dp),
                modifier = Modifier
                    .padding(horizontal = 18.dp)
                    .fillMaxWidth()
            )
        } else {
            val itemWidth = (containerWidth * 0.86f).coerceIn(260.dp, 420.dp)
            LazyRow(
                contentPadding = PaddingValues(horizontal = 18.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(items = banners, key = { it.id }) { banner ->
                    LiveBannerCard(
                        banner = banner,
                        isUrdu = isUrdu,
                        cardWidth = itemWidth
                    )
                }
            }
        }
    }
}

@Composable
private fun LiveBannerCard(
    banner: LiveBanner,
    isUrdu: Boolean,
    cardWidth: Dp,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val palette = LocalGhousiyaPalette.current
    val safeUrl = remember(banner.linkUrl) {
        banner.linkUrl?.trim()?.takeIf { it.startsWith("https://") }
    }
    val openLink: () -> Unit = {
        if (safeUrl != null) {
            runCatching {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl))
                context.startActivity(intent)
            }.onFailure {
                Toast.makeText(
                    context,
                    if (isUrdu) "لنک نہیں کھل سکا" else "Unable to open link",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    Surface(
        modifier = modifier
            .width(cardWidth)
            .heightIn(min = 136.dp)
            .clip(RoundedCornerShape(20.dp))
            .then(if (safeUrl != null) Modifier.clickable(onClick = openLink) else Modifier)
            .testTag("live_banner_card"),
        shape = RoundedCornerShape(20.dp),
        color = palette.primary,
        border = BorderStroke(1.dp, palette.secondary.copy(alpha = 0.45f)),
        shadowElevation = 4.dp
    ) {
        Box(modifier = Modifier.fillMaxWidth()) {
            if (!banner.imageUrl.isNullOrBlank()) {
                SmartImage(
                    model = banner.imageUrl,
                    contentDescription = banner.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.matchParentSize()
                )
            }
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                palette.onPrimaryContainer.copy(alpha = if (banner.imageUrl.isNullOrBlank()) 0.96f else 0.88f),
                                palette.primary.copy(alpha = if (banner.imageUrl.isNullOrBlank()) 0.90f else 0.72f),
                                palette.primaryDark.copy(alpha = if (banner.imageUrl.isNullOrBlank()) 0.82f else 0.40f)
                            )
                        )
                    )
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = palette.secondary.copy(alpha = 0.22f),
                    border = BorderStroke(1.dp, palette.secondary.copy(alpha = 0.55f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Campaign,
                            contentDescription = if (isUrdu) "لائیو اشتہار" else "Sponsored",
                            tint = palette.secondary,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = if (isUrdu) "لائیو بینر" else "SPONSORED",
                            style = MaterialTheme.typography.labelSmall,
                            color = palette.secondaryContainer,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Text(
                    text = banner.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                if (!banner.subtitle.isNullOrBlank()) {
                    Text(
                        text = banner.subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.88f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (safeUrl != null) {
                    Spacer(Modifier.height(2.dp))
                    Button(
                        onClick = openLink,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.secondary,
                            contentColor = palette.onPrimaryContainer
                        ),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("live_banner_cta")
                    ) {
                        Text(
                            text = banner.ctaText?.trim()?.takeIf { it.isNotEmpty() }
                                ?: if (isUrdu) "مزید دیکھیں" else "Learn More",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.width(6.dp))
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }
    }
}
