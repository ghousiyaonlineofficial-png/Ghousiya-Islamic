package com.example.utils

import java.util.Calendar
import java.util.Locale
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

data class NextPrayerInfo(
    val key: String,
    val time24h: String,
    val minutesRemaining: Int
)

object TimeUtils {

    fun parseHourMinute(time24h: String): Pair<Int, Int>? {
        val match = Regex("^([01][0-9]|2[0-3]):([0-5][0-9])$").matchEntire(time24h.trim())
            ?: return null
        return match.groupValues[1].toInt() to match.groupValues[2].toInt()
    }

    fun format12Hour(time24h: String): String {
        val (h, m) = parseHourMinute(time24h) ?: return time24h
        val amPm = if (h < 12) "AM" else "PM"
        val displayH = when {
            h == 0 -> 12
            h > 12 -> h - 12
            else -> h
        }
        return String.format(Locale.US, "%d:%02d %s", displayH, m, amPm)
    }

    fun formatHHmm(hour: Int, minute: Int): String =
        String.format(Locale.US, "%02d:%02d", hour.coerceIn(0, 23), minute.coerceIn(0, 59))

    fun nextPrayer(
        fajr: String,
        zuhr: String,
        asr: String,
        maghrib: String,
        isha: String
    ): NextPrayerInfo? {
        val prayers = listOf(
            "fajr" to fajr,
            "zuhr" to zuhr,
            "asr" to asr,
            "maghrib" to maghrib,
            "isha" to isha
        )
        val now = Calendar.getInstance()
        val nowMins = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        for ((key, timeStr) in prayers) {
            val (h, m) = parseHourMinute(timeStr) ?: continue
            val total = h * 60 + m
            if (total > nowMins) {
                return NextPrayerInfo(key, timeStr, total - nowMins)
            }
        }
        val (fh, fm) = parseHourMinute(fajr) ?: return null
        return NextPrayerInfo("fajr", fajr, (24 * 60 - nowMins) + fh * 60 + fm)
    }

    fun formatCountdown(minutes: Int): String {
        val h = minutes / 60
        val m = minutes % 60
        return if (h > 0) "${h}h ${m}m" else "${m}m"
    }

    fun haversineDistanceKm(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
        val r = 6371.0
        val dLat = (lat2 - lat1) * PI / 180.0
        val dLon = (lon2 - lon1) * PI / 180.0
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(lat1 * PI / 180.0) * cos(lat2 * PI / 180.0) *
            sin(dLon / 2) * sin(dLon / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return r * c
    }

    fun formatDistance(km: Double): String =
        if (km < 1.0) String.format(Locale.US, "%d m", (km * 1000).toInt())
        else String.format(Locale.US, "%.1f km", km)
}
