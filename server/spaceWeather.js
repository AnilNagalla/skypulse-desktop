// Free zero-key endpoints for RainViewer weather radar, live ISS tracking, and airport METAR.

let rainViewerCache = { ts: 0, data: null };
let issCache = { ts: 0, data: null };
const issTrail = []; // [[lat, lon, ts], ...]
const metarCache = new Map(); // ICAO -> { ts, data }

const RAINVIEWER_TTL_MS = 5 * 60 * 1000;
const ISS_TTL_MS = 8 * 1000;
const METAR_TTL_MS = 10 * 60 * 1000;

async function fetchJson(url, timeoutMs = 4500) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'WorldRadar/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getWeatherRadarMeta() {
  const now = Date.now();
  if (rainViewerCache.data && now - rainViewerCache.ts < RAINVIEWER_TTL_MS) {
    return rainViewerCache.data;
  }
  try {
    const json = await fetchJson('https://api.rainviewer.com/public/weather-maps.json', 5000);
    const past = Array.isArray(json?.radar?.past) ? json.radar.past : [];
    const latest = past[past.length - 1] || null;
    const host = json?.host || 'https://tilecache.rainviewer.com';
    const tileUrl = latest?.path ? `${host}${latest.path}/512/{z}/{x}/{y}/2/1_1.png` : null;
    const globeBaseUrl = latest?.path ? `${host}${latest.path}/256/2` : null;
    const data = {
      ok: Boolean(tileUrl),
      host,
      tileUrl,
      globeBaseUrl,
      nexradUrl: 'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png',
      radarTime: latest?.time ? latest.time * 1000 : now,
      generatedAt: json?.generated ? json.generated * 1000 : now,
    };
    rainViewerCache = { ts: now, data };
    return data;
  } catch (err) {
    return rainViewerCache.data || { ok: false, tileUrl: null, error: err.message };
  }
}

export async function getSpaceData() {
  const now = Date.now();
  if (issCache.data && now - issCache.ts < ISS_TTL_MS) {
    return issCache.data;
  }
  try {
    const iss = await fetchJson('https://api.wheretheiss.at/v1/satellites/25544', 5000);
    const lat = Number(iss.latitude);
    const lon = Number(iss.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const last = issTrail[issTrail.length - 1];
      if (!last || Math.abs(lat - last[0]) > 0.08 || Math.abs(lon - last[1]) > 0.08) {
        issTrail.push([lat, lon, now]);
        if (issTrail.length > 80) issTrail.shift();
      }
      const data = {
        ok: true,
        satellites: [
          {
            id: 'iss-25544',
            name: 'ISS (ZARYA)',
            noradId: 25544,
            lat,
            lon,
            altitudeKm: Math.round(Number(iss.altitude) || 420),
            velocityKmh: Math.round(Number(iss.velocity) || 27550),
            footprintKm: Math.round(Number(iss.footprint) || 4500),
            visibility: iss.visibility || 'daylight',
            trail: issTrail.map(([la, lo]) => [la, lo]),
            updatedAt: now,
          },
        ],
        ts: now,
      };
      issCache = { ts: now, data };
      return data;
    }
  } catch (err) {
    if (issCache.data) return issCache.data;
    return { ok: false, satellites: [], error: err.message, ts: now };
  }
  return { ok: false, satellites: [], ts: now };
}

export async function getAirportMetar(icao) {
  const code = String(icao || '').toUpperCase().trim();
  if (!/^[A-Z]{4}$/.test(code)) return null;
  const now = Date.now();
  const cached = metarCache.get(code);
  if (cached && now - cached.ts < METAR_TTL_MS) {
    return cached.data;
  }
  try {
    const arr = await fetchJson(`https://aviationweather.gov/api/data/metar?ids=${code}&format=json`, 3000);
    const m = Array.isArray(arr) ? arr[0] : null;
    const data = m
      ? {
          icao: m.icaoId || code,
          rawOb: m.rawOb || null,
          fltCat: m.fltCat || null,
          tempC: Number.isFinite(Number(m.temp)) ? Number(m.temp) : null,
          windDir: m.wdir ?? null,
          windSpdKts: Number.isFinite(Number(m.wspd)) ? Number(m.wspd) : null,
          visib: m.visib ?? null,
          wxString: m.wxString || null,
          reportTime: m.reportTime || null,
        }
      : null;
    metarCache.set(code, { ts: now, data });
    return data;
  } catch {
    metarCache.set(code, { ts: now, data: null });
    return null;
  }
}
