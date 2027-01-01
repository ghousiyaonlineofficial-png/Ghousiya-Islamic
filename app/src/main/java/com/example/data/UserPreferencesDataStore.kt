package com.example.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.ghousiyaDataStore: DataStore<Preferences> by preferencesDataStore(name = "ghousiya_prefs")

data class LocalUserPrefs(
    val language: String = "en",
    val tasbeehCount: Int = 0,
    val tasbeehSelectedId: String = "",
    val tasbeehCounts: Map<String, Int> = emptyMap(),
    val personalHijriOffset: Int = 0,
    val selectedMasjidId: String = "",
    val selectedMasjidName: String = "",
    val selectedMasjidAddress: String = "",
    val fajrTime: String = "",
    val zuhrTime: String = "",
    val asrTime: String = "",
    val maghribTime: String = "",
    val ishaTime: String = "",
    val fajrNotif: Boolean = true,
    val zuhrNotif: Boolean = true,
    val asrNotif: Boolean = true,
    val maghribNotif: Boolean = true,
    val ishaNotif: Boolean = true,
    val lastReadSurah: Int = 1,
    val lastReadAyah: Int = 1,
    val quranFontSizeSp: Int = 26,
    val announcementsEnabled: Boolean = true,
    val lastSeenNotificationSec: Long = 0L,
    val lastPushedNotificationId: String = "",
    val globalNotifAllowed: Boolean = true,
    val globalFajrAllowed: Boolean = true,
    val globalZuhrAllowed: Boolean = true,
    val globalAsrAllowed: Boolean = true,
    val globalMaghribAllowed: Boolean = true,
    val globalIshaAllowed: Boolean = true,
    val ringtoneEnabled: Boolean = true,
    val communityMsgNotifEnabled: Boolean = true,
    val prayerRingtoneUri: String = "",
    val notifRingtoneUri: String = "",
    val communityRingtoneUri: String = "",
    val lastSeenCommunityMsgSec: Long = 0L,
    val lastPushedCommunityMsgKey: String = "",
    val lastNotifiedUpdateVersionCode: Int = 0,
    val dismissedUpdateVersionCode: Int = 0,
    val superAdminThemeId: String = "",
    val cachedBrandLogoUrl: String = "",
    val cachedAuthBackgroundUrl: String = "",
    val customPageChecks: Set<String> = emptySet()
)

class UserPreferencesDataStore(private val context: Context) {
    private object Keys {
        val LANGUAGE = stringPreferencesKey("language")
        val TASBEEH_COUNT = intPreferencesKey("tasbeeh_count")
        val TASBEEH_SELECTED_ID = stringPreferencesKey("tasbeeh_selected_id")
        val TASBEEH_COUNTS_JSON = stringPreferencesKey("tasbeeh_counts_json")
        val PERSONAL_HIJRI_OFFSET = intPreferencesKey("personal_hijri_offset")
        val SELECTED_MASJID_ID = stringPreferencesKey("selected_masjid_id")
        val SELECTED_MASJID_NAME = stringPreferencesKey("selected_masjid_name")
        val SELECTED_MASJID_ADDRESS = stringPreferencesKey("selected_masjid_address")
        val FAJR_TIME = stringPreferencesKey("fajr_time")
        val ZUHR_TIME = stringPreferencesKey("zuhr_time")
        val ASR_TIME = stringPreferencesKey("asr_time")
        val MAGHRIB_TIME = stringPreferencesKey("maghrib_time")
        val ISHA_TIME = stringPreferencesKey("isha_time")
        val FAJR_NOTIF = booleanPreferencesKey("fajr_notif")
        val ZUHR_NOTIF = booleanPreferencesKey("zuhr_notif")
        val ASR_NOTIF = booleanPreferencesKey("asr_notif")
        val MAGHRIB_NOTIF = booleanPreferencesKey("maghrib_notif")
        val ISHA_NOTIF = booleanPreferencesKey("isha_notif")
        val LAST_READ_SURAH = intPreferencesKey("last_read_surah")
        val LAST_READ_AYAH = intPreferencesKey("last_read_ayah")
        val QURAN_FONT_SIZE = intPreferencesKey("quran_font_size_sp")
        val ANNOUNCEMENTS_ENABLED = booleanPreferencesKey("announcements_enabled")
        val LAST_SEEN_NOTIFICATION_SEC = androidx.datastore.preferences.core.longPreferencesKey("last_seen_notification_sec")
        val LAST_PUSHED_NOTIFICATION_ID = stringPreferencesKey("last_pushed_notification_id")
        val GLOBAL_NOTIF_ALLOWED = booleanPreferencesKey("global_notif_allowed")
        val GLOBAL_FAJR_ALLOWED = booleanPreferencesKey("global_fajr_allowed")
        val GLOBAL_ZUHR_ALLOWED = booleanPreferencesKey("global_zuhr_allowed")
        val GLOBAL_ASR_ALLOWED = booleanPreferencesKey("global_asr_allowed")
        val GLOBAL_MAGHRIB_ALLOWED = booleanPreferencesKey("global_maghrib_allowed")
        val GLOBAL_ISHA_ALLOWED = booleanPreferencesKey("global_isha_allowed")
        val RINGTONE_ENABLED = booleanPreferencesKey("ringtone_enabled")
        val COMMUNITY_MSG_NOTIF_ENABLED = booleanPreferencesKey("community_msg_notif_enabled")
        val PRAYER_RINGTONE_URI = stringPreferencesKey("prayer_ringtone_uri")
        val NOTIF_RINGTONE_URI = stringPreferencesKey("notif_ringtone_uri")
        val COMMUNITY_RINGTONE_URI = stringPreferencesKey("community_ringtone_uri")
        val LAST_SEEN_COMMUNITY_MSG_SEC = androidx.datastore.preferences.core.longPreferencesKey("last_seen_community_msg_sec")
        val LAST_PUSHED_COMMUNITY_MSG_KEY = stringPreferencesKey("last_pushed_community_msg_key")
        val LAST_NOTIFIED_UPDATE_VERSION = intPreferencesKey("last_notified_update_version")
        val DISMISSED_UPDATE_VERSION = intPreferencesKey("dismissed_update_version")
        val TRACKED_APP_INSTALL = booleanPreferencesKey("tracked_app_install")
        val SUPER_ADMIN_THEME_ID = stringPreferencesKey("super_admin_theme_id")
        val CACHED_BRAND_LOGO_URL = stringPreferencesKey("cached_brand_logo_url")
        val CACHED_AUTH_BG_URL = stringPreferencesKey("cached_auth_bg_url")
        val CUSTOM_PAGE_CHECKS_JSON = stringPreferencesKey("custom_page_checks_json")
    }

    val prefsFlow: Flow<LocalUserPrefs> = context.ghousiyaDataStore.data.map { p ->
        LocalUserPrefs(
            language = p[Keys.LANGUAGE] ?: "en",
            tasbeehCount = (p[Keys.TASBEEH_COUNT] ?: 0).coerceAtLeast(0),
            tasbeehSelectedId = p[Keys.TASBEEH_SELECTED_ID] ?: "",
            tasbeehCounts = parseCountsMap(p[Keys.TASBEEH_COUNTS_JSON]),
            personalHijriOffset = (p[Keys.PERSONAL_HIJRI_OFFSET] ?: 0).coerceIn(-2, 2),
            selectedMasjidId = p[Keys.SELECTED_MASJID_ID] ?: "",
            selectedMasjidName = p[Keys.SELECTED_MASJID_NAME] ?: "",
            selectedMasjidAddress = p[Keys.SELECTED_MASJID_ADDRESS] ?: "",
            fajrTime = p[Keys.FAJR_TIME] ?: "",
            zuhrTime = p[Keys.ZUHR_TIME] ?: "",
            asrTime = p[Keys.ASR_TIME] ?: "",
            maghribTime = p[Keys.MAGHRIB_TIME] ?: "",
            ishaTime = p[Keys.ISHA_TIME] ?: "",
            fajrNotif = p[Keys.FAJR_NOTIF] ?: true,
            zuhrNotif = p[Keys.ZUHR_NOTIF] ?: true,
            asrNotif = p[Keys.ASR_NOTIF] ?: true,
            maghribNotif = p[Keys.MAGHRIB_NOTIF] ?: true,
            ishaNotif = p[Keys.ISHA_NOTIF] ?: true,
            lastReadSurah = (p[Keys.LAST_READ_SURAH] ?: 1).coerceIn(1, 114),
            lastReadAyah = (p[Keys.LAST_READ_AYAH] ?: 1).coerceAtLeast(1),
            quranFontSizeSp = (p[Keys.QURAN_FONT_SIZE] ?: 26).coerceIn(18, 42),
            announcementsEnabled = p[Keys.ANNOUNCEMENTS_ENABLED] ?: true,
            lastSeenNotificationSec = p[Keys.LAST_SEEN_NOTIFICATION_SEC] ?: 0L,
            lastPushedNotificationId = p[Keys.LAST_PUSHED_NOTIFICATION_ID] ?: "",
            globalNotifAllowed = p[Keys.GLOBAL_NOTIF_ALLOWED] ?: true,
            globalFajrAllowed = p[Keys.GLOBAL_FAJR_ALLOWED] ?: true,
            globalZuhrAllowed = p[Keys.GLOBAL_ZUHR_ALLOWED] ?: true,
            globalAsrAllowed = p[Keys.GLOBAL_ASR_ALLOWED] ?: true,
            globalMaghribAllowed = p[Keys.GLOBAL_MAGHRIB_ALLOWED] ?: true,
            globalIshaAllowed = p[Keys.GLOBAL_ISHA_ALLOWED] ?: true,
            ringtoneEnabled = p[Keys.RINGTONE_ENABLED] ?: true,
            communityMsgNotifEnabled = p[Keys.COMMUNITY_MSG_NOTIF_ENABLED] ?: true,
            prayerRingtoneUri = p[Keys.PRAYER_RINGTONE_URI] ?: "",
            notifRingtoneUri = p[Keys.NOTIF_RINGTONE_URI] ?: "",
            communityRingtoneUri = p[Keys.COMMUNITY_RINGTONE_URI] ?: "",
            lastSeenCommunityMsgSec = p[Keys.LAST_SEEN_COMMUNITY_MSG_SEC] ?: 0L,
            lastPushedCommunityMsgKey = p[Keys.LAST_PUSHED_COMMUNITY_MSG_KEY] ?: "",
            lastNotifiedUpdateVersionCode = p[Keys.LAST_NOTIFIED_UPDATE_VERSION] ?: 0,
            dismissedUpdateVersionCode = p[Keys.DISMISSED_UPDATE_VERSION] ?: 0,
            superAdminThemeId = p[Keys.SUPER_ADMIN_THEME_ID] ?: "",
            cachedBrandLogoUrl = p[Keys.CACHED_BRAND_LOGO_URL] ?: "",
            cachedAuthBackgroundUrl = p[Keys.CACHED_AUTH_BG_URL] ?: "",
            customPageChecks = parseStringSet(p[Keys.CUSTOM_PAGE_CHECKS_JSON])
        )
    }

    suspend fun getSnapshot(): LocalUserPrefs = prefsFlow.first()

    suspend fun setLanguage(lang: String) {
        val selected = if (lang == "ur") "ur" else "en"
        context.ghousiyaDataStore.edit { it[Keys.LANGUAGE] = selected }
        try {
            com.example.widgets.WidgetDataHelper.saveLanguage(context, selected)
            com.example.widgets.GhousiyaPrayerWidgetProvider.updateAllWidgets(context)
            com.example.widgets.GhousiyaCalendarWidgetProvider.updateAllWidgets(context)
        } catch (_: Exception) {}
    }

    suspend fun setTasbeehCount(count: Int) {
        context.ghousiyaDataStore.edit { it[Keys.TASBEEH_COUNT] = count.coerceAtLeast(0) }
    }

    suspend fun setSelectedTasbeehZikr(zikrId: String) {
        context.ghousiyaDataStore.edit { it[Keys.TASBEEH_SELECTED_ID] = zikrId }
    }

    suspend fun setTasbeehCountFor(zikrId: String, count: Int) {
        val cleanCount = count.coerceAtLeast(0)
        context.ghousiyaDataStore.edit { prefs ->
            val currentMap = parseCountsMap(prefs[Keys.TASBEEH_COUNTS_JSON]).toMutableMap()
            currentMap[zikrId] = cleanCount
            prefs[Keys.TASBEEH_COUNTS_JSON] = encodeCountsMap(currentMap)
            prefs[Keys.TASBEEH_COUNT] = cleanCount
        }
    }

    private fun parseCountsMap(raw: String?): Map<String, Int> {
        if (raw.isNullOrBlank()) return emptyMap()
        return runCatching {
            val obj = org.json.JSONObject(raw)
            val result = mutableMapOf<String, Int>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                result[k] = obj.optInt(k, 0).coerceAtLeast(0)
            }
            result
        }.getOrDefault(emptyMap())
    }

    private fun encodeCountsMap(map: Map<String, Int>): String {
        val obj = org.json.JSONObject()
        map.forEach { (k, v) -> obj.put(k, v.coerceAtLeast(0)) }
        return obj.toString()
    }

    suspend fun setPersonalHijriOffset(offset: Int) {
        val coerced = offset.coerceIn(-2, 2)
        context.ghousiyaDataStore.edit { it[Keys.PERSONAL_HIJRI_OFFSET] = coerced }
        try {
            val global = com.example.widgets.WidgetDataHelper.getGlobalHijriOffset(context)
            com.example.widgets.WidgetDataHelper.saveHijriOffsets(context, global, coerced)
            com.example.widgets.GhousiyaPrayerWidgetProvider.updateAllWidgets(context)
            com.example.widgets.GhousiyaCalendarWidgetProvider.updateAllWidgets(context)
        } catch (_: Exception) {}
    }

    suspend fun saveSelectedApprovedMasjid(masjid: Masjid) {
        val address = masjid.address.ifBlank { masjid.areaName }
        context.ghousiyaDataStore.edit {
            it[Keys.SELECTED_MASJID_ID] = masjid.id
            it[Keys.SELECTED_MASJID_NAME] = masjid.name
            it[Keys.SELECTED_MASJID_ADDRESS] = address
            it[Keys.FAJR_TIME] = masjid.fajr
            it[Keys.ZUHR_TIME] = masjid.zuhr
            it[Keys.ASR_TIME] = masjid.asr
            it[Keys.MAGHRIB_TIME] = masjid.maghrib
            it[Keys.ISHA_TIME] = masjid.isha
        }
        try {
            com.example.widgets.WidgetDataHelper.savePrayerTimings(
                context = context,
                masjidName = masjid.name,
                masjidAddress = address,
                fajr = masjid.fajr,
                zuhr = masjid.zuhr,
                asr = masjid.asr,
                maghrib = masjid.maghrib,
                isha = masjid.isha
            )
            com.example.widgets.GhousiyaPrayerWidgetProvider.updateAllWidgets(context)
        } catch (_: Exception) {}
    }

    suspend fun setPrayerNotifEnabled(prayer: String, enabled: Boolean) {
        context.ghousiyaDataStore.edit {
            when (prayer.lowercase()) {
                "fajr" -> it[Keys.FAJR_NOTIF] = enabled
                "zuhr" -> it[Keys.ZUHR_NOTIF] = enabled
                "asr" -> it[Keys.ASR_NOTIF] = enabled
                "maghrib" -> it[Keys.MAGHRIB_NOTIF] = enabled
                "isha" -> it[Keys.ISHA_NOTIF] = enabled
            }
        }
    }

    suspend fun syncGlobalNotificationFlags(settings: GlobalNotificationSettings) {
        context.ghousiyaDataStore.edit {
            it[Keys.GLOBAL_NOTIF_ALLOWED] = settings.notificationsEnabled
            it[Keys.GLOBAL_FAJR_ALLOWED] = settings.fajrAllowed
            it[Keys.GLOBAL_ZUHR_ALLOWED] = settings.zuhrAllowed
            it[Keys.GLOBAL_ASR_ALLOWED] = settings.asrAllowed
            it[Keys.GLOBAL_MAGHRIB_ALLOWED] = settings.maghribAllowed
            it[Keys.GLOBAL_ISHA_ALLOWED] = settings.ishaAllowed
        }
    }

    suspend fun setLastReadQuran(surah: Int, ayah: Int) {
        context.ghousiyaDataStore.edit {
            it[Keys.LAST_READ_SURAH] = surah.coerceIn(1, 114)
            it[Keys.LAST_READ_AYAH] = ayah.coerceAtLeast(1)
        }
    }

    suspend fun setQuranFontSize(sizeSp: Int) {
        context.ghousiyaDataStore.edit { it[Keys.QURAN_FONT_SIZE] = sizeSp.coerceIn(18, 42) }
    }

    suspend fun setAnnouncementsEnabled(enabled: Boolean) {
        context.ghousiyaDataStore.edit { it[Keys.ANNOUNCEMENTS_ENABLED] = enabled }
    }

    suspend fun markAnnouncementsSeen(epochSec: Long) {
        context.ghousiyaDataStore.edit {
            val current = it[Keys.LAST_SEEN_NOTIFICATION_SEC] ?: 0L
            if (epochSec > current) {
                it[Keys.LAST_SEEN_NOTIFICATION_SEC] = epochSec
            }
        }
    }

    suspend fun setLastPushedNotification(id: String, epochSec: Long) {
        context.ghousiyaDataStore.edit {
            it[Keys.LAST_PUSHED_NOTIFICATION_ID] = id
            val current = it[Keys.LAST_SEEN_NOTIFICATION_SEC] ?: 0L
            if (epochSec > current) {
                it[Keys.LAST_SEEN_NOTIFICATION_SEC] = epochSec
            }
        }
    }

    suspend fun setRingtoneEnabled(enabled: Boolean) {
        context.ghousiyaDataStore.edit { it[Keys.RINGTONE_ENABLED] = enabled }
    }

    suspend fun setCommunityMsgNotifEnabled(enabled: Boolean) {
        context.ghousiyaDataStore.edit { it[Keys.COMMUNITY_MSG_NOTIF_ENABLED] = enabled }
    }

    suspend fun setRingtoneUri(kind: String, uri: String) {
        context.ghousiyaDataStore.edit {
            when (kind) {
                "prayer" -> it[Keys.PRAYER_RINGTONE_URI] = uri
                "announcement" -> it[Keys.NOTIF_RINGTONE_URI] = uri
                "community" -> it[Keys.COMMUNITY_RINGTONE_URI] = uri
            }
        }
    }

    suspend fun setLastPushedCommunityMessage(key: String, epochSec: Long) {
        context.ghousiyaDataStore.edit {
            it[Keys.LAST_PUSHED_COMMUNITY_MSG_KEY] = key
            val current = it[Keys.LAST_SEEN_COMMUNITY_MSG_SEC] ?: 0L
            if (epochSec > current) {
                it[Keys.LAST_SEEN_COMMUNITY_MSG_SEC] = epochSec
            }
        }
    }

    suspend fun hasTrackedAppInstall(): Boolean {
        val prefs = context.ghousiyaDataStore.data.first()
        return prefs[Keys.TRACKED_APP_INSTALL] ?: false
    }

    suspend fun markAppInstallTracked() {
        context.ghousiyaDataStore.edit {
            it[Keys.TRACKED_APP_INSTALL] = true
        }
    }

    suspend fun setLastNotifiedUpdateVersion(versionCode: Int) {
        context.ghousiyaDataStore.edit {
            val current = it[Keys.LAST_NOTIFIED_UPDATE_VERSION] ?: 0
            if (versionCode > current) {
                it[Keys.LAST_NOTIFIED_UPDATE_VERSION] = versionCode
            }
        }
    }

    suspend fun setDismissedUpdateVersion(versionCode: Int) {
        context.ghousiyaDataStore.edit {
            val current = it[Keys.DISMISSED_UPDATE_VERSION] ?: 0
            if (versionCode > current) {
                it[Keys.DISMISSED_UPDATE_VERSION] = versionCode
            }
        }
    }

    suspend fun setSuperAdminThemeId(themeId: String) {
        val clean = themeId.trim()
        if (clean.isEmpty()) return
        context.ghousiyaDataStore.edit {
            if (it[Keys.SUPER_ADMIN_THEME_ID] != clean) {
                it[Keys.SUPER_ADMIN_THEME_ID] = clean
            }
        }
    }

    suspend fun setCachedBrandLogoUrl(logoUrl: String) {
        val clean = logoUrl.trim()
        context.ghousiyaDataStore.edit {
            if (clean.isEmpty()) {
                it.remove(Keys.CACHED_BRAND_LOGO_URL)
            } else if (it[Keys.CACHED_BRAND_LOGO_URL] != clean) {
                it[Keys.CACHED_BRAND_LOGO_URL] = clean
            }
        }
    }

    suspend fun setCachedAuthBackgroundUrl(bgUrl: String) {
        val clean = bgUrl.trim()
        context.ghousiyaDataStore.edit {
            if (clean.isEmpty()) {
                it.remove(Keys.CACHED_AUTH_BG_URL)
            } else if (it[Keys.CACHED_AUTH_BG_URL] != clean) {
                it[Keys.CACHED_AUTH_BG_URL] = clean
            }
        }
    }

    suspend fun toggleCustomPageCheck(pageId: String, index: Int) {
        val key = "$pageId:$index"
        context.ghousiyaDataStore.edit { prefs ->
            val next = parseStringSet(prefs[Keys.CUSTOM_PAGE_CHECKS_JSON]).toMutableSet()
            if (!next.add(key)) {
                next.remove(key)
            }
            val arr = org.json.JSONArray()
            next.forEach { arr.put(it) }
            prefs[Keys.CUSTOM_PAGE_CHECKS_JSON] = arr.toString()
        }
    }

    private fun parseStringSet(raw: String?): Set<String> {
        if (raw.isNullOrBlank()) return emptySet()
        return runCatching {
            val arr = org.json.JSONArray(raw)
            buildSet {
                for (i in 0 until arr.length()) {
                    val value = arr.optString(i)
                    if (value.isNotBlank()) add(value)
                }
            }
        }.getOrDefault(emptySet())
    }
}
