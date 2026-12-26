package com.example.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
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
import com.example.utils.ImageUploadHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object PushNotificationHelper {
    const val CHANNEL_ID = "ghousiya_community_alerts"
    const val EXTRA_OPEN_NOTIFICATIONS = "extra_open_notifications"

    fun createNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Community Alerts & Announcements",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Official announcements, Eid alerts, and community notices from Super Admin & Area Admins."
                enableVibration(true)
                setShowBadge(true)
            }
            manager.createNotificationChannel(channel)
        }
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
            createNotificationChannel(context)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    Log.d("PushNotificationHelper", "POST_NOTIFICATIONS not granted; skipping notification")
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

            // Decode picture if attached
            var decodedBitmap: Bitmap? = null
            if (!imageUrl.isNullOrBlank() && imageUrl.startsWith("data:image/")) {
                try {
                    val commaIdx = imageUrl.indexOf(',')
                    val b64 = if (commaIdx != -1) imageUrl.substring(commaIdx + 1) else imageUrl
                    val bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT)
                    decodedBitmap = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                } catch (_: Exception) {}
            }

            val builder = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(displayTitle)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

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

    suspend fun showTestPushNotification(context: Context, isUrdu: Boolean) {
        val title = if (isUrdu) "غوثیہ کمیونٹی الرٹ — ٹیسٹ" else "Ghousiya Community Alert — Test"
        val body = if (isUrdu) {
            "یہ پش نوٹیفکیشن سسٹم کا لائیو ٹیسٹ ہے۔ آپ کے علاقے اور عالمی اعلانات یہاں موصول ہوں گے۔"
        } else {
            "This is a live test of the community push notifications system. Official alerts and notices will appear here."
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
