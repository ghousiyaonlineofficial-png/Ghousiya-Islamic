package com.example.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject

data class QuranAyah(
    val numberInSurah: Int,
    val globalNumber: Int,
    val juz: Int,
    val page: Int,
    val text: String,
    val surahNumber: Int,
    val surahNameAr: String
)

data class QuranSurah(
    val number: Int,
    val nameArabic: String,
    val nameEnglish: String,
    val revelationType: String,
    val ayahs: List<QuranAyah>
)

data class QuranParaInfo(
    val number: Int,
    val nameArabic: String,
    val startingSurahNumber: Int,
    val startingSurahNameAr: String,
    val startingAyahNumber: Int,
    val totalAyahs: Int
)

/**
 * Loads the complete, verified Uthmani Arabic Quran Majeed (114 Surahs, 6,236 Ayahs, 30 Paras)
 * bundled in assets/quran_uthmani.json (source: api.alquran.cloud/v1/quran/quran-uthmani).
 * Strictly Arabic text only — zero translations, zero alterations to Quranic text.
 */
class QuranRepository(private val appContext: Context) {

    private val mutex = Mutex()
    @Volatile
    private var cachedSurahs: List<QuranSurah>? = null
    @Volatile
    private var cachedParas: List<QuranParaInfo>? = null

    suspend fun getAllSurahs(): List<QuranSurah> = withContext(Dispatchers.IO) {
        cachedSurahs?.let { return@withContext it }
        mutex.withLock {
            cachedSurahs?.let { return@withContext it }
            val jsonText = appContext.assets.open("quran_uthmani.json")
                .bufferedReader(Charsets.UTF_8)
                .use { it.readText() }
            val root = JSONObject(jsonText)
            val arr = root.getJSONArray("surahs")
            val result = ArrayList<QuranSurah>(arr.length())
            for (i in 0 until arr.length()) {
                val s = arr.getJSONObject(i)
                val sNum = s.getInt("n")
                val sAr = s.getString("ar")
                val sEn = s.getString("en")
                val rt = s.getString("rt")
                val aArr = s.getJSONArray("ayahs")
                val ayahs = ArrayList<QuranAyah>(aArr.length())
                for (j in 0 until aArr.length()) {
                    val a = aArr.getJSONObject(j)
                    val ayahNum = a.getInt("n")
                    // Strip only UTF-8 BOM and redundant Bismillah prefix prepended by alquran.cloud to Ayah 1 (Surahs 2..114 except 9)
                    val arabicText = stripRedundantBismillah(
                        text = a.getString("t").removePrefix("\uFEFF"),
                        surahNumber = sNum,
                        numberInSurah = ayahNum
                    )
                    ayahs.add(
                        QuranAyah(
                            numberInSurah = ayahNum,
                            globalNumber = a.getInt("g"),
                            juz = a.getInt("j"),
                            page = a.getInt("p"),
                            text = arabicText,
                            surahNumber = sNum,
                            surahNameAr = sAr
                        )
                    )
                }
                result.add(
                    QuranSurah(
                        number = sNum,
                        nameArabic = sAr,
                        nameEnglish = sEn,
                        revelationType = rt,
                        ayahs = ayahs
                    )
                )
            }
            cachedSurahs = result
            result
        }
    }

    suspend fun getParaIndex(): List<QuranParaInfo> = withContext(Dispatchers.IO) {
        cachedParas?.let { return@withContext it }
        val surahs = getAllSurahs()
        val grouped = surahs.flatMap { it.ayahs }.groupBy { it.juz }
        val list = (1..30).mapNotNull { juzNum ->
            val ayahs = grouped[juzNum] ?: return@mapNotNull null
            val first = ayahs.first()
            QuranParaInfo(
                number = juzNum,
                nameArabic = PARA_NAMES_AR.getOrElse(juzNum - 1) { "الجزء $juzNum" },
                startingSurahNumber = first.surahNumber,
                startingSurahNameAr = first.surahNameAr,
                startingAyahNumber = first.numberInSurah,
                totalAyahs = ayahs.size
            )
        }
        cachedParas = list
        list
    }

    suspend fun getSurahByNumber(number: Int): QuranSurah? =
        getAllSurahs().firstOrNull { it.number == number }

    suspend fun getAyahsByPara(paraNumber: Int): List<QuranAyah> =
        getAllSurahs().flatMap { it.ayahs }.filter { it.juz == paraNumber }

    companion object {
        const val BISMILLAH_UTHMANI = "\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064E\u0647\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650"

        private const val BISMILLAH_PREFIX_1 =
            "\u0628\u0650\u0633\u0652\u0645\u0650\u0020\u0671\u0644\u0644\u0651\u064e\u0647\u0650\u0020\u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650\u0020\u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650\u0020"
        private const val BISMILLAH_PREFIX_2 =
            "\u0628\u0651\u0650\u0633\u0652\u0645\u0650\u0020\u0671\u0644\u0644\u0651\u064e\u0647\u0650\u0020\u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650\u0020\u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650\u0020"

        fun stripRedundantBismillah(text: String, surahNumber: Int, numberInSurah: Int): String {
            if (surahNumber == 1 || surahNumber == 9 || numberInSurah != 1) return text
            return when {
                text.startsWith(BISMILLAH_PREFIX_1) -> text.removePrefix(BISMILLAH_PREFIX_1)
                text.startsWith(BISMILLAH_PREFIX_2) -> text.removePrefix(BISMILLAH_PREFIX_2)
                else -> text
            }.trimStart()
        }

        val PARA_NAMES_AR = listOf(
            "الم", "سَيَقُولُ", "تِلْكَ ٱلرُّسُلُ", "لَن تَنَالُوا۟", "وَٱلْمُحْصَنَٰتُ",
            "لَا يُحِبُّ ٱللَّهُ", "وَإِذَا سَمِعُوا۟", "وَلَوْ أَنَّنَا", "قَالَ ٱلْمَلَأُ", "وَٱعْلَمُوٓا۟",
            "يَعْتَذِرُونَ", "وَمَا مِن دَآبَّةٍ", "وَمَا أُبَرِّئُ", "رُّبَمَا", "سُبْحَٰنَ ٱلَّذِىٓ",
            "قَالَ أَلَمْ", "ٱقْتَرَبَ لِلنَّاسِ", "قَدْ أَفْلَحَ", "وَقَالَ ٱلَّذِينَ", "أَمَّنْ خَلَقَ",
            "ٱتْلُ مَآ أُوحِىَ", "وَمَن يَقْنُتْ", "وَمَا لِىَ", "فَمَنْ أَظْلَمُ", "إِلَيْهِ يُرَدُّ",
            "حمٓ", "قَالَ فَمَا خَطْبُكُمْ", "قَدْ سَمِعَ ٱللَّهُ", "تَبَٰرَكَ ٱلَّذِى", "عَمَّ يَتَسَآءَلُونَ"
        )
    }
}
