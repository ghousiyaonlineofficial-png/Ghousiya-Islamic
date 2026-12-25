package com.example.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.FormatSize
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.QuranAyah
import com.example.data.QuranParaInfo
import com.example.data.QuranRepository
import com.example.data.QuranSurah
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.AmiriArabicFamily
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald900
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700

/**
 * Complete Arabic Quran Majeed reader (114 Surahs, 30 Paras).
 * Strictly Arabic text ONLY — zero Urdu or English translations.
 */
@Composable
fun QuranScreen(
    surahs: List<QuranSurah>,
    paras: List<QuranParaInfo>,
    isLoading: Boolean,
    lastReadSurah: Int,
    lastReadAyah: Int,
    fontSizeSp: Int,
    onLoadQuran: () -> Unit,
    onChangeFontSize: (Int) -> Unit,
    onBookmark: (Int, Int) -> Unit,
    onBack: (() -> Unit)? = null
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current

    LaunchedEffect(Unit) { onLoadQuran() }

    var activeTab by remember { mutableIntStateOf(0) } // 0 = Surahs, 1 = Paras
    var searchQuery by remember { mutableStateOf("") }
    var selectedSurah by remember { mutableStateOf<QuranSurah?>(null) }
    var selectedPara by remember { mutableStateOf<QuranParaInfo?>(null) }

    if (selectedSurah != null) {
        val surah = selectedSurah!!
        BackHandler { selectedSurah = null }
        QuranArabicReaderView(
            title = surah.nameArabic,
            ayahs = surah.ayahs,
            showHeaderBismillah = surah.number != 1 && surah.number != 9,
            fontSizeSp = fontSizeSp,
            onChangeFontSize = onChangeFontSize,
            onAyahTap = { ayah ->
                onBookmark(ayah.surahNumber, ayah.numberInSurah)
                Toast.makeText(context, "${strings.bookmarkedToast}: ${ayah.surahNumber}:${ayah.numberInSurah}", Toast.LENGTH_SHORT).show()
            },
            onBack = { selectedSurah = null }
        )
        return
    }

    if (selectedPara != null) {
        val para = selectedPara!!
        BackHandler { selectedPara = null }
        val paraAyahs = remember(surahs, para.number) {
            surahs.flatMap { it.ayahs }.filter { it.juz == para.number }
        }
        QuranArabicReaderView(
            title = "الجزء ${toArabicDigits(para.number)} — ${para.nameArabic}",
            ayahs = paraAyahs,
            showHeaderBismillah = false,
            fontSizeSp = fontSizeSp,
            onChangeFontSize = onChangeFontSize,
            onAyahTap = { ayah ->
                onBookmark(ayah.surahNumber, ayah.numberInSurah)
                Toast.makeText(context, "${strings.bookmarkedToast}: ${ayah.surahNumber}:${ayah.numberInSurah}", Toast.LENGTH_SHORT).show()
            },
            onBack = { selectedPara = null }
        )
        return
    }

    val filteredSurahs = remember(surahs, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) surahs
        else surahs.filter {
            it.nameArabic.contains(q) ||
                it.nameEnglish.lowercase().contains(q) ||
                it.number.toString() == q
        }
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.arabicQuran, onBack = onBack) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            // Subtle authenticity notice
            Surface(
                color = Gold100,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = strings.arabicOnlyNote,
                    style = MaterialTheme.typography.labelMedium,
                    color = Gold700,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(vertical = 8.dp, horizontal = 12.dp)
                )
            }

            if (isLoading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                }
            } else {
                // Resume reading card
                val resumeSurah = surahs.firstOrNull { it.number == lastReadSurah }
                if (resumeSurah != null) {
                    Surface(
                        onClick = { selectedSurah = resumeSurah },
                        shape = RoundedCornerShape(16.dp),
                        color = Emerald800,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp)
                            .testTag("quran_resume_card")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Bookmark, contentDescription = null, tint = Gold400)
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = strings.continueReading,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = Gold100
                                    )
                                    Text(
                                        text = "${strings.ayahLabel} $lastReadAyah",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color.White.copy(alpha = 0.85f)
                                    )
                                }
                            }
                            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                                Text(
                                    text = resumeSurah.nameArabic,
                                    fontFamily = AmiriArabicFamily,
                                    fontSize = 22.sp,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }

                TabRow(
                    selectedTabIndex = activeTab,
                    containerColor = MaterialTheme.colorScheme.surface,
                    contentColor = MaterialTheme.colorScheme.primary
                ) {
                    Tab(
                        selected = activeTab == 0,
                        onClick = { activeTab = 0 },
                        text = { Text(strings.quranSurahsTab) },
                        modifier = Modifier.testTag("quran_surahs_tab")
                    )
                    Tab(
                        selected = activeTab == 1,
                        onClick = { activeTab = 1 },
                        text = { Text(strings.quranParasTab) },
                        modifier = Modifier.testTag("quran_paras_tab")
                    )
                }

                if (activeTab == 0) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text(strings.searchSurahHint) },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp)
                            .testTag("quran_search_input")
                    )

                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filteredSurahs, key = { it.number }) { surah ->
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { selectedSurah = surah }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(Emerald100, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = surah.number.toString(),
                                            style = MaterialTheme.typography.titleSmall,
                                            color = Emerald800,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                    Spacer(Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = surah.nameEnglish,
                                            style = MaterialTheme.typography.titleMedium,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Text(
                                            text = "${surah.ayahs.size} Ayahs",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                                        Text(
                                            text = surah.nameArabic,
                                            fontFamily = AmiriArabicFamily,
                                            fontSize = 23.sp,
                                            color = Emerald800,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(paras, key = { it.number }) { para ->
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { selectedPara = para }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(42.dp)
                                            .background(Gold100, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = para.number.toString(),
                                            style = MaterialTheme.typography.titleSmall,
                                            color = Gold700,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                    Spacer(Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "${strings.paraLabel} ${para.number}",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Text(
                                            text = "${para.startingSurahNameAr} • ${strings.ayahLabel} ${para.startingAyahNumber}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                                        Text(
                                            text = para.nameArabic,
                                            fontFamily = AmiriArabicFamily,
                                            fontSize = 21.sp,
                                            color = Emerald800,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun QuranArabicReaderView(
    title: String,
    ayahs: List<QuranAyah>,
    showHeaderBismillah: Boolean,
    fontSizeSp: Int,
    onChangeFontSize: (Int) -> Unit,
    onAyahTap: (QuranAyah) -> Unit,
    onBack: () -> Unit
) {
    // Strictly Arabic RTL inside reader — zero translations
    Scaffold(
        topBar = {
            GhousiyaTopBar(
                title = title,
                onBack = onBack,
                actions = {
                    IconButton(onClick = { onChangeFontSize((fontSizeSp - 2).coerceAtLeast(18)) }) {
                        Icon(Icons.Default.Remove, contentDescription = "Decrease Arabic font size")
                    }
                    Icon(Icons.Default.FormatSize, contentDescription = null, modifier = Modifier.size(18.dp))
                    IconButton(onClick = { onChangeFontSize((fontSizeSp + 2).coerceAtMost(42)) }) {
                        Icon(Icons.Default.Add, contentDescription = "Increase Arabic font size")
                    }
                }
            )
        }
    ) { padding ->
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .background(Color(0xFFFDFBF4)), // Warm Mushaf paper tone
                contentPadding = PaddingValues(horizontal = 18.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (showHeaderBismillah) {
                    item {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = Emerald900,
                            border = BorderStroke(1.5.dp, Gold500),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp)
                        ) {
                            Text(
                                text = QuranRepository.BISMILLAH_UTHMANI,
                                fontFamily = AmiriArabicFamily,
                                fontSize = (fontSizeSp + 2).sp,
                                lineHeight = (fontSizeSp * 2.0f).sp,
                                color = Gold400,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(vertical = 16.dp, horizontal = 12.dp)
                            )
                        }
                    }
                }

                items(ayahs, key = { it.globalNumber }) { ayah ->
                    Surface(
                        color = Color.Transparent,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onAyahTap(ayah) }
                    ) {
                        Column(modifier = Modifier.padding(vertical = 8.dp, horizontal = 6.dp)) {
                            Text(
                                text = "${ayah.text} ﴿${toArabicDigits(ayah.numberInSurah)}﴾",
                                fontFamily = AmiriArabicFamily,
                                fontSize = fontSizeSp.sp,
                                lineHeight = (fontSizeSp * 2.05f).sp,
                                color = Color(0xFF10221C),
                                textAlign = TextAlign.Start,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(6.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(0.8.dp)
                                    .background(Gold500.copy(alpha = 0.25f))
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun toArabicDigits(value: Int): String {
    val arabicDigits = charArrayOf('٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩')
    return value.toString().map { ch ->
        if (ch in '0'..'9') arabicDigits[ch - '0'] else ch
    }.joinToString("")
}
