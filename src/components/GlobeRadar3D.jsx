import React, { useEffect, useRef, useState } from 'react';
import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoCircle } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  projectFlightPosition,
  altitudeColor,
  drawPlaneGlyph,
  drawShipGlyph,
  drawTrainGlyph,
  formatAltitude,
} from '../utils/flightMotion.js';

import { WORLD_COUNTRIES, MAJOR_CITIES } from '../data/citiesDb.js';
import { resolveFlightArc } from '../utils/flightTracks.js';
import { getNightCenter } from '../utils/solarTerminator.js';

const COUNTRIES_GEO = feature(worldAtlas, worldAtlas.objects.countries);
const GRATICULE = geoGraticule10();

export default function GlobeRadar3D({
  flights = [],
  vessels = [],
  shippingLanes = [],
  railCorridors = [],
  trains = [],
  satellites = [],
  weatherMeta = null,
  layers = { flights: true, vessels: false, rail: false, weather: false, alerts: false, space: false },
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
  autoRotate = true,
  showLabels = true,
  focusTarget = null,
  onSelectFlight,
  onSelectEntity,
  onSelectCity,
  onViewportChange,
  onToggleAutoRotate,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const rotationRef = useRef([-20, -24, 0]);
  const scaleFactorRef = useRef(1.0);
  const dragRef = useRef({ active: false, x: 0, y: 0, startRot: [0, 0, 0] });
  const weatherCellsRef = useRef([]); // [[lon, lat, colorStr], ...]

  const stateRef = useRef({
    flights,
    vessels,
    shippingLanes,
    railCorridors,
    trains,
    satellites,
    layers,
    showCities,
    showFlags,
    showFlightTracks,
    showDayNight,
    resolvedRoutes,
    selectedFlight,
    selectedEntity,
    selectedCity,
    selectedRoute,
    autoRotate,
    showLabels,
    followSelected,
  });
  const hitTargetsRef = useRef([]);

  const [hovered, setHovered] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    stateRef.current = {
      flights,
      vessels,
      shippingLanes,
      railCorridors,
      trains,
      satellites,
      layers,
      showCities,
      showFlags,
      showFlightTracks,
      showDayNight,
      resolvedRoutes,
      selectedFlight,
      selectedEntity,
      selectedCity,
      selectedRoute,
      autoRotate,
      showLabels,
      followSelected,
    };
  }, [flights, vessels, shippingLanes, railCorridors, trains, satellites, layers, showCities, showFlags, showFlightTracks, showDayNight, resolvedRoutes, selectedFlight, selectedEntity, selectedCity, selectedRoute, autoRotate, showLabels, followSelected]);

  // Project live global RainViewer z=2 radar tiles into 3D globe precipitation cells
  useEffect(() => {
    if (!layers.weather || !weatherMeta?.globeBaseUrl) {
      if (!layers.weather) weatherCellsRef.current = [];
      return;
    }
    let cancelled = false;
    const base = weatherMeta.globeBaseUrl;
    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 256;
    const octx = off.getContext('2d', { willReadFrequently: true });

    const loadAll = async () => {
      const cells = [];
      const tasks = [];
      for (let tx = 0; tx < 4; tx++) {
        for (let ty = 0; ty < 4; ty++) {
          const url = `${base}/${tx}/${ty}/2/1_1.png`;
          tasks.push(
            new Promise((resolve) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                if (cancelled) return resolve();
                try {
                  octx.clearRect(0, 0, 256, 256);
                  octx.drawImage(img, 0, 0);
                  const data = octx.getImageData(0, 0, 256, 256).data;
                  // Sample every 6px for crisp, lightweight global radar cells
                  for (let py = 0; py < 256; py += 6) {
                    const worldY = (ty * 256 + py) / 1024;
                    const n = Math.PI - 2 * Math.PI * worldY;
                    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
                    if (lat < -80 || lat > 80) continue;
                    for (let px = 0; px < 256; px += 6) {
                      const idx = (py * 256 + px) * 4;
                      const a = data[idx + 3];
                      if (a < 40) continue;
                      const r = data[idx];
                      const g = data[idx + 1];
                      const b = data[idx + 2];
                      const worldX = (tx * 256 + px) / 1024;
                      const lon = worldX * 360 - 180;
                      cells.push([lon, lat, `rgba(${r},${g},${b},${Math.min(0.68, (a / 255) * 0.72).toFixed(2)})`]);
                    }
                  }
                } catch {}
                resolve();
              };
              img.onerror = () => resolve();
              img.src = url;
            }),
          );
        }
      }
      await Promise.all(tasks);
      if (!cancelled) weatherCellsRef.current = cells;
    };
    loadAll();
    return () => { cancelled = true; };
  }, [layers.weather, weatherMeta?.globeBaseUrl]);

  useEffect(() => {
    if (!focusTarget) return;
    rotationRef.current = [-focusTarget.lon, -Math.max(-65, Math.min(65, focusTarget.lat)), 0];
    if (focusTarget.scale) scaleFactorRef.current = focusTarget.scale;
  }, [focusTarget]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let animId = 0;
    let lastTs = performance.now();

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

    const render = (nowPerf) => {
      const dt = Math.min(0.1, (nowPerf - lastTs) / 1000);
      lastTs = nowPerf;
      const nowMs = Date.now();
      const st = stateRef.current;

      const w = container.clientWidth;
      const h = container.clientHeight;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.43 * scaleFactorRef.current;

      if (st.followSelected && st.selectedFlight && !dragRef.current.active) {
        const pos = projectFlightPosition(st.selectedFlight, nowMs);
        const cur = rotationRef.current;
        rotationRef.current = [
          cur[0] + (-pos.lon - cur[0]) * Math.min(1, dt * 4),
          cur[1] + (-Math.max(-70, Math.min(70, pos.lat)) - cur[1]) * Math.min(1, dt * 4),
          0,
        ];
      } else if (st.autoRotate && !dragRef.current.active) {
        rotationRef.current = [rotationRef.current[0] - dt * 2.0, rotationRef.current[1], 0];
      }

      const projection = geoOrthographic()
        .translate([cx, cy])
        .scale(radius)
        .clipAngle(90)
        .rotate(rotationRef.current);

      const path = geoPath(projection, ctx);
      const centerLonLat = [-rotationRef.current[0], -rotationRef.current[1]];

      ctx.clearRect(0, 0, w, h);

      // Atmospheric glow
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.88, cx, cy, radius * 1.18);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      halo.addColorStop(0.55, 'rgba(37, 99, 235, 0.10)');
      halo.addColorStop(1, 'rgba(5, 10, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // Deep ocean sphere
      const ocean = ctx.createRadialGradient(cx - radius * 0.28, cy - radius * 0.3, radius * 0.08, cx, cy, radius);
      ocean.addColorStop(0, '#0f2547');
      ocean.addColorStop(0.55, '#08152b');
      ocean.addColorStop(1, '#040914');
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Graticule
      ctx.beginPath();
      path(GRATICULE);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Countries
      ctx.beginPath();
      path(COUNTRIES_GEO);
      ctx.fillStyle = '#0e223d';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Live RainViewer precipitation radar cells projected onto the 3D globe
      if (st.layers.weather && weatherCellsRef.current.length > 0) {
        const wCells = weatherCellsRef.current;
        const cellSz = Math.max(2.2, Math.min(7.5, 3.2 * Math.min(scaleFactorRef.current, 2.4)));
        const half = cellSz / 2;
        ctx.save();
        for (let i = 0; i < wCells.length; i++) {
          const c = wCells[i];
          const d = geoDistance([c[0], c[1]], centerLonLat);
          if (d > Math.PI / 2 - 0.01) continue;
          const xy = projection([c[0], c[1]]);
          if (!xy) continue;
          ctx.fillStyle = c[2];
          ctx.fillRect(xy[0] - half, xy[1] - half, cellSz, cellSz);
        }
        ctx.restore();
      }

      // Day / Night solar terminator (governed by Day / Night checkbox)
      if (st.showDayNight) {
        const nightCenter = getNightCenter(new Date(nowMs));
        const nightGeo = geoCircle().center([nightCenter.lon, nightCenter.lat]).radius(90)();
        ctx.beginPath();
        path(nightGeo);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.46)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Rim
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      const hitTargets = [];
      const placedLabels = [];
      const zoomScale = scaleFactorRef.current;

      // 0a. Country labels on the 3D Globe (subtle & decluttered)
      const placedGeoLabels = [];
      if (st.showCities && zoomScale < 2.6) {
        ctx.save();
        ctx.font = '600 9.5px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.56)';
        for (const c of WORLD_COUNTRIES) {
          const d = geoDistance([c.lon, c.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.14) continue;
          const xy = projection([c.lon, c.lat]);
          if (!xy) continue;
          if (placedGeoLabels.some((b) => Math.abs(b.x - xy[0]) < 68 && Math.abs(b.y - xy[1]) < 18)) continue;
          placedGeoLabels.push({ x: xy[0], y: xy[1] });
          ctx.fillText(c.name.toUpperCase(), xy[0], xy[1]);
        }
        ctx.restore();
      }

      // 0b. Major Cities pins (interactive & clickable when zoomed in on the globe!)
      if (st.showCities && zoomScale >= 1.45) {
        ctx.save();
        for (const city of MAJOR_CITIES) {
          const d = geoDistance([city.lon, city.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.04) continue;
          const xy = projection([city.lon, city.lat]);
          if (!xy) continue;
          const isSel = st.selectedCity?.id === city.id;
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], isSel ? 6 : 3.8, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? '#ffffff' : '#38bdf8';
          ctx.fill();
          ctx.lineWidth = isSel ? 2 : 1.2;
          ctx.strokeStyle = isSel ? '#38bdf8' : 'rgba(5,10,20,0.9)';
          ctx.stroke();

          hitTargets.push({ x: xy[0], y: xy[1], kind: 'city', item: city });

          const collides = !isSel && placedGeoLabels.some((b) => Math.abs(b.x - xy[0]) < 58 && Math.abs(b.y - xy[1]) < 16);
          if (!collides || isSel) {
            placedGeoLabels.push({ x: xy[0], y: xy[1] });
            ctx.font = isSel ? '700 10.5px "Inter", sans-serif' : '600 9.5px "Inter", sans-serif';
            ctx.textAlign = 'left';
            const tw = ctx.measureText(city.name).width;
            ctx.fillStyle = isSel ? 'rgba(14, 116, 144, 0.92)' : 'rgba(5, 10, 20, 0.72)';
            ctx.fillRect(xy[0] + 6, xy[1] - 8.5, tw + 6, 13);
            ctx.fillStyle = isSel ? '#ffffff' : '#bae6fd';
            ctx.fillText(city.name, xy[0] + 9, xy[1] + 1);
          }
        }
        ctx.restore();
      }

      // 1. Shipping lanes (subtle teal dashed lines)
      if (st.layers.vessels && st.shippingLanes.length > 0) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.28)';
        ctx.lineWidth = 1.1;
        for (const lane of st.shippingLanes) {
          ctx.beginPath();
          path({
            type: 'LineString',
            coordinates: lane.waypoints.map(([lat, lon]) => [lon, lat]),
          });
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Global Rail corridors
      if (st.layers.rail && st.railCorridors.length > 0) {
        ctx.save();
        for (const cor of st.railCorridors) {
          ctx.beginPath();
          path({
            type: 'LineString',
            coordinates: cor.waypoints.map(([lat, lon]) => [lon, lat]),
          });
          ctx.strokeStyle = `${cor.color || '#f59e0b'}cc`;
          ctx.lineWidth = Math.max(1.5, Math.min(3.2, 1.8 * zoomScale));
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Selected flight path (exact flown coordinates + dashed origin lead-in & forward trajectory)
      if (st.layers.flights && st.selectedRoute) {
        const hasTrack = Array.isArray(st.selectedRoute.trackPoints) && st.selectedRoute.trackPoints.length >= 2;
        const hasEndpoints = st.selectedRoute.origin?.lat != null && st.selectedRoute.dest?.lat != null;
        if (hasTrack || hasEndpoints) {
          const fallbackArc = (!st.selectedRoute.origin?.lat || !st.selectedRoute.dest?.lat) && st.selectedFlight
            ? resolveFlightArc(st.selectedFlight, st.resolvedRoutes)
            : null;
          const effOrigin = st.selectedRoute.origin?.lat != null ? st.selectedRoute.origin : fallbackArc?.origin || null;
          const effDest = st.selectedRoute.dest?.lat != null ? st.selectedRoute.dest : fallbackArc?.dest || null;

          ctx.save();
          if (hasTrack) {
            const coords = st.selectedRoute.trackPoints.map((p) => [p[1], p[0]]);
            ctx.beginPath();
            path({ type: 'LineString', coordinates: coords });
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.92)';
            ctx.lineWidth = 2.8;
            ctx.stroke();

            if (effOrigin?.lat != null) {
              ctx.beginPath();
              path({ type: 'LineString', coordinates: [[effOrigin.lon, effOrigin.lat], coords[0]] });
              ctx.setLineDash([3, 6]);
              ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }

            if (effDest?.lat != null) {
              const last = coords[coords.length - 1];
              ctx.beginPath();
              path({ type: 'LineString', coordinates: [last, [effDest.lon, effDest.lat]] });
              ctx.setLineDash([3, 6]);
              ctx.strokeStyle = 'rgba(34, 197, 94, 0.72)';
              ctx.lineWidth = 2.2;
              ctx.stroke();
            }
          } else if (hasEndpoints) {
            ctx.beginPath();
            path({
              type: 'LineString',
              coordinates: [
                [st.selectedRoute.origin.lon, st.selectedRoute.origin.lat],
                [st.selectedRoute.dest.lon, st.selectedRoute.dest.lat],
              ],
            });
            ctx.setLineDash([3, 6]);
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.75)';
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }

          if (effOrigin?.lat != null) {
            const od = geoDistance([effOrigin.lon, effOrigin.lat], centerLonLat);
            if (od <= Math.PI / 2 - 0.015) {
              const oxy = projection([effOrigin.lon, effOrigin.lat]);
              if (oxy) {
                ctx.setLineDash([]);
                ctx.fillStyle = '#34d399';
                ctx.beginPath(); ctx.arc(oxy[0], oxy[1], 4, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
          if (effDest?.lat != null) {
            const dd = geoDistance([effDest.lon, effDest.lat], centerLonLat);
            if (dd <= Math.PI / 2 - 0.015) {
              const dxy = projection([effDest.lon, effDest.lat]);
              if (dxy) {
                ctx.setLineDash([]);
                ctx.fillStyle = '#22c55e';
                ctx.beginPath(); ctx.arc(dxy[0], dxy[1], 4, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
          ctx.restore();
        }
      }

      // 4. Ships & Navy Fleet
      if (st.layers.vessels) {
        for (const v of st.vessels) {
          const d = geoDistance([v.lon, v.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.015) continue;
          const xy = projection([v.lon, v.lat]);
          if (!xy) continue;
          const isSel = st.selectedEntity?.kind === 'vessel' && st.selectedEntity?.id === v.id;
          const sz = isSel ? 8.5 : v.isNavy ? 6.5 : 5.2;
          drawShipGlyph(ctx, xy[0], xy[1], v.heading, sz, isSel ? '#fff' : v.color, v.isNavy, isSel);
          hitTargets.push({ x: xy[0], y: xy[1], kind: 'vessel', item: v });

          if (st.showLabels && (isSel || v.isNavy || zoomScale > 1.4)) {
            const lx = xy[0] + sz + 4;
            const ly = xy[1] + 3;
            const collides = !isSel && placedLabels.some((b) => Math.abs(b.x - lx) < 72 && Math.abs(b.y - ly) < 14);
            if (!collides && placedLabels.length < 70) {
              placedLabels.push({ x: lx, y: ly });
              ctx.font = '600 9px "JetBrains Mono", monospace';
              const text = v.name.slice(0, 16);
              const tw = ctx.measureText(text).width;
              ctx.fillStyle = v.isNavy ? 'rgba(88, 28, 135, 0.78)' : 'rgba(6, 20, 30, 0.7)';
              ctx.fillRect(lx - 2, ly - 8.5, tw + 4, 11);
              ctx.fillStyle = isSel ? '#fff' : v.isNavy ? '#e9d5ff' : '#99f6e4';
              ctx.fillText(text, lx, ly);
            }
          }
        }
      }

      // 5. Live Trains on Rail Corridors
      if (st.layers.rail) {
        for (const tr of st.trains) {
          const d = geoDistance([tr.lon, tr.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.015) continue;
          const xy = projection([tr.lon, tr.lat]);
          if (!xy) continue;
          const isSel = st.selectedEntity?.kind === 'rail' && st.selectedEntity?.id === tr.id;
          const sz = isSel ? 7.5 : Math.max(4.5, Math.min(6.5, 4.8 * zoomScale));
          drawTrainGlyph(ctx, xy[0], xy[1], sz, isSel ? '#fff' : tr.color, isSel);
          hitTargets.push({ x: xy[0], y: xy[1], kind: 'rail', item: tr });

          if (st.showLabels && (isSel || zoomScale >= 1.0)) {
            const lx = xy[0] + sz + 5;
            const ly = xy[1] + 3;
            const collides = !isSel && placedLabels.some((b) => Math.abs(b.x - lx) < 70 && Math.abs(b.y - ly) < 14);
            if (!collides && placedLabels.length < 85) {
              placedLabels.push({ x: lx, y: ly });
              ctx.font = '600 9px "JetBrains Mono", monospace';
              const text = tr.trainNumber.slice(0, 15);
              const tw = ctx.measureText(text).width;
              ctx.fillStyle = 'rgba(20, 16, 8, 0.78)';
              ctx.fillRect(lx - 2, ly - 8.5, tw + 4, 11);
              ctx.fillStyle = isSel ? '#fff' : '#fde68a';
              ctx.fillText(text, lx, ly);
            }
          }
        }
      }

      // 5b. Flight Tracks: prefer ACTUAL recorded flight path coordinates (f.trail / trackPoints)
      // in translucent red (50% opacity); fall back to dashed arc only when < 2 breadcrumbs exist yet.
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

          // Selected flight with real selectedRoute already draws in step 3 above
          if (isSel && (st.selectedRoute?.trackPoints?.length >= 2 || (st.selectedRoute?.origin && st.selectedRoute?.dest))) continue;

          const realPts = st.resolvedRoutes?.[f.icao24]?.trackPoints?.length >= 2
            ? st.resolvedRoutes[f.icao24].trackPoints
            : Array.isArray(f.trail) && f.trail.length >= 2
              ? f.trail
              : null;

          if (realPts) {
            if (!isSel) {
              const dFlight = geoDistance([f.lon, f.lat], centerLonLat);
              if (dFlight > Math.PI / 2 - 0.015) continue;
            }
            ctx.beginPath();
            path({ type: 'LineString', coordinates: realPts.map((p) => [p[1], p[0]]) });
            ctx.setLineDash([]);
            ctx.strokeStyle = isSel ? 'rgba(34, 197, 94, 0.92)' : 'rgba(239, 68, 68, 0.5)';
            ctx.lineWidth = isSel ? 2.6 : 1.3;
            ctx.stroke();
            if (!isSel) drawnTracks++;
            continue;
          }

          const arc = resolveFlightArc(f, st.resolvedRoutes);
          if (!arc) continue;

          if (!isSel) {
            const dFlight = geoDistance([f.lon, f.lat], centerLonLat);
            if (dFlight > Math.PI / 2 - 0.015) continue;
          }

          ctx.beginPath();
          path({
            type: 'LineString',
            coordinates: [
              [arc.origin.lon, arc.origin.lat],
              [arc.dest.lon, arc.dest.lat],
            ],
          });
          ctx.setLineDash(isSel ? [3, 6] : [4, 4]);
          ctx.strokeStyle = isSel ? 'rgba(34, 197, 94, 0.78)' : 'rgba(239, 68, 68, 0.32)';
          ctx.lineWidth = isSel ? 2.2 : 1;
          ctx.stroke();

          const od = geoDistance([arc.origin.lon, arc.origin.lat], centerLonLat);
          if (od <= Math.PI / 2 - 0.015) {
            const oxy = projection([arc.origin.lon, arc.origin.lat]);
            if (oxy) {
              ctx.setLineDash([]);
              ctx.fillStyle = isSel ? '#34d399' : 'rgba(52, 211, 153, 0.6)';
              ctx.beginPath(); ctx.arc(oxy[0], oxy[1], isSel ? 4 : 2, 0, Math.PI * 2); ctx.fill();
            }
          }
          const dd = geoDistance([arc.dest.lon, arc.dest.lat], centerLonLat);
          if (dd <= Math.PI / 2 - 0.015) {
            const dxy = projection([arc.dest.lon, arc.dest.lat]);
            if (dxy) {
              ctx.setLineDash([]);
              ctx.fillStyle = isSel ? '#22c55e' : 'rgba(239, 68, 68, 0.65)';
              ctx.beginPath(); ctx.arc(dxy[0], dxy[1], isSel ? 4 : 2, 0, Math.PI * 2); ctx.fill();
            }
          }

          if (!isSel) drawnTracks++;
        }
        ctx.restore();
      }

      // 6. Flights
      if (st.layers.flights) {
        const selId = st.selectedFlight?.icao24;
        for (let i = 0; i < st.flights.length; i++) {
          const f = st.flights[i];
          const pos = projectFlightPosition(f, nowMs);
          const d = geoDistance([pos.lon, pos.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.015) continue;
          const xy = projection([pos.lon, pos.lat]);
          if (!xy) continue;

          const isSel = selId && f.icao24 === selId;
          const color = altitudeColor(f.altitudeFt, f.isMilitary, isSel);
          const size = isSel ? 9.5 : Math.max(4.5, Math.min(9.5, 5.2 * Math.min(zoomScale, 2.2)));

          const ahead = projectFlightPosition({ ...f, lat: pos.lat, lon: pos.lon, updatedAt: nowMs - 8000, speedKts: Math.max(400, f.speedKts || 400) }, nowMs);
          const xyAhead = projection([ahead.lon, ahead.lat]);
          const screenAngleDeg = xyAhead
            ? (Math.atan2(xyAhead[1] - xy[1], xyAhead[0] - xy[0]) * 180) / Math.PI + 90
            : f.heading;

          if (!f.onGround) {
            const rad = ((screenAngleDeg - 90) * Math.PI) / 180;
            const tailLen = isSel ? 22 : Math.min(18, 7 * Math.min(zoomScale, 2.5));
            ctx.beginPath();
            ctx.moveTo(xy[0], xy[1]);
            ctx.lineTo(xy[0] - Math.cos(rad) * tailLen, xy[1] - Math.sin(rad) * tailLen);
            ctx.strokeStyle = isSel ? 'rgba(255,255,255,0.65)' : `${color}44`;
            ctx.lineWidth = isSel ? 1.8 : 1;
            ctx.stroke();
          }

          drawPlaneGlyph(ctx, xy[0], xy[1], screenAngleDeg, size, color, isSel);
          if (isSel) {
            ctx.beginPath();
            ctx.arc(xy[0], xy[1], 15, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          hitTargets.push({ x: xy[0], y: xy[1], kind: 'flight', item: f });

          const wantLabel = st.showLabels && (isSel || zoomScale >= 1.2 || i % 4 === 0);
          const wantFlagOnly = !wantLabel && st.showFlags && f.flag;
          if (wantLabel) {
            const lx = xy[0] + size + 5;
            const ly = xy[1] + 3;
            const collides = !isSel && placedLabels.some((b) => Math.abs(b.x - lx) < (st.showFlags ? 72 : 56) && Math.abs(b.y - ly) < 14);
            if (!collides && (isSel || placedLabels.length < (zoomScale > 1.8 ? 130 : 52))) {
              placedLabels.push({ x: lx, y: ly });
              ctx.font = isSel ? '700 10.5px "JetBrains Mono", monospace' : '600 9.5px "JetBrains Mono", monospace';
              const baseText = f.flightNumber || f.callsign;
              const labelText = st.showFlags && f.flag ? `${f.flag} ${baseText}` : baseText;
              const tw = ctx.measureText(labelText).width;
              ctx.fillStyle = isSel ? 'rgba(15, 23, 42, 0.92)' : 'rgba(5, 10, 20, 0.65)';
              ctx.fillRect(lx - 2, ly - 9, tw + 5, 12);
              ctx.fillStyle = isSel ? '#fff' : '#e2e8f0';
              ctx.fillText(labelText, lx + 1, ly);
            }
          } else if (wantFlagOnly) {
            const lx = xy[0] + size + 4;
            const ly = xy[1] + 4;
            if (isSel || !placedLabels.some((b) => Math.abs(b.x - lx) < 22 && Math.abs(b.y - ly) < 15)) {
              placedLabels.push({ x: lx, y: ly });
              ctx.font = '11px sans-serif';
              ctx.fillText(f.flag, lx, ly);
            }
          }
          if (st.layers.alerts && (f.squawk === '7700' || f.squawk === '7600' || f.squawk === '7500')) {
            const pulse = (Math.sin(nowMs / 240) + 1) / 2;
            ctx.beginPath();
            ctx.arc(xy[0], xy[1], 11 + pulse * 13, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(244, 63, 94, ${0.85 - pulse * 0.5})`;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillStyle = '#fda4af';
            ctx.fillText(`SQ ${f.squawk}`, xy[0] + size + 5, xy[1] - 8);
          }
        }
      }

      // Emergency Alerts standalone highlight if Flights layer is unchecked
      if (!st.layers.flights && st.layers.alerts) {
        for (const f of st.flights) {
          if (f.squawk !== '7700' && f.squawk !== '7600' && f.squawk !== '7500') continue;
          const pos = projectFlightPosition(f, nowMs);
          const d = geoDistance([pos.lon, pos.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.015) continue;
          const xy = projection([pos.lon, pos.lat]);
          if (!xy) continue;
          const pulse = (Math.sin(nowMs / 240) + 1) / 2;
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], 10 + pulse * 14, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.9 - pulse * 0.55})`;
          ctx.lineWidth = 2.3;
          ctx.stroke();
          drawPlaneGlyph(ctx, xy[0], xy[1], f.heading || 0, 7, '#f43f5e', true);
          ctx.font = '700 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#fecdd3';
          ctx.fillText(`${f.flightNumber || f.callsign} · SQ ${f.squawk}`, xy[0] + 13, xy[1] + 3);
          hitTargets.push({ x: xy[0], y: xy[1], kind: 'flight', item: f });
        }
      }

      // Space layer: Live ISS + orbital trail
      if (st.layers.space && Array.isArray(st.satellites) && st.satellites.length > 0) {
        ctx.save();
        for (const sat of st.satellites) {
          if (Array.isArray(sat.trail) && sat.trail.length >= 2) {
            ctx.beginPath();
            path({ type: 'LineString', coordinates: sat.trail.map(([la, lo]) => [lo, la]) });
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.setLineDash([]);
          }
          const d = geoDistance([sat.lon, sat.lat], centerLonLat);
          if (d > Math.PI / 2 - 0.015) continue;
          const xy = projection([sat.lon, sat.lat]);
          if (!xy) continue;
          const pulse = (Math.sin(nowMs / 450) + 1) / 2;
          ctx.beginPath();
          ctx.arc(xy[0], xy[1], 11 + pulse * 9, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.72 - pulse * 0.45})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.8;
          ctx.fillRect(xy[0] - 5, xy[1] - 5, 10, 10);
          ctx.strokeRect(xy[0] - 5, xy[1] - 5, 10, 10);
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const lbl = `${sat.name} · ${sat.altitudeKm}km`;
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(xy[0] + 9, xy[1] - 9, tw + 6, 13);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(lbl, xy[0] + 12, xy[1] + 1);
          hitTargets.push({ x: xy[0], y: xy[1], kind: 'satellite', item: sat });
        }
        ctx.restore();
      }

      hitTargetsRef.current = hitTargets;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const findNearest = (clientX, clientY) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null;
    let bestDist = 16;
    for (const t of hitTargetsRef.current) {
      const d = Math.hypot(t.x - mx, t.y - my);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best ? { ...best, mx, my } : null;
  };

  const handlePointerDown = (e) => {
    dragRef.current = {
      active: true,
      moved: false,
      x: e.clientX,
      y: e.clientY,
      startRot: [...rotationRef.current],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
      const sens = 0.25 / Math.sqrt(scaleFactorRef.current);
      rotationRef.current = [
        dragRef.current.startRot[0] + dx * sens,
        Math.max(-75, Math.min(75, dragRef.current.startRot[1] - dy * sens)),
        0,
      ];
      return;
    }
    const hit = findNearest(e.clientX, e.clientY);
    if (hit) {
      setHovered(hit);
      setCursorPos({ x: hit.mx, y: hit.my });
    } else {
      setHovered(null);
    }
  };

  const handlePointerUp = (e) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (!wasMoved) {
      const hit = findNearest(e.clientX, e.clientY);
      if (hit?.kind === 'flight' && onSelectFlight) onSelectFlight(hit.item);
      else if (hit?.kind === 'city' && onSelectCity) onSelectCity(hit.item);
      else if (hit && onSelectEntity) onSelectEntity(hit.item);
      else if (onToggleAutoRotate) onToggleAutoRotate();
    } else if (onViewportChange) {
      const centerLat = -rotationRef.current[1];
      let centerLon = -rotationRef.current[0];
      while (centerLon > 180) centerLon -= 360;
      while (centerLon < -180) centerLon += 360;
      onViewportChange({ lat: centerLat, lon: centerLon, radiusNm: 250 });
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    scaleFactorRef.current = Math.max(0.75, Math.min(40.0, scaleFactorRef.current * factor));
  };

  return (
    <div
      ref={containerRef}
      className="radar-canvas-wrap"
      onWheel={handleWheel}
      style={{ cursor: hovered ? 'pointer' : dragRef.current.active ? 'grabbing' : 'grab' }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => { dragRef.current.active = false; setHovered(null); }}
      />
      {hovered && (
        <div
          className="radar-tooltip"
          style={{
            left: Math.min(cursorPos.x + 14, (containerRef.current?.clientWidth || 600) - 230),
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
