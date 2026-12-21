import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  projectFlightPosition,
  buildArcPoints,
  altitudeColor,
  drawPlaneGlyph,
  formatAltitude,
} from '../utils/flightMotion.js';

const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    urls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
  },
  atlas: {
    label: 'Atlas',
    urls: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    urls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '&copy; Esri World Imagery',
  },
};

export default function MapRadar2D({
  flights = [],
  selectedFlight = null,
  selectedRoute = null,
  followSelected = false,
  mapStyle = 'dark',
  showLabels = true,
  focusTarget = null,
  onSelectFlight,
  onViewportChange,
}) {
  const containerRef = useRef(null);
  const mapElRef = useRef(null);
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const tileGroupRef = useRef(null);
  const routeLayerRef = useRef(null);

  const flightsRef = useRef(flights);
  const selectedRef = useRef(selectedFlight);
  const followRef = useRef(followSelected);
  const showLabelsRef = useRef(showLabels);
  const screenPointsRef = useRef([]);

  const [hovered, setHovered] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  useEffect(() => { flightsRef.current = flights; }, [flights]);
  useEffect(() => { selectedRef.current = selectedFlight; }, [selectedFlight]);
  useEffect(() => { followRef.current = followSelected; }, [followSelected]);
  useEffect(() => { showLabelsRef.current = showLabels; }, [showLabels]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [26, 8],
      zoom: 2,
      minZoom: 2,
      maxZoom: 13,
      zoomControl: false,
      worldCopyJump: true,
      preferCanvas: true,
    });
    mapRef.current = map;

    map.on('moveend zoomend', () => {
      if (!onViewportChange) return;
      const c = map.getCenter();
      const b = map.getBounds();
      onViewportChange({
        lat: c.lat,
        lon: c.lng,
        radiusNm: 250,
        lamin: Math.max(-85, b.getSouth()),
        lomin: Math.max(-180, b.getWest()),
        lamax: Math.min(85, b.getNorth()),
        lomax: Math.min(180, b.getEast()),
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layers when mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileGroupRef.current) {
      map.removeLayer(tileGroupRef.current);
      tileGroupRef.current = null;
    }
    const cfg = TILE_LAYERS[mapStyle] || TILE_LAYERS.dark;
    const group = L.layerGroup(
      cfg.urls.map((u) => L.tileLayer(u, { attribution: cfg.attribution, maxZoom: 18 })),
    );
    group.addTo(map);
    tileGroupRef.current = group;
  }, [mapStyle]);

  // Jump to quick-region button
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lon], focusTarget.zoom || 4, { duration: 1.0 });
  }, [focusTarget]);

  // Draw selected flight great-circle route arc on Leaflet
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }
    if (!selectedRoute?.origin || !selectedRoute?.dest) return;
    const pts = buildArcPoints(selectedRoute.origin, selectedRoute.dest, 60);
    const group = L.layerGroup([
      L.polyline(pts, {
        color: '#38bdf8',
        weight: 2.2,
        opacity: 0.85,
        dashArray: '6, 6',
      }),
      L.circleMarker([selectedRoute.origin.lat, selectedRoute.origin.lon], {
        radius: 5,
        color: '#34d399',
        fillColor: '#34d399',
        fillOpacity: 1,
      }).bindTooltip(`${selectedRoute.origin.iata} · ${selectedRoute.origin.city}`, { direction: 'top' }),
      L.circleMarker([selectedRoute.dest.lat, selectedRoute.dest.lon], {
        radius: 5,
        color: '#f59e0b',
        fillColor: '#f59e0b',
        fillOpacity: 1,
      }).bindTooltip(`${selectedRoute.dest.iata} · ${selectedRoute.dest.city}`, { direction: 'top' }),
    ]);
    group.addTo(map);
    routeLayerRef.current = group;
  }, [selectedRoute]);

  // High-FPS animated canvas overlay for continuous plane movement
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    let animId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = () => {
      const map = mapRef.current;
      const w = container.clientWidth;
      const h = container.clientHeight;
      ctx.clearRect(0, 0, w, h);

      if (map) {
        const nowMs = Date.now();
        const zoom = map.getZoom();
        const list = flightsRef.current;
        const sel = selectedRef.current;
        const selId = sel?.icao24;

        if (followRef.current && sel) {
          const p = projectFlightPosition(sel, nowMs);
          map.panTo([p.lat, p.lon], { animate: false });
        }

        const visible = [];
        const placedLabels = [];
        const size = zoom >= 7 ? 8.5 : zoom >= 5 ? 7 : 5.5;

        for (let i = 0; i < list.length; i++) {
          const f = list[i];
          const pos = projectFlightPosition(f, nowMs);
          const pt = map.latLngToContainerPoint([pos.lat, pos.lon]);
          if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;

          const isSel = selId && f.icao24 === selId;
          const color = altitudeColor(f.altitudeFt, f.isMilitary, isSel);

          if (!f.onGround) {
            const rad = (((f.heading || 0) - 90) * Math.PI) / 180;
            const tailLen = isSel ? 26 : Math.min(18, 6 + zoom * 1.4);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(pt.x - Math.cos(rad) * tailLen, pt.y - Math.sin(rad) * tailLen);
            ctx.strokeStyle = isSel ? 'rgba(255,255,255,0.7)' : `${color}48`;
            ctx.lineWidth = isSel ? 2 : 1.1;
            ctx.stroke();
          }

          drawPlaneGlyph(ctx, pt.x, pt.y, f.heading || 0, isSel ? size + 3 : size, color, isSel);

          if (isSel) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          visible.push({ x: pt.x, y: pt.y, flight: f });

          if (showLabelsRef.current && (isSel || zoom >= 4 || i % 3 === 0)) {
            const lx = pt.x + size + 6;
            const ly = pt.y + 3;
            const collides =
              !isSel &&
              placedLabels.some((b) => Math.abs(b.x - lx) < 58 && Math.abs(b.y - ly) < 15);
            if (!collides && (isSel || placedLabels.length < (zoom >= 6 ? 120 : 55))) {
              placedLabels.push({ x: lx, y: ly });
              const text = f.flightNumber || f.callsign;
              ctx.font = isSel
                ? '700 10.5px "JetBrains Mono", monospace'
                : '600 9.5px "JetBrains Mono", monospace';
              const tw = ctx.measureText(text).width;
              ctx.fillStyle = isSel ? 'rgba(15, 23, 42, 0.94)' : 'rgba(5, 10, 20, 0.72)';
              ctx.fillRect(lx - 2, ly - 9, tw + 5, 12);
              ctx.fillStyle = isSel ? '#fff' : '#e2e8f0';
              ctx.fillText(text, lx + 1, ly);
            }
          }
        }
        screenPointsRef.current = visible;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const hitTest = (clientX, clientY) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null;
    let bestD = 16;
    for (const pt of screenPointsRef.current) {
      const d = Math.hypot(pt.x - mx, pt.y - my);
      if (d < bestD) {
        bestD = d;
        best = pt.flight;
      }
    }
    return { flight: best, mx, my };
  };

  const handleMouseMove = (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit?.flight) {
      setHovered(hit.flight);
      setCursorPos({ x: hit.mx, y: hit.my });
      if (mapElRef.current) mapElRef.current.style.cursor = 'pointer';
    } else {
      setHovered(null);
      if (mapElRef.current) mapElRef.current.style.cursor = '';
    }
  };

  const handleClick = (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit?.flight && onSelectFlight) {
      onSelectFlight(hit.flight);
    }
  };

  return (
    <div
      ref={containerRef}
      className="radar-canvas-wrap"
      onMouseMove={handleMouseMove}
      onClick={handleClick}
      onMouseLeave={() => setHovered(null)}
    >
      <div ref={mapElRef} className="leaflet-map-host" />
      <canvas ref={canvasRef} className="leaflet-flight-overlay" />
      {hovered && (
        <div
          className="radar-tooltip"
          style={{
            left: Math.min(cursorPos.x + 14, (containerRef.current?.clientWidth || 600) - 220),
            top: Math.max(12, cursorPos.y - 12),
          }}
        >
          <div className="radar-tooltip-top">
            <span className="mono bold">{hovered.flightNumber || hovered.callsign}</span>
            <span>{hovered.flag} {hovered.airlineName}</span>
          </div>
          <div className="radar-tooltip-meta mono">
            <span>{formatAltitude(hovered.altitudeFt)}</span>
            <span>{hovered.speedKts} kts</span>
            <span>{hovered.heading}°</span>
          </div>
          {hovered.origin && hovered.dest && (
            <div className="radar-tooltip-route mono">
              {hovered.origin.iata} → {hovered.dest.iata} · {hovered.delayStatus}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
