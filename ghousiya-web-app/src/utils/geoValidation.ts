import type { AreaItem } from "../types";

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lng: number, lat: number, rings: number[][][]): boolean {
  if (!Array.isArray(rings) || rings.length === 0) return false;
  if (!pointInRing(lng, lat, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) {
    if (pointInRing(lng, lat, rings[h])) return false;
  }
  return true;
}

function checkGeometryContains(geom: any, lat: number, lng: number): boolean | null {
  if (!geom || typeof geom !== "object") return null;
  if (geom.type === "Feature") {
    return checkGeometryContains(geom.geometry, lat, lng);
  }
  if (geom.type === "FeatureCollection" && Array.isArray(geom.features)) {
    let hadPoly = false;
    for (const f of geom.features) {
      const res = checkGeometryContains(f, lat, lng);
      if (res === true) return true;
      if (res === false) hadPoly = true;
    }
    return hadPoly ? false : null;
  }
  if (geom.type === "Polygon" && Array.isArray(geom.coordinates)) {
    return pointInPolygon(lng, lat, geom.coordinates);
  }
  if (geom.type === "MultiPolygon" && Array.isArray(geom.coordinates)) {
    return geom.coordinates.some((poly: number[][][]) => pointInPolygon(lng, lat, poly));
  }
  return null;
}

export function hasExplicitAreaBoundary(area?: AreaItem | null): boolean {
  if (!area) return false;
  if (area.boundaryGeoJson) {
    try {
      const parsed = JSON.parse(area.boundaryGeoJson);
      if (parsed && typeof parsed === "object") return true;
    } catch {
      // fall through
    }
  }
  if (area.bounds) {
    const { south, north, west, east } = area.bounds;
    if ([south, north, west, east].every((n) => typeof n === "number" && Number.isFinite(n))) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether (lat, lng) lies inside the area's GeoJSON polygon (or fallback bounding box).
 * Returns true if the area has no saved polygon or bounds yet so legacy center-pin areas are not blocked.
 */
export function isPointInsideArea(lat: number, lng: number, area?: AreaItem | null): boolean {
  if (!area) return true;
  if (Number.isNaN(lat) || Number.isNaN(lng)) return false;

  if (area.boundaryGeoJson) {
    try {
      const parsed = JSON.parse(area.boundaryGeoJson);
      const contained = checkGeometryContains(parsed, lat, lng);
      if (contained !== null) return contained;
    } catch {
      // Fall through to bounds check if JSON is malformed
    }
  }

  if (area.bounds) {
    const { south, north, west, east } = area.bounds;
    if ([south, north, west, east].every((n) => typeof n === "number" && !Number.isNaN(n))) {
      return lat >= south && lat <= north && lng >= west && lng <= east;
    }
  }

  return true;
}
