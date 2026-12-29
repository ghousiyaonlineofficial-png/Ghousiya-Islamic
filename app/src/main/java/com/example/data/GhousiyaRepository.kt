package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.SetOptions
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class GhousiyaRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String =
        auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")

    private fun isValidTime(time: String): Boolean =
        Regex("^([01][0-9]|2[0-3]):[0-5][0-9]$").matches(time)

    // --- User Profile ---
    fun observeUserProfile(userId: String): Flow<UserProfile?> = flow {
        val path = "users/$userId"
        emitAll(
            db.collection("users").document(userId)
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(
                            UserProfile::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    } else null
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    suspend fun ensureUserProfile(
        displayName: String,
        email: String?,
        language: String,
        photoUrl: String? = null,
        fcmToken: String? = null
    ): Result<Unit> {
        var path = "users/unknown"
        return try {
            val uid = requireUserId()
            val ref = db.collection("users").document(uid)
            path = ref.path
            val snapshot = ref.get().await()
            if (!snapshot.exists()) {
                val safeName = displayName.trim().ifBlank { "Community Member" }.take(80)
                val safeLang = if (language == "ur") "ur" else "en"
                val cleanPhoto = photoUrl?.trim()?.takeIf {
                    it.startsWith("https://") && it.length <= 2000 || it.startsWith("data:image/") && it.length <= 280_000
                }
                val cleanFcm = fcmToken?.trim()?.take(400)?.takeIf { it.isNotBlank() }
                val payload = mutableMapOf<String, Any?>(
                    "userId" to uid,
                    "displayName" to safeName,
                    "email" to email?.take(160),
                    "photoUrl" to cleanPhoto,
                    "fcmToken" to cleanFcm,
                    "language" to safeLang,
                    "role" to "user",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                ).filterValues { it != null }
                ref.set(payload).await()
            } else if (!fcmToken.isNullOrBlank()) {
                val cleanFcm = fcmToken.trim().take(400)
                ref.set(
                    mapOf(
                        "userId" to uid,
                        "fcmToken" to cleanFcm,
                        "updatedAt" to FieldValue.serverTimestamp()
                    ),
                    SetOptions.merge()
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun updateUserProfile(
        displayName: String,
        phone: String?,
        areaId: String?,
        areaName: String?,
        language: String,
        photoUrl: String? = null,
        updatePhoto: Boolean = false
    ): Result<Unit> {
        var path = "users/unknown"
        return try {
            val uid = requireUserId()
            val safeName = displayName.trim()
            require(safeName.length in 1..80) { "Display name must be between 1 and 80 characters." }
            val safeLang = if (language == "ur") "ur" else "en"
            val ref = db.collection("users").document(uid)
            path = ref.path
            val payload = mutableMapOf<String, Any?>(
                "displayName" to safeName,
                "phone" to phone?.trim()?.ifBlank { null }?.take(30),
                "areaId" to areaId?.trim()?.ifBlank { null }?.take(128),
                "areaName" to areaName?.trim()?.ifBlank { null }?.take(120),
                "language" to safeLang,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (updatePhoto) {
                val cleanPhoto = photoUrl?.trim()?.takeIf {
                    it.startsWith("https://") && it.length <= 2000 || it.startsWith("data:image/") && it.length <= 280_000
                }
                payload["photoUrl"] = cleanPhoto
            }
            ref.update(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updatePreferredLanguage(language: String): Result<Unit> {
        var path = "users/unknown"
        return try {
            val uid = requireUserId()
            val safeLang = if (language == "ur") "ur" else "en"
            val ref = db.collection("users").document(uid)
            path = ref.path
            ref.set(
                mapOf(
                    "userId" to uid,
                    "language" to safeLang,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                SetOptions.merge()
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateFcmToken(token: String): Result<Unit> {
        var path = "users/unknown"
        return try {
            val uid = requireUserId()
            val cleanToken = token.trim().take(400)
            if (cleanToken.isEmpty()) return Result.success(Unit)
            val ref = db.collection("users").document(uid)
            path = ref.path
            ref.set(
                mapOf(
                    "userId" to uid,
                    "fcmToken" to cleanToken,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                SetOptions.merge()
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- Approved Areas (public read-only) ---
    fun observeAreas(userId: String?): Flow<List<AreaItem>> = flow {
        val path = "areas"
        emitAll(
            db.collection("areas")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    val remote = snapshot.toObjects(
                        AreaItem::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    )
                    if (remote.isNotEmpty()) {
                        remote.sortedBy { it.nameEn.lowercase() }
                    } else {
                        KarachiDistrictsSeedData.districtsAndTowns.map { s ->
                            AreaItem(
                                id = s.id,
                                nameEn = s.nameEn,
                                nameUr = s.nameUr,
                                city = "Karachi",
                                country = "Pakistan",
                                latitude = s.latitude,
                                longitude = s.longitude,
                                active = true
                            )
                        }.sortedBy { it.nameEn.lowercase() }
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Default Prayer Time Schedules (Super Admin CRUD; public read when active == true) ---
    fun observeDefaultPrayerSchedules(userId: String?): Flow<List<DefaultPrayerSchedule>> = flow {
        val path = "default_prayer_times"
        emitAll(
            db.collection("default_prayer_times")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        DefaultPrayerSchedule::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedWith(
                        compareByDescending<DefaultPrayerSchedule> { it.isDefault }
                            .thenBy { it.order }
                    )
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Tasbeeh / Zikr Presets (Super Admin CRUD; public read when active == true) ---
    fun observeTasbeehZikrs(userId: String?): Flow<List<TasbeehZikrItem>> = flow {
        val path = "tasbeeh_zikrs"
        emitAll(
            db.collection("tasbeeh_zikrs")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        TasbeehZikrItem::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.order }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Approved Public Masjids ONLY (public read-only) ---
    fun observeApprovedMasjids(userId: String?): Flow<List<Masjid>> = flow {
        val path = "masjids"
        emitAll(
            db.collection("masjids")
                .whereEqualTo("status", "approved")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        Masjid::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.name.lowercase() }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- User's Pending / Reviewed Masjid Submissions ---
    fun observeMyMasjidSubmissions(userId: String): Flow<List<MasjidSubmission>> = flow {
        val path = "masjid_submissions"
        emitAll(
            db.collection("masjid_submissions")
                .whereEqualTo("userId", userId)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        MasjidSubmission::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    suspend fun submitNewMasjid(
        name: String,
        areaId: String,
        areaName: String,
        address: String,
        latitude: Double,
        longitude: Double,
        fajr: String?,
        zuhr: String?,
        asr: String?,
        maghrib: String?,
        isha: String?,
        jummah: String?,
        photoUrl: String? = null
    ): Result<String> {
        var path = "masjid_submissions"
        return try {
            val uid = requireUserId()
            val cleanName = name.trim()
            val cleanAddress = address.trim()
            val cleanAreaId = areaId.trim().replace(Regex("[^a-zA-Z0-9_\\-]"), "_").ifBlank { "general" }
            val cleanAreaName = areaName.trim().ifBlank { "General Area" }
            require(cleanName.length in 2..120) { "Masjid name must be 2–120 characters." }
            require(cleanAddress.length in 4..300) { "Address must be 4–300 characters." }
            require(latitude in -90.0..90.0 && longitude in -180.0..180.0) { "Invalid coordinates." }

            listOfNotNull(fajr, zuhr, asr, maghrib, isha, jummah)
                .filter { it.isNotBlank() }
                .forEach { require(isValidTime(it)) { "Times must use HH:mm format." } }

            val cleanPhoto = photoUrl?.trim()?.takeIf {
                it.startsWith("https://") && it.length <= 2000 || it.startsWith("data:image/") && it.length <= 280_000
            }

            val docRef = db.collection("masjid_submissions").document()
            path = docRef.path
            val payload = mutableMapOf<String, Any?>(
                "userId" to uid,
                "name" to cleanName,
                "areaId" to cleanAreaId.take(128),
                "areaName" to cleanAreaName.take(120),
                "address" to cleanAddress,
                "latitude" to latitude,
                "longitude" to longitude,
                "fajr" to fajr?.ifBlank { null },
                "zuhr" to zuhr?.ifBlank { null },
                "asr" to asr?.ifBlank { null },
                "maghrib" to maghrib?.ifBlank { null },
                "isha" to isha?.ifBlank { null },
                "jummah" to jummah?.ifBlank { null },
                "photoUrl" to cleanPhoto,
                "status" to "pending",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            docRef.set(payload).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    // --- User's Pending / Reviewed Timing Change Requests ---
    fun observeMyTimingRequests(userId: String): Flow<List<TimingRequest>> = flow {
        val path = "timing_requests"
        emitAll(
            db.collection("timing_requests")
                .whereEqualTo("userId", userId)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        TimingRequest::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    suspend fun submitTimingRequest(
        masjid: Masjid,
        fajr: String,
        zuhr: String,
        asr: String,
        maghrib: String,
        isha: String,
        jummah: String?
    ): Result<String> {
        var path = "timing_requests"
        return try {
            val uid = requireUserId()
            require(masjid.id.isNotBlank()) { "Valid masjid is required." }
            listOf(fajr, zuhr, asr, maghrib, isha).forEach {
                require(isValidTime(it)) { "All five prayer times must be HH:mm." }
            }
            if (!jummah.isNullOrBlank()) {
                require(isValidTime(jummah)) { "Jummah time must be HH:mm." }
            }

            val docRef = db.collection("timing_requests").document()
            path = docRef.path
            val payload = mutableMapOf<String, Any?>(
                "userId" to uid,
                "masjidId" to masjid.id,
                "masjidName" to masjid.name.take(120),
                "areaId" to masjid.areaId.take(128),
                "fajr" to fajr,
                "zuhr" to zuhr,
                "asr" to asr,
                "maghrib" to maghrib,
                "isha" to isha,
                "jummah" to jummah?.ifBlank { null },
                "status" to "pending",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            docRef.set(payload).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    // --- Approved Ramadan Calendars (Read-only for everyone) ---
    fun observeRamadanCalendars(userId: String?): Flow<List<RamadanCalendar>> = flow {
        val path = "ramadan_calendars"
        emitAll(
            db.collection("ramadan_calendars")
                .whereEqualTo("status", "approved")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        RamadanCalendar::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.yearHijri }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Global App Settings (Super Admin managed; public read-only) ---
    fun observeGlobalHijriSettings(userId: String?): Flow<GlobalHijriSettings> = flow {
        val path = "app_settings/hijri_global"
        emitAll(
            db.collection("app_settings").document("hijri_global")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        GlobalHijriSettings(
                            globalOffset = (snapshot.getLong("globalOffset") ?: 0L).coerceIn(-3L, 3L),
                            updatedAt = snapshot.getTimestamp(
                                "updatedAt",
                                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                            )
                        )
                    } else {
                        GlobalHijriSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeGlobalNotificationSettings(userId: String?): Flow<GlobalNotificationSettings> = flow {
        val path = "app_settings/notifications_global"
        emitAll(
            db.collection("app_settings").document("notifications_global")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        GlobalNotificationSettings(
                            notificationsEnabled = snapshot.getBoolean("notificationsEnabled") ?: true,
                            fajrAllowed = snapshot.getBoolean("fajrAllowed") ?: true,
                            zuhrAllowed = snapshot.getBoolean("zuhrAllowed") ?: true,
                            asrAllowed = snapshot.getBoolean("asrAllowed") ?: true,
                            maghribAllowed = snapshot.getBoolean("maghribAllowed") ?: true,
                            ishaAllowed = snapshot.getBoolean("ishaAllowed") ?: true,
                            updatedAt = snapshot.getTimestamp(
                                "updatedAt",
                                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                            )
                        )
                    } else {
                        GlobalNotificationSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeBrandingSettings(userId: String?): Flow<BrandingSettings> = flow {
        val path = "app_settings/branding"
        emitAll(
            db.collection("app_settings").document("branding")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(
                            BrandingSettings::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        ) ?: BrandingSettings()
                    } else {
                        BrandingSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeAppUpdateSettings(userId: String?): Flow<AppUpdateSettings> = flow {
        val path = "app_settings/app_update"
        emitAll(
            db.collection("app_settings").document("app_update")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        val rawLatest = snapshot.get("latestVersionCode")
                        val parsedLatest = when (rawLatest) {
                            is Number -> rawLatest.toInt()
                            is String -> rawLatest.toIntOrNull() ?: 1
                            else -> 1
                        }.coerceIn(1, 100000)

                        val rawMin = snapshot.get("minSupportedVersionCode")
                        val parsedMin = when (rawMin) {
                            is Number -> rawMin.toInt()
                            is String -> rawMin.toIntOrNull() ?: 1
                            else -> 1
                        }.coerceIn(1, 100000)

                        AppUpdateSettings(
                            updateEnabled = snapshot.getBoolean("updateEnabled") ?: false,
                            latestVersionCode = parsedLatest,
                            latestVersionName = snapshot.getString("latestVersionName"),
                            minSupportedVersionCode = parsedMin,
                            forceUpdate = snapshot.getBoolean("forceUpdate") ?: false,
                            updateTitle = snapshot.getString("updateTitle"),
                            updateMessage = snapshot.getString("updateMessage"),
                            updateNotesEn = snapshot.getString("updateNotesEn"),
                            updateNotesUr = snapshot.getString("updateNotesUr"),
                            updateUrl = snapshot.getString("updateUrl"),
                            updatedAt = snapshot.getTimestamp(
                                "updatedAt",
                                DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                            )
                        )
                    } else {
                        AppUpdateSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    // --- System Notifications (Announcements / Community Alerts; public read-only) ---
    fun observeSystemNotifications(userId: String?): Flow<List<SystemNotification>> = flow {
        val path = "system_notifications"
        emitAll(
            db.collection("system_notifications")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        SystemNotification::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Live Advertising Banners (public read-only when active == true) ---
    fun observeActiveBanners(userId: String?): Flow<List<LiveBanner>> = flow {
        val path = "banners"
        emitAll(
            db.collection("banners")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        LiveBanner::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedWith(
                        compareByDescending<LiveBanner> { it.priority }
                            .thenByDescending { it.createdAt?.seconds ?: 0L }
                    )
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Home Page Custom Sections (Super Admin CRUD; public read when active == true) ---
    fun observeHomeSections(userId: String?): Flow<List<HomeSection>> = observeInfoSections("home_sections", userId)

    // --- About Us Sections (Super Admin CRUD; public read when active == true) ---
    fun observeAboutSections(userId: String?): Flow<List<HomeSection>> = observeInfoSections("about_sections", userId)

    // --- Terms & Conditions Sections (Super Admin CRUD; public read when active == true) ---
    fun observeTermsSections(userId: String?): Flow<List<HomeSection>> = observeInfoSections("terms_sections", userId)

    private fun observeInfoSections(collectionPath: String, userId: String?): Flow<List<HomeSection>> = flow {
        emitAll(
            db.collection(collectionPath)
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        HomeSection::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.order }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, collectionPath, userId)
                    throw error
                }
        )
    }

    // --- Islamic Library: Quran Arabic/Translation & Masnoon Duain (Google Drive) ---
    fun observeIslamicLibrary(userId: String?): Flow<List<IslamicLibraryItem>> = flow {
        val path = "islamic_library"
        emitAll(
            db.collection("islamic_library")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        IslamicLibraryItem::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedWith(
                        compareByDescending<IslamicLibraryItem> { it.isDefault }
                            .thenBy { it.order }
                    )
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeQuranSource(userId: String?): Flow<QuranSourceSettings> = flow {
        val path = "app_settings/quran_source"
        emitAll(
            db.collection("app_settings").document("quran_source")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(
                            QuranSourceSettings::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        ) ?: QuranSourceSettings()
                    } else {
                        QuranSourceSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeCustomSurahs(userId: String?): Flow<List<QuranSurahRecord>> = flow {
        val path = "quran_surahs"
        emitAll(
            db.collection("quran_surahs")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        QuranSurahRecord::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.number }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- Super Admin Dynamic Feature Toggles & Custom Pages ---
    fun observeFeatureControls(userId: String?): Flow<FeatureControlsSettings> = flow {
        val path = "app_settings/feature_controls"
        emitAll(
            db.collection("app_settings").document("feature_controls")
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(
                            FeatureControlsSettings::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        ) ?: FeatureControlsSettings()
                    } else {
                        FeatureControlsSettings()
                    }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeCustomPages(userId: String?): Flow<List<CustomPage>> = flow {
        val path = "custom_pages"
        emitAll(
            db.collection("custom_pages")
                .whereEqualTo("active", true)
                .whereEqualTo("requiresAdminControl", false)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        CustomPage::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.order }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    // --- WhatsApp-Style Communities (Public active read; role-enforced writes) ---
    fun observeCommunities(userId: String?): Flow<List<Community>> = flow {
        val path = "communities"
        emitAll(
            db.collection("communities")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        Community::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeCommunityGroups(userId: String?): Flow<List<CommunityGroup>> = flow {
        val path = "community_groups"
        emitAll(
            db.collection("community_groups")
                .whereEqualTo("active", true)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        CommunityGroup::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedWith(
                        compareBy<CommunityGroup> { if (it.groupType == "announcement") 0 else 1 }
                            .thenByDescending { it.lastMessageAt?.seconds ?: it.createdAt?.seconds ?: 0L }
                    )
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeCommunityMessages(groupId: String, userId: String?): Flow<List<CommunityMessage>> = flow {
        val path = "community_messages"
        emitAll(
            db.collection("community_messages")
                .whereEqualTo("groupId", groupId)
                .whereEqualTo("deleted", false)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        CommunityMessage::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedBy { it.createdAt?.seconds ?: Long.MAX_VALUE }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    suspend fun sendCommunityMessage(
        community: Community,
        group: CommunityGroup,
        senderName: String,
        senderPhotoUrl: String?,
        text: String,
        imageUrl: String?
    ): Result<Unit> {
        val path = "community_messages"
        return try {
            val uid = requireUserId()
            val cleanText = text.trim().take(2000)
            val cleanImage = imageUrl?.trim()?.takeIf {
                (it.startsWith("https://") && it.length <= 2000) ||
                    (it.startsWith("data:image/") && it.length <= 280_000)
            }
            require(cleanText.isNotEmpty() || cleanImage != null) { "Message cannot be empty." }

            val user = auth.currentUser
            val isBootstrappedSuperAdmin = user != null &&
                user.email?.lowercase(Locale.ROOT) == "ghousiyaonlineofficial@gmail.com" &&
                user.isEmailVerified
            val hasSuperAdminClaim = if (!isBootstrappedSuperAdmin && user != null) {
                runCatching {
                    user.getIdToken(false).await().claims["role"] == "super_admin"
                }.getOrDefault(false)
            } else false
            val isSuperAdmin = isBootstrappedSuperAdmin || hasSuperAdminClaim
            val isAdmin = uid in community.adminUids || uid in group.adminUids
            val senderRole = when {
                isSuperAdmin -> "super_admin"
                isAdmin -> "community_admin"
                else -> "member"
            }
            val safeName = senderName.trim().ifBlank { "Community Member" }.take(80)
            val safePhoto = senderPhotoUrl?.trim()?.takeIf {
                (it.startsWith("https://") && it.length <= 2000) ||
                    (it.startsWith("data:image/") && it.length <= 280_000)
            }

            val payload = mutableMapOf<String, Any?>(
                "communityId" to community.id,
                "groupId" to group.id,
                "senderUid" to uid,
                "senderName" to safeName,
                "senderPhotoUrl" to safePhoto,
                "senderRole" to senderRole,
                "text" to cleanText,
                "imageUrl" to cleanImage,
                "pinned" to false,
                "deleted" to false,
                "createdAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }

            db.collection("community_messages").add(payload).await()

            val preview = cleanText.ifBlank { "Photo attachment" }.take(180)
            db.collection("community_groups").document(group.id).update(
                mapOf(
                    "lastMessageText" to preview,
                    "lastMessageSender" to safeName,
                    "lastMessageAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun toggleCommunityMessagePinned(messageId: String, newPinned: Boolean): Result<Unit> {
        val path = "community_messages/$messageId"
        return try {
            requireUserId()
            db.collection("community_messages").document(messageId)
                .update("pinned", newPinned)
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteCommunityMessage(messageId: String): Result<Unit> {
        val path = "community_messages/$messageId"
        return try {
            requireUserId()
            db.collection("community_messages").document(messageId)
                .update("deleted", true)
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun setGroupAdminsOnly(groupId: String, adminsOnly: Boolean): Result<Unit> {
        val path = "community_groups/$groupId"
        return try {
            requireUserId()
            db.collection("community_groups").document(groupId).update(
                mapOf(
                    "adminsOnly" to adminsOnly,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun createCommunityGroup(
        community: Community,
        name: String,
        description: String?,
        groupType: String
    ): Result<Unit> {
        val path = "community_groups"
        return try {
            val uid = requireUserId()
            val user = auth.currentUser
            val isBootstrappedSuperAdmin = user != null &&
                user.email?.lowercase(Locale.ROOT) == "ghousiyaonlineofficial@gmail.com" &&
                user.isEmailVerified
            val hasSuperAdminClaim = if (!isBootstrappedSuperAdmin && user != null) {
                runCatching {
                    user.getIdToken(false).await().claims["role"] == "super_admin"
                }.getOrDefault(false)
            } else false
            val isSuperAdmin = isBootstrappedSuperAdmin || hasSuperAdminClaim
            require(isSuperAdmin || uid in community.adminUids) { "Only Community Admins can create groups." }
            val cleanName = name.trim().take(80)
            require(cleanName.length >= 2) { "Group name must be at least 2 characters." }
            val safeType = if (groupType == "announcement") "announcement" else "chat"
            val payload = mutableMapOf<String, Any?>(
                "communityId" to community.id,
                "name" to cleanName,
                "description" to description?.trim()?.takeIf { it.isNotBlank() }?.take(240),
                "groupType" to safeType,
                "adminUids" to community.adminUids,
                "adminsOnly" to (safeType == "announcement"),
                "active" to true,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            db.collection("community_groups").add(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    private fun logStreamErrorIfActive(
        error: Throwable,
        operationType: OperationType,
        path: String,
        expectedUid: String?
    ) {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) return
        val exceptionToLog = firestoreError ?: (error as? Exception)
        if (exceptionToLog != null && expectedUid != null && auth.currentUser?.uid == expectedUid) {
            handleFirestoreError(exceptionToLog, operationType, path)
        }
    }

    suspend fun trackAppAnalytics(
        isNewInstall: Boolean = false,
        incrementOpen: Boolean = false,
        featureKey: String? = null
    ): Boolean {
        return try {
            val allowedFeatures = setOf(
                "masjidViews",
                "quranViews",
                "communityViews",
                "directionsClicks",
                "apkDownloads",
                "playStoreClicks"
            )
            val validFeature = featureKey?.takeIf { it in allowedFeatures }
            if (!isNewInstall && !incrementOpen && validFeature == null) return true

            val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val summaryUpdates = mutableMapOf<String, Any>(
                "updatedAt" to FieldValue.serverTimestamp()
            )
            val dailyUpdates = mutableMapOf<String, Any>(
                "date" to dateStr,
                "updatedAt" to FieldValue.serverTimestamp()
            )

            if (isNewInstall) {
                summaryUpdates["androidInstalls"] = FieldValue.increment(1L)
                dailyUpdates["androidInstalls"] = FieldValue.increment(1L)
            }
            if (incrementOpen) {
                summaryUpdates["androidAppOpens"] = FieldValue.increment(1L)
                dailyUpdates["androidAppOpens"] = FieldValue.increment(1L)
            }
            if (validFeature != null) {
                summaryUpdates[validFeature] = FieldValue.increment(1L)
                dailyUpdates[validFeature] = FieldValue.increment(1L)
            }

            db.collection("platform_analytics").document("summary")
                .set(summaryUpdates, SetOptions.merge())
                .await()
            db.collection("platform_analytics").document("daily_$dateStr")
                .set(dailyUpdates, SetOptions.merge())
                .await()
            true
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            false
        }
    }
}
