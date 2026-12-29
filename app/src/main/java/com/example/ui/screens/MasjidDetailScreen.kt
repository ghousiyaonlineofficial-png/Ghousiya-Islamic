package com.example.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.data.Masjid
import com.example.data.TimingRequest
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.MasjidLeafletMapView
import com.example.ui.components.SmartImage
import com.example.ui.components.StatusBadge
import com.example.ui.components.openExternalMaps
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.GHOUSIYA_THEME_PALETTES
import com.example.ui.theme.LocalGhousiyaPalette
import com.example.utils.MasjidAelanCategory
import com.example.utils.MasjidPosterGenerator
import com.example.utils.MasjidPosterMode
import com.example.utils.TimeUtils
import kotlinx.coroutines.launch

@Composable
fun MasjidDetailScreen(
    masjid: Masjid,
    isSelectedForNotifications: Boolean,
    pendingRequestForMasjid: TimingRequest?,
    allowTimingRequests: Boolean = true,
    brandName: String = "Ghousiya Islamic",
    logoUrl: String? = null,
    webUrl: String? = null,
    webDisplayUrl: String? = null,
    onEnableNotifications: () -> Unit,
    onRequestTimingChange: () -> Unit,
    onOpenDirections: () -> Unit = {},
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    val activePalette = LocalGhousiyaPalette.current
    var showPosterDialog by remember { mutableStateOf(false) }
    var initialPosterMode by remember { mutableStateOf(MasjidPosterMode.TIMINGS) }

    val prayerRows = buildList {
        add(strings.fajr to masjid.fajr)
        add(strings.zuhr to masjid.zuhr)
        add(strings.asr to masjid.asr)
        add(strings.maghrib to masjid.maghrib)
        add(strings.isha to masjid.isha)
        if (!masjid.jummah.isNullOrBlank()) {
            add(strings.jummah to masjid.jummah)
        }
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = masjid.name, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (!masjid.photoUrl.isNullOrBlank()) {
                item {
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(210.dp)
                    ) {
                        SmartImage(
                            model = masjid.photoUrl,
                            contentDescription = masjid.name,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        StatusBadge(status = masjid.status)
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = masjid.name,
                            style = MaterialTheme.typography.headlineSmall,
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.LocationOn, contentDescription = null, tint = MaterialTheme.colorScheme.secondaryContainer)
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "${masjid.areaName} • ${masjid.address}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.9f)
                            )
                        }
                    }
                }
            }

            // Approved Prayer Timings Card
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.55f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Text(
                            text = strings.prayerTimings,
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Spacer(Modifier.height(12.dp))
                        prayerRows.forEach { (label, time24h) ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Surface(
                                    color = MaterialTheme.colorScheme.primaryContainer,
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Text(
                                        text = TimeUtils.format12Hour(time24h),
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (pendingRequestForMasjid != null) {
                item {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.secondaryContainer,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.55f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = strings.pendingApprovalNotice,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(Modifier.width(8.dp))
                            StatusBadge(status = pendingRequestForMasjid.status)
                        }
                    }
                }
            }

            // Action Buttons (Alerts, Picture Poster / Aelan Studio, Timing Request)
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = onEnableNotifications,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isSelectedForNotifications) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.primary,
                            contentColor = if (isSelectedForNotifications) MaterialTheme.colorScheme.onPrimaryContainer else Color.White
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("masjid_enable_alerts_button")
                    ) {
                        Icon(Icons.Default.NotificationsActive, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(if (isSelectedForNotifications) strings.activeNotifMasjid else strings.setForNotifications)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = {
                                initialPosterMode = MasjidPosterMode.TIMINGS
                                showPosterDialog = true
                            },
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.secondary,
                                contentColor = MaterialTheme.colorScheme.onSecondary
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 52.dp)
                                .testTag("masjid_poster_button")
                        ) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(if (strings.isUrdu) "تصویری پوسٹر" else "Timings Poster")
                        }

                        OutlinedButton(
                            onClick = {
                                initialPosterMode = MasjidPosterMode.ANNOUNCEMENT
                                showPosterDialog = true
                            },
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 52.dp)
                                .testTag("masjid_aelan_poster_button")
                        ) {
                            Icon(Icons.Default.Campaign, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(if (strings.isUrdu) "اعلان پوسٹر" else "Aelan Poster")
                        }
                    }

                    if (allowTimingRequests) {
                        OutlinedButton(
                            onClick = onRequestTimingChange,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("request_timing_change_button")
                        ) {
                            Icon(Icons.Default.Edit, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(strings.requestTimingChange)
                        }
                    }
                }
            }

            // Embedded OpenStreetMap + external directions
            item {
                val hasValidCoords = masjid.latitude in -90.0..90.0 &&
                    masjid.longitude in -180.0..180.0 &&
                    (masjid.latitude != 0.0 || masjid.longitude != 0.0)
                if (hasValidCoords) {
                    MasjidLeafletMapView(
                        centerLat = masjid.latitude,
                        centerLng = masjid.longitude,
                        masjids = listOf(masjid),
                        zoom = 15,
                        modifier = Modifier.height(220.dp)
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = {
                            onOpenDirections()
                            openExternalMaps(context, masjid.latitude, masjid.longitude, masjid.name)
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("open_in_maps_button")
                    ) {
                        Icon(Icons.Default.OpenInNew, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(strings.openInMaps)
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = if (strings.isUrdu) "اس مسجد کے نقشے کے نقاط دستیاب نہیں ہیں" else "Location pin is unavailable for this masjid.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                }
            }
        }
    }

    if (showPosterDialog) {
        MasjidPosterDialog(
            masjid = masjid,
            brandName = brandName,
            logoUrl = logoUrl,
            webUrl = webUrl,
            webDisplayUrl = webDisplayUrl,
            initialMode = initialPosterMode,
            defaultThemeId = activePalette.id,
            isUrdu = strings.isUrdu,
            onDismiss = { showPosterDialog = false }
        )
    }
}

@Composable
private fun MasjidPosterDialog(
    masjid: Masjid,
    brandName: String,
    logoUrl: String?,
    webUrl: String?,
    webDisplayUrl: String?,
    initialMode: MasjidPosterMode,
    defaultThemeId: String,
    isUrdu: Boolean,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var mode by remember { mutableStateOf(initialMode) }
    var selectedThemeId by remember { mutableStateOf(defaultThemeId) }
    var aelanCategory by remember { mutableStateOf(MasjidAelanCategory.GENERAL) }
    var aelanTitle by remember { mutableStateOf("${masjid.name} — اہم اعلان") }
    var aelanBody by remember {
        mutableStateOf("تمام اہلِ محلہ کو مطلع کیا جاتا ہے کہ مسجد میں بروقت تشریف لائیں اور باجماعت نماز کی پابندی فرمائیں۔")
    }
    var aelanSchedule by remember { mutableStateOf("") }
    var includeTimingsStrip by remember { mutableStateOf(true) }

    var cachedPhoto by remember { mutableStateOf<Bitmap?>(null) }
    var cachedLogo by remember { mutableStateOf<Bitmap?>(null) }
    var posterBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var sharing by remember { mutableStateOf(false) }

    val selectedPalette = remember(selectedThemeId) {
        GHOUSIYA_THEME_PALETTES.firstOrNull { it.id == selectedThemeId } ?: GHOUSIYA_THEME_PALETTES.first()
    }

    LaunchedEffect(masjid.photoUrl) {
        cachedPhoto = MasjidPosterGenerator.loadRemoteOrDataBitmap(masjid.photoUrl)
    }

    LaunchedEffect(logoUrl) {
        val remoteLogo = MasjidPosterGenerator.loadRemoteOrDataBitmap(logoUrl)
        cachedLogo = remoteLogo ?: BitmapFactory.decodeResource(context.resources, R.drawable.img_app_icon_fg)
    }

    LaunchedEffect(
        masjid.id,
        selectedPalette.id,
        brandName,
        mode,
        aelanCategory,
        aelanTitle,
        aelanBody,
        aelanSchedule,
        includeTimingsStrip,
        cachedPhoto,
        cachedLogo,
        webDisplayUrl
    ) {
        posterBitmap = MasjidPosterGenerator.renderPosterBitmap(
            masjid = masjid,
            palette = selectedPalette,
            brandName = brandName,
            mode = mode,
            aelanCategory = aelanCategory,
            aelanTitle = aelanTitle,
            aelanBody = aelanBody,
            aelanSchedule = aelanSchedule,
            includeTimingsStrip = includeTimingsStrip,
            cachedPhotoBitmap = cachedPhoto,
            logoBitmap = cachedLogo,
            webDisplayUrl = webDisplayUrl
        )
    }

    val caption = remember(
        masjid,
        mode,
        aelanCategory,
        aelanTitle,
        aelanBody,
        aelanSchedule,
        includeTimingsStrip,
        webUrl
    ) {
        val hasValidCoords = masjid.latitude in -90.0..90.0 &&
            masjid.longitude in -180.0..180.0 &&
            (masjid.latitude != 0.0 || masjid.longitude != 0.0)
        val osmLink = if (hasValidCoords) {
            "https://www.openstreetmap.org/?mlat=${masjid.latitude}&mlon=${masjid.longitude}#map=16/${masjid.latitude}/${masjid.longitude}"
        } else null
        val cleanWeb = webUrl?.trim()?.takeIf { it.isNotBlank() }
        if (mode == MasjidPosterMode.ANNOUNCEMENT) {
            buildList {
                add(aelanCategory.posterBadge)
                add("${masjid.name} (${masjid.areaName})")
                add("")
                add(aelanTitle.trim())
                add(aelanBody.trim())
                if (aelanSchedule.trim().isNotBlank()) add(aelanSchedule.trim())
                if (includeTimingsStrip) {
                    add("")
                    add(
                        "Fajr: ${TimeUtils.format12Hour(masjid.fajr)} | Zuhr: ${TimeUtils.format12Hour(masjid.zuhr)} | " +
                            "Asr: ${TimeUtils.format12Hour(masjid.asr)} | Maghrib: ${TimeUtils.format12Hour(masjid.maghrib)} | " +
                            "Isha: ${TimeUtils.format12Hour(masjid.isha)}" +
                            (if (!masjid.jummah.isNullOrBlank()) " | Jummah: ${TimeUtils.format12Hour(masjid.jummah)}" else "")
                    )
                }
                if (osmLink != null) {
                    add("")
                    add(osmLink)
                }
                if (cleanWeb != null) add("Web: $cleanWeb")
            }.joinToString("\n")
        } else {
            buildList {
                add(masjid.name)
                add("${masjid.areaName} • ${masjid.address}")
                add("")
                add("Fajr: ${TimeUtils.format12Hour(masjid.fajr)}")
                add("Zuhr: ${TimeUtils.format12Hour(masjid.zuhr)}")
                add("Asr: ${TimeUtils.format12Hour(masjid.asr)}")
                add("Maghrib: ${TimeUtils.format12Hour(masjid.maghrib)}")
                add("Isha: ${TimeUtils.format12Hour(masjid.isha)}")
                if (!masjid.jummah.isNullOrBlank()) {
                    add("Jummah: ${TimeUtils.format12Hour(masjid.jummah)}")
                }
                if (osmLink != null) {
                    add("")
                    add(osmLink)
                }
                if (cleanWeb != null) add("Web: $cleanWeb")
            }.joinToString("\n")
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = MaterialTheme.colorScheme.surface,
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = if (isUrdu) "تصویری پوسٹر اسٹوڈیو" else "Picture Poster Studio",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    OutlinedButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("close_poster_studio_button")
                    ) {
                        Icon(Icons.Default.Close, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text(if (isUrdu) "بند" else "Close")
                    }
                }

                // Mode Switcher
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = mode == MasjidPosterMode.TIMINGS,
                        onClick = { mode = MasjidPosterMode.TIMINGS },
                        label = { Text(if (isUrdu) "اوقاتِ نماز" else "Prayer Timings") },
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("poster_mode_timings")
                    )
                    FilterChip(
                        selected = mode == MasjidPosterMode.ANNOUNCEMENT,
                        onClick = { mode = MasjidPosterMode.ANNOUNCEMENT },
                        label = { Text(if (isUrdu) "مسجد اعلان" else "Masjid Aelan") },
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("poster_mode_announcement")
                    )
                }

                // Theme Selector (synced to active theme by default)
                Text(
                    text = if (isUrdu) "پوسٹر تھیم منتخب کریں" else "Poster Theme",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    GHOUSIYA_THEME_PALETTES.forEach { paletteItem ->
                        val isActiveDefault = paletteItem.id == defaultThemeId
                        val label = if (isUrdu) paletteItem.nameUr else paletteItem.nameEn
                        FilterChip(
                            selected = selectedThemeId == paletteItem.id,
                            onClick = { selectedThemeId = paletteItem.id },
                            label = {
                                Text(
                                    if (isActiveDefault) {
                                        if (isUrdu) "فعال: $label" else "Active: $label"
                                    } else label
                                )
                            },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }

                // Aelan inputs
                if (mode == MasjidPosterMode.ANNOUNCEMENT) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MasjidAelanCategory.entries.forEach { cat ->
                            FilterChip(
                                selected = aelanCategory == cat,
                                onClick = { aelanCategory = cat },
                                label = { Text(if (isUrdu) cat.labelUr else cat.labelEn) },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }

                    OutlinedTextField(
                        value = aelanTitle,
                        onValueChange = { if (it.length <= 120) aelanTitle = it },
                        label = { Text(if (isUrdu) "اعلان کا عنوان" else "Aelan Headline") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = aelanBody,
                        onValueChange = { if (it.length <= 600) aelanBody = it },
                        label = { Text(if (isUrdu) "اعلان کی تفصیل" else "Aelan Details") },
                        minLines = 3,
                        maxLines = 5,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = aelanSchedule,
                        onValueChange = { if (it.length <= 90) aelanSchedule = it },
                        label = { Text(if (isUrdu) "وقت / خطیب (اختیاری)" else "Time / Speaker (Optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = if (isUrdu) "نماز کے اوقات پوسٹر پر دکھائیں" else "Include Prayer Timings strip",
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.weight(1f)
                        )
                        Switch(
                            checked = includeTimingsStrip,
                            onCheckedChange = { includeTimingsStrip = it }
                        )
                    }
                }

                // Live Poster Preview
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(1080f / 1350f)
                        .clip(RoundedCornerShape(16.dp))
                        .background(selectedPalette.onPrimaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    val bmp = posterBitmap
                    if (bmp != null) {
                        Image(
                            bitmap = bmp.asImageBitmap(),
                            contentDescription = masjid.name,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize()
                        )
                    } else {
                        CircularProgressIndicator(color = selectedPalette.secondary)
                    }
                }

                Button(
                    onClick = {
                        val bmp = posterBitmap ?: return@Button
                        if (sharing) return@Button
                        sharing = true
                        scope.launch {
                            MasjidPosterGenerator.sharePosterBitmap(
                                context = context,
                                bitmap = bmp,
                                title = if (mode == MasjidPosterMode.ANNOUNCEMENT) aelanTitle.ifBlank { masjid.name } else masjid.name,
                                caption = caption
                            )
                            sharing = false
                        }
                    },
                    enabled = posterBitmap != null && !sharing,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("share_poster_button")
                ) {
                    Icon(Icons.Default.Share, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        if (sharing) {
                            if (isUrdu) "تیار ہو رہا ہے..." else "Preparing Poster..."
                        } else {
                            if (isUrdu) "پوسٹر شیئر / محفوظ کریں" else "Share Picture Poster"
                        }
                    )
                }
            }
        }
    }
}
