package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.example.notifications.PrayerNotificationScheduler
import com.example.notifications.PushNotificationHelper
import com.example.ui.navigation.GhousiyaAppRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        PrayerNotificationScheduler.createNotificationChannel(applicationContext)
        PushNotificationHelper.createNotificationChannel(applicationContext)

        val openNotifications = intent?.getBooleanExtra(PushNotificationHelper.EXTRA_OPEN_NOTIFICATIONS, false) ?: false
        val openUpdatePrompt = intent?.getBooleanExtra(PushNotificationHelper.EXTRA_OPEN_UPDATE_PROMPT, false) ?: false
        val targetRoute = intent?.getStringExtra("EXTRA_TARGET_ROUTE")

        setContent {
            GhousiyaAppRoot(
                startOnNotifications = openNotifications,
                openUpdatePrompt = openUpdatePrompt,
                targetRoute = targetRoute
            )
        }
    }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
    }
}
