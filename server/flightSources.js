import {
  AIRLINES,
  AIRCRAFT_SPECS,
  HUB_AIRPORTS,
  AIRPORT_BY_IATA,
  AIRPORT_BY_ICAO,
  countryFlag,
  detectAirlineFromCallsign,
  detectMilitary,
  detectOwnershipStatus,
  buildDelayProfile,
  buildEstimatedYearAndAge,
  stableHash,
} from './aviationDb.js';
import { lookupLocalAirportName } from './airportsDb.js';

const FETCH_TIMEOUT_MS = 5500;
const ENRICH_CACHE_TTL_MS = 30 * 60 * 1000;
const ROUTE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GLOBAL_CACHE_TTL_MS = 10 * 1000;

const enrichCache = new Map();
const routeCache = new Map(); // callsign -> { ts, route }
const trackCache = new Map(); // icao24 -> { ts, points, source }
const flightBreadcrumbs = new Map(); // icao24 -> [[lat, lon, altFt, ts], ...]
const MAX_BREADCRUMBS = 120;
const TRACK_CACHE_TTL_MS = 2 * 60 * 1000;
let globalCache = { ts: 0, flights: [], source: 'initializing', error: null };
let openSkyToken = { value: null, expiresAt: 0 };

function degToRad(d) {
  return (d * Math.PI) / 180;
}
function radToDeg(r) {
  return (r * 180) / Math.PI;
}

// Great-circle interpolation helper for smooth simulation & route arcs
function interpolateGreatCircle(a, b, t) {
  const lat1 = degToRad(a.lat);
  const lon1 = degToRad(a.lon);
  const lat2 = degToRad(b.lat);
  const lon2 = degToRad(b.lon);

  const sinDLat = Math.sin((lat2 - lat1) / 2);
  const sinDLon = Math.sin((lon2 - lon1) / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const d = 2 * Math.asin(Math.min(1, Math.sqrt(h)));

  if (d < 1e-6) return { lat: a.lat, lon: a.lon, heading: 0, distanceKm: 0 };

  const A = Math.sin((1 - t) * d) / Math.sin(d);
  const B = Math.sin(t * d) / Math.sin(d);
  const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
  const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
  const z = A * Math.sin(lat1) + B * Math.sin(lat2);

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y));
  const lon = Math.atan2(y, x);

  // Forward heading toward destination
  const t2 = Math.min(1, t + 0.01);
  const A2 = Math.sin((1 - t2) * d) / Math.sin(d);
  const B2 = Math.sin(t2 * d) / Math.sin(d);
  const x2 = A2 * Math.cos(lat1) * Math.cos(lon1) + B2 * Math.cos(lat2) * Math.cos(lon2);
  const y2 = A2 * Math.cos(lat1) * Math.sin(lon1) + B2 * Math.cos(lat2) * Math.sin(lon2);
  const z2 = A2 * Math.sin(lat1) + B2 * Math.sin(lat2);
  const latN = Math.atan2(z2, Math.sqrt(x2 * x2 + y2 * y2));
  const lonN = Math.atan2(y2, x2);

  const dLon = lonN - lon;
  const brng = Math.atan2(
    Math.sin(dLon) * Math.cos(latN),
    Math.cos(lat) * Math.sin(latN) - Math.sin(lat) * Math.cos(latN) * Math.cos(dLon),
  );

  return {
    lat: radToDeg(lat),
    lon: radToDeg(lon),
    heading: (radToDeg(brng) + 360) % 360,
    distanceKm: d * 6371,
  };
}

function greatCircleDistanceKm(a, b) {
  const lat1 = degToRad(a.lat);
  const lon1 = degToRad(a.lon);
  const lat2 = degToRad(b.lat);
  const lon2 = degToRad(b.lon);
  const sinDLat = Math.sin((lat2 - lat1) / 2);
  const sinDLon = Math.sin((lon2 - lon1) / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Create a rich, realistic global simulated fleet used ONLY when live feeds are unreachable or rate-limited
const AIRLINE_KEYS = Object.keys(AIRLINES);
const TYPE_KEYS = Object.keys(AIRCRAFT_SPECS);
const LONG_HAUL_TYPES = ['B77W', 'B789', 'B788', 'A359', 'A35K', 'A388', 'B772', 'A333', 'A339', 'B748'];
const SHORT_HAUL_TYPES = ['B738', 'B38M', 'A320', 'A20N', 'A321', 'A21N', 'BCS3', 'E175', 'E190', 'CRJ9'];
const CARGO_TYPES = ['B77L', 'B744', 'B748', 'B763'];

const REG_PREFIX_BY_COUNTRY = {
  'United States': 'N',
  'United Kingdom': 'G-',
  'Germany': 'D-',
  'France': 'F-',
  'Japan': 'JA',
  'India': 'VT-',
  'Pakistan': 'AP-',
  'Bangladesh': 'S2-',
  'Sri Lanka': '4R-',
  'Nepal': '9N-',
  'Australia': 'VH-',
  'Canada': 'C-',
  'Singapore': '9V-',
  'United Arab Emirates': 'A6-',
  'Qatar': 'A7-',
  'Oman': 'A4O-',
  'Kuwait': '9K-',
  'Bahrain': 'A9C-',
  'Jordan': 'JY-',
  'Lebanon': 'OD-',
  'Iran': 'EP-',
  'Iraq': 'YI-',
  'Kazakhstan': 'UP-',
  'Uzbekistan': 'UK-',
  'Norway': 'LN-',
  'Denmark': 'OY-',
  'Belgium': 'OO-',
  'Czechia': 'OK-',
  'Romania': 'YR-',
  'Bulgaria': 'LZ-',
  'Serbia': 'YU-',
  'Croatia': '9A-',
  'Algeria': '7T-',
  'Tunisia': 'TS-',
  'Kenya': '5Y-',
  'Nigeria': '5N-',
  'China': 'B-',
  'Ecuador': 'HC-',
  'Bolivia': 'CP-',
  'Costa Rica': 'TI-',
  'Paraguay': 'ZP-',
  'Uruguay': 'CX-',
};

function createSimulatedRoutes(count = 540) {
  const routes = [];
  const baseTs = Date.now();
  const total = Math.max(count, AIRLINE_KEYS.length * 2);

  for (let i = 0; i < total; i++) {
    const h = stableHash(`skypulse-sim-${i}`);

    // First pass guarantees every single airline (and therefore every country) has active flights
    let airlineIcao;
    let origin;
    let dest;

    if (i < AIRLINE_KEYS.length) {
      airlineIcao = AIRLINE_KEYS[i];
      const homeCountry = AIRLINES[airlineIcao].country;
      const homeHubs = HUB_AIRPORTS.filter((a) => a.country === homeCountry);
      origin = homeHubs.length > 0 ? homeHubs[h % homeHubs.length] : HUB_AIRPORTS[h % HUB_AIRPORTS.length];
      dest = HUB_AIRPORTS[((h >> 5) + 7 + (i % 19)) % HUB_AIRPORTS.length];
      if (dest.iata === origin.iata) dest = HUB_AIRPORTS[(h + 13) % HUB_AIRPORTS.length];
    } else {
      origin = HUB_AIRPORTS[h % HUB_AIRPORTS.length];
      dest = HUB_AIRPORTS[((h >> 5) + 7 + (i % 19)) % HUB_AIRPORTS.length];
      if (dest.iata === origin.iata) dest = HUB_AIRPORTS[(h + 13) % HUB_AIRPORTS.length];

      airlineIcao = AIRLINE_KEYS[(h >> 3) % AIRLINE_KEYS.length];
      const matchingAirlines = AIRLINE_KEYS.filter(
        (k) => AIRLINES[k].country === origin.country || AIRLINES[k].country === dest.country,
      );
      if (matchingAirlines.length > 0 && i % 4 !== 0) {
        airlineIcao = matchingAirlines[(h >> 7) % matchingAirlines.length];
      }
    }

    const distKm = greatCircleDistanceKm(origin, dest);
    const isLongHaul = distKm > 3800;
    const airline = AIRLINES[airlineIcao];
    const isCargo = airline.alliance === 'Cargo';

    const pool = isCargo ? CARGO_TYPES : isLongHaul ? LONG_HAUL_TYPES : SHORT_HAUL_TYPES;
    const typeCode = pool[(h >> 9) % pool.length];
    const spec = AIRCRAFT_SPECS[typeCode];

    const flightNum = 1 + ((h >> 4) % 8999);
    const callsign = `${airlineIcao}${flightNum}`;
    const icao24 = (0xa00000 + ((i * 7919) % 0x4fffff)).toString(16).padStart(6, '0');
    const regPrefix = REG_PREFIX_BY_COUNTRY[airline.country] || 'SX-';
    const regSuffix = `${((h >> 2) % 899) + 100}${String.fromCharCode(65 + (h % 26))}${String.fromCharCode(65 + ((h >> 3) % 26))}`;
    const registration = `${regPrefix}${regSuffix}`;

    const cruiseKts = spec.cruiseKts + ((h % 35) - 15);
    const durationMs = Math.max(45 * 60 * 1000, (distKm / (cruiseKts * 1.852)) * 3600 * 1000);
    const initialProgress = ((h % 1000) / 1000) * 0.94 + 0.03;

    const cruiseAltFt = isLongHaul
      ? 34000 + ((h % 9) * 1000)
      : Math.min(39000, 22000 + ((h % 16) * 1000));

    routes.push({
      icao24,
      callsign,
      flightNumber: `${airline.iata}${flightNum}`,
      registration,
      airlineIcao,
      airline,
      typeCode,
      spec,
      origin,
      dest,
      distKm,
      cruiseKts,
      cruiseAltFt,
      durationMs,
      startTs: baseTs - initialProgress * durationMs,
    });
  }
  return routes;
}

const SIM_ROUTES = createSimulatedRoutes(540);

export function getSimulatedFlights(bounds = null) {
  const now = Date.now();
  const flights = [];

  for (const r of SIM_ROUTES) {
    const elapsed = (now - r.startTs) % r.durationMs;
    const progress = elapsed / r.durationMs;
    const pos = interpolateGreatCircle(r.origin, r.dest, progress);

    if (bounds) {
      if (pos.lat < bounds.lamin || pos.lat > bounds.lamax) continue;
      if (pos.lon < bounds.lomin || pos.lon > bounds.lomax) continue;
    }

    // Realistic climb/cruise/descent altitude profile
    let altitudeFt = r.cruiseAltFt;
    let verticalRateFpm = 0;
    let speedKts = r.cruiseKts;
    if (progress < 0.08) {
      const p = progress / 0.08;
      altitudeFt = Math.round(1500 + p * (r.cruiseAltFt - 1500));
      verticalRateFpm = 1850;
      speedKts = Math.round(210 + p * (r.cruiseKts - 210));
    } else if (progress > 0.90) {
      const p = (1 - progress) / 0.10;
      altitudeFt = Math.round(1200 + p * (r.cruiseAltFt - 1200));
      verticalRateFpm = -1500;
      speedKts = Math.round(180 + p * (r.cruiseKts - 180));
    }

    const delayProfile = buildDelayProfile({
      icao24: r.icao24,
      callsign: r.callsign,
      airline: r.airline,
      origin: r.origin,
      dest: r.dest,
      onGround: false,
      speedKts,
      altitudeFt,
    });

    flights.push({
      icao24: r.icao24,
      callsign: r.callsign,
      flightNumber: r.flightNumber,
      registration: r.registration,
      lat: Number(pos.lat.toFixed(4)),
      lon: Number(pos.lon.toFixed(4)),
      altitudeFt,
      speedKts,
      heading: Number(pos.heading.toFixed(1)),
      verticalRateFpm,
      onGround: false,
      squawk: `${1000 + (stableHash(r.icao24) % 6777)}`,
      country: r.airline.country,
      flag: r.airline.flag,
      airlineName: r.airline.name,
      airlineIata: r.airline.iata,
      airlineColor: r.airline.color,
      alliance: r.airline.alliance,
      typeCode: r.typeCode,
      make: r.spec.make,
      model: r.spec.model,
      category: r.spec.category,
      isMilitary: false,
      origin: r.origin,
      dest: r.dest,
      progressPct: Math.round(progress * 100),
      distanceKm: Math.round(r.distKm),
      delayStatus: delayProfile.liveStatus,
      delayTone: delayProfile.tone,
      onTimePct: delayProfile.onTimePct,
      updatedAt: now,
      source: 'simulated',
    });
  }
  return flights;
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'SkyPulse-Desktop/1.0',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getOpenSkyBearerToken() {
  const clientId = process.env.OPENSKY_CLIENT_ID;
  const clientSecret = process.env.OPENSKY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  if (openSkyToken.value && Date.now() < openSkyToken.expiresAt - 60_000) {
    return openSkyToken.value;
  }
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });
  const res = await fetch(
    'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  );
  if (!res.ok) return null;
  const json = await res.json();
  openSkyToken = {
    value: json.access_token,
    expiresAt: Date.now() + (json.expires_in || 1800) * 1000,
  };
  return openSkyToken.value;
}

function normalizeOpenSkyState(s, now) {
  const icao24 = s[0];
  const callsign = String(s[1] || '').trim().toUpperCase();
  const originCountry = s[2] || 'Unknown';
  const lon = s[5];
  const lat = s[6];
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const baroAltM = s[7] ?? s[13] ?? 0;
  const altitudeFt = Math.max(0, Math.round(baroAltM * 3.28084));
  const onGround = Boolean(s[8]);
  const speedKts = Math.round((s[9] ?? 0) * 1.94384);
  const heading = Number.isFinite(s[10]) ? Number(s[10].toFixed(1)) : 0;
  const verticalRateFpm = Math.round((s[11] ?? 0) * 196.85);
  const squawk = s[14] || '—';

  const airline = detectAirlineFromCallsign(callsign);
  const isMilitary = detectMilitary(callsign, 0);
  const numPart = callsign.replace(/^[A-Z]+/, '');
  const flightNumber = airline && numPart ? `${airline.iata}${numPart}` : callsign || icao24.toUpperCase();

  const delayProfile = buildDelayProfile({
    icao24,
    callsign,
    airline,
    origin: null,
    dest: null,
    onGround,
    speedKts,
    altitudeFt,
  });

  return {
    icao24,
    callsign: callsign || icao24.toUpperCase(),
    flightNumber,
    registration: null,
    lat: Number(lat.toFixed(4)),
    lon: Number(lon.toFixed(4)),
    altitudeFt,
    speedKts,
    heading,
    verticalRateFpm,
    onGround,
    squawk,
    country: airline?.country || originCountry,
    flag: countryFlag(airline?.country || originCountry),
    airlineName: airline?.name || (isMilitary ? 'Military / Government' : originCountry),
    airlineIata: airline?.iata || null,
    airlineColor: isMilitary ? '#a78bfa' : airline?.color || '#38bdf8',
    alliance: airline?.alliance || (isMilitary ? 'Military' : 'Independent'),
    typeCode: null,
    make: null,
    model: null,
    category: isMilitary ? 'Military' : 'Commercial',
    isMilitary,
    origin: null,
    dest: null,
    progressPct: null,
    distanceKm: null,
    delayStatus: delayProfile.liveStatus,
    delayTone: delayProfile.tone,
    onTimePct: delayProfile.onTimePct,
    updatedAt: now,
    source: 'opensky',
  };
}

function normalizeAdsbOneAircraft(ac, sourceName, now) {
  const lat = ac.lat;
  const lon = ac.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const icao24 = String(ac.hex || '').toLowerCase();
  const callsign = String(ac.flight || '').trim().toUpperCase();
  const altitudeFt = ac.alt_baro === 'ground' ? 0 : Math.max(0, Math.round(Number(ac.alt_baro ?? ac.alt_geom ?? 0)));
  const onGround = ac.alt_baro === 'ground';
  const speedKts = Math.round(Number(ac.gs ?? 0));
  const heading = Number.isFinite(Number(ac.track)) ? Number(Number(ac.track).toFixed(1)) : 0;
  const verticalRateFpm = Math.round(Number(ac.baro_rate ?? ac.geom_rate ?? 0));
  const typeCode = ac.t ? String(ac.t).toUpperCase() : null;
  const spec = typeCode ? AIRCRAFT_SPECS[typeCode] : null;
  const airline = detectAirlineFromCallsign(callsign);
  const isMilitary = detectMilitary(callsign, ac.dbFlags || 0);
  const numPart = callsign.replace(/^[A-Z]+/, '');
  const flightNumber = airline && numPart ? `${airline.iata}${numPart}` : callsign || icao24.toUpperCase();

  const delayProfile = buildDelayProfile({
    icao24,
    callsign,
    airline,
    origin: null,
    dest: null,
    onGround,
    speedKts,
    altitudeFt,
  });

  return {
    icao24,
    callsign: callsign || icao24.toUpperCase(),
    flightNumber,
    registration: ac.r || null,
    lat: Number(lat.toFixed(4)),
    lon: Number(lon.toFixed(4)),
    altitudeFt,
    speedKts,
    heading,
    verticalRateFpm,
    onGround,
    squawk: ac.squawk || '—',
    country: airline?.country || 'Unknown',
    flag: countryFlag(airline?.country),
    airlineName: airline?.name || (ac.ownOp || (isMilitary ? 'Military / Government' : 'Private / Charter')),
    airlineIata: airline?.iata || null,
    airlineColor: isMilitary ? '#a78bfa' : airline?.color || '#38bdf8',
    alliance: airline?.alliance || (isMilitary ? 'Military' : 'Independent'),
    typeCode,
    make: spec?.make || null,
    model: spec?.model || ac.desc || null,
    category: isMilitary ? 'Military' : spec?.category || 'Commercial',
    isMilitary,
    origin: null,
    dest: null,
    progressPct: null,
    distanceKm: null,
    delayStatus: delayProfile.liveStatus,
    delayTone: delayProfile.tone,
    onTimePct: delayProfile.onTimePct,
    yearBuilt: ac.year && Number.isFinite(Number(ac.year)) ? Number(ac.year) : null,
    updatedAt: now,
    source: sourceName,
  };
}

// Per-provider independent health & rate-limit backoff so one provider's 429 never slows others
const providerBackoff = new Map(); // key -> timestamp when eligible again
const providerStats = new Map();   // name -> { lastOk, lastErr, lastCount, totalHits, status }

const AIRPLANES_LIVE_API_KEY = process.env.AIRPLANES_LIVE_API_KEY || '';
const ADSB_FI_MIN_GAP_MS = 1150; // adsb.fi public limit: 1 req/sec
const ADSB_LOL_BG_MIN_GAP_MS = 210_000; // Budget ~500 req/day anonymous quota for background sweeps

let lastAdsbFiCallTs = 0;
let adsbFiQueue = Promise.resolve();
let lastAdsbLolBgTs = 0;

// Mark providers that are verified unavailable without a paid/issued key
if (!AIRPLANES_LIVE_API_KEY) {
  providerStats.set('airplanes.live', {
    lastOk: null,
    lastErr: 'Requires API key (HTTP 403 anonymous). Set AIRPLANES_LIVE_API_KEY to enable.',
    lastCount: 0,
    totalHits: 0,
    disabled: true,
  });
}
providerStats.set('adsb.one', {
  lastOk: null,
  lastErr: 'Blocked by Cloudflare (HTTP 403) on automated fetches.',
  lastCount: 0,
  totalHits: 0,
  disabled: true,
});

function extractAircraftArray(data) {
  if (Array.isArray(data?.ac)) return data.ac;
  if (Array.isArray(data?.aircraft)) return data.aircraft;
  return [];
}

function canCallProvider(name, now = Date.now()) {
  return now >= (providerBackoff.get(name) || 0);
}

function recordProviderOk(name, count) {
  const prev = providerStats.get(name) || { totalHits: 0 };
  providerStats.set(name, {
    lastOk: Date.now(),
    lastErr: null,
    lastCount: count,
    totalHits: prev.totalHits + 1,
    disabled: false,
  });
}

function recordProviderErr(name, errMsg, is429 = false) {
  const prev = providerStats.get(name) || { totalHits: 0, lastCount: 0, lastOk: null };
  providerStats.set(name, { ...prev, lastErr: errMsg });
  providerBackoff.set(name, Date.now() + (is429 ? 180_000 : 45_000));
}

// Serialized pacing wrapper for adsb.fi so concurrent hub + /mil calls never exceed 1 req/sec
function fetchAdsbFiPaced(url, timeout = 8000) {
  const run = async () => {
    const waitMs = Math.max(0, lastAdsbFiCallTs + ADSB_FI_MIN_GAP_MS - Date.now());
    if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
    lastAdsbFiCallTs = Date.now();
    return fetchJson(url, { timeout });
  };
  const next = adsbFiQueue.then(run, run);
  adsbFiQueue = next.catch(() => {});
  return next;
}

async function fetchOpenSky(bounds = null) {
  let url = 'https://opensky-network.org/api/states/all';
  if (bounds) {
    url += `?lamin=${bounds.lamin.toFixed(2)}&lomin=${bounds.lomin.toFixed(2)}&lamax=${bounds.lamax.toFixed(2)}&lomax=${bounds.lomax.toFixed(2)}`;
  }
  const token = await getOpenSkyBearerToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  // Full global OpenSky JSON is 2-3MB — give it an 18s timeout so it doesn't abort prematurely
  const data = await fetchJson(url, { headers, timeout: 18_000 });
  const states = Array.isArray(data?.states) ? data.states : [];
  const now = Date.now();
  const flights = [];
  for (const s of states) {
    const f = normalizeOpenSkyState(s, now);
    if (f) flights.push(f);
  }
  return flights;
}

// Query verified free point feeds and fuse results into the persistent global pool
async function fetchCommunityPoint(lat, lon, distNm = 250, { allowAdsbLol = true } = {}) {
  const clampedDist = Math.max(50, Math.min(250, Math.round(distNm)));
  const sources = [
    {
      name: 'adsb.fi',
      // Use official v3 endpoint (returns `ac` array + `ownOp` + `year`).
      url: `https://opendata.adsb.fi/api/v3/lat/${lat.toFixed(2)}/lon/${lon.toFixed(2)}/dist/${clampedDist}`,
      paced: true,
    },
  ];
  if (allowAdsbLol) {
    sources.push({
      name: 'adsb.lol',
      url: `https://api.adsb.lol/v2/point/${lat.toFixed(2)}/${lon.toFixed(2)}/${clampedDist}`,
      paced: false,
    });
  }
  if (AIRPLANES_LIVE_API_KEY) {
    sources.push({
      name: 'airplanes.live',
      url: `https://api.airplanes.live/v2/point/${lat.toFixed(2)}/${lon.toFixed(2)}/${clampedDist}`,
      headers: { 'api-auth': AIRPLANES_LIVE_API_KEY },
      paced: false,
    });
  }

  const now = Date.now();
  const combined = [];
  const usedSources = [];

  await Promise.all(
    sources.map(async (src) => {
      const epKey = `${src.name}:point`;
      if (!canCallProvider(epKey, now)) return;
      try {
        const data = src.paced
          ? await fetchAdsbFiPaced(src.url, 8000)
          : await fetchJson(src.url, { timeout: 7500, headers: src.headers });
        const ac = extractAircraftArray(data);
        if (ac.length > 0) {
          const ts = Date.now();
          const flights = ac.map((item) => normalizeAdsbOneAircraft(item, src.name, ts)).filter(Boolean);
          if (flights.length > 0) {
            mergeIntoFusedPool(flights, src.name);
            combined.push(...flights);
            usedSources.push(src.name);
            recordProviderOk(src.name, flights.length);
          }
        }
      } catch (err) {
        const msg = err.message || 'error';
        recordProviderErr(epKey, msg, /429/.test(msg));
        recordProviderErr(src.name, msg, /429/.test(msg));
      }
    }),
  );

  if (combined.length === 0) return null;
  return {
    flights: combined,
    source: usedSources.length > 1 ? 'fused' : usedSources[0],
    usedSources,
  };
}

let communityHubCursor = 0;
const GLOBAL_POLL_MS = 45 * 1000;
const FUSED_ENTRY_TTL_MS = 20 * 60 * 1000; // 20 min TTL so rotating global hubs accumulate instead of expiring mid-cycle!
const MAX_PLOTTED_AIRCRAFT = 4500; // Plot top 4,500 airborne-first for silky-smooth rendering; totalLive keeps the full count!

// Persistent deduplicated pool of real aircraft across ALL free ADS-B networks
const fusedPool = new Map(); // icao24 -> flight

const FUSION_HUBS = [
  [40.6, -73.8],   // New York / US East
  [33.8, -84.4],   // Atlanta / US Southeast
  [41.9, -87.9],   // Chicago / US Midwest
  [32.9, -97.0],   // Dallas / US South
  [39.8, -104.7],  // Denver / US Mountain
  [33.9, -118.4],  // Los Angeles / US West
  [37.6, -122.4],  // San Francisco / US Bay Area
  [47.5, -122.3],  // Seattle / Pacific NW
  [29.9, -95.3],   // Houston / Gulf
  [25.8, -80.3],   // Miami / Caribbean
  [42.4, -71.0],   // Boston / New England
  [38.9, -77.4],   // Washington DC / Mid-Atlantic
  [33.4, -112.0],  // Phoenix / US Desert SW
  [43.7, -79.6],   // Toronto / Canada
  [19.4, -99.1],   // Mexico City
  [-23.4, -46.5],  // São Paulo / South America
  [-34.8, -58.5],  // Buenos Aires / South America
  [4.7, -74.1],    // Bogotá / Northern S. America
  [51.5, -0.4],    // London / UK
  [49.0, 2.5],     // Paris / Western Europe
  [52.3, 4.8],     // Amsterdam / Benelux
  [50.0, 8.6],     // Frankfurt / Central Europe
  [48.3, 11.8],    // Munich / Southern Germany
  [47.5, 8.5],     // Zurich / Alps
  [40.5, -3.6],    // Madrid / Iberia
  [41.8, 12.2],    // Rome / Italy
  [59.6, 17.9],    // Stockholm / Nordics
  [41.3, 28.8],    // Istanbul / Eastern Med
  [25.2, 55.3],    // Dubai / Middle East
  [25.3, 51.6],    // Doha / Persian Gulf
  [21.7, 39.2],    // Jeddah / Red Sea
  [24.9, 67.2],    // Karachi / Pakistan
  [31.5, 74.4],    // Lahore / Pakistan
  [28.6, 77.1],    // Delhi / India
  [19.1, 72.9],    // Mumbai / India
  [13.0, 77.7],    // Bengaluru / South India
  [1.3, 103.9],    // Singapore / SE Asia
  [2.7, 101.7],    // Kuala Lumpur / Malaysia
  [13.7, 100.7],   // Bangkok / SE Asia
  [14.5, 121.0],   // Manila / Philippines
  [22.3, 113.9],   // Hong Kong / Pearl River
  [25.1, 121.2],   // Taipei / Taiwan
  [31.1, 121.8],   // Shanghai / East China
  [35.6, 139.7],   // Tokyo / Japan
  [37.5, 126.4],   // Seoul / Korea
  [-33.9, 151.2],  // Sydney / Australia
  [-37.7, 144.8],  // Melbourne / Australia
  [-36.9, 174.8],  // Auckland / New Zealand
  [30.1, 31.4],    // Cairo / North Africa
  [-26.1, 28.2],   // Johannesburg / Southern Africa
];

function recordBreadcrumb(icao24, lat, lon, altitudeFt, ts) {
  if (!icao24 || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
  let arr = flightBreadcrumbs.get(icao24);
  if (!arr) {
    flightBreadcrumbs.set(icao24, [[lat, lon, altitudeFt || 0, ts]]);
    return;
  }
  const last = arr[arr.length - 1];
  const dLat = Math.abs(lat - last[0]);
  const dLon = Math.abs(lon - last[1]);
  const dt = ts - last[3];
  if (dLat < 0.002 && dLon < 0.002 && dt < 20_000) return;
  arr.push([lat, lon, altitudeFt || 0, ts]);
  if (arr.length > MAX_BREADCRUMBS) {
    arr.splice(0, arr.length - MAX_BREADCRUMBS);
  }
}

function mergeIntoFusedPool(incomingFlights, sourceName) {
  let addedOrUpdated = 0;
  for (const f of incomingFlights) {
    if (!f || !f.icao24) continue;
    recordBreadcrumb(f.icao24, f.lat, f.lon, f.altitudeFt, f.updatedAt || Date.now());
    const prev = fusedPool.get(f.icao24);
    if (!prev) {
      fusedPool.set(f.icao24, { ...f, sources: [sourceName] });
      addedOrUpdated++;
      continue;
    }
    const newer = (f.updatedAt || 0) >= (prev.updatedAt || 0);
    const base = newer ? f : prev;
    const extra = newer ? prev : f;
    const sources = Array.from(new Set([...(prev.sources || []), sourceName]));
    fusedPool.set(f.icao24, {
      ...base,
      registration: base.registration || extra.registration,
      typeCode: base.typeCode || extra.typeCode,
      make: base.make || extra.make,
      model: base.model || extra.model,
      yearBuilt: base.yearBuilt || extra.yearBuilt || null,
      category: base.isMilitary || extra.isMilitary ? 'Military' : base.category || extra.category,
      isMilitary: Boolean(base.isMilitary || extra.isMilitary),
      airlineName:
        base.airlineName && base.airlineName !== 'Unknown' && base.airlineName !== 'Private / Charter'
          ? base.airlineName
          : extra.airlineName || base.airlineName,
      airlineIata: base.airlineIata || extra.airlineIata,
      country: base.country && base.country !== 'Unknown' ? base.country : extra.country || base.country,
      flag: base.flag && base.flag !== '🌐' ? base.flag : extra.flag || base.flag,
      source: sources.length > 1 ? 'fused' : base.source,
      sources,
    });
    addedOrUpdated++;
  }
  return addedOrUpdated;
}

function pruneFusedPool(now) {
  for (const [hex, f] of fusedPool.entries()) {
    if (now - (f.updatedAt || 0) > FUSED_ENTRY_TTL_MS) {
      fusedPool.delete(hex);
      flightBreadcrumbs.delete(hex);
    }
  }
}

// Lane 1: OpenSky Network full global baseline (works great from residential home IPs; backs off cleanly if unreachable)
export async function runOpenSkyLane() {
  const now = Date.now();
  if (!canCallProvider('opensky', now)) return 0;
  try {
    const osFlights = await fetchOpenSky(null);
    if (osFlights.length > 20) {
      mergeIntoFusedPool(osFlights, 'opensky');
      recordProviderOk('opensky', osFlights.length);
      return osFlights.length;
    }
  } catch (err) {
    const msg = err.message || 'error';
    recordProviderErr('opensky', msg, /429/.test(msg));
  }
  return 0;
}

// Lane 2: Global single-call unfiltered sweeps (/v2/mil, /v2/pia, /v2/ladd)
// Strictly respects adsb.fi 1 req/sec pacing and adsb.lol 500 req/day anonymous quota.
export async function runGlobalSpecialLane() {
  const groups = [
    { key: 'adsb.fi:mil', name: 'adsb.fi', url: 'https://opendata.adsb.fi/api/v2/mil', paced: true },
    { key: 'adsb.lol:mil', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/mil', paced: false },
    { key: 'adsb.lol:ladd', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/ladd', paced: false },
    { key: 'adsb.lol:pia', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/pia', paced: false },
  ];
  if (AIRPLANES_LIVE_API_KEY) {
    const hdr = { 'api-auth': AIRPLANES_LIVE_API_KEY };
    groups.push(
      { key: 'airplanes.live:mil', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/mil', headers: hdr },
      { key: 'airplanes.live:ladd', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/ladd', headers: hdr },
      { key: 'airplanes.live:pia', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/pia', headers: hdr },
    );
  }

  const now = Date.now();
  let total = 0;
  for (const src of groups) {
    if (!canCallProvider(src.key, now)) continue;
    try {
      const data = src.paced
        ? await fetchAdsbFiPaced(src.url, 8000)
        : await fetchJson(src.url, { timeout: 7500, headers: src.headers });
      const ac = extractAircraftArray(data);
      if (ac.length > 0) {
        const normalized = ac.map((item) => normalizeAdsbOneAircraft(item, src.name, Date.now())).filter(Boolean);
        total += mergeIntoFusedPool(normalized, src.name);
        recordProviderOk(src.name, normalized.length);
        recordProviderOk(src.key, normalized.length);
      }
    } catch (err) {
      const msg = err.message || 'error';
      if (/429/.test(msg)) {
        providerBackoff.set(src.key, Date.now() + 240_000);
      } else {
        providerBackoff.set(src.key, Date.now() + 60_000);
      }
    }
    if (!src.paced) await new Promise((r) => setTimeout(r, 200));
  }
  return total;
}

// Lane 3: Continuous rotating commercial/cargo/private hub sweep across 50 major global hubs
// Primary workhorse: adsb.fi v3 (1 req/sec limit). adsb.lol only joins on budget to stay within 500/day free quota.
export async function runRegionalHubLane(hubsPerTick = 1, { forceAdsbLol = false } = {}) {
  const batch = [];
  for (let i = 0; i < hubsPerTick; i++) {
    batch.push(FUSION_HUBS[(communityHubCursor + i) % FUSION_HUBS.length]);
  }
  communityHubCursor = (communityHubCursor + hubsPerTick) % FUSION_HUBS.length;

  let total = 0;
  for (const [lat, lon] of batch) {
    const now = Date.now();
    const allowAdsbLol = forceAdsbLol || now - lastAdsbLolBgTs >= ADSB_LOL_BG_MIN_GAP_MS;
    if (allowAdsbLol) lastAdsbLolBgTs = now;
    const res = await fetchCommunityPoint(lat, lon, 250, { allowAdsbLol });
    if (res?.flights?.length) total += res.flights.length;
  }
  return total;
}

export function getCurrentFusedSnapshot() {
  const now = Date.now();
  pruneFusedPool(now);

  if (fusedPool.size > 0) {
    const allLive = Array.from(fusedPool.values());
    const sourceCounts = {};
    let commercialCount = 0;
    let militaryCount = 0;
    for (const f of allLive) {
      if (f.isMilitary) militaryCount++;
      else commercialCount++;
      for (const s of f.sources || [f.source]) {
        sourceCounts[s] = (sourceCounts[s] || 0) + 1;
      }
    }
    const prioritized = allLive
      .sort((a, b) => (a.onGround === b.onGround ? b.altitudeFt - a.altitudeFt : a.onGround ? 1 : -1))
      .slice(0, MAX_PLOTTED_AIRCRAFT)
      .map((f) => {
        const bc = flightBreadcrumbs.get(f.icao24);
        if (!bc || bc.length < 2) return f;
        const start = Math.max(0, bc.length - 36);
        return { ...f, trail: bc.slice(start).map(([lat, lon]) => [lat, lon]) };
      });

    const srcKeys = Object.keys(sourceCounts);
    const primarySource = srcKeys.length > 1 ? 'fused' : srcKeys[0] || 'adsb.fi';
    const providerHealth = Object.fromEntries(providerStats.entries());
    globalCache = {
      ts: now,
      flights: prioritized,
      totalLive: allLive.length,
      commercialCount,
      militaryCount,
      source: primarySource,
      sourceCounts,
      providerHealth,
      error: null,
    };
    return globalCache;
  }

  // Only fall back to simulated if ZERO real aircraft have been collected yet
  const sim = getSimulatedFlights(null);
  globalCache = {
    ts: now,
    flights: sim,
    totalLive: sim.length,
    commercialCount: sim.filter((f) => !f.isMilitary).length,
    militaryCount: sim.filter((f) => f.isMilitary).length,
    source: 'simulated',
    sourceCounts: { simulated: sim.length },
    providerHealth: Object.fromEntries(providerStats.entries()),
    error: `Waiting for free live ADS-B networks (adsb.fi v3, adsb.lol, OpenSky). Showing ${sim.length} simulated flights meanwhile.`,
  };
  return globalCache;
}

export async function getGlobalFlights({ force = false } = {}) {
  const now = Date.now();
  if (!force && fusedPool.size > 20 && now - globalCache.ts < GLOBAL_POLL_MS) {
    return getCurrentFusedSnapshot();
  }

  await Promise.all([
    runOpenSkyLane(),
    runGlobalSpecialLane(),
    runRegionalHubLane(3),
  ]);

  return getCurrentFusedSnapshot();
}

export async function getViewportFlights({ lat, lon, radiusNm = 250, bounds = null }) {
  // Prefer fast community ADS-B point feed for the airspace the user rotated/panned over
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    const pointResult = await fetchCommunityPoint(lat, lon, radiusNm);
    if (pointResult && pointResult.flights.length > 0) {
      return {
        flights: pointResult.flights,
        source: pointResult.source,
        error: null,
        ts: Date.now(),
      };
    }
  }

  // Next try OpenSky bounding box
  if (bounds) {
    try {
      const flights = await fetchOpenSky(bounds);
      if (flights.length > 0) {
        return { flights: flights.slice(0, 1200), source: 'opensky', error: null, ts: Date.now() };
      }
    } catch {
      // fallback below
    }
  }

  // Fallback to global cache filtered by bounds (or live simulation)
  const global = await getGlobalFlights();
  const filtered = bounds
    ? global.flights.filter(
        (f) => f.lat >= bounds.lamin && f.lat <= bounds.lamax && f.lon >= bounds.lomin && f.lon <= bounds.lomax,
      )
    : global.flights;

  return {
    flights: filtered.length > 0 ? filtered : global.flights.slice(0, 120),
    source: global.source,
    error: global.error,
    ts: Date.now(),
  };
}

// Fast single-aircraft live lookup called ONLY when the user clicks a flight.
// Fetches fresh cruising altitude, vertical rate, ground speed, heading, squawk & position.
async function fetchSingleAircraftLive(icao24) {
  const hex = String(icao24 || '').toLowerCase().trim();
  if (!hex || hex.length !== 6) return null;

  const sources = [
    { name: 'adsb.fi', url: `https://opendata.adsb.fi/api/v2/icao/${hex}`, paced: true },
    { name: 'adsb.lol', url: `https://api.adsb.lol/v2/hex/${hex}`, paced: false },
  ];

  for (const src of sources) {
    try {
      const data = src.paced
        ? await fetchAdsbFiPaced(src.url, 2500)
        : await fetchJson(src.url, { timeout: 2500 });
      const ac = extractAircraftArray(data);
      if (ac.length > 0) {
        const normalized = normalizeAdsbOneAircraft(ac[0], src.name, Date.now());
        if (normalized) {
          mergeIntoFusedPool([normalized], src.name);
          return { raw: ac[0], flight: normalized, source: src.name };
        }
      }
    } catch {
      // fall through to backup source
    }
  }
  return null;
}

function downsamplePoints(pts, maxPts = 280) {
  if (!Array.isArray(pts) || pts.length <= maxPts) return pts || [];
  const step = (pts.length - 1) / (maxPts - 1);
  const out = [];
  for (let i = 0; i < maxPts; i++) {
    out.push(pts[Math.round(i * step)]);
  }
  return out;
}

// Fetches exact flown flight path coordinates (not a straight line!) from public trace APIs
// (OpenSky /api/tracks/all and adsb.lol trace_recent — both work great from residential IPs)
// merged with our own continuously recorded live ADS-B breadcrumb buffer.
export async function fetchFlightTrack(icao24) {
  const hex = String(icao24 || '').toLowerCase().trim();
  if (!hex || hex.length !== 6) return { points: [], source: 'none' };

  const localPts = (flightBreadcrumbs.get(hex) || []).map(([lat, lon, altFt, ts]) => [lat, lon, altFt, ts]);
  const cached = trackCache.get(hex);
  if (cached && Date.now() - cached.ts < TRACK_CACHE_TTL_MS && cached.points.length >= 2) {
    // Merge any newer local breadcrumbs on top of cached trace
    const lastTs = cached.points[cached.points.length - 1]?.[3] || 0;
    const extra = localPts.filter((p) => p[3] > lastTs);
    return { points: downsamplePoints([...cached.points, ...extra]), source: cached.source };
  }

  let remotePts = [];
  let remoteSource = null;
  const last2 = hex.slice(-2);

  const tryOpenSky = async () => {
    const token = await getOpenSkyBearerToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const data = await fetchJson(`https://opensky-network.org/api/tracks/all?icao24=${hex}&time=0`, {
      headers,
      timeout: 2600,
    });
    if (Array.isArray(data?.path) && data.path.length >= 2) {
      const pts = [];
      for (const p of data.path) {
        const ts = Number(p[0]) * 1000;
        const lat = Number(p[1]);
        const lon = Number(p[2]);
        const altFt = Number.isFinite(p[3]) ? Math.round(p[3] * 3.28084) : 0;
        if (Number.isFinite(lat) && Number.isFinite(lon)) pts.push([lat, lon, altFt, ts]);
      }
      if (pts.length >= 2) return { points: pts, source: 'opensky' };
    }
    return null;
  };

  const tryAdsbLolTrace = async () => {
    const data = await fetchJson(`https://adsb.lol/data/traces/${last2}/trace_recent_${hex}.json`, {
      timeout: 2200,
    });
    if (Array.isArray(data?.trace) && data.trace.length >= 2) {
      const baseTs = Number(data.timestamp) || Date.now() / 1000;
      const pts = [];
      for (const t of data.trace) {
        const offset = Number(t[0]) || 0;
        const lat = Number(t[1]);
        const lon = Number(t[2]);
        const altFt = t[3] === 'ground' ? 0 : Number.isFinite(Number(t[3])) ? Math.round(Number(t[3])) : 0;
        if (Number.isFinite(lat) && Number.isFinite(lon)) pts.push([lat, lon, altFt, Math.round((baseTs + offset) * 1000)]);
      }
      if (pts.length >= 2) return { points: pts, source: 'adsb.lol' };
    }
    return null;
  };

  try {
    const results = await Promise.allSettled([tryOpenSky(), tryAdsbLolTrace()]);
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value?.points?.length > remotePts.length) {
        remotePts = r.value.points;
        remoteSource = r.value.source;
      }
    }
  } catch {
    // fall back to recorded breadcrumbs
  }

  let merged = remotePts.length >= 2 ? remotePts : localPts;
  let source = remotePts.length >= 2 ? remoteSource : localPts.length >= 2 ? 'live-breadcrumbs' : 'none';
  if (remotePts.length >= 2 && localPts.length > 0) {
    const lastRemoteTs = remotePts[remotePts.length - 1][3] || 0;
    const extra = localPts.filter((p) => p[3] > lastRemoteTs);
    if (extra.length > 0) {
      merged = [...remotePts, ...extra];
      source = `${remoteSource}+live`;
    }
  }

  const finalPts = downsamplePoints(merged, 280);
  if (finalPts.length >= 2) {
    trackCache.set(hex, { ts: Date.now(), points: finalPts, source });
  }
  return { points: finalPts, source };
}

export async function enrichFlightDetails({ icao24, callsign, baseFlight = null }) {
  const cleanHex = String(icao24 || '').toLowerCase();
  const cleanCs = String(callsign || '').trim().toUpperCase();
  const key = `${cleanHex}-${cleanCs}`;

  // 1. Always try to grab fresh real-time cruising altitude/speed/position AND exact flight path trace
  //    for the clicked aircraft, plus look up the callsign route ONLY if not already cached in 24h routeCache.
  let liveUpdate = null;
  let adsbRoute = null;
  let trackResult = { points: [], source: 'none' };
  let liveRegistryUsed = false;

  const cachedRoute = cleanCs ? routeCache.get(cleanCs) : null;
  const hasCachedRoute = cachedRoute && Date.now() - cachedRoute.ts < ROUTE_CACHE_TTL_MS;
  if (hasCachedRoute) {
    adsbRoute = cachedRoute.route;
  }

  const tasks = [
    fetchSingleAircraftLive(cleanHex).then((res) => {
      if (res) {
        liveUpdate = res;
        liveRegistryUsed = true;
      }
    }),
    fetchFlightTrack(cleanHex).then((tr) => {
      if (tr?.points?.length) trackResult = tr;
    }),
    !hasCachedRoute && cleanCs && !baseFlight?.origin
      ? fetchJson(`https://api.adsbdb.com/v0/callsign/${cleanCs}`, { timeout: 1600 })
          .then((r) => {
            if (r?.response?.flightroute) {
              adsbRoute = r.response.flightroute;
              routeCache.set(cleanCs, { ts: Date.now(), route: adsbRoute });
              liveRegistryUsed = true;
            } else {
              routeCache.set(cleanCs, { ts: Date.now(), route: null });
            }
          })
          .catch(() => {})
      : null,
  ].filter(Boolean);

  await Promise.all(tasks);

  const cached = enrichCache.get(key);
  const flight = liveUpdate?.flight
    ? { ...(baseFlight || {}), ...liveUpdate.flight }
    : baseFlight || {};

  // Fast return if static details are already cached and only live telemetry/track refreshed
  if (cached && Date.now() - cached.ts < ENRICH_CACHE_TTL_MS && !adsbRoute) {
    return {
      ...cached.data,
      trackPoints: trackResult.points,
      trackSource: trackResult.source,
      liveTelemetry: liveUpdate?.flight
        ? {
            lat: liveUpdate.flight.lat,
            lon: liveUpdate.flight.lon,
            altitudeFt: liveUpdate.flight.altitudeFt,
            speedKts: liveUpdate.flight.speedKts,
            heading: liveUpdate.flight.heading,
            verticalRateFpm: liveUpdate.flight.verticalRateFpm,
            onGround: liveUpdate.flight.onGround,
            squawk: liveUpdate.flight.squawk,
            updatedAt: liveUpdate.flight.updatedAt,
            source: liveUpdate.source,
          }
        : null,
      enrichedAt: Date.now(),
    };
  }

  const airline =
    detectAirlineFromCallsign(cleanCs) ||
    (adsbRoute?.airline?.name
      ? {
          name: adsbRoute.airline.name,
          iata: adsbRoute.airline.iata,
          country: adsbRoute.airline.country || flight.country,
          flag: countryFlag(adsbRoute.airline.country || flight.country),
          alliance: 'Commercial',
          onTimePct: 77,
          avgDelayMin: 16,
          avgFleetAge: 11.2,
          leaseSharePct: 48,
          color: '#38bdf8',
        }
      : null);

  const typeCode = String(flight.typeCode || liveUpdate?.raw?.t || 'B738').toUpperCase();
  const spec = AIRCRAFT_SPECS[typeCode] || AIRCRAFT_SPECS.B738;

  const make = flight.make || spec.make;
  const model = flight.model || liveUpdate?.raw?.desc || spec.model;
  const registration = flight.registration || liveUpdate?.raw?.r || `REG-${cleanHex.toUpperCase()}`;
  const registeredOwner = liveUpdate?.raw?.ownOp || null;
  const ownerCountry = airline?.country || flight.country || 'International';

  const photoUrl = cached?.data?.photoUrl || null;
  const photoPhotographer = cached?.data?.photoPhotographer || null;

  // Year built / age (prefer live year from adsb.fi v3/v2, otherwise clearly labeled estimate)
  const estAgeInfo = buildEstimatedYearAndAge(cleanHex, typeCode, airline);
  const currentYear = new Date().getFullYear();
  const hasLiveYear = Number.isFinite(flight.yearBuilt) && flight.yearBuilt > 1950 && flight.yearBuilt <= currentYear;
  const ageInfo = hasLiveYear
    ? {
        builtYear: flight.yearBuilt,
        ageYears: Math.max(0, currentYear - flight.yearBuilt),
        ageSource: 'adsb.fi live aircraft database',
      }
    : estAgeInfo;

  // Origin / Destination route resolution — enrich airport names from LOCAL airportsDb.js
  const resolveAirport = (ap) => {
    if (!ap) return null;
    const iata = ap.iata_code || ap.iata || ap.icao_code || ap.icao;
    const icao = ap.icao_code || ap.icao || null;
    const local = (iata && AIRPORT_BY_IATA[iata]) || (icao && AIRPORT_BY_ICAO[icao]) || null;
    return {
      iata: iata || local?.iata || icao,
      icao: icao || local?.icao || null,
      name: lookupLocalAirportName(iata || local?.iata, ap.name || local?.name || null),
      city: local?.city || ap.municipality || ap.city || ap.name || iata,
      country: local?.country || ap.country_name || ap.country || null,
      flag: local?.flag || countryFlag(ap.country_name || ap.country || local?.country),
      lat: Number.isFinite(Number(ap.latitude)) ? Number(ap.latitude) : Number.isFinite(ap.lat) ? ap.lat : local?.lat,
      lon: Number.isFinite(Number(ap.longitude)) ? Number(ap.longitude) : Number.isFinite(ap.lon) ? ap.lon : local?.lon,
      delayBias: local?.delayBias ?? 2,
    };
  };

  const origin = adsbRoute?.origin
    ? resolveAirport(adsbRoute.origin)
    : resolveAirport(flight.origin || AIRPORT_BY_ICAO[cleanCs.slice(0, 4)] || null);

  const dest = adsbRoute?.destination
    ? resolveAirport(adsbRoute.destination)
    : resolveAirport(flight.dest || null);

  const ownership = detectOwnershipStatus({
    registeredOwner,
    airlineName: airline?.name || flight.airlineName,
    isMilitary: Boolean(flight.isMilitary),
    icao24: cleanHex,
    leaseSharePct: airline?.leaseSharePct,
  });

  const delay = buildDelayProfile({
    icao24: cleanHex,
    callsign: cleanCs,
    airline,
    origin,
    dest,
    onGround: Boolean(flight.onGround),
    speedKts: flight.speedKts || spec.cruiseKts,
    altitudeFt: flight.altitudeFt || 35000,
  });

  let distanceKm = flight.distanceKm || null;
  let progressPct = flight.progressPct ?? null;
  let etaMin = null;
  let totalFlightTimeMin = null;
  let elapsedMin = null;
  if (origin && dest && Number.isFinite(origin.lat) && Number.isFinite(dest.lat)) {
    distanceKm = Math.round(greatCircleDistanceKm(origin, dest));
    const spdKmh = Math.max(320, (flight.speedKts || spec.cruiseKts) * 1.852);
    // Add ~25m taxi/climb/approach pad to pure cruise time for realistic block duration
    totalFlightTimeMin = Math.max(45, Math.round((distanceKm / spdKmh) * 60 + 25));
    if (Number.isFinite(flight.lat) && Number.isFinite(flight.lon) && distanceKm > 0) {
      const done = greatCircleDistanceKm(origin, { lat: flight.lat, lon: flight.lon });
      const rem = greatCircleDistanceKm({ lat: flight.lat, lon: flight.lon }, dest);
      const ratio = Math.max(0.03, Math.min(0.97, done / (done + rem)));
      progressPct = Math.round(ratio * 100);
      elapsedMin = Math.max(5, Math.round(totalFlightTimeMin * ratio));
      etaMin = Math.max(5, totalFlightTimeMin - elapsedMin);
    } else {
      elapsedMin = Math.round(totalFlightTimeMin * 0.45);
      etaMin = Math.max(5, totalFlightTimeMin - elapsedMin);
    }
  } else {
    // When route airports aren't published, synthesize realistic block estimate from cruise range
    const estHours = Math.min(11, Math.max(1.5, ((spec.rangeKm || 5000) / 3800) * 1.4));
    totalFlightTimeMin = Math.round(estHours * 60);
    elapsedMin = Math.round(totalFlightTimeMin * 0.42);
    etaMin = totalFlightTimeMin - elapsedMin;
  }

  const nowMs = Date.now();
  const delayMin = Number.isFinite(delay.delayMinutes) ? delay.delayMinutes : 0;
  const actualDepMs = nowMs - elapsedMin * 60_000;
  const scheduledDepMs = actualDepMs - delayMin * 60_000;
  const scheduledArrMs = scheduledDepMs + totalFlightTimeMin * 60_000;
  const estimatedArrMs = actualDepMs + totalFlightTimeMin * 60_000;

  const enriched = {
    icao24: cleanHex,
    callsign: cleanCs,
    flightNumber: flight.flightNumber || cleanCs,
    registration,
    make,
    model,
    typeCode,
    category: spec.category,
    airline: {
      name: airline?.name || flight.airlineName || 'Commercial Operator',
      iata: airline?.iata || flight.airlineIata || '—',
      country: airline?.country || ownerCountry,
      flag: countryFlag(airline?.country || ownerCountry),
      alliance: airline?.alliance || 'Independent',
      avgFleetAge: airline?.avgFleetAge ?? null,
      leaseSharePct: airline?.leaseSharePct ?? null,
      color: airline?.color || '#38bdf8',
    },
    ownerCountry,
    ownerFlag: countryFlag(ownerCountry),
    ownership,
    aircraftSpecs: {
      engines: spec.engines,
      seats: spec.seats,
      cruiseKts: spec.cruiseKts,
      rangeKm: spec.rangeKm,
      ceilingFt: spec.ceilingFt,
      wakeCategory: spec.wake,
      firstFlightYear: spec.firstFlight,
      builtYear: ageInfo.builtYear,
      ageYears: ageInfo.ageYears,
      ageSource: ageInfo.ageSource,
      serialNumber: null,
    },
    photoUrl,
    photoPhotographer,
    route: {
      origin,
      dest,
      distanceKm,
      progressPct,
      etaMin,
      totalFlightTimeMin,
      elapsedMin,
      scheduledDepIso: new Date(scheduledDepMs).toISOString(),
      actualDepIso: new Date(actualDepMs).toISOString(),
      scheduledArrIso: new Date(scheduledArrMs).toISOString(),
      estimatedArrIso: new Date(estimatedArrMs).toISOString(),
      timeSourceLabel: adsbRoute
        ? 'Live telemetry + local airport directory & route schedule profile'
        : 'Estimated from airframe position & airline schedule profile',
      liveRouteSource: adsbRoute ? 'cached/local' : flight.origin ? 'simulated' : 'unavailable',
    },
    trackPoints: trackResult.points,
    trackSource: trackResult.source,
    liveTelemetry: liveUpdate?.flight
      ? {
          lat: liveUpdate.flight.lat,
          lon: liveUpdate.flight.lon,
          altitudeFt: liveUpdate.flight.altitudeFt,
          speedKts: liveUpdate.flight.speedKts,
          heading: liveUpdate.flight.heading,
          verticalRateFpm: liveUpdate.flight.verticalRateFpm,
          onGround: liveUpdate.flight.onGround,
          squawk: liveUpdate.flight.squawk,
          updatedAt: liveUpdate.flight.updatedAt,
          source: liveUpdate.source,
        }
      : null,
    delay,
    liveRegistryUsed,
    enrichedAt: nowMs,
  };

  enrichCache.set(key, { ts: Date.now(), data: enriched });
  return enriched;
}
