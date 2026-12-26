package com.example.ui.components

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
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
import androidx.compose.runtime.remember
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
import com.example.data.Masjid
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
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
    size: Dp = 52.dp
) {
    val preview = if (LocalInspectionMode.current) painterResource(R.drawable.img_app_icon_fg) else null
    AsyncImage(
        model = R.drawable.img_app_icon_fg,
        contentDescription = "Ghousiya Islamic emblem",
        placeholder = preview,
        error = preview,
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
        border = BorderStroke(1.dp, if (onDarkSurface) Gold400.copy(alpha = 0.7f) else Gold500.copy(alpha = 0.5f)),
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
                tint = if (onDarkSurface) Gold400 else MaterialTheme.colorScheme.primary,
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
            actionIconContentColor = Gold400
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
    val encodedLabel = Uri.encode(label)
    val uri = Uri.parse("geo:$latitude,$longitude?q=$latitude,$longitude($encodedLabel)")
    val intent = Intent(Intent.ACTION_VIEW, uri)
    runCatching {
        context.startActivity(intent)
    }.onFailure {
        val webUri = Uri.parse("https://www.openstreetmap.org/?mlat=$latitude&mlon=$longitude#map=16/$latitude/$longitude")
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, webUri)) }
    }
}

private class MapPinBridge(
    private val onLocationPicked: (Double, Double) -> Unit,
    private val onMasjidClicked: (String) -> Unit
) {
    @JavascriptInterface
    fun onPick(lat: Double, lng: Double) {
        onLocationPicked(lat, lng)
    }

    @JavascriptInterface
    fun onSelectMasjid(id: String) {
        onMasjidClicked(id)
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
    userLat: Double? = null,
    userLng: Double? = null,
    pickMode: Boolean = false,
    zoom: Int = 13,
    modifier: Modifier = Modifier,
    onLocationPicked: (Double, Double) -> Unit = { _, _ -> },
    onMasjidSelected: (String) -> Unit = {}
) {
    val markersJson = remember(masjids) {
        JSONArray().apply {
            masjids.forEach { m ->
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

    val userCoordsJson = remember(userLat, userLng) {
        if (userLat != null && userLng != null) {
            JSONObject().apply {
                put("lat", userLat)
                put("lng", userLng)
            }.toString()
        } else "null"
    }

    val initialHtml = remember(pickMode) {
        """
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
          <style>
            html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #EDF7F3; }
            .leaflet-popup-content { font-family: sans-serif; font-size: 13px; color: #0F2620; }
            .masjid-btn { display: inline-block; margin-top: 6px; padding: 5px 12px; background: #0A4D3C; color: #fff; border-radius: 6px; text-decoration: none; font-weight: bold; cursor: pointer; }
            .fit-btn { position: absolute; bottom: 16px; right: 16px; z-index: 999; background: #0A4D3C; color: #fff; border: 1px solid #D4AF37; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; box-shadow: 0 2px 6px rgba(0,0,0,0.3); cursor: pointer; }
          </style>
        </head>
        <body>
          <div id="map"></div>
          <button id="fitBtn" class="fit-btn" onclick="fitAll()">Fit All</button>
          <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
          <script>
            var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              attribution: '&copy; OpenStreetMap contributors'
            });
            var carto = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
              maxZoom: 19,
              attribution: '&copy; CARTO'
            });
            var topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
              maxZoom: 17,
              attribution: '&copy; OpenTopoMap'
            });

            var map = L.map('map', {
              center: [$centerLat, $centerLng],
              zoom: $zoom,
              layers: [carto]
            });

            var baseMaps = {
              "Clean Street (Carto)": carto,
              "Standard OSM": osm,
              "Topographic": topo
            };
            L.control.layers(baseMaps, null, { position: 'topright' }).addTo(map);

            var pickMode = $pickMode;
            var pickPin = null;
            var userMarker = null;
            var masjidLayer = L.layerGroup().addTo(map);

            if (pickMode) {
              document.getElementById('fitBtn').style.display = 'none';
              pickPin = L.marker([$centerLat, $centerLng], {draggable: true}).addTo(map);
              pickPin.on('dragend', function(e) {
                var p = e.target.getLatLng();
                if (window.AndroidMap) window.AndroidMap.onPick(p.lat, p.lng);
              });
              map.on('click', function(e) {
                pickPin.setLatLng(e.latlng);
                if (window.AndroidMap) window.AndroidMap.onPick(e.latlng.lat, e.latlng.lng);
              });
            }

            function updateState(cLat, cLng, zoomLvl, markers, userLoc) {
              if (pickMode) {
                if (pickPin) {
                  pickPin.setLatLng([cLat, cLng]);
                }
              } else {
                masjidLayer.clearLayers();
                markers.forEach(function(m) {
                  var marker = L.marker([m.lat, m.lng]);
                  var container = document.createElement('div');
                  var title = document.createElement('strong');
                  title.textContent = m.name;
                  var br = document.createElement('br');
                  var sub = document.createElement('span');
                  sub.textContent = m.area;
                  var btn = document.createElement('div');
                  btn.className = 'masjid-btn';
                  btn.textContent = 'View Timings';
                  btn.onclick = function() {
                    if (window.AndroidMap) window.AndroidMap.onSelectMasjid(m.id);
                  };
                  container.appendChild(title);
                  container.appendChild(br);
                  container.appendChild(sub);
                  container.appendChild(document.createElement('br'));
                  container.appendChild(btn);
                  marker.bindPopup(container);
                  masjidLayer.addLayer(marker);
                });
              }

              if (userLoc) {
                if (!userMarker) {
                  userMarker = L.circleMarker([userLoc.lat, userLoc.lng], {
                    radius: 7,
                    fillColor: '#2563EB',
                    color: '#FFFFFF',
                    weight: 2,
                    opacity: 1,
                    fillOpacity: 0.95
                  }).addTo(map).bindTooltip("Your Location");
                } else {
                  userMarker.setLatLng([userLoc.lat, userLoc.lng]);
                }
              } else if (userMarker) {
                map.removeLayer(userMarker);
                userMarker = null;
              }
            }

            function fitAll() {
              var bounds = masjidLayer.getBounds();
              if (userMarker) {
                bounds.extend(userMarker.getLatLng());
              }
              if (bounds.isValid()) {
                map.fitBounds(bounds, { padding: [40, 40] });
              }
            }

            updateState($centerLat, $centerLng, $zoom, $markersJson, $userCoordsJson);
          </script>
        </body>
        </html>
        """.trimIndent()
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
                    settings.allowFileAccess = false
                    settings.allowContentAccess = false
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val scheme = request?.url?.scheme?.lowercase()
                            return scheme != "https"
                        }
                    }
                    addJavascriptInterface(MapPinBridge(onLocationPicked, onMasjidSelected), "AndroidMap")
                    loadDataWithBaseURL("https://www.openstreetmap.org", initialHtml, "text/html", "UTF-8", null)
                }
            },
            update = { webView ->
                // Smooth incremental update via evaluateJavascript avoiding page reload
                val js = "if (window.updateState) { window.updateState($centerLat, $centerLng, $zoom, $markersJson, $userCoordsJson); }"
                webView.evaluateJavascript(js, null)
            }
        )
    }
}
