package com.example.notifications

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import com.example.data.LocalUserPrefs
import com.example.utils.TimeUtils
import java.util.Calendar

object PrayerNotificationScheduler {
    const val CHANNEL_ID = "ghousiya_prayer_reminders"
    const val EXTRA_PRAYER_KEY = "extra_prayer_key"
    const val EXTRA_PRAYER_TIME = "extra_prayer_time"
    const val EXTRA_MASJID_NAME = "extra_masjid_name"

    private val PRAYER_REQUEST_CODES = mapOf(
        "fajr" to 1001,
        "zuhr" to 1002,
        "asr" to 1003,
        "maghrib" to 1004,
        "isha" to 1005
    )

    fun createNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Prayer Reminders",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Daily prayer notifications based on approved masjid timings."
                enableVibration(true)
            }
            manager.createNotificationChannel(channel)
        }
    }

    fun rescheduleAll(context: Context, prefs: LocalUserPrefs) {
        createNotificationChannel(context)
        val entries = listOf(
            Triple("fajr", prefs.fajrTime, prefs.fajrNotif && prefs.globalFajrAllowed),
            Triple("zuhr", prefs.zuhrTime, prefs.zuhrNotif && prefs.globalZuhrAllowed),
            Triple("asr", prefs.asrTime, prefs.asrNotif && prefs.globalAsrAllowed),
            Triple("maghrib", prefs.maghribTime, prefs.maghribNotif && prefs.globalMaghribAllowed),
            Triple("isha", prefs.ishaTime, prefs.ishaNotif && prefs.globalIshaAllowed)
        )

        entries.forEach { (key, timeStr, enabled) ->
            if (!prefs.globalNotifAllowed || !enabled || timeStr.isBlank()) {
                cancelPrayer(context, key)
            } else {
                scheduleSinglePrayer(context, key, timeStr, prefs.selectedMasjidName)
            }
        }
    }

    fun scheduleSinglePrayer(
        context: Context,
        prayerKey: String,
        time24h: String,
        masjidName: String
    ) {
        val (hour, minute) = TimeUtils.parseHourMinute(time24h) ?: return
        val requestCode = PRAYER_REQUEST_CODES[prayerKey.lowercase()] ?: return
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return

        val trigger = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis() + 5_000L) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }

        val intent = Intent(context, PrayerAlarmReceiver::class.java).apply {
            putExtra(EXTRA_PRAYER_KEY, prayerKey.lowercase())
            putExtra(EXTRA_PRAYER_TIME, time24h)
            putExtra(EXTRA_MASJID_NAME, masjidName)
        }

        val pendingIntent = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        try {
            val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                alarmManager.canScheduleExactAlarms()
            } else true

            if (canExact) {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    trigger.timeInMillis,
                    pendingIntent
                )
            } else {
                alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    trigger.timeInMillis,
                    pendingIntent
                )
            }
        } catch (e: SecurityException) {
            Log.w("PrayerScheduler", "Exact alarm permission unavailable; falling back to inexact alarm.", e)
            alarmManager.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                trigger.timeInMillis,
                pendingIntent
            )
        }
    }

    fun cancelPrayer(context: Context, prayerKey: String) {
        val requestCode = PRAYER_REQUEST_CODES[prayerKey.lowercase()] ?: return
        val alarmManager = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, PrayerAlarmReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pendingIntent)
    }
}
