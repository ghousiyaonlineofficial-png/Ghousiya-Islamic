package com.example

import com.example.data.AppUpdateSettings
import com.example.data.BrandingSettings
import com.example.ui.components.isForceUpdateRequired
import com.example.ui.components.isUpdateAvailable
import com.example.ui.components.resolveSafeUpdateUrl
import com.example.ui.navigation.Routes
import com.example.utils.HijriCalendarUtil
import com.example.utils.QiblaCalculator
import com.example.utils.TimeUtils
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class ExampleUnitTest {

    @Test
    fun qiblaCalculator_returnsAccurateBearingsAndDistances() {
        val lahore = QiblaCalculator.calculate(31.5204, 74.3587)
        assertTrue("Lahore bearing should be ~260°, got ${lahore.bearingDegrees}", lahore.bearingDegrees in 257.0..264.0)
        assertTrue("Lahore distance should be ~3500-3700 km, got ${lahore.distanceKm}", lahore.distanceKm in 3400.0..3800.0)
        assertEquals("W", lahore.cardinalEn)

        val karachi = QiblaCalculator.calculate(24.8607, 67.0011)
        assertTrue("Karachi bearing should be ~267°, got ${karachi.bearingDegrees}", karachi.bearingDegrees in 264.0..271.0)

        val london = QiblaCalculator.calculate(51.5074, -0.1278)
        assertTrue("London bearing should be ~119°, got ${london.bearingDegrees}", london.bearingDegrees in 116.0..122.0)

        val newYork = QiblaCalculator.calculate(40.7128, -74.0060)
        assertTrue("New York bearing should be ~58°, got ${newYork.bearingDegrees}", newYork.bearingDegrees in 55.0..62.0)

        val atKaaba = QiblaCalculator.calculate(QiblaCalculator.KAABA_LAT, QiblaCalculator.KAABA_LNG)
        assertTrue("Distance at Kaaba should be ~0 km", atKaaba.distanceKm < 0.1)
    }

    @Test
    fun qiblaCalculator_cardinalDirectionsWrapProperly() {
        assertEquals("N", QiblaCalculator.cardinalDirection(0.0))
        assertEquals("N", QiblaCalculator.cardinalDirection(359.0))
        assertEquals("E", QiblaCalculator.cardinalDirection(90.0))
        assertEquals("S", QiblaCalculator.cardinalDirection(180.0))
        assertEquals("W", QiblaCalculator.cardinalDirection(270.0))
    }

    @Test
    fun hijriCalendar_formatsAndAppliesGlobalPlusPersonalOffset() {
        val base = HijriCalendarUtil.fromGregorian(2026, Calendar.MARCH, 20, totalOffsetDays = 0)
        val plusOne = HijriCalendarUtil.fromGregorian(2026, Calendar.MARCH, 20, totalOffsetDays = 1)
        val minusOne = HijriCalendarUtil.fromGregorian(2026, Calendar.MARCH, 20, totalOffsetDays = -1)

        assertTrue(base.month in 1..12)
        assertTrue(base.day in 1..30)
        assertTrue(base.year >= 1440)
        assertTrue("Plus-one offset must differ from base date", plusOne != base)
        assertTrue("Minus-one offset must differ from base date", minusOne != base)

        val formattedEn = base.format(isUrdu = false)
        val formattedUr = base.format(isUrdu = true)
        assertTrue(formattedEn.endsWith("AH"))
        assertTrue(formattedUr.endsWith("ھ"))

        val grid = HijriCalendarUtil.buildMonthGrid(2026, Calendar.MARCH, totalOffsetDays = 0)
        assertEquals(42, grid.size)
        assertEquals(31, grid.count { it.isCurrentMonth })
    }

    @Test
    fun timeUtils_validatesAndFormatsPrayerTimes() {
        assertEquals(5 to 15, TimeUtils.parseHourMinute("05:15"))
        assertEquals(23 to 59, TimeUtils.parseHourMinute("23:59"))
        assertNull(TimeUtils.parseHourMinute("24:00"))
        assertNull(TimeUtils.parseHourMinute("5:15"))
        assertNull(TimeUtils.parseHourMinute("12:60"))

        assertEquals("12:00 AM", TimeUtils.format12Hour("00:00"))
        assertEquals("5:30 AM", TimeUtils.format12Hour("05:30"))
        assertEquals("12:15 PM", TimeUtils.format12Hour("12:15"))
        assertEquals("7:45 PM", TimeUtils.format12Hour("19:45"))

        assertEquals("00:59", TimeUtils.formatHHmm(-1, 75))
        assertEquals("23:05", TimeUtils.formatHHmm(25, 5))

        assertEquals("45m", TimeUtils.formatCountdown(45))
        assertEquals("2h 15m", TimeUtils.formatCountdown(135))

        assertEquals("450 m", TimeUtils.formatDistance(0.45))
        assertEquals("3.5 km", TimeUtils.formatDistance(3.5))

        val next = TimeUtils.nextPrayer("05:00", "12:30", "16:15", "18:45", "20:15")
        assertNotNull(next)
        assertTrue(next!!.minutesRemaining > 0)
    }

    @Test
    fun navigationRoutes_containNoAdminRoutes() {
        val routes = listOf(
            Routes.HOME,
            Routes.MASJIDS,
            Routes.QURAN,
            Routes.QIBLA,
            Routes.PROFILE,
            Routes.TASBEEH,
            Routes.HIJRI,
            Routes.RAMADAN,
            Routes.NOTIFICATIONS,
            Routes.MY_REQUESTS,
            Routes.SUBMIT_MASJID,
            Routes.MASJID_DETAIL,
            Routes.SUBMIT_TIMING
        )
        routes.forEach { route ->
            assertFalse("User app must not expose admin route: $route", route.contains("admin", ignoreCase = true))
        }
    }

    @Test
    fun appUpdateHelpers_gateVersionsAndHttpsUrlsCorrectly() {
        val sameBuild = AppUpdateSettings(updateEnabled = true, latestVersionCode = BuildConfig.VERSION_CODE)
        assertFalse(isUpdateAvailable(sameBuild))

        val newerBuild = AppUpdateSettings(
            updateEnabled = true,
            latestVersionCode = BuildConfig.VERSION_CODE + 1,
            forceUpdate = true,
            updateUrl = "https://play.google.com/store/apps/details?id=com.ghousiya.islamic"
        )
        assertTrue(isUpdateAvailable(newerBuild))
        assertTrue(isForceUpdateRequired(newerBuild))
        assertEquals(
            "https://play.google.com/store/apps/details?id=com.ghousiya.islamic",
            resolveSafeUpdateUrl(newerBuild, BrandingSettings())
        )

        val unsafeUrlFallback = AppUpdateSettings(
            updateEnabled = true,
            latestVersionCode = BuildConfig.VERSION_CODE + 1,
            updateUrl = "http://insecure.example.com/app.apk"
        )
        assertEquals(
            "https://drive.google.com/file/d/abc/view",
            resolveSafeUpdateUrl(
                unsafeUrlFallback,
                BrandingSettings(androidApkUrl = "https://drive.google.com/file/d/abc/view")
            )
        )
    }
}
