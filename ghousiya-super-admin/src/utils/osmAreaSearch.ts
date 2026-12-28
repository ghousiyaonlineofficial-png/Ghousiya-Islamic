import type { AreaBounds } from "../types";

export interface OsmAreaSearchResult {
  placeId: string;
  displayName: string;
  nameEn: string;
  nameUr: string;
  city: string;
  country: string;
  suggestedSlug: string;
  latitude: number;
  longitude: number;
  bounds: AreaBounds | null;
  boundaryGeoJson: string | null;
  hasPolygon: boolean;
  placeType: string;
}

const MAX_GEOJSON_CHARS = 55000;

function roundCoord(val: number): number {
  return Math.round(val * 100000) / 100000;
}

function simplifyRing(ring: number[][], maxPoints: number): number[][] {
  if (!Array.isArray(ring) || ring.length <= 4) return ring;
  const rounded = ring.map((pt) => [roundCoord(pt[0]), roundCoord(pt[1])]);
  if (rounded.length <= maxPoints) return rounded;
  const step = Math.ceil((rounded.length - 1) / (maxPoints - 1));
  const out: number[][] = [];
  for (let i = 0; i < rounded.length - 1; i += step) {
    out.push(rounded[i]);
  }
  const last = rounded[rounded.length - 1];
  const first = out[0];
  if (out.length > 0 && (out[out.length - 1][0] !== last[0] || out[out.length - 1][1] !== last[1])) {
    out.push(last);
  }
  if (first && (out[out.length - 1][0] !== first[0] || out[out.length - 1][1] !== first[1])) {
    out.push(first);
  }
  return out;
}

function buildCompactGeoJson(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const geom = raw as { type?: string; coordinates?: unknown };
  if (geom.type !== "Polygon" && geom.type !== "MultiPolygon") return null;

  const tryEncode = (maxPointsPerRing: number, maxPolygons: number): string | null => {
    try {
      let compact: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
      if (geom.type === "Polygon") {
        const rings = geom.coordinates as number[][][];
        if (!Array.isArray(rings) || rings.length === 0) return null;
        compact = {
          type: "Polygon",
          coordinates: rings.slice(0, 3).map((ring) => simplifyRing(ring, maxPointsPerRing)),
        };
      } else {
        const polys = geom.coordinates as number[][][][];
        if (!Array.isArray(polys) || polys.length === 0) return null;
        const sorted = [...polys].sort((a, b) => (b[0]?.length || 0) - (a[0]?.length || 0));
        compact = {
          type: "MultiPolygon",
          coordinates: sorted.slice(0, maxPolygons).map((poly) =>
            poly.slice(0, 2).map((ring) => simplifyRing(ring, maxPointsPerRing))
          ),
        };
      }
      const str = JSON.stringify(compact);
      return str.length <= MAX_GEOJSON_CHARS ? str : null;
    } catch {
      return null;
    }
  };

  return (
    tryEncode(140, 8) ||
    tryEncode(90, 5) ||
    tryEncode(55, 3) ||
    tryEncode(32, 2) ||
    tryEncode(20, 1)
  );
}

function toSlug(city: string, areaName: string): string {
  const raw = `${city}_${areaName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return raw.slice(0, 64) || "area";
}

function parseBounds(bbox: unknown): AreaBounds | null {
  if (!Array.isArray(bbox) || bbox.length !== 4) return null;
  const south = Number(bbox[0]);
  const north = Number(bbox[1]);
  const west = Number(bbox[2]);
  const east = Number(bbox[3]);
  if ([south, north, west, east].some((n) => Number.isNaN(n))) return null;
  if (south < -90 || north > 90 || west < -180 || east > 180 || south > north) return null;
  return {
    south: roundCoord(south),
    north: roundCoord(north),
    west: roundCoord(west),
    east: roundCoord(east),
  };
}

interface NominatimItem {
  place_id: number;
  osm_type?: string;
  osm_id?: number;
  display_name: string;
  name?: string;
  namedetails?: Record<string, string>;
  type?: string;
  addresstype?: string;
  lat: string;
  lon: string;
  boundingbox?: string[];
  geojson?: unknown;
  address?: Record<string, string>;
}

const URDU_REGEX = /[\u0600-\u06FF]/;
const CACHE_KEY = "ghousiya_osm_search_cache_v1";
const MIN_REQUEST_INTERVAL_MS = 1150;
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

interface CacheEntry {
  ts: number;
  results: OsmAreaSearchResult[];
}

const memoryCache = new Map<string, CacheEntry>();
let lastRequestAt = 0;

function readCachedResults(key: string): OsmAreaSearchResult[] | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && now - mem.ts < CACHE_TTL_MS) return mem.results;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const hit = parsed[key];
    if (hit && now - hit.ts < CACHE_TTL_MS && Array.isArray(hit.results)) {
      memoryCache.set(key, hit);
      return hit.results;
    }
  } catch {
    // Ignore storage read issues
  }
  return null;
}

function writeCachedResults(key: string, results: OsmAreaSearchResult[]): void {
  const entry: CacheEntry = { ts: Date.now(), results };
  memoryCache.set(key, entry);
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, CacheEntry>) : {};
    parsed[key] = entry;
    const keys = Object.keys(parsed);
    if (keys.length > 40) {
      keys
        .sort((a, b) => (parsed[a]?.ts || 0) - (parsed[b]?.ts || 0))
        .slice(0, keys.length - 40)
        .forEach((k) => delete parsed[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota issues
  }
}

export interface GeoJsonValidationResult {
  valid: boolean;
  error?: string;
  normalizedJson?: string;
  bounds?: AreaBounds | null;
  centroid?: { lat: number; lng: number } | null;
}

function isValidCoordPair(pt: unknown): pt is [number, number] {
  if (!Array.isArray(pt) || pt.length < 2) return false;
  const lng = Number(pt[0]);
  const lat = Number(pt[1]);
  return Number.isFinite(lng) && Number.isFinite(lat) && lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
}

function validateRing(ring: unknown): number[][] | null {
  if (!Array.isArray(ring) || ring.length < 4) return null;
  const clean: number[][] = [];
  for (const pt of ring) {
    if (!isValidCoordPair(pt)) return null;
    clean.push([roundCoord(Number(pt[0])), roundCoord(Number(pt[1]))]);
  }
  const first = clean[0];
  const last = clean[clean.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    clean.push([first[0], first[1]]);
  }
  return clean.length >= 4 ? clean : null;
}

export function validateBoundaryGeoJson(rawText: string): GeoJsonValidationResult {
  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: "Invalid JSON format." };
  }

  // Unwrap Feature or FeatureCollection containing a Polygon / MultiPolygon
  let geom: any = parsed;
  if (parsed?.type === "Feature" && parsed.geometry) {
    geom = parsed.geometry;
  } else if (parsed?.type === "FeatureCollection" && Array.isArray(parsed.features)) {
    const match = parsed.features.find(
      (f: any) => f?.geometry && (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon")
    );
    geom = match?.geometry || null;
  }

  if (!geom || (geom.type !== "Polygon" && geom.type !== "MultiPolygon")) {
    return { valid: false, error: "GeoJSON must be a Polygon or MultiPolygon (WGS84 / EPSG:4326)." };
  }

  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;

  const track = (ring: number[][]) => {
    for (const [lng, lat] of ring) {
      if (lat < south) south = lat;
      if (lat > north) north = lat;
      if (lng < west) west = lng;
      if (lng > east) east = lng;
    }
  };

  let normalizedGeom: { type: "Polygon" | "MultiPolygon"; coordinates: any };

  if (geom.type === "Polygon") {
    if (!Array.isArray(geom.coordinates) || geom.coordinates.length === 0) {
      return { valid: false, error: "Polygon coordinates are empty." };
    }
    const rings: number[][][] = [];
    for (const r of geom.coordinates) {
      const validRing = validateRing(r);
      if (!validRing) {
        return { valid: false, error: "Polygon ring has invalid WGS84 coordinates or fewer than 4 points." };
      }
      track(validRing);
      rings.push(validRing);
    }
    normalizedGeom = { type: "Polygon", coordinates: rings };
  } else {
    if (!Array.isArray(geom.coordinates) || geom.coordinates.length === 0) {
      return { valid: false, error: "MultiPolygon coordinates are empty." };
    }
    const polys: number[][][][] = [];
    for (const poly of geom.coordinates) {
      if (!Array.isArray(poly) || poly.length === 0) {
        return { valid: false, error: "MultiPolygon contains an empty polygon." };
      }
      const rings: number[][][] = [];
      for (const r of poly) {
        const validRing = validateRing(r);
        if (!validRing) {
          return { valid: false, error: "MultiPolygon ring has invalid WGS84 coordinates." };
        }
        track(validRing);
        rings.push(validRing);
      }
      polys.push(rings);
    }
    normalizedGeom = { type: "MultiPolygon", coordinates: polys };
  }

  let normalizedJson = JSON.stringify(normalizedGeom);
  if (normalizedJson.length > MAX_GEOJSON_CHARS) {
    const compacted = buildCompactGeoJson(normalizedGeom);
    if (!compacted) {
      return { valid: false, error: "GeoJSON boundary exceeds the 55 KB Firestore limit even after simplification." };
    }
    normalizedJson = compacted;
  }

  const bounds: AreaBounds = {
    south: roundCoord(south),
    north: roundCoord(north),
    west: roundCoord(west),
    east: roundCoord(east),
  };

  return {
    valid: true,
    normalizedJson,
    bounds,
    centroid: {
      lat: parseFloat(((south + north) / 2).toFixed(6)),
      lng: parseFloat(((west + east) / 2).toFixed(6)),
    },
  };
}

export async function searchOsmAreas(queryText: string): Promise<OsmAreaSearchResult[]> {
  const q = queryText.trim();
  if (q.length < 2) return [];

  const cacheKey = q.toLowerCase();
  const cached = readCachedResults(cacheKey);
  if (cached) return cached;

  // Respect public Nominatim rate limit (>= 1 request per second)
  const waitMs = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastRequestAt = Date.now();

  // Include namedetails=1 so Nominatim returns native name:ur directly when available!
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    q
  )}&limit=6&addressdetails=1&namedetails=1&polygon_geojson=1&accept-language=en`;

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Area search failed (HTTP ${response.status}).`);
  }
  const rows = (await response.json()) as NominatimItem[];
  if (!Array.isArray(rows)) return [];

  const results = rows.map((row) => {
    const addr = row.address || {};
    const names = row.namedetails || {};
    const city =
      addr.city ||
      addr.town ||
      addr.municipality ||
      addr.district ||
      addr.county ||
      addr.state_district ||
      addr.state ||
      row.name ||
      q;
    const country = addr.country || "Pakistan";
    const nameEn =
      names["name:en"]?.trim() ||
      row.name?.trim() ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      row.display_name.split(",")[0]?.trim() ||
      q;

    // Auto-extract Urdu name from OSM namedetails (name:ur -> name:pnb -> native Urdu name -> fallback English)
    const candidateUr =
      names["name:ur"]?.trim() ||
      names["name:pnb"]?.trim() ||
      names["name:ks"]?.trim() ||
      (names["name"] && URDU_REGEX.test(names["name"]) ? names["name"].trim() : "") ||
      (URDU_REGEX.test(q) ? q : "");

    const lat = Number(row.lat);
    const lng = Number(row.lon);
    const bounds = parseBounds(row.boundingbox);
    const boundaryGeoJson = buildCompactGeoJson(row.geojson);

    return {
      placeId: String(row.place_id),
      displayName: row.display_name,
      nameEn,
      nameUr: candidateUr || nameEn,
      city,
      country,
      suggestedSlug: toSlug(city, nameEn),
      latitude: Number.isNaN(lat) ? 0 : parseFloat(lat.toFixed(6)),
      longitude: Number.isNaN(lng) ? 0 : parseFloat(lng.toFixed(6)),
      bounds,
      boundaryGeoJson,
      hasPolygon: Boolean(boundaryGeoJson),
      placeType: row.addresstype || row.type || "place",
    };
  });

  if (results.length > 0) {
    writeCachedResults(cacheKey, results);
  }
  return results;
}
