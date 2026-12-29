package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.AreaItem
import com.example.data.Masjid
import com.example.data.UiState
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.MasjidLeafletMapView
import com.example.ui.components.SmartImage
import com.example.ui.components.openExternalMaps
import com.example.ui.i18n.LocalAppStrings
import com.example.utils.LocationHelper
import com.example.utils.TimeUtils
import kotlinx.coroutines.launch

@SuppressLint("MissingPermission")
@Composable
fun MasjidsScreen(
    masjidsState: UiState<List<Masjid>>,
    areasState: UiState<List<AreaItem>> = UiState.Success(emptyList()),
    allowSubmission: Boolean = true,
    onSelectMasjid: (Masjid) -> Unit,
    onSubmitNewMasjid: () -> Unit,
    onTrackDirections: () -> Unit = {},
    onBack: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val strings = LocalAppStrings.current

    val areas = (areasState as? UiState.Success)?.data.orEmpty()
    var selectedAreaId by remember { mutableStateOf<String?>(null) }
    var searchQuery by remember { mutableStateOf("") }
    var showMap by remember { mutableStateOf(false) }
    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }
    var isLocating by remember { mutableStateOf(false) }
    var mapCenterVersion by remember { mutableIntStateOf(0) }

    var hasLocationPermission by remember {
        mutableStateOf(LocationHelper.hasLocationPermission(context))
    }

    fun refreshUserLocation(recenterMap: Boolean = false) {
        if (isLocating) return
        scope.launch {
            isLocating = true
            val loc = LocationHelper.fetchCurrentLocation(context)
            isLocating = false
            if (loc != null) {
                userLat = loc.latitude
                userLng = loc.longitude
                if (recenterMap) {
                    mapCenterVersion++
                }
            }
        }
    }

    val locLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants.values.any { it }
        hasLocationPermission = granted
        if (granted) {
            refreshUserLocation(recenterMap = true)
        }
    }

    LaunchedEffect(Unit) {
        if (hasLocationPermission) {
            refreshUserLocation(recenterMap = true)
        } else {
            locLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.nearbyMasjids, onBack = onBack) },
        floatingActionButton = {
            if (allowSubmission) {
                ExtendedFloatingActionButton(
                    onClick = onSubmitNewMasjid,
                    icon = { Icon(Icons.Default.Add, contentDescription = null) },
                    text = { Text(strings.submitMasjid) },
                    containerColor = MaterialTheme.colorScheme.secondary,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.testTag("submit_masjid_fab")
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text(strings.searchMasjidHint) },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("masjid_search_input")
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FilterChip(
                        selected = !showMap,
                        onClick = { showMap = false },
                        label = { Text(strings.listView) },
                        leadingIcon = { Icon(Icons.Default.List, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        modifier = Modifier.testTag("masjids_list_chip")
                    )
                    FilterChip(
                        selected = showMap,
                        onClick = { showMap = true },
                        label = { Text(strings.mapView) },
                        leadingIcon = { Icon(Icons.Default.Map, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        modifier = Modifier.testTag("masjids_map_chip")
                    )
                    Spacer(Modifier.weight(1f))
                    if (!hasLocationPermission) {
                        FilterChip(
                            selected = false,
                            onClick = {
                                locLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            },
                            label = { Text(strings.useGpsLocation) },
                            leadingIcon = { Icon(Icons.Default.MyLocation, contentDescription = null, modifier = Modifier.size(16.dp)) }
                        )
                    } else {
                        FilterChip(
                            selected = userLat != null,
                            onClick = { refreshUserLocation(recenterMap = true) },
                            label = {
                                Text(
                                    when {
                                        isLocating -> if (strings.isUrdu) "تلاش..." else "Locating..."
                                        userLat != null -> if (strings.isUrdu) "قریب ترین" else "Near You"
                                        else -> strings.useGpsLocation
                                    },
                                    maxLines = 1
                                )
                            },
                            leadingIcon = {
                                if (isLocating) {
                                    CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp)
                                } else {
                                    Icon(
                                        if (userLat != null) Icons.Default.Refresh else Icons.Default.MyLocation,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            },
                            modifier = Modifier.testTag("masjids_refresh_gps_chip")
                        )
                    }
                }
                if (areas.isNotEmpty()) {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        item {
                            FilterChip(
                                selected = selectedAreaId == null,
                                onClick = {
                                    selectedAreaId = null
                                    mapCenterVersion++
                                },
                                label = { Text(if (strings.isUrdu) "تمام علاقے" else "All Areas") }
                            )
                        }
                        items(areas, key = { it.id }) { area ->
                            FilterChip(
                                selected = selectedAreaId == area.id,
                                onClick = {
                                    selectedAreaId = if (selectedAreaId == area.id) null else area.id
                                    mapCenterVersion++
                                },
                                label = { Text(area.localizedName(strings.isUrdu)) }
                            )
                        }
                    }
                }
            }

            when (masjidsState) {
                is UiState.Loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                }
                is UiState.Error -> Box(Modifier.padding(16.dp)) {
                    ErrorBanner(message = masjidsState.message)
                }
                is UiState.Success -> {
                    val filtered = remember(masjidsState.data, searchQuery, selectedAreaId, userLat, userLng) {
                        val q = searchQuery.trim().lowercase()
                        val matches = masjidsState.data.filter {
                            val areaOk = selectedAreaId == null || it.areaId == selectedAreaId
                            val queryOk = q.isEmpty() ||
                                it.name.lowercase().contains(q) ||
                                it.areaName.lowercase().contains(q) ||
                                it.address.lowercase().contains(q)
                            areaOk && queryOk
                        }
                        if (userLat != null && userLng != null) {
                            matches.sortedBy {
                                TimeUtils.haversineDistanceKm(userLat!!, userLng!!, it.latitude, it.longitude)
                            }
                        } else matches
                    }

                    if (showMap) {
                        val selectedArea = remember(areas, selectedAreaId) {
                            areas.firstOrNull { it.id == selectedAreaId }
                        }
                        val validMasjid = remember(filtered) {
                            filtered.firstOrNull { m ->
                                m.latitude in -90.0..90.0 &&
                                    m.longitude in -180.0..180.0 &&
                                    (m.latitude != 0.0 || m.longitude != 0.0)
                            }
                        }
                        val areaLat = selectedArea?.latitude?.takeIf {
                            it in -90.0..90.0 && (it != 0.0 || selectedArea.longitude != 0.0)
                        }
                        val areaLng = selectedArea?.longitude?.takeIf {
                            it in -180.0..180.0 && (selectedArea.latitude != 0.0 || it != 0.0)
                        }
                        val centerLat = if (selectedAreaId != null) {
                            areaLat ?: validMasjid?.latitude ?: userLat ?: 24.8607
                        } else {
                            userLat ?: validMasjid?.latitude ?: 24.8607
                        }
                        val centerLng = if (selectedAreaId != null) {
                            areaLng ?: validMasjid?.longitude ?: userLng ?: 67.0011
                        } else {
                            userLng ?: validMasjid?.longitude ?: 67.0011
                        }
                        val areasToHighlight = remember(areas, selectedAreaId) {
                            if (selectedAreaId != null) areas.filter { it.id == selectedAreaId } else areas
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(horizontal = 16.dp)
                                .padding(bottom = 16.dp)
                        ) {
                            MasjidLeafletMapView(
                                centerLat = centerLat,
                                centerLng = centerLng,
                                masjids = filtered,
                                highlightedAreas = areasToHighlight,
                                userLat = userLat,
                                userLng = userLng,
                                zoom = if (selectedAreaId != null || userLat != null) 14 else 12,
                                centerVersion = mapCenterVersion,
                                modifier = Modifier.fillMaxSize(),
                                onMasjidSelected = { id ->
                                    filtered.firstOrNull { it.id == id }?.let(onSelectMasjid)
                                },
                                onRequestLocation = {
                                    if (hasLocationPermission) {
                                        refreshUserLocation(recenterMap = true)
                                    } else {
                                        locLauncher.launch(
                                            arrayOf(
                                                Manifest.permission.ACCESS_FINE_LOCATION,
                                                Manifest.permission.ACCESS_COARSE_LOCATION
                                            )
                                        )
                                    }
                                }
                            )
                        }
                    } else if (filtered.isEmpty()) {
                        Box(modifier = Modifier.padding(16.dp)) {
                            EmptyStateCard(
                                icon = Icons.Default.Mosque,
                                title = strings.noApprovedMasjids,
                                message = strings.noApprovedMasjidsTip,
                                actionLabel = if (allowSubmission) strings.submitMasjid else null,
                                onAction = if (allowSubmission) onSubmitNewMasjid else null
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(
                                start = 16.dp, end = 16.dp, top = 4.dp, bottom = 96.dp
                            ),
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            items(filtered, key = { it.id }) { masjid ->
                                val distKm = if (userLat != null && userLng != null) {
                                    TimeUtils.haversineDistanceKm(userLat!!, userLng!!, masjid.latitude, masjid.longitude)
                                } else null

                                UniqueMasjidArchCard(
                                    masjid = masjid,
                                    distKm = distKm,
                                    onClick = { onSelectMasjid(masjid) },
                                    onDirections = {
                                        onTrackDirections()
                                        openExternalMaps(context, masjid.latitude, masjid.longitude, masjid.name)
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun UniqueMasjidArchCard(
    masjid: Masjid,
    distKm: Double?,
    onClick: () -> Unit,
    onDirections: () -> Unit
) {
    val strings = LocalAppStrings.current
    val nextPrayer = remember(masjid.fajr, masjid.zuhr, masjid.asr, masjid.maghrib, masjid.isha) {
        TimeUtils.nextPrayer(masjid.fajr, masjid.zuhr, masjid.asr, masjid.maghrib, masjid.isha)
    }
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.975f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "masjid_card_scale"
    )

    val cardShape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp, bottomStart = 20.dp, bottomEnd = 20.dp)
    val primary = MaterialTheme.colorScheme.primary
    val secondary = MaterialTheme.colorScheme.secondary

    Surface(
        shape = cardShape,
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 2.dp,
        shadowElevation = 4.dp,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.7f)),
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(cardShape)
            .clickable(
                interactionSource = interactionSource,
                indication = ripple(),
                onClick = onClick
            )
            .testTag("masjid_arch_card")
    ) {
        Column {
            // Arch Hero Header with Photo or Theme Gradient + Floating Pills
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(152.dp)
                    .background(primary)
            ) {
                val safePhoto = masjid.photoUrl?.trim()?.takeIf {
                    it.startsWith("https://") || it.startsWith("data:image/")
                }
                if (safePhoto != null) {
                    SmartImage(
                        model = safePhoto,
                        contentDescription = masjid.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.radialGradient(
                                    colors = listOf(secondary.copy(alpha = 0.35f), primary)
                                )
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Mosque,
                            contentDescription = null,
                            tint = Color.White.copy(alpha = 0.25f),
                            modifier = Modifier.size(64.dp)
                        )
                    }
                }

                // Scrim for sharp readability
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(
                                    Color.Black.copy(alpha = 0.36f),
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.80f)
                                )
                            )
                        )
                )

                // Top floating pills (Next Prayer + Distance)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (nextPrayer != null) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = secondary
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Schedule,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = "${strings.prayerName(nextPrayer.key)} • ${TimeUtils.format12Hour(nextPrayer.time24h)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            }
                        }
                    } else {
                        Spacer(modifier = Modifier.width(1.dp))
                    }

                    if (distKm != null) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = Color.Black.copy(alpha = 0.45f),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.45f))
                        ) {
                            Text(
                                text = TimeUtils.formatDistance(distKm),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }

                // Bottom hero title + area tag + verified check
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = masjid.areaName.uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            color = secondary,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Icon(
                            imageVector = Icons.Default.Verified,
                            contentDescription = "Verified",
                            tint = secondary,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                    Text(
                        text = masjid.name,
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Card Body
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.LocationOn,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = masjid.address,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                // Active-highlighted 5-prayer timeline
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val itemsList = listOf(
                        Triple("fajr", strings.fajr, masjid.fajr),
                        Triple("zuhr", strings.zuhr, masjid.zuhr),
                        Triple("asr", strings.asr, masjid.asr),
                        Triple("maghrib", strings.maghrib, masjid.maghrib),
                        Triple("isha", strings.isha, masjid.isha)
                    )
                    itemsList.forEach { (key, label, time24) ->
                        ArchPrayerPill(
                            label = label,
                            time24h = time24,
                            isNext = nextPrayer != null && key == nextPrayer.key,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f))

                // Footer strip: Jummah + Directions + Details Arrow
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    if (!masjid.jummah.isNullOrBlank()) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.5f)),
                            shape = RoundedCornerShape(50)
                        ) {
                            Text(
                                text = "${if (strings.isUrdu) "جمعہ" else "Jummah"}: ${TimeUtils.format12Hour(masjid.jummah)}",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    } else {
                        Spacer(Modifier.width(4.dp))
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = onDirections,
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("masjid_directions_btn")
                        ) {
                            Icon(Icons.Default.Directions, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = if (strings.isUrdu) "راستہ" else "Directions",
                                style = MaterialTheme.typography.labelMedium
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                contentDescription = if (strings.isUrdu) "تفصیل دیکھیں" else "View details",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ArchPrayerPill(
    label: String,
    time24h: String,
    isNext: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = if (isNext) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(
            width = if (isNext) 1.5.dp else 1.dp,
            color = if (isNext) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)
        ),
        modifier = modifier
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 3.dp, vertical = 7.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = label,
                fontSize = 10.sp,
                fontWeight = if (isNext) FontWeight.Bold else FontWeight.Medium,
                color = if (isNext) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = TimeUtils.format12Hour(time24h).replace(" ", "\n"),
                fontSize = 10.sp,
                lineHeight = 12.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
                color = if (isNext) Color.White else MaterialTheme.colorScheme.onSurface,
                maxLines = 2
            )
        }
    }
}
