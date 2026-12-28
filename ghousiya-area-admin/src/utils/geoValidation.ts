import type { AreaItem } from "../types";

export const KARACHI_TOWN_IDS = new Set<string>([
  "gulberg_town",
  "liaquatabad_town",
  "nazimabad_town",
  "gulshan_e_iqbal_town",
  "jamshed_town",
  "sohrab_goth_town",
  "safoora_town",
  "jinnah_town",
  "saddar_town",
  "lyari_town",
  "orangi_town",
  "mominabad_town",
  "manghopir_town",
  "korangi_town",
  "landhi_town",
  "shah_faisal_town",
  "model_colony_town",
  "malir_town",
  "gadap_town",
  "ibrahim_hyderi_town",
  "keamari_town",
  "baldia_town",
  "site_town",
]);

export function isPredefinedTown(areaId: string): boolean {
  return KARACHI_TOWN_IDS.has(areaId);
}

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

/**
 * Returns true if (lat, lng) lies inside the assigned area's GeoJSON polygon (or fallback bounds).
 * If the area has no saved polygon or bounds yet, returns true so legacy center-pin areas are not blocked.
 */
export function isPointInsideArea(lat: number, lng: number, area?: AreaItem | null): boolean {
  if (!area) return true;
  if (Number.isNaN(lat) || Number.isNaN(lng)) return false;

  if (area.boundaryGeoJson) {
    try {
      const parsed = JSON.parse(area.boundaryGeoJson);
      const geom = parsed?.type === "Feature" ? parsed.geometry : parsed;
      if (geom?.type === "Polygon" && Array.isArray(geom.coordinates)) {
        return pointInPolygon(lng, lat, geom.coordinates);
      }
      if (geom?.type === "MultiPolygon" && Array.isArray(geom.coordinates)) {
        return geom.coordinates.some((poly: number[][][]) => pointInPolygon(lng, lat, poly));
      }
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
