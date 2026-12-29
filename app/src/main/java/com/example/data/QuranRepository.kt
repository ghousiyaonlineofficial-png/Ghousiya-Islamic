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
    val surahNameAr: String,
    val translation: String? = null
)

data class QuranSurah(
    val number: Int,
    val nameArabic: String,
    val nameEnglish: String,
    val revelationType: String,
    val ayahs: List<QuranAyah>,
    val isCustomOfficial: Boolean = false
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
    private var cachedSourceKey: String? = null
    @Volatile
    private var cachedParas: List<QuranParaInfo>? = null

    suspend fun getAllSurahs(
        remoteJsonUrl: String? = null,
        checksumSha256: String? = null
    ): List<QuranSurah> = withContext(Dispatchers.IO) {
        val cleanRemoteUrl = remoteJsonUrl?.trim()?.takeIf { it.startsWith("https://") }
        val sourceKey = if (cleanRemoteUrl != null) "$cleanRemoteUrl|${checksumSha256 ?: ""}" else "bundled"
        if (cachedSourceKey == sourceKey && cachedSurahs != null) {
            return@withContext cachedSurahs!!
        }
        mutex.withLock {
            if (cachedSourceKey == sourceKey && cachedSurahs != null) {
                return@withContext cachedSurahs!!
            }
            val jsonText = if (cleanRemoteUrl != null) {
                fetchAndCacheRemoteJson(cleanRemoteUrl, sourceKey)
                    ?: readBundledJson()
            } else {
                readBundledJson()
            }
            val parsed = runCatching { parseSurahsJson(jsonText) }
                .getOrNull()
                ?.takeIf { it.isNotEmpty() }
                ?: parseSurahsJson(readBundledJson())

            cachedSurahs = parsed
            cachedParas = null
            cachedSourceKey = sourceKey
            parsed
        }
    }

    private fun readBundledJson(): String =
        appContext.assets.open("quran_uthmani.json")
            .bufferedReader(Charsets.UTF_8)
            .use { it.readText() }

    private fun fetchAndCacheRemoteJson(url: String, sourceKey: String): String? {
        val safeHash = sourceKey.hashCode().toUInt().toString(16)
        val cacheFile = java.io.File(appContext.filesDir, "quran_remote_$safeHash.json")
        if (cacheFile.exists() && cacheFile.length() > 100L) {
            return runCatching { cacheFile.readText(Charsets.UTF_8) }.getOrNull()
        }
        return runCatching {
            val conn = java.net.URL(url).openConnection() as java.net.HttpURLConnection
            conn.connectTimeout = 15000
            conn.readTimeout = 30000
            conn.instanceFollowRedirects = true
            try {
                if (conn.responseCode !in 200..299) return null
                val text = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                if (text.length > 100) {
                    runCatching { cacheFile.writeText(text, Charsets.UTF_8) }
                }
                text
            } finally {
                conn.disconnect()
            }
        }.getOrNull()
    }

    private fun parseSurahsJson(jsonText: String): List<QuranSurah> {
        val root = JSONObject(jsonText)
        val arr = when {
            root.has("surahs") -> root.getJSONArray("surahs")
            root.has("data") && root.getJSONObject("data").has("surahs") ->
                root.getJSONObject("data").getJSONArray("surahs")
            else -> return emptyList()
        }
        val result = ArrayList<QuranSurah>(arr.length())
        for (i in 0 until arr.length()) {
            val s = arr.getJSONObject(i)
            val sNum = if (s.has("n")) s.getInt("n") else s.optInt("number", i + 1)
            val sAr = s.optString("ar").ifBlank { s.optString("name") }
            val sEn = s.optString("en").ifBlank { s.optString("englishName", "Surah $sNum") }
            val rt = s.optString("rt").ifBlank { s.optString("revelationType", "Meccan") }
            val aArr = s.optJSONArray("ayahs") ?: continue
            val ayahs = ArrayList<QuranAyah>(aArr.length())
            for (j in 0 until aArr.length()) {
                val a = aArr.getJSONObject(j)
                val ayahNum = if (a.has("n")) a.getInt("n") else a.optInt("numberInSurah", j + 1)
                val rawText = if (a.has("t")) a.getString("t") else a.optString("text", "")
                val arabicText = stripRedundantBismillah(
                    text = rawText.removePrefix("\uFEFF"),
                    surahNumber = sNum,
                    numberInSurah = ayahNum
                )
                ayahs.add(
                    QuranAyah(
                        numberInSurah = ayahNum,
                        globalNumber = if (a.has("g")) a.getInt("g") else a.optInt("number", j + 1),
                        juz = (if (a.has("j")) a.getInt("j") else a.optInt("juz", 1)).coerceIn(1, 30),
                        page = if (a.has("p")) a.getInt("p") else a.optInt("page", 1),
                        text = arabicText,
                        surahNumber = sNum,
                        surahNameAr = sAr
                    )
                )
            }
            if (sNum in 1..114 && ayahs.isNotEmpty()) {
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
        }
        return result.sortedBy { it.number }
    }

    suspend fun getParaIndex(): List<QuranParaInfo> = withContext(Dispatchers.IO) {
        cachedParas?.let { return@withContext it }
        val surahs = cachedSurahs ?: getAllSurahs()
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
