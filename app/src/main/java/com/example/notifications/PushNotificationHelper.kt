package com.example.notifications

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.data.UserPreferencesDataStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object PushNotificationHelper {
    const val CHANNEL_ID = "ghousiya_community_alerts_v2"
    const val EXTRA_OPEN_NOTIFICATIONS = "extra_open_notifications"
    const val EXTRA_OPEN_UPDATE_PROMPT = "extra_open_update_prompt"

    fun createNotificationChannel(context: Context) {
        AlertSoundHelper.ensureChannel(context, AlertSoundHelper.KIND_ANNOUNCEMENT, null)
        AlertSoundHelper.ensureChannel(context, AlertSoundHelper.KIND_COMMUNITY, null)
    }

    suspend fun showAnnouncementNotification(
        context: Context,
        id: String,
        title: String,
        body: String,
        category: String = "general",
        imageUrl: String? = null,
        areaName: String? = null
    ) = withContext(Dispatchers.IO) {
        try {
            val prefs = UserPreferencesDataStore(context.applicationContext).getSnapshot()
            val channelId = AlertSoundHelper.ensureChannel(
                context,
                AlertSoundHelper.KIND_ANNOUNCEMENT,
                prefs
            )
            val soundUri = if (prefs.ringtoneEnabled) {
                AlertSoundHelper.resolveSoundUri(AlertSoundHelper.KIND_ANNOUNCEMENT, prefs)
            } else null

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    Log.d("PushNotificationHelper", "POST_NOTIFICATIONS not granted")
                    return@withContext
                }
            }

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(EXTRA_OPEN_NOTIFICATIONS, true)
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                id.hashCode(),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val displayTitle = if (!areaName.isNullOrBlank()) {
                "$title • $areaName"
            } else {
                title
            }

            var decodedBitmap: Bitmap? = null
            if (!imageUrl.isNullOrBlank()) {
                if (imageUrl.startsWith("data:image/")) {
                    try {
                        val commaIdx = imageUrl.indexOf(',')
                        val b64 = if (commaIdx != -1) imageUrl.substring(commaIdx + 1) else imageUrl
                        val bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT)
                        decodedBitmap = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    } catch (_: Exception) {}
                } else if (imageUrl.startsWith("https://")) {
                    try {
                        val conn = (java.net.URL(imageUrl).openConnection() as? java.net.HttpURLConnection)?.apply {
                            connectTimeout = 4000
                            readTimeout = 4000
                            instanceFollowRedirects = true
                        }
                        if (conn != null) {
                            try {
                                if (conn.responseCode in 200..299) {
                                    conn.inputStream.use { stream ->
                                        val bytes = stream.readBytes()
                                        if (bytes.size <= 2_000_000) {
                                            decodedBitmap = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                                        }
                                    }
                                }
                            } finally {
                                conn.disconnect()
                            }
                        }
                    } catch (_: Exception) {}
                }
            }

            val builder = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(displayTitle)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setVibrate(longArrayOf(0, 350, 200, 350))
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

            if (soundUri != null) {
                builder.setSound(soundUri)
            }

            if (decodedBitmap != null) {
                builder.setStyle(
                    NotificationCompat.BigPictureStyle()
                        .bigPicture(decodedBitmap)
                        .setBigContentTitle(displayTitle)
                        .setSummaryText(body)
                )
            } else {
                builder.setStyle(
                    NotificationCompat.BigTextStyle()
                        .bigText(body)
                        .setBigContentTitle(displayTitle)
                )
            }

            NotificationManagerCompat.from(context).notify(id.hashCode(), builder.build())
        } catch (e: Exception) {
            Log.e("PushNotificationHelper", "Failed to show notification", e)
        }
    }

    suspend fun showCommunityMessageNotification(
        context: Context,
        id: String,
        groupName: String,
        senderName: String,
        text: String
    ) = withContext(Dispatchers.IO) {
        try {
            val prefs = UserPreferencesDataStore(context.applicationContext).getSnapshot()
            if (!prefs.communityMsgNotifEnabled || !prefs.globalNotifAllowed) return@withContext

            val channelId = AlertSoundHelper.ensureChannel(
                context,
                AlertSoundHelper.KIND_COMMUNITY,
                prefs
            )
            val soundUri = if (prefs.ringtoneEnabled) {
                AlertSoundHelper.resolveSoundUri(AlertSoundHelper.KIND_COMMUNITY, prefs)
            } else null

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    return@withContext
                }
            }

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("EXTRA_TARGET_ROUTE", "community")
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                ("cm_$id").hashCode(),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val builder = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(groupName)
                .setContentText("$senderName: $text")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVibrate(longArrayOf(0, 220, 140, 220))
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

            if (soundUri != null) {
                builder.setSound(soundUri)
            }

            NotificationManagerCompat.from(context).notify(("cm_$id").hashCode(), builder.build())
        } catch (e: Exception) {
            Log.e("PushNotificationHelper", "Failed to show community message notification", e)
        }
    }

    suspend fun showAppUpdateNotification(
        context: Context,
        versionCode: Int,
        versionName: String,
        title: String?,
        message: String?,
        isUrdu: Boolean
    ) = withContext(Dispatchers.IO) {
        try {
            val prefs = UserPreferencesDataStore(context.applicationContext).getSnapshot()
            val channelId = AlertSoundHelper.ensureChannel(
                context,
                AlertSoundHelper.KIND_ANNOUNCEMENT,
                prefs
            )
            val soundUri = if (prefs.ringtoneEnabled) {
                AlertSoundHelper.resolveSoundUri(AlertSoundHelper.KIND_ANNOUNCEMENT, prefs)
            } else null

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    return@withContext
                }
            }

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(EXTRA_OPEN_UPDATE_PROMPT, true)
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                ("app_update_$versionCode").hashCode(),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val cleanTitle = title?.takeIf { it.isNotBlank() }
                ?: if (isUrdu) "نیا ایپ اپ ڈیٹ v$versionName دستیاب ہے" else "New App Update v$versionName Available"
            val cleanBody = message?.takeIf { it.isNotBlank() }
                ?: if (isUrdu) {
                    "Ghousiya Islamic کا نیا ورژن (Build $versionCode) اپ ڈیٹ کرنے کے لیے ٹیپ کریں۔"
                } else {
                    "Tap to update Ghousiya Islamic to v$versionName (Build $versionCode)."
                }

            val builder = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(cleanTitle)
                .setContentText(cleanBody)
                .setStyle(
                    NotificationCompat.BigTextStyle()
                        .bigText(cleanBody)
                        .setBigContentTitle(cleanTitle)
                )
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
                .setVibrate(longArrayOf(0, 350, 200, 350))
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

            if (soundUri != null) {
                builder.setSound(soundUri)
            }

            NotificationManagerCompat.from(context).notify(("app_update_$versionCode").hashCode(), builder.build())
        } catch (e: Exception) {
            Log.e("PushNotificationHelper", "Failed to show app update notification", e)
        }
    }

    suspend fun showTestPushNotification(context: Context, isUrdu: Boolean) {
        val title = if (isUrdu) "غوثیہ کمیونٹی الرٹ — ٹیسٹ" else "Ghousiya Community Alert — Test"
        val body = if (isUrdu) {
            "یہ پش نوٹیفکیشن اور رنگ ٹون کا لائیو ٹیسٹ ہے۔"
        } else {
            "This is a live test of push notifications with ringtone sound."
        }
        showAnnouncementNotification(
            context = context,
            id = "test_alert_${System.currentTimeMillis()}",
            title = title,
            body = body,
            category = "general"
        )
    }
}
