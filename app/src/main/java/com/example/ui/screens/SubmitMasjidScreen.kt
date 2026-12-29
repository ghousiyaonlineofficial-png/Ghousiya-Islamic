package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.widget.Toast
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.AreaItem
import com.example.data.DefaultPrayerSchedule
import com.example.data.UiState
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.MasjidLeafletMapView
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold700
import com.example.utils.GeoValidation
import com.example.utils.LocationHelper
import com.example.utils.TimeUtils
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale

import androidx.activity.result.PickVisualMediaRequest
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import com.example.ui.components.SmartImage
import com.example.utils.ImageUploadHelper

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("MissingPermission")
@Composable
fun SubmitMasjidScreen(
    areasState: UiState<List<AreaItem>>,
    defaultSchedule: DefaultPrayerSchedule? = null,
    isAccountSuspended: Boolean = false,
    isPaused: Boolean = false,
    onSubmit: suspend (
        name: String, areaId: String, areaName: String, address: String,
        lat: Double, lng: Double, fajr: String?, zuhr: String?, asr: String?,
        maghrib: String?, isha: String?, jummah: String?, photoUrl: String?
    ) -> Result<String>,
    onSubmitted: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val strings = LocalAppStrings.current
    val areas = (areasState as? UiState.Success)?.data.orEmpty()

    var name by remember { mutableStateOf("") }
    var customAreaName by remember { mutableStateOf("") }
    var selectedArea by remember { mutableStateOf(areas.firstOrNull()) }
    var userPickedCustomArea by remember { mutableStateOf(false) }
    var areaExpanded by remember { mutableStateOf(false) }
    var address by remember { mutableStateOf("") }
    var pickedLat by remember { mutableDoubleStateOf(selectedArea?.latitude?.takeIf { it != 0.0 } ?: 24.8607) }
    var pickedLng by remember { mutableDoubleStateOf(selectedArea?.longitude?.takeIf { it != 0.0 } ?: 67.0011) }
    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }
    var mapCenterVersion by remember { mutableIntStateOf(0) }
    var isDetectingLocation by remember { mutableStateOf(false) }
    var isResolvingPlace by remember { mutableStateOf(false) }
    var isSearchingMap by remember { mutableStateOf(false) }
    var lastAutoFilledAddress by remember { mutableStateOf<String?>(null) }
    var lastAutoFilledArea by remember { mutableStateOf<String?>(null) }
    var locationDetected by remember { mutableStateOf(false) }
    var locationAttempted by remember { mutableStateOf(false) }

    LaunchedEffect(areas) {
        if (areas.isNotEmpty() && selectedArea == null && !userPickedCustomArea) {
            val first = areas.first()
            selectedArea = first
            if (!locationDetected && mapCenterVersion == 0 && (first.latitude != 0.0 || first.longitude != 0.0)) {
                pickedLat = first.latitude
                pickedLng = first.longitude
                mapCenterVersion++
            }
        }
    }

    var photoUrl by remember { mutableStateOf<String?>(null) }
    var isCompressingPhoto by remember { mutableStateOf(false) }

    var fajr by remember { mutableStateOf(defaultSchedule?.fajr ?: "") }
    var zuhr by remember { mutableStateOf(defaultSchedule?.zuhr ?: "") }
    var asr by remember { mutableStateOf(defaultSchedule?.asr ?: "") }
    var maghrib by remember { mutableStateOf(defaultSchedule?.maghrib ?: "") }
    var isha by remember { mutableStateOf(defaultSchedule?.isha ?: "") }
    var jummah by remember { mutableStateOf(defaultSchedule?.jummah ?: "") }
    var defaultsAutoApplied by remember { mutableStateOf(defaultSchedule != null) }

    LaunchedEffect(defaultSchedule) {
        if (!defaultsAutoApplied && defaultSchedule != null &&
            fajr.isBlank() && zuhr.isBlank() && asr.isBlank() && maghrib.isBlank() && isha.isBlank()
        ) {
            fajr = defaultSchedule.fajr
            zuhr = defaultSchedule.zuhr
            asr = defaultSchedule.asr
            maghrib = defaultSchedule.maghrib
            isha = defaultSchedule.isha
            jummah = defaultSchedule.jummah.orEmpty()
            defaultsAutoApplied = true
        }
    }

    var activePickerField by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun applyResolvedPlaceToFields(
        place: LocationHelper.ResolvedPlace?,
        lat: Double,
        lng: Double,
        forceAddressUpdate: Boolean
    ) {
        if (place == null) return
        val newAddress = place.address?.trim()?.takeIf { it.isNotEmpty() }
        if (newAddress != null && (forceAddressUpdate || address.isBlank())) {
            lastAutoFilledAddress = newAddress
            address = newAddress
        }
        val cityText = place.city?.trim().orEmpty()
        val subAreaText = place.area?.trim().orEmpty()
        if (areas.isNotEmpty()) {
            if (!userPickedCustomArea) {
                val matched = GeoValidation.findBestMatchingArea(
                    areas = areas,
                    lat = lat,
                    lng = lng,
                    cityText = cityText,
                    subAreaText = subAreaText
                )
                if (matched != null) {
                    selectedArea = matched
                }
            }
        } else {
            val label = when {
                subAreaText.isNotEmpty() && cityText.isNotEmpty() && !subAreaText.equals(cityText, ignoreCase = true) ->
                    "$subAreaText, $cityText"
                cityText.isNotEmpty() -> cityText
                subAreaText.isNotEmpty() -> subAreaText
                else -> ""
            }
            if (label.isNotEmpty() && (forceAddressUpdate || customAreaName.isBlank())) {
                lastAutoFilledArea = label
                customAreaName = label
            }
        }
    }

    fun resolveAndFillFromCoords(lat: Double, lng: Double, forceAddressUpdate: Boolean) {
        scope.launch {
            isResolvingPlace = true
            val place = LocationHelper.reverseGeocodePlace(context, lat, lng)
            isResolvingPlace = false
            applyResolvedPlaceToFields(place, lat, lng, forceAddressUpdate = forceAddressUpdate)
        }
    }

    fun moveMapToQuery(query: String, showToastOnMiss: Boolean = false) {
        val clean = query.trim()
        if (clean.length < 3) return
        scope.launch {
            isSearchingMap = true
            val pt = LocationHelper.forwardGeocode(context, clean)
            isSearchingMap = false
            if (pt != null) {
                pickedLat = pt.latitude
                pickedLng = pt.longitude
                mapCenterVersion++
                locationDetected = false
            } else if (showToastOnMiss) {
                Toast.makeText(
                    context,
                    if (strings.isUrdu) "یہ مقام نقشے پر نہیں ملا" else "Location not found on map",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    fun detectAndApplyLocation(forceAddressUpdate: Boolean = false) {
        if (isDetectingLocation) return
        scope.launch {
            isDetectingLocation = true
            val loc = LocationHelper.fetchCurrentLocation(context)
            isDetectingLocation = false
            locationAttempted = true
            if (loc != null) {
                pickedLat = loc.latitude
                pickedLng = loc.longitude
                userLat = loc.latitude
                userLng = loc.longitude
                mapCenterVersion++
                locationDetected = true
                resolveAndFillFromCoords(loc.latitude, loc.longitude, forceAddressUpdate = forceAddressUpdate)
            } else {
                Toast.makeText(
                    context,
                    if (strings.isUrdu) "GPS لوکیشن نہیں ملی، براہِ کرم نقشے پر پن لگائیں"
                    else "Could not detect GPS location — tap the map to place the pin.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    // Auto-move map whenever user types a location in Full Address
    LaunchedEffect(address) {
        val trimmed = address.trim()
        if (trimmed.length < 4 || trimmed == lastAutoFilledAddress) return@LaunchedEffect
        delay(850L)
        if (trimmed != address.trim()) return@LaunchedEffect
        val cityHint = selectedArea?.city?.takeIf { it.isNotBlank() } ?: customAreaName.trim()
        val combined = if (cityHint.isNotBlank() && !trimmed.contains(cityHint, ignoreCase = true)) {
            "$trimmed, $cityHint"
        } else trimmed
        moveMapToQuery(combined, showToastOnMiss = false)
    }

    // Auto-move map whenever user types a City/Area manually
    LaunchedEffect(customAreaName, selectedArea) {
        if (selectedArea != null) return@LaunchedEffect
        val trimmed = customAreaName.trim()
        if (trimmed.length < 3 || trimmed == lastAutoFilledArea) return@LaunchedEffect
        delay(850L)
        if (trimmed != customAreaName.trim()) return@LaunchedEffect
        moveMapToQuery(trimmed, showToastOnMiss = false)
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                isCompressingPhoto = true
                val uploadedUrl = ImageUploadHelper.uploadImage(
                    context = context,
                    uri = uri,
                    maxDimensionPx = 1280
                ).getOrNull()
                isCompressingPhoto = false
                if (uploadedUrl != null) {
                    photoUrl = uploadedUrl
                } else {
                    Toast.makeText(
                        context,
                        if (strings.isUrdu) "تصویر اپلوڈ کرنے میں مسئلہ آیا" else "Failed to upload photo",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    val locLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        if (grants.values.any { it }) {
            detectAndApplyLocation(forceAddressUpdate = false)
        } else {
            locationAttempted = true
        }
    }

    // Auto-detect geolocation immediately when opening Add Masjid screen
    LaunchedEffect(Unit) {
        if (LocationHelper.hasLocationPermission(context)) {
            detectAndApplyLocation(forceAddressUpdate = false)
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
        topBar = { GhousiyaTopBar(title = strings.submitMasjid, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Surface(color = Gold100, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = strings.pendingApprovalNotice,
                        style = MaterialTheme.typography.bodySmall,
                        color = Gold700,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }

            if (isPaused) {
                item {
                    ErrorBanner(
                        message = if (strings.isUrdu) {
                            "ایڈمن کی جانب سے نئی مساجد شامل کرنے کی سہولت عارضی طور پر بند ہے۔"
                        } else {
                            "Masjid submissions are temporarily paused by administration."
                        }
                    )
                }
            }

            if (isAccountSuspended) {
                item {
                    ErrorBanner(
                        message = if (strings.isUrdu) {
                            "آپ کا اکاؤنٹ فی الحال معطل ہے۔ آپ نئی مسجد شامل نہیں کر سکتے۔"
                        } else {
                            "Your account is currently suspended. Submitting new masjids is disabled."
                        }
                    )
                }
            }

            if (errorMsg != null) {
                item { ErrorBanner(message = errorMsg!!) }
            }

            item {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text(strings.masjidNameLabel) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("submit_masjid_name_input")
                )
            }

            item {
                if (areas.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        ExposedDropdownMenuBox(
                            expanded = areaExpanded,
                            onExpandedChange = { areaExpanded = !areaExpanded }
                        ) {
                            OutlinedTextField(
                                value = if (selectedArea != null) {
                                    selectedArea?.localizedName(strings.isUrdu) ?: ""
                                } else {
                                    if (customAreaName.isNotBlank()) customAreaName
                                    else if (strings.isUrdu) "دوسرا علاقہ (دیگر)"
                                    else "Other / Custom Area"
                                },
                                onValueChange = {},
                                readOnly = true,
                                label = { Text(strings.areaLabel) },
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = areaExpanded) },
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                                    .fillMaxWidth()
                            )
                            ExposedDropdownMenu(
                                expanded = areaExpanded,
                                onDismissRequest = { areaExpanded = false }
                            ) {
                                areas.forEach { area ->
                                    DropdownMenuItem(
                                        text = { Text(area.localizedName(strings.isUrdu)) },
                                        onClick = {
                                            userPickedCustomArea = false
                                            selectedArea = area
                                            areaExpanded = false
                                            if (area.latitude != 0.0 || area.longitude != 0.0) {
                                                pickedLat = area.latitude
                                                pickedLng = area.longitude
                                                mapCenterVersion++
                                            } else {
                                                moveMapToQuery("${area.nameEn}, ${area.city}", showToastOnMiss = false)
                                            }
                                        }
                                    )
                                }
                                DropdownMenuItem(
                                    text = { Text(if (strings.isUrdu) "دوسرا علاقہ درج کریں (دیگر)" else "Other / Custom Area") },
                                    onClick = {
                                        userPickedCustomArea = true
                                        selectedArea = null
                                        areaExpanded = false
                                    }
                                )
                            }
                        }
                        if (selectedArea == null) {
                            OutlinedTextField(
                                value = customAreaName,
                                onValueChange = { customAreaName = it },
                                label = { Text(if (strings.isUrdu) "اپنے علاقے یا شہر کا نام" else "Custom Area / City Name") },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("submit_masjid_custom_area_input")
                            )
                        }
                    }
                } else {
                    OutlinedTextField(
                        value = customAreaName,
                        onValueChange = { customAreaName = it },
                        label = { Text(strings.areaLabel) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("submit_masjid_area_input")
                    )
                }
            }

            item {
                OutlinedTextField(
                    value = address,
                    onValueChange = { address = it },
                    label = { Text(strings.fullAddressLabel) },
                    minLines = 2,
                    trailingIcon = {
                        IconButton(
                            onClick = {
                                val cityHint = selectedArea?.city?.takeIf { it.isNotBlank() } ?: customAreaName.trim()
                                val query = if (cityHint.isNotBlank() && !address.contains(cityHint, ignoreCase = true)) {
                                    "${address.trim()}, $cityHint"
                                } else address.trim()
                                moveMapToQuery(query, showToastOnMiss = true)
                            },
                            enabled = address.trim().length >= 3 && !isSearchingMap
                        ) {
                            if (isSearchingMap) {
                                CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                            } else {
                                Icon(
                                    Icons.Default.Search,
                                    contentDescription = if (strings.isUrdu) "نقشے پر تلاش کریں" else "Find on map"
                                )
                            }
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("submit_masjid_address_input")
                )
            }

            // Interactive map pin picker
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(strings.selectMapLocation, style = MaterialTheme.typography.titleSmall)
                        if (isDetectingLocation) {
                            Text(
                                text = if (strings.isUrdu) "آپ کی لوکیشن معلوم کی جا رہی ہے…" else "Auto-detecting your GPS location…",
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800
                            )
                        } else if (isResolvingPlace) {
                            Text(
                                text = if (strings.isUrdu) "شہر اور پتہ خودکار طور پر درج کیا جا رہا ہے…" else "Auto-filling city & address from map…",
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800
                            )
                        } else if (isSearchingMap) {
                            Text(
                                text = if (strings.isUrdu) "نقشے کو اس مقام پر لے جایا جا رہا ہے…" else "Moving map to entered location…",
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800
                            )
                        } else if (locationDetected) {
                            Text(
                                text = if (strings.isUrdu) "GPS لوکیشن خودکار طور پر لگ گئی" else "GPS location auto-detected",
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800
                            )
                        } else if (locationAttempted) {
                            Text(
                                text = if (strings.isUrdu) "پن لگانے کے لیے نقشے پر ٹیپ کریں" else "Tap the map to auto-fill city & address",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    Spacer(Modifier.width(8.dp))
                    OutlinedButton(
                        onClick = {
                            if (LocationHelper.hasLocationPermission(context)) {
                                detectAndApplyLocation(forceAddressUpdate = true)
                            } else {
                                locLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        },
                        enabled = !isDetectingLocation
                    ) {
                        if (isDetectingLocation) {
                            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp)
                        } else {
                            Icon(Icons.Default.MyLocation, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                        Spacer(Modifier.width(6.dp))
                        Text(strings.useGpsLocation)
                    }
                }
                Spacer(Modifier.height(6.dp))
                MasjidLeafletMapView(
                    centerLat = pickedLat,
                    centerLng = pickedLng,
                    highlightedAreas = listOfNotNull(selectedArea),
                    userLat = userLat,
                    userLng = userLng,
                    pickMode = true,
                    zoom = 15,
                    centerVersion = mapCenterVersion,
                    modifier = Modifier.height(240.dp),
                    onLocationPicked = { lat, lng ->
                        pickedLat = lat
                        pickedLng = lng
                        locationDetected = false
                        resolveAndFillFromCoords(lat, lng, forceAddressUpdate = true)
                    }
                )
                Spacer(Modifier.height(4.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = String.format(Locale.US, "OpenStreetMap • Lat: %.5f, Lng: %.5f", pickedLat, pickedLng),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (locationDetected) {
                        Surface(color = Emerald100, shape = RoundedCornerShape(6.dp)) {
                            Text(
                                text = if (strings.isUrdu) "لائیو GPS" else "Live GPS",
                                style = MaterialTheme.typography.labelSmall,
                                color = Emerald800,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
            }

            // Masjid Photo (Optional)
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null, tint = Emerald800)
                            Text(
                                text = strings.masjidPhotoLabel,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }

                        if (photoUrl != null) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(170.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(MaterialTheme.colorScheme.surfaceVariant)
                            ) {
                                SmartImage(
                                    model = photoUrl,
                                    contentDescription = "Selected masjid photo",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                                Surface(
                                    color = Color.Black.copy(alpha = 0.65f),
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(8.dp)
                                        .minimumInteractiveComponentSize()
                                        .clickable { photoUrl = null }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Icon(
                                            Icons.Default.DeleteOutline,
                                            contentDescription = null,
                                            tint = Color.White,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            strings.removePhoto,
                                            color = Color.White,
                                            style = MaterialTheme.typography.labelSmall
                                        )
                                    }
                                }
                            }
                        }

                        OutlinedButton(
                            onClick = {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            if (isCompressingPhoto) {
                                CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                                Spacer(Modifier.width(8.dp))
                                Text(strings.loading)
                            } else {
                                Icon(Icons.Default.AddPhotoAlternate, contentDescription = null)
                                Spacer(Modifier.width(8.dp))
                                Text(if (photoUrl == null) strings.uploadPhoto else strings.changePhoto)
                            }
                        }
                    }
                }
            }

            // Optional prayer times
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = strings.optionalPrayerTimes,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.weight(1f)
                    )
                    if (defaultSchedule != null) {
                        TextButton(
                            onClick = {
                                fajr = defaultSchedule.fajr
                                zuhr = defaultSchedule.zuhr
                                asr = defaultSchedule.asr
                                maghrib = defaultSchedule.maghrib
                                isha = defaultSchedule.isha
                                jummah = defaultSchedule.jummah.orEmpty()
                            },
                            modifier = Modifier.testTag("submit_masjid_use_default_times_button")
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(if (strings.isUrdu) "ڈیفالٹ اوقات" else "Use Defaults")
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TimePickerFieldButton(strings.fajr, fajr, Modifier.weight(1f)) { activePickerField = "fajr" }
                        TimePickerFieldButton(strings.zuhr, zuhr, Modifier.weight(1f)) { activePickerField = "zuhr" }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TimePickerFieldButton(strings.asr, asr, Modifier.weight(1f)) { activePickerField = "asr" }
                        TimePickerFieldButton(strings.maghrib, maghrib, Modifier.weight(1f)) { activePickerField = "maghrib" }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TimePickerFieldButton(strings.isha, isha, Modifier.weight(1f)) { activePickerField = "isha" }
                        TimePickerFieldButton(strings.jummah, jummah, Modifier.weight(1f)) { activePickerField = "jummah" }
                    }
                }
            }

            item {
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = {
                        errorMsg = null
                        val areaId = selectedArea?.id ?: customAreaName.trim().lowercase().replace(Regex("[^a-z0-9]+"), "_").ifBlank { "general" }
                        val areaName = selectedArea?.nameEn ?: customAreaName.trim().ifBlank { "General Area" }
                        if (name.trim().length < 2) {
                            errorMsg = if (strings.isUrdu) "براہِ کرم مسجد کا صحیح نام درج کریں (کم از کم 2 حروف)۔"
                            else "Please enter a valid masjid name (at least 2 characters)."
                            return@Button
                        }
                        if (address.trim().length < 4) {
                            errorMsg = if (strings.isUrdu) "براہِ کرم مکمل پتہ درج کریں (کم از کم 4 حروف)۔"
                            else "Please enter a complete address (at least 4 characters)."
                            return@Button
                        }
                        if (pickedLat !in -90.0..90.0 || pickedLng !in -180.0..180.0 || (pickedLat == 0.0 && pickedLng == 0.0)) {
                            errorMsg = if (strings.isUrdu) "براہِ کرم نقشے پر درست مقام منتخب کریں۔"
                            else "Please select a valid location pin on the map."
                            return@Button
                        }
                        if (selectedArea != null && !GeoValidation.isPointInsideArea(pickedLat, pickedLng, selectedArea)) {
                            val areaTitle = selectedArea!!.localizedName(strings.isUrdu)
                            errorMsg = if (strings.isUrdu) {
                                "مسجد کا پن منتخب کردہ علاقے ($areaTitle) کی حدود کے اندر ہونا ضروری ہے۔"
                            } else {
                                "The masjid pin must be inside the selected area boundary ($areaTitle)."
                            }
                            return@Button
                        }
                        isSubmitting = true
                        scope.launch {
                            val result = onSubmit(
                                name, areaId, areaName, address,
                                pickedLat, pickedLng,
                                fajr.ifBlank { null }, zuhr.ifBlank { null }, asr.ifBlank { null },
                                maghrib.ifBlank { null }, isha.ifBlank { null }, jummah.ifBlank { null },
                                photoUrl
                            )
                            isSubmitting = false
                            if (result.isSuccess) {
                                Toast.makeText(context, strings.submissionSentSuccess, Toast.LENGTH_LONG).show()
                                onSubmitted()
                            } else {
                                errorMsg = result.exceptionOrNull()?.localizedMessage
                                    ?: if (strings.isUrdu) "درخواست جمع نہیں ہو سکی۔" else "Submission failed."
                            }
                        }
                    },
                    enabled = !isSubmitting && !isAccountSuspended && !isPaused,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(54.dp)
                        .testTag("submit_masjid_confirm_button")
                ) {
                    if (isSubmitting) CircularProgressIndicator(Modifier.size(22.dp), color = Color.White, strokeWidth = 2.dp)
                    else Text(strings.submitForApproval, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }

    if (activePickerField != null) {
        val currentVal = when (activePickerField) {
            "fajr" -> fajr
            "zuhr" -> zuhr
            "asr" -> asr
            "maghrib" -> maghrib
            "isha" -> isha
            else -> jummah
        }
        val (initH, initM) = TimeUtils.parseHourMinute(currentVal) ?: (5 to 30)
        val pickerState = rememberTimePickerState(initialHour = initH, initialMinute = initM)

        AlertDialog(
            onDismissRequest = { activePickerField = null },
            title = { Text(strings.prayerName(activePickerField ?: "")) },
            text = { TimePicker(state = pickerState) },
            confirmButton = {
                Button(onClick = {
                    val formatted = TimeUtils.formatHHmm(pickerState.hour, pickerState.minute)
                    when (activePickerField) {
                        "fajr" -> fajr = formatted
                        "zuhr" -> zuhr = formatted
                        "asr" -> asr = formatted
                        "maghrib" -> maghrib = formatted
                        "isha" -> isha = formatted
                        "jummah" -> jummah = formatted
                    }
                    activePickerField = null
                }) { Text(strings.confirm) }
            },
            dismissButton = {
                TextButton(onClick = { activePickerField = null }) { Text(strings.cancel) }
            }
        )
    }
}

@Composable
fun TimePickerFieldButton(
    label: String,
    value24h: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        modifier = modifier.height(58.dp)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(
                    text = if (value24h.isNotBlank()) TimeUtils.format12Hour(value24h) else "--:--",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
            Icon(Icons.Default.AccessTime, contentDescription = label, tint = Emerald800, modifier = Modifier.size(18.dp))
        }
    }
}
