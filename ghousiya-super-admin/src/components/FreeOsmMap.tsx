import React, { useEffect, useRef } from "react";
import type { AreaBounds } from "../types";

// Declare Leaflet global type since it is loaded via CDN
declare const L: any;

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  photoUrl?: string | null;
  badge?: string;
}

export interface AreaBoundaryOverlay {
  id: string;
  label: string;
  subtitle?: string;
  lat?: number;
  lng?: number;
  bounds?: AreaBounds | null;
  boundaryGeoJson?: string | null;
  active?: boolean;
  selected?: boolean;
}

interface FreeOsmMapProps {
  mode: "pick" | "overview";
  centerLat?: number;
  centerLng?: number;
  zoom?: number;
  height?: string;
  pickedLat?: number;
  pickedLng?: number;
  onLocationPicked?: (lat: number, lng: number) => void;
  markers?: MapMarkerItem[];
  onMarkerClick?: (id: string) => void;
  areaBoundaries?: AreaBoundaryOverlay[];
  onBoundaryClick?: (id: string) => void;
  fitBoundariesKey?: string;
}

function escapeHtml(text: string): string {
  return String(text || "").replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[ch] || ch;
  });
}

function safeImageUrl(val?: string | null): string | null {
  const t = val?.trim();
  return t && (t.startsWith("https://") || t.startsWith("data:image/")) ? t : null;
}

export const FreeOsmMap: React.FC<FreeOsmMapProps> = ({
  mode,
  centerLat = 24.8607,
  centerLng = 67.0011,
  zoom = 13,
  height = "320px",
  pickedLat,
  pickedLng,
  onLocationPicked,
  markers = [],
  onMarkerClick,
  areaBoundaries = [],
  onBoundaryClick,
  fitBoundariesKey,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerGroupRef = useRef<any>(null);
  const boundaryGroupRef = useRef<any>(null);
  const pickMarkerRef = useRef<any>(null);
  const lastFitKeyRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!containerRef.current || typeof L === "undefined") return;

    if (!mapInstanceRef.current) {
      const initialLat = pickedLat || centerLat;
      const initialLng = pickedLng || centerLng;

      const map = L.map(containerRef.current, {
        center: [initialLat, initialLng],
        zoom,
        zoomControl: true,
      });

      const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      });

      const cartoVoyager = L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        {
          maxZoom: 19,
          attribution: "© CARTO, © OpenStreetMap",
        }
      );

      osmLayer.addTo(map);

      L.control
        .layers({
          "OpenStreetMap Standard": osmLayer,
          "Carto Voyager": cartoVoyager,
        })
        .addTo(map);

      const boundaryGroup = L.layerGroup().addTo(map);
      const markerGroup = L.layerGroup().addTo(map);
      boundaryGroupRef.current = boundaryGroup;
      markerGroupRef.current = markerGroup;
      mapInstanceRef.current = map;

      if (mode === "pick") {
        const pMarker = L.marker([initialLat, initialLng], {
          draggable: true,
        }).addTo(map);

        pMarker.on("dragend", (e: any) => {
          const pos = e.target.getLatLng();
          onLocationPicked?.(
            parseFloat(pos.lat.toFixed(6)),
            parseFloat(pos.lng.toFixed(6))
          );
        });

        map.on("click", (e: any) => {
          const lat = parseFloat(e.latlng.lat.toFixed(6));
          const lng = parseFloat(e.latlng.lng.toFixed(6));
          pMarker.setLatLng([lat, lng]);
          onLocationPicked?.(lat, lng);
        });

        pickMarkerRef.current = pMarker;

        const isDefaultCoords =
          Math.abs(initialLat - 24.8607) < 0.001 &&
          Math.abs(initialLng - 67.0011) < 0.001;
        if (isDefaultCoords && areaBoundaries.length === 0 && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const lat = parseFloat(pos.coords.latitude.toFixed(6));
              const lng = parseFloat(pos.coords.longitude.toFixed(6));
              pMarker.setLatLng([lat, lng]);
              map.setView([lat, lng], 15);
              onLocationPicked?.(lat, lng);
            },
            () => {},
            { enableHighAccuracy: true, timeout: 7000 }
          );
        }
      }
    }

    return () => {};
  }, []);

  // Sync pick mode position
  useEffect(() => {
    if (mode === "pick" && pickMarkerRef.current && pickedLat && pickedLng) {
      pickMarkerRef.current.setLatLng([pickedLat, pickedLng]);
      if (areaBoundaries.length === 0) {
        mapInstanceRef.current?.panTo([pickedLat, pickedLng]);
      }
    }
  }, [mode, pickedLat, pickedLng, areaBoundaries.length]);

  // Sync highlighted area boundaries (polygon GeoJSON -> bbox rectangle -> fallback circle)
  useEffect(() => {
    if (!boundaryGroupRef.current || !mapInstanceRef.current || typeof L === "undefined") return;
    boundaryGroupRef.current.clearLayers();
    let combinedBounds: any = null;

    const extendBounds = (layerBounds: any) => {
      if (!layerBounds || typeof layerBounds.isValid !== "function" || !layerBounds.isValid()) return;
      if (!combinedBounds) {
        combinedBounds = L.latLngBounds(layerBounds.getSouthWest(), layerBounds.getNorthEast());
      } else {
        combinedBounds.extend(layerBounds);
      }
    };

    areaBoundaries.forEach((b) => {
      const isSelected = b.selected !== false;
      const isActive = b.active !== false;
      const strokeColor = !isActive ? "#64748b" : isSelected ? "#d97706" : "#047857";
      const fillColor = !isActive ? "#94a3b8" : isSelected ? "#f59e0b" : "#10b981";
      const style = {
        color: strokeColor,
        weight: isSelected ? 3 : 2,
        opacity: 0.95,
        fillColor,
        fillOpacity: isSelected ? 0.24 : 0.14,
        dashArray: b.boundaryGeoJson ? undefined : "6, 4",
      };

      const popupHtml = `
        <div style="font-family: inherit; font-size: 13px; line-height: 1.4; max-width: 240px;">
          <div style="font-weight: 700; color: #064e3b; margin-bottom: 2px;">${escapeHtml(b.label)}</div>
          ${b.subtitle ? `<div style="color: #64748b; font-size: 11px;">${escapeHtml(b.subtitle)}</div>` : ""}
          <div style="margin-top: 4px; font-size: 10px; font-weight: 700; color: ${strokeColor};">
            ${b.boundaryGeoJson ? "Exact OSM Boundary" : b.bounds ? "Area Bounding Box" : "Area Highlight"}
          </div>
        </div>
      `;

      let renderedLayer: any = null;

      if (b.boundaryGeoJson) {
        try {
          const parsed = JSON.parse(b.boundaryGeoJson);
          if (parsed && (parsed.type === "Polygon" || parsed.type === "MultiPolygon")) {
            renderedLayer = L.geoJSON(parsed, { style: () => style });
          }
        } catch {
          renderedLayer = null;
        }
      }

      if (!renderedLayer && b.bounds) {
        const { south, west, north, east } = b.bounds;
        renderedLayer = L.rectangle(
          [
            [south, west],
            [north, east],
          ],
          style
        );
      }

      if (!renderedLayer && typeof b.lat === "number" && typeof b.lng === "number" && !Number.isNaN(b.lat) && !Number.isNaN(b.lng)) {
        renderedLayer = L.circle([b.lat, b.lng], {
          ...style,
          radius: 1500,
        });
      }

      if (renderedLayer) {
        renderedLayer.bindPopup(popupHtml);
        if (b.label) {
          renderedLayer.bindTooltip(escapeHtml(b.label), {
            direction: "center",
            sticky: false,
            opacity: 0.9,
          });
        }
        if (onBoundaryClick) {
          renderedLayer.on("click", () => onBoundaryClick(b.id));
        }
        boundaryGroupRef.current.addLayer(renderedLayer);
        if (typeof renderedLayer.getBounds === "function") {
          extendBounds(renderedLayer.getBounds());
        }
      }
    });

    const shouldFit =
      combinedBounds &&
      (fitBoundariesKey !== undefined
        ? fitBoundariesKey !== lastFitKeyRef.current
        : mode === "overview" || areaBoundaries.length === 1);

    if (shouldFit) {
      lastFitKeyRef.current = fitBoundariesKey;
      try {
        mapInstanceRef.current.fitBounds(combinedBounds, { padding: [28, 28], maxZoom: 15 });
      } catch {}
    }
  }, [areaBoundaries, fitBoundariesKey, mode]);

  // Sync overview markers
  useEffect(() => {
    if (mode === "overview" && markerGroupRef.current && typeof L !== "undefined") {
      markerGroupRef.current.clearLayers();
      const validMarkers: any[] = [];

      markers.forEach((m) => {
        if (!m.lat || !m.lng) return;
        const safeImg = safeImageUrl(m.photoUrl);

        const popupContent = `
          <div style="font-family: inherit; font-size: 13px; line-height: 1.4; max-width: 220px;">
            ${
              safeImg
                ? `<div style="width: 100%; height: 90px; margin-bottom: 8px; border-radius: 6px; overflow: hidden; background: #064e3b;">
                     <img src="${escapeHtml(safeImg)}" alt="${escapeHtml(m.title)}" style="width: 100%; height: 100%; object-fit: cover;" />
                   </div>`
                : ""
            }
            <div style="font-weight: 700; color: #064e3b; margin-bottom: 3px;">${escapeHtml(m.title)}</div>
            ${m.subtitle ? `<div style="color: #64748b; font-size: 11px;">${escapeHtml(m.subtitle)}</div>` : ""}
            ${
              m.badge
                ? `<span style="display: inline-block; margin-top: 4px; padding: 2px 6px; font-size: 10px; font-weight: 600; border-radius: 99px; background: #ecfdf5; color: #047857;">${escapeHtml(m.badge)}</span>`
                : ""
            }
          </div>
        `;

        const marker = L.marker([m.lat, m.lng]).bindPopup(popupContent);
        if (onMarkerClick) {
          marker.on("click", () => onMarkerClick(m.id));
        }
        markerGroupRef.current.addLayer(marker);
        validMarkers.push([m.lat, m.lng]);
      });

      if (areaBoundaries.length === 0 && validMarkers.length > 0 && mapInstanceRef.current) {
        try {
          const bounds = L.latLngBounds(validMarkers);
          mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
        } catch {}
      }
    }
  }, [mode, markers, areaBoundaries.length]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        if (pickMarkerRef.current) {
          pickMarkerRef.current.setLatLng([lat, lng]);
        }
        mapInstanceRef.current?.setView([lat, lng], 15);
        onLocationPicked?.(lat, lng);
      },
      (err) => {
        alert("Unable to fetch location: " + err.message);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleFitAll = () => {
    if (!mapInstanceRef.current || typeof L === "undefined") return;
    let combined: any = null;
    if (boundaryGroupRef.current && typeof boundaryGroupRef.current.eachLayer === "function") {
      boundaryGroupRef.current.eachLayer((layer: any) => {
        if (typeof layer.getBounds === "function") {
          const lb = layer.getBounds();
          if (lb && lb.isValid()) {
            combined = combined ? combined.extend(lb) : L.latLngBounds(lb.getSouthWest(), lb.getNorthEast());
          }
        }
      });
    }
    markers.forEach((m) => {
      if (m.lat && m.lng) {
        const pt = L.latLng(m.lat, m.lng);
        combined = combined ? combined.extend(pt) : L.latLngBounds(pt, pt);
      }
    });
    if (combined) {
      mapInstanceRef.current.fitBounds(combined, { padding: [30, 30], maxZoom: 15 });
    }
  };

  return (
    <div style={{ position: "relative", width: "100%", height, borderRadius: 12, overflow: "hidden", border: "1px solid #e2e8f0" }}>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      <div style={{ position: "absolute", top: 10, right: 10, zIndex: 1000, display: "flex", gap: 6 }}>
        {mode === "pick" && (
          <button
            type="button"
            onClick={handleUseGps}
            style={{
              padding: "6px 12px",
              background: "#ffffff",
              color: "#064e3b",
              fontWeight: 600,
              fontSize: 12,
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
              cursor: "pointer",
            }}
          >
            📍 My Location (GPS)
          </button>
        )}
        {(markers.length > 0 || areaBoundaries.length > 0) && (
          <button
            type="button"
            onClick={handleFitAll}
            style={{
              padding: "6px 12px",
              background: "#ffffff",
              color: "#064e3b",
              fontWeight: 600,
              fontSize: 12,
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
              cursor: "pointer",
            }}
          >
            🔍 Fit Area
          </button>
        )}
      </div>

      {mode === "pick" && (
        <div
          style={{
            position: "absolute",
            bottom: 8,
            left: 10,
            zIndex: 1000,
            background: "rgba(255,255,255,0.92)",
            padding: "4px 8px",
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 600,
            color: "#064e3b",
            boxShadow: "0 1px 4px rgba(0,0,0,0.1)",
          }}
        >
          {pickedLat && pickedLng ? `Lat: ${pickedLat}, Lng: ${pickedLng}` : "Click on map to drop pin"}
        </div>
      )}
    </div>
  );
};
