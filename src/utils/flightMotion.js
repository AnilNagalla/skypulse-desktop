const EARTH_RADIUS_KM = 6371;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Great-circle dead-reckoning projection so aircraft glide continuously
 * between live ADS-B / WebSocket polls.
 */
export function projectFlightPosition(flight, nowMs = Date.now()) {
  if (!flight || flight.onGround || !Number.isFinite(flight.speedKts) || flight.speedKts < 15) {
    return { lat: flight.lat, lon: flight.lon };
  }
  const dtSec = Math.max(0, Math.min(35, (nowMs - (flight.updatedAt || nowMs)) / 1000));
  if (dtSec === 0) return { lat: flight.lat, lon: flight.lon };

  const distKm = (flight.speedKts * 1.852 * dtSec) / 3600;
  const angDist = distKm / EARTH_RADIUS_KM;
  const brng = (flight.heading || 0) * DEG2RAD;
  const lat1 = flight.lat * DEG2RAD;
  const lon1 = flight.lon * DEG2RAD;

  const sinLat2 =
    Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1),
      Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2),
    );

  // Normalize longitude to [-180, 180]
  let lonDeg = lon2 * RAD2DEG;
  if (lonDeg > 180) lonDeg -= 360;
  if (lonDeg < -180) lonDeg += 360;

  return { lat: lat2 * RAD2DEG, lon: lonDeg };
}

export function buildArcPoints(a, b, steps = 48) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return [];
  const lat1 = a.lat * DEG2RAD;
  const lon1 = a.lon * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;
  const lon2 = b.lon * DEG2RAD;

  const sinDLat = Math.sin((lat2 - lat1) / 2);
  const sinDLon = Math.sin((lon2 - lon1) / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const d = 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  if (d < 1e-6) return [[a.lat, a.lon], [b.lat, b.lon]];

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const A = Math.sin((1 - t) * d) / Math.sin(d);
    const B = Math.sin(t * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    pts.push([Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD2DEG, Math.atan2(y, x) * RAD2DEG]);
  }
  return pts;
}

export function altitudeColor(altitudeFt, isMilitary = false, isSelected = false) {
  if (isSelected) return '#ffffff';
  if (isMilitary) return '#c084fc';
  if (!altitudeFt || altitudeFt < 500) return '#94a3b8';
  if (altitudeFt < 10000) return '#34d399'; // Climb / Approach
  if (altitudeFt < 24000) return '#2dd4bf'; // Mid altitude
  if (altitudeFt < 35000) return '#38bdf8'; // High cruise
  return '#fbbf24'; // Flight level FL350+
}

export function drawPlaneGlyph(ctx, x, y, headingDeg, size, color, glow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((headingDeg || 0) * DEG2RAD);
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  // Sleek jet silhouette pointing North (0°)
  ctx.moveTo(0, -size * 1.15);
  ctx.lineTo(size * 0.22, -size * 0.35);
  ctx.lineTo(size * 1.05, size * 0.22);
  ctx.lineTo(size * 1.05, size * 0.44);
  ctx.lineTo(size * 0.24, size * 0.14);
  ctx.lineTo(size * 0.22, size * 0.72);
  ctx.lineTo(size * 0.56, size * 0.98);
  ctx.lineTo(size * 0.56, size * 1.12);
  ctx.lineTo(0, size * 0.92);
  ctx.lineTo(-size * 0.56, size * 1.12);
  ctx.lineTo(-size * 0.56, size * 0.98);
  ctx.lineTo(-size * 0.22, size * 0.72);
  ctx.lineTo(-size * 0.24, size * 0.14);
  ctx.lineTo(-size * 1.05, size * 0.44);
  ctx.lineTo(-size * 1.05, size * 0.22);
  ctx.lineTo(-size * 0.22, -size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function formatAltitude(ft) {
  if (!Number.isFinite(ft)) return '—';
  if (ft <= 100) return 'GND';
  return `${ft.toLocaleString('en-US')} ft`;
}

export function formatEta(minutes) {
  if (!Number.isFinite(minutes)) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatClockLocal(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function drawShipGlyph(ctx, x, y, headingDeg, size, color, isNavy = false, glow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((headingDeg || 0) * DEG2RAD);
  if (glow || isNavy) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow ? 12 : 6;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  // Pointed vessel hull pointing North (0°)
  ctx.moveTo(0, -size * 1.35);
  ctx.lineTo(size * 0.52, -size * 0.45);
  ctx.lineTo(size * 0.52, size * 1.0);
  ctx.lineTo(-size * 0.52, size * 1.0);
  ctx.lineTo(-size * 0.52, -size * 0.45);
  ctx.closePath();
  ctx.fill();
  if (isNavy) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTrainGlyph(ctx, x, y, size, color, glow = false) {
  ctx.save();
  ctx.translate(x, y);
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 11;
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = '#050a14';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-size * 0.9, -size * 0.65, size * 1.8, size * 1.3, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
