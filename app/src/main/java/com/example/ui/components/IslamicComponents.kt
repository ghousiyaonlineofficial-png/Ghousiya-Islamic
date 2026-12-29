package com.example.ui.components

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.widget.Toast
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.Language
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import com.example.R
import com.example.data.AreaItem
import com.example.data.Masjid
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.StatusApprovedBg
import com.example.ui.theme.StatusApprovedFg
import com.example.ui.theme.StatusPendingBg
import com.example.ui.theme.StatusPendingFg
import com.example.ui.theme.StatusRejectedBg
import com.example.ui.theme.StatusRejectedFg
import org.json.JSONArray
import org.json.JSONObject

@Composable
fun BrandLogoImage(
    modifier: Modifier = Modifier,
    logoUrl: String? = null,
    size: Dp = 52.dp,
    contentDescription: String = "Ghousiya Islamic emblem"
) {
    val cleanUrl = logoUrl?.trim()?.takeIf {
        it.startsWith("https://") || it.startsWith("data:image/")
    }
    val fallback = painterResource(R.drawable.img_app_icon_fg)
    val model: Any = cleanUrl ?: R.drawable.img_app_icon_fg

    AsyncImage(
        model = model,
        contentDescription = contentDescription,
        placeholder = fallback,
        error = fallback,
        contentScale = ContentScale.Crop,
        modifier = modifier
            .size(size)
            .clip(CircleShape)
    )
}

@Composable
fun LanguageToggleChip(
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    onDarkSurface: Boolean = false
) {
    val strings = LocalAppStrings.current
    Surface(
        onClick = onToggle,
        shape = RoundedCornerShape(50),
        color = if (onDarkSurface) Color.White.copy(alpha = 0.16f) else MaterialTheme.colorScheme.secondaryContainer,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = if (onDarkSurface) 0.7f else 0.5f)),
        modifier = modifier
            .height(48.dp)
            .testTag("language_toggle_button")
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = Icons.Default.Language,
                contentDescription = "Switch language",
                tint = if (onDarkSurface) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = strings.langToggleLabel,
                style = MaterialTheme.typography.labelLarge,
                color = if (onDarkSurface) Color.White else MaterialTheme.colorScheme.onSecondaryContainer
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GhousiyaTopBar(
    title: String,
    onBack: (() -> Unit)? = null,
    actions: @Composable () -> Unit = {}
) {
    val strings = LocalAppStrings.current
    CenterAlignedTopAppBar(
        title = {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                maxLines = 1
            )
        },
        navigationIcon = {
            if (onBack != null) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.testTag("top_bar_back_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = strings.back
                    )
                }
            }
        },
        actions = { actions() },
        colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
            containerColor = MaterialTheme.colorScheme.primary,
            titleContentColor = Color.White,
            navigationIconContentColor = Color.White,
            actionIconContentColor = MaterialTheme.colorScheme.secondary
        )
    )
}

@Composable
fun StatusBadge(
    status: String,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    val (bg, fg, icon, label) = when (status.lowercase()) {
        "approved" -> Quadruple(StatusApprovedBg, StatusApprovedFg, Icons.Default.CheckCircle, strings.verifiedBadge)
        "rejected" -> Quadruple(StatusRejectedBg, StatusRejectedFg, Icons.Default.Cancel, strings.rejectedBadge)
        else -> Quadruple(StatusPendingBg, StatusPendingFg, Icons.Default.HourglassTop, strings.pendingBadge)
    }
    Surface(
        color = bg,
        shape = RoundedCornerShape(50),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(14.dp))
            Text(label, style = MaterialTheme.typography.labelSmall, color = fg, fontWeight = FontWeight.SemiBold)
        }
    }
}

private data class Quadruple<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    message: String,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f))
    ) {
        Column(
            modifier = Modifier.padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(32.dp)
                )
            }
            Spacer(Modifier.height(14.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurface
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            if (actionLabel != null && onAction != null) {
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = onAction,
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                ) {
                    Text(actionLabel)
                }
            }
        }
    }
}

@Composable
fun ErrorBanner(
    message: String,
    onRetry: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val strings = LocalAppStrings.current
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = StatusRejectedBg,
        border = BorderStroke(1.dp, StatusRejectedFg.copy(alpha = 0.3f))
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Default.Cancel, contentDescription = null, tint = StatusRejectedFg)
            Spacer(Modifier.width(10.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                color = StatusRejectedFg,
                modifier = Modifier.weight(1f)
            )
            if (onRetry != null) {
                Button(
                    onClick = onRetry,
                    colors = ButtonDefaults.buttonColors(containerColor = StatusRejectedFg)
                ) {
                    Text(strings.retry, color = Color.White)
                }
            }
        }
    }
}

fun openExternalMaps(context: Context, latitude: Double, longitude: Double, label: String) {
    val validCoords = latitude in -90.0..90.0 &&
        longitude in -180.0..180.0 &&
        (latitude != 0.0 || longitude != 0.0)
    if (!validCoords) {
        Toast.makeText(context, "Map location is unavailable for this masjid.", Toast.LENGTH_SHORT).show()
        return
    }
    val encodedLabel = Uri.encode(label.ifBlank { "Masjid" })
    val geoUri = Uri.parse("geo:$latitude,$longitude?q=$latitude,$longitude($encodedLabel)")
    val osmUri = Uri.parse("https://www.openstreetmap.org/?mlat=$latitude&mlon=$longitude#map=16/$latitude/$longitude")
    val launchedOsm = runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, osmUri))
    }.isSuccess
    if (!launchedOsm) {
        val launchedGeo = runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, geoUri))
        }.isSuccess
        if (!launchedGeo) {
            Toast.makeText(context, "No map or browser app found to open directions.", Toast.LENGTH_SHORT).show()
        }
    }
}

private class MapPinBridge(
    private val onLocationPicked: (Double, Double) -> Unit,
    private val onMasjidClicked: (String) -> Unit,
    private val onRequestLocation: () -> Unit,
    private val onMapReadyCallback: () -> Unit
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun onPick(lat: Double, lng: Double) {
        mainHandler.post { onLocationPicked(lat, lng) }
    }

    @JavascriptInterface
    fun onSelectMasjid(id: String) {
        mainHandler.post { onMasjidClicked(id) }
    }

    @JavascriptInterface
    fun onLocateClick() {
        mainHandler.post { onRequestLocation() }
    }

    @JavascriptInterface
    fun onMapReady() {
        mainHandler.post { onMapReadyCallback() }
    }
}

@Composable
fun SmartImage(
    model: Any?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    placeholder: @Composable (() -> Unit)? = null
) {
    if (model is String && model.startsWith("data:image/")) {
        val bitmap = remember(model) {
            com.example.utils.ImageUploadHelper.decodeDataUrlToImageBitmap(model)
        }
        if (bitmap != null) {
            androidx.compose.foundation.Image(
                bitmap = bitmap,
                contentDescription = contentDescription,
                contentScale = contentScale,
                modifier = modifier
            )
        } else if (placeholder != null) {
            placeholder()
        } else {
            Box(modifier = modifier.background(MaterialTheme.colorScheme.surfaceVariant))
        }
    } else {
        AsyncImage(
            model = model,
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier
        )
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun MasjidLeafletMapView(
    centerLat: Double,
    centerLng: Double,
    masjids: List<Masjid> = emptyList(),
    highlightedAreas: List<AreaItem> = emptyList(),
    userLat: Double? = null,
    userLng: Double? = null,
    pickMode: Boolean = false,
    zoom: Int = 13,
    centerVersion: Int = 0,
    modifier: Modifier = Modifier,
    onLocationPicked: (Double, Double) -> Unit = { _, _ -> },
    onMasjidSelected: (String) -> Unit = {},
    onRequestLocation: () -> Unit = {}
) {
    val currentOnLocationPicked by rememberUpdatedState(onLocationPicked)
    val currentOnMasjidSelected by rememberUpdatedState(onMasjidSelected)
    val currentOnRequestLocation by rememberUpdatedState(onRequestLocation)

    val markersJson = remember(masjids) {
        JSONArray().apply {
            masjids.filter { m ->
                m.latitude in -90.0..90.0 &&
                    m.longitude in -180.0..180.0 &&
                    (m.latitude != 0.0 || m.longitude != 0.0)
            }.forEach { m ->
                put(
                    JSONObject().apply {
                        put("id", m.id)
                        put("name", m.name)
                        put("area", m.areaName)
                        put("lat", m.latitude)
                        put("lng", m.longitude)
                        put("hasPhoto", !m.photoUrl.isNullOrBlank())
                    }
                )
            }
        }.toString()
    }

    val areasJson = remember(highlightedAreas) {
        val districtIds = setOf(
            "karachi_central", "karachi_east", "karachi_south",
            "karachi_west", "korangi", "malir", "keamari"
        )
        val townIds = setOf(
            "gulberg_town", "liaquatabad_town", "nazimabad_town",
            "gulshan_e_iqbal_town", "jamshed_town", "sohrab_goth_town",
            "safoora_town", "jinnah_town", "saddar_town", "lyari_town",
            "orangi_town", "mominabad_town", "manghopir_town", "korangi_town",
            "landhi_town", "shah_faisal_town", "model_colony_town", "malir_town",
            "gadap_town", "ibrahim_hyderi_town", "keamari_town", "baldia_town", "site_town"
        )
        JSONArray().apply {
            highlightedAreas.forEach { a ->
                val normId = a.id.trim().lowercase()
                val boundaryType = when {
                    normId in districtIds -> "district"
                    normId in townIds -> "town"
                    else -> "area"
                }
                put(
                    JSONObject().apply {
                        put("id", a.id)
                        put("label", if (a.nameUr.isNotBlank() && a.nameUr != a.nameEn) "${a.nameEn} (${a.nameUr})" else a.nameEn)
                        put("lat", a.latitude)
                        put("lng", a.longitude)
                        put("boundaryType", boundaryType)
                        put("active", a.active)
                        if (!a.boundaryGeoJson.isNullOrBlank()) {
                            put("boundaryGeoJson", a.boundaryGeoJson)
                        }
                        val b = a.bounds
                        if (b != null) {
                            val s = b["south"]; val n = b["north"]; val w = b["west"]; val e = b["east"]
                            if (s != null && n != null && w != null && e != null) {
                                put("bounds", JSONObject().apply {
                                    put("south", s); put("north", n); put("west", w); put("east", e)
                                })
                            }
                        }
                    }
                )
            }
        }.toString()
    }

    val userCoordsJson = remember(userLat, userLng) {
        if (userLat != null && userLng != null) {
            JSONObject().apply {
                put("lat", userLat)
                put("lng", userLng)
            }.toString()
        } else "null"
    }

    val initialHtml = remember(pickMode) {
        OsmMapHtml.build(
            centerLat = centerLat,
            centerLng = centerLng,
            zoom = zoom,
            pickMode = pickMode,
            markersJson = markersJson,
            userCoordsJson = userCoordsJson,
            centerVersion = centerVersion,
            areasJson = areasJson
        )
    }

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp)),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.loadsImagesAutomatically = true
                    settings.cacheMode = WebSettings.LOAD_DEFAULT
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    settings.allowFileAccess = false
                    settings.allowContentAccess = false
                    settings.userAgentString = "GhousiyaIslamicApp/1.0 (+https://ghousiyaislamic.web.app)"
                    setBackgroundColor(android.graphics.Color.parseColor("#E8F3EE"))
                    setOnTouchListener { view, event ->
                        when (event.actionMasked) {
                            MotionEvent.ACTION_DOWN,
                            MotionEvent.ACTION_MOVE -> view.parent?.requestDisallowInterceptTouchEvent(true)
                            MotionEvent.ACTION_UP,
                            MotionEvent.ACTION_CANCEL -> view.parent?.requestDisallowInterceptTouchEvent(false)
                        }
                        false
                    }
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val scheme = request?.url?.scheme?.lowercase()
                            return scheme != "https"
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            val pendingJs = view?.tag as? String
                            if (!pendingJs.isNullOrBlank()) {
                                view.evaluateJavascript(pendingJs, null)
                            }
                        }
                    }
                    addJavascriptInterface(
                        MapPinBridge(
                            onLocationPicked = { lat, lng -> currentOnLocationPicked(lat, lng) },
                            onMasjidClicked = { id -> currentOnMasjidSelected(id) },
                            onRequestLocation = { currentOnRequestLocation() },
                            onMapReadyCallback = {}
                        ),
                        "AndroidMap"
                    )
                    loadDataWithBaseURL(
                        "https://ghousiyaislamic.web.app",
                        initialHtml,
                        "text/html",
                        "UTF-8",
                        null
                    )
                }
            },
            update = { webView ->
                val js = "if (window.updateState) { window.updateState($centerLat, $centerLng, $zoom, $markersJson, $userCoordsJson, $centerVersion, $areasJson); }"
                webView.tag = js
                webView.evaluateJavascript(js, null)
            }
        )
    }
}
