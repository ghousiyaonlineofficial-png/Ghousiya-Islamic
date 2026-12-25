package com.example.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.GlobalNotificationSettings
import com.example.data.LocalUserPrefs
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.ui.theme.StatusRejectedBg
import com.example.ui.theme.StatusRejectedFg
import com.example.utils.TimeUtils

@Composable
fun NotificationsSettingsScreen(
    prefs: LocalUserPrefs,
    globalSettings: GlobalNotificationSettings,
    onTogglePrayer: (String, Boolean) -> Unit,
    onOpenMasjids: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current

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
        topBar = { GhousiyaTopBar(title = strings.prayerNotificationsTitle, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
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

            if (!hasNotifPermission && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                item {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = Gold100,
                        border = BorderStroke(1.dp, Gold500.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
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
