import React, { useEffect, useRef } from "react";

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
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerGroupRef = useRef<any>(null);
  const pickMarkerRef = useRef<any>(null);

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

      // Layer 1: OpenStreetMap standard (Free open source)
      const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      });

      // Layer 2: Carto Voyager (Clean & polished, free for web apps)
      const cartoVoyager = L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        {
          maxZoom: 19,
          attribution: "© CARTO, © OpenStreetMap",
        }
      );

      // Default to Carto Voyager for clean aesthetics
      cartoVoyager.addTo(map);

      L.control
        .layers({
          "Carto Voyager": cartoVoyager,
          "OpenStreetMap Standard": osmLayer,
        })
        .addTo(map);

      const markerGroup = L.layerGroup().addTo(map);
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
      }
    }

    return () => {
      // Keep map instance mounted unless unmounted
    };
  }, []);

  // Sync pick mode position
  useEffect(() => {
    if (mode === "pick" && pickMarkerRef.current && pickedLat && pickedLng) {
      pickMarkerRef.current.setLatLng([pickedLat, pickedLng]);
      mapInstanceRef.current?.panTo([pickedLat, pickedLng]);
    }
  }, [mode, pickedLat, pickedLng]);

  // Sync overview markers
  useEffect(() => {
    if (mode === "overview" && markerGroupRef.current && typeof L !== "undefined") {
      markerGroupRef.current.clearLayers();
      const validMarkers: any[] = [];

      markers.forEach((m) => {
        if (!m.lat || !m.lng) return;

        const popupContent = `
          <div style="font-family: inherit; font-size: 13px; line-height: 1.4; max-width: 220px;">
            ${
              m.photoUrl
                ? `<div style="width: 100%; height: 90px; margin-bottom: 8px; border-radius: 6px; overflow: hidden; background: #064e3b;">
                     <img src="${m.photoUrl}" alt="${m.title}" style="width: 100%; height: 100%; object-fit: cover;" />
                   </div>`
                : ""
            }
            <div style="font-weight: 700; color: #064e3b; margin-bottom: 3px;">${m.title}</div>
            ${m.subtitle ? `<div style="color: #64748b; font-size: 11px;">${m.subtitle}</div>` : ""}
            ${
              m.badge
                ? `<span style="display: inline-block; margin-top: 4px; padding: 2px 6px; font-size: 10px; font-weight: 600; border-radius: 99px; background: #ecfdf5; color: #047857;">${m.badge}</span>`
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

      if (validMarkers.length > 0 && mapInstanceRef.current) {
        try {
          const bounds = L.latLngBounds(validMarkers);
          mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
        } catch (_) {}
      }
    }
  }, [mode, markers]);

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
    if (markers.length > 0 && mapInstanceRef.current && typeof L !== "undefined") {
      const valid = markers.filter((m) => m.lat && m.lng).map((m) => [m.lat, m.lng]);
      if (valid.length > 0) {
        mapInstanceRef.current.fitBounds(L.latLngBounds(valid), { padding: [30, 30] });
      }
    }
  };

  return (
    <div style={{ position: "relative", width: "100%", height, borderRadius: 12, overflow: "hidden", border: "1px solid #e2e8f0" }}>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {/* Floating Toolbar Controls */}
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
        {mode === "overview" && markers.length > 1 && (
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
            🔍 Fit All ({markers.length})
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
