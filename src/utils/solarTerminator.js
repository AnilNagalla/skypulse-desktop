// Pure-local real-time Day / Night solar terminator calculation (zero external APIs).
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function getSubsolarPoint(date = new Date()) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;

  // Mean longitude & anomaly of the Sun (degrees)
  const L = (280.460 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * DEG2RAD;

  // Ecliptic longitude & obliquity
  const lambda = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * DEG2RAD;
  const epsilon = (23.439 - 0.0000004 * n) * DEG2RAD;

  // Declination (subsolar latitude)
  const decRad = Math.asin(Math.sin(epsilon) * Math.sin(lambda));
  const decDeg = decRad * RAD2DEG;

  // Equation of time approximation & Greenwich hour angle (subsolar longitude)
  const utHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  const subsolarLon = ((12 - utHours) * 15 + 540) % 360 - 180;

  return { lat: decDeg, lon: subsolarLon };
}

/**
 * Returns the antisolar point (center of Earth's night hemisphere)
 * for drawing a crisp night-side shadow circle on the 3D globe or Leaflet maps.
 */
export function getNightCenter(date = new Date()) {
  const sun = getSubsolarPoint(date);
  let lon = sun.lon + 180;
  if (lon > 180) lon -= 360;
  return { lat: -sun.lat, lon };
}

/**
 * Builds a closed [lat, lon] polygon covering the night hemisphere for Leaflet 2D maps.
 */
export function buildNightPolygonLatLngs(date = new Date(), steps = 72) {
  const sun = getSubsolarPoint(date);
  const dec = sun.lat * DEG2RAD;
  const safeTanDec = Math.abs(Math.tan(dec)) < 1e-4 ? (dec >= 0 ? 1e-4 : -1e-4) : Math.tan(dec);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const lon = -180 + (360 * i) / steps;
    const ha = (lon - sun.lon) * DEG2RAD;
    const lat = Math.atan(-Math.cos(ha) / safeTanDec) * RAD2DEG;
    pts.push([Math.max(-85, Math.min(85, lat)), lon]);
  }

  // Close along the pole that is in darkness
  const darkPole = sun.lat >= 0 ? -85 : 85;
  pts.push([darkPole, 180]);
  pts.push([darkPole, -180]);
  return pts;
}
