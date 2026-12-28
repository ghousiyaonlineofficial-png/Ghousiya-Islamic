package com.example.notifications

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.example.BuildConfig
import com.example.R
import com.example.data.SystemNotification
import com.example.data.UserPreferencesDataStore
import com.example.data.UserProfile
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.tasks.await

class CommunityNotificationWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val currentUser = runCatching { FirebaseAuth.getInstance().currentUser }.getOrNull()

        val prefsStore = UserPreferencesDataStore(applicationContext)
        val prefs = prefsStore.getSnapshot()

        return try {
            val dbId = applicationContext.getString(R.string.firestore_database_id)
            val db = FirebaseFirestore.getInstance(dbId)

            // 1) Check live app update even if user is guest or announcements toggle is off
            runCatching {
                val updateDoc = db.collection("app_settings").document("app_update").get().await()
                if (updateDoc.exists()) {
                    val enabled = updateDoc.getBoolean("updateEnabled") ?: false
                    val rawLatest = updateDoc.get("latestVersionCode")
                    val latestCode = when (rawLatest) {
                        is Number -> rawLatest.toInt()
                        is String -> rawLatest.toIntOrNull() ?: 1
                        else -> 1
                    }.coerceIn(1, 100000)

                    if (enabled &&
                        latestCode > BuildConfig.VERSION_CODE &&
                        latestCode > prefs.lastNotifiedUpdateVersionCode
                    ) {
                        val vName = updateDoc.getString("latestVersionName")?.takeIf { it.isNotBlank() }
                            ?: "$latestCode.0"
                        PushNotificationHelper.showAppUpdateNotification(
                            context = applicationContext,
                            versionCode = latestCode,
                            versionName = vName,
                            title = updateDoc.getString("updateTitle"),
                            message = updateDoc.getString("updateMessage"),
                            isUrdu = prefs.language == "ur"
                        )
                        prefsStore.setLastNotifiedUpdateVersion(latestCode)
                    }
                }
            }

            if (!prefs.announcementsEnabled || !prefs.globalNotifAllowed) {
                return Result.success()
            }

            // Fetch user profile for areaId when signed in
            val userAreaId = if (currentUser != null) {
                runCatching {
                    val userDoc = db.collection("users").document(currentUser.uid).get().await()
                    if (userDoc.exists()) {
                        userDoc.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.areaId
                    } else null
                }.getOrNull()
            } else null

            // Query newest published notifications (ordered descending so latest updates are never skipped)
            val notifsSnap = db.collection("system_notifications")
                .orderBy("createdAt", Query.Direction.DESCENDING)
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

            // 3) Check community messages if community msg notifications are enabled
            if (prefs.communityMsgNotifEnabled && prefs.globalNotifAllowed) {
                runCatching {
                    val groupsSnap = db.collection("community_groups")
                        .whereEqualTo("active", true)
                        .orderBy("lastMessageAt", Query.Direction.DESCENDING)
                        .limit(5)
                        .get()
                        .await()
                    for (doc in groupsSnap.documents) {
                        val g = doc.toObject(com.example.data.CommunityGroup::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        val lastSec = g?.lastMessageAt?.seconds ?: 0L
                        if (g != null && lastSec > prefs.lastSeenCommunityMsgSec && !g.lastMessageText.isNullOrBlank()) {
                            val myName = currentUser?.displayName ?: ""
                            val fromSelf = myName.isNotBlank() && g.lastMessageSender.equals(myName, ignoreCase = true)
                            val key = "${g.id}_$lastSec"
                            if (!fromSelf && key != prefs.lastPushedCommunityMsgKey) {
                                PushNotificationHelper.showCommunityMessageNotification(
                                    context = applicationContext,
                                    id = key,
                                    groupName = g.name,
                                    senderName = g.lastMessageSender?.takeIf { it.isNotBlank() } ?: "Member",
                                    text = g.lastMessageText.orEmpty()
                                )
                                prefsStore.setLastPushedCommunityMessage(key, lastSec)
                                break
                            }
                        }
                    }
                }
            }

            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }
}
