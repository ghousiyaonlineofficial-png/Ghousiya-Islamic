package com.example.ui

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.example.data.AreaItem
import com.example.data.GhousiyaRepository
import com.example.data.GlobalHijriSettings
import com.example.data.GlobalNotificationSettings
import com.example.data.LocalUserPrefs
import com.example.data.Masjid
import com.example.data.MasjidSubmission
import com.example.data.QuranParaInfo
import com.example.data.QuranRepository
import com.example.data.QuranSurah
import com.example.data.RamadanCalendar
import com.example.data.SystemNotification
import com.example.data.TimingRequest
import com.example.data.UiState
import com.example.data.UserPreferencesDataStore
import com.example.data.UserProfile
import com.example.notifications.CommunityNotificationWorker
import com.example.notifications.PrayerNotificationScheduler
import com.example.notifications.PushNotificationHelper
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.concurrent.TimeUnit

class GhousiyaViewModel(
    private val repository: GhousiyaRepository,
    private val prefsStore: UserPreferencesDataStore,
    private val quranRepository: QuranRepository,
    private val currentUserId: String,
    private val appContext: Context
) : ViewModel() {

    val localPrefs: StateFlow<LocalUserPrefs> = prefsStore.prefsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = LocalUserPrefs()
        )

    val userProfile: StateFlow<UiState<UserProfile?>> =
        repository.observeUserProfile(currentUserId)
            .toUiStateFlow("Failed to load profile")

    val areas: StateFlow<UiState<List<AreaItem>>> =
        repository.observeAreas(currentUserId)
            .toUiStateFlow("Failed to load areas")

    val approvedMasjids: StateFlow<UiState<List<Masjid>>> =
        repository.observeApprovedMasjids(currentUserId)
            .toUiStateFlow("Failed to load approved masjids")

    val myMasjidSubmissions: StateFlow<UiState<List<MasjidSubmission>>> =
        repository.observeMyMasjidSubmissions(currentUserId)
            .toUiStateFlow("Failed to load masjid submissions")

    val myTimingRequests: StateFlow<UiState<List<TimingRequest>>> =
        repository.observeMyTimingRequests(currentUserId)
            .toUiStateFlow("Failed to load timing requests")

    val ramadanCalendars: StateFlow<UiState<List<RamadanCalendar>>> =
        repository.observeRamadanCalendars(currentUserId)
            .toUiStateFlow("Failed to load Ramadan calendars")

    val globalHijriSettings: StateFlow<GlobalHijriSettings> =
        repository.observeGlobalHijriSettings(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(GlobalHijriSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = GlobalHijriSettings()
            )

    val globalNotificationSettings: StateFlow<GlobalNotificationSettings> =
        repository.observeGlobalNotificationSettings(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(GlobalNotificationSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = GlobalNotificationSettings()
            )

    val systemNotifications: StateFlow<UiState<List<SystemNotification>>> =
        repository.observeSystemNotifications(currentUserId)
            .toUiStateFlow("Failed to load announcements")

    val unreadAnnouncementCount: StateFlow<Int> =
        combine(systemNotifications, userProfile, localPrefs) { notifsState, profileState, prefs ->
            if (notifsState is UiState.Success) {
                val p = (profileState as? UiState.Success)?.data
                val userArea = p?.areaId
                notifsState.data.count { n ->
                    val matches = n.audience == "all" ||
                        (n.audience == "area" && !n.areaId.isNullOrBlank() && n.areaId == userArea)
                    val epochSec = n.createdAt?.seconds ?: 0L
                    matches && epochSec > prefs.lastSeenNotificationSec
                }
            } else 0
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = 0
        )

    private val _surahs = MutableStateFlow<List<QuranSurah>>(emptyList())
    val surahs: StateFlow<List<QuranSurah>> = _surahs.asStateFlow()

    private val _paras = MutableStateFlow<List<QuranParaInfo>>(emptyList())
    val paras: StateFlow<List<QuranParaInfo>> = _paras.asStateFlow()

    private val _quranLoading = MutableStateFlow(true)
    val quranLoading: StateFlow<Boolean> = _quranLoading.asStateFlow()

    init {
        // Enqueue background sync worker (WorkManager) for periodic community announcements
        runCatching {
            val workReq = PeriodicWorkRequestBuilder<CommunityNotificationWorker>(15, TimeUnit.MINUTES).build()
            WorkManager.getInstance(appContext).enqueueUniquePeriodicWork(
                "ghousiya_community_sync",
                ExistingPeriodicWorkPolicy.KEEP,
                workReq
            )
        }

        // Subscribe to FCM topic for global announcements safely
        runCatching {
            FirebaseMessaging.getInstance().subscribeToTopic("all_users")
        }

        viewModelScope.launch {
            globalNotificationSettings.collect { global ->
                prefsStore.syncGlobalNotificationFlags(global)
                PrayerNotificationScheduler.rescheduleAll(appContext, prefsStore.getSnapshot())
            }
        }

        viewModelScope.launch {
            approvedMasjids.collect { state ->
                if (state is UiState.Success) {
                    val prefs = prefsStore.getSnapshot()
                    if (prefs.selectedMasjidId.isNotBlank()) {
                        val updated = state.data.firstOrNull { it.id == prefs.selectedMasjidId }
                        if (updated != null &&
                            (updated.fajr != prefs.fajrTime ||
                                updated.zuhr != prefs.zuhrTime ||
                                updated.asr != prefs.asrTime ||
                                updated.maghrib != prefs.maghribTime ||
                                updated.isha != prefs.ishaTime)
                        ) {
                            prefsStore.saveSelectedApprovedMasjid(updated)
                            PrayerNotificationScheduler.rescheduleAll(appContext, prefsStore.getSnapshot())
                        }
                    }
                }
            }
        }

        // Auto-notify in tray if newer announcement arrives while app is running
        viewModelScope.launch {
            combine(systemNotifications, userProfile, localPrefs) { notifs, prof, prefs ->
                Triple(notifs, prof, prefs)
            }.collect { (notifsState, profileState, prefs) ->
                if (notifsState is UiState.Success && prefs.announcementsEnabled && prefs.globalNotifAllowed) {
                    val userArea = (profileState as? UiState.Success)?.data?.areaId
                    val newest = notifsState.data.firstOrNull { n ->
                        n.audience == "all" || (n.audience == "area" && !n.areaId.isNullOrBlank() && n.areaId == userArea)
                    }
                    if (newest != null) {
                        val epochSec = newest.createdAt?.seconds ?: (System.currentTimeMillis() / 1000L)
                        if (epochSec > prefs.lastSeenNotificationSec && newest.id != prefs.lastPushedNotificationId) {
                            PushNotificationHelper.showAnnouncementNotification(
                                context = appContext,
                                id = newest.id,
                                title = newest.title,
                                body = newest.body,
                                category = newest.category,
                                imageUrl = newest.imageUrl,
                                areaName = newest.areaName
                            )
                            prefsStore.setLastPushedNotification(newest.id, epochSec)
                        }
                    }
                }
            }
        }

        // Subscribe to area FCM topic when user profile area changes
        viewModelScope.launch {
            userProfile.collect { state ->
                if (state is UiState.Success) {
                    val areaId = state.data?.areaId
                    if (!areaId.isNullOrBlank()) {
                        runCatching {
                            val cleanTopic = "area_${areaId.replace(Regex("[^a-zA-Z0-9-_.~%]"), "_")}"
                            FirebaseMessaging.getInstance().subscribeToTopic(cleanTopic)
                        }
                    }
                }
            }
        }
    }

    fun ensureProfile(user: FirebaseUser) {
        viewModelScope.launch {
            val lang = prefsStore.getSnapshot().language
            repository.ensureUserProfile(
                displayName = user.displayName ?: "Community Member",
                email = user.email,
                language = lang,
                photoUrl = user.photoUrl?.toString()
            )
        }
    }

    fun loadQuranIfNeeded() {
        if (_surahs.value.isNotEmpty()) return
        viewModelScope.launch {
            _quranLoading.value = true
            try {
                _surahs.value = quranRepository.getAllSurahs()
                _paras.value = quranRepository.getParaIndex()
            } finally {
                _quranLoading.value = false
            }
        }
    }

    fun setLanguage(lang: String) {
        viewModelScope.launch {
            prefsStore.setLanguage(lang)
            repository.updatePreferredLanguage(lang)
        }
    }

    fun incrementTasbeeh() {
        viewModelScope.launch {
            val current = prefsStore.getSnapshot().tasbeehCount
            prefsStore.setTasbeehCount(current + 1)
        }
    }

    fun resetTasbeeh() {
        viewModelScope.launch {
            prefsStore.setTasbeehCount(0)
        }
    }

    fun setPersonalHijriOffset(offset: Int) {
        viewModelScope.launch {
            prefsStore.setPersonalHijriOffset(offset)
        }
    }

    fun selectMasjidForNotifications(masjid: Masjid) {
        viewModelScope.launch {
            prefsStore.saveSelectedApprovedMasjid(masjid)
            PrayerNotificationScheduler.rescheduleAll(appContext, prefsStore.getSnapshot())
        }
    }

    fun setPrayerNotification(prayer: String, enabled: Boolean) {
        viewModelScope.launch {
            prefsStore.setPrayerNotifEnabled(prayer, enabled)
            PrayerNotificationScheduler.rescheduleAll(appContext, prefsStore.getSnapshot())
        }
    }

    fun setAnnouncementsEnabled(enabled: Boolean) {
        viewModelScope.launch {
            prefsStore.setAnnouncementsEnabled(enabled)
        }
    }

    fun markAllAnnouncementsRead() {
        viewModelScope.launch {
            val nowSec = System.currentTimeMillis() / 1000L
            prefsStore.markAnnouncementsSeen(nowSec)
        }
    }

    fun sendTestPushAlert(isUrdu: Boolean) {
        viewModelScope.launch {
            PushNotificationHelper.showTestPushNotification(appContext, isUrdu)
        }
    }

    fun saveQuranBookmark(surah: Int, ayah: Int) {
        viewModelScope.launch {
            prefsStore.setLastReadQuran(surah, ayah)
        }
    }

    fun setQuranFontSize(sizeSp: Int) {
        viewModelScope.launch {
            prefsStore.setQuranFontSize(sizeSp)
        }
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
    ): Result<String> = repository.submitNewMasjid(
        name = name,
        areaId = areaId,
        areaName = areaName,
        address = address,
        latitude = latitude,
        longitude = longitude,
        fajr = fajr,
        zuhr = zuhr,
        asr = asr,
        maghrib = maghrib,
        isha = isha,
        jummah = jummah,
        photoUrl = photoUrl
    )

    suspend fun submitTimingRequest(
        masjid: Masjid,
        fajr: String,
        zuhr: String,
        asr: String,
        maghrib: String,
        isha: String,
        jummah: String?
    ): Result<String> = repository.submitTimingRequest(
        masjid = masjid,
        fajr = fajr,
        zuhr = zuhr,
        asr = asr,
        maghrib = maghrib,
        isha = isha,
        jummah = jummah
    )

    suspend fun updateProfile(
        displayName: String,
        phone: String?,
        areaId: String?,
        areaName: String?,
        language: String,
        photoUrl: String? = null,
        updatePhoto: Boolean = false
    ): Result<Unit> {
        prefsStore.setLanguage(language)
        return repository.updateUserProfile(displayName, phone, areaId, areaName, language, photoUrl, updatePhoto)
    }

    private fun <T> Flow<T>.toUiStateFlow(fallbackMessage: String): StateFlow<UiState<T>> =
        this.map<T, UiState<T>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = findFirestoreException(error)
                if (firestoreError == null && error is CancellationException) throw error
                val root = firestoreError ?: error
                emit(UiState.Error(root.message ?: fallbackMessage))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = UiState.Loading
            )

    private fun findFirestoreException(error: Throwable): FirebaseFirestoreException? =
        generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
}
