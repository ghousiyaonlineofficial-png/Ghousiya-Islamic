package com.example.ui.screens

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.DisposableEffect
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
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
import androidx.compose.runtime.rememberCoroutineScope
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
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import com.example.data.GlobalNotificationSettings
import com.example.data.LocalUserPrefs
import com.example.data.SystemNotification
import com.example.data.UiState
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.SmartImage
import com.example.utils.MasjidPosterGenerator
import kotlinx.coroutines.launch
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold500
import com.example.notifications.AlertSoundHelper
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
    enableMasjidDirectory: Boolean = true,
    selectedAreaId: String? = null,
    onTogglePrayer: (String, Boolean) -> Unit,
    onToggleAnnouncements: (Boolean) -> Unit,
    onToggleRingtone: (Boolean) -> Unit = {},
    onToggleCommunityMessages: (Boolean) -> Unit = {},
    onPickRingtoneUri: (String, String) -> Unit = { _, _ -> },
    onTestRingtone: (String) -> Unit = {},
    onMarkAllRead: () -> Unit,
    onSendTestAlert: () -> Unit,
    onOpenMasjids: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    var activeTab by remember { mutableIntStateOf(0) }
    var onlyMyAreaAnnouncements by remember { mutableStateOf(true) }
    var pendingPickerKind by remember { mutableStateOf(AlertSoundHelper.KIND_PRAYER) }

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

    fun checkCanExactAlarm(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = context.getSystemService(AlarmManager::class.java) ?: return true
        return am.canScheduleExactAlarms()
    }

    var canExactAlarm by remember { mutableStateOf(checkCanExactAlarm()) }
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                canExactAlarm = checkCanExactAlarm()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    hasNotifPermission = ContextCompat.checkSelfPermission(
                        context,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val ringtonePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                result.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                result.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
            }
            onPickRingtoneUri(pendingPickerKind, uri?.toString().orEmpty())
        }
    }

    fun launchRingtonePicker(kind: String) {
        pendingPickerKind = kind
        val type = when (kind) {
            AlertSoundHelper.KIND_PRAYER -> RingtoneManager.TYPE_ALARM
            AlertSoundHelper.KIND_ANNOUNCEMENT -> RingtoneManager.TYPE_RINGTONE
            else -> RingtoneManager.TYPE_NOTIFICATION
        }
        val currentUri = AlertSoundHelper.resolveSoundUri(kind, prefs)
        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, type)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, currentUri)
            putExtra(
                RingtoneManager.EXTRA_RINGTONE_TITLE,
                when (kind) {
                    AlertSoundHelper.KIND_PRAYER -> if (strings.isUrdu) "نماز کی رنگ ٹون منتخب کریں" else "Select Namaz Ringtone"
                    AlertSoundHelper.KIND_ANNOUNCEMENT -> if (strings.isUrdu) "اعلانات کی رنگ ٹون منتخب کریں" else "Select Push Alert Ringtone"
                    else -> if (strings.isUrdu) "کمیونٹی میسج ٹون منتخب کریں" else "Select Community Message Tone"
                }
            )
        }
        runCatching { ringtonePickerLauncher.launch(intent) }
            .onFailure {
                Toast.makeText(
                    context,
                    if (strings.isUrdu) "رنگ ٹون پکر نہیں کھل سکا" else "Unable to open ringtone picker",
                    Toast.LENGTH_SHORT
                ).show()
            }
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

            if (!canExactAlarm && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Gold100,
                    border = BorderStroke(1.dp, Gold500.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (strings.isUrdu) {
                                "نماز کا الارم بالکل وقت پر بجنے کے لیے فون کی 'Alarms & reminders' اجازت آن کریں۔"
                            } else {
                                "Allow 'Alarms & reminders' permission so Namaz alerts ring at the exact prayer time."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = Emerald800
                        )
                        Spacer(Modifier.height(10.dp))
                        Button(
                            onClick = {
                                val intent = Intent(
                                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                    Uri.parse("package:${context.packageName}")
                                )
                                runCatching { context.startActivity(intent) }
                                    .onFailure {
                                        Toast.makeText(
                                            context,
                                            if (strings.isUrdu) "سیٹنگز نہیں کھل سکیں" else "Unable to open alarm settings",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
                            modifier = Modifier.testTag("grant_exact_alarm_permission_button")
                        ) {
                            Text(if (strings.isUrdu) "الارم کی اجازت دیں" else "Allow Exact Alarms")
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
                                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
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
                                    CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                                }
                            }
                        }
                        is UiState.Error -> {
                            item { ErrorBanner(message = systemNotificationsState.message) }
                        }
                        is UiState.Success -> {
                            val list = systemNotificationsState.data
                            val cleanAreaId = selectedAreaId?.trim()?.takeIf { it.isNotEmpty() }
                            val hasOtherAreaNotifs = cleanAreaId != null && list.any {
                                !it.areaId.isNullOrBlank() && it.areaId != cleanAreaId
                            }
                            val visibleList = if (onlyMyAreaAnnouncements && cleanAreaId != null) {
                                list.filter { it.areaId.isNullOrBlank() || it.areaId == cleanAreaId }
                            } else {
                                list
                            }
                            if (hasOtherAreaNotifs) {
                                item {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        FilterChip(
                                            selected = onlyMyAreaAnnouncements,
                                            onClick = { onlyMyAreaAnnouncements = true },
                                            label = { Text(if (strings.isUrdu) "میرا علاقہ اور عمومی" else "My Area & General") }
                                        )
                                        FilterChip(
                                            selected = !onlyMyAreaAnnouncements,
                                            onClick = { onlyMyAreaAnnouncements = false },
                                            label = { Text(if (strings.isUrdu) "تمام اعلانات" else "All Areas") }
                                        )
                                    }
                                }
                            }
                            if (visibleList.isEmpty()) {
                                item {
                                    EmptyStateCard(
                                        icon = Icons.Default.Campaign,
                                        title = strings.noAnnouncements,
                                        message = strings.announcementsToggleDesc
                                    )
                                }
                            } else {
                                items(visibleList, key = { it.id }) { notif ->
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
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Mosque, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Spacer(Modifier.width(10.dp))
                                    Text(
                                        text = prefs.selectedMasjidName.ifBlank { strings.approvedMasjidRequired },
                                        style = MaterialTheme.typography.titleMedium,
                                        color = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                if (prefs.selectedMasjidId.isBlank() && enableMasjidDirectory) {
                                    Spacer(Modifier.height(10.dp))
                                    Button(
                                        onClick = onOpenMasjids,
                                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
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
                                            color = if (!globalAllowed) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant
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

                    item {
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(Icons.Default.VolumeUp, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Text(
                                        text = if (strings.isUrdu) "رنگ ٹون اور آواز کی سیٹنگز" else "Ringtone & Alert Sound Settings",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (strings.isUrdu) "رنگ ٹون آن رکھیں" else "Play Ringtone on Alerts",
                                            style = MaterialTheme.typography.bodyLarge,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                        Text(
                                            text = if (strings.isUrdu) "نماز، پش نوٹیفکیشن اور کمیونٹی پیغام پر آواز بجے" else "Sound for Namaz, Push & Community alerts",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Switch(
                                        checked = prefs.ringtoneEnabled,
                                        onCheckedChange = onToggleRingtone,
                                        modifier = Modifier.testTag("switch_ringtone_enabled")
                                    )
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (strings.isUrdu) "کمیونٹی میسج الرٹس" else "Community Message Alerts",
                                            style = MaterialTheme.typography.bodyLarge,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                        Text(
                                            text = if (strings.isUrdu) "نئے گروپ پیغام پر رنگ ٹون اور نوٹیفکیشن" else "Alert sound & notification for new group chats",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Switch(
                                        checked = prefs.communityMsgNotifEnabled,
                                        onCheckedChange = onToggleCommunityMessages,
                                        modifier = Modifier.testTag("switch_community_msg_alerts")
                                    )
                                }

                                HorizontalDivider()

                                RingtoneControlRow(
                                    title = if (strings.isUrdu) "نماز ٹائم رنگ ٹون" else "Namaz Time Ringtone",
                                    isUrdu = strings.isUrdu,
                                    enabled = prefs.ringtoneEnabled,
                                    onChoose = { launchRingtonePicker(AlertSoundHelper.KIND_PRAYER) },
                                    onTest = { onTestRingtone(AlertSoundHelper.KIND_PRAYER) }
                                )
                                RingtoneControlRow(
                                    title = if (strings.isUrdu) "پش نوٹیفکیشن رنگ ٹون" else "Push Notification Ringtone",
                                    isUrdu = strings.isUrdu,
                                    enabled = prefs.ringtoneEnabled,
                                    onChoose = { launchRingtonePicker(AlertSoundHelper.KIND_ANNOUNCEMENT) },
                                    onTest = { onTestRingtone(AlertSoundHelper.KIND_ANNOUNCEMENT) }
                                )
                                RingtoneControlRow(
                                    title = if (strings.isUrdu) "کمیونٹی میسج ٹون" else "Community Message Tone",
                                    isUrdu = strings.isUrdu,
                                    enabled = prefs.ringtoneEnabled && prefs.communityMsgNotifEnabled,
                                    onChoose = { launchRingtonePicker(AlertSoundHelper.KIND_COMMUNITY) },
                                    onTest = { onTestRingtone(AlertSoundHelper.KIND_COMMUNITY) }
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
private fun RingtoneControlRow(
    title: String,
    isUrdu: Boolean,
    enabled: Boolean,
    onChoose: () -> Unit,
    onTest: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(Icons.Default.MusicNote, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f)
        )
        OutlinedButton(
            onClick = onChoose,
            enabled = enabled,
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            modifier = Modifier.heightIn(min = 48.dp)
        ) {
            Text(if (isUrdu) "منتخب" else "Pick", style = MaterialTheme.typography.labelMedium)
        }
        Button(
            onClick = onTest,
            enabled = enabled,
            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            modifier = Modifier.heightIn(min = 48.dp)
        ) {
            Text(if (isUrdu) "ٹیسٹ" else "Test", style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun AnnouncementCard(
    notification: SystemNotification,
    isUnread: Boolean,
    isUrdu: Boolean
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var showFullPoster by remember { mutableStateOf(false) }
    var sharingPoster by remember { mutableStateOf(false) }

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
            color = if (isUnread) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outline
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
                            color = MaterialTheme.colorScheme.primaryContainer,
                            shape = RoundedCornerShape(50)
                        ) {
                            Text(
                                text = notification.areaName,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary,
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
                        .heightIn(min = 140.dp, max = 380.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(MaterialTheme.colorScheme.onPrimaryContainer)
                        .clickable { showFullPoster = true }
                        .testTag("announcement_poster_${notification.id}"),
                    contentAlignment = Alignment.Center
                ) {
                    SmartImage(
                        model = notification.imageUrl,
                        contentDescription = notification.title,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 140.dp, max = 380.dp)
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

    if (showFullPoster && !notification.imageUrl.isNullOrBlank()) {
        Dialog(
            onDismissRequest = { showFullPoster = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp)
            ) {
                Column(
                    modifier = Modifier
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = notification.title,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 480.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(MaterialTheme.colorScheme.onPrimaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        SmartImage(
                            model = notification.imageUrl,
                            contentDescription = notification.title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 480.dp)
                        )
                    }
                    Text(
                        text = notification.body,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = {
                                if (sharingPoster) return@Button
                                sharingPoster = true
                                scope.launch {
                                    val bmp = MasjidPosterGenerator.loadRemoteOrDataBitmap(notification.imageUrl)
                                    val shareText = "${notification.title}\n\n${notification.body}"
                                    if (bmp != null) {
                                        MasjidPosterGenerator.sharePosterBitmap(context, bmp, notification.title, shareText)
                                    } else {
                                        val send = Intent(Intent.ACTION_SEND).apply {
                                            type = "text/plain"
                                            putExtra(Intent.EXTRA_SUBJECT, notification.title)
                                            putExtra(Intent.EXTRA_TEXT, shareText)
                                        }
                                        context.startActivity(Intent.createChooser(send, notification.title))
                                    }
                                    sharingPoster = false
                                }
                            },
                            enabled = !sharingPoster,
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("share_announcement_poster_button")
                        ) {
                            Icon(Icons.Default.Share, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(if (isUrdu) "شیئر کریں" else "Share")
                        }
                        OutlinedButton(
                            onClick = { showFullPoster = false },
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("close_announcement_poster_button")
                        ) {
                            Icon(Icons.Default.Close, contentDescription = null)
                            Spacer(Modifier.width(4.dp))
                            Text(if (isUrdu) "بند" else "Close")
                        }
                    }
                }
            }
        }
    }
}
