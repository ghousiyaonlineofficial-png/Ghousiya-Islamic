package com.example.notifications

import android.util.Log
import com.example.data.UserPreferencesDataStore
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class GhousiyaFirebaseMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)

        val data = remoteMessage.data
        val notif = remoteMessage.notification

        val title = notif?.title ?: data["title"] ?: "Ghousiya Islamic Announcement"
        val body = notif?.body ?: data["body"] ?: ""
        val category = data["category"] ?: "general"
        val imageUrl = notif?.imageUrl?.toString() ?: data["imageUrl"]
        val areaName = data["areaName"]
        val id = remoteMessage.messageId ?: "fcm_${System.currentTimeMillis()}"

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val prefs = UserPreferencesDataStore(applicationContext).getSnapshot()
                if (prefs.announcementsEnabled && prefs.globalNotifAllowed) {
                    PushNotificationHelper.showAnnouncementNotification(
                        context = applicationContext,
                        id = id,
                        title = title,
                        body = body,
                        category = category,
                        imageUrl = imageUrl,
                        areaName = areaName
                    )
                }
            } catch (e: Exception) {
                Log.e("FCMService", "Failed to handle FCM notification", e)
            }
        }
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d("FCMService", "FCM Device Token refreshed: $token")
        val user = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
        if (user != null) {
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    com.example.data.GhousiyaRepository(applicationContext).updateFcmToken(token)
                } catch (e: Exception) {
                    Log.e("FCMService", "Failed to sync refreshed FCM token", e)
                }
            }
        }
    }
}
