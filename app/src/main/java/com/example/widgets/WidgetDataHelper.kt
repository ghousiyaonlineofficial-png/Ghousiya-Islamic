package com.example.widgets

import android.content.Context
import android.content.SharedPreferences
import com.example.utils.HijriCalendarUtil
import com.example.utils.NextPrayerInfo
import com.example.utils.TimeUtils
import java.util.Calendar

data class WidgetPrayerSnapshot(
    val masjidName: String,
    val masjidAddress: String,
    val hijriDateUrdu: String,
    val hijriDateEnglish: String,
    val nextPrayerKey: String, // "fajr", "zuhr", "asr", "maghrib", "isha"
    val nextPrayerNameUrdu: String,
    val nextPrayerNameEn: String,
    val nextPrayerTime12h: String,
    val countdownTextUrdu: String,
    val countdownTextEn: String,
    val fajrTime12h: String,
    val zuhrTime12h: String,
    val asrTime12h: String,
    val maghribTime12h: String,
    val ishaTime12h: String,
    val isUrdu: Boolean
)

object WidgetDataHelper {

    private const val PREFS_NAME = "ghousiya_widget_prefs"
    private const val KEY_MASJID_NAME = "masjid_name"
    private const val KEY_MASJID_ADDRESS = "masjid_address"
    private const val KEY_FAJR = "fajr_time"
    private const val KEY_ZUHR = "zuhr_time"
    private const val KEY_ASR = "asr_time"
    private const val KEY_MAGHRIB = "maghrib_time"
    private const val KEY_ISHA = "isha_time"
    private const val KEY_GLOBAL_OFFSET = "global_hijri_offset"
    private const val KEY_PERSONAL_OFFSET = "personal_hijri_offset"
    private const val KEY_LANGUAGE = "language"
    private const val KEY_CAL_OFFSET_PREFIX = "cal_offset_"

    private fun getPrefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun savePrayerTimings(
        context: Context,
        masjidName: String,
        masjidAddress: String,
        fajr: String,
        zuhr: String,
        asr: String,
        maghrib: String,
        isha: String
    ) {
        getPrefs(context).edit().apply {
            if (masjidName.isNotBlank()) putString(KEY_MASJID_NAME, masjidName)
            if (masjidAddress.isNotBlank()) putString(KEY_MASJID_ADDRESS, masjidAddress)
            if (fajr.isNotBlank()) putString(KEY_FAJR, fajr)
            if (zuhr.isNotBlank()) putString(KEY_ZUHR, zuhr)
            if (asr.isNotBlank()) putString(KEY_ASR, asr)
            if (maghrib.isNotBlank()) putString(KEY_MAGHRIB, maghrib)
            if (isha.isNotBlank()) putString(KEY_ISHA, isha)
            apply()
        }
    }

    fun saveHijriOffsets(context: Context, globalOffset: Int, personalOffset: Int) {
        getPrefs(context).edit()
            .putInt(KEY_GLOBAL_OFFSET, globalOffset)
            .putInt(KEY_PERSONAL_OFFSET, personalOffset)
            .apply()
    }

    fun saveLanguage(context: Context, lang: String) {
        getPrefs(context).edit().putString(KEY_LANGUAGE, lang).apply()
    }

    fun getPrayerSnapshot(context: Context): WidgetPrayerSnapshot {
        val prefs = getPrefs(context)
        val isUrdu = prefs.getString(KEY_LANGUAGE, "en") == "ur"

        val masjidName = prefs.getString(KEY_MASJID_NAME, null)?.ifBlank { null }
            ?: if (isUrdu) "جامع مسجد غوثیہ" else "Ghousiya Central Mosque"

        val masjidAddress = prefs.getString(KEY_MASJID_ADDRESS, null)?.ifBlank { null }
            ?: if (isUrdu) "لیاقت بازار، ایم اے جناح روڈ، کراچی" else "Liaquat Bazar, Karachi, Pakistan"

        // Default timings if not yet configured
        val fajrRaw = prefs.getString(KEY_FAJR, "05:45")?.ifBlank { "05:45" } ?: "05:45"
        val zuhrRaw = prefs.getString(KEY_ZUHR, "12:30")?.ifBlank { "12:30" } ?: "12:30"
        val asrRaw = prefs.getString(KEY_ASR, "16:15")?.ifBlank { "16:15" } ?: "16:15"
        val maghribRaw = prefs.getString(KEY_MAGHRIB, "17:52")?.ifBlank { "17:52" } ?: "17:52"
        val ishaRaw = prefs.getString(KEY_ISHA, "19:15")?.ifBlank { "19:15" } ?: "19:15"

        val globalOffset = prefs.getInt(KEY_GLOBAL_OFFSET, 0)
        val personalOffset = prefs.getInt(KEY_PERSONAL_OFFSET, 0)
        val todayHijri = HijriCalendarUtil.todayHijri(globalOffset, personalOffset)

        val nextInfo: NextPrayerInfo = TimeUtils.nextPrayer(fajrRaw, zuhrRaw, asrRaw, maghribRaw, ishaRaw)
            ?: NextPrayerInfo("maghrib", maghribRaw, 25)

        val prayerNameUrdu = when (nextInfo.key.lowercase()) {
            "fajr" -> "فجر"
            "zuhr" -> "ظہر"
            "asr" -> "عصر"
            "maghrib" -> "مغرب"
            "isha" -> "عشاء"
            else -> "مغرب"
        }

        val prayerNameEn = when (nextInfo.key.lowercase()) {
            "fajr" -> "Fajr"
            "zuhr" -> "Zuhr"
            "asr" -> "Asr"
            "maghrib" -> "Maghrib"
            "isha" -> "Isha"
            else -> "Maghrib"
        }

        val countdownMins = nextInfo.minutesRemaining
        val countdownTextUrdu = if (countdownMins >= 60) {
            val h = countdownMins / 60
            val m = countdownMins % 60
            if (m > 0) "$h گھنٹے $m منٹ باقی" else "$h گھنٹے باقی"
        } else {
            "$countdownMins منٹ باقی"
        }

        val countdownTextEn = TimeUtils.formatCountdown(countdownMins) + " left"

        return WidgetPrayerSnapshot(
            masjidName = masjidName,
            masjidAddress = masjidAddress,
            hijriDateUrdu = todayHijri.format(isUrdu = true),
            hijriDateEnglish = todayHijri.format(isUrdu = false),
            nextPrayerKey = nextInfo.key.lowercase(),
            nextPrayerNameUrdu = prayerNameUrdu,
            nextPrayerNameEn = prayerNameEn,
            nextPrayerTime12h = TimeUtils.format12Hour(nextInfo.time24h),
            countdownTextUrdu = countdownTextUrdu,
            countdownTextEn = countdownTextEn,
            fajrTime12h = TimeUtils.format12Hour(fajrRaw),
            zuhrTime12h = TimeUtils.format12Hour(zuhrRaw),
            asrTime12h = TimeUtils.format12Hour(asrRaw),
            maghribTime12h = TimeUtils.format12Hour(maghribRaw),
            ishaTime12h = TimeUtils.format12Hour(ishaRaw),
            isUrdu = isUrdu
        )
    }

    // Calendar month offset management per widget
    fun getCalendarMonthOffset(context: Context, appWidgetId: Int): Int =
        getPrefs(context).getInt(KEY_CAL_OFFSET_PREFIX + appWidgetId, 0)

    fun setCalendarMonthOffset(context: Context, appWidgetId: Int, offset: Int) {
        getPrefs(context).edit().putInt(KEY_CAL_OFFSET_PREFIX + appWidgetId, offset).apply()
    }

    fun resetCalendarMonthOffset(context: Context, appWidgetId: Int) {
        getPrefs(context).edit().remove(KEY_CAL_OFFSET_PREFIX + appWidgetId).apply()
    }

    fun getTotalHijriOffset(context: Context): Int {
        val prefs = getPrefs(context)
        return prefs.getInt(KEY_GLOBAL_OFFSET, 0) + prefs.getInt(KEY_PERSONAL_OFFSET, 0)
    }
}
