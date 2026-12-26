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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccessTime
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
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
import androidx.core.content.ContextCompat
import com.example.data.AreaItem
import com.example.data.UiState
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.MasjidLeafletMapView
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold700
import com.example.utils.TimeUtils
import com.google.android.gms.location.LocationServices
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
    var selectedArea by remember(areas) { mutableStateOf(areas.firstOrNull()) }
    var areaExpanded by remember { mutableStateOf(false) }
    var address by remember { mutableStateOf("") }
    var pickedLat by remember { mutableDoubleStateOf(selectedArea?.latitude?.takeIf { it != 0.0 } ?: 24.8607) }
    var pickedLng by remember { mutableDoubleStateOf(selectedArea?.longitude?.takeIf { it != 0.0 } ?: 67.0011) }

    var photoUrl by remember { mutableStateOf<String?>(null) }
    var isCompressingPhoto by remember { mutableStateOf(false) }

    var fajr by remember { mutableStateOf("") }
    var zuhr by remember { mutableStateOf("") }
    var asr by remember { mutableStateOf("") }
    var maghrib by remember { mutableStateOf("") }
    var isha by remember { mutableStateOf("") }
    var jummah by remember { mutableStateOf("") }

    var activePickerField by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                isCompressingPhoto = true
                val dataUrl = ImageUploadHelper.compressImageUriToDataUrl(context, uri).getOrNull()
                isCompressingPhoto = false
                if (dataUrl != null) {
                    photoUrl = dataUrl
                } else {
                    Toast.makeText(
                        context,
                        if (strings.isUrdu) "تصویر پروسیس کرنے میں مسئلہ آیا" else "Failed to process photo",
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
            LocationServices.getFusedLocationProviderClient(context).lastLocation
                .addOnSuccessListener { loc ->
                    if (loc != null) {
                        pickedLat = loc.latitude
                        pickedLng = loc.longitude
                    }
                }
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
                    ExposedDropdownMenuBox(
                        expanded = areaExpanded,
                        onExpandedChange = { areaExpanded = !areaExpanded }
                    ) {
                        OutlinedTextField(
                            value = selectedArea?.localizedName(strings.isUrdu) ?: "",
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
                                        selectedArea = area
                                        if (area.latitude != 0.0 || area.longitude != 0.0) {
                                            pickedLat = area.latitude
                                            pickedLng = area.longitude
                                        }
                                        areaExpanded = false
                                    }
                                )
                            }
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
                    Text(strings.selectMapLocation, style = MaterialTheme.typography.titleSmall)
                    OutlinedButton(
                        onClick = {
                            val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                            if (granted) {
                                LocationServices.getFusedLocationProviderClient(context).lastLocation
                                    .addOnSuccessListener { loc ->
                                        if (loc != null) {
                                            pickedLat = loc.latitude
                                            pickedLng = loc.longitude
                                        }
                                    }
                            } else {
                                locLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        }
                    ) {
                        Icon(Icons.Default.MyLocation, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(strings.useGpsLocation)
                    }
                }
                Spacer(Modifier.height(6.dp))
                MasjidLeafletMapView(
                    centerLat = pickedLat,
                    centerLng = pickedLng,
                    pickMode = true,
                    zoom = 14,
                    modifier = Modifier.height(220.dp),
                    onLocationPicked = { lat, lng ->
                        pickedLat = lat
                        pickedLng = lng
                    }
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = String.format(Locale.US, "Lat: %.5f, Lng: %.5f", pickedLat, pickedLng),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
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
                Text(strings.optionalPrayerTimes, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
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
                            errorMsg = "Please enter a valid masjid name (at least 2 characters)."
                            return@Button
                        }
                        if (address.trim().length < 4) {
                            errorMsg = "Please enter a complete address (at least 4 characters)."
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
                                errorMsg = result.exceptionOrNull()?.localizedMessage ?: "Submission failed."
                            }
                        }
                    },
                    enabled = !isSubmitting,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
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
