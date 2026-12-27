package com.example.utils

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume

object LocationHelper {

    private val nominatimClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(8, TimeUnit.SECONDS)
            .readTimeout(8, TimeUnit.SECONDS)
            .build()
    }

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    /**
     * Fetches a fresh geolocation fix using Play Services FusedLocationProviderClient,
     * falling back to balanced accuracy, cached lastLocation, and system LocationManager.
     */
    @SuppressLint("MissingPermission")
    suspend fun fetchCurrentLocation(context: Context): Location? {
        if (!hasLocationPermission(context)) return null

        val fusedClient = LocationServices.getFusedLocationProviderClient(context)

        // 1. Try fresh high-accuracy fix with a short timeout
        val freshHigh = withTimeoutOrNull(7_000L) {
            requestSingleFix(fusedClient, Priority.PRIORITY_HIGH_ACCURACY)
        }
        if (freshHigh != null) return freshHigh

        // 2. Try balanced accuracy (fast cell/Wi-Fi fix indoors)
        val freshBalanced = withTimeoutOrNull(5_000L) {
            requestSingleFix(fusedClient, Priority.PRIORITY_BALANCED_POWER_ACCURACY)
        }
        if (freshBalanced != null) return freshBalanced

        // 3. Fall back to cached Fused lastLocation
        val cachedFused = withTimeoutOrNull(3_000L) {
            suspendCancellableCoroutine<Location?> { cont ->
                fusedClient.lastLocation
                    .addOnSuccessListener { loc ->
                        if (cont.isActive) cont.resume(loc)
                    }
                    .addOnFailureListener {
                        if (cont.isActive) cont.resume(null)
                    }
            }
        }
        if (cachedFused != null) return cachedFused

        // 4. Final fallback to Android LocationManager last known provider location
        return runCatching {
            val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
                ?: return@runCatching null
            listOf(
                LocationManager.GPS_PROVIDER,
                LocationManager.NETWORK_PROVIDER,
                LocationManager.PASSIVE_PROVIDER
            ).mapNotNull { provider ->
                runCatching { lm.getLastKnownLocation(provider) }.getOrNull()
            }.maxByOrNull { it.time }
        }.getOrNull()
    }

    @SuppressLint("MissingPermission")
    private suspend fun requestSingleFix(
        fusedClient: com.google.android.gms.location.FusedLocationProviderClient,
        priority: Int
    ): Location? = suspendCancellableCoroutine { cont ->
        val cts = CancellationTokenSource()
        cont.invokeOnCancellation { cts.cancel() }
        try {
            fusedClient.getCurrentLocation(priority, cts.token)
                .addOnSuccessListener { loc ->
                    if (cont.isActive) cont.resume(loc)
                }
                .addOnFailureListener {
                    if (cont.isActive) cont.resume(null)
                }
                .addOnCanceledListener {
                    if (cont.isActive) cont.resume(null)
                }
        } catch (_: Exception) {
            if (cont.isActive) cont.resume(null)
        }
    }

    data class ResolvedPlace(
        val address: String? = null,
        val city: String? = null,
        val area: String? = null
    )

    data class GeoPoint(
        val latitude: Double,
        val longitude: Double
    )

    /**
     * Reverse-geocodes coordinates into a structured address, city, and sub-area/neighbourhood.
     * Uses Android Geocoder first, then falls back to OpenStreetMap Nominatim (addressdetails=1).
     */
    suspend fun reverseGeocodePlace(
        context: Context,
        lat: Double,
        lng: Double
    ): ResolvedPlace? = withContext(Dispatchers.IO) {
        val androidResult = runCatching {
            if (!Geocoder.isPresent()) return@runCatching null
            val geocoder = Geocoder(context, Locale.getDefault())
            val addr = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                suspendCancellableCoroutine<android.location.Address?> { cont ->
                    geocoder.getFromLocation(lat, lng, 1) { addresses ->
                        if (cont.isActive) cont.resume(addresses.firstOrNull())
                    }
                }
            } else {
                @Suppress("DEPRECATION")
                geocoder.getFromLocation(lat, lng, 1)?.firstOrNull()
            }
            if (addr != null) {
                val full = addr.getAddressLine(0)?.trim()?.takeIf { it.isNotEmpty() }
                val city = (addr.locality ?: addr.subAdminArea ?: addr.adminArea)?.trim()?.takeIf { it.isNotEmpty() }
                val area = (addr.subLocality ?: addr.thoroughfare)?.trim()?.takeIf { it.isNotEmpty() }
                if (full != null || city != null || area != null) {
                    ResolvedPlace(address = full, city = city, area = area)
                } else null
            } else null
        }.getOrNull()

        if (androidResult != null && (!androidResult.address.isNullOrBlank() || !androidResult.city.isNullOrBlank())) {
            return@withContext androidResult
        }

        // Fallback to free OpenStreetMap Nominatim reverse geocoding with structured address details
        runCatching {
            val url = String.format(
                Locale.US,
                "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=%.6f&lon=%.6f&zoom=17&addressdetails=1",
                lat,
                lng
            )
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "GhousiyaIslamicApp/1.0 (+https://ghousiyaislamic.web.app)")
                .build()
            nominatimClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val json = JSONObject(resp.body?.string().orEmpty())
                val displayName = json.optString("display_name", "").trim().takeIf { it.isNotEmpty() }
                val addrObj = json.optJSONObject("address")
                val city = addrObj?.let {
                    listOf("city", "town", "village", "municipality", "county", "state")
                        .firstNotNullOfOrNull { key -> it.optString(key, "").trim().takeIf { s -> s.isNotEmpty() } }
                }
                val area = addrObj?.let {
                    listOf("suburb", "neighbourhood", "quarter", "city_district", "hamlet", "road")
                        .firstNotNullOfOrNull { key -> it.optString(key, "").trim().takeIf { s -> s.isNotEmpty() } }
                }
                if (displayName != null || city != null || area != null) {
                    ResolvedPlace(address = displayName, city = city, area = area)
                } else null
            }
        }.getOrNull() ?: androidResult
    }

    /**
     * Reverse-geocodes coordinates into a concise human-readable address.
     */
    suspend fun reverseGeocodeAddress(
        context: Context,
        lat: Double,
        lng: Double
    ): String? = reverseGeocodePlace(context, lat, lng)?.address

    /**
     * Forward-geocodes a city, area, or full address text into latitude/longitude coordinates.
     * Uses Android Geocoder first, then falls back to OpenStreetMap Nominatim Search.
     */
    suspend fun forwardGeocode(
        context: Context,
        queryText: String
    ): GeoPoint? = withContext(Dispatchers.IO) {
        val q = queryText.trim()
        if (q.length < 3) return@withContext null

        val androidPoint = runCatching {
            if (!Geocoder.isPresent()) return@runCatching null
            val geocoder = Geocoder(context, Locale.getDefault())
            val addr = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                suspendCancellableCoroutine<android.location.Address?> { cont ->
                    geocoder.getFromLocationName(q, 1) { addresses ->
                        if (cont.isActive) cont.resume(addresses.firstOrNull())
                    }
                }
            } else {
                @Suppress("DEPRECATION")
                geocoder.getFromLocationName(q, 1)?.firstOrNull()
            }
            if (addr != null && (addr.latitude != 0.0 || addr.longitude != 0.0)) {
                GeoPoint(addr.latitude, addr.longitude)
            } else null
        }.getOrNull()

        if (androidPoint != null) return@withContext androidPoint

        // Fallback to free OpenStreetMap Nominatim search
        runCatching {
            val encoded = java.net.URLEncoder.encode(q, "UTF-8")
            val url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=$encoded"
            val req = Request.Builder()
                .url(url)
                .header("User-Agent", "GhousiyaIslamicApp/1.0 (+https://ghousiyaislamic.web.app)")
                .build()
            nominatimClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@runCatching null
                val arr = org.json.JSONArray(resp.body?.string().orEmpty())
                if (arr.length() == 0) return@runCatching null
                val first = arr.getJSONObject(0)
                val lat = first.optString("lat", "").toDoubleOrNull()
                val lon = first.optString("lon", "").toDoubleOrNull()
                if (lat != null && lon != null) GeoPoint(lat, lon) else null
            }
        }.getOrNull()
    }
}
