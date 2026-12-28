package com.example.ui.components

/**
 * Generates a self-contained, zero-CDN-dependency interactive Web Mercator slippy map
 * for Android WebView. Because it requires no external JS/CSS libraries (like unpkg.com),
 * it loads reliably on slow 3G/mobile networks and automatically fails over across
 * CARTO Voyager, OpenStreetMap, and Esri World Street tile servers.
 */
internal object OsmMapHtml {

    fun build(
        centerLat: Double,
        centerLng: Double,
        zoom: Int,
        pickMode: Boolean,
        markersJson: String,
        userCoordsJson: String,
        centerVersion: Int,
        areasJson: String
    ): String = """
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      overflow: hidden;
      background-color: #E8F3EE;
      background-image:
        linear-gradient(rgba(10,77,60,0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(10,77,60,0.06) 1px, transparent 1px);
      background-size: 32px 32px;
      touch-action: none;
      font-family: -apple-system, Roboto, sans-serif;
      user-select: none;
    }
    #tiles, #svgOverlay, #markers {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    #tiles img {
      position: absolute;
      width: 256px;
      height: 256px;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
      opacity: 0;
      transition: opacity 0.18s ease;
    }
    #tiles img.loaded { opacity: 1; }
    .pin-marker {
      position: absolute;
      pointer-events: auto;
      transform: translate(-50%, -100%);
      cursor: pointer;
      filter: drop-shadow(0 3px 5px rgba(0,0,0,0.32));
    }
    .user-dot {
      position: absolute;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #2563EB;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 7px rgba(37,99,235,0.24);
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 6;
    }
    .zoom-stack {
      position: absolute;
      top: 10px;
      left: 10px;
      z-index: 20;
      display: flex;
      flex-direction: column;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.18);
      border: 1px solid rgba(10,77,60,0.25);
    }
    .zoom-btn {
      width: 34px;
      height: 34px;
      border: none;
      background: rgba(255,255,255,0.95);
      color: #0A4D3C;
      font-size: 20px;
      font-weight: 700;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .zoom-btn + .zoom-btn { border-top: 1px solid rgba(10,77,60,0.18); }
    .top-right-stack {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 20;
      display: flex;
      gap: 6px;
    }
    .chip-btn {
      background: rgba(255,255,255,0.95);
      color: #0A4D3C;
      border: 1px solid rgba(10,77,60,0.28);
      border-radius: 99px;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 700;
      box-shadow: 0 2px 8px rgba(0,0,0,0.14);
      cursor: pointer;
      white-space: nowrap;
    }
    .map-fab-stack {
      position: absolute;
      bottom: 22px;
      right: 10px;
      z-index: 20;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .map-fab {
      background: #0A4D3C;
      color: #fff;
      border: 1.5px solid #D4AF37;
      padding: 6px 11px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 700;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25);
      cursor: pointer;
      white-space: nowrap;
    }
    .map-fab-light {
      background: #FFFFFF;
      color: #0A4D3C;
      border: 1.5px solid #0A4D3C;
    }
    #statusBar {
      position: absolute;
      bottom: 6px;
      left: 8px;
      z-index: 20;
      background: rgba(255,255,255,0.9);
      color: #0F2620;
      font-size: 10px;
      padding: 2px 7px;
      border-radius: 6px;
      max-width: 72%;
      pointer-events: none;
    }
    #legendBar {
      position: absolute;
      bottom: 26px;
      left: 8px;
      z-index: 20;
      display: none;
      align-items: center;
      gap: 7px;
      background: rgba(255,255,255,0.92);
      color: #0F2620;
      font-size: 9.5px;
      font-weight: 700;
      padding: 3px 7px;
      border-radius: 6px;
      border: 1px solid rgba(15,38,32,0.12);
      pointer-events: none;
    }
    .lg-item { display: inline-flex; align-items: center; gap: 3px; }
    .lg-dot { width: 7px; height: 7px; border-radius: 99px; display: inline-block; }
    #offlineBanner {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 25;
      background: rgba(255,255,255,0.96);
      border: 1px solid rgba(10,77,60,0.28);
      border-radius: 12px;
      padding: 10px 14px;
      font-size: 12px;
      color: #0F2620;
      text-align: center;
      box-shadow: 0 6px 18px rgba(0,0,0,0.16);
      display: none;
    }
    #offlineBanner button {
      margin-top: 6px;
      background: #0A4D3C;
      color: #fff;
      border: none;
      border-radius: 99px;
      padding: 5px 14px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    #popup {
      position: absolute;
      left: 50%;
      bottom: 26px;
      transform: translateX(-50%);
      z-index: 30;
      background: #FFFFFF;
      color: #0F2620;
      border: 1.5px solid #0A4D3C;
      border-radius: 14px;
      padding: 10px 14px;
      min-width: 210px;
      max-width: 84%;
      box-shadow: 0 8px 24px rgba(0,0,0,0.22);
      display: none;
    }
    #popupTitle { font-size: 13px; font-weight: 700; color: #0A4D3C; margin-bottom: 2px; }
    #popupSub { font-size: 11px; color: #475569; }
    #popupDist {
      display: inline-block;
      margin-top: 4px;
      padding: 2px 7px;
      background: #E6F4EE;
      color: #0A4D3C;
      border-radius: 99px;
      font-size: 10px;
      font-weight: 700;
    }
    #popupActions { display: flex; gap: 8px; margin-top: 8px; }
    #popupView {
      flex: 1;
      background: #0A4D3C;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    #popupClose {
      background: #F1F5F9;
      color: #0F2620;
      border: none;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="map">
    <div id="tiles"></div>
    <svg id="svgOverlay"></svg>
    <div id="markers"></div>

    <div class="zoom-stack">
      <button type="button" class="zoom-btn" onclick="changeZoom(1)" aria-label="Zoom in">+</button>
      <button type="button" class="zoom-btn" onclick="changeZoom(-1)" aria-label="Zoom out">&minus;</button>
    </div>

    <div class="top-right-stack">
      <button type="button" id="layerBtn" class="chip-btn" onclick="cycleLayer()">Map: Clean</button>
    </div>

    <div class="map-fab-stack" id="browseFabs">
      <button type="button" class="map-fab map-fab-light" onclick="locateUser()">&#9678; My GPS</button>
      <button type="button" class="map-fab" onclick="fitAll()">Fit All</button>
    </div>

    <div id="legendBar">
      <span class="lg-item"><span class="lg-dot" style="background:#1d4ed8"></span>District</span>
      <span class="lg-item"><span class="lg-dot" style="background:#047857"></span>Town</span>
      <span class="lg-item"><span class="lg-dot" style="background:#7c3aed"></span>Area</span>
      <span class="lg-item"><span class="lg-dot" style="background:#64748b"></span>Off</span>
    </div>
    <div id="statusBar">&copy; OpenStreetMap &bull; CARTO</div>

    <div id="offlineBanner">
      <div id="offlineMsg">Map tiles slow or offline. You can still tap to pin location.</div>
      <button type="button" onclick="retryTiles()">Retry Map</button>
    </div>

    <div id="popup">
      <div id="popupTitle"></div>
      <div id="popupSub"></div>
      <div id="popupDist"></div>
      <div id="popupActions">
        <button type="button" id="popupView">View Timings</button>
        <button type="button" id="popupClose" onclick="closePopup()">Close</button>
      </div>
    </div>
  </div>

  <script>
    (function() {
      var PROVIDERS = [
        {
          name: 'Clean',
          credit: '&copy; CARTO &bull; OpenStreetMap',
          url: function(z, x, y) {
            var subs = ['a', 'b', 'c', 'd'];
            return 'https://' + subs[(x + y) & 3] + '.basemaps.cartocdn.com/rastertiles/voyager/' + z + '/' + x + '/' + y + '.png';
          },
          maxZoom: 19
        },
        {
          name: 'OSM',
          credit: '&copy; OpenStreetMap contributors',
          url: function(z, x, y) {
            return 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png';
          },
          maxZoom: 19
        },
        {
          name: 'Street',
          credit: '&copy; Esri &bull; OpenStreetMap',
          url: function(z, x, y) {
            return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/' + z + '/' + y + '/' + x;
          },
          maxZoom: 18
        }
      ];

      var TILE = 256;
      var providerIdx = 0;
      var pickMode = $pickMode;
      var viewLat = $centerLat;
      var viewLng = $centerLng;
      var viewZoom = Math.max(3, Math.min(18, $zoom));
      var pinLat = $centerLat;
      var pinLng = $centerLng;
      var markersData = [];
      var areasData = [];
      var userLocData = null;
      var lastCenterVersion = -1;
      var hasAutoCenteredOnUser = false;
      var tileLoadOk = 0;
      var tileLoadFail = 0;
      var autoSwitched = {};
      var popupMasjid = null;
      var tileCache = {};

      var mapEl = document.getElementById('map');
      var tilesEl = document.getElementById('tiles');
      var svgEl = document.getElementById('svgOverlay');
      var markersEl = document.getElementById('markers');
      var statusBar = document.getElementById('statusBar');
      var legendBar = document.getElementById('legendBar');
      var layerBtn = document.getElementById('layerBtn');
      var offlineBanner = document.getElementById('offlineBanner');
      var popupEl = document.getElementById('popup');
      var browseFabs = document.getElementById('browseFabs');

      if (pickMode) {
        browseFabs.style.display = 'none';
      }

      function clampLat(lat) { return Math.max(-85.0511, Math.min(85.0511, lat)); }
      function wrapLng(lng) {
        var res = lng;
        while (res > 180) res -= 360;
        while (res < -180) res += 360;
        return res;
      }

      function latLngToWorld(lat, lng, z) {
        var scale = TILE * Math.pow(2, z);
        var x = ((lng + 180) / 360) * scale;
        var rad = clampLat(lat) * Math.PI / 180;
        var y = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * scale;
        return { x: x, y: y };
      }

      function worldToLatLng(wx, wy, z) {
        var scale = TILE * Math.pow(2, z);
        var lng = wrapLng((wx / scale) * 360 - 180);
        var n = Math.PI - (2 * Math.PI * wy) / scale;
        var lat = clampLat(180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))));
        return { lat: lat, lng: lng };
      }

      function latLngToScreen(lat, lng) {
        var w = mapEl.clientWidth || 320;
        var h = mapEl.clientHeight || 240;
        var c = latLngToWorld(viewLat, viewLng, viewZoom);
        var p = latLngToWorld(lat, lng, viewZoom);
        return { x: w / 2 + (p.x - c.x), y: h / 2 + (p.y - c.y) };
      }

      function screenToLatLng(sx, sy) {
        var w = mapEl.clientWidth || 320;
        var h = mapEl.clientHeight || 240;
        var c = latLngToWorld(viewLat, viewLng, viewZoom);
        return worldToLatLng(c.x + (sx - w / 2), c.y + (sy - h / 2), viewZoom);
      }

      function haversineKm(lat1, lon1, lat2, lon2) {
        var R = 6371;
        var dLat = (lat2 - lat1) * Math.PI / 180;
        var dLon = (lon2 - lon1) * Math.PI / 180;
        var a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      }

      function formatDist(km) {
        return km < 1 ? Math.round(km * 1000) + ' m away' : km.toFixed(1) + ' km away';
      }

      function pinSvg(color) {
        return '<svg width="30" height="38" viewBox="0 0 30 38" xmlns="http://www.w3.org/2000/svg">' +
               '<path d="M15 0C6.716 0 0 6.716 0 15c0 10.5 15 23 15 23s15-12.5 15-23C30 6.716 23.284 0 15 0z" fill="' + color + '" stroke="#FFFFFF" stroke-width="2"/>' +
               '<circle cx="15" cy="14" r="5.5" fill="#FFFFFF"/>' +
               '</svg>';
      }

      function renderTiles() {
        var w = mapEl.clientWidth || 320;
        var h = mapEl.clientHeight || 240;
        var prov = PROVIDERS[providerIdx];
        var maxTile = Math.pow(2, viewZoom);
        var centerW = latLngToWorld(viewLat, viewLng, viewZoom);
        var leftW = centerW.x - w / 2;
        var topW = centerW.y - h / 2;

        var startX = Math.floor(leftW / TILE);
        var endX = Math.floor((leftW + w) / TILE);
        var startY = Math.max(0, Math.floor(topW / TILE));
        var endY = Math.min(maxTile - 1, Math.floor((topW + h) / TILE));

        var needed = {};
        for (var ty = startY; ty <= endY; ty++) {
          for (var tx = startX; tx <= endX; tx++) {
            var wx = ((tx % maxTile) + maxTile) % maxTile;
            var key = providerIdx + '_' + viewZoom + '_' + wx + '_' + ty + '_' + tx;
            needed[key] = true;
            var img = tileCache[key];
            if (!img) {
              img = document.createElement('img');
              img.decoding = 'async';
              img.referrerPolicy = 'no-referrer';
              img.setAttribute('data-key', key);
              img.onload = (function(el) {
                return function() {
                  el.className = 'loaded';
                  tileLoadOk++;
                  offlineBanner.style.display = 'none';
                  if (window.AndroidMap && tileLoadOk === 1) {
                    window.AndroidMap.onMapReady();
                  }
                };
              })(img);
              img.onerror = (function(el, pIdx) {
                return function() {
                  if (pIdx !== providerIdx) return;
                  tileLoadFail++;
                  if (tileLoadOk === 0 && tileLoadFail >= 3) {
                    if (!autoSwitched[pIdx]) {
                      autoSwitched[pIdx] = true;
                      if (pIdx + 1 < PROVIDERS.length) {
                        providerIdx = pIdx + 1;
                        layerBtn.textContent = 'Map: ' + PROVIDERS[providerIdx].name;
                        statusBar.innerHTML = PROVIDERS[providerIdx].credit;
                        tileLoadFail = 0;
                        clearTiles();
                        renderTiles();
                        return;
                      }
                    }
                    offlineBanner.style.display = 'block';
                  }
                };
              })(img, providerIdx);
              img.src = prov.url(viewZoom, wx, ty);
              tileCache[key] = img;
              tilesEl.appendChild(img);
            }
            img.style.left = Math.round(tx * TILE - leftW) + 'px';
            img.style.top = Math.round(ty * TILE - topW) + 'px';
          }
        }

        // Prune off-screen tiles to keep WebView memory light
        var keys = Object.keys(tileCache);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (!needed[k]) {
            var old = tileCache[k];
            if (old && old.parentNode) old.parentNode.removeChild(old);
            delete tileCache[k];
          }
        }

        layerBtn.textContent = 'Map: ' + prov.name;
        statusBar.innerHTML = prov.credit;
      }

      function clearTiles() {
        tilesEl.innerHTML = '';
        tileCache = {};
      }

      function getBoundaryStyle(a) {
        if (a && a.active === false) {
          return { stroke: '#64748b', fill: 'rgba(100,116,139,0.12)', dashed: true };
        }
        var t = (a && a.boundaryType) ? a.boundaryType : 'area';
        if (t === 'district') {
          return { stroke: '#1d4ed8', fill: 'rgba(29,78,216,0.12)', dashed: false };
        }
        if (t === 'town') {
          return { stroke: '#047857', fill: 'rgba(4,120,87,0.14)', dashed: false };
        }
        return { stroke: '#7c3aed', fill: 'rgba(124,58,237,0.14)', dashed: false };
      }

      function renderAreas() {
        svgEl.innerHTML = '';
        if (!areasData || !areasData.length) {
          if (legendBar) legendBar.style.display = 'none';
          return;
        }
        var w = mapEl.clientWidth || 320;
        var h = mapEl.clientHeight || 240;
        svgEl.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        var drawnAny = false;

        function addRing(ring, style) {
          if (!ring || ring.length < 3) return;
          var pts = [];
          for (var i = 0; i < ring.length; i++) {
            var sc = latLngToScreen(ring[i][1], ring[i][0]);
            pts.push(sc.x.toFixed(1) + ',' + sc.y.toFixed(1));
          }
          var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
          poly.setAttribute('points', pts.join(' '));
          poly.setAttribute('fill', style.fill);
          poly.setAttribute('stroke', style.stroke);
          poly.setAttribute('stroke-width', '2');
          if (style.dashed) poly.setAttribute('stroke-dasharray', '6,4');
          svgEl.appendChild(poly);
          drawnAny = true;
        }

        for (var aIdx = 0; aIdx < areasData.length; aIdx++) {
          var a = areasData[aIdx];
          var style = getBoundaryStyle(a);
          var drawn = false;
          if (a.boundaryGeoJson) {
            try {
              var parsed = JSON.parse(a.boundaryGeoJson);
              if (parsed.type === 'Polygon' && parsed.coordinates && parsed.coordinates[0]) {
                addRing(parsed.coordinates[0], style);
                drawn = true;
              } else if (parsed.type === 'MultiPolygon' && parsed.coordinates) {
                for (var p = 0; p < parsed.coordinates.length; p++) {
                  if (parsed.coordinates[p][0]) addRing(parsed.coordinates[p][0], style);
                }
                drawn = true;
              }
            } catch (e) {}
          }
          if (!drawn && a.bounds) {
            var sw = latLngToScreen(a.bounds.south, a.bounds.west);
            var ne = latLngToScreen(a.bounds.north, a.bounds.east);
            var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', Math.min(sw.x, ne.x));
            rect.setAttribute('y', Math.min(sw.y, ne.y));
            rect.setAttribute('width', Math.abs(ne.x - sw.x));
            rect.setAttribute('height', Math.abs(sw.y - ne.y));
            rect.setAttribute('fill', style.fill);
            rect.setAttribute('stroke', style.stroke);
            rect.setAttribute('stroke-width', '2');
            rect.setAttribute('stroke-dasharray', '6,4');
            svgEl.appendChild(rect);
            drawnAny = true;
          }
        }

        if (legendBar) {
          legendBar.style.display = drawnAny ? 'inline-flex' : 'none';
        }
      }

      function renderMarkers() {
        markersEl.innerHTML = '';
        if (pickMode) {
          var sp = latLngToScreen(pinLat, pinLng);
          var el = document.createElement('div');
          el.className = 'pin-marker';
          el.style.left = sp.x + 'px';
          el.style.top = sp.y + 'px';
          el.style.zIndex = 8;
          el.innerHTML = pinSvg('#C81E1E');
          markersEl.appendChild(el);
        } else {
          for (var i = 0; i < markersData.length; i++) {
            (function(m) {
              var mp = latLngToScreen(m.lat, m.lng);
              var el = document.createElement('div');
              el.className = 'pin-marker';
              el.style.left = mp.x + 'px';
              el.style.top = mp.y + 'px';
              el.style.zIndex = 5;
              el.innerHTML = pinSvg('#0A4D3C');
              el.onclick = function(ev) {
                ev.stopPropagation();
                openPopup(m);
              };
              markersEl.appendChild(el);
            })(markersData[i]);
          }
        }

        if (userLocData) {
          var up = latLngToScreen(userLocData.lat, userLocData.lng);
          var dot = document.createElement('div');
          dot.className = 'user-dot';
          dot.style.left = up.x + 'px';
          dot.style.top = up.y + 'px';
          markersEl.appendChild(dot);
        }
      }

      function render() {
        renderTiles();
        renderAreas();
        renderMarkers();
      }

      function openPopup(m) {
        popupMasjid = m;
        document.getElementById('popupTitle').textContent = m.name || 'Masjid';
        document.getElementById('popupSub').textContent = m.area || '';
        var distEl = document.getElementById('popupDist');
        if (userLocData) {
          distEl.style.display = 'inline-block';
          distEl.textContent = formatDist(haversineKm(userLocData.lat, userLocData.lng, m.lat, m.lng));
        } else {
          distEl.style.display = 'none';
        }
        popupEl.style.display = 'block';
      }

      window.closePopup = function() {
        popupEl.style.display = 'none';
        popupMasjid = null;
      };

      document.getElementById('popupView').onclick = function() {
        if (popupMasjid && window.AndroidMap) {
          window.AndroidMap.onSelectMasjid(popupMasjid.id);
        }
      };

      window.changeZoom = function(delta) {
        var maxZ = PROVIDERS[providerIdx].maxZoom || 18;
        var next = Math.max(3, Math.min(maxZ, viewZoom + delta));
        if (next !== viewZoom) {
          viewZoom = next;
          clearTiles();
          render();
        }
      };

      window.cycleLayer = function() {
        providerIdx = (providerIdx + 1) % PROVIDERS.length;
        autoSwitched = {};
        tileLoadOk = 0;
        tileLoadFail = 0;
        offlineBanner.style.display = 'none';
        clearTiles();
        render();
      };

      window.retryTiles = function() {
        autoSwitched = {};
        tileLoadOk = 0;
        tileLoadFail = 0;
        offlineBanner.style.display = 'none';
        clearTiles();
        render();
      };

      window.locateUser = function() {
        if (userLocData) {
          viewLat = userLocData.lat;
          viewLng = userLocData.lng;
          viewZoom = Math.max(viewZoom, 15);
          clearTiles();
          render();
        }
        if (window.AndroidMap) window.AndroidMap.onLocateClick();
      };

      window.fitAll = function() {
        var pts = [];
        for (var i = 0; i < markersData.length; i++) {
          pts.push([markersData[i].lat, markersData[i].lng]);
        }
        if (userLocData) pts.push([userLocData.lat, userLocData.lng]);
        if (!pts.length) return;
        var minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
        for (var j = 0; j < pts.length; j++) {
          minLat = Math.min(minLat, pts[j][0]);
          maxLat = Math.max(maxLat, pts[j][0]);
          minLng = Math.min(minLng, pts[j][1]);
          maxLng = Math.max(maxLng, pts[j][1]);
        }
        viewLat = (minLat + maxLat) / 2;
        viewLng = (minLng + maxLng) / 2;
        var span = Math.max(maxLat - minLat, maxLng - minLng);
        if (span < 0.005) viewZoom = 16;
        else if (span < 0.02) viewZoom = 14;
        else if (span < 0.08) viewZoom = 12;
        else if (span < 0.25) viewZoom = 11;
        else viewZoom = 9;
        clearTiles();
        render();
      };

      window.updateState = function(cLat, cLng, zoomLvl, markers, userLoc, cVersion, areas) {
        markersData = Array.isArray(markers) ? markers : [];
        areasData = Array.isArray(areas) ? areas : [];
        userLocData = userLoc || null;

        if (pickMode) {
          pinLat = cLat;
          pinLng = cLng;
          if (cVersion !== lastCenterVersion) {
            lastCenterVersion = cVersion;
            viewLat = cLat;
            viewLng = cLng;
            viewZoom = Math.max(zoomLvl || 15, 14);
            clearTiles();
          }
        } else {
          if (cVersion !== lastCenterVersion) {
            lastCenterVersion = cVersion;
            if (cVersion > 0) {
              viewLat = cLat;
              viewLng = cLng;
              viewZoom = zoomLvl || 13;
              clearTiles();
            }
          }
          if (userLocData && !hasAutoCenteredOnUser) {
            hasAutoCenteredOnUser = true;
            viewLat = userLocData.lat;
            viewLng = userLocData.lng;
            viewZoom = Math.max(zoomLvl || 13, 13);
            clearTiles();
          }
        }
        render();
      };

      // Pan + Tap + Pinch-to-Zoom touch handling
      var dragging = false;
      var movedDist = 0;
      var startX = 0, startY = 0;
      var startWorld = null;
      var pinchDist = 0;

      function isControl(target) {
        return target && target.closest && (
          target.closest('button') ||
          target.closest('#popup') ||
          target.closest('#offlineBanner')
        );
      }

      mapEl.addEventListener('touchstart', function(e) {
        if (isControl(e.target)) return;
        if (e.touches.length === 2) {
          dragging = false;
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchDist = Math.sqrt(dx * dx + dy * dy);
        } else if (e.touches.length === 1) {
          dragging = true;
          movedDist = 0;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startWorld = latLngToWorld(viewLat, viewLng, viewZoom);
        }
      }, { passive: true });

      mapEl.addEventListener('touchmove', function(e) {
        if (e.touches.length === 2 && pinchDist > 0) {
          var dx = e.touches[0].clientX - e.touches[1].clientX;
          var dy = e.touches[0].clientY - e.touches[1].clientY;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d > pinchDist * 1.28) {
            pinchDist = d;
            window.changeZoom(1);
          } else if (d < pinchDist * 0.76) {
            pinchDist = d;
            window.changeZoom(-1);
          }
          return;
        }
        if (!dragging || e.touches.length !== 1 || !startWorld) return;
        var mx = e.touches[0].clientX - startX;
        var my = e.touches[0].clientY - startY;
        movedDist = Math.max(movedDist, Math.sqrt(mx * mx + my * my));
        if (movedDist > 4) {
          var next = worldToLatLng(startWorld.x - mx, startWorld.y - my, viewZoom);
          viewLat = next.lat;
          viewLng = next.lng;
          render();
        }
      }, { passive: true });

      mapEl.addEventListener('touchend', function(e) {
        if (e.touches.length < 2) pinchDist = 0;
        if (!dragging) return;
        dragging = false;
        if (movedDist < 8 && pickMode && e.changedTouches && e.changedTouches.length === 1) {
          var rect = mapEl.getBoundingClientRect();
          var picked = screenToLatLng(
            e.changedTouches[0].clientX - rect.left,
            e.changedTouches[0].clientY - rect.top
          );
          pinLat = picked.lat;
          pinLng = picked.lng;
          renderMarkers();
          if (window.AndroidMap) window.AndroidMap.onPick(picked.lat, picked.lng);
        }
      });

      // Mouse support for emulator / desktop / tablets
      mapEl.addEventListener('mousedown', function(e) {
        if (isControl(e.target)) return;
        dragging = true;
        movedDist = 0;
        startX = e.clientX;
        startY = e.clientY;
        startWorld = latLngToWorld(viewLat, viewLng, viewZoom);
      });
      window.addEventListener('mousemove', function(e) {
        if (!dragging || !startWorld) return;
        var mx = e.clientX - startX;
        var my = e.clientY - startY;
        movedDist = Math.max(movedDist, Math.sqrt(mx * mx + my * my));
        if (movedDist > 4) {
          var next = worldToLatLng(startWorld.x - mx, startWorld.y - my, viewZoom);
          viewLat = next.lat;
          viewLng = next.lng;
          render();
        }
      });
      window.addEventListener('mouseup', function(e) {
        if (!dragging) return;
        dragging = false;
        if (movedDist < 8 && pickMode) {
          var rect = mapEl.getBoundingClientRect();
          var picked = screenToLatLng(e.clientX - rect.left, e.clientY - rect.top);
          pinLat = picked.lat;
          pinLng = picked.lng;
          renderMarkers();
          if (window.AndroidMap) window.AndroidMap.onPick(picked.lat, picked.lng);
        }
      });

      window.addEventListener('resize', render);

      // Initial state
      window.updateState($centerLat, $centerLng, $zoom, $markersJson, $userCoordsJson, $centerVersion, $areasJson);
      setTimeout(render, 200);
      setTimeout(render, 600);
    })();
  </script>
</body>
</html>
""".trimIndent()
}
