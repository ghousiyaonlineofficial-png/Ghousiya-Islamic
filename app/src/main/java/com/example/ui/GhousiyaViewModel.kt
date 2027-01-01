package com.example.ui

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.example.BuildConfig
import com.example.data.AppUpdateSettings
import com.example.data.AreaItem
import com.example.data.BrandingSettings
import com.example.data.Community
import com.example.data.CommunityGroup
import com.example.data.CommunityMessage
import com.example.data.CustomPage
import com.example.data.DefaultPrayerSchedule
import com.example.data.FeatureControlsSettings
import com.example.data.GhousiyaRepository
import com.example.data.GlobalHijriSettings
import com.example.data.GlobalNotificationSettings
import com.example.data.HomeSection
import com.example.data.IslamicLibraryItem
import com.example.data.LiveBanner
import com.example.data.LocalUserPrefs
import com.example.data.Masjid
import com.example.data.MasjidSubmission
import com.example.data.QuranParaInfo
import com.example.data.QuranRepository
import com.example.data.QuranSourceSettings
import com.example.data.QuranSurah
import com.example.data.QuranSurahRecord
import com.example.data.RamadanCalendar
import com.example.data.SystemNotification
import com.example.data.TasbeehZikrItem
import com.example.data.TimingRequest
import com.example.data.UiState
import com.example.data.UserPreferencesDataStore
import com.example.data.UserProfile
import com.example.notifications.AlertSoundHelper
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
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.util.concurrent.TimeUnit

class GhousiyaViewModel(
    private val repository: GhousiyaRepository,
    private val prefsStore: UserPreferencesDataStore,
    private val quranRepository: QuranRepository,
    private val currentUserId: String?,
    private val appContext: Context
) : ViewModel() {

    val localPrefs: StateFlow<LocalUserPrefs> = prefsStore.prefsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = LocalUserPrefs()
        )

    val userProfile: StateFlow<UiState<UserProfile?>> =
        if (currentUserId.isNullOrBlank()) {
            MutableStateFlow(UiState.Success(null))
        } else {
            repository.observeUserProfile(currentUserId)
                .toUiStateFlow("Failed to load profile")
        }

    val areas: StateFlow<UiState<List<AreaItem>>> =
        repository.observeAreas(currentUserId)
            .toUiStateFlow("Failed to load areas")

    val approvedMasjids: StateFlow<UiState<List<Masjid>>> =
        repository.observeApprovedMasjids(currentUserId)
            .toUiStateFlow("Failed to load approved masjids")

    val myMasjidSubmissions: StateFlow<UiState<List<MasjidSubmission>>> =
        if (currentUserId.isNullOrBlank()) {
            flowOf(emptyList<MasjidSubmission>()).toUiStateFlow("Failed to load masjid submissions")
        } else {
            repository.observeMyMasjidSubmissions(currentUserId)
                .toUiStateFlow("Failed to load masjid submissions")
        }

    val myTimingRequests: StateFlow<UiState<List<TimingRequest>>> =
        if (currentUserId.isNullOrBlank()) {
            flowOf(emptyList<TimingRequest>()).toUiStateFlow("Failed to load timing requests")
        } else {
            repository.observeMyTimingRequests(currentUserId)
                .toUiStateFlow("Failed to load timing requests")
        }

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

    val brandingSettings: StateFlow<BrandingSettings> =
        repository.observeBrandingSettings(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(BrandingSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = BrandingSettings()
            )

    val appUpdateSettings: StateFlow<AppUpdateSettings> =
        repository.observeAppUpdateSettings(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(AppUpdateSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = AppUpdateSettings()
            )

    private val _sessionDismissedUpdateVersion = MutableStateFlow(0)
    private val _forceReopenUpdatePrompt = MutableStateFlow(false)
    val dismissedUpdateVersionCode: StateFlow<Int> = combine(
        localPrefs,
        _sessionDismissedUpdateVersion,
        _forceReopenUpdatePrompt
    ) { prefs, sessionDismissed, forced ->
        if (forced) 0 else maxOf(prefs.dismissedUpdateVersionCode, sessionDismissed)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000L),
        initialValue = Int.MAX_VALUE
    )

    fun dismissUpdatePrompt(versionCode: Int) {
        _forceReopenUpdatePrompt.value = false
        _sessionDismissedUpdateVersion.value = maxOf(_sessionDismissedUpdateVersion.value, versionCode)
        viewModelScope.launch {
            prefsStore.setDismissedUpdateVersion(versionCode)
        }
    }

    fun reopenUpdatePrompt() {
        _sessionDismissedUpdateVersion.value = 0
        _forceReopenUpdatePrompt.value = true
    }

    val systemNotifications: StateFlow<UiState<List<SystemNotification>>> =
        repository.observeSystemNotifications(currentUserId)
            .toUiStateFlow("Failed to load announcements")

    val liveBanners: StateFlow<List<LiveBanner>> =
        repository.observeActiveBanners(currentUserId)
            .map { list ->
                list.filter { it.target == "all" || it.target == "users" }
            }
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val homeSections: StateFlow<List<HomeSection>> =
        repository.observeHomeSections(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val aboutSections: StateFlow<List<HomeSection>> =
        repository.observeAboutSections(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val termsSections: StateFlow<List<HomeSection>> =
        repository.observeTermsSections(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val islamicLibrary: StateFlow<List<IslamicLibraryItem>> =
        repository.observeIslamicLibrary(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val featureControls: StateFlow<FeatureControlsSettings> =
        repository.observeFeatureControls(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(FeatureControlsSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = FeatureControlsSettings()
            )

    val customPages: StateFlow<List<CustomPage>> =
        repository.observeCustomPages(currentUserId)
            .map { pages ->
                pages.filter { it.active && (it.target == "all" || it.target == "users" || it.target == "android") }
            }
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val defaultPrayerSchedules: StateFlow<List<DefaultPrayerSchedule>> =
        repository.observeDefaultPrayerSchedules(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val tasbeehZikrs: StateFlow<List<TasbeehZikrItem>> =
        repository.observeTasbeehZikrs(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    val communities: StateFlow<UiState<List<Community>>> =
        repository.observeCommunities(currentUserId)
            .toUiStateFlow("Failed to load communities")

    val communityGroups: StateFlow<UiState<List<CommunityGroup>>> =
        repository.observeCommunityGroups(currentUserId)
            .toUiStateFlow("Failed to load community groups")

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

    val quranSource: StateFlow<QuranSourceSettings> =
        repository.observeQuranSource(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(QuranSourceSettings())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = QuranSourceSettings()
            )

    val customSurahs: StateFlow<List<QuranSurahRecord>> =
        repository.observeCustomSurahs(currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = emptyList()
            )

    private val _surahs = MutableStateFlow<List<QuranSurah>>(emptyList())
    val surahs: StateFlow<List<QuranSurah>> = _surahs.asStateFlow()

    private val _paras = MutableStateFlow<List<QuranParaInfo>>(emptyList())
    val paras: StateFlow<List<QuranParaInfo>> = _paras.asStateFlow()

    private val _quranLoading = MutableStateFlow(true)
    val quranLoading: StateFlow<Boolean> = _quranLoading.asStateFlow()

    private var lastLoadedQuranKey: String? = null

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
            brandingSettings.collect { branding ->
                val resolvedTheme = branding.androidThemeId?.takeIf { it.isNotBlank() }
                    ?: branding.themeTemplateId?.takeIf { it.isNotBlank() }
                if (!resolvedTheme.isNullOrBlank()) {
                    prefsStore.setSuperAdminThemeId(resolvedTheme)
                }
                val logo = branding.resolvedMobileIconUrl().orEmpty()
                prefsStore.setCachedBrandLogoUrl(logo)
                val authBg = branding.resolvedAuthBackgroundUrl().orEmpty()
                prefsStore.setCachedAuthBackgroundUrl(authBg)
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

        // Keep Home Screen Widgets synced with global Hijri offset and current user preferences
        viewModelScope.launch {
            globalHijriSettings.collect { settings ->
                try {
                    val prefs = prefsStore.getSnapshot()
                    com.example.widgets.WidgetDataHelper.saveHijriOffsets(
                        appContext,
                        settings.globalOffset.toInt(),
                        prefs.personalHijriOffset
                    )
                    com.example.widgets.GhousiyaPrayerWidgetProvider.updateAllWidgets(appContext)
                    com.example.widgets.GhousiyaCalendarWidgetProvider.updateAllWidgets(appContext)
                } catch (_: Exception) {}
            }
        }

        viewModelScope.launch {
            combine(localPrefs, defaultPrayerSchedules) { prefs, defaults ->
                prefs to defaults
            }.collect { (prefs, defaults) ->
                try {
                    val activeDefault = defaults.firstOrNull { it.active && it.isDefault }
                        ?: defaults.firstOrNull { it.active }
                    val isUrdu = prefs.language == "ur"
                    if (prefs.selectedMasjidName.isNotBlank()) {
                        com.example.widgets.WidgetDataHelper.savePrayerTimings(
                            context = appContext,
                            masjidName = prefs.selectedMasjidName,
                            masjidAddress = prefs.selectedMasjidAddress,
                            fajr = prefs.fajrTime,
                            zuhr = prefs.zuhrTime,
                            asr = prefs.asrTime,
                            maghrib = prefs.maghribTime,
                            isha = prefs.ishaTime
                        )
                    } else if (activeDefault != null) {
                        com.example.widgets.WidgetDataHelper.savePrayerTimings(
                            context = appContext,
                            masjidName = activeDefault.localizedTitle(isUrdu),
                            masjidAddress = if (isUrdu) "ڈیفالٹ اوقاتِ نماز" else "Default Prayer Schedule",
                            fajr = activeDefault.fajr,
                            zuhr = activeDefault.zuhr,
                            asr = activeDefault.asr,
                            maghrib = activeDefault.maghrib,
                            isha = activeDefault.isha
                        )
                    }
                    com.example.widgets.WidgetDataHelper.saveLanguage(appContext, prefs.language)
                    com.example.widgets.GhousiyaPrayerWidgetProvider.updateAllWidgets(appContext)
                    com.example.widgets.GhousiyaCalendarWidgetProvider.updateAllWidgets(appContext)
                } catch (_: Exception) {}
            }
        }

        // Auto-notify in tray when Super Admin publishes a newer App Update
        viewModelScope.launch {
            combine(appUpdateSettings, localPrefs) { upd, prefs ->
                upd to prefs
            }.collect { (upd, prefs) ->
                if (upd.updateEnabled &&
                    upd.latestVersionCode > BuildConfig.VERSION_CODE &&
                    upd.latestVersionCode > prefs.lastNotifiedUpdateVersionCode
                ) {
                    val vName = upd.latestVersionName?.takeIf { it.isNotBlank() } ?: "${upd.latestVersionCode}.0"
                    PushNotificationHelper.showAppUpdateNotification(
                        context = appContext,
                        versionCode = upd.latestVersionCode,
                        versionName = vName,
                        title = upd.updateTitle,
                        message = upd.updateMessage,
                        isUrdu = prefs.language == "ur"
                    )
                    prefsStore.setLastNotifiedUpdateVersion(upd.latestVersionCode)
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

        // Auto-ring and notify when a newer community message arrives in any active group
        viewModelScope.launch {
            var baselineCaptured = false
            combine(communities, communityGroups, userProfile, localPrefs) { commState, groupsState, profState, prefs ->
                listOf(commState, groupsState, profState, prefs)
            }.collect { values ->
                @Suppress("UNCHECKED_CAST")
                val commState = values[0] as UiState<List<Community>>
                @Suppress("UNCHECKED_CAST")
                val groupsState = values[1] as UiState<List<CommunityGroup>>
                @Suppress("UNCHECKED_CAST")
                val profileState = values[2] as UiState<UserProfile?>
                val prefs = values[3] as LocalUserPrefs
                if (groupsState is UiState.Success) {
                    val activeCommunityIds = (commState as? UiState.Success)?.data?.map { it.id }?.toSet().orEmpty()
                    val latestGroup = groupsState.data
                        .filter { it.communityId in activeCommunityIds && it.lastMessageAt != null && !it.lastMessageText.isNullOrBlank() }
                        .maxByOrNull { it.lastMessageAt?.seconds ?: 0L }

                    val latestSec = latestGroup?.lastMessageAt?.seconds ?: 0L
                    if (!baselineCaptured) {
                        baselineCaptured = true
                        if (latestGroup != null && latestSec > prefs.lastSeenCommunityMsgSec) {
                            prefsStore.setLastPushedCommunityMessage("${latestGroup.id}_$latestSec", latestSec)
                        }
                        return@collect
                    }

                    if (latestGroup != null && prefs.communityMsgNotifEnabled && prefs.globalNotifAllowed) {
                        val msgKey = "${latestGroup.id}_$latestSec"
                        val myName = (profileState as? UiState.Success)?.data?.displayName
                            ?: runCatching {
                                com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.displayName
                            }.getOrNull()
                            ?: ""
                        val fromSelf = myName.isNotBlank() &&
                            latestGroup.lastMessageSender.equals(myName, ignoreCase = true)

                        if (!fromSelf && latestSec > prefs.lastSeenCommunityMsgSec && msgKey != prefs.lastPushedCommunityMsgKey) {
                            PushNotificationHelper.showCommunityMessageNotification(
                                context = appContext,
                                id = msgKey,
                                groupName = latestGroup.name,
                                senderName = latestGroup.lastMessageSender?.takeIf { it.isNotBlank() } ?: "Member",
                                text = latestGroup.lastMessageText.orEmpty()
                            )
                            prefsStore.setLastPushedCommunityMessage(msgKey, latestSec)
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
            val fcmToken = runCatching {
                com.google.firebase.messaging.FirebaseMessaging.getInstance().token.await()
            }.getOrNull()
            repository.ensureUserProfile(
                displayName = user.displayName ?: "Community Member",
                email = user.email,
                language = lang,
                photoUrl = user.photoUrl?.toString(),
                fcmToken = fcmToken
            )
        }
    }

    fun loadQuranIfNeeded(forceSource: QuranSourceSettings? = null) {
        val source = forceSource ?: quranSource.value
        val remoteUrl = source.surahsJsonUrl?.trim()?.takeIf { it.startsWith("https://") }
        val key = "${remoteUrl ?: "bundled"}|${source.checksumSha256 ?: ""}"
        if (_surahs.value.isNotEmpty() && lastLoadedQuranKey == key) return
        viewModelScope.launch {
            _quranLoading.value = true
            try {
                _surahs.value = quranRepository.getAllSurahs(remoteUrl, source.checksumSha256)
                _paras.value = quranRepository.getParaIndex()
                lastLoadedQuranKey = key
            } finally {
                _quranLoading.value = false
            }
        }
    }

    fun setLanguage(lang: String) {
        viewModelScope.launch {
            prefsStore.setLanguage(lang)
            if (!currentUserId.isNullOrBlank()) {
                repository.updatePreferredLanguage(lang)
            }
        }
    }

    fun selectTasbeehZikr(zikrId: String) {
        viewModelScope.launch {
            prefsStore.setSelectedTasbeehZikr(zikrId)
        }
    }

    fun incrementTasbeeh(zikrId: String = "default") {
        viewModelScope.launch {
            val snap = prefsStore.getSnapshot()
            val current = snap.tasbeehCounts[zikrId]
                ?: if (zikrId == "default") snap.tasbeehCount else 0
            prefsStore.setTasbeehCountFor(zikrId, current + 1)
        }
    }

    fun resetTasbeeh(zikrId: String = "default") {
        viewModelScope.launch {
            prefsStore.setTasbeehCountFor(zikrId, 0)
        }
    }

    fun setPersonalHijriOffset(offset: Int) {
        viewModelScope.launch {
            prefsStore.setPersonalHijriOffset(offset)
        }
    }

    fun toggleCustomPageCheck(pageId: String, index: Int) {
        viewModelScope.launch {
            prefsStore.toggleCustomPageCheck(pageId, index)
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

    fun setRingtoneEnabled(enabled: Boolean) {
        viewModelScope.launch {
            prefsStore.setRingtoneEnabled(enabled)
            if (!enabled) AlertSoundHelper.stopRingtone()
            PrayerNotificationScheduler.rescheduleAll(appContext, prefsStore.getSnapshot())
        }
    }

    fun setCommunityMsgNotifEnabled(enabled: Boolean) {
        viewModelScope.launch {
            prefsStore.setCommunityMsgNotifEnabled(enabled)
        }
    }

    fun setRingtoneUri(kind: String, uri: String) {
        viewModelScope.launch {
            prefsStore.setRingtoneUri(kind, uri)
            val snap = prefsStore.getSnapshot()
            AlertSoundHelper.ensureChannel(appContext, kind, snap)
        }
    }

    fun testRingtone(kind: String) {
        viewModelScope.launch {
            val snap = prefsStore.getSnapshot()
            AlertSoundHelper.playRingtone(appContext, kind, snap)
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

    fun observeGroupMessages(groupId: String): Flow<List<CommunityMessage>> =
        repository.observeCommunityMessages(groupId, currentUserId)
            .catch { error ->
                val fsErr = findFirestoreException(error)
                if (fsErr == null && error is CancellationException) throw error
                emit(emptyList())
            }

    suspend fun sendCommunityMessage(
        community: Community,
        group: CommunityGroup,
        senderName: String,
        senderPhotoUrl: String?,
        text: String,
        imageUrl: String?
    ): Result<Unit> = repository.sendCommunityMessage(
        community = community,
        group = group,
        senderName = senderName,
        senderPhotoUrl = senderPhotoUrl,
        text = text,
        imageUrl = imageUrl
    )

    suspend fun toggleCommunityMessagePinned(messageId: String, newPinned: Boolean): Result<Unit> =
        repository.toggleCommunityMessagePinned(messageId, newPinned)

    suspend fun deleteCommunityMessage(messageId: String): Result<Unit> =
        repository.deleteCommunityMessage(messageId)

    suspend fun setGroupAdminsOnly(groupId: String, adminsOnly: Boolean): Result<Unit> =
        repository.setGroupAdminsOnly(groupId, adminsOnly)

    suspend fun createCommunityGroup(
        community: Community,
        name: String,
        description: String?,
        groupType: String
    ): Result<Unit> = repository.createCommunityGroup(community, name, description, groupType)

    fun trackAppLaunchIfNeeded() {
        val shouldTrackOpen: Boolean
        synchronized(sessionLock) {
            if (sessionOpenTracked) {
                shouldTrackOpen = false
            } else {
                sessionOpenTracked = true
                shouldTrackOpen = true
            }
        }
        viewModelScope.launch {
            val alreadyInstalled = prefsStore.hasTrackedAppInstall()
            val isNewInstall = !alreadyInstalled
            if (!shouldTrackOpen && !isNewInstall) return@launch
            val ok = repository.trackAppAnalytics(
                isNewInstall = isNewInstall,
                incrementOpen = shouldTrackOpen
            )
            if (ok && isNewInstall) {
                prefsStore.markAppInstallTracked()
            }
        }
    }

    fun trackFeatureEvent(metricKey: String) {
        val shouldTrack: Boolean
        synchronized(sessionLock) {
            if (metricKey == "directionsClicks" || metricKey == "apkDownloads" || metricKey == "playStoreClicks") {
                shouldTrack = true
            } else {
                shouldTrack = sessionFeaturesTracked.add(metricKey)
            }
        }
        if (!shouldTrack) return
        viewModelScope.launch {
            repository.trackAppAnalytics(featureKey = metricKey)
        }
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

    companion object {
        private val sessionLock = Any()

        @Volatile
        private var sessionOpenTracked = false

        private val sessionFeaturesTracked = mutableSetOf<String>()
    }
}
