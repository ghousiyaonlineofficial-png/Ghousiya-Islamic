package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.IslamicLibraryItem
import com.example.ui.components.DriveViewerDialog
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.isLibraryImageFile
import com.example.ui.components.openDriveExternalUrl
import com.example.ui.components.shareLibraryItem
import com.example.ui.components.toDriveDownloadUrl
import com.example.ui.components.toDrivePreviewUrl
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.AmiriArabicFamily

@Composable
fun MasnoonDuasScreen(
    items: List<IslamicLibraryItem>,
    brandingLogoUrl: String? = null,
    appName: String = "Ghousiya Islamic",
    onBack: (() -> Unit)? = null
) {
    val strings = LocalAppStrings.current
    val isUrdu = strings.isUrdu
    val context = LocalContext.current

    var searchQuery by remember { mutableStateOf("") }
    var categoryFilter by remember { mutableStateOf("all") }
    var readerItem by remember { mutableStateOf<IslamicLibraryItem?>(null) }

    val filtered = remember(items, searchQuery, categoryFilter) {
        val q = searchQuery.trim().lowercase()
        items
            .filter { it.active }
            .filter { it.category == "masnoon_duain" || it.category == "islamic_books" || it.category == "islamic_images" }
            .filter { categoryFilter == "all" || it.category == categoryFilter }
            .sortedBy { it.order }
            .filter { item ->
                q.isEmpty() ||
                    item.titleEn.lowercase().contains(q) ||
                    (item.titleUr ?: "").lowercase().contains(q) ||
                    (item.description ?: "").lowercase().contains(q) ||
                    (item.translationText ?: "").lowercase().contains(q)
            }
    }

    if (readerItem != null) {
        val item = readerItem!!
        DriveViewerDialog(
            title = if (isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn,
            driveUrl = item.driveUrl,
            isUrdu = isUrdu,
            fileType = item.fileType,
            description = item.description,
            brandingLogoUrl = brandingLogoUrl,
            appName = appName,
            logoStamped = item.logoStamped == true,
            onDismiss = { readerItem = null }
        )
    }

    Scaffold(
        topBar = {
            GhousiyaTopBar(
                title = if (isUrdu) "دعائیں، کتب و تصاویر" else "Duas, Books & Pictures",
                onBack = onBack
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Favorite,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = if (isUrdu) {
                            "سپر ایڈمن کی جانب سے اپ لوڈ کردہ مسنون دعائیں، اسلامی کتب اور تصاویر"
                        } else {
                            "Masnoon Duain, Islamic Books & Pictures uploaded by Super Admin"
                        },
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                }
            }

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text(if (isUrdu) "دعا، کتاب یا تصویر تلاش کریں..." else "Search Duas, Books, or Pictures...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .testTag("masnoon_duas_search")
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 2.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = categoryFilter == "all",
                    onClick = { categoryFilter = "all" },
                    label = { Text(if (isUrdu) "سب" else "All") }
                )
                FilterChip(
                    selected = categoryFilter == "masnoon_duain",
                    onClick = { categoryFilter = "masnoon_duain" },
                    label = { Text(if (isUrdu) "مسنون دعائیں" else "Duas") }
                )
                FilterChip(
                    selected = categoryFilter == "islamic_books",
                    onClick = { categoryFilter = "islamic_books" },
                    label = { Text(if (isUrdu) "اسلامی کتب" else "Books") }
                )
                FilterChip(
                    selected = categoryFilter == "islamic_images",
                    onClick = { categoryFilter = "islamic_images" },
                    label = { Text(if (isUrdu) "تصاویر" else "Pictures") }
                )
            }

            if (filtered.isEmpty()) {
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
                            modifier = Modifier.size(40.dp)
                        )
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = if (isUrdu) {
                                "ابھی تک کوئی فائل شائع نہیں ہوئی۔ سپر ایڈمن پینل سے اپ لوڈ کرنے پر یہاں خودکار نظر آئے گی۔"
                            } else {
                                "No entries published yet. Files uploaded by Super Admin will appear here live."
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
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(filtered, key = { it.id }) { item ->
                        val title = if (isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn
                        val subtitle = if (isUrdu && !item.titleUr.isNullOrBlank()) item.titleEn else item.titleUr
                        val previewUrl = toDrivePreviewUrl(item.driveUrl)
                        val downloadUrl = toDriveDownloadUrl(item.driveUrl)
                        val isImage = isLibraryImageFile(item.driveUrl, item.fileType)
                        val catLabel = when (item.category) {
                            "islamic_books" -> if (isUrdu) "کتاب" else "Book"
                            "islamic_images" -> if (isUrdu) "تصویر" else "Picture"
                            else -> item.fileType.uppercase()
                        }

                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("dua_card_${item.id}")
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                if (isImage && previewUrl != null) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(190.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .clickable { readerItem = item }
                                    ) {
                                        AsyncImage(
                                            model = item.driveUrl,
                                            contentDescription = title,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                        if (item.logoStamped != true && !brandingLogoUrl.isNullOrBlank()) {
                                            AsyncImage(
                                                model = brandingLogoUrl,
                                                contentDescription = appName,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .align(Alignment.TopEnd)
                                                    .padding(8.dp)
                                                    .size(32.dp)
                                                    .clip(CircleShape)
                                                    .background(Color.White)
                                                    .border(1.5.dp, Color(0xFFC89B3C), CircleShape)
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(10.dp))
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(
                                        color = MaterialTheme.colorScheme.secondaryContainer,
                                        shape = RoundedCornerShape(8.dp)
                                    ) {
                                        Text(
                                            text = "$catLabel • ${item.fileType.uppercase()}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                    Text(
                                        text = "#${item.order}",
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
                                if (!subtitle.isNullOrBlank()) {
                                    Text(
                                        text = subtitle,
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

                                if (!item.arabicText.isNullOrBlank()) {
                                    Spacer(Modifier.height(10.dp))
                                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                                        Surface(
                                            shape = RoundedCornerShape(12.dp),
                                            color = MaterialTheme.colorScheme.surfaceVariant,
                                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.4f)),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Text(
                                                text = item.arabicText,
                                                fontFamily = AmiriArabicFamily,
                                                fontSize = 22.sp,
                                                lineHeight = 38.sp,
                                                color = MaterialTheme.colorScheme.onSurface,
                                                modifier = Modifier.padding(12.dp)
                                            )
                                        }
                                    }
                                }

                                if (!item.translationText.isNullOrBlank()) {
                                    Spacer(Modifier.height(8.dp))
                                    Text(
                                        text = item.translationText,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }

                                Spacer(Modifier.height(12.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    if (previewUrl != null) {
                                        Button(
                                            onClick = { readerItem = item },
                                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(6.dp))
                                            Text(if (isImage) (if (isUrdu) "دیکھیں" else "View") else if (isUrdu) "پڑھیں" else "Open")
                                        }
                                    }
                                    if (downloadUrl != null) {
                                        OutlinedButton(
                                            onClick = { openDriveExternalUrl(context, downloadUrl) },
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(6.dp))
                                            Text(if (isUrdu) "ڈاؤنلوڈ" else "Download")
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            shareLibraryItem(context, title, item.driveUrl, item.description, appName)
                                        }
                                    ) {
                                        Icon(
                                            Icons.Default.Share,
                                            contentDescription = if (isUrdu) "شیئر کریں" else "Share",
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
