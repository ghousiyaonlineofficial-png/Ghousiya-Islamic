package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.example.notifications.PrayerNotificationScheduler
import com.example.ui.navigation.GhousiyaAppRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        PrayerNotificationScheduler.createNotificationChannel(applicationContext)
        setContent {
            GhousiyaAppRoot()
        }
    }
}
