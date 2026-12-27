package com.example.ui.navigation

import android.Manifest
import android.app.Application
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.R
import com.example.data.GhousiyaRepository
import com.example.data.QuranRepository
import com.example.data.UiState
import com.example.data.UserPreferencesDataStore
import com.example.data.isFirebaseConfigured
import com.example.ui.GhousiyaViewModel
import com.example.ui.components.AppUpdateDialog
import com.example.ui.components.isForceUpdateRequired
import com.example.ui.components.isUpdateAvailable
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.CommunityScreen
import com.example.ui.screens.HijriCalendarScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.MasjidDetailScreen
import com.example.ui.screens.MasjidsScreen
import com.example.ui.screens.MasnoonDuasScreen
import com.example.ui.screens.MyRequestsScreen
import com.example.ui.screens.NotificationsSettingsScreen
import com.example.ui.screens.ProfileScreen
import com.example.ui.screens.QiblaScreen
import com.example.ui.screens.QuranScreen
import com.example.ui.screens.RamadanCalendarScreen
import com.example.ui.screens.SubmitMasjidScreen
import com.example.ui.screens.SubmitTimingRequestScreen
import com.example.ui.screens.TasbeehScreen
import com.example.ui.theme.GhousiyaIslamicTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch

object Routes {
    const val HOME = "home"
    const val MASJIDS = "masjids"
    const val QURAN = "quran"
    const val MASNOON_DUAS = "masnoon_duas"
    const val QIBLA = "qibla"
    const val PROFILE = "profile"
    const val TASBEEH = "tasbeeh"
    const val HIJRI = "hijri_calendar"
    const val RAMADAN = "ramadan_calendar"
    const val NOTIFICATIONS = "notifications_settings"
    const val MY_REQUESTS = "my_requests"
    const val SUBMIT_MASJID = "submit_masjid"
    const val COMMUNITY = "community"
    const val MASJID_DETAIL = "masjid_detail/{masjidId}"
    const val SUBMIT_TIMING = "submit_timing/{masjidId}"

    fun masjidDetail(id: String) = "masjid_detail/$id"
    fun submitTiming(id: String) = "submit_timing/$id"
}

private data class BottomNavTab(
    val route: String,
    val label: String,
    val icon: ImageVector,
    val tag: String
)

@Composable
fun GhousiyaAppRoot(
    startOnNotifications: Boolean = false,
    openUpdatePrompt: Boolean = false
) {
    val context = LocalContext.current
    val prefsStore = remember(context) { UserPreferencesDataStore(context.applicationContext) }
    val preAuthPrefs by prefsStore.prefsFlow.collectAsStateWithLifecycle(initialValue = com.example.data.LocalUserPrefs())
    val scope = rememberCoroutineScope()

    val firebaseReady = remember(context) { isFirebaseConfigured(context) }
    var currentUser by remember {
        mutableStateOf(if (firebaseReady) Firebase.auth.currentUser else null)
    }
    var authPromptVisible by remember { mutableStateOf(false) }
    var authPromptMessage by remember { mutableStateOf<String?>(null) }
    var pendingPostAuthRoute by remember { mutableStateOf<String?>(null) }

    DisposableEffect(firebaseReady) {
        if (!firebaseReady) {
            onDispose { }
        } else {
            val listener = FirebaseAuth.AuthStateListener { auth ->
                currentUser = auth.currentUser
            }
            Firebase.auth.addAuthStateListener(listener)
            onDispose { Firebase.auth.removeAuthStateListener(listener) }
        }
    }

    val isUrdu = preAuthPrefs.language == "ur"

    GhousiyaIslamicTheme(isUrdu = isUrdu) {
        val user = currentUser
        Box(modifier = Modifier.fillMaxSize()) {
            key(user?.uid ?: "guest") {
                GhousiyaMainContent(
                    firebaseUser = user,
                    startOnNotifications = startOnNotifications,
                    openUpdatePrompt = openUpdatePrompt,
                    pendingPostAuthRoute = if (user != null) pendingPostAuthRoute else null,
                    onConsumePendingRoute = { pendingPostAuthRoute = null },
                    onRequireLogin = { targetRoute, reason ->
                        pendingPostAuthRoute = targetRoute
                        authPromptMessage = reason
                        authPromptVisible = true
                    },
                    onSignedOut = {
                        currentUser = null
                        pendingPostAuthRoute = null
                    }
                )
            }

            if (authPromptVisible && user == null) {
                AuthScreen(
                    isUrdu = isUrdu,
                    promptMessage = authPromptMessage,
                    onToggleLanguage = {
                        scope.launch { prefsStore.setLanguage(if (isUrdu) "en" else "ur") }
                    },
                    onAuthSuccess = {
                        currentUser = if (firebaseReady) Firebase.auth.currentUser else null
                        authPromptVisible = false
                        authPromptMessage = null
                    },
                    onDismiss = {
                        authPromptVisible = false
                        authPromptMessage = null
                        pendingPostAuthRoute = null
                    }
                )
            }
        }
    }
}

@Composable
private fun GhousiyaMainContent(
    firebaseUser: FirebaseUser?,
    startOnNotifications: Boolean = false,
    openUpdatePrompt: Boolean = false,
    pendingPostAuthRoute: String? = null,
    onConsumePendingRoute: () -> Unit = {},
    onRequireLogin: (targetRoute: String?, reason: String) -> Unit,
    onSignedOut: () -> Unit
) {
    val currentUserId = firebaseUser?.uid
    val vm: GhousiyaViewModel = viewModel(
        key = currentUserId ?: "guest",
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) as Application
                val dbId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(dbId)
                GhousiyaViewModel(
                    repository = GhousiyaRepository(db),
                    prefsStore = UserPreferencesDataStore(app),
                    quranRepository = QuranRepository(app),
                    currentUserId = currentUserId,
                    appContext = app
                )
            }
        }
    )

    val hostContext = LocalContext.current
    val notifPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { }

    LaunchedEffect(Unit) {
        vm.trackAppLaunchIfNeeded()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                hostContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    LaunchedEffect(firebaseUser?.uid) {
        if (firebaseUser != null) {
            vm.ensureProfile(firebaseUser)
        }
    }

    val strings = LocalAppStrings.current
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route

    LaunchedEffect(startOnNotifications) {
        if (startOnNotifications) {
            navController.navigate(Routes.NOTIFICATIONS)
        }
    }

    LaunchedEffect(openUpdatePrompt) {
        if (openUpdatePrompt) {
            vm.reopenUpdatePrompt()
        }
    }

    LaunchedEffect(firebaseUser?.uid, pendingPostAuthRoute) {
        if (firebaseUser != null && !pendingPostAuthRoute.isNullOrBlank()) {
            navController.navigate(pendingPostAuthRoute)
            onConsumePendingRoute()
        }
    }

    val localPrefs by vm.localPrefs.collectAsStateWithLifecycle()
    val userProfileState by vm.userProfile.collectAsStateWithLifecycle()
    val areasState by vm.areas.collectAsStateWithLifecycle()
    val masjidsState by vm.approvedMasjids.collectAsStateWithLifecycle()
    val mySubmissionsState by vm.myMasjidSubmissions.collectAsStateWithLifecycle()
    val myTimingRequestsState by vm.myTimingRequests.collectAsStateWithLifecycle()
    val ramadanState by vm.ramadanCalendars.collectAsStateWithLifecycle()
    val globalHijri by vm.globalHijriSettings.collectAsStateWithLifecycle()
    val globalNotif by vm.globalNotificationSettings.collectAsStateWithLifecycle()
    val systemNotificationsState by vm.systemNotifications.collectAsStateWithLifecycle()
    val liveBanners by vm.liveBanners.collectAsStateWithLifecycle()
    val homeSections by vm.homeSections.collectAsStateWithLifecycle()
    val islamicLibrary by vm.islamicLibrary.collectAsStateWithLifecycle()
    val brandingSettings by vm.brandingSettings.collectAsStateWithLifecycle()
    val appUpdateSettings by vm.appUpdateSettings.collectAsStateWithLifecycle()
    val dismissedUpdateVersion by vm.dismissedUpdateVersionCode.collectAsStateWithLifecycle()
    val updateAvailable = isUpdateAvailable(appUpdateSettings)
    val forceUpdateRequired = isForceUpdateRequired(appUpdateSettings)
    val showUpdateDialog = updateAvailable &&
        (forceUpdateRequired || dismissedUpdateVersion < appUpdateSettings.latestVersionCode)
    val communitiesState by vm.communities.collectAsStateWithLifecycle()
    val communityGroupsState by vm.communityGroups.collectAsStateWithLifecycle()
    val unreadCount by vm.unreadAnnouncementCount.collectAsStateWithLifecycle()
    val surahs by vm.surahs.collectAsStateWithLifecycle()
    val paras by vm.paras.collectAsStateWithLifecycle()
    val quranLoading by vm.quranLoading.collectAsStateWithLifecycle()

    val toggleLanguage = {
        vm.setLanguage(if (localPrefs.language == "ur") "en" else "ur")
    }

    val topLevelTabs = remember(strings) {
        listOf(
            BottomNavTab(Routes.HOME, strings.navHome, Icons.Default.Home, "tab_home"),
            BottomNavTab(Routes.MASJIDS, strings.navMasjids, Icons.Default.Mosque, "tab_masjids"),
            BottomNavTab(Routes.QURAN, strings.navQuran, Icons.Default.MenuBook, "tab_quran"),
            BottomNavTab(Routes.QIBLA, strings.navQibla, Icons.Default.Explore, "tab_qibla"),
            BottomNavTab(Routes.PROFILE, strings.navProfile, Icons.Default.Person, "tab_profile")
        )
    }

    val showChrome = currentRoute in topLevelTabs.map { it.route }

    val navigateToTab: (String) -> Unit = { route ->
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    val activeTemplateId = brandingSettings.androidThemeId?.takeIf { it.isNotBlank() }
        ?: brandingSettings.themeTemplateId?.takeIf { it.isNotBlank() }

    GhousiyaIslamicTheme(
        isUrdu = localPrefs.language == "ur",
        templateId = activeTemplateId
    ) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 600.dp

        val navHostContent: @Composable (Modifier) -> Unit = { mod ->
            NavHost(
                navController = navController,
                startDestination = Routes.HOME,
                modifier = mod,
                enterTransition = {
                    fadeIn(animationSpec = tween(220)) +
                        slideInHorizontally(animationSpec = tween(260)) { fullWidth -> fullWidth / 10 }
                },
                exitTransition = {
                    fadeOut(animationSpec = tween(180)) +
                        slideOutHorizontally(animationSpec = tween(220)) { fullWidth -> -fullWidth / 12 }
                },
                popEnterTransition = {
                    fadeIn(animationSpec = tween(220)) +
                        slideInHorizontally(animationSpec = tween(260)) { fullWidth -> -fullWidth / 12 }
                },
                popExitTransition = {
                    fadeOut(animationSpec = tween(180)) +
                        slideOutHorizontally(animationSpec = tween(220)) { fullWidth -> fullWidth / 10 }
                }
            ) {
                composable(Routes.HOME) {
                    HomeScreen(
                        prefs = localPrefs,
                        globalHijriOffset = globalHijri.globalOffset.toInt(),
                        unreadAnnouncementCount = unreadCount,
                        banners = liveBanners,
                        homeSections = homeSections,
                        branding = brandingSettings,
                        appUpdateSettings = appUpdateSettings,
                        onOpenUpdateDialog = { vm.reopenUpdatePrompt() },
                        onToggleLanguage = toggleLanguage,
                        onOpenMasjids = { navigateToTab(Routes.MASJIDS) },
                        onOpenPrayerTimings = {
                            if (localPrefs.selectedMasjidId.isNotBlank()) {
                                navController.navigate(Routes.masjidDetail(localPrefs.selectedMasjidId))
                            } else {
                                navigateToTab(Routes.MASJIDS)
                            }
                        },
                        onOpenQibla = { navigateToTab(Routes.QIBLA) },
                        onOpenTasbeeh = { navController.navigate(Routes.TASBEEH) },
                        onOpenHijriCalendar = { navController.navigate(Routes.HIJRI) },
                        onOpenQuran = { navigateToTab(Routes.QURAN) },
                        onOpenRamadan = { navController.navigate(Routes.RAMADAN) },
                        onOpenMyRequests = {
                            if (firebaseUser != null) {
                                navController.navigate(Routes.MY_REQUESTS)
                            } else {
                                onRequireLogin(
                                    Routes.MY_REQUESTS,
                                    if (strings.isUrdu) "اپنی درخواستیں دیکھنے کے لیے لاگ ان کریں"
                                    else "Please sign in with Google to view your requests."
                                )
                            }
                        },
                        onOpenNotifications = { navController.navigate(Routes.NOTIFICATIONS) },
                        onOpenCommunity = { navController.navigate(Routes.COMMUNITY) },
                        onOpenMasnoonDuas = { navController.navigate(Routes.MASNOON_DUAS) }
                    )
                }

                composable(Routes.COMMUNITY) {
                    LaunchedEffect(Unit) { vm.trackFeatureEvent("communityViews") }
                    val userProfile = (userProfileState as? UiState.Success)?.data
                    val senderName = userProfile?.displayName?.takeIf { it.isNotBlank() }
                        ?: firebaseUser?.displayName?.takeIf { it.isNotBlank() }
                        ?: "Community Member"
                    val senderPhoto = userProfile?.photoUrl ?: firebaseUser?.photoUrl?.toString()
                    CommunityScreen(
                        communitiesState = communitiesState,
                        groupsState = communityGroupsState,
                        currentUserId = currentUserId,
                        currentUserName = senderName,
                        currentUserPhotoUrl = senderPhoto,
                        observeMessages = { groupId -> vm.observeGroupMessages(groupId) },
                        onSendMessage = { comm, grp, name, photo, text, img ->
                            vm.sendCommunityMessage(comm, grp, name, photo, text, img)
                        },
                        onTogglePin = { id, pinned -> vm.toggleCommunityMessagePinned(id, pinned) },
                        onDeleteMessage = { id -> vm.deleteCommunityMessage(id) },
                        onSetAdminsOnly = { gid, adminsOnly -> vm.setGroupAdminsOnly(gid, adminsOnly) },
                        onCreateGroup = { comm, name, desc, type ->
                            vm.createCommunityGroup(comm, name, desc, type)
                        },
                        onRequireLogin = { reason ->
                            onRequireLogin(Routes.COMMUNITY, reason)
                        },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.MASJIDS) {
                    LaunchedEffect(Unit) { vm.trackFeatureEvent("masjidViews") }
                    MasjidsScreen(
                        masjidsState = masjidsState,
                        areasState = areasState,
                        onSelectMasjid = { navController.navigate(Routes.masjidDetail(it.id)) },
                        onSubmitNewMasjid = {
                            if (firebaseUser != null) {
                                navController.navigate(Routes.SUBMIT_MASJID)
                            } else {
                                onRequireLogin(
                                    Routes.SUBMIT_MASJID,
                                    if (strings.isUrdu) "نئی مسجد شامل کرنے کے لیے گوگل سے لاگ ان کریں"
                                    else "Please sign in with Google to add a new masjid."
                                )
                            }
                        }
                    )
                }

                composable(Routes.QURAN) {
                    LaunchedEffect(Unit) { vm.trackFeatureEvent("quranViews") }
                    QuranScreen(
                        surahs = surahs,
                        paras = paras,
                        isLoading = quranLoading,
                        lastReadSurah = localPrefs.lastReadSurah,
                        lastReadAyah = localPrefs.lastReadAyah,
                        fontSizeSp = localPrefs.quranFontSizeSp,
                        driveItems = islamicLibrary.filter {
                            it.category == "quran_arabic" || it.category == "quran_translation"
                        },
                        onLoadQuran = { vm.loadQuranIfNeeded() },
                        onChangeFontSize = { vm.setQuranFontSize(it) },
                        onBookmark = { s, a -> vm.saveQuranBookmark(s, a) }
                    )
                }

                composable(Routes.MASNOON_DUAS) {
                    MasnoonDuasScreen(
                        items = islamicLibrary.filter { it.category == "masnoon_duain" },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.QIBLA) {
                    QiblaScreen()
                }

                composable(Routes.PROFILE) {
                    if (firebaseUser == null) {
                        com.example.ui.screens.GuestProfileScreen(
                            isUrdu = strings.isUrdu,
                            branding = brandingSettings,
                            appUpdateSettings = appUpdateSettings,
                            onCheckForUpdates = { vm.reopenUpdatePrompt() },
                            onSignInClick = {
                                onRequireLogin(
                                    null,
                                    if (strings.isUrdu) "آفیشل ممبر پروفائل اور نئی مسجد شامل کرنے کے لیے لاگ ان کریں"
                                    else "Sign in with Google to add masjids and unlock your Official Member ID."
                                )
                            },
                            onToggleLanguage = toggleLanguage,
                            onOpenNotifications = { navController.navigate(Routes.NOTIFICATIONS) }
                        )
                    } else {
                        ProfileScreen(
                            firebaseUser = firebaseUser,
                            profileState = userProfileState,
                            areasState = areasState,
                            localPrefs = localPrefs,
                            currentLanguage = localPrefs.language,
                            branding = brandingSettings,
                            appUpdateSettings = appUpdateSettings,
                            onCheckForUpdates = { vm.reopenUpdatePrompt() },
                            onToggleLanguage = toggleLanguage,
                            onSaveProfile = { name, phone, areaId, areaName, lang, photoUrl, photoChanged ->
                                vm.updateProfile(name, phone, areaId, areaName, lang, photoUrl, photoChanged)
                            },
                            onOpenMyRequests = { navController.navigate(Routes.MY_REQUESTS) },
                            onOpenNotifications = { navController.navigate(Routes.NOTIFICATIONS) },
                            onSignedOut = onSignedOut
                        )
                    }
                }

                composable(Routes.TASBEEH) {
                    TasbeehScreen(
                        count = localPrefs.tasbeehCount,
                        onIncrement = { vm.incrementTasbeeh() },
                        onReset = { vm.resetTasbeeh() },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.HIJRI) {
                    HijriCalendarScreen(
                        globalOffset = globalHijri.globalOffset.toInt(),
                        personalOffset = localPrefs.personalHijriOffset,
                        onChangePersonalOffset = { vm.setPersonalHijriOffset(it) },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.RAMADAN) {
                    RamadanCalendarScreen(
                        areasState = areasState,
                        calendarsState = ramadanState,
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.NOTIFICATIONS) {
                    NotificationsSettingsScreen(
                        prefs = localPrefs,
                        globalSettings = globalNotif,
                        systemNotificationsState = systemNotificationsState,
                        onTogglePrayer = { p, enabled -> vm.setPrayerNotification(p, enabled) },
                        onToggleAnnouncements = { enabled -> vm.setAnnouncementsEnabled(enabled) },
                        onToggleRingtone = { enabled -> vm.setRingtoneEnabled(enabled) },
                        onToggleCommunityMessages = { enabled -> vm.setCommunityMsgNotifEnabled(enabled) },
                        onPickRingtoneUri = { kind, uri -> vm.setRingtoneUri(kind, uri) },
                        onTestRingtone = { kind -> vm.testRingtone(kind) },
                        onMarkAllRead = { vm.markAllAnnouncementsRead() },
                        onSendTestAlert = { vm.sendTestPushAlert(strings.isUrdu) },
                        onOpenMasjids = { navigateToTab(Routes.MASJIDS) },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.MY_REQUESTS) {
                    MyRequestsScreen(
                        masjidSubmissionsState = mySubmissionsState,
                        timingRequestsState = myTimingRequestsState,
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.SUBMIT_MASJID) {
                    SubmitMasjidScreen(
                        areasState = areasState,
                        onSubmit = { name, areaId, areaName, address, lat, lng, f, z, a, m, i, j, photoUrl ->
                            vm.submitNewMasjid(name, areaId, areaName, address, lat, lng, f, z, a, m, i, j, photoUrl)
                        },
                        onSubmitted = {
                            navController.popBackStack()
                            navController.navigate(Routes.MY_REQUESTS)
                        },
                        onBack = { navController.popBackStack() }
                    )
                }

                composable(Routes.MASJID_DETAIL) { entry ->
                    val masjidId = entry.arguments?.getString("masjidId") ?: ""
                    val list = (masjidsState as? UiState.Success)?.data.orEmpty()
                    val masjid = list.firstOrNull { it.id == masjidId }
                    if (masjid != null) {
                        val pendingReq = (myTimingRequestsState as? UiState.Success)?.data
                            ?.firstOrNull { it.masjidId == masjid.id && it.status == "pending" }
                        MasjidDetailScreen(
                            masjid = masjid,
                            isSelectedForNotifications = localPrefs.selectedMasjidId == masjid.id,
                            pendingRequestForMasjid = pendingReq,
                            onEnableNotifications = { vm.selectMasjidForNotifications(masjid) },
                            onRequestTimingChange = {
                                if (firebaseUser != null) {
                                    navController.navigate(Routes.submitTiming(masjid.id))
                                } else {
                                    onRequireLogin(
                                        Routes.submitTiming(masjid.id),
                                        if (strings.isUrdu) "نماز کے اوقات کی تبدیلی کی درخواست کے لیے لاگ ان کریں"
                                        else "Please sign in with Google to request prayer timing changes."
                                    )
                                }
                            },
                            onOpenDirections = { vm.trackFeatureEvent("directionsClicks") },
                            onBack = { navController.popBackStack() }
                        )
                    } else {
                        Box(Modifier.fillMaxSize())
                    }
                }

                composable(Routes.SUBMIT_TIMING) { entry ->
                    val masjidId = entry.arguments?.getString("masjidId") ?: ""
                    val list = (masjidsState as? UiState.Success)?.data.orEmpty()
                    val masjid = list.firstOrNull { it.id == masjidId }
                    if (masjid != null) {
                        SubmitTimingRequestScreen(
                            masjid = masjid,
                            onSubmit = { m, f, z, a, mg, i, j ->
                                vm.submitTimingRequest(m, f, z, a, mg, i, j)
                            },
                            onSubmitted = {
                                navController.popBackStack()
                                navController.navigate(Routes.MY_REQUESTS)
                            },
                            onBack = { navController.popBackStack() }
                        )
                    } else {
                        Box(Modifier.fillMaxSize())
                    }
                }
            }
        }

        if (useRail && showChrome) {
            Row(modifier = Modifier.fillMaxSize()) {
                NavigationRail(containerColor = MaterialTheme.colorScheme.surface) {
                    topLevelTabs.forEach { tab ->
                        NavigationRailItem(
                            selected = currentRoute == tab.route,
                            onClick = { navigateToTab(tab.route) },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                            modifier = Modifier.testTag(tab.tag)
                        )
                    }
                }
                navHostContent(Modifier.weight(1f))
            }
        } else {
            Scaffold(
                bottomBar = {
                    if (showChrome) {
                        NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                            topLevelTabs.forEach { tab ->
                                NavigationBarItem(
                                    selected = currentRoute == tab.route,
                                    onClick = { navigateToTab(tab.route) },
                                    icon = { Icon(tab.icon, contentDescription = tab.label) },
                                    label = { Text(tab.label, maxLines = 1) },
                                    modifier = Modifier.testTag(tab.tag)
                                )
                            }
                        }
                    }
                }
            ) { innerPadding ->
                navHostContent(Modifier.padding(innerPadding))
            }
        }

        if (showUpdateDialog) {
            AppUpdateDialog(
                settings = appUpdateSettings,
                branding = brandingSettings,
                isUrdu = strings.isUrdu,
                onDismiss = { vm.dismissUpdatePrompt(appUpdateSettings.latestVersionCode) }
            )
        }
    }
    }
}
