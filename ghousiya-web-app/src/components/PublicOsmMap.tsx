import { useEffect, useRef } from "react";
import type { AreaItem, Masjid } from "../types";

interface LeafletBounds {
  isValid: () => boolean;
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
  tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: LeafletMap) => void };
  featureGroup: () => LeafletLayerGroup;
  marker: (coords: [number, number]) => { addTo: (target: LeafletLayerGroup) => { bindPopup: (html: string) => unknown } };
  geoJSON: (data: unknown, opts?: Record<string, unknown>) => LeafletOverlay;
  rectangle: (bounds: [[number, number], [number, number]], opts?: Record<string, unknown>) => LeafletOverlay;
  circle: (coords: [number, number], opts?: Record<string, unknown>) => LeafletOverlay;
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
}

export function PublicOsmMap({ masjids, highlightedAreas = [], center = [31.5204, 74.3587] }: PublicOsmMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const areaLayerRef = useRef<LeafletLayerGroup | null>(null);
  const masjidLayerRef = useRef<LeafletLayerGroup | null>(null);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletLib }).L;
    if (!L || !containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView(center, 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    const areaLayer = L.featureGroup().addTo(map);
    const masjidLayer = L.featureGroup().addTo(map);
    mapRef.current = map;
    areaLayerRef.current = areaLayer;
    masjidLayerRef.current = masjidLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      areaLayerRef.current = null;
      masjidLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = (window as unknown as { L?: LeafletLib }).L;
    const areaLayer = areaLayerRef.current;
    const masjidLayer = masjidLayerRef.current;
    const map = mapRef.current;
    if (!L || !areaLayer || !masjidLayer || !map) return;

    areaLayer.clearLayers();
    masjidLayer.clearLayers();

    highlightedAreas.forEach((area) => {
      const style = {
        color: "#065f46",
        weight: 2.5,
        fillColor: "#10b981",
        fillOpacity: 0.16,
      };
      const label = escapeHtml(area.nameUr ? `${area.nameEn} (${area.nameUr})` : area.nameEn);
      let drawn = false;

      if (area.boundaryGeoJson) {
        try {
          const parsed = typeof area.boundaryGeoJson === "string"
            ? JSON.parse(area.boundaryGeoJson)
            : area.boundaryGeoJson;
          if (parsed && typeof parsed === "object" && (parsed.type === "Polygon" || parsed.type === "MultiPolygon" || parsed.type === "Feature" || parsed.type === "FeatureCollection")) {
            L.geoJSON(parsed, { style: () => style })
              .addTo(areaLayer)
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
          L.rectangle([[south, west], [north, east]], style)
            .addTo(areaLayer)
            .bindTooltip(label, { sticky: true });
          drawn = true;
        }
      }

      if (!drawn && typeof area.latitude === "number" && typeof area.longitude === "number" && !Number.isNaN(area.latitude) && !Number.isNaN(area.longitude)) {
        L.circle([area.latitude, area.longitude], { ...style, radius: 1500 })
          .addTo(areaLayer)
          .bindTooltip(label, { sticky: true });
      }
    });

    const valid = masjids.filter(
      (m) => typeof m.latitude === "number" && typeof m.longitude === "number" && !Number.isNaN(m.latitude) && !Number.isNaN(m.longitude)
    );
    valid.forEach((m) => {
      const popupHtml = `<strong>${escapeHtml(m.name)}</strong><br/>${escapeHtml(m.areaName)}<br/>Fajr: ${escapeHtml(m.fajr)} | Zuhr: ${escapeHtml(m.zuhr)}`;
      L.marker([m.latitude, m.longitude]).addTo(masjidLayer).bindPopup(popupHtml);
    });

    if (highlightedAreas.length === 1 && areaLayer.getLayers().length > 0) {
      const b = areaLayer.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [28, 28], maxZoom: 14 });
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

    if (areaLayer.getLayers().length > 0) {
      const b = areaLayer.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [28, 28], maxZoom: 12 });
      }
    }
  }, [masjids, highlightedAreas]);

  return <div ref={containerRef} className="map-box" aria-label="Masjids OpenStreetMap" />;
}
