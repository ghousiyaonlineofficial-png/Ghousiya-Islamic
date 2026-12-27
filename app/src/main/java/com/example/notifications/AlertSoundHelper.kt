package com.example.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.example.data.LocalUserPrefs

object AlertSoundHelper {
    const val KIND_PRAYER = "prayer"
    const val KIND_ANNOUNCEMENT = "announcement"
    const val KIND_COMMUNITY = "community"

    private const val PRAYER_BASE_CHANNEL = "ghousiya_prayer_reminders_v2"
    private const val ALERT_BASE_CHANNEL = "ghousiya_community_alerts_v2"
    private const val COMMUNITY_BASE_CHANNEL = "ghousiya_community_messages_v2"

    @Volatile
    private var activeRingtone: Ringtone? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    fun resolveSoundUri(kind: String, prefs: LocalUserPrefs? = null): Uri? {
        val custom = when (kind) {
            KIND_PRAYER -> prefs?.prayerRingtoneUri
            KIND_ANNOUNCEMENT -> prefs?.notifRingtoneUri
            KIND_COMMUNITY -> prefs?.communityRingtoneUri
            else -> null
        }?.trim().orEmpty()

        if (custom.isNotEmpty()) {
            runCatching { Uri.parse(custom) }.getOrNull()?.let { return it }
        }

        return when (kind) {
            KIND_PRAYER ->
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            KIND_ANNOUNCEMENT ->
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            else ->
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        }
    }

    fun audioAttributesFor(kind: String): AudioAttributes {
        val usage = when (kind) {
            KIND_PRAYER -> AudioAttributes.USAGE_ALARM
            KIND_ANNOUNCEMENT -> AudioAttributes.USAGE_NOTIFICATION_RINGTONE
            else -> AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT
        }
        return AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
    }

    /**
     * Returns an active NotificationChannel ID configured with the chosen ringtone/sound URI.
     * On Android 8+, changing a channel's sound requires a distinct channel ID.
     */
    fun ensureChannel(context: Context, kind: String, prefs: LocalUserPrefs? = null): String {
        val baseId = when (kind) {
            KIND_PRAYER -> PRAYER_BASE_CHANNEL
            KIND_ANNOUNCEMENT -> ALERT_BASE_CHANNEL
            else -> COMMUNITY_BASE_CHANNEL
        }
        val soundEnabled = prefs?.ringtoneEnabled ?: true
        val soundUri = if (soundEnabled) resolveSoundUri(kind, prefs) else null
        val customSuffix = when {
            !soundEnabled -> "_muted"
            soundUri != null && !when (kind) {
                KIND_PRAYER -> prefs?.prayerRingtoneUri
                KIND_ANNOUNCEMENT -> prefs?.notifRingtoneUri
                else -> prefs?.communityRingtoneUri
            }.isNullOrBlank() -> "_c_${kotlin.math.abs(soundUri.toString().hashCode())}"
            else -> ""
        }
        val channelId = "$baseId$customSuffix"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return channelId
            val existing = manager.getNotificationChannel(channelId)
            if (existing != null) return channelId

            val (name, desc, pattern) = when (kind) {
                KIND_PRAYER -> Triple(
                    "Prayer Time Ringtone Alerts",
                    "Plays ringtone/alarm sound when an approved masjid prayer time arrives.",
                    longArrayOf(0, 500, 250, 500, 250, 500)
                )
                KIND_ANNOUNCEMENT -> Triple(
                    "Announcements & Push Alerts",
                    "Official push notifications and announcements with alert ringtone.",
                    longArrayOf(0, 350, 200, 350)
                )
                else -> Triple(
                    "Community Group Messages",
                    "Plays notification ringtone when new community messages arrive.",
                    longArrayOf(0, 220, 140, 220)
                )
            }

            val channel = NotificationChannel(channelId, name, NotificationManager.IMPORTANCE_HIGH).apply {
                description = desc
                enableVibration(true)
                vibrationPattern = pattern
                setShowBadge(true)
                if (soundEnabled && soundUri != null) {
                    setSound(soundUri, audioAttributesFor(kind))
                } else {
                    setSound(null, null)
                }
            }
            manager.createNotificationChannel(channel)
        }
        return channelId
    }

    /**
     * Plays a brief ringtone/chime directly (used for foreground alerts and sound previews).
     * Automatically stops after [durationMs] so it never loops indefinitely.
     */
    fun playRingtone(
        context: Context,
        kind: String,
        prefs: LocalUserPrefs? = null,
        durationMs: Long = if (kind == KIND_PRAYER) 6_000L else 3_500L
    ) {
        if (prefs != null && !prefs.ringtoneEnabled) return
        val uri = resolveSoundUri(kind, prefs) ?: return
        mainHandler.post {
            try {
                activeRingtone?.let {
                    if (it.isPlaying) it.stop()
                }
                val ringtone = RingtoneManager.getRingtone(context.applicationContext, uri) ?: return@post
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    ringtone.audioAttributes = audioAttributesFor(kind)
                }
                activeRingtone = ringtone
                ringtone.play()
                mainHandler.postDelayed({
                    runCatching {
                        if (activeRingtone === ringtone && ringtone.isPlaying) {
                            ringtone.stop()
                        }
                    }
                }, durationMs)
            } catch (e: Exception) {
                Log.w("AlertSoundHelper", "Could not play alert ringtone", e)
            }
        }
    }

    fun stopRingtone() {
        mainHandler.post {
            runCatching {
                activeRingtone?.let {
                    if (it.isPlaying) it.stop()
                }
                activeRingtone = null
            }
        }
    }
}
