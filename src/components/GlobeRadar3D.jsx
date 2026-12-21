import React, { useEffect, useRef, useState } from 'react';
import { geoOrthographic, geoPath, geoGraticule10, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  projectFlightPosition,
  altitudeColor,
  drawPlaneGlyph,
  formatAltitude,
} from '../utils/flightMotion.js';

const COUNTRIES_GEO = feature(worldAtlas, worldAtlas.objects.countries);
const GRATICULE = geoGraticule10();

export default function GlobeRadar3D({
  flights = [],
  selectedFlight = null,
  selectedRoute = null,
  followSelected = false,
  autoRotate = true,
  showLabels = true,
  focusTarget = null,
  onSelectFlight,
  onViewportChange,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const rotationRef = useRef([-20, -24, 0]); // [lambda, phi, gamma]
  const scaleFactorRef = useRef(1.0);
  const dragRef = useRef({ active: false, x: 0, y: 0, startRot: [0, 0, 0] });
  const flightsRef = useRef(flights);
  const selectedRef = useRef(selectedFlight);
  const routeRef = useRef(selectedRoute);
  const autoRotateRef = useRef(autoRotate);
  const showLabelsRef = useRef(showLabels);
  const followRef = useRef(followSelected);
  const screenPointsRef = useRef([]);

  const [hovered, setHovered] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  useEffect(() => { flightsRef.current = flights; }, [flights]);
  useEffect(() => { selectedRef.current = selectedFlight; }, [selectedFlight]);
  useEffect(() => { routeRef.current = selectedRoute; }, [selectedRoute]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { showLabelsRef.current = showLabels; }, [showLabels]);
  useEffect(() => { followRef.current = followSelected; }, [followSelected]);

  // Smooth jump when user clicks a quick-region button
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

      const w = container.clientWidth;
      const h = container.clientHeight;
      const cx = w / 2;
      const cy = h / 2;
      const baseR = Math.min(w, h) * 0.43;
      const radius = baseR * scaleFactorRef.current;

      // Follow selected plane smoothly
      const sel = selectedRef.current;
      if (followRef.current && sel && !dragRef.current.active) {
        const pos = projectFlightPosition(sel, nowMs);
        const targetLambda = -pos.lon;
        const targetPhi = -Math.max(-70, Math.min(70, pos.lat));
        const cur = rotationRef.current;
        rotationRef.current = [
          cur[0] + (targetLambda - cur[0]) * Math.min(1, dt * 4),
          cur[1] + (targetPhi - cur[1]) * Math.min(1, dt * 4),
          0,
        ];
      } else if (autoRotateRef.current && !dragRef.current.active) {
        rotationRef.current = [rotationRef.current[0] - dt * 2.2, rotationRef.current[1], 0];
      }

      const projection = geoOrthographic()
        .translate([cx, cy])
        .scale(radius)
        .clipAngle(90)
        .rotate(rotationRef.current);

      const path = geoPath(projection, ctx);
      const centerLonLat = [-rotationRef.current[0], -rotationRef.current[1]];

      ctx.clearRect(0, 0, w, h);

      // Atmospheric halo behind the globe
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.88, cx, cy, radius * 1.18);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      halo.addColorStop(0.55, 'rgba(37, 99, 235, 0.10)');
      halo.addColorStop(1, 'rgba(5, 10, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // Deep ocean sphere
      const ocean = ctx.createRadialGradient(
        cx - radius * 0.28,
        cy - radius * 0.3,
        radius * 0.08,
        cx,
        cy,
        radius,
      );
      ocean.addColorStop(0, '#0f2547');
      ocean.addColorStop(0.55, '#08152b');
      ocean.addColorStop(1, '#040914');
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle lat/lon graticule
      ctx.beginPath();
      path(GRATICULE);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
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

      // Crisp sphere rim
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Draw selected flight great-circle route arc
      const route = routeRef.current;
      if (route?.origin && route?.dest) {
        const lineGeo = {
          type: 'LineString',
          coordinates: [
            [route.origin.lon, route.origin.lat],
            [route.dest.lon, route.dest.lat],
          ],
        };
        ctx.save();
        ctx.beginPath();
        path(lineGeo);
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Origin & Dest beacons
        [
          { pt: route.origin, color: '#34d399', label: route.origin.iata },
          { pt: route.dest, color: '#f59e0b', label: route.dest.iata },
        ].forEach(({ pt, color, label }) => {
          const d = geoDistance([pt.lon, pt.lat], centerLonLat);
          if (d < Math.PI / 2) {
            const xy = projection([pt.lon, pt.lat]);
            if (xy) {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(xy[0], xy[1], 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(label || '', xy[0] + 7, xy[1] + 3);
            }
          }
        });
      }

      // Draw all live flights visible on the front hemisphere
      const visiblePoints = [];
      const placedLabels = [];
      const zoomScale = scaleFactorRef.current;
      const list = flightsRef.current;
      const selId = sel?.icao24;

      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const pos = projectFlightPosition(f, nowMs);
        const d = geoDistance([pos.lon, pos.lat], centerLonLat);
        if (d > Math.PI / 2 - 0.015) continue;

        const xy = projection([pos.lon, pos.lat]);
        if (!xy) continue;

        const isSel = selId && f.icao24 === selId;
        const color = altitudeColor(f.altitudeFt, f.isMilitary, isSel);
        const size = isSel ? 9.5 : Math.max(4.5, Math.min(7.5, 5.2 * zoomScale));

        // Heading adjusted for orthographic projection angle
        const ahead = projectFlightPosition({ ...f, lat: pos.lat, lon: pos.lon, updatedAt: nowMs - 8000, speedKts: Math.max(400, f.speedKts || 400) }, nowMs);
        const xyAhead = projection([ahead.lon, ahead.lat]);
        const screenAngleDeg = xyAhead
          ? (Math.atan2(xyAhead[1] - xy[1], xyAhead[0] - xy[0]) * 180) / Math.PI + 90
          : f.heading;

        // Subtle contrail tick
        if (!f.onGround) {
          const rad = ((screenAngleDeg - 90) * Math.PI) / 180;
          const tailLen = isSel ? 22 : Math.min(14, 7 * zoomScale);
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
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        visiblePoints.push({ x: xy[0], y: xy[1], flight: f });

        // Smart collision-free flight number labels
        if (showLabelsRef.current && (isSel || zoomScale >= 1.15 || i % 3 === 0)) {
          const lx = xy[0] + size + 5;
          const ly = xy[1] + 3;
          const boxW = 54;
          const boxH = 14;
          const collides =
            !isSel &&
            placedLabels.some((b) => Math.abs(b.x - lx) < boxW && Math.abs(b.y - ly) < boxH);
          if (!collides && (isSel || placedLabels.length < (zoomScale > 1.8 ? 90 : 42))) {
            placedLabels.push({ x: lx, y: ly });
            ctx.font = isSel ? '700 10.5px "JetBrains Mono", monospace' : '600 9.5px "JetBrains Mono", monospace';
            const labelText = f.flightNumber || f.callsign;
            ctx.fillStyle = isSel ? 'rgba(15, 23, 42, 0.92)' : 'rgba(5, 10, 20, 0.65)';
            const tw = ctx.measureText(labelText).width;
            ctx.fillRect(lx - 2, ly - 9, tw + 5, 12);
            ctx.fillStyle = isSel ? '#ffffff' : '#e2e8f0';
            ctx.fillText(labelText, lx + 1, ly);
          }
        }
      }

      screenPointsRef.current = visiblePoints;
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
    for (const pt of screenPointsRef.current) {
      const d = Math.hypot(pt.x - mx, pt.y - my);
      if (d < bestDist) {
        bestDist = d;
        best = pt.flight;
      }
    }
    return { flight: best, mx, my };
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
    if (hit?.flight) {
      setHovered(hit.flight);
      setCursorPos({ x: hit.mx, y: hit.my });
    } else {
      setHovered(null);
    }
  };

  const handlePointerUp = (e) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!wasMoved) {
      const hit = findNearest(e.clientX, e.clientY);
      if (hit?.flight && onSelectFlight) {
        onSelectFlight(hit.flight);
      }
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
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    scaleFactorRef.current = Math.max(0.75, Math.min(4.8, scaleFactorRef.current * factor));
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
        onPointerLeave={() => {
          dragRef.current.active = false;
          setHovered(null);
        }}
      />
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
