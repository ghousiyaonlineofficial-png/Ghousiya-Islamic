package com.example.notifications

import android.Manifest
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.data.UserPreferencesDataStore
import com.example.utils.TimeUtils
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class PrayerAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val prayerKey = intent.getStringExtra(PrayerNotificationScheduler.EXTRA_PRAYER_KEY) ?: return
        val prayerTime = intent.getStringExtra(PrayerNotificationScheduler.EXTRA_PRAYER_TIME) ?: ""
        val masjidName = intent.getStringExtra(PrayerNotificationScheduler.EXTRA_MASJID_NAME).orEmpty()

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val prefs = UserPreferencesDataStore(context.applicationContext).getSnapshot()
                val isUrdu = prefs.language == "ur"
                PrayerNotificationScheduler.createNotificationChannel(context)

                val allowedGlobally = prefs.globalNotifAllowed && when (prayerKey) {
                    "fajr" -> prefs.globalFajrAllowed && prefs.fajrNotif
                    "zuhr" -> prefs.globalZuhrAllowed && prefs.zuhrNotif
                    "asr" -> prefs.globalAsrAllowed && prefs.asrNotif
                    "maghrib" -> prefs.globalMaghribAllowed && prefs.maghribNotif
                    "isha" -> prefs.globalIshaAllowed && prefs.ishaNotif
                    else -> false
                }

                if (allowedGlobally) {
                    val hasPermission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.POST_NOTIFICATIONS
                        ) == PackageManager.PERMISSION_GRANTED
                    } else true

                    if (hasPermission) {
                        val prayerName = localizedPrayerName(prayerKey, isUrdu)
                        val title = if (isUrdu) "نماز کا وقت — $prayerName" else "$prayerName Prayer Time"
                        val formattedTime = TimeUtils.format12Hour(prayerTime)
                        val body = if (masjidName.isNotBlank()) {
                            if (isUrdu) "$masjidName • $formattedTime" else "$masjidName • $formattedTime"
                        } else {
                            if (isUrdu) "اب $prayerName کا وقت ہے ($formattedTime)" else "It is time for $prayerName ($formattedTime)"
                        }

                        val openIntent = Intent(context, MainActivity::class.java).apply {
                            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                        }
                        val contentPi = PendingIntent.getActivity(
                            context,
                            prayerKey.hashCode(),
                            openIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                        )

                        val channelId = AlertSoundHelper.ensureChannel(
                            context,
                            AlertSoundHelper.KIND_PRAYER,
                            prefs
                        )
                        val soundUri = if (prefs.ringtoneEnabled) {
                            AlertSoundHelper.resolveSoundUri(AlertSoundHelper.KIND_PRAYER, prefs)
                        } else null

                        val builder = NotificationCompat.Builder(context, channelId)
                            .setSmallIcon(R.drawable.ic_launcher_foreground)
                            .setContentTitle(title)
                            .setContentText(body)
                            .setPriority(NotificationCompat.PRIORITY_MAX)
                            .setCategory(NotificationCompat.CATEGORY_ALARM)
                            .setVibrate(longArrayOf(0, 500, 250, 500, 250, 500))
                            .setAutoCancel(true)
                            .setContentIntent(contentPi)

                        if (soundUri != null) {
                            builder.setSound(soundUri)
                        }

                        NotificationManagerCompat.from(context)
                            .notify(prayerKey.hashCode(), builder.build())

                        if (prefs.ringtoneEnabled) {
                            AlertSoundHelper.playRingtone(
                                context = context.applicationContext,
                                kind = AlertSoundHelper.KIND_PRAYER,
                                prefs = prefs
                            )
                        }
                    }

                    // Schedule next day's alarm
                    PrayerNotificationScheduler.scheduleSinglePrayer(
                        context,
                        prayerKey,
                        prayerTime,
                        masjidName
                    )
                }
            } finally {
                pendingResult.finish()
            }
        }
    }

    private fun localizedPrayerName(key: String, isUrdu: Boolean): String = when (key.lowercase()) {
        "fajr" -> if (isUrdu) "فجر" else "Fajr"
        "zuhr" -> if (isUrdu) "ظہر" else "Zuhr"
        "asr" -> if (isUrdu) "عصر" else "Asr"
        "maghrib" -> if (isUrdu) "مغرب" else "Maghrib"
        "isha" -> if (isUrdu) "عشاء" else "Isha"
        else -> key
    }
}
