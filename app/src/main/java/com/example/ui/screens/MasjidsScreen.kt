package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.AreaItem
import com.example.data.Masjid
import com.example.data.UiState
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.MasjidLeafletMapView
import com.example.ui.components.StatusBadge
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold500
import com.example.utils.LocationHelper
import com.example.utils.TimeUtils
import kotlinx.coroutines.launch

@SuppressLint("MissingPermission")
@Composable
fun MasjidsScreen(
    masjidsState: UiState<List<Masjid>>,
    areasState: UiState<List<AreaItem>> = UiState.Success(emptyList()),
    onSelectMasjid: (Masjid) -> Unit,
    onSubmitNewMasjid: () -> Unit,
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

    // Auto-detect geolocation immediately when viewing Nearby Masjids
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
            ExtendedFloatingActionButton(
                onClick = onSubmitNewMasjid,
                icon = { Icon(Icons.Default.Add, contentDescription = null) },
                text = { Text(strings.submitMasjid) },
                containerColor = Gold500,
                contentColor = Emerald950,
                modifier = Modifier.testTag("submit_masjid_fab")
            )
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
                    shape = RoundedCornerShape(14.dp),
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
                                onClick = { selectedAreaId = null },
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
                        val centerLat = userLat ?: filtered.firstOrNull()?.latitude ?: 24.8607
                        val centerLng = userLng ?: filtered.firstOrNull()?.longitude ?: 67.0011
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
                                zoom = if (userLat != null) 14 else 12,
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
                                actionLabel = strings.submitMasjid,
                                onAction = onSubmitNewMasjid
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(
                                start = 16.dp, end = 16.dp, top = 4.dp, bottom = 96.dp
                            ),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            items(filtered, key = { it.id }) { masjid ->
                                val distKm = if (userLat != null && userLng != null) {
                                    TimeUtils.haversineDistanceKm(userLat!!, userLng!!, masjid.latitude, masjid.longitude)
                                } else null

                                Surface(
                                    shape = RoundedCornerShape(18.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    tonalElevation = 1.dp,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.7f)),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onSelectMasjid(masjid) }
                                ) {
                                    Column(modifier = Modifier.padding(16.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                                        ) {
                                            if (!masjid.photoUrl.isNullOrBlank()) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(54.dp)
                                                        .clip(RoundedCornerShape(12.dp))
                                                        .background(MaterialTheme.colorScheme.surfaceVariant)
                                                ) {
                                                    com.example.ui.components.SmartImage(
                                                        model = masjid.photoUrl,
                                                        contentDescription = masjid.name,
                                                        contentScale = ContentScale.Crop,
                                                        modifier = Modifier.fillMaxSize()
                                                    )
                                                }
                                            }
                                            Column(modifier = Modifier.weight(1f)) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.SpaceBetween
                                                ) {
                                                    Text(
                                                        text = masjid.name,
                                                        style = MaterialTheme.typography.titleMedium,
                                                        fontWeight = FontWeight.Bold,
                                                        color = MaterialTheme.colorScheme.primary,
                                                        modifier = Modifier.weight(1f)
                                                    )
                                                    StatusBadge(status = masjid.status)
                                                }
                                                Spacer(Modifier.height(4.dp))
                                                Text(
                                                    text = "${masjid.areaName} • ${masjid.address}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                            }
                                        }
                                        if (distKm != null) {
                                            Spacer(Modifier.height(6.dp))
                                            Surface(
                                                color = Emerald100,
                                                shape = RoundedCornerShape(8.dp)
                                            ) {
                                                Text(
                                                    text = "${TimeUtils.formatDistance(distKm)} ${strings.distanceAway}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = Emerald800,
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                                )
                                            }
                                        }
                                        Spacer(Modifier.height(10.dp))
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            MiniTimePill(strings.fajr, masjid.fajr)
                                            MiniTimePill(strings.zuhr, masjid.zuhr)
                                            MiniTimePill(strings.asr, masjid.asr)
                                            MiniTimePill(strings.maghrib, masjid.maghrib)
                                            MiniTimePill(strings.isha, masjid.isha)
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
private fun MiniTimePill(label: String, time24h: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = TimeUtils.format12Hour(time24h).replace(" ", "\n"),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 2
        )
    }
}
