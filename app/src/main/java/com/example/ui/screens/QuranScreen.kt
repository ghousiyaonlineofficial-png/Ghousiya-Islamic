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
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FormatSize
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.IslamicLibraryItem
import com.example.data.QuranAyah
import com.example.data.QuranParaInfo
import com.example.data.QuranRepository
import com.example.data.QuranSurah
import com.example.ui.components.DriveViewerDialog
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.openDriveExternalUrl
import com.example.ui.components.toDriveDownloadUrl
import com.example.ui.components.toDrivePreviewUrl
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.AmiriArabicFamily
import com.example.ui.theme.AmiriQuranFamily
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
    driveItems: List<IslamicLibraryItem> = emptyList(),
    onLoadQuran: () -> Unit,
    onChangeFontSize: (Int) -> Unit,
    onBookmark: (Int, Int) -> Unit,
    onBack: (() -> Unit)? = null
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current

    LaunchedEffect(Unit) { onLoadQuran() }

    var userPickedTab by remember { mutableStateOf(false) }
    var activeTab by remember { mutableIntStateOf(if (driveItems.isNotEmpty()) 2 else 0) } // 0 = Surahs, 1 = Paras, 2 = Super Admin Quran
    LaunchedEffect(driveItems.isNotEmpty()) {
        if (driveItems.isNotEmpty() && !userPickedTab) {
            activeTab = 2
        }
    }
    var searchQuery by remember { mutableStateOf("") }
    var driveFilter by remember { mutableStateOf("all") }
    var readerDriveItem by remember { mutableStateOf<IslamicLibraryItem?>(null) }
    var selectedSurah by remember { mutableStateOf<QuranSurah?>(null) }
    var selectedPara by remember { mutableStateOf<QuranParaInfo?>(null) }

    if (readerDriveItem != null) {
        val item = readerDriveItem!!
        DriveViewerDialog(
            title = if (strings.isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn,
            driveUrl = item.driveUrl,
            isUrdu = strings.isUrdu,
            onDismiss = { readerDriveItem = null }
        )
    }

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

            if (isLoading && activeTab != 2) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                }
            } else {
                // Resume reading card (shown on built-in Surah/Para tabs)
                val resumeSurah = surahs.firstOrNull { it.number == lastReadSurah }
                if (resumeSurah != null && activeTab != 2) {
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
                        onClick = {
                            userPickedTab = true
                            activeTab = 0
                        },
                        text = { Text(strings.quranSurahsTab, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("quran_surahs_tab")
                    )
                    Tab(
                        selected = activeTab == 1,
                        onClick = {
                            userPickedTab = true
                            activeTab = 1
                        },
                        text = { Text(strings.quranParasTab, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        modifier = Modifier.testTag("quran_paras_tab")
                    )
                    Tab(
                        selected = activeTab == 2,
                        onClick = {
                            userPickedTab = true
                            activeTab = 2
                        },
                        text = {
                            val countSuffix = if (driveItems.isNotEmpty()) " (${driveItems.size})" else ""
                            Text(
                                text = (if (strings.isUrdu) "قرآن و ترجمہ" else "Admin Quran") + countSuffix,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        },
                        modifier = Modifier.testTag("quran_drive_tab")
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
                } else if (activeTab == 1) {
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
                } else {
                    val filteredDrive = remember(driveItems, driveFilter) {
                        driveItems
                            .filter { it.active && (it.category == "quran_arabic" || it.category == "quran_translation") }
                            .filter { driveFilter == "all" || it.category == driveFilter }
                            .sortedBy { it.order }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        FilterChip(
                            selected = driveFilter == "all",
                            onClick = { driveFilter = "all" },
                            label = { Text(if (strings.isUrdu) "سب" else "All") }
                        )
                        FilterChip(
                            selected = driveFilter == "quran_arabic",
                            onClick = { driveFilter = "quran_arabic" },
                            label = { Text(if (strings.isUrdu) "قرآن عربی" else "Arabic") }
                        )
                        FilterChip(
                            selected = driveFilter == "quran_translation",
                            onClick = { driveFilter = "quran_translation" },
                            label = { Text(if (strings.isUrdu) "مع ترجمہ" else "Translation") }
                        )
                    }

                    if (filteredDrive.isEmpty()) {
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.4f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.MenuBook,
                                    contentDescription = null,
                                    tint = Emerald800,
                                    modifier = Modifier.size(36.dp)
                                )
                                Spacer(Modifier.height(8.dp))
                                Text(
                                    text = if (strings.isUrdu) {
                                        "سپر ایڈمن کی جانب سے گوگل ڈرائیو پر اپ لوڈ کیا گیا قرآن عربی یا ترجمہ یہاں نظر آئے گا۔"
                                    } else {
                                        "Quran Arabic & Translation Google Drive files uploaded by Super Admin will appear here."
                                    },
                                    style = MaterialTheme.typography.bodyMedium,
                                    textAlign = TextAlign.Center,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            items(filteredDrive, key = { it.id }) { item ->
                                val title = if (strings.isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn
                                val subTitle = if (strings.isUrdu && !item.titleUr.isNullOrBlank()) item.titleEn else item.titleUr
                                val previewUrl = toDrivePreviewUrl(item.driveUrl)
                                val downloadUrl = toDriveDownloadUrl(item.driveUrl)
                                val catBadge = if (item.category == "quran_arabic") {
                                    if (strings.isUrdu) "قرآن عربی" else "Quran Arabic"
                                } else {
                                    if (strings.isUrdu) "قرآن مع ترجمہ" else "Quran Translation"
                                }

                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(16.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Surface(color = Gold100, shape = RoundedCornerShape(8.dp)) {
                                                Text(
                                                    text = catBadge,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = Gold700,
                                                    fontWeight = FontWeight.Bold,
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                                )
                                            }
                                            Text(
                                                text = item.fileType.uppercase(),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        Spacer(Modifier.height(8.dp))
                                        Text(
                                            text = title,
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = Emerald900
                                        )
                                        if (!subTitle.isNullOrBlank()) {
                                            Text(
                                                text = subTitle,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        if (!item.description.isNullOrBlank()) {
                                            Spacer(Modifier.height(4.dp))
                                            Text(
                                                text = item.description,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        Spacer(Modifier.height(12.dp))
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            if (previewUrl != null) {
                                                Button(
                                                    onClick = { readerDriveItem = item },
                                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
                                                    modifier = Modifier.weight(1f)
                                                ) {
                                                    Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(Modifier.width(6.dp))
                                                    Text(if (strings.isUrdu) "پڑھیں" else "Read")
                                                }
                                            }
                                            if (downloadUrl != null) {
                                                OutlinedButton(
                                                    onClick = { openDriveExternalUrl(context, downloadUrl) },
                                                    modifier = Modifier.weight(1f)
                                                ) {
                                                    Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(Modifier.width(6.dp))
                                                    Text(if (strings.isUrdu) "ڈاؤنلوڈ" else "Download")
                                                }
                                            }
                                            if (previewUrl != null) {
                                                OutlinedButton(onClick = { openDriveExternalUrl(context, previewUrl) }) {
                                                    Icon(
                                                        Icons.AutoMirrored.Filled.OpenInNew,
                                                        contentDescription = if (strings.isUrdu) "ڈرائیو میں کھولیں" else "Open in Drive",
                                                        modifier = Modifier.size(16.dp)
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
                                style = TextStyle(
                                    fontFamily = AmiriQuranFamily,
                                    fontSize = (fontSizeSp + 2).sp,
                                    lineHeight = (fontSizeSp * 2.15f).sp,
                                    color = Gold400,
                                    textAlign = TextAlign.Center,
                                    textDirection = TextDirection.Rtl,
                                    platformStyle = PlatformTextStyle(includeFontPadding = false)
                                ),
                                modifier = Modifier.padding(vertical = 16.dp, horizontal = 12.dp)
                            )
                        }
                    }
                }

                items(ayahs, key = { it.globalNumber }) { ayah ->
                    Column(modifier = Modifier.fillMaxWidth()) {
                        if (!showHeaderBismillah && ayah.numberInSurah == 1) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = Emerald900,
                                border = BorderStroke(1.dp, Gold500),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 6.dp, bottom = 10.dp)
                            ) {
                                Column(
                                    modifier = Modifier.padding(vertical = 12.dp, horizontal = 12.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(
                                        text = ayah.surahNameAr,
                                        style = TextStyle(
                                            fontFamily = AmiriArabicFamily,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = (fontSizeSp + 1).sp,
                                            color = Color.White,
                                            textAlign = TextAlign.Center,
                                            textDirection = TextDirection.Rtl
                                        )
                                    )
                                    if (ayah.surahNumber != 1 && ayah.surahNumber != 9) {
                                        Spacer(Modifier.height(6.dp))
                                        Text(
                                            text = QuranRepository.BISMILLAH_UTHMANI,
                                            style = TextStyle(
                                                fontFamily = AmiriQuranFamily,
                                                fontSize = fontSizeSp.sp,
                                                lineHeight = (fontSizeSp * 2.1f).sp,
                                                color = Gold400,
                                                textAlign = TextAlign.Center,
                                                textDirection = TextDirection.Rtl,
                                                platformStyle = PlatformTextStyle(includeFontPadding = false)
                                            )
                                        )
                                    }
                                }
                            }
                        }

                        Surface(
                            color = Color.Transparent,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onAyahTap(ayah) }
                        ) {
                            Column(modifier = Modifier.padding(vertical = 8.dp, horizontal = 6.dp)) {
                                Text(
                                    text = "${ayah.text} \uFD3F${toArabicDigits(ayah.numberInSurah)}\uFD3E",
                                    style = TextStyle(
                                        fontFamily = AmiriQuranFamily,
                                        fontSize = fontSizeSp.sp,
                                        lineHeight = (fontSizeSp * 2.25f).sp,
                                        color = Color(0xFF10221C),
                                        textAlign = TextAlign.Start,
                                        textDirection = TextDirection.Rtl,
                                        platformStyle = PlatformTextStyle(includeFontPadding = false)
                                    ),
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
}

private fun toArabicDigits(value: Int): String {
    val arabicDigits = charArrayOf('٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩')
    return value.toString().map { ch ->
        if (ch in '0'..'9') arabicDigits[ch - '0'] else ch
    }.joinToString("")
}
