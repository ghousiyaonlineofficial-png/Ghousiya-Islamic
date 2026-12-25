package com.example.utils

import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

data class QiblaResult(
    val bearingDegrees: Double,
    val distanceKm: Double,
    val cardinalEn: String
)

object QiblaCalculator {
    const val KAABA_LAT = 21.422487
    const val KAABA_LNG = 39.826206

    fun calculate(latitude: Double, longitude: Double): QiblaResult {
        val phiK = KAABA_LAT * PI / 180.0
        val lambdaK = KAABA_LNG * PI / 180.0
        val phi = latitude * PI / 180.0
        val lambda = longitude * PI / 180.0

        val y = sin(lambdaK - lambda)
        val x = cos(phi) * Math.tan(phiK) - sin(phi) * cos(lambdaK - lambda)
        var bearing = atan2(y, x) * 180.0 / PI
        if (bearing < 0) bearing += 360.0

        val distance = TimeUtils.haversineDistanceKm(latitude, longitude, KAABA_LAT, KAABA_LNG)
        return QiblaResult(
            bearingDegrees = bearing,
            distanceKm = distance,
            cardinalEn = cardinalDirection(bearing)
        )
    }

    fun cardinalDirection(degrees: Double): String {
        val dirs = listOf("N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW")
        val normalized = ((degrees % 360.0) + 360.0) % 360.0
        val idx = (((normalized + 11.25) / 22.5).toInt()) % 16
        return dirs[idx]
    }
}
