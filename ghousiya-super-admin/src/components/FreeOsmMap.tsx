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

export type BoundaryLevel = "district" | "town" | "area";

export interface AreaBoundaryOverlay {
  id: string;
  label: string;
  subtitle?: string;
  lat?: number;
  lng?: number;
  bounds?: AreaBounds | null;
  boundaryGeoJson?: string | null;
  boundaryType?: BoundaryLevel;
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
  enableDraw?: boolean;
  drawnGeoJson?: string | null;
  onBoundaryChange?: (geoJson: string | null, bounds: AreaBounds | null, lat?: number, lng?: number) => void;
  onNotify?: (msg: string, isError?: boolean) => void;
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

function colorsForBoundary(b: AreaBoundaryOverlay): { stroke: string; fill: string; label: string } {
  if (b.active === false) {
    return { stroke: "#64748b", fill: "#94a3b8", label: "Inactive Boundary" };
  }
  if (b.selected) {
    return { stroke: "#d97706", fill: "#f59e0b", label: "Selected Boundary" };
  }
  if (b.boundaryType === "district") {
    return { stroke: "#1d4ed8", fill: "#3b82f6", label: "District Boundary" };
  }
  if (b.boundaryType === "town") {
    return { stroke: "#047857", fill: "#10b981", label: "Town Boundary" };
  }
  return { stroke: "#7c3aed", fill: "#a78bfa", label: "Custom Area Boundary" };
}

function roundCoord(v: number): number {
  return Math.round(v * 100000) / 100000;
}

function extractGeometryFromFeatureGroup(group: any): {
  geoJson: string | null;
  bounds: AreaBounds | null;
  lat?: number;
  lng?: number;
} {
  if (!group || typeof group.getLayers !== "function") {
    return { geoJson: null, bounds: null };
  }
  const layers = group.getLayers();
  if (!layers || layers.length === 0) {
    return { geoJson: null, bounds: null };
  }

  const polygons: number[][][][] = [];
  layers.forEach((layer: any) => {
    if (typeof layer.toGeoJSON !== "function") return;
    const feat = layer.toGeoJSON();
    const geom = feat?.geometry;
    if (!geom) return;
    if (geom.type === "Polygon" && Array.isArray(geom.coordinates)) {
      polygons.push(
        geom.coordinates.map((ring: number[][]) => ring.map((pt) => [roundCoord(pt[0]), roundCoord(pt[1])]))
      );
    } else if (geom.type === "MultiPolygon" && Array.isArray(geom.coordinates)) {
      geom.coordinates.forEach((poly: number[][][]) => {
        polygons.push(
          poly.map((ring: number[][]) => ring.map((pt) => [roundCoord(pt[0]), roundCoord(pt[1])]))
        );
      });
    }
  });

  if (polygons.length === 0) {
    return { geoJson: null, bounds: null };
  }

  const outGeom =
    polygons.length === 1
      ? { type: "Polygon", coordinates: polygons[0] }
      : { type: "MultiPolygon", coordinates: polygons };

  let bounds: AreaBounds | null = null;
  let lat: number | undefined;
  let lng: number | undefined;
  try {
    const lb = group.getBounds();
    if (lb && typeof lb.isValid === "function" && lb.isValid()) {
      bounds = {
        south: roundCoord(lb.getSouth()),
        north: roundCoord(lb.getNorth()),
        west: roundCoord(lb.getWest()),
        east: roundCoord(lb.getEast()),
      };
      const center = lb.getCenter();
      lat = parseFloat(center.lat.toFixed(6));
      lng = parseFloat(center.lng.toFixed(6));
    }
  } catch {
    // Ignore bounds calc errors
  }

  return {
    geoJson: JSON.stringify(outGeom),
    bounds,
    lat,
    lng,
  };
}

export const FreeOsmMap: React.FC<FreeOsmMapProps> = ({
  mode,
  centerLat = 24.8607,
  centerLng = 67.0011,
  zoom = 12,
  height = "320px",
  pickedLat,
  pickedLng,
  onLocationPicked,
  markers = [],
  onMarkerClick,
  areaBoundaries = [],
  onBoundaryClick,
  fitBoundariesKey,
  enableDraw = false,
  drawnGeoJson = null,
  onBoundaryChange,
  onNotify,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerGroupRef = useRef<any>(null);
  const districtGroupRef = useRef<any>(null);
  const townGroupRef = useRef<any>(null);
  const areaGroupRef = useRef<any>(null);
  const drawGroupRef = useRef<any>(null);
  const drawControlRef = useRef<any>(null);
  const pickMarkerRef = useRef<any>(null);
  const lastFitKeyRef = useRef<string | undefined>(undefined);
  const onBoundaryChangeRef = useRef(onBoundaryChange);
  const onLocationPickedRef = useRef(onLocationPicked);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onBoundaryClickRef = useRef(onBoundaryClick);
  const onNotifyRef = useRef(onNotify);
  const isHydratingDrawRef = useRef(false);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    onBoundaryChangeRef.current = onBoundaryChange;
  }, [onBoundaryChange]);

  useEffect(() => {
    onLocationPickedRef.current = onLocationPicked;
  }, [onLocationPicked]);

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick;
  }, [onMarkerClick]);

  useEffect(() => {
    onBoundaryClickRef.current = onBoundaryClick;
  }, [onBoundaryClick]);

  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  useEffect(() => {
    if (!containerRef.current || typeof L === "undefined") return;

    if (!mapInstanceRef.current) {
      const hasValidPicked = typeof pickedLat === "number" && Number.isFinite(pickedLat) && typeof pickedLng === "number" && Number.isFinite(pickedLng) && (pickedLat !== 0 || pickedLng !== 0);
      const initialLat = hasValidPicked ? pickedLat : centerLat;
      const initialLng = hasValidPicked ? pickedLng : centerLng;

      const map = L.map(containerRef.current, {
        center: [initialLat, initialLng],
        zoom,
        zoomControl: true,
      });

      const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      });

      osmLayer.addTo(map);

      const districtGroup = L.layerGroup().addTo(map);
      const townGroup = L.layerGroup().addTo(map);
      const areaGroup = L.layerGroup().addTo(map);
      const markerGroup = L.layerGroup().addTo(map);
      const drawGroup = new L.FeatureGroup().addTo(map);

      if (mode === "overview") {
        L.control
          .layers(
            {},
            {
              Districts: districtGroup,
              Towns: townGroup,
              "Custom Areas": areaGroup,
              Markers: markerGroup,
            }
          )
          .addTo(map);
      }

      districtGroupRef.current = districtGroup;
      townGroupRef.current = townGroup;
      areaGroupRef.current = areaGroup;
      markerGroupRef.current = markerGroup;
      drawGroupRef.current = drawGroup;
      mapInstanceRef.current = map;

      if (mode === "pick") {
        const pMarker = L.marker([initialLat, initialLng], {
          draggable: true,
        }).addTo(map);

        pMarker.on("dragend", (e: any) => {
          const pos = e.target.getLatLng();
          onLocationPickedRef.current?.(
            parseFloat(pos.lat.toFixed(6)),
            parseFloat(pos.lng.toFixed(6))
          );
        });

        map.on("click", (e: any) => {
          if (isDrawingRef.current) return;
          const lat = parseFloat(e.latlng.lat.toFixed(6));
          const lng = parseFloat(e.latlng.lng.toFixed(6));
          pMarker.setLatLng([lat, lng]);
          onLocationPickedRef.current?.(lat, lng);
        });

        pickMarkerRef.current = pMarker;

        // Bind Leaflet Draw events when available
        if (L.Draw && L.Draw.Event) {
          const emitDrawUpdate = () => {
            if (isHydratingDrawRef.current) return;
            const res = extractGeometryFromFeatureGroup(drawGroup);
            onBoundaryChangeRef.current?.(res.geoJson, res.bounds, res.lat, res.lng);
          };

          if (L.Draw.Event.DRAWSTART) map.on(L.Draw.Event.DRAWSTART, () => { isDrawingRef.current = true; });
          if (L.Draw.Event.DRAWSTOP) map.on(L.Draw.Event.DRAWSTOP, () => { isDrawingRef.current = false; });
          if (L.Draw.Event.EDITSTART) map.on(L.Draw.Event.EDITSTART, () => { isDrawingRef.current = true; });
          if (L.Draw.Event.EDITSTOP) map.on(L.Draw.Event.EDITSTOP, () => { isDrawingRef.current = false; });
          if (L.Draw.Event.DELETESTART) map.on(L.Draw.Event.DELETESTART, () => { isDrawingRef.current = true; });
          if (L.Draw.Event.DELETESTOP) map.on(L.Draw.Event.DELETESTOP, () => { isDrawingRef.current = false; });
          map.on(L.Draw.Event.CREATED, (ev: any) => {
            drawGroup.clearLayers();
            drawGroup.addLayer(ev.layer);
            emitDrawUpdate();
          });
          map.on(L.Draw.Event.EDITED, emitDrawUpdate);
          map.on(L.Draw.Event.DELETED, emitDrawUpdate);
        }
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
        markerGroupRef.current = null;
        districtGroupRef.current = null;
        townGroupRef.current = null;
        areaGroupRef.current = null;
        drawGroupRef.current = null;
        drawControlRef.current = null;
        pickMarkerRef.current = null;
      }
    };
  }, []);

  // Dynamically toggle Leaflet Draw toolbar in pick mode
  useEffect(() => {
    const map = mapInstanceRef.current;
    const drawGroup = drawGroupRef.current;
    if (!map || !drawGroup || mode !== "pick" || typeof L === "undefined" || !L.Control?.Draw) return;

    if (drawControlRef.current) {
      try {
        map.removeControl(drawControlRef.current);
      } catch {}
      drawControlRef.current = null;
    }

    if (enableDraw) {
      const ctrl = new L.Control.Draw({
        position: "topleft",
        edit: {
          featureGroup: drawGroup,
          remove: true,
        },
        draw: {
          polygon: {
            allowIntersection: false,
            showArea: true,
            shapeOptions: {
              color: "#d97706",
              fillColor: "#f59e0b",
              fillOpacity: 0.24,
              weight: 3,
            },
          },
          rectangle: {
            shapeOptions: {
              color: "#d97706",
              fillColor: "#f59e0b",
              fillOpacity: 0.2,
              weight: 2.5,
            },
          },
          circle: false,
          circlemarker: false,
          marker: false,
          polyline: false,
        },
      });
      map.addControl(ctrl);
      drawControlRef.current = ctrl;
    }
  }, [enableDraw, mode]);

  // Keep editable draw layer synced with currently selected GeoJSON
  useEffect(() => {
    const drawGroup = drawGroupRef.current;
    if (!drawGroup || mode !== "pick" || typeof L === "undefined") return;

    isHydratingDrawRef.current = true;
    try {
      drawGroup.clearLayers();
      if (enableDraw && drawnGeoJson) {
        const parsed = JSON.parse(drawnGeoJson);
        const targetGeo =
          parsed?.type === "Feature" ? parsed.geometry :
          parsed?.type === "FeatureCollection" ? parsed :
          parsed;
        if (targetGeo && (targetGeo.type === "Polygon" || targetGeo.type === "MultiPolygon" || targetGeo.type === "FeatureCollection")) {
          const geo = L.geoJSON(targetGeo, {
            style: {
              color: "#d97706",
              weight: 3,
              fillColor: "#f59e0b",
              fillOpacity: 0.22,
            },
          });
          geo.eachLayer((layer: any) => {
            if (typeof layer.getLatLngs === "function") {
              drawGroup.addLayer(layer);
            } else if (typeof layer.eachLayer === "function") {
              layer.eachLayer((sub: any) => drawGroup.addLayer(sub));
            }
          });
        }
      }
    } catch {
      // Invalid GeoJSON ignored
    } finally {
      isHydratingDrawRef.current = false;
    }
  }, [drawnGeoJson, enableDraw, mode]);

  // Sync pick mode marker position
  useEffect(() => {
    const hasValid =
      typeof pickedLat === "number" &&
      Number.isFinite(pickedLat) &&
      typeof pickedLng === "number" &&
      Number.isFinite(pickedLng) &&
      (pickedLat !== 0 || pickedLng !== 0);
    if (mode === "pick" && pickMarkerRef.current && hasValid) {
      pickMarkerRef.current.setLatLng([pickedLat, pickedLng]);
      if (areaBoundaries.length === 0) {
        mapInstanceRef.current?.panTo([pickedLat, pickedLng]);
      }
    }
  }, [mode, pickedLat, pickedLng, areaBoundaries.length]);

  // Sync highlighted area boundaries (polygon GeoJSON -> bbox rectangle -> fallback circle)
  useEffect(() => {
    if (!districtGroupRef.current || !townGroupRef.current || !areaGroupRef.current || !mapInstanceRef.current || typeof L === "undefined") return;
    districtGroupRef.current.clearLayers();
    townGroupRef.current.clearLayers();
    areaGroupRef.current.clearLayers();
    let combinedBounds: any = null;
    let selectedBounds: any = null;

    const extendBounds = (layerBounds: any, isSelected?: boolean) => {
      if (!layerBounds || typeof layerBounds.isValid !== "function" || !layerBounds.isValid()) return;
      if (!combinedBounds) {
        combinedBounds = L.latLngBounds(layerBounds.getSouthWest(), layerBounds.getNorthEast());
      } else {
        combinedBounds.extend(layerBounds);
      }
      if (isSelected) {
        if (!selectedBounds) {
          selectedBounds = L.latLngBounds(layerBounds.getSouthWest(), layerBounds.getNorthEast());
        } else {
          selectedBounds.extend(layerBounds);
        }
      }
    };

    areaBoundaries.forEach((b) => {
      const palette = colorsForBoundary(b);
      const style = {
        color: palette.stroke,
        weight: b.selected ? 3 : b.boundaryType === "district" ? 2.5 : 2,
        opacity: 0.95,
        fillColor: palette.fill,
        fillOpacity: b.selected ? 0.22 : b.boundaryType === "district" ? 0.1 : 0.15,
        dashArray: b.boundaryGeoJson ? undefined : "6, 4",
      };

      const popupHtml = `
        <div style="font-family: inherit; font-size: 13px; line-height: 1.4; max-width: 240px;">
          <div style="font-weight: 700; color: #064e3b; margin-bottom: 2px;">${escapeHtml(b.label)}</div>
          ${b.subtitle ? `<div style="color: #64748b; font-size: 11px;">${escapeHtml(b.subtitle)}</div>` : ""}
          <div style="margin-top: 4px; font-size: 10px; font-weight: 700; color: ${palette.stroke};">
            ${palette.label} • ${b.boundaryGeoJson ? "GeoJSON Polygon" : b.bounds ? "Bounding Box" : "Center Pin"}
          </div>
        </div>
      `;

      let renderedLayer: any = null;

      if (b.boundaryGeoJson) {
        try {
          const parsed = typeof b.boundaryGeoJson === "string" ? JSON.parse(b.boundaryGeoJson) : b.boundaryGeoJson;
          const validType =
            parsed &&
            typeof parsed === "object" &&
            (parsed.type === "Polygon" ||
              parsed.type === "MultiPolygon" ||
              parsed.type === "Feature" ||
              parsed.type === "FeatureCollection");
          if (validType) {
            renderedLayer = L.geoJSON(parsed, { style: () => style });
          }
        } catch {
          renderedLayer = null;
        }
      }

      if (!renderedLayer && b.bounds) {
        const { south, west, north, east } = b.bounds;
        if ([south, west, north, east].every((n) => typeof n === "number" && Number.isFinite(n))) {
          renderedLayer = L.rectangle(
            [
              [south, west],
              [north, east],
            ],
            style
          );
        }
      }

      if (!renderedLayer && typeof b.lat === "number" && typeof b.lng === "number" && Number.isFinite(b.lat) && Number.isFinite(b.lng) && (b.lat !== 0 || b.lng !== 0)) {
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
            opacity: 0.92,
          });
        }
        renderedLayer.on("click", () => onBoundaryClickRef.current?.(b.id));
        const targetGroup =
          b.boundaryType === "district"
            ? districtGroupRef.current
            : b.boundaryType === "town"
              ? townGroupRef.current
              : areaGroupRef.current;
        targetGroup.addLayer(renderedLayer);
        if (typeof renderedLayer.getBounds === "function") {
          extendBounds(renderedLayer.getBounds(), b.selected);
        }
      }
    });

    const targetFitBounds = selectedBounds || combinedBounds;
    const shouldFit =
      targetFitBounds &&
      (fitBoundariesKey !== undefined
        ? fitBoundariesKey !== lastFitKeyRef.current
        : mode === "overview" || areaBoundaries.length === 1);

    if (shouldFit) {
      lastFitKeyRef.current = fitBoundariesKey;
      try {
        mapInstanceRef.current.fitBounds(targetFitBounds, { padding: [28, 28], maxZoom: 15 });
      } catch {}
    }
  }, [areaBoundaries, fitBoundariesKey, mode]);

  // Sync overview markers
  useEffect(() => {
    if (mode === "overview" && markerGroupRef.current && typeof L !== "undefined") {
      markerGroupRef.current.clearLayers();
      const validMarkers: any[] = [];

      markers.forEach((m) => {
        if (typeof m.lat !== "number" || typeof m.lng !== "number" || !Number.isFinite(m.lat) || !Number.isFinite(m.lng) || (m.lat === 0 && m.lng === 0)) return;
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
        marker.on("click", () => onMarkerClickRef.current?.(m.id));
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
      onNotifyRef.current?.("Geolocation is not supported by your browser.", true);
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
        onLocationPickedRef.current?.(lat, lng);
      },
      (err) => {
        onNotifyRef.current?.("Unable to fetch location: " + err.message, true);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleFitAll = () => {
    if (!mapInstanceRef.current || typeof L === "undefined") return;
    let combined: any = null;
    [districtGroupRef.current, townGroupRef.current, areaGroupRef.current].forEach((grp) => {
      if (grp && typeof grp.eachLayer === "function") {
        grp.eachLayer((layer: any) => {
          if (typeof layer.getBounds === "function") {
            const lb = layer.getBounds();
            if (lb && lb.isValid()) {
              combined = combined ? combined.extend(lb) : L.latLngBounds(lb.getSouthWest(), lb.getNorthEast());
            }
          }
        });
      }
    });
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

      {mode === "overview" && (
        <div
          style={{
            position: "absolute",
            bottom: 8,
            left: 10,
            zIndex: 1000,
            background: "rgba(255,255,255,0.94)",
            padding: "4px 9px",
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 600,
            display: "flex",
            gap: 10,
            alignItems: "center",
            boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
          }}
        >
          <span style={{ color: "#1d4ed8" }}>● District</span>
          <span style={{ color: "#047857" }}>● Town</span>
          <span style={{ color: "#7c3aed" }}>● Area</span>
          <span style={{ color: "#64748b" }}>● Inactive</span>
        </div>
      )}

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
          {enableDraw ? " • Use left draw tools for polygon" : ""}
        </div>
      )}
    </div>
  );
};
