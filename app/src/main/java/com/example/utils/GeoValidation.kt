package com.example.utils

import com.example.data.AreaItem
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

object GeoValidation {

    private val karachiDistrictIds = setOf(
        "karachi_central",
        "karachi_east",
        "karachi_south",
        "karachi_west",
        "korangi",
        "malir",
        "keamari"
    )

    private fun pointInRing(lng: Double, lat: Double, ring: JSONArray?): Boolean {
        if (ring == null || ring.length() < 3) return false
        var inside = false
        var j = ring.length() - 1
        for (i in 0 until ring.length()) {
            val pi = ring.optJSONArray(i) ?: continue
            val pj = ring.optJSONArray(j) ?: continue
            val xi = pi.optDouble(0, Double.NaN)
            val yi = pi.optDouble(1, Double.NaN)
            val xj = pj.optDouble(0, Double.NaN)
            val yj = pj.optDouble(1, Double.NaN)
            if (xi.isNaN() || yi.isNaN() || xj.isNaN() || yj.isNaN()) {
                j = i
                continue
            }
            val denom = if (yj - yi == 0.0) 1e-12 else (yj - yi)
            val intersect = ((yi > lat) != (yj > lat)) && (lng < (xj - xi) * (lat - yi) / denom + xi)
            if (intersect) inside = !inside
            j = i
        }
        return inside
    }

    private fun pointInPolygon(lng: Double, lat: Double, rings: JSONArray?): Boolean {
        if (rings == null || rings.length() == 0) return false
        if (!pointInRing(lng, lat, rings.optJSONArray(0))) return false
        for (h in 1 until rings.length()) {
            if (pointInRing(lng, lat, rings.optJSONArray(h))) return false
        }
        return true
    }

    private fun checkGeometryContains(geom: JSONObject?, lat: Double, lng: Double): Boolean? {
        if (geom == null) return null
        return when (geom.optString("type")) {
            "Feature" -> checkGeometryContains(geom.optJSONObject("geometry"), lat, lng)
            "FeatureCollection" -> {
                val features = geom.optJSONArray("features") ?: return null
                var hadPoly = false
                for (i in 0 until features.length()) {
                    val res = checkGeometryContains(features.optJSONObject(i), lat, lng)
                    if (res == true) return true
                    if (res == false) hadPoly = true
                }
                if (hadPoly) false else null
            }
            "Polygon" -> pointInPolygon(lng, lat, geom.optJSONArray("coordinates"))
            "MultiPolygon" -> {
                val polys = geom.optJSONArray("coordinates") ?: return null
                for (i in 0 until polys.length()) {
                    if (pointInPolygon(lng, lat, polys.optJSONArray(i))) return true
                }
                false
            }
            else -> null
        }
    }

    fun hasExplicitBoundary(area: AreaItem?): Boolean {
        if (area == null) return false
        if (!area.boundaryGeoJson.isNullOrBlank()) {
            val valid = runCatching { JSONObject(area.boundaryGeoJson) }.isSuccess
            if (valid) return true
        }
        val b = area.bounds
        if (b != null) {
            val s = b["south"]; val n = b["north"]; val w = b["west"]; val e = b["east"]
            if (s != null && n != null && w != null && e != null &&
                !s.isNaN() && !n.isNaN() && !w.isNaN() && !e.isNaN()
            ) {
                return true
            }
        }
        return false
    }

    fun isPointInsideArea(lat: Double, lng: Double, area: AreaItem?): Boolean {
        if (area == null) return true
        if (lat.isNaN() || lng.isNaN()) return false

        if (!area.boundaryGeoJson.isNullOrBlank()) {
            val parsed = runCatching { JSONObject(area.boundaryGeoJson) }.getOrNull()
            val contained = checkGeometryContains(parsed, lat, lng)
            if (contained != null) return contained
        }

        val b = area.bounds
        if (b != null) {
            val s = b["south"]; val n = b["north"]; val w = b["west"]; val e = b["east"]
            if (s != null && n != null && w != null && e != null &&
                !s.isNaN() && !n.isNaN() && !w.isNaN() && !e.isNaN()
            ) {
                return lat in s..n && lng in w..e
            }
        }

        return true
    }

    fun findBestMatchingArea(
        areas: List<AreaItem>,
        lat: Double,
        lng: Double,
        cityText: String?,
        subAreaText: String?
    ): AreaItem? {
        if (areas.isEmpty()) return null

        // 1. Prefer explicit boundary polygon/bounds containment (more specific towns/areas before broad districts)
        val boundaryMatch = areas
            .filter { hasExplicitBoundary(it) && isPointInsideArea(lat, lng, it) }
            .minWithOrNull(
                compareBy<AreaItem> { if (it.id.lowercase(Locale.ROOT) in karachiDistrictIds) 1 else 0 }
                    .thenBy {
                        if (it.latitude == 0.0 && it.longitude == 0.0) Double.MAX_VALUE
                        else TimeUtils.haversineDistanceKm(lat, lng, it.latitude, it.longitude)
                    }
            )
        if (boundaryMatch != null) return boundaryMatch

        // 2. Sub-area / neighbourhood name match (only when pin is inside or area lacks explicit boundary)
        val cleanSub = subAreaText?.trim()?.lowercase(Locale.ROOT).orEmpty()
        if (cleanSub.length >= 3) {
            val subMatches = areas.filter { a ->
                val en = a.nameEn.lowercase(Locale.ROOT)
                val ur = a.nameUr.lowercase(Locale.ROOT)
                (en.contains(cleanSub) || cleanSub.contains(en) || ur.contains(cleanSub)) &&
                    (!hasExplicitBoundary(a) || isPointInsideArea(lat, lng, a))
            }
            val bestSub = subMatches.minByOrNull {
                if (it.latitude == 0.0 && it.longitude == 0.0) Double.MAX_VALUE
                else TimeUtils.haversineDistanceKm(lat, lng, it.latitude, it.longitude)
            }
            if (bestSub != null) return bestSub
        }

        // 3. Nearest valid area within 20 km whose boundary allows the pin
        val nearest = areas
            .filter { (it.latitude != 0.0 || it.longitude != 0.0) && isPointInsideArea(lat, lng, it) }
            .minByOrNull { TimeUtils.haversineDistanceKm(lat, lng, it.latitude, it.longitude) }
            ?.takeIf { TimeUtils.haversineDistanceKm(lat, lng, it.latitude, it.longitude) <= 20.0 }
        if (nearest != null) return nearest

        // 4. Fallback: city match (closest area within that city that doesn't reject the pin)
        val cleanCity = cityText?.trim()?.lowercase(Locale.ROOT).orEmpty()
        if (cleanCity.isNotEmpty()) {
            return areas
                .filter { a ->
                    val ct = a.city.lowercase(Locale.ROOT)
                    val en = a.nameEn.lowercase(Locale.ROOT)
                    (ct.contains(cleanCity) || en.contains(cleanCity)) &&
                        (!hasExplicitBoundary(a) || isPointInsideArea(lat, lng, a))
                }
                .minByOrNull {
                    if (it.latitude == 0.0 && it.longitude == 0.0) Double.MAX_VALUE
                    else TimeUtils.haversineDistanceKm(lat, lng, it.latitude, it.longitude)
                }
        }
        return null
    }
}
