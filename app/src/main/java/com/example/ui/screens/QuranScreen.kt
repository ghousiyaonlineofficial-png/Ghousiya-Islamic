package com.example.ui.screens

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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FormatSize
import androidx.compose.material.icons.filled.LibraryBooks
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.data.IslamicLibraryItem
import com.example.data.QuranParaInfo
import com.example.data.QuranRepository
import com.example.data.QuranSourceSettings
import com.example.data.QuranSurah
import com.example.ui.components.DriveViewerDialog
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.openDriveExternalUrl
import com.example.ui.components.toDriveDownloadUrl
import com.example.ui.components.toDrivePreviewUrl
import androidx.compose.material.icons.filled.Share
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import com.example.ui.components.isLibraryImageFile
import com.example.ui.components.shareLibraryItem
import com.example.ui.i18n.LocalAppStrings

@Composable
fun QuranScreen(
    driveItems: List<IslamicLibraryItem> = emptyList(),
    surahs: List<QuranSurah> = emptyList(),
    paras: List<QuranParaInfo> = emptyList(),
    quranSource: QuranSourceSettings = QuranSourceSettings(),
    quranLoading: Boolean = false,
    lastReadSurah: Int = 1,
    lastReadAyah: Int = 1,
    quranFontSizeSp: Int = 26,
    brandingLogoUrl: String? = null,
    appName: String = "Ghousiya Islamic",
    onLoadQuran: () -> Unit = {},
    onSaveBookmark: (surah: Int, ayah: Int) -> Unit = { _, _ -> },
    onChangeFontSize: (Int) -> Unit = {},
    onBack: (() -> Unit)? = null
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current

    val hasOfficialQuran = remember(driveItems) {
        driveItems.any { it.active && (it.category == "quran_arabic" || it.category == "quran_translation") }
    }
    var userSelectedTab by remember { mutableStateOf(false) }
    var activeTab by remember { mutableIntStateOf(if (hasOfficialQuran) 1 else 0) } // 1 = Official Quran, 0 = 114 Surahs
    var subTabSurahOrPara by remember { mutableIntStateOf(0) } // 0 = Surahs, 1 = Paras
    var searchQuery by remember { mutableStateOf("") }
    var driveFilter by remember { mutableStateOf("all") }
    var readerDriveItem by remember { mutableStateOf<IslamicLibraryItem?>(null) }
    var activeSurahToRead by remember { mutableStateOf<QuranSurah?>(null) }
    var activeSurahInitialAyah by remember { mutableIntStateOf(1) }

    LaunchedEffect(hasOfficialQuran) {
        if (hasOfficialQuran && !userSelectedTab) {
            activeTab = 1
        }
    }

    LaunchedEffect(quranSource.surahsJsonUrl, quranSource.checksumSha256) {
        onLoadQuran()
    }

    if (readerDriveItem != null) {
        val item = readerDriveItem!!
        DriveViewerDialog(
            title = if (strings.isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn,
            driveUrl = item.driveUrl,
            isUrdu = strings.isUrdu,
            fileType = item.fileType,
            description = item.description,
            brandingLogoUrl = brandingLogoUrl,
            appName = appName,
            logoStamped = item.logoStamped == true,
            onDismiss = { readerDriveItem = null }
        )
    }

    if (activeSurahToRead != null) {
        SurahReaderDialog(
            surah = activeSurahToRead!!,
            initialAyah = activeSurahInitialAyah,
            lastReadSurah = lastReadSurah,
            lastReadAyah = lastReadAyah,
            fontSizeSp = quranFontSizeSp,
            isUrdu = strings.isUrdu,
            onSaveBookmark = onSaveBookmark,
            onChangeFontSize = onChangeFontSize,
            onDismiss = { activeSurahToRead = null }
        )
    }

    val filteredSurahs = remember(surahs, searchQuery) {
        val q = searchQuery.trim().removePrefix("#").lowercase()
        if (q.isEmpty()) surahs
        else surahs.filter { s ->
            s.number.toString() == q ||
                s.nameArabic.contains(q) ||
                s.nameEnglish.lowercase().contains(q)
        }
    }

    val filteredParas = remember(paras, searchQuery) {
        val q = searchQuery.trim().removePrefix("#").lowercase()
        if (q.isEmpty()) paras
        else paras.filter { p ->
            p.number.toString() == q ||
                p.nameArabic.contains(q) ||
                p.startingSurahNameAr.contains(q) ||
                "juz ${p.number}".contains(q) ||
                "para ${p.number}".contains(q)
        }
    }

    val filteredDrive = remember(driveItems, driveFilter, searchQuery) {
        val q = searchQuery.trim().lowercase()
        driveItems
            .filter { it.active && (it.category == "quran_arabic" || it.category == "quran_translation") }
            .filter { driveFilter == "all" || it.category == driveFilter }
            .filter { item ->
                if (q.isEmpty()) true
                else {
                    item.titleEn.lowercase().contains(q) ||
                        (item.titleUr ?: "").lowercase().contains(q) ||
                        (item.description ?: "").lowercase().contains(q)
                }
            }
            .sortedWith(compareByDescending<IslamicLibraryItem> { it.isDefault }.thenBy { it.order })
    }

    val defaultQuranItem = remember(driveItems, filteredDrive) {
        driveItems
            .filter { it.active && (it.category == "quran_arabic" || it.category == "quran_translation") }
            .sortedWith(compareByDescending<IslamicLibraryItem> { it.isDefault }.thenBy { it.order })
            .firstOrNull { it.isDefault }
            ?: filteredDrive.firstOrNull()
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
            TabRow(
                selectedTabIndex = activeTab,
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.primary
            ) {
                Tab(
                    selected = activeTab == 1,
                    onClick = {
                        userSelectedTab = true
                        activeTab = 1
                    },
                    text = { Text(if (strings.isUrdu) "آفیشل قرآن" else "Official Quran") },
                    icon = { Icon(Icons.Default.LibraryBooks, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("tab_quran_library")
                )
                Tab(
                    selected = activeTab == 0,
                    onClick = {
                        userSelectedTab = true
                        activeTab = 0
                    },
                    text = { Text(if (strings.isUrdu) "114 سورتیں" else "114 Surahs") },
                    icon = { Icon(Icons.Default.MenuBook, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("tab_quran_surahs")
                )
            }

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = {
                    Text(
                        if (activeTab == 0) {
                            if (strings.isUrdu) "سورۃ کا نام یا نمبر تلاش کریں..." else "Search Surah name or number..."
                        } else {
                            if (strings.isUrdu) "قرآن فائل یا ترجمہ تلاش کریں..." else "Search Quran Arabic or Translation..."
                        }
                    )
                },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp)
                    .testTag("quran_search_input")
            )

            if (activeTab == 0) {
                if (!quranSource.published) {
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
                            Icon(Icons.Default.MenuBook, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(38.dp))
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = if (strings.isUrdu) {
                                    "سپر ایڈمن کی جانب سے 114 سورتیں عارضی طور پر بند ہیں۔"
                                } else {
                                    "Read 114 Surahs is currently unpublished by Super Admin."
                                },
                                style = MaterialTheme.typography.bodyMedium,
                                textAlign = TextAlign.Center,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                // Surahs Tab
                if (!quranSource.surahsJsonUrl.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.6f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 4.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                Icons.Default.Verified,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = if (strings.isUrdu) {
                                    "آفیشل ${surahs.size.takeIf { it > 0 } ?: quranSource.surahCount} سورتیں — سپر ایڈمن"
                                } else {
                                    "Official ${surahs.size.takeIf { it > 0 } ?: quranSource.surahCount} Surahs — Super Admin"
                                },
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FilterChip(
                        selected = subTabSurahOrPara == 0,
                        onClick = { subTabSurahOrPara = 0 },
                        label = { Text(if (strings.isUrdu) "سورتیں (114)" else "Surahs (114)") }
                    )
                    FilterChip(
                        selected = subTabSurahOrPara == 1,
                        onClick = { subTabSurahOrPara = 1 },
                        label = { Text(if (strings.isUrdu) "پارے (30)" else "Paras (30)") }
                    )
                    Spacer(Modifier.weight(1f))
                    // Bookmark resume button
                    val bookmarkedSurah = surahs.firstOrNull { it.number == lastReadSurah }
                    if (bookmarkedSurah != null) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .clip(RoundedCornerShape(50))
                                .clickable {
                                    activeSurahInitialAyah = lastReadAyah
                                    activeSurahToRead = bookmarkedSurah
                                }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    Icons.Default.Bookmark,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = if (strings.isUrdu) "نشانی: ${bookmarkedSurah.nameArabic}" else "Resume: ${bookmarkedSurah.nameEnglish}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSecondaryContainer
                                )
                            }
                        }
                    }
                }

                if (quranLoading && surahs.isEmpty()) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                    }
                } else if (subTabSurahOrPara == 0) {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filteredSurahs, key = { it.number }) { surah ->
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        activeSurahInitialAyah = if (surah.number == lastReadSurah) lastReadAyah else 1
                                        activeSurahToRead = surah
                                    }
                                    .testTag("surah_item_${surah.number}")
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = "${surah.number}",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Text(
                                                text = surah.nameEnglish,
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            if (surah.isCustomOfficial) {
                                                Surface(
                                                    color = Color(0xFFC89B3C),
                                                    shape = RoundedCornerShape(6.dp)
                                                ) {
                                                    Row(
                                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                                                    ) {
                                                        Icon(
                                                            Icons.Default.Verified,
                                                            contentDescription = null,
                                                            tint = Color(0xFF10281D),
                                                            modifier = Modifier.size(11.dp)
                                                        )
                                                        Text(
                                                            text = if (strings.isUrdu) "آفیشل" else "Official",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            fontSize = 10.sp,
                                                            fontWeight = FontWeight.Bold,
                                                            color = Color(0xFF10281D)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                        Text(
                                            text = "${if (surah.revelationType.equals("meccan", ignoreCase = true)) "Meccan" else "Medinan"} • ${surah.ayahs.size} Ayahs",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Text(
                                        text = surah.nameArabic,
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
                        }
                    }
                } else {
                    // 30 Paras
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filteredParas, key = { it.number }) { para ->
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        val s = surahs.firstOrNull { it.number == para.startingSurahNumber }
                                        if (s != null) {
                                            activeSurahInitialAyah = para.startingAyahNumber
                                            activeSurahToRead = s
                                        }
                                    }
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .background(MaterialTheme.colorScheme.secondaryContainer, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = "${para.number}",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.onSecondaryContainer
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (strings.isUrdu) "پارہ ${para.number}" else "Juz ${para.number}",
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = "${para.startingSurahNameAr} • Ayah ${para.startingAyahNumber}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Text(
                                        text = para.nameArabic,
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                }
                            }
                        }
                    }
                }
                }
            } else {
                // Uploaded Library Tab
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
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
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(38.dp)
                            )
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = if (strings.isUrdu) {
                                    "سپر ایڈمن کی جانب سے شامل کیا گیا قرآن عربی یا ترجمہ یہاں نظر آئے گا۔"
                                } else {
                                    "Only Quran Arabic & Translation files added by Super Admin will appear here."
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
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (defaultQuranItem != null && toDrivePreviewUrl(defaultQuranItem.driveUrl) != null) {
                            item(key = "default_quran_hero") {
                                val heroTitle = if (strings.isUrdu && !defaultQuranItem.titleUr.isNullOrBlank()) {
                                    defaultQuranItem.titleUr
                                } else {
                                    defaultQuranItem.titleEn
                                }
                                Surface(
                                    shape = RoundedCornerShape(18.dp),
                                    color = MaterialTheme.colorScheme.primary,
                                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.secondary),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { readerDriveItem = defaultQuranItem }
                                        .testTag("default_quran_hero_card")
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(16.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        if (!brandingLogoUrl.isNullOrBlank()) {
                                            AsyncImage(
                                                model = brandingLogoUrl,
                                                contentDescription = appName,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .size(48.dp)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(Color.White)
                                            )
                                        } else {
                                            Box(
                                                modifier = Modifier
                                                    .size(48.dp)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(MaterialTheme.colorScheme.secondaryContainer),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    Icons.Default.Star,
                                                    contentDescription = null,
                                                    tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                                    modifier = Modifier.size(24.dp)
                                                )
                                            }
                                        }
                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Icon(
                                                    Icons.Default.Star,
                                                    contentDescription = null,
                                                    tint = Color(0xFFF2D68A),
                                                    modifier = Modifier.size(14.dp)
                                                )
                                                Text(
                                                    text = if (defaultQuranItem.isDefault) {
                                                        if (strings.isUrdu) "ڈیفالٹ قرآن — سپر ایڈمن" else "DEFAULT QURAN — $appName"
                                                    } else {
                                                        if (strings.isUrdu) "آفیشل قرآن — سپر ایڈمن" else "OFFICIAL QURAN — $appName"
                                                    },
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    color = Color(0xFFF2D68A)
                                                )
                                            }
                                            Spacer(Modifier.height(2.dp))
                                            Text(
                                                text = heroTitle,
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = Color.White
                                            )
                                        }
                                        Button(
                                            onClick = { readerDriveItem = defaultQuranItem },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = Color(0xFFC89B3C),
                                                contentColor = Color(0xFF10281D)
                                            ),
                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                                        ) {
                                            Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(15.dp))
                                            Spacer(Modifier.width(4.dp))
                                            Text(
                                                text = if (strings.isUrdu) "پڑھیں" else "Read",
                                                style = MaterialTheme.typography.labelMedium,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            }
                        }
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
                                border = BorderStroke(
                                    if (item.isDefault) 1.5.dp else 1.dp,
                                    if (item.isDefault) Color(0xFFC89B3C) else MaterialTheme.colorScheme.primary.copy(alpha = 0.35f)
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable(enabled = previewUrl != null) { readerDriveItem = item }
                            ) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            if (!brandingLogoUrl.isNullOrBlank()) {
                                                AsyncImage(
                                                    model = brandingLogoUrl,
                                                    contentDescription = appName,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier
                                                        .size(28.dp)
                                                        .clip(RoundedCornerShape(6.dp))
                                                        .background(MaterialTheme.colorScheme.surfaceVariant)
                                                )
                                            }
                                            if (item.isDefault) {
                                                Surface(color = Color(0xFFC89B3C), shape = RoundedCornerShape(8.dp)) {
                                                    Row(
                                                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                                                    ) {
                                                        Icon(
                                                            Icons.Default.Star,
                                                            contentDescription = null,
                                                            tint = Color(0xFF10281D),
                                                            modifier = Modifier.size(11.dp)
                                                        )
                                                        Text(
                                                            text = if (strings.isUrdu) "ڈیفالٹ" else "Default",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = Color(0xFF10281D),
                                                            fontWeight = FontWeight.Bold
                                                        )
                                                    }
                                                }
                                            }
                                            Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = RoundedCornerShape(8.dp)) {
                                                Text(
                                                    text = (if (strings.isUrdu) "آفیشل • " else "Official • ") + catBadge,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                                                    fontWeight = FontWeight.Bold,
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                                )
                                            }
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
                                        color = MaterialTheme.colorScheme.onSurface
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
                                    if (isLibraryImageFile(item.driveUrl, item.fileType) && previewUrl != null) {
                                        Spacer(Modifier.height(8.dp))
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(170.dp)
                                                .clip(RoundedCornerShape(12.dp))
                                                .clickable { readerDriveItem = item }
                                        ) {
                                            AsyncImage(
                                                model = item.driveUrl,
                                                contentDescription = title,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(12.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        if (previewUrl != null) {
                                            Button(
                                                onClick = { readerDriveItem = item },
                                                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                                                modifier = Modifier.weight(1f)
                                            ) {
                                                Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Spacer(Modifier.width(6.dp))
                                                Text(if (strings.isUrdu) "پڑھیں" else "Open")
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
                                        OutlinedButton(
                                            onClick = {
                                                shareLibraryItem(context, title, item.driveUrl, item.description, appName)
                                            }
                                        ) {
                                            Icon(
                                                Icons.Default.Share,
                                                contentDescription = if (strings.isUrdu) "شیئر کریں" else "Share",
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SurahReaderDialog(
    surah: QuranSurah,
    initialAyah: Int = 1,
    lastReadSurah: Int,
    lastReadAyah: Int,
    fontSizeSp: Int,
    isUrdu: Boolean,
    onSaveBookmark: (surah: Int, ayah: Int) -> Unit,
    onChangeFontSize: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    var currentFontSize by remember { mutableIntStateOf(fontSizeSp.coerceIn(18, 42)) }
    val listState = rememberLazyListState()

    LaunchedEffect(surah.number, initialAyah) {
        if (initialAyah > 1 && surah.ayahs.isNotEmpty()) {
            val headerOffset = if (surah.number != 1 && surah.number != 9) 1 else 0
            val ayahIdx = surah.ayahs.indexOfFirst { it.numberInSurah == initialAyah }
                .let { if (it >= 0) it else (initialAyah - 1).coerceIn(0, surah.ayahs.lastIndex) }
            listState.scrollToItem(ayahIdx + headerOffset)
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Scaffold(
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.primary,
                        titleContentColor = Color.White,
                        navigationIconContentColor = Color.White,
                        actionIconContentColor = Color.White
                    ),
                    navigationIcon = {
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Close reader")
                        }
                    },
                    title = {
                        Column {
                            Text("${surah.nameArabic} • ${surah.nameEnglish}", style = MaterialTheme.typography.titleMedium)
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = "${if (surah.revelationType.equals("meccan", ignoreCase = true)) "Meccan" else "Medinan"} • ${surah.ayahs.size} Ayahs",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White.copy(alpha = 0.8f)
                                )
                                if (surah.isCustomOfficial) {
                                    Surface(
                                        color = Color(0xFFC89B3C),
                                        shape = RoundedCornerShape(6.dp)
                                    ) {
                                        Text(
                                            text = if (isUrdu) "آفیشل" else "Official",
                                            style = MaterialTheme.typography.labelSmall,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF10281D),
                                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                        )
                                    }
                                }
                            }
                        }
                    },
                    actions = {
                        IconButton(onClick = {
                            val next = (currentFontSize - 2).coerceAtLeast(18)
                            currentFontSize = next
                            onChangeFontSize(next)
                        }) {
                            Text("A-", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                        IconButton(onClick = {
                            val next = (currentFontSize + 2).coerceAtMost(42)
                            currentFontSize = next
                            onChangeFontSize(next)
                        }) {
                            Text("A+", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        }
                    }
                )
            }
        ) { padding ->
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .background(Color(0xFFFAF7F2)),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Bismillah Header (Except Surah 9 At-Tawbah and Surah 1 Al-Fatiha which starts with Bismillah)
                if (surah.number != 1 && surah.number != 9) {
                    item {
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 16.dp, horizontal = 12.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = QuranRepository.BISMILLAH_UTHMANI,
                                    fontSize = (currentFontSize + 2).sp,
                                    lineHeight = (currentFontSize + 14).sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }

                items(surah.ayahs, key = { it.numberInSurah }) { ayah ->
                    val isBookmarked = surah.number == lastReadSurah && ayah.numberInSurah == lastReadAyah

                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = Color.White,
                        border = BorderStroke(
                            width = if (isBookmarked) 1.5.dp else 1.dp,
                            color = if (isBookmarked) MaterialTheme.colorScheme.secondary else Color(0xFFE2E8F0)
                        ),
                        shadowElevation = 1.dp,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = if (isBookmarked) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.primaryContainer
                                ) {
                                    Text(
                                        text = "${ayah.numberInSurah}",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isBookmarked) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                    )
                                }

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Text(
                                        text = if (isUrdu) "پارہ ${ayah.juz}" else "Juz ${ayah.juz}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color(0xFF64748B)
                                    )
                                    IconButton(
                                        onClick = { onSaveBookmark(surah.number, ayah.numberInSurah) }
                                    ) {
                                        Icon(
                                            imageVector = if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                            contentDescription = "Bookmark Ayah",
                                            tint = if (isBookmarked) MaterialTheme.colorScheme.secondary else Color(0xFF94A3B8)
                                        )
                                    }
                                }
                            }

                            Text(
                                text = ayah.text,
                                fontSize = currentFontSize.sp,
                                lineHeight = (currentFontSize + 16).sp,
                                fontWeight = FontWeight.Normal,
                                color = Color(0xFF1E293B),
                                textAlign = TextAlign.Right,
                                style = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Rtl),
                                modifier = Modifier.fillMaxWidth()
                            )
                            if (!ayah.translation.isNullOrBlank()) {
                                HorizontalDivider(
                                    color = Color(0xFFE2E8F0),
                                    thickness = 1.dp
                                )
                                Text(
                                    text = ayah.translation,
                                    style = MaterialTheme.typography.bodyMedium,
                                    lineHeight = 24.sp,
                                    color = Color(0xFF475569),
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
