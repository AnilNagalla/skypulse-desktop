// Pure-local airport-to-airport great-circle track resolver.
// Always prefers real resolved origin/destination routes when available; for live
// ADS-B flights whose published route hasn't been fetched yet, picks the best
// major airport hub behind (origin) and ahead (destination) along the aircraft's
// actual live heading so full trajectory lines render with zero extra API calls.

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const GLOBAL_HUBS = [
  // North America
  { iata: 'ATL', lat: 33.6407, lon: -84.4277 },
  { iata: 'LAX', lat: 33.9416, lon: -118.4085 },
  { iata: 'ORD', lat: 41.9742, lon: -87.9073 },
  { iata: 'DFW', lat: 32.8998, lon: -97.0403 },
  { iata: 'DEN', lat: 39.8561, lon: -104.6737 },
  { iata: 'JFK', lat: 40.6413, lon: -73.7781 },
  { iata: 'EWR', lat: 40.6895, lon: -74.1745 },
  { iata: 'SFO', lat: 37.6213, lon: -122.379 },
  { iata: 'SEA', lat: 47.4502, lon: -122.3088 },
  { iata: 'MIA', lat: 25.7959, lon: -80.287 },
  { iata: 'BOS', lat: 42.3656, lon: -71.0096 },
  { iata: 'IAH', lat: 29.9902, lon: -95.3368 },
  { iata: 'IAD', lat: 38.9531, lon: -77.4565 },
  { iata: 'PHX', lat: 33.4342, lon: -112.0116 },
  { iata: 'LAS', lat: 36.084, lon: -115.1537 },
  { iata: 'YYZ', lat: 43.6777, lon: -79.6248 },
  { iata: 'YVR', lat: 49.1947, lon: -123.1792 },
  { iata: 'YUL', lat: 45.4706, lon: -73.7408 },
  { iata: 'MEX', lat: 19.4363, lon: -99.0721 },
  { iata: 'ANC', lat: 61.1743, lon: -149.998 },
  { iata: 'HNL', lat: 21.3187, lon: -157.9225 },
  // Europe
  { iata: 'LHR', lat: 51.47, lon: -0.4543 },
  { iata: 'MAN', lat: 53.3537, lon: -2.275 },
  { iata: 'DUB', lat: 53.4264, lon: -6.2499 },
  { iata: 'CDG', lat: 49.0097, lon: 2.5479 },
  { iata: 'AMS', lat: 52.3105, lon: 4.7683 },
  { iata: 'FRA', lat: 50.0379, lon: 8.5622 },
  { iata: 'MUC', lat: 48.3537, lon: 11.775 },
  { iata: 'BER', lat: 52.3667, lon: 13.5033 },
  { iata: 'ZRH', lat: 47.4582, lon: 8.5555 },
  { iata: 'VIE', lat: 48.1103, lon: 16.5697 },
  { iata: 'MAD', lat: 40.4983, lon: -3.5676 },
  { iata: 'BCN', lat: 41.2974, lon: 2.0833 },
  { iata: 'LIS', lat: 38.7742, lon: -9.1342 },
  { iata: 'FCO', lat: 41.8003, lon: 12.2389 },
  { iata: 'MXP', lat: 45.63, lon: 8.7231 },
  { iata: 'ATH', lat: 37.9364, lon: 23.9445 },
  { iata: 'IST', lat: 41.2753, lon: 28.7519 },
  { iata: 'CPH', lat: 55.618, lon: 12.656 },
  { iata: 'ARN', lat: 59.6498, lon: 17.9238 },
  { iata: 'OSL', lat: 60.1939, lon: 11.1004 },
  { iata: 'HEL', lat: 60.3172, lon: 24.9633 },
  { iata: 'WAW', lat: 52.1657, lon: 20.9671 },
  { iata: 'KEF', lat: 63.985, lon: -22.6056 },
  // Middle East & South Asia
  { iata: 'DXB', lat: 25.2532, lon: 55.3657 },
  { iata: 'DOH', lat: 25.2731, lon: 51.6081 },
  { iata: 'AUH', lat: 24.433, lon: 54.6511 },
  { iata: 'RUH', lat: 24.9576, lon: 46.6988 },
  { iata: 'JED', lat: 21.6796, lon: 39.1565 },
  { iata: 'TLV', lat: 32.0055, lon: 34.8854 },
  { iata: 'KHI', lat: 24.9065, lon: 67.1608 },
  { iata: 'LHE', lat: 31.5216, lon: 74.4036 },
  { iata: 'ISB', lat: 33.549, lon: 72.8257 },
  { iata: 'DEL', lat: 28.5562, lon: 77.1 },
  { iata: 'BOM', lat: 19.0896, lon: 72.8656 },
  { iata: 'BLR', lat: 13.1986, lon: 77.7066 },
  { iata: 'HYD', lat: 17.2403, lon: 78.4294 },
  { iata: 'MAA', lat: 12.9941, lon: 80.1709 },
  { iata: 'CCU', lat: 22.6547, lon: 88.4467 },
  { iata: 'DAC', lat: 23.8433, lon: 90.3978 },
  { iata: 'CMB', lat: 7.1808, lon: 79.8841 },
  // East & Southeast Asia
  { iata: 'SIN', lat: 1.3644, lon: 103.9915 },
  { iata: 'KUL', lat: 2.7456, lon: 101.7099 },
  { iata: 'BKK', lat: 13.69, lon: 100.7501 },
  { iata: 'CGK', lat: -6.1256, lon: 106.6559 },
  { iata: 'MNL', lat: 14.5086, lon: 121.0198 },
  { iata: 'SGN', lat: 10.8188, lon: 106.652 },
  { iata: 'HKG', lat: 22.308, lon: 113.9185 },
  { iata: 'TPE', lat: 25.0777, lon: 121.2328 },
  { iata: 'PVG', lat: 31.1443, lon: 121.8083 },
  { iata: 'PEK', lat: 40.0799, lon: 116.6031 },
  { iata: 'CAN', lat: 23.3924, lon: 113.2988 },
  { iata: 'HND', lat: 35.5494, lon: 139.7798 },
  { iata: 'NRT', lat: 35.772, lon: 140.3929 },
  { iata: 'ICN', lat: 37.4602, lon: 126.4407 },
  // Oceania
  { iata: 'SYD', lat: -33.9399, lon: 151.1753 },
  { iata: 'MEL', lat: -37.669, lon: 144.841 },
  { iata: 'BNE', lat: -27.3842, lon: 153.1175 },
  { iata: 'PER', lat: -31.9403, lon: 115.9672 },
  { iata: 'AKL', lat: -37.0082, lon: 174.785 },
  // Africa
  { iata: 'CAI', lat: 30.1219, lon: 31.4056 },
  { iata: 'CMN', lat: 33.3675, lon: -7.5899 },
  { iata: 'ADD', lat: 8.9779, lon: 38.7993 },
  { iata: 'LOS', lat: 6.5774, lon: 3.3212 },
  { iata: 'NBO', lat: -1.3192, lon: 36.9278 },
  { iata: 'JNB', lat: -26.1367, lon: 28.2411 },
  { iata: 'CPT', lat: -33.9715, lon: 18.6021 },
  // South America
  { iata: 'GRU', lat: -23.4356, lon: -46.4731 },
  { iata: 'GIG', lat: -22.8099, lon: -43.2506 },
  { iata: 'EZE', lat: -34.8222, lon: -58.5358 },
  { iata: 'SCL', lat: -33.393, lon: -70.7858 },
  { iata: 'BOG', lat: 4.7016, lon: -74.1469 },
  { iata: 'LIM', lat: -12.0219, lon: -77.1143 },
  { iata: 'PTY', lat: 9.0714, lon: -79.3835 },
];

function bearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = lat1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const dL = (lon2 - lon1) * DEG2RAD;
  const y = Math.sin(dL) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dL);
  return (Math.atan2(y, x) * RAD2DEG + 360) % 360;
}

function angleDiff(a, b) {
  let d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function distKm(lat1, lon1, lat2, lon2) {
  const s1 = Math.sin(((lat2 - lat1) * DEG2RAD) / 2);
  const s2 = Math.sin(((lon2 - lon1) * DEG2RAD) / 2);
  const h = s1 * s1 + Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * s2 * s2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const estimateCache = new Map();

export function resolveFlightArc(flight, resolvedRoutes = {}) {
  if (!flight || !Number.isFinite(flight.lat) || !Number.isFinite(flight.lon)) return null;

  // 1. Always prefer real resolved origin/destination route (clicked/cached or simulated)
  const resolved = resolvedRoutes?.[flight.icao24];
  if (resolved?.origin?.lat != null && resolved?.dest?.lat != null) {
    return { origin: resolved.origin, dest: resolved.dest, estimated: false };
  }
  if (flight.origin?.lat != null && flight.dest?.lat != null) {
    return { origin: flight.origin, dest: flight.dest, estimated: false };
  }

  // 2. Skip parked / ground aircraft for estimated arcs
  if (flight.onGround) return null;

  const cached = estimateCache.get(flight.icao24);
  if (cached) return cached;

  const hdg = Number.isFinite(flight.heading) ? flight.heading : 90;
  const revHdg = (hdg + 180) % 360;
  const isLongHaul = (flight.altitudeFt || 0) >= 31000;
  const targetDist = isLongHaul ? 2800 : 850;

  let bestOrigin = null;
  let bestOriginScore = Infinity;
  let bestDest = null;
  let bestDestScore = Infinity;

  for (const hub of GLOBAL_HUBS) {
    const d = distKm(flight.lat, flight.lon, hub.lat, hub.lon);
    if (d < 40 || d > 9500) continue;

    const brg = bearingDeg(flight.lat, flight.lon, hub.lat, hub.lon);
    const diffBack = angleDiff(brg, revHdg);
    const diffFwd = angleDiff(brg, hdg);

    if (diffBack < 58) {
      const score = diffBack * 38 + Math.abs(d - targetDist * 0.85);
      if (score < bestOriginScore) {
        bestOriginScore = score;
        bestOrigin = hub;
      }
    }
    if (diffFwd < 58) {
      const score = diffFwd * 38 + Math.abs(d - targetDist * 0.95);
      if (score < bestDestScore) {
        bestDestScore = score;
        bestDest = hub;
      }
    }
  }

  if (!bestOrigin || !bestDest || bestOrigin.iata === bestDest.iata) {
    return null;
  }

  const arc = { origin: bestOrigin, dest: bestDest, estimated: true };
  if (estimateCache.size > 4000) estimateCache.clear();
  estimateCache.set(flight.icao24, arc);
  return arc;
}
