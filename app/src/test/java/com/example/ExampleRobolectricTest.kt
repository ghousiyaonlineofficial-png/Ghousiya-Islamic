package com.example

import android.content.Context
import androidx.core.content.ContextCompat
import androidx.test.core.app.ApplicationProvider
import com.example.data.QuranRepository
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    @Test
    fun appResources_matchBrandIdentityAndSharedBackend() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertEquals("Ghousiya Islamic", context.getString(R.string.app_name))
        assertEquals("com.ghousiya.islamic", context.packageName)

        val dbId = context.getString(R.string.firestore_database_id)
        assertTrue("Expected shared Firestore database ID", dbId.startsWith("ai-studio-android-ghousiya-"))

        val splash = ContextCompat.getDrawable(context, R.drawable.bg_splash)
        assertNotNull("Expected branded emerald splash drawable to resolve", splash)
    }

    @Test
    fun quranRepository_loadsCompleteArabicOnlyUthmaniQuran() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val repo = QuranRepository(context)

        val surahs = repo.getAllSurahs()
        assertEquals("Quran must contain exactly 114 Surahs", 114, surahs.size)
        assertEquals((1..114).toList(), surahs.map { it.number })

        val allAyahs = surahs.flatMap { it.ayahs }
        assertEquals("Quran must contain exactly 6,236 Ayahs", 6236, allAyahs.size)
        assertEquals((1..6236).toList(), allAyahs.map { it.globalNumber })

        val latinRegex = Regex("[A-Za-z]")
        allAyahs.forEach { ayah ->
            assertTrue("Ayah ${ayah.globalNumber} must not be blank", ayah.text.isNotBlank())
            assertFalse(
                "Ayah ${ayah.globalNumber} (Surah ${ayah.surahNumber}:${ayah.numberInSurah}) must be Arabic only without Latin translation text",
                latinRegex.containsMatchIn(ayah.text)
            )
            assertTrue("Ayah ${ayah.globalNumber} must belong to Juz 1..30", ayah.juz in 1..30)
        }

        val paras = repo.getParaIndex()
        assertEquals("Quran must contain exactly 30 Paras", 30, paras.size)
        assertEquals((1..30).toList(), paras.map { it.number })
        assertEquals(1, paras.first().startingSurahNumber)
        assertEquals(1, paras.first().startingAyahNumber)

        val fatihaAyah1 = surahs.first { it.number == 1 }.ayahs.first().text
        assertTrue("Al-Fatiha ayah 1 must remain Bismillah", fatihaAyah1.contains("\u0628\u0650\u0633\u0652\u0645\u0650"))

        val baqarahAyah1 = surahs.first { it.number == 2 }.ayahs.first().text
        assertFalse("Al-Baqarah ayah 1 must not duplicate header Bismillah", baqarahAyah1.contains("\u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650"))

        val atTinAyah1 = surahs.first { it.number == 95 }.ayahs.first().text
        assertFalse("At-Tin ayah 1 must not contain duplicate Bismillah with shaddah typo", atTinAyah1.startsWith("\u0628\u0651\u0650\u0633\u0652\u0645\u0650"))
    }
}
