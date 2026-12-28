package com.example

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.notifications.PrayerNotificationScheduler
import com.example.notifications.PushNotificationHelper
import com.example.ui.navigation.GhousiyaAppRoot
import com.example.ui.navigation.LaunchIntentAction

class MainActivity : ComponentActivity() {
    private var launchAction by mutableStateOf(LaunchIntentAction())
    private var nextRevision = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        PrayerNotificationScheduler.createNotificationChannel(applicationContext)
        PushNotificationHelper.createNotificationChannel(applicationContext)

        applyIntent(intent)

        setContent {
            GhousiyaAppRoot(
                launchAction = launchAction,
                onConsumeLaunchAction = {
                    launchAction = launchAction.copy(
                        openNotifications = false,
                        openUpdatePrompt = false,
                        targetRoute = null
                    )
                }
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        applyIntent(intent)
    }

    private fun applyIntent(intent: Intent?) {
        if (intent == null) return
        val openNotif = intent.getBooleanExtra(PushNotificationHelper.EXTRA_OPEN_NOTIFICATIONS, false)
        val openUpd = intent.getBooleanExtra(PushNotificationHelper.EXTRA_OPEN_UPDATE_PROMPT, false)
        val route = intent.getStringExtra("EXTRA_TARGET_ROUTE")?.takeIf { it.isNotBlank() }
        if (openNotif || openUpd || route != null) {
            launchAction = LaunchIntentAction(
                revision = ++nextRevision,
                openNotifications = openNotif,
                openUpdatePrompt = openUpd,
                targetRoute = route
            )
        }
    }
}
