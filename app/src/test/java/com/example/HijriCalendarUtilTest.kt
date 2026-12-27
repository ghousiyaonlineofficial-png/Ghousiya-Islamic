package com.example

import com.example.utils.HijriCalendarUtil
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class HijriCalendarUtilTest {

    @Test
    fun roundTrip_gregorianToHijriToGregorian_matchesAcrossOffsets() {
        val sampleDates = listOf(
            Triple(2025, Calendar.JANUARY, 1),
            Triple(2025, Calendar.MARCH, 30),
            Triple(2026, Calendar.FEBRUARY, 18),
            Triple(2026, Calendar.DECEMBER, 27),
            Triple(2027, Calendar.AUGUST, 14)
        )
        val offsets = listOf(-2, -1, 0, 1, 2)

        for ((y, m, d) in sampleDates) {
            for (offset in offsets) {
                val hijri = HijriCalendarUtil.fromGregorian(y, m, d, offset)
                val back = HijriCalendarUtil.hijriToGregorian(hijri.year, hijri.month, hijri.day, offset)
                assertEquals(
                    "Year mismatch for $y-${m + 1}-$d offset=$offset hijri=$hijri",
                    y,
                    back.get(Calendar.YEAR)
                )
                assertEquals(
                    "Month mismatch for $y-${m + 1}-$d offset=$offset hijri=$hijri",
                    m,
                    back.get(Calendar.MONTH)
                )
                assertEquals(
                    "Day mismatch for $y-${m + 1}-$d offset=$offset hijri=$hijri",
                    d,
                    back.get(Calendar.DAY_OF_MONTH)
                )
            }
        }
    }

    @Test
    fun hijriMonthLength_is29Or30() {
        for (year in 1440..1455) {
            for (month in 1..12) {
                val len = HijriCalendarUtil.hijriMonthLength(year, month)
                assertTrue("Invalid length $len for $year-$month", len == 29 || len == 30)
            }
        }
    }
}
