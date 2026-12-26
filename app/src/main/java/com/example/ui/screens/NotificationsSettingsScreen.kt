package com.example.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.GlobalNotificationSettings
import com.example.data.LocalUserPrefs
import com.example.data.SystemNotification
import com.example.data.UiState
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.SmartImage
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.ui.theme.StatusApprovedBg
import com.example.ui.theme.StatusApprovedFg
import com.example.ui.theme.StatusPendingBg
import com.example.ui.theme.StatusPendingFg
import com.example.ui.theme.StatusRejectedBg
import com.example.ui.theme.StatusRejectedFg
import com.example.utils.TimeUtils
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun NotificationsSettingsScreen(
    prefs: LocalUserPrefs,
    globalSettings: GlobalNotificationSettings,
    systemNotificationsState: UiState<List<SystemNotification>>,
    onTogglePrayer: (String, Boolean) -> Unit,
    onToggleAnnouncements: (Boolean) -> Unit,
    onMarkAllRead: () -> Unit,
    onSendTestAlert: () -> Unit,
    onOpenMasjids: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    var activeTab by remember { mutableIntStateOf(0) }

    var hasNotifPermission by remember {
        mutableStateOf(
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            } else true
        )
    }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasNotifPermission = granted
    }

    val prayerItems = listOf(
        Triple("fajr", prefs.fajrTime, Pair(prefs.fajrNotif, globalSettings.fajrAllowed)),
        Triple("zuhr", prefs.zuhrTime, Pair(prefs.zuhrNotif, globalSettings.zuhrAllowed)),
        Triple("asr", prefs.asrTime, Pair(prefs.asrNotif, globalSettings.asrAllowed)),
        Triple("maghrib", prefs.maghribTime, Pair(prefs.maghribNotif, globalSettings.maghribAllowed)),
        Triple("isha", prefs.ishaTime, Pair(prefs.ishaNotif, globalSettings.ishaAllowed))
    )

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.notifications, onBack = onBack) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            TabRow(
                selectedTabIndex = activeTab,
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.primary
            ) {
                Tab(
                    selected = activeTab == 0,
                    onClick = { activeTab = 0 },
                    text = { Text(strings.communityAlertsTab) },
                    icon = { Icon(Icons.Default.Campaign, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("tab_community_alerts")
                )
                Tab(
                    selected = activeTab == 1,
                    onClick = { activeTab = 1 },
                    text = { Text(strings.prayerRemindersTab) },
                    icon = { Icon(Icons.Default.AccessTime, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("tab_prayer_reminders")
                )
            }

            if (!hasNotifPermission && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Gold100,
                    border = BorderStroke(1.dp, Gold500.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(strings.notificationPermRequired, style = MaterialTheme.typography.bodyMedium, color = Emerald800)
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = { permLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
                            modifier = Modifier.testTag("grant_notification_permission_button")
                        ) {
                            Text(strings.grantNotificationPermission)
                        }
                    }
                }
            }

            if (activeTab == 0) {
                // Community Announcements & Push Alert Settings
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Push notification settings & test card
                    item {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = strings.announcementsToggleTitle,
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Text(
                                            text = strings.announcementsToggleDesc,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Spacer(Modifier.width(10.dp))
                                    Switch(
                                        checked = prefs.announcementsEnabled,
                                        onCheckedChange = { onToggleAnnouncements(it) },
                                        modifier = Modifier.testTag("switch_announcements_push")
                                    )
                                }

                                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    OutlinedButton(
                                        onClick = onSendTestAlert,
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .testTag("button_send_test_push")
                                    ) {
                                        Icon(Icons.Default.Send, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text(strings.testPushAlert, maxLines = 1)
                                    }
                                    Button(
                                        onClick = onMarkAllRead,
                                        colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .testTag("button_mark_all_read")
                                    ) {
                                        Icon(Icons.Default.DoneAll, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text(strings.markAllRead, maxLines = 1)
                                    }
                                }
                            }
                        }
                    }

                    // Announcement feed items
                    when (systemNotificationsState) {
                        is UiState.Loading -> {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(32.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(color = Emerald800)
                                }
                            }
                        }
                        is UiState.Error -> {
                            item { ErrorBanner(message = systemNotificationsState.message) }
                        }
                        is UiState.Success -> {
                            val list = systemNotificationsState.data
                            if (list.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Default.Campaign,
                                        title = strings.noAnnouncements,
                                        message = strings.announcementsToggleDesc
                                    )
                                }
                            } else {
                                items(list, key = { it.id }) { notif ->
                                    val isUnread = (notif.createdAt?.seconds ?: 0L) > prefs.lastSeenNotificationSec
                                    AnnouncementCard(
                                        notification = notif,
                                        isUnread = isUnread,
                                        isUrdu = strings.isUrdu
                                    )
                                }
                            }
                        }
                    }
                }
            } else {
                // Prayer Reminders Tab
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (!globalSettings.notificationsEnabled) {
                        item {
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = StatusRejectedBg,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.NotificationsOff, contentDescription = null, tint = StatusRejectedFg)
                                    Spacer(Modifier.width(10.dp))
                                    Text(strings.globalNotifPaused, style = MaterialTheme.typography.bodyMedium, color = StatusRejectedFg)
                                }
                            }
                        }
                    }

                    item {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = Emerald100,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Mosque, contentDescription = null, tint = Emerald800)
                                    Spacer(Modifier.width(10.dp))
                                    Text(
                                        text = prefs.selectedMasjidName.ifBlank { strings.approvedMasjidRequired },
                                        style = MaterialTheme.typography.titleMedium,
                                        color = Emerald800,
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                if (prefs.selectedMasjidId.isBlank()) {
                                    Spacer(Modifier.height(10.dp))
                                    Button(
                                        onClick = onOpenMasjids,
                                        colors = ButtonDefaults.buttonColors(containerColor = Emerald800)
                                    ) {
                                        Text(strings.nearbyMasjids)
                                    }
                                }
                            }
                        }
                    }

                    prayerItems.forEach { (key, timeStr, flags) ->
                        val (localEnabled, globalAllowed) = flags
                        item(key = key) {
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column {
                                        Text(
                                            text = strings.prayerName(key),
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Text(
                                            text = if (!globalAllowed || !globalSettings.notificationsEnabled)
                                                strings.globalDisabledTag
                                            else if (timeStr.isNotBlank()) TimeUtils.format12Hour(timeStr)
                                            else "—",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = if (!globalAllowed) Gold700 else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Switch(
                                        checked = localEnabled && globalAllowed && globalSettings.notificationsEnabled,
                                        onCheckedChange = { onTogglePrayer(key, it) },
                                        enabled = globalAllowed && globalSettings.notificationsEnabled,
                                        modifier = Modifier.testTag("notif_switch_$key")
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AnnouncementCard(
    notification: SystemNotification,
    isUnread: Boolean,
    isUrdu: Boolean
) {
    val dateStr = remember(notification.createdAt) {
        val sec = notification.createdAt?.seconds ?: return@remember ""
        val df = SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault())
        df.format(Date(sec * 1000L))
    }

    val categoryColors = when (notification.category.lowercase()) {
        "urgent" -> StatusRejectedBg to StatusRejectedFg
        "ramadan", "eid" -> StatusPendingBg to StatusPendingFg
        else -> StatusApprovedBg to StatusApprovedFg
    }

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            width = if (isUnread) 1.5.dp else 1.dp,
            color = if (isUnread) Gold500 else MaterialTheme.colorScheme.outline
        ),
        tonalElevation = if (isUnread) 3.dp else 1.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Surface(
                        color = categoryColors.first,
                        shape = RoundedCornerShape(50)
                    ) {
                        Text(
                            text = notification.category.uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            color = categoryColors.second,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }

                    if (!notification.areaName.isNullOrBlank()) {
                        Surface(
                            color = Emerald100,
                            shape = RoundedCornerShape(50)
                        ) {
                            Text(
                                text = notification.areaName,
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                }

                if (dateStr.isNotBlank()) {
                    Text(
                        text = dateStr,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Text(
                text = notification.title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )

            if (!notification.imageUrl.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(170.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    SmartImage(
                        model = notification.imageUrl,
                        contentDescription = notification.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }

            Text(
                text = notification.body,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
