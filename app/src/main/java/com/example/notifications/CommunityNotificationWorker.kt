package com.example.notifications

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.example.R
import com.example.data.SystemNotification
import com.example.data.UserProfile
import com.example.data.UserPreferencesDataStore
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await

class CommunityNotificationWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val currentUser = try {
            FirebaseAuth.getInstance().currentUser
        } catch (_: Exception) {
            null
        } ?: return Result.success()

        val prefsStore = UserPreferencesDataStore(applicationContext)
        val prefs = prefsStore.getSnapshot()
        if (!prefs.announcementsEnabled || !prefs.globalNotifAllowed) {
            return Result.success()
        }

        return try {
            val dbId = applicationContext.getString(R.string.firestore_database_id)
            val db = FirebaseFirestore.getInstance(dbId)

            // Fetch user profile for areaId
            val userDoc = db.collection("users").document(currentUser.uid).get().await()
            val userProfile = if (userDoc.exists()) {
                userDoc.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            } else null
            val userAreaId = userProfile?.areaId

            // Query published notifications
            val notifsSnap = db.collection("system_notifications")
                .limit(20)
                .get()
                .await()

            val notifications = notifsSnap.toObjects(
                SystemNotification::class.java,
                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
            ).sortedByDescending { it.createdAt?.seconds ?: 0L }

            for (n in notifications) {
                val matchesAudience = n.audience == "all" ||
                    (n.audience == "area" && !n.areaId.isNullOrBlank() && n.areaId == userAreaId)

                if (matchesAudience) {
                    val nEpochSec = n.createdAt?.seconds ?: (System.currentTimeMillis() / 1000L)
                    val isNewer = nEpochSec > prefs.lastSeenNotificationSec && n.id != prefs.lastPushedNotificationId
                    if (isNewer) {
                        PushNotificationHelper.showAnnouncementNotification(
                            context = applicationContext,
                            id = n.id,
                            title = n.title,
                            body = n.body,
                            category = n.category,
                            imageUrl = n.imageUrl,
                            areaName = n.areaName
                        )
                        prefsStore.setLastPushedNotification(n.id, nEpochSec)
                        break
                    }
                }
            }

            Result.success()
        } catch (e: Exception) {
            Result.retry()
        }
    }
}
