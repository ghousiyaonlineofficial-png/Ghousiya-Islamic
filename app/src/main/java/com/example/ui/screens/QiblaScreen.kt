package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Paint
import android.graphics.Typeface
import android.hardware.GeomagneticField
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.display.DisplayManager
import android.location.Location
import android.location.LocationManager
import android.os.Looper
import android.provider.Settings
import android.view.Display
import android.view.Surface
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.GpsOff
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import coil.compose.AsyncImage
import com.example.R
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.LocalGhousiyaPalette
import com.example.ui.theme.StatusApprovedBg
import com.example.ui.theme.StatusApprovedFg
import com.example.ui.theme.StatusPendingBg
import com.example.ui.theme.StatusPendingFg
import com.example.utils.QiblaCalculator
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

private fun shortestAngleDelta(fromDeg: Float, toDeg: Float): Float {
    var diff = (toDeg - fromDeg) % 360f
    if (diff > 180f) diff -= 360f
    if (diff < -180f) diff += 360f
    return diff
}

private fun normalizeDeg(deg: Float): Float = ((deg % 360f) + 360f) % 360f

@SuppressLint("MissingPermission")
@Composable
fun QiblaScreen(
    onBack: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    val palette = LocalGhousiyaPalette.current
    val haptic = LocalHapticFeedback.current
    val isUrdu = strings.isUrdu

    var hasLocationPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }

    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }
    var userAlt by remember { mutableStateOf(0.0) }
    var gpsAccuracyMeters by remember { mutableStateOf<Float?>(null) }
    var gpsActive by remember { mutableStateOf(false) }
    var gpsEnabled by remember { mutableStateOf(true) }
    var refreshTrigger by remember { mutableIntStateOf(0) }
    var lastGpsUpdateMs by remember { mutableLongStateOf(0L) }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        hasLocationPermission = grants.values.any { it }
        if (hasLocationPermission) {
            refreshTrigger++
        }
    }

    // Live GPS updates via FusedLocationProviderClient
    DisposableEffect(context, hasLocationPermission, refreshTrigger) {
        if (!hasLocationPermission) {
            gpsActive = false
            onDispose { }
        } else {
            val locManager = context.getSystemService(LocationManager::class.java)
            val providerOn = try {
                locManager?.isProviderEnabled(LocationManager.GPS_PROVIDER) == true ||
                    locManager?.isProviderEnabled(LocationManager.NETWORK_PROVIDER) == true
            } catch (_: Exception) {
                true
            }
            gpsEnabled = providerOn

            val client = LocationServices.getFusedLocationProviderClient(context)
            val cts = CancellationTokenSource()

            fun applyLocation(loc: Location) {
                userLat = loc.latitude
                userLng = loc.longitude
                userAlt = if (loc.hasAltitude()) loc.altitude else 0.0
                gpsAccuracyMeters = if (loc.hasAccuracy()) loc.accuracy else null
                gpsActive = true
                gpsEnabled = true
                lastGpsUpdateMs = System.currentTimeMillis()
            }

            client.lastLocation.addOnSuccessListener { loc ->
                if (loc != null) applyLocation(loc)
            }

            client.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cts.token)
                .addOnSuccessListener { loc ->
                    if (loc != null) applyLocation(loc)
                }

            val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 3000L)
                .setMinUpdateIntervalMillis(1500L)
                .setMinUpdateDistanceMeters(2f)
                .build()

            val callback = object : LocationCallback() {
                override fun onLocationResult(result: LocationResult) {
                    result.lastLocation?.let { applyLocation(it) }
                }
            }

            try {
                client.requestLocationUpdates(request, callback, Looper.getMainLooper())
            } catch (_: SecurityException) {
                gpsActive = false
            }

            onDispose {
                cts.cancel()
                client.removeLocationUpdates(callback)
            }
        }
    }

    // Live True-North Compass Sensor Tracking
    var unwrappedHeading by remember { mutableFloatStateOf(0f) }
    var headingNormalized by remember { mutableFloatStateOf(0f) }
    var sensorAccuracy by remember { mutableIntStateOf(SensorManager.SENSOR_STATUS_UNRELIABLE) }
    var sensorAvailable by remember { mutableStateOf(true) }
    var sensorLive by remember { mutableStateOf(false) }
    var hasInitializedHeading by remember { mutableStateOf(false) }

    // Keep latest GPS coords accessible inside sensor callback for magnetic declination
    val latState = remember { mutableStateOf(userLat) }
    val lngState = remember { mutableStateOf(userLng) }
    val altState = remember { mutableStateOf(userAlt) }
    LaunchedEffect(userLat, userLng, userAlt) {
        latState.value = userLat
        lngState.value = userLng
        altState.value = userAlt
    }

    DisposableEffect(context) {
        val sensorManager = context.getSystemService(SensorManager::class.java)
        val displayManager = context.getSystemService(DisplayManager::class.java)
        val rotSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        val accelSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val magSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)

        if (sensorManager == null || (rotSensor == null && (accelSensor == null || magSensor == null))) {
            sensorAvailable = false
            sensorLive = false
            onDispose { }
        } else {
            val gravity = FloatArray(3)
            val geomagnetic = FloatArray(3)
            val rotationMatrix = FloatArray(9)
            val remappedMatrix = FloatArray(9)
            val orientation = FloatArray(3)
            var hasAccel = false
            var hasMag = false
            var smoothed = 0f
            var initialized = false
            var cachedDeclination = 0f
            var lastDeclinationTimeMs = 0L

            fun currentDeclination(): Float {
                val lat = latState.value ?: return 0f
                val lng = lngState.value ?: return 0f
                val now = System.currentTimeMillis()
                if (now - lastDeclinationTimeMs > 60_000L) {
                    cachedDeclination = try {
                        GeomagneticField(
                            lat.toFloat(),
                            lng.toFloat(),
                            altState.value.toFloat(),
                            now
                        ).declination
                    } catch (_: Exception) {
                        0f
                    }
                    lastDeclinationTimeMs = now
                }
                return cachedDeclination
            }

            val listener = object : SensorEventListener {
                override fun onSensorChanged(event: SensorEvent) {
                    val hasMatrix = when (event.sensor.type) {
                        Sensor.TYPE_ROTATION_VECTOR -> {
                            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
                            true
                        }
                        Sensor.TYPE_ACCELEROMETER -> {
                            val alpha = 0.25f
                            if (!hasAccel) {
                                System.arraycopy(event.values, 0, gravity, 0, 3)
                                hasAccel = true
                            } else {
                                for (i in 0..2) {
                                    gravity[i] = gravity[i] + alpha * (event.values[i] - gravity[i])
                                }
                            }
                            hasMag && SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
                        }
                        Sensor.TYPE_MAGNETIC_FIELD -> {
                            val alpha = 0.25f
                            if (!hasMag) {
                                System.arraycopy(event.values, 0, geomagnetic, 0, 3)
                                hasMag = true
                            } else {
                                for (i in 0..2) {
                                    geomagnetic[i] = geomagnetic[i] + alpha * (event.values[i] - geomagnetic[i])
                                }
                            }
                            hasAccel && SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
                        }
                        else -> false
                    }
                    if (!hasMatrix) return

                    // Always read screen rotation exclusively via DisplayManager
                    val rotation = displayManager?.getDisplay(Display.DEFAULT_DISPLAY)?.rotation ?: Surface.ROTATION_0
                    when (rotation) {
                        Surface.ROTATION_90 -> SensorManager.remapCoordinateSystem(
                            rotationMatrix, SensorManager.AXIS_Y, SensorManager.AXIS_MINUS_X, remappedMatrix
                        )
                        Surface.ROTATION_180 -> SensorManager.remapCoordinateSystem(
                            rotationMatrix, SensorManager.AXIS_MINUS_X, SensorManager.AXIS_MINUS_Y, remappedMatrix
                        )
                        Surface.ROTATION_270 -> SensorManager.remapCoordinateSystem(
                            rotationMatrix, SensorManager.AXIS_MINUS_Y, SensorManager.AXIS_X, remappedMatrix
                        )
                        else -> System.arraycopy(rotationMatrix, 0, remappedMatrix, 0, 9)
                    }

                    SensorManager.getOrientation(remappedMatrix, orientation)
                    val magneticDeg = normalizeDeg(Math.toDegrees(orientation[0].toDouble()).toFloat())
                    val trueNorthDeg = normalizeDeg(magneticDeg + currentDeclination())

                    if (!initialized) {
                        smoothed = trueNorthDeg
                        initialized = true
                        hasInitializedHeading = true
                    } else {
                        val delta = shortestAngleDelta(smoothed, trueNorthDeg)
                        smoothed += delta * 0.22f
                    }
                    unwrappedHeading = smoothed
                    headingNormalized = normalizeDeg(smoothed)
                    sensorLive = true
                }

                override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
                    if (sensor?.type == Sensor.TYPE_MAGNETIC_FIELD || sensor?.type == Sensor.TYPE_ROTATION_VECTOR) {
                        sensorAccuracy = accuracy
                    }
                }
            }

            if (rotSensor != null) {
                sensorManager.registerListener(listener, rotSensor, SensorManager.SENSOR_DELAY_GAME)
            } else {
                sensorManager.registerListener(listener, accelSensor, SensorManager.SENSOR_DELAY_GAME)
                sensorManager.registerListener(listener, magSensor, SensorManager.SENSOR_DELAY_GAME)
            }

            onDispose {
                sensorManager.unregisterListener(listener)
                sensorLive = false
            }
        }
    }

    val qibla = remember(userLat, userLng) {
        if (userLat != null && userLng != null) QiblaCalculator.calculate(userLat!!, userLng!!)
        else null
    }

    val qiblaBearing = qibla?.bearingDegrees?.toFloat() ?: 0f
    // Signed shortest turn from current phone heading to Qibla: positive = turn RIGHT, negative = turn LEFT
    val turnDelta = if (qibla != null) shortestAngleDelta(headingNormalized, qiblaBearing) else 0f
    val absTurn = abs(turnDelta)

    // Hysteresis for haptic pulse so it doesn't buzz repeatedly near the boundary
    var isAligned by remember { mutableStateOf(false) }
    LaunchedEffect(sensorLive, qibla, absTurn) {
        if (!sensorLive || qibla == null) {
            isAligned = false
        } else if (!isAligned && absTurn <= 5f) {
            isAligned = true
            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        } else if (isAligned && absTurn > 8f) {
            isAligned = false
        }
    }

    val alignedAccent = Color(0xFF10B981)
    val dialRingColor by animateColorAsState(
        targetValue = if (isAligned) alignedAccent else palette.secondary,
        animationSpec = tween(260),
        label = "dial_ring_color"
    )

    val pulseTransition = rememberInfiniteTransition(label = "live_pulse")
    val liveDotAlpha by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 0.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(900),
            repeatMode = RepeatMode.Reverse
        ),
        label = "live_dot_alpha"
    )

    val kaabaPreview = if (LocalInspectionMode.current) painterResource(R.drawable.img_kaaba) else null
    val primaryColor = palette.primary
    val primaryDarkColor = palette.onPrimaryContainer
    val goldColor = palette.secondary

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.qiblaTitle, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Live Status Bar + Refresh GPS
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val isFullyLive = sensorLive && gpsActive
                    val badgeBg = when {
                        isFullyLive -> StatusApprovedBg
                        sensorLive || gpsActive -> palette.secondaryContainer
                        else -> StatusPendingBg
                    }
                    val badgeFg = when {
                        isFullyLive -> StatusApprovedFg
                        sensorLive || gpsActive -> palette.onPrimaryContainer
                        else -> StatusPendingFg
                    }
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = badgeBg,
                        border = BorderStroke(1.dp, badgeFg.copy(alpha = 0.28f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(7.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .alpha(if (isFullyLive || sensorLive) liveDotAlpha else 1f)
                                    .background(
                                        if (isFullyLive) alignedAccent else badgeFg,
                                        CircleShape
                                    )
                            )
                            Text(
                                text = when {
                                    isFullyLive -> if (isUrdu) "لائیو کمپاس اور جی پی ایس فعال" else "LIVE • True North + GPS"
                                    sensorLive && !hasLocationPermission -> if (isUrdu) "کمپاس لائیو • لوکیشن دیں" else "Compass Live • Allow GPS"
                                    sensorLive -> if (isUrdu) "کمپاس لائیو • جی پی ایس تلاش..." else "Compass Live • Finding GPS…"
                                    !sensorAvailable -> strings.accuracyMissing
                                    else -> if (isUrdu) "سینسر شروع ہو رہا ہے..." else "Starting Live Sensor…"
                                },
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = badgeFg
                            )
                        }
                    }

                    if (hasLocationPermission) {
                        OutlinedButton(
                            onClick = { refreshTrigger++ },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier
                                .height(48.dp)
                                .testTag("qibla_refresh_gps_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = if (isUrdu) "لوکیشن ریفریش کریں" else "Refresh GPS",
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = if (isUrdu) "ریفریش" else "GPS",
                                style = MaterialTheme.typography.labelMedium
                            )
                        }
                    }
                }
            }

            // Location Permission Card (if not granted)
            if (!hasLocationPermission) {
                item {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = palette.secondaryContainer,
                        border = BorderStroke(1.dp, goldColor.copy(alpha = 0.55f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(
                                Icons.Default.LocationOn,
                                contentDescription = null,
                                tint = primaryColor,
                                modifier = Modifier.size(32.dp)
                            )
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = strings.locationRequiredForQibla,
                                style = MaterialTheme.typography.bodyMedium,
                                color = palette.onPrimaryContainer,
                                textAlign = TextAlign.Center
                            )
                            Spacer(Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    locationPermissionLauncher.launch(
                                        arrayOf(
                                            Manifest.permission.ACCESS_FINE_LOCATION,
                                            Manifest.permission.ACCESS_COARSE_LOCATION
                                        )
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = primaryColor),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("qibla_location_permission_button")
                            ) {
                                Icon(Icons.Default.MyLocation, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(strings.grantLocationPermission)
                            }
                        }
                    }
                }
            } else if (!gpsEnabled) {
                item {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = StatusPendingBg,
                        border = BorderStroke(1.dp, StatusPendingFg.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(Icons.Default.GpsOff, contentDescription = null, tint = StatusPendingFg)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (isUrdu) "موبائل کی لوکیشن (GPS) بند ہے" else "Device GPS is turned off",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.onPrimaryContainer
                                )
                                Text(
                                    text = if (isUrdu) "درست قبلہ رخ کے لیے لوکیشن آن کریں۔" else "Turn on Location Services for exact Qibla direction.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = palette.onPrimaryContainer.copy(alpha = 0.85f)
                                )
                            }
                            Button(
                                onClick = {
                                    context.startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))
                                },
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("qibla_open_gps_settings_button")
                            ) {
                                Text(if (isUrdu) "آن کریں" else "Enable")
                            }
                        }
                    }
                }
            }

            // Live Alignment / Turn Direction Guidance Pill
            if (qibla != null) {
                item {
                    val guidanceText = when {
                        !sensorAvailable -> String.format(
                            Locale.US,
                            "%.1f° %s %s",
                            qibla.bearingDegrees,
                            qibla.cardinalEn,
                            strings.directionFromNorth
                        )
                        isAligned -> if (isUrdu) "ماشاء اللہ! قبلہ رخ بالکل درست ہے" else "${strings.alignedWithQibla} ✓"
                        turnDelta > 0 -> if (isUrdu) "دائیں طرف ${absTurn.roundToInt()}° گھمائیں →" else "Turn ${absTurn.roundToInt()}° Right →"
                        else -> if (isUrdu) "← بائیں طرف ${absTurn.roundToInt()}° گھمائیں" else "← Turn ${absTurn.roundToInt()}° Left"
                    }
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = if (isAligned) StatusApprovedBg else primaryColor.copy(alpha = 0.1f),
                        border = BorderStroke(
                            width = if (isAligned) 2.dp else 1.dp,
                            color = if (isAligned) alignedAccent else primaryColor.copy(alpha = 0.28f)
                        ),
                        modifier = Modifier.testTag("qibla_guidance_pill")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = if (isAligned) Icons.Default.CheckCircle else Icons.Default.Explore,
                                contentDescription = null,
                                tint = if (isAligned) StatusApprovedFg else primaryColor,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                text = guidanceText,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (isAligned) StatusApprovedFg else primaryColor
                            )
                        }
                    }
                }
            } else if (hasLocationPermission && gpsEnabled) {
                item {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            strokeWidth = 2.dp,
                            color = primaryColor
                        )
                        Text(
                            text = if (isUrdu) "آپ کا لائیو مقام حاصل کیا جا رہا ہے..." else "Acquiring live GPS location…",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Live Rotating Compass Dial
            item {
                Box(
                    modifier = Modifier
                        .size(316.dp)
                        .padding(4.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val center = Offset(size.width / 2f, size.height / 2f)
                        val radius = size.minDimension / 2f - 22f

                        // Alignment outer glow halo
                        if (isAligned) {
                            drawCircle(
                                brush = Brush.radialGradient(
                                    colors = listOf(
                                        alignedAccent.copy(alpha = 0.35f),
                                        Color.Transparent
                                    ),
                                    center = center,
                                    radius = radius + 24f
                                ),
                                radius = radius + 24f,
                                center = center
                            )
                        }

                        // Fixed top indicator chevron (phone pointing direction)
                        val markerTipY = center.y - radius - 2f
                        val markerPath = Path().apply {
                            moveTo(center.x, markerTipY + 12f)
                            lineTo(center.x - 14f, markerTipY - 14f)
                            lineTo(center.x + 14f, markerTipY - 14f)
                            close()
                        }
                        drawPath(markerPath, color = dialRingColor)

                        // Rotate dial smoothly using unwrapped true-north heading
                        rotate(degrees = -unwrappedHeading, pivot = center) {
                            // Outer dark dial disc
                            drawCircle(color = primaryDarkColor, radius = radius, center = center)
                            drawCircle(
                                color = dialRingColor,
                                radius = radius,
                                center = center,
                                style = Stroke(width = if (isAligned) 8f else 5f)
                            )
                            drawCircle(
                                color = primaryColor,
                                radius = radius - 24f,
                                center = center
                            )

                            // Degree tick marks every 5°
                            for (deg in 0 until 360 step 5) {
                                val rad = Math.toRadians((deg - 90).toDouble())
                                val isMajor = deg % 90 == 0
                                val isMedium = deg % 30 == 0
                                val isMinor10 = deg % 10 == 0
                                val innerR = radius - when {
                                    isMajor -> 40f
                                    isMedium -> 32f
                                    isMinor10 -> 24f
                                    else -> 18f
                                }
                                val start = Offset(
                                    center.x + innerR * cos(rad).toFloat(),
                                    center.y + innerR * sin(rad).toFloat()
                                )
                                val end = Offset(
                                    center.x + (radius - 10f) * cos(rad).toFloat(),
                                    center.y + (radius - 10f) * sin(rad).toFloat()
                                )
                                drawLine(
                                    color = when {
                                        deg == 0 -> Color(0xFFEF4444)
                                        isMajor -> goldColor
                                        isMedium -> Color.White.copy(alpha = 0.78f)
                                        else -> Color.White.copy(alpha = 0.30f)
                                    },
                                    start = start,
                                    end = end,
                                    strokeWidth = when {
                                        deg == 0 -> 6f
                                        isMajor -> 4.5f
                                        isMedium -> 2.8f
                                        else -> 1.6f
                                    },
                                    cap = StrokeCap.Round
                                )
                            }

                            // Cardinal direction labels (N / E / S / W)
                            val labelRadius = radius - 60f
                            val labelPaint = Paint().apply {
                                isAntiAlias = true
                                textAlign = Paint.Align.CENTER
                                textSize = 36f
                                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                            }
                            listOf(
                                0 to "N",
                                90 to "E",
                                180 to "S",
                                270 to "W"
                            ).forEach { (deg, letter) ->
                                val rad = Math.toRadians((deg - 90).toDouble())
                                val lx = center.x + labelRadius * cos(rad).toFloat()
                                val ly = center.y + labelRadius * sin(rad).toFloat() + 12f
                                labelPaint.color = if (deg == 0) Color(0xFFFCA5A5).toArgb() else Color.White.toArgb()
                                drawContext.canvas.nativeCanvas.drawText(letter, lx, ly, labelPaint)
                            }

                            // Qibla direction arrow on the dial
                            if (qibla != null) {
                                val qRad = (qiblaBearing - 90f) * (PI / 180.0)
                                val tipR = radius - 14f
                                val baseR = 96f
                                val tip = Offset(
                                    center.x + tipR * cos(qRad).toFloat(),
                                    center.y + tipR * sin(qRad).toFloat()
                                )
                                val shaftEnd = Offset(
                                    center.x + (tipR - 26f) * cos(qRad).toFloat(),
                                    center.y + (tipR - 26f) * sin(qRad).toFloat()
                                )
                                val basePoint = Offset(
                                    center.x + baseR * cos(qRad).toFloat(),
                                    center.y + baseR * sin(qRad).toFloat()
                                )
                                val perpLeft = Offset(
                                    center.x + (tipR - 38f) * cos(qRad).toFloat() + 20f * cos(qRad - PI / 2).toFloat(),
                                    center.y + (tipR - 38f) * sin(qRad).toFloat() + 20f * sin(qRad - PI / 2).toFloat()
                                )
                                val perpRight = Offset(
                                    center.x + (tipR - 38f) * cos(qRad).toFloat() + 20f * cos(qRad + PI / 2).toFloat(),
                                    center.y + (tipR - 38f) * sin(qRad).toFloat() + 20f * sin(qRad + PI / 2).toFloat()
                                )
                                drawLine(
                                    color = dialRingColor,
                                    start = basePoint,
                                    end = shaftEnd,
                                    strokeWidth = 9f,
                                    cap = StrokeCap.Round
                                )
                                val arrowPath = Path().apply {
                                    moveTo(tip.x, tip.y)
                                    lineTo(perpLeft.x, perpLeft.y)
                                    lineTo(perpRight.x, perpRight.y)
                                    close()
                                }
                                drawPath(arrowPath, color = dialRingColor)
                                // Glowing dot at Qibla rim
                                drawCircle(
                                    color = dialRingColor,
                                    radius = 9f,
                                    center = Offset(
                                        center.x + (radius) * cos(qRad).toFloat(),
                                        center.y + (radius) * sin(qRad).toFloat()
                                    )
                                )
                            }
                        }
                    }

                    // Center Kaaba emblem
                    Surface(
                        shape = CircleShape,
                        border = BorderStroke(3.dp, dialRingColor),
                        color = primaryDarkColor,
                        modifier = Modifier.size(92.dp)
                    ) {
                        AsyncImage(
                            model = R.drawable.img_kaaba,
                            contentDescription = "Holy Kaaba direction emblem",
                            placeholder = kaabaPreview,
                            error = kaabaPreview,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxSize()
                                .clip(CircleShape)
                        )
                    }
                }
            }

            // Telemetry Grid (2x2)
            item {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        QiblaMetricCard(
                            label = if (isUrdu) "لائیو ہیڈنگ" else "Live Heading",
                            value = if (sensorAvailable && hasInitializedHeading) {
                                String.format(
                                    Locale.US,
                                    "%.0f° %s",
                                    headingNormalized,
                                    QiblaCalculator.cardinalDirection(headingNormalized.toDouble())
                                )
                            } else "—",
                            valueColor = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                        QiblaMetricCard(
                            label = if (isUrdu) "قبلہ زاویہ (حقیقی شمال)" else "Qibla Bearing",
                            value = if (qibla != null) {
                                String.format(Locale.US, "%.1f° %s", qibla.bearingDegrees, qibla.cardinalEn)
                            } else "—",
                            valueColor = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        QiblaMetricCard(
                            label = strings.distanceToKaaba,
                            value = if (qibla != null) String.format(Locale.US, "%.0f km", qibla.distanceKm) else "—",
                            valueColor = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                        val accLabel = when {
                            !sensorAvailable -> strings.accuracyMissing
                            sensorAccuracy == SensorManager.SENSOR_STATUS_ACCURACY_HIGH -> strings.accuracyHigh
                            sensorAccuracy == SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM -> strings.accuracyMedium
                            else -> if (sensorLive) strings.accuracyLow else "—"
                        }
                        QiblaMetricCard(
                            label = strings.sensorAccuracy,
                            value = accLabel,
                            valueColor = if (!sensorAvailable || sensorAccuracy <= SensorManager.SENSOR_STATUS_ACCURACY_LOW)
                                StatusPendingFg else StatusApprovedFg,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Live GPS Coordinate Chip
            if (userLat != null && userLng != null) {
                item {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.GpsFixed,
                                contentDescription = null,
                                tint = StatusApprovedFg,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = String.format(
                                    Locale.US,
                                    "%.5f°, %.5f°%s",
                                    userLat,
                                    userLng,
                                    gpsAccuracyMeters?.let { "  •  ±${it.roundToInt()} m" } ?: ""
                                ),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = if (lastGpsUpdateMs > 0L) (if (isUrdu) "لائیو" else "LIVE") else "",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = StatusApprovedFg
                            )
                        }
                    }
                }
            }

            // Calibration Instructions Card
            item {
                val needsCalibration = !sensorAvailable || sensorAccuracy <= SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = if (needsCalibration) StatusPendingBg.copy(alpha = 0.8f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                    border = BorderStroke(
                        1.dp,
                        if (needsCalibration) goldColor.copy(alpha = 0.55f) else MaterialTheme.colorScheme.outline.copy(alpha = 0.35f)
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Default.WarningAmber,
                            contentDescription = null,
                            tint = if (needsCalibration) StatusPendingFg else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = strings.calibrationTitle,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = strings.calibrationBody,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun QiblaMetricCard(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.55f)),
        modifier = modifier
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                maxLines = 1
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = valueColor,
                textAlign = TextAlign.Center
            )
        }
    }
}
