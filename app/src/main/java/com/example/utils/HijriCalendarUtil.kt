package com.example.utils

import java.util.Calendar
import java.util.Locale
import kotlin.math.floor

data class HijriDate(
    val day: Int,
    val month: Int, // 1..12
    val year: Int
) {
    fun monthName(isUrdu: Boolean): String =
        if (isUrdu) HijriCalendarUtil.MONTHS_UR.getOrElse(month - 1) { "" }
        else HijriCalendarUtil.MONTHS_EN.getOrElse(month - 1) { "" }

    fun format(isUrdu: Boolean): String =
        "$day ${monthName(isUrdu)} $year ${if (isUrdu) "ھ" else "AH"}"

    fun shortFormat(isUrdu: Boolean): String =
        "$day ${monthName(isUrdu)}"
}

data class CalendarDayCell(
    val gregorianYear: Int,
    val gregorianMonth: Int, // 0..11
    val gregorianDay: Int,
    val hijri: HijriDate,
    val isCurrentMonth: Boolean,
    val isToday: Boolean
)

/**
 * Pure algorithmic Kuwaiti / tabular Islamic calendar converter (API 24+ compatible, no desugaring required).
 * Applies globalOffset (Super Admin) + personalOffset (local device only).
 */
object HijriCalendarUtil {

    val MONTHS_EN = listOf(
        "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani",
        "Jumada al-Ula", "Jumada al-Thani", "Rajab", "Sha'ban",
        "Ramadan", "Shawwal", "Dhul Qa'dah", "Dhul Hijjah"
    )

    val MONTHS_UR = listOf(
        "محرم الحرام", "صفر المظفر", "ربیع الاول", "ربیع الثانی",
        "جمادی الاولیٰ", "جمادی الثانیہ", "رجب المرجب", "شعبان المعظم",
        "رمضان المبارک", "شوال المکرم", "ذی القعدہ", "ذی الحجہ"
    )

    val WEEKDAYS_EN = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
    val WEEKDAYS_UR = listOf("اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ")

    private val GREG_MONTHS_EN = listOf(
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    )
    private val GREG_MONTHS_UR = listOf(
        "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
        "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"
    )

    fun gregorianMonthName(monthIndex: Int, isUrdu: Boolean): String =
        if (isUrdu) GREG_MONTHS_UR.getOrElse(monthIndex) { "" }
        else GREG_MONTHS_EN.getOrElse(monthIndex) { "" }

    fun formatGregorianDate(cal: Calendar, isUrdu: Boolean): String {
        val dayName = if (isUrdu) WEEKDAYS_UR[cal.get(Calendar.DAY_OF_WEEK) - 1]
        else WEEKDAYS_EN[cal.get(Calendar.DAY_OF_WEEK) - 1]
        val day = cal.get(Calendar.DAY_OF_MONTH)
        val month = gregorianMonthName(cal.get(Calendar.MONTH), isUrdu)
        val year = cal.get(Calendar.YEAR)
        return String.format(Locale.US, "%s, %d %s %d", dayName, day, month, year)
    }

    fun fromGregorian(
        year: Int,
        monthZeroBased: Int,
        day: Int,
        totalOffsetDays: Int = 0
    ): HijriDate {
        val cal = Calendar.getInstance().apply {
            clear()
            set(year, monthZeroBased, day, 12, 0, 0)
            add(Calendar.DAY_OF_MONTH, totalOffsetDays)
        }
        return gregorianToHijri(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH) + 1,
            cal.get(Calendar.DAY_OF_MONTH)
        )
    }

    fun todayHijri(globalOffset: Int, personalOffset: Int): HijriDate {
        val cal = Calendar.getInstance()
        return fromGregorian(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH),
            globalOffset + personalOffset
        )
    }

    fun buildMonthGrid(
        year: Int,
        monthZeroBased: Int,
        totalOffsetDays: Int
    ): List<CalendarDayCell> {
        val today = Calendar.getInstance()
        val first = Calendar.getInstance().apply {
            clear()
            set(year, monthZeroBased, 1, 12, 0, 0)
        }
        val firstDayOfWeek = first.get(Calendar.DAY_OF_WEEK) - 1 // 0 = Sun
        val start = (first.clone() as Calendar).apply {
            add(Calendar.DAY_OF_MONTH, -firstDayOfWeek)
        }
        val cells = ArrayList<CalendarDayCell>(42)
        for (i in 0 until 42) {
            val y = start.get(Calendar.YEAR)
            val m = start.get(Calendar.MONTH)
            val d = start.get(Calendar.DAY_OF_MONTH)
            val isToday = y == today.get(Calendar.YEAR) &&
                m == today.get(Calendar.MONTH) &&
                d == today.get(Calendar.DAY_OF_MONTH)
            cells.add(
                CalendarDayCell(
                    gregorianYear = y,
                    gregorianMonth = m,
                    gregorianDay = d,
                    hijri = fromGregorian(y, m, d, totalOffsetDays),
                    isCurrentMonth = (m == monthZeroBased && y == year),
                    isToday = isToday
                )
            )
            start.add(Calendar.DAY_OF_MONTH, 1)
        }
        return cells
    }

    /**
     * Converts Gregorian date (1-based month) to Hijri using standard Julian Day calculation.
     */
    private fun gregorianToHijri(year: Int, month: Int, day: Int): HijriDate {
        var y = year.toDouble()
        var m = month.toDouble()
        if (m < 3) {
            y -= 1
            m += 12
        }
        val a = floor(y / 100.0)
        val b = 2.0 - a + floor(a / 4.0)
        val jd = floor(365.25 * (y + 4716.0)) + floor(30.6001 * (m + 1.0)) + day + b - 1524.5

        val z = floor(jd + 0.5)
        var l = z - 1948440.0 + 10632.0
        val n = floor((l - 1.0) / 10631.0)
        l = l - 10631.0 * n + 354.0
        val j = (floor((10985.0 - l) / 5316.0)) * (floor((50.0 * l) / 17719.0)) +
            (floor(l / 5670.0)) * (floor((43.0 * l) / 15238.0))
        l = l - (floor((30.0 - j) / 15.0)) * (floor((17719.0 * j) / 50.0)) -
            (floor(j / 16.0)) * (floor((15238.0 * j) / 43.0)) + 29.0
        val hijriMonth = floor((24.0 * l) / 709.0).toInt().coerceIn(1, 12)
        val hijriDay = (l - floor((709.0 * hijriMonth) / 24.0)).toInt().coerceIn(1, 30)
        val hijriYear = (30.0 * n + j - 30.0).toInt()
        return HijriDate(day = hijriDay, month = hijriMonth, year = hijriYear)
    }
}
