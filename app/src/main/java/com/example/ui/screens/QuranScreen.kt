package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Search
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.IslamicLibraryItem
import com.example.ui.components.DriveViewerDialog
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.openDriveExternalUrl
import com.example.ui.components.toDriveDownloadUrl
import com.example.ui.components.toDrivePreviewUrl
import com.example.ui.i18n.LocalAppStrings

/**
 * Displays ONLY the Quran (Arabic & Translation) items published by Super Admin.
 */
@Composable
fun QuranScreen(
    driveItems: List<IslamicLibraryItem> = emptyList(),
    onBack: (() -> Unit)? = null
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current

    var searchQuery by remember { mutableStateOf("") }
    var driveFilter by remember { mutableStateOf("all") }
    var readerDriveItem by remember { mutableStateOf<IslamicLibraryItem?>(null) }

    if (readerDriveItem != null) {
        val item = readerDriveItem!!
        DriveViewerDialog(
            title = if (strings.isUrdu && !item.titleUr.isNullOrBlank()) item.titleUr else item.titleEn,
            driveUrl = item.driveUrl,
            isUrdu = strings.isUrdu,
            onDismiss = { readerDriveItem = null }
        )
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
            .sortedBy { it.order }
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
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = {
                    Text(if (strings.isUrdu) "قرآن فائل یا ترجمہ تلاش کریں..." else "Search Quran Arabic or Translation...")
                },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp)
                    .testTag("quran_search_input")
            )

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
                                    Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = RoundedCornerShape(8.dp)) {
                                        Text(
                                            text = catBadge,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSecondaryContainer,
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
