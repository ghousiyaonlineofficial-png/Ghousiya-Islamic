package com.example.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.display.DisplayManager
import android.view.Display
import android.view.Surface
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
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
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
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
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald900
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.ui.theme.StatusApprovedBg
import com.example.ui.theme.StatusApprovedFg
import com.example.ui.theme.StatusPendingBg
import com.example.ui.theme.StatusPendingFg
import com.example.utils.QiblaCalculator
import com.google.android.gms.location.LocationServices
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

@SuppressLint("MissingPermission")
@Composable
fun QiblaScreen(
    onBack: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val strings = LocalAppStrings.current

    var hasLocationPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }

    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        hasLocationPermission = grants.values.any { it }
    }

    LaunchedEffect(hasLocationPermission) {
        if (hasLocationPermission) {
            val client = LocationServices.getFusedLocationProviderClient(context)
            client.lastLocation.addOnSuccessListener { loc ->
                if (loc != null) {
                    userLat = loc.latitude
                    userLng = loc.longitude
                }
            }
        }
    }

    var azimuthDegrees by remember { mutableFloatStateOf(0f) }
    var sensorAccuracy by remember { mutableIntStateOf(SensorManager.SENSOR_STATUS_UNRELIABLE) }
    var sensorAvailable by remember { mutableStateOf(true) }

    DisposableEffect(context) {
        val sensorManager = context.getSystemService(SensorManager::class.java)
        val displayManager = context.getSystemService(DisplayManager::class.java)
        val rotSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        val accelSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val magSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)

        if (sensorManager == null || (rotSensor == null && (accelSensor == null || magSensor == null))) {
            sensorAvailable = false
            onDispose { }
        } else {
            val gravity = FloatArray(3)
            val geomagnetic = FloatArray(3)
            val rotationMatrix = FloatArray(9)
            val remappedMatrix = FloatArray(9)
            val orientation = FloatArray(3)

            val listener = object : SensorEventListener {
                override fun onSensorChanged(event: SensorEvent) {
                    val hasMatrix = when (event.sensor.type) {
                        Sensor.TYPE_ROTATION_VECTOR -> {
                            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
                            true
                        }
                        Sensor.TYPE_ACCELEROMETER -> {
                            System.arraycopy(event.values, 0, gravity, 0, 3)
                            SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
                        }
                        Sensor.TYPE_MAGNETIC_FIELD -> {
                            System.arraycopy(event.values, 0, geomagnetic, 0, 3)
                            SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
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
                    val deg = ((Math.toDegrees(orientation[0].toDouble()).toFloat()) + 360f) % 360f
                    azimuthDegrees = deg
                }

                override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
                    sensorAccuracy = accuracy
                }
            }

            if (rotSensor != null) {
                sensorManager.registerListener(listener, rotSensor, SensorManager.SENSOR_DELAY_UI)
            } else {
                sensorManager.registerListener(listener, accelSensor, SensorManager.SENSOR_DELAY_UI)
                sensorManager.registerListener(listener, magSensor, SensorManager.SENSOR_DELAY_UI)
            }

            onDispose {
                sensorManager.unregisterListener(listener)
            }
        }
    }

    val qibla = remember(userLat, userLng) {
        if (userLat != null && userLng != null) QiblaCalculator.calculate(userLat!!, userLng!!)
        else null
    }

    val qiblaBearing = qibla?.bearingDegrees?.toFloat() ?: 0f
    val dialRotation by animateFloatAsState(
        targetValue = -azimuthDegrees,
        animationSpec = tween(durationMillis = 120),
        label = "compass_dial"
    )
    val qiblaPointerAngle = (qiblaBearing - azimuthDegrees + 360f) % 360f
    val diffToQibla = minOf(qiblaPointerAngle, 360f - qiblaPointerAngle)
    val isAligned = sensorAvailable && qibla != null && abs(diffToQibla) <= 6f

    val kaabaPreview = if (LocalInspectionMode.current) painterResource(R.drawable.img_kaaba) else null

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
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (!hasLocationPermission) {
                item {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = Gold100,
                        border = BorderStroke(1.dp, Gold500.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(Icons.Default.LocationOn, contentDescription = null, tint = Gold700, modifier = Modifier.size(32.dp))
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = strings.locationRequiredForQibla,
                                style = MaterialTheme.typography.bodyMedium,
                                color = Emerald950,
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
                                colors = ButtonDefaults.buttonColors(containerColor = Emerald800),
                                modifier = Modifier.testTag("qibla_location_permission_button")
                            ) {
                                Text(strings.grantLocationPermission)
                            }
                        }
                    }
                }
            }

            // Alignment Status Pill
            if (qibla != null) {
                item {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = if (isAligned) StatusApprovedBg else Emerald100,
                        border = BorderStroke(1.dp, if (isAligned) StatusApprovedFg else Emerald800.copy(alpha = 0.25f))
                    ) {
                        Text(
                            text = if (isAligned) strings.alignedWithQibla
                            else String.format(Locale.US, "%.1f° %s %s", qibla.bearingDegrees, qibla.cardinalEn, strings.directionFromNorth),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (isAligned) StatusApprovedFg else Emerald800,
                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp)
                        )
                    }
                }
            }

            // Compass Dial
            item {
                Box(
                    modifier = Modifier
                        .size(290.dp)
                        .padding(6.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(
                        modifier = Modifier
                            .fillMaxSize()
                            .rotate(dialRotation)
                    ) {
                        val center = Offset(size.width / 2f, size.height / 2f)
                        val radius = size.minDimension / 2f - 6f

                        // Outer dark emerald ring
                        drawCircle(color = Emerald950, radius = radius, center = center)
                        drawCircle(
                            color = Gold400,
                            radius = radius,
                            center = center,
                            style = Stroke(width = 6f)
                        )
                        drawCircle(
                            color = Emerald900,
                            radius = radius - 22f,
                            center = center
                        )

                        // Degree tick marks
                        for (deg in 0 until 360 step 10) {
                            val rad = Math.toRadians((deg - 90).toDouble())
                            val isMajor = deg % 90 == 0
                            val isMedium = deg % 30 == 0
                            val innerR = radius - when {
                                isMajor -> 42f
                                isMedium -> 32f
                                else -> 20f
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
                                color = if (deg == 0) Gold400 else Color.White.copy(alpha = if (isMajor) 0.9f else 0.4f),
                                start = start,
                                end = end,
                                strokeWidth = if (isMajor) 5f else 2f,
                                cap = StrokeCap.Round
                            )
                        }

                        // Qibla pointer needle pointing toward Kaaba bearing on dial
                        if (qibla != null) {
                            val qRad = (qiblaBearing - 90f) * (PI / 180.0)
                            val tipR = radius - 26f
                            val tip = Offset(
                                center.x + tipR * cos(qRad).toFloat(),
                                center.y + tipR * sin(qRad).toFloat()
                            )
                            val perpLeft = Offset(
                                center.x + 18f * cos(qRad - PI / 2).toFloat(),
                                center.y + 18f * sin(qRad - PI / 2).toFloat()
                            )
                            val perpRight = Offset(
                                center.x + 18f * cos(qRad + PI / 2).toFloat(),
                                center.y + 18f * sin(qRad + PI / 2).toFloat()
                            )
                            val arrowPath = Path().apply {
                                moveTo(tip.x, tip.y)
                                lineTo(perpLeft.x, perpLeft.y)
                                lineTo(perpRight.x, perpRight.y)
                                close()
                            }
                            drawPath(arrowPath, color = if (isAligned) Color(0xFF4CE0A0) else Gold400)
                        }
                    }

                    // Center Kaaba emblem
                    Surface(
                        shape = CircleShape,
                        border = BorderStroke(2.5.dp, if (isAligned) Color(0xFF4CE0A0) else Gold400),
                        color = Emerald900,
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

            // Telemetry cards
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = strings.distanceToKaaba,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = if (qibla != null) String.format(Locale.US, "%.0f km", qibla.distanceKm) else "—",
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }

                    val accLabel = when {
                        !sensorAvailable -> strings.accuracyMissing
                        sensorAccuracy == SensorManager.SENSOR_STATUS_ACCURACY_HIGH -> strings.accuracyHigh
                        sensorAccuracy == SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM -> strings.accuracyMedium
                        else -> strings.accuracyLow
                    }
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = strings.sensorAccuracy,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = accLabel,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = if (!sensorAvailable || sensorAccuracy <= SensorManager.SENSOR_STATUS_ACCURACY_LOW)
                                    StatusPendingFg else StatusApprovedFg,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }
            }

            // Calibration instructions card
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = StatusPendingBg.copy(alpha = 0.7f),
                    border = BorderStroke(1.dp, Gold500.copy(alpha = 0.45f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Default.WarningAmber,
                            contentDescription = null,
                            tint = StatusPendingFg,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = strings.calibrationTitle,
                                style = MaterialTheme.typography.titleSmall,
                                color = Emerald950,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = strings.calibrationBody,
                                style = MaterialTheme.typography.bodySmall,
                                color = Emerald950.copy(alpha = 0.85f)
                            )
                        }
                    }
                }
            }
        }
    }
}
