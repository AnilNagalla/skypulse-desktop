import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  projectFlightPosition,
  buildArcPoints,
  altitudeColor,
  drawPlaneGlyph,
  drawShipGlyph,
  drawTrainGlyph,
  formatAltitude,
} from '../utils/flightMotion.js';

import { MAJOR_CITIES } from '../data/citiesDb.js';
import { resolveFlightArc } from '../utils/flightTracks.js';
import { buildNightPolygonLatLngs } from '../utils/solarTerminator.js';

const TILE_LAYERS = {
  dark: {
    label: 'Dark',
    urls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    ],
    maxNativeZoom: 16,
    attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
  },
  atlas: {
    label: 'Regular',
    urls: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    maxNativeZoom: 18,
    attribution: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    urls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    maxNativeZoom: 18,
    attribution: '&copy; Esri World Imagery',
  },
};

export default function MapRadar2D({
  flights = [],
  vessels = [],
  shippingLanes = [],
  railCorridors = [],
  trains = [],
  layers = { flights: true, vessels: false, rail: false, weather: false, alerts: false, space: false },
  weatherMeta = null,
  satellites = [],
  showCities = true,
  showFlags = false,
  showFlightTracks = false,
  showDayNight = false,
  resolvedRoutes = {},
  selectedFlight = null,
  selectedEntity = null,
  selectedCity = null,
  selectedRoute = null,
  followSelected = false,
  mapStyle = 'dark',
  showLabels = true,
  focusTarget = null,
  onSelectFlight,
  onSelectEntity,
  onSelectCity,
  onViewportChange,
}) {
  const containerRef = useRef(null);
  const mapElRef = useRef(null);
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const tileGroupRef = useRef(null);
  const routeLayerRef = useRef(null);
  const infraLayerRef = useRef(null);
  const weatherLayerRef = useRef(null);
  const nightLayerRef = useRef(null);

  const stateRef = useRef({ flights, vessels, trains, satellites, layers, showCities, showFlags, showFlightTracks, resolvedRoutes, selectedFlight, selectedEntity, selectedCity, followSelected, showLabels });
  const hitTargetsRef = useRef([]);

  const [hovered, setHovered] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    stateRef.current = { flights, vessels, trains, satellites, layers, showCities, showFlags, showFlightTracks, resolvedRoutes, selectedFlight, selectedEntity, selectedCity, followSelected, showLabels };
  }, [flights, vessels, trains, satellites, layers, showCities, showFlags, showFlightTracks, resolvedRoutes, selectedFlight, selectedEntity, selectedCity, followSelected, showLabels]);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [26, 12],
      zoom: 2,
      minZoom: 2,
      maxZoom: 22,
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

    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileGroupRef.current) map.removeLayer(tileGroupRef.current);
    const cfg = TILE_LAYERS[mapStyle] || TILE_LAYERS.dark;
    const group = L.layerGroup(
      cfg.urls.map((u) =>
        L.tileLayer(u, {
          attribution: cfg.attribution,
          maxNativeZoom: cfg.maxNativeZoom || 18,
          maxZoom: 22,
        }),
      ),
    );
    group.addTo(map);
    tileGroupRef.current = group;
  }, [mapStyle]);

  // Draw shipping lanes and global rail corridors on Leaflet
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (infraLayerRef.current) {
      map.removeLayer(infraLayerRef.current);
      infraLayerRef.current = null;
    }
    const items = [];
    if (layers.vessels) {
      for (const lane of shippingLanes) {
        items.push(L.polyline(lane.waypoints, { color: '#2dd4bf', weight: 1.4, opacity: 0.35, dashArray: '4, 6' }));
      }
    }
    if (layers.rail) {
      // Free OpenRailwayMap real-world rail, high-speed, underground & metro infrastructure overlay
      items.push(
        L.tileLayer('https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenRailwayMap / OpenStreetMap contributors',
          maxNativeZoom: 19,
          maxZoom: 22,
          opacity: 0.9,
          zIndex: 350,
        }),
      );
      for (const cor of railCorridors) {
        items.push(
          L.polyline(cor.waypoints, {
            color: cor.color || '#f59e0b',
            weight: /metro|underground|local/i.test(cor.category || '') ? 3.2 : 2.6,
            opacity: 0.92,
          }),
        );
      }
    }
    if (items.length > 0) {
      const grp = L.layerGroup(items);
      grp.addTo(map);
      infraLayerRef.current = grp;
    }
  }, [layers.vessels, layers.rail, shippingLanes, railCorridors]);

  // Live RainViewer (global 512px high-res) + IEM NEXRAD (high-res US zoomed) radar overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (weatherLayerRef.current) {
      map.removeLayer(weatherLayerRef.current);
      weatherLayerRef.current = null;
    }
    if (layers.weather && weatherMeta?.tileUrl) {
      const items = [
        L.tileLayer(weatherMeta.tileUrl, {
          attribution: '&copy; RainViewer',
          opacity: 0.56,
          maxNativeZoom: 7,
          maxZoom: 22,
          zIndex: 360,
        }),
      ];
      if (weatherMeta.nexradUrl) {
        items.push(
          L.tileLayer(weatherMeta.nexradUrl, {
            attribution: '&copy; Iowa State Mesonet NEXRAD',
            opacity: 0.62,
            minZoom: 7,
            maxNativeZoom: 12,
            maxZoom: 22,
            zIndex: 365,
          }),
        );
      }
      const grp = L.layerGroup(items);
      grp.addTo(map);
      weatherLayerRef.current = grp;
    }
  }, [layers.weather, weatherMeta]);

  // Real-time Day / Night solar terminator polygon (governed by Day / Night checkbox)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (nightLayerRef.current) {
      map.removeLayer(nightLayerRef.current);
      nightLayerRef.current = null;
    }
    if (!showDayNight) return;
    const drawNight = () => {
      if (nightLayerRef.current) map.removeLayer(nightLayerRef.current);
      const pts = buildNightPolygonLatLngs(new Date(), 72);
      const poly = L.polygon(pts, {
        color: 'rgba(148, 163, 184, 0.3)',
        weight: 1,
        fillColor: '#020617',
        fillOpacity: 0.42,
        interactive: false,
      });
      poly.addTo(map);
      nightLayerRef.current = poly;
    };
    drawNight();
    const t = setInterval(drawNight, 60_000);
    return () => clearInterval(t);
  }, [showDayNight]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lon], focusTarget.zoom || 4, { duration: 1.0 });
  }, [focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }
    if (!layers.flights) return;
    const hasTrack = Array.isArray(selectedRoute?.trackPoints) && selectedRoute.trackPoints.length >= 2;
    const hasEndpoints = selectedRoute?.origin?.lat != null && selectedRoute?.dest?.lat != null;
    if (!hasTrack && !hasEndpoints) return;

    const fallbackArc = (!selectedRoute?.origin?.lat || !selectedRoute?.dest?.lat) && selectedFlight
      ? resolveFlightArc(selectedFlight, resolvedRoutes)
      : null;
    const effOrigin = selectedRoute?.origin?.lat != null ? selectedRoute.origin : fallbackArc?.origin || null;
    const effDest = selectedRoute?.dest?.lat != null ? selectedRoute.dest : fallbackArc?.dest || null;

    const layersList = [];
    if (hasTrack) {
      const traceLatLngs = selectedRoute.trackPoints.map((p) => [p[0], p[1]]);
      layersList.push(L.polyline(traceLatLngs, { color: '#22c55e', weight: 2.8, opacity: 0.9 }));

      // Dotted green lead-in from origin airport to start of recorded trace
      if (effOrigin?.lat != null) {
        layersList.push(
          L.polyline(buildArcPoints(effOrigin, { lat: traceLatLngs[0][0], lon: traceLatLngs[0][1] }, 24), {
            color: '#22c55e',
            weight: 1.8,
            opacity: 0.55,
            dashArray: '3, 6',
          }),
        );
        layersList.push(L.circleMarker([effOrigin.lat, effOrigin.lon], { radius: 5, color: '#34d399', fillColor: '#34d399', fillOpacity: 1 }));
      }
      // Dotted green forward trajectory from live aircraft position to destination airport
      if (effDest?.lat != null) {
        const lastPt = traceLatLngs[traceLatLngs.length - 1];
        layersList.push(
          L.polyline(buildArcPoints({ lat: lastPt[0], lon: lastPt[1] }, effDest, 32), {
            color: '#22c55e',
            weight: 2.2,
            opacity: 0.72,
            dashArray: '3, 6',
          }),
        );
        layersList.push(L.circleMarker([effDest.lat, effDest.lon], { radius: 5, color: '#4ade80', fillColor: '#22c55e', fillOpacity: 1 }));
      }
    } else if (hasEndpoints) {
      const pts = buildArcPoints(selectedRoute.origin, selectedRoute.dest, 60);
      layersList.push(L.polyline(pts, { color: '#22c55e', weight: 2.2, opacity: 0.72, dashArray: '3, 6' }));
      layersList.push(L.circleMarker([selectedRoute.origin.lat, selectedRoute.origin.lon], { radius: 5, color: '#34d399', fillColor: '#34d399', fillOpacity: 1 }));
      layersList.push(L.circleMarker([selectedRoute.dest.lat, selectedRoute.dest.lon], { radius: 5, color: '#4ade80', fillColor: '#22c55e', fillOpacity: 1 }));
    }

    const group = L.layerGroup(layersList);
    group.addTo(map);
    routeLayerRef.current = group;
  }, [selectedRoute, selectedFlight, resolvedRoutes, layers.flights]);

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
        const st = stateRef.current;
        const nowMs = Date.now();
        const zoom = map.getZoom();

        if (st.followSelected && st.selectedFlight) {
          const p = projectFlightPosition(st.selectedFlight, nowMs);
          map.panTo([p.lat, p.lon], { animate: false });
        }

        const hitTargets = [];
        const placedLabels = [];
        const size = zoom >= 7 ? 8.5 : zoom >= 5 ? 7 : 5.5;

        // Major Cities (appear and become interactive when zoomed into the map!)
        if (st.showCities && zoom >= 4) {
          for (const city of MAJOR_CITIES) {
            const pt = map.latLngToContainerPoint([city.lat, city.lon]);
            if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
            const isSel = st.selectedCity?.id === city.id;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isSel ? 7 : zoom >= 6 ? 5.2 : 4, 0, Math.PI * 2);
            ctx.fillStyle = isSel ? '#ffffff' : '#38bdf8';
            ctx.fill();
            ctx.lineWidth = isSel ? 2.2 : 1.4;
            ctx.strokeStyle = isSel ? '#38bdf8' : 'rgba(5,10,20,0.92)';
            ctx.stroke();

            hitTargets.push({ x: pt.x, y: pt.y, kind: 'city', item: city });

            if (isSel || zoom >= 4) {
              const lx = pt.x + 8;
              const ly = pt.y + 3;
              if (isSel || !placedLabels.some((b) => Math.abs(b.x - lx) < 62 && Math.abs(b.y - ly) < 15)) {
                placedLabels.push({ x: lx, y: ly });
                ctx.font = isSel ? '700 11px "Inter", sans-serif' : '600 10px "Inter", sans-serif';
                const text = `${city.name}`;
                const tw = ctx.measureText(text).width;
                ctx.fillStyle = isSel ? 'rgba(14, 116, 144, 0.94)' : 'rgba(5, 10, 20, 0.78)';
                ctx.fillRect(lx - 2, ly - 9, tw + 6, 13);
                ctx.fillStyle = isSel ? '#ffffff' : '#bae6fd';
                ctx.fillText(text, lx + 1, ly + 1);
              }
            }
          }
        }

        // Vessels & Navy
        if (st.layers.vessels) {
          for (const v of st.vessels) {
            const pt = map.latLngToContainerPoint([v.lat, v.lon]);
            if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
            const isSel = st.selectedEntity?.kind === 'vessel' && st.selectedEntity?.id === v.id;
            const sz = isSel ? 9 : v.isNavy ? 7 : 5.6;
            drawShipGlyph(ctx, pt.x, pt.y, v.heading, sz, isSel ? '#fff' : v.color, v.isNavy, isSel);
            hitTargets.push({ x: pt.x, y: pt.y, kind: 'vessel', item: v });
            if (st.showLabels && (isSel || v.isNavy || zoom >= 4)) {
              const lx = pt.x + sz + 5;
              const ly = pt.y + 3;
              if (isSel || !placedLabels.some((b) => Math.abs(b.x - lx) < 74 && Math.abs(b.y - ly) < 14)) {
                placedLabels.push({ x: lx, y: ly });
                ctx.font = '600 9px "JetBrains Mono", monospace';
                const text = v.name.slice(0, 16);
                const tw = ctx.measureText(text).width;
                ctx.fillStyle = v.isNavy ? 'rgba(88, 28, 135, 0.82)' : 'rgba(6, 20, 30, 0.78)';
                ctx.fillRect(lx - 2, ly - 8.5, tw + 4, 11);
                ctx.fillStyle = isSel ? '#fff' : v.isNavy ? '#e9d5ff' : '#99f6e4';
                ctx.fillText(text, lx, ly);
              }
            }
          }
        }

        // Rail Trains
        if (st.layers.rail) {
          for (const tr of st.trains) {
            const pt = map.latLngToContainerPoint([tr.lat, tr.lon]);
            if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
            const isSel = st.selectedEntity?.kind === 'rail' && st.selectedEntity?.id === tr.id;
            const sz = isSel ? 8 : Math.max(5, Math.min(7, size));
            drawTrainGlyph(ctx, pt.x, pt.y, sz, isSel ? '#fff' : tr.color, isSel);
            hitTargets.push({ x: pt.x, y: pt.y, kind: 'rail', item: tr });
            if (st.showLabels && (isSel || zoom >= 3)) {
              const lx = pt.x + sz + 5;
              const ly = pt.y + 3;
              if (isSel || !placedLabels.some((b) => Math.abs(b.x - lx) < 74 && Math.abs(b.y - ly) < 14)) {
                placedLabels.push({ x: lx, y: ly });
                ctx.font = '600 9px "JetBrains Mono", monospace';
                const text = tr.trainNumber.slice(0, 16);
                const tw = ctx.measureText(text).width;
                ctx.fillStyle = 'rgba(20, 16, 8, 0.82)';
                ctx.fillRect(lx - 2, ly - 8.5, tw + 4, 11);
                ctx.fillStyle = isSel ? '#fff' : '#fde68a';
                ctx.fillText(text, lx, ly);
              }
            }
          }
        }

        // Flight Tracks: prefer ACTUAL recorded flight path coordinates (f.trail / trackPoints)
        // in translucent red (50% opacity); fall back to arc only if < 2 breadcrumbs exist yet.
        if (st.layers.flights && (st.showFlightTracks || st.selectedFlight)) {
          ctx.save();
          let drawnTracks = 0;
          const MAX_BG_TRACKS = 220;
          const selId = st.selectedFlight?.icao24;

          for (let i = 0; i < st.flights.length; i++) {
            const f = st.flights[i];
            const isSel = Boolean(selId && f.icao24 === selId);
            if (!isSel && !st.showFlightTracks) continue;
            if (!isSel && drawnTracks >= MAX_BG_TRACKS) continue;

            // Selected flight with real Leaflet routeLayer already draws exact polyline above
            if (isSel && (st.resolvedRoutes?.[f.icao24]?.trackPoints?.length >= 2 || st.resolvedRoutes?.[f.icao24]?.origin || (f.origin && f.dest))) continue;

            const realPts = st.resolvedRoutes?.[f.icao24]?.trackPoints?.length >= 2
              ? st.resolvedRoutes[f.icao24].trackPoints
              : Array.isArray(f.trail) && f.trail.length >= 2
                ? f.trail
                : null;

            if (realPts) {
              ctx.beginPath();
              let started = false;
              let prevX = 0;
              let anyVisible = false;
              for (let p = 0; p < realPts.length; p++) {
                const sp = map.latLngToContainerPoint([realPts[p][0], realPts[p][1]]);
                if (sp.x >= -40 && sp.x <= w + 40 && sp.y >= -40 && sp.y <= h + 40) anyVisible = true;
                if (!started || Math.abs(sp.x - prevX) > w * 0.65) {
                  ctx.moveTo(sp.x, sp.y);
                  started = true;
                } else {
                  ctx.lineTo(sp.x, sp.y);
                }
                prevX = sp.x;
              }
              if (!anyVisible && !isSel) continue;
              ctx.setLineDash([]);
              ctx.strokeStyle = isSel ? 'rgba(34, 197, 94, 0.92)' : 'rgba(239, 68, 68, 0.5)';
              ctx.lineWidth = isSel ? 2.6 : 1.4;
              ctx.stroke();
              if (!isSel) drawnTracks++;
              continue;
            }

            const arc = resolveFlightArc(f, st.resolvedRoutes);
            if (!arc) continue;

            const pts = buildArcPoints(arc.origin, arc.dest, 40);
            if (pts.length < 2) continue;

            ctx.beginPath();
            let started = false;
            let prevX = 0;
            let anyVisible = false;
            for (let p = 0; p < pts.length; p++) {
              const sp = map.latLngToContainerPoint([pts[p][0], pts[p][1]]);
              if (sp.x >= -40 && sp.x <= w + 40 && sp.y >= -40 && sp.y <= h + 40) anyVisible = true;
              if (!started || Math.abs(sp.x - prevX) > w * 0.65) {
                ctx.moveTo(sp.x, sp.y);
                started = true;
              } else {
                ctx.lineTo(sp.x, sp.y);
              }
              prevX = sp.x;
            }
            if (!anyVisible && !isSel) continue;

            ctx.setLineDash(isSel ? [3, 6] : [4, 4]);
            ctx.strokeStyle = isSel ? 'rgba(34, 197, 94, 0.78)' : 'rgba(239, 68, 68, 0.32)';
            ctx.lineWidth = isSel ? 2.2 : 1;
            ctx.stroke();

            const op = map.latLngToContainerPoint([arc.origin.lat, arc.origin.lon]);
            const dp = map.latLngToContainerPoint([arc.dest.lat, arc.dest.lon]);
            ctx.setLineDash([]);
            ctx.fillStyle = isSel ? '#34d399' : 'rgba(52, 211, 153, 0.6)';
            ctx.beginPath(); ctx.arc(op.x, op.y, isSel ? 4 : 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = isSel ? '#22c55e' : 'rgba(239, 68, 68, 0.65)';
            ctx.beginPath(); ctx.arc(dp.x, dp.y, isSel ? 4 : 2, 0, Math.PI * 2); ctx.fill();

            if (!isSel) drawnTracks++;
          }
          ctx.restore();
        }

        // Flights
        if (st.layers.flights) {
          const selId = st.selectedFlight?.icao24;
          const planeSz = zoom >= 14 ? Math.min(14, size + 4) : size;
          for (let i = 0; i < st.flights.length; i++) {
            const f = st.flights[i];
            const pos = projectFlightPosition(f, nowMs);
            const pt = map.latLngToContainerPoint([pos.lat, pos.lon]);
            if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
            const isSel = selId && f.icao24 === selId;
            const color = altitudeColor(f.altitudeFt, f.isMilitary, isSel);

            if (!f.onGround) {
              const rad = (((f.heading || 0) - 90) * Math.PI) / 180;
              const tailLen = isSel ? 26 : Math.min(22, 6 + zoom * 1.4);
              ctx.beginPath();
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(pt.x - Math.cos(rad) * tailLen, pt.y - Math.sin(rad) * tailLen);
              ctx.strokeStyle = isSel ? 'rgba(255,255,255,0.7)' : `${color}48`;
              ctx.lineWidth = isSel ? 2 : 1.1;
              ctx.stroke();
            }

            drawPlaneGlyph(ctx, pt.x, pt.y, f.heading || 0, isSel ? planeSz + 3 : planeSz, color, isSel);
            if (isSel) {
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(255,255,255,0.8)';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
            hitTargets.push({ x: pt.x, y: pt.y, kind: 'flight', item: f });

            const wantLabel = st.showLabels && (isSel || zoom >= 4 || i % 3 === 0);
            const wantFlagOnly = !wantLabel && st.showFlags && f.flag;
            if (wantLabel) {
              const lx = pt.x + planeSz + 6;
              const ly = pt.y + 3;
              const collides = !isSel && placedLabels.some((b) => Math.abs(b.x - lx) < (st.showFlags ? 74 : 58) && Math.abs(b.y - ly) < 15);
              if (!collides && (isSel || placedLabels.length < (zoom >= 6 ? 140 : 60))) {
                placedLabels.push({ x: lx, y: ly });
                const baseText = f.flightNumber || f.callsign;
                const text = st.showFlags && f.flag ? `${f.flag} ${baseText}` : baseText;
                ctx.font = isSel ? '700 10.5px "JetBrains Mono", monospace' : '600 9.5px "JetBrains Mono", monospace';
                const tw = ctx.measureText(text).width;
                ctx.fillStyle = isSel ? 'rgba(15, 23, 42, 0.94)' : 'rgba(5, 10, 20, 0.72)';
                ctx.fillRect(lx - 2, ly - 9, tw + 5, 12);
                ctx.fillStyle = isSel ? '#fff' : '#e2e8f0';
                ctx.fillText(text, lx + 1, ly);
              }
            } else if (wantFlagOnly) {
              const lx = pt.x + planeSz + 4;
              const ly = pt.y + 4;
              if (isSel || !placedLabels.some((b) => Math.abs(b.x - lx) < 22 && Math.abs(b.y - ly) < 15)) {
                placedLabels.push({ x: lx, y: ly });
                ctx.font = '11px sans-serif';
                ctx.fillText(f.flag, lx, ly);
              }
            }
            if (st.layers.alerts && (f.squawk === '7700' || f.squawk === '7600' || f.squawk === '7500')) {
              const pulse = (Math.sin(nowMs / 240) + 1) / 2;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 12 + pulse * 14, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(244, 63, 94, ${0.85 - pulse * 0.5})`;
              ctx.lineWidth = 2.2;
              ctx.stroke();
              ctx.font = '700 9px "JetBrains Mono", monospace';
              ctx.fillStyle = '#fda4af';
              ctx.fillText(`SQ ${f.squawk}`, pt.x + planeSz + 6, pt.y - 9);
            }
          }
        }

        // Emergency Alerts standalone highlight if Flights layer is unchecked
        if (!st.layers.flights && st.layers.alerts) {
          for (const f of st.flights) {
            if (f.squawk !== '7700' && f.squawk !== '7600' && f.squawk !== '7500') continue;
            const pos = projectFlightPosition(f, nowMs);
            const pt = map.latLngToContainerPoint([pos.lat, pos.lon]);
            if (pt.x < -40 || pt.x > w + 40 || pt.y < -40 || pt.y > h + 40) continue;
            const pulse = (Math.sin(nowMs / 240) + 1) / 2;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 10 + pulse * 16, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(244, 63, 94, ${0.9 - pulse * 0.55})`;
            ctx.lineWidth = 2.4;
            ctx.stroke();
            drawPlaneGlyph(ctx, pt.x, pt.y, f.heading || 0, size + 2, '#f43f5e', true);
            ctx.font = '700 9.5px "JetBrains Mono", monospace';
            ctx.fillStyle = '#fecdd3';
            ctx.fillText(`${f.flightNumber || f.callsign} · SQ ${f.squawk}`, pt.x + 14, pt.y + 3);
            hitTargets.push({ x: pt.x, y: pt.y, kind: 'flight', item: f });
          }
        }

        // Space layer: Live ISS + orbital trail
        if (st.layers.space && Array.isArray(st.satellites) && st.satellites.length > 0) {
          ctx.save();
          for (const sat of st.satellites) {
            if (Array.isArray(sat.trail) && sat.trail.length >= 2) {
              ctx.beginPath();
              let started = false;
              let prevX = 0;
              for (const [la, lo] of sat.trail) {
                const sp = map.latLngToContainerPoint([la, lo]);
                if (!started || Math.abs(sp.x - prevX) > w * 0.65) {
                  ctx.moveTo(sp.x, sp.y);
                  started = true;
                } else {
                  ctx.lineTo(sp.x, sp.y);
                }
                prevX = sp.x;
              }
              ctx.setLineDash([4, 4]);
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.setLineDash([]);
            }
            const pt = map.latLngToContainerPoint([sat.lat, sat.lon]);
            const pulse = (Math.sin(nowMs / 450) + 1) / 2;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 12 + pulse * 10, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.7 - pulse * 0.45})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 1.8;
            ctx.fillRect(pt.x - 5, pt.y - 5, 10, 10);
            ctx.strokeRect(pt.x - 5, pt.y - 5, 10, 10);
            ctx.font = '700 10px "JetBrains Mono", monospace';
            ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
            const lbl = `${sat.name} · ${sat.altitudeKm}km`;
            const tw = ctx.measureText(lbl).width;
            ctx.fillRect(pt.x + 9, pt.y - 9, tw + 6, 13);
            ctx.fillStyle = '#7dd3fc';
            ctx.fillText(lbl, pt.x + 12, pt.y + 1);
            hitTargets.push({ x: pt.x, y: pt.y, kind: 'satellite', item: sat });
          }
          ctx.restore();
        }

        hitTargetsRef.current = hitTargets;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => { cancelAnimationFrame(animId); ro.disconnect(); };
  }, []);

  const hitTest = (clientX, clientY) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null;
    let bestD = 16;
    for (const t of hitTargetsRef.current) {
      const d = Math.hypot(t.x - mx, t.y - my);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best ? { ...best, mx, my } : null;
  };

  const handleMouseMove = (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) {
      setHovered(hit);
      setCursorPos({ x: hit.mx, y: hit.my });
      if (mapElRef.current) mapElRef.current.style.cursor = 'pointer';
    } else {
      setHovered(null);
      if (mapElRef.current) mapElRef.current.style.cursor = '';
    }
  };

  const handleClick = (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (hit?.kind === 'flight' && onSelectFlight) onSelectFlight(hit.item);
    else if (hit?.kind === 'city' && onSelectCity) onSelectCity(hit.item);
    else if (hit && onSelectEntity) onSelectEntity(hit.item);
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
            left: Math.min(cursorPos.x + 14, (containerRef.current?.clientWidth || 600) - 240),
            top: Math.max(12, cursorPos.y - 12),
          }}
        >
          {hovered.kind === 'flight' && (
            <>
              <div className="radar-tooltip-top">
                <span className="mono bold">{hovered.item.flightNumber || hovered.item.callsign}</span>
                <span>{hovered.item.flag} {hovered.item.airlineName}</span>
              </div>
              <div className="radar-tooltip-meta mono">
                <span>{formatAltitude(hovered.item.altitudeFt)}</span>
                <span>{hovered.item.speedKts} kts</span>
                <span>{hovered.item.heading}°</span>
              </div>
            </>
          )}
          {hovered.kind === 'vessel' && (
            <>
              <div className="radar-tooltip-top">
                <span className="bold">{hovered.item.name}</span>
                <span>{hovered.item.flag}</span>
              </div>
              <div className="radar-tooltip-meta mono">
                <span>{hovered.item.type}</span>
                <span>{hovered.item.speedKts} kts</span>
              </div>
              <div className="radar-tooltip-route mono">{hovered.item.operator}</div>
            </>
          )}
          {hovered.kind === 'rail' && (
            <>
              <div className="radar-tooltip-top">
                <span className="bold">{hovered.item.trainNumber}</span>
                <span>{hovered.item.flag}</span>
              </div>
              <div className="radar-tooltip-meta mono">
                <span>{hovered.item.speedKmh} km/h</span>
                <span>{hovered.item.delayStatus}</span>
              </div>
              <div className="radar-tooltip-route mono">{hovered.item.origin} → {hovered.item.destination}</div>
            </>
          )}
          {hovered.kind === 'city' && (
            <>
              <div className="radar-tooltip-top">
                <span className="bold">{hovered.item.flag} {hovered.item.name}</span>
                <span style={{ color: '#94a3b8', fontSize: 10 }}>{hovered.item.country}</span>
              </div>
              <div className="radar-tooltip-meta">
                <span>Pop: {hovered.item.population}</span>
              </div>
              <div className="radar-tooltip-route">
                {hovered.item.languages.split(',')[0]} · Formed: {hovered.item.founded.split('(')[0].trim()}
              </div>
              <div style={{ fontSize: 10, color: '#cbd5e1', marginTop: 3 }}>
                {(hovered.item.famousFor || []).slice(0, 3).join(' · ')}
              </div>
            </>
          )}
          {hovered.kind === 'satellite' && (
            <>
              <div className="radar-tooltip-top">
                <span className="mono bold" style={{ color: '#7dd3fc' }}>🛰 {hovered.item.name}</span>
                <span style={{ color: '#94a3b8', fontSize: 10 }}>NORAD {hovered.item.noradId}</span>
              </div>
              <div className="radar-tooltip-meta mono">
                <span>Alt: {hovered.item.altitudeKm} km</span>
                <span>{hovered.item.velocityKmh.toLocaleString()} km/h</span>
              </div>
              <div className="radar-tooltip-route mono">
                {hovered.item.lat.toFixed(2)}°, {hovered.item.lon.toFixed(2)}° · {hovered.item.visibility}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
