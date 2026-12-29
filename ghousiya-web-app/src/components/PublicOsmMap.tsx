import { useEffect, useRef } from "react";
import type { AreaItem, Masjid } from "../types";

const KARACHI_DISTRICT_IDS = new Set<string>([
  "karachi_central",
  "karachi_east",
  "karachi_south",
  "karachi_west",
  "korangi",
  "malir",
  "keamari",
]);

const KARACHI_TOWN_IDS = new Set<string>([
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

function getAreaLevel(id: string): "district" | "town" | "area" {
  if (KARACHI_DISTRICT_IDS.has(id)) return "district";
  if (KARACHI_TOWN_IDS.has(id)) return "town";
  return "area";
}

function getAreaStyle(area: AreaItem): { color: string; fillColor: string; weight: number; fillOpacity: number; label: string } {
  if (!area.active) {
    return { color: "#64748b", fillColor: "#94a3b8", weight: 2, fillOpacity: 0.12, label: "Inactive" };
  }
  const level = getAreaLevel(area.id);
  if (level === "district") {
    return { color: "#1d4ed8", fillColor: "#3b82f6", weight: 2.5, fillOpacity: 0.11, label: "District" };
  }
  if (level === "town") {
    return { color: "#047857", fillColor: "#10b981", weight: 2, fillOpacity: 0.16, label: "Town" };
  }
  return { color: "#7c3aed", fillColor: "#a78bfa", weight: 2, fillOpacity: 0.15, label: "Area" };
}

interface LeafletBounds {
  isValid: () => boolean;
  extend: (other: LeafletBounds) => LeafletBounds;
}
interface LeafletLayerGroup {
  addTo: (m: LeafletMap) => LeafletLayerGroup;
  clearLayers: () => void;
  getLayers: () => unknown[];
  getBounds: () => LeafletBounds;
}
interface LeafletMap {
  setView: (coords: [number, number], zoom: number) => LeafletMap;
  fitBounds: (bounds: LeafletBounds | [[number, number], [number, number]], opts?: Record<string, unknown>) => LeafletMap;
  remove: () => void;
}
interface LeafletOverlay {
  addTo: (target: LeafletLayerGroup) => LeafletOverlay;
  bindTooltip: (html: string, opts?: Record<string, unknown>) => LeafletOverlay;
  bindPopup: (html: string) => LeafletOverlay;
}
interface LeafletLib {
  map: (el: HTMLElement) => LeafletMap;
  tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: LeafletMap) => unknown };
  control: { layers: (bases: Record<string, unknown>, overlays?: Record<string, unknown>) => { addTo: (m: LeafletMap) => unknown } };
  featureGroup: () => LeafletLayerGroup;
  marker: (coords: [number, number]) => { addTo: (target: LeafletLayerGroup) => { bindPopup: (html: string) => unknown } };
  geoJSON: (data: unknown, opts?: Record<string, unknown>) => LeafletOverlay;
  rectangle: (bounds: [[number, number], [number, number]], opts?: Record<string, unknown>) => LeafletOverlay;
  circle: (coords: [number, number], opts?: Record<string, unknown>) => LeafletOverlay;
  circleMarker: (coords: [number, number], opts?: Record<string, unknown>) => LeafletOverlay;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[ch] || ch;
  });
}

interface PublicOsmMapProps {
  masjids: Masjid[];
  highlightedAreas?: AreaItem[];
  center?: [number, number];
  userCoords?: [number, number] | null;
  userCenterVersion?: number;
}

export function PublicOsmMap({
  masjids,
  highlightedAreas = [],
  center = [24.8607, 67.0011],
  userCoords = null,
  userCenterVersion = 0,
}: PublicOsmMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const districtLayerRef = useRef<LeafletLayerGroup | null>(null);
  const townLayerRef = useRef<LeafletLayerGroup | null>(null);
  const customAreaLayerRef = useRef<LeafletLayerGroup | null>(null);
  const masjidLayerRef = useRef<LeafletLayerGroup | null>(null);
  const userLayerRef = useRef<LeafletLayerGroup | null>(null);
  const lastUserCenterVersionRef = useRef<number>(0);
  const lastFitSignatureRef = useRef<string>("");

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletLib }).L;
    if (!L || !containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView(center, 11);
    const osmBase = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    osmBase.addTo(map);

    const districtLayer = L.featureGroup().addTo(map);
    const townLayer = L.featureGroup().addTo(map);
    const customAreaLayer = L.featureGroup().addTo(map);
    const masjidLayer = L.featureGroup().addTo(map);
    const userLayer = L.featureGroup().addTo(map);

    L.control
      .layers(
        {},
        {
          Districts: districtLayer,
          Towns: townLayer,
          Areas: customAreaLayer,
          Masjids: masjidLayer,
        }
      )
      .addTo(map);

    mapRef.current = map;
    districtLayerRef.current = districtLayer;
    townLayerRef.current = townLayer;
    customAreaLayerRef.current = customAreaLayer;
    masjidLayerRef.current = masjidLayer;
    userLayerRef.current = userLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      districtLayerRef.current = null;
      townLayerRef.current = null;
      customAreaLayerRef.current = null;
      masjidLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletLib }).L;
    const districtLayer = districtLayerRef.current;
    const townLayer = townLayerRef.current;
    const customAreaLayer = customAreaLayerRef.current;
    const masjidLayer = masjidLayerRef.current;
    const map = mapRef.current;
    if (!L || !districtLayer || !townLayer || !customAreaLayer || !masjidLayer || !map) return;

    districtLayer.clearLayers();
    townLayer.clearLayers();
    customAreaLayer.clearLayers();
    masjidLayer.clearLayers();

    highlightedAreas.forEach((area) => {
      const style = getAreaStyle(area);
      const level = getAreaLevel(area.id);
      const targetLayer = level === "district" ? districtLayer : level === "town" ? townLayer : customAreaLayer;
      const leafletStyle = {
        color: style.color,
        weight: style.weight,
        fillColor: style.fillColor,
        fillOpacity: style.fillOpacity,
        dashArray: area.boundaryGeoJson ? undefined : "6, 4",
      };
      const baseTitle = area.nameUr ? `${area.nameEn} (${area.nameUr})` : area.nameEn;
      const label = `${escapeHtml(baseTitle)} • ${style.label}${area.active ? "" : " (OFF)"}`;
      let drawn = false;

      if (area.boundaryGeoJson) {
        try {
          const parsed = typeof area.boundaryGeoJson === "string"
            ? JSON.parse(area.boundaryGeoJson)
            : area.boundaryGeoJson;
          if (parsed && typeof parsed === "object" && (parsed.type === "Polygon" || parsed.type === "MultiPolygon" || parsed.type === "Feature" || parsed.type === "FeatureCollection")) {
            L.geoJSON(parsed, { style: () => leafletStyle })
              .addTo(targetLayer)
              .bindTooltip(label, { sticky: true });
            drawn = true;
          }
        } catch {
          // Ignore malformed GeoJSON and fall back to bounds/circle
        }
      }

      if (!drawn && area.bounds) {
        const { south, west, north, east } = area.bounds;
        if ([south, west, north, east].every((n) => typeof n === "number" && !Number.isNaN(n))) {
          L.rectangle([[south, west], [north, east]], leafletStyle)
            .addTo(targetLayer)
            .bindTooltip(label, { sticky: true });
          drawn = true;
        }
      }

      if (!drawn && typeof area.latitude === "number" && typeof area.longitude === "number" && Number.isFinite(area.latitude) && Number.isFinite(area.longitude) && (area.latitude !== 0 || area.longitude !== 0)) {
        L.circle([area.latitude, area.longitude], { ...leafletStyle, radius: 1500 })
          .addTo(targetLayer)
          .bindTooltip(label, { sticky: true });
      }
    });

    const valid = masjids.filter(
      (m) =>
        typeof m.latitude === "number" &&
        typeof m.longitude === "number" &&
        Number.isFinite(m.latitude) &&
        Number.isFinite(m.longitude) &&
        m.latitude >= -90 &&
        m.latitude <= 90 &&
        m.longitude >= -180 &&
        m.longitude <= 180 &&
        (m.latitude !== 0 || m.longitude !== 0)
    );
    valid.forEach((m) => {
      const osmUrl = userCoords
        ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${userCoords[0].toFixed(6)},${userCoords[1].toFixed(6)};${m.latitude.toFixed(6)},${m.longitude.toFixed(6)}`
        : `https://www.openstreetmap.org/?mlat=${encodeURIComponent(String(m.latitude))}&mlon=${encodeURIComponent(String(m.longitude))}#map=16/${encodeURIComponent(String(m.latitude))}/${encodeURIComponent(String(m.longitude))}`;
      const popupHtml = `<strong>${escapeHtml(m.name)}</strong><br/>${escapeHtml(m.areaName)}<br/>Fajr: ${escapeHtml(m.fajr)} | Zuhr: ${escapeHtml(m.zuhr)}<br/><a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="color:#047857;font-weight:700;text-decoration:underline;">Directions &rarr;</a>`;
      L.marker([m.latitude, m.longitude]).addTo(masjidLayer).bindPopup(popupHtml);
    });

    const combinedAreaBounds = () => {
      let b: LeafletBounds | null = null;
      [districtLayer, townLayer, customAreaLayer].forEach((grp) => {
        if (grp.getLayers().length > 0) {
          const gb = grp.getBounds();
          if (gb.isValid()) {
            b = b ? b.extend(gb) : gb;
          }
        }
      });
      return b;
    };

    const fitSignature = `${highlightedAreas.map((a) => a.id).sort().join(",")}|${valid.map((m) => m.id).sort().join(",")}`;
    if (fitSignature === lastFitSignatureRef.current) {
      return;
    }
    lastFitSignatureRef.current = fitSignature;

    if (highlightedAreas.length === 1) {
      const ab = combinedAreaBounds();
      if (ab) {
        map.fitBounds(ab, { padding: [28, 28], maxZoom: 14 });
        return;
      }
      const ha = highlightedAreas[0];
      if (typeof ha.latitude === "number" && typeof ha.longitude === "number" && Number.isFinite(ha.latitude) && Number.isFinite(ha.longitude) && (ha.latitude !== 0 || ha.longitude !== 0)) {
        map.setView([ha.latitude, ha.longitude], 13);
        return;
      }
    }

    if (valid.length > 1) {
      const b = masjidLayer.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [30, 30], maxZoom: 14 });
        return;
      }
    } else if (valid.length === 1) {
      map.setView([valid[0].latitude, valid[0].longitude], 13);
      return;
    }

    const ab = combinedAreaBounds();
    if (ab) {
      map.fitBounds(ab, { padding: [28, 28], maxZoom: 12 });
    }
  }, [masjids, highlightedAreas, userCoords]);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletLib }).L;
    const userLayer = userLayerRef.current;
    const map = mapRef.current;
    if (!L || !userLayer || !map) return;
    userLayer.clearLayers();
    if (userCoords && Number.isFinite(userCoords[0]) && Number.isFinite(userCoords[1]) && (userCoords[0] !== 0 || userCoords[1] !== 0)) {
      L.circleMarker(userCoords, {
        radius: 8,
        color: "#ffffff",
        weight: 3,
        fillColor: "#2563eb",
        fillOpacity: 1,
      })
        .addTo(userLayer)
        .bindTooltip("Your Location", { direction: "top" });
      if (userCenterVersion > lastUserCenterVersionRef.current) {
        lastUserCenterVersionRef.current = userCenterVersion;
        map.setView(userCoords, 14);
      }
    }
  }, [userCoords, userCenterVersion]);

  return (
    <div style={{ position: "relative" }}>
      <div ref={containerRef} className="map-box" aria-label="Masjids OpenStreetMap" />
      <div
        style={{
          position: "absolute",
          bottom: 10,
          left: 10,
          zIndex: 500,
          background: "rgba(255,255,255,0.92)",
          borderRadius: 8,
          padding: "4px 9px",
          fontSize: "0.72rem",
          fontWeight: 700,
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          boxShadow: "0 1px 4px rgba(0,0,0,0.14)",
        }}
      >
        <span style={{ color: "#1d4ed8" }}>● District</span>
        <span style={{ color: "#047857" }}>● Town</span>
        <span style={{ color: "#7c3aed" }}>● Area</span>
      </div>
    </div>
  );
}
