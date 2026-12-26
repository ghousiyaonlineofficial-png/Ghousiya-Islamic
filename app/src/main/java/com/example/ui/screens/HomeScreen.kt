package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PendingActions
import androidx.compose.material.icons.filled.TouchApp
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.R
import com.example.data.LocalUserPrefs
import com.example.ui.components.BrandLogoImage
import com.example.ui.components.LanguageToggleChip
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald900
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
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
    onToggleLanguage: () -> Unit,
    onOpenMasjids: () -> Unit,
    onOpenPrayerTimings: () -> Unit,
    onOpenQibla: () -> Unit,
    onOpenTasbeeh: () -> Unit,
    onOpenHijriCalendar: () -> Unit,
    onOpenQuran: () -> Unit,
    onOpenRamadan: () -> Unit,
    onOpenMyRequests: () -> Unit,
    onOpenNotifications: () -> Unit
) {
    val strings = LocalAppStrings.current
    val todayCal = remember { Calendar.getInstance() }
    val gregorianText = remember(strings.isUrdu) {
        HijriCalendarUtil.formatGregorianDate(todayCal, strings.isUrdu)
    }
    val hijriDate = remember(globalHijriOffset, prefs.personalHijriOffset) {
        HijriCalendarUtil.todayHijri(globalHijriOffset, prefs.personalHijriOffset)
    }
    val nextPrayer = remember(
        prefs.fajrTime,
        prefs.zuhrTime,
        prefs.asrTime,
        prefs.maghribTime,
        prefs.ishaTime
    ) {
        if (prefs.fajrTime.isNotBlank() && prefs.ishaTime.isNotBlank()) {
            TimeUtils.nextPrayer(
                prefs.fajrTime,
                prefs.zuhrTime,
                prefs.asrTime,
                prefs.maghribTime,
                prefs.ishaTime
            )
        } else null
    }

    val shortcuts = remember(strings) {
        listOf(
            HomeShortcut(strings.nearbyMasjids, Icons.Default.Mosque, "shortcut_masjids", false, onOpenMasjids),
            HomeShortcut(strings.prayerTimings, Icons.Default.AccessTime, "shortcut_timings", true, onOpenPrayerTimings),
            HomeShortcut(strings.qiblaCompass, Icons.Default.Explore, "shortcut_qibla", false, onOpenQibla),
            HomeShortcut(strings.tasbeehCounter, Icons.Default.TouchApp, "shortcut_tasbeeh", true, onOpenTasbeeh),
            HomeShortcut(strings.hijriCalendar, Icons.Default.CalendarMonth, "shortcut_hijri", false, onOpenHijriCalendar),
            HomeShortcut(strings.arabicQuran, Icons.Default.MenuBook, "shortcut_quran", true, onOpenQuran),
            HomeShortcut(strings.ramadanCalendar, Icons.Default.NightsStay, "shortcut_ramadan", false, onOpenRamadan),
            HomeShortcut(strings.myRequests, Icons.Default.PendingActions, "shortcut_requests", false, onOpenMyRequests)
        )
    }

    val heroPreview = if (LocalInspectionMode.current) painterResource(R.drawable.img_home_banner) else null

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
                    .background(Emerald950)
            ) {
                AsyncImage(
                    model = R.drawable.img_home_banner,
                    contentDescription = "Ghousiya Islamic hero banner",
                    placeholder = heroPreview,
                    error = heroPreview,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(
                                    Emerald950.copy(alpha = 0.65f),
                                    Emerald900.copy(alpha = 0.35f),
                                    Emerald950.copy(alpha = 0.92f)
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
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            BrandLogoImage(size = 44.dp)
                            Spacer(Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = strings.appTitle,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = Gold400,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = strings.assalamuAlaikum,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color.White.copy(alpha = 0.88f)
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
                                            containerColor = Gold500,
                                            contentColor = Emerald950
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
                                        tint = if (unreadAnnouncementCount > 0) Gold400 else Color.White.copy(alpha = 0.85f),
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

        // Next prayer summary card overlapping bottom slightly
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(top = 14.dp)
            ) {
                Surface(
                    onClick = if (nextPrayer != null) onOpenNotifications else onOpenMasjids,
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 2.dp,
                    border = BorderStroke(1.dp, Gold500.copy(alpha = 0.45f)),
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
                                .background(Emerald100, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.NotificationsActive,
                                contentDescription = strings.notifications,
                                tint = Emerald800,
                                modifier = Modifier.size(26.dp)
                            )
                        }
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            if (nextPrayer != null) {
                                Text(
                                    text = "${strings.nextPrayer} • ${prefs.selectedMasjidName}",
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
                                color = Gold100,
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text(
                                    text = TimeUtils.formatCountdown(nextPrayer.minutesRemaining),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = Gold700,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                }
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
    }
}

private val Gold200Safe = Color(0xFFF3E4B2)

@Composable
private fun HomeShortcutTile(
    shortcut: HomeShortcut,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f)),
        modifier = modifier
            .height(112.dp)
            .clip(RoundedCornerShape(18.dp))
            .clickable(onClick = shortcut.onClick)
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
                        if (shortcut.isGoldAccent) Gold100 else Emerald100,
                        RoundedCornerShape(12.dp)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = shortcut.icon,
                    contentDescription = shortcut.title,
                    tint = if (shortcut.isGoldAccent) Gold700 else Emerald800,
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
