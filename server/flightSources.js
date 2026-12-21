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

const FETCH_TIMEOUT_MS = 5500;
const ENRICH_CACHE_TTL_MS = 30 * 60 * 1000;
const GLOBAL_CACHE_TTL_MS = 10 * 1000;

const enrichCache = new Map();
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
    updatedAt: now,
    source: sourceName,
  };
}

// Per-provider independent health & rate-limit backoff so one provider's 429 never slows others
const providerBackoff = new Map(); // name -> timestamp when eligible again
const providerStats = new Map();   // name -> { lastOk, lastErr, lastCount, totalHits }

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
  });
}

function recordProviderErr(name, errMsg, is429 = false) {
  const prev = providerStats.get(name) || { totalHits: 0, lastCount: 0, lastOk: null };
  providerStats.set(name, { ...prev, lastErr: errMsg });
  providerBackoff.set(name, Date.now() + (is429 ? 180_000 : 45_000));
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

// Additive multi-provider point fetch: queries ALL healthy free networks in parallel and fuses them!
async function fetchCommunityPoint(lat, lon, distNm = 250) {
  const clampedDist = Math.max(50, Math.min(250, Math.round(distNm)));
  const sources = [
    { name: 'airplanes.live', url: `https://api.airplanes.live/v2/point/${lat.toFixed(2)}/${lon.toFixed(2)}/${clampedDist}` },
    { name: 'adsb.fi', url: `https://opendata.adsb.fi/api/v2/lat/${lat.toFixed(2)}/lon/${lon.toFixed(2)}/dist/${clampedDist}` },
    { name: 'adsb.lol', url: `https://api.adsb.lol/v2/lat/${lat.toFixed(2)}/lon/${lon.toFixed(2)}/dist/${clampedDist}` },
    { name: 'adsb.one', url: `https://api.adsb.one/v2/point/${lat.toFixed(2)}/${lon.toFixed(2)}/${clampedDist}` },
  ];

  const now = Date.now();
  const combined = [];
  const usedSources = [];

  await Promise.all(
    sources.map(async (src) => {
      const epKey = `${src.name}:point`;
      if (!canCallProvider(epKey, now)) return;
      try {
        const data = await fetchJson(src.url, { timeout: 6500 });
        const ac = Array.isArray(data?.ac) ? data.ac : [];
        if (ac.length > 0) {
          const flights = ac.map((item) => normalizeAdsbOneAircraft(item, src.name, now)).filter(Boolean);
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
const MAX_PLOTTED_AIRCRAFT = 15000; // Show ALL real unique aircraft we accumulate (up to 15,000!)

// Persistent deduplicated pool of real aircraft across ALL free ADS-B networks
const fusedPool = new Map(); // icao24 -> flight

const FUSION_HUBS = [
  [40.6, -73.8],   // New York / US East
  [33.8, -84.4],   // Atlanta / US Southeast
  [41.9, -87.9],   // Chicago / US Midwest
  [32.9, -97.0],   // Dallas / US South
  [39.8, -104.7],  // Denver / US Mountain
  [33.9, -118.4],  // Los Angeles / US West
  [47.5, -122.3],  // Seattle / Pacific NW
  [43.7, -79.6],   // Toronto / Canada
  [19.4, -99.1],   // Mexico City
  [25.8, -80.3],   // Miami / Caribbean
  [-23.4, -46.5],  // São Paulo / South America
  [-34.8, -58.5],  // Buenos Aires / South America
  [4.7, -74.1],    // Bogotá / Northern S. America
  [51.5, -0.4],    // London / UK
  [49.0, 2.5],     // Paris / Western Europe
  [50.0, 8.6],     // Frankfurt / Central Europe
  [40.5, -3.6],    // Madrid / Iberia
  [41.8, 12.2],    // Rome / Italy
  [59.6, 17.9],    // Stockholm / Nordics
  [41.3, 28.8],    // Istanbul / Eastern Med
  [25.2, 55.3],    // Dubai / Middle East
  [24.9, 67.2],    // Karachi / Pakistan
  [31.5, 74.4],    // Lahore / Pakistan
  [28.6, 77.1],    // Delhi / India
  [19.1, 72.9],    // Mumbai / India
  [13.0, 77.7],    // Bengaluru / South India
  [1.3, 103.9],    // Singapore / SE Asia
  [13.7, 100.7],   // Bangkok / SE Asia
  [22.3, 113.9],   // Hong Kong / Pearl River
  [31.1, 121.8],   // Shanghai / East China
  [35.6, 139.7],   // Tokyo / Japan
  [37.5, 126.4],   // Seoul / Korea
  [-33.9, 151.2],  // Sydney / Australia
  [-37.7, 144.8],  // Melbourne / Australia
  [-36.9, 174.8],  // Auckland / New Zealand
  [30.1, 31.4],    // Cairo / North Africa
  [-26.1, 28.2],   // Johannesburg / Southern Africa
];

function mergeIntoFusedPool(incomingFlights, sourceName) {
  let addedOrUpdated = 0;
  for (const f of incomingFlights) {
    if (!f || !f.icao24) continue;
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
    }
  }
}

// Lane 1: OpenSky Network full global baseline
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
// Staggered gently with per-endpoint backoff so /pia or /ladd 429s NEVER block commercial point queries!
export async function runGlobalSpecialLane() {
  const groups = [
    { key: 'airplanes.live:mil', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/mil' },
    { key: 'adsb.lol:mil', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/mil' },
    { key: 'adsb.fi:mil', name: 'adsb.fi', url: 'https://opendata.adsb.fi/api/v2/mil' },
    { key: 'adsb.one:mil', name: 'adsb.one', url: 'https://api.adsb.one/v2/mil' },
    { key: 'airplanes.live:pia', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/pia' },
    { key: 'adsb.lol:pia', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/pia' },
    { key: 'airplanes.live:ladd', name: 'airplanes.live', url: 'https://api.airplanes.live/v2/ladd' },
    { key: 'adsb.lol:ladd', name: 'adsb.lol', url: 'https://api.adsb.lol/v2/ladd' },
  ];
  const now = Date.now();
  let total = 0;
  for (const src of groups) {
    if (!canCallProvider(src.key, now)) continue;
    try {
      const data = await fetchJson(src.url, { timeout: 6500 });
      const ac = Array.isArray(data?.ac) ? data.ac : [];
      if (ac.length > 0) {
        const normalized = ac.map((item) => normalizeAdsbOneAircraft(item, src.name, Date.now())).filter(Boolean);
        total += mergeIntoFusedPool(normalized, src.name);
        recordProviderOk(src.name, normalized.length);
        recordProviderOk(src.key, normalized.length);
      }
    } catch (err) {
      const msg = err.message || 'error';
      if (/429/.test(msg)) {
        // Back off ONLY this specific special endpoint (e.g. adsb.lol:ladd), never the whole provider!
        providerBackoff.set(src.key, Date.now() + 240_000);
      }
    }
    // Gentle 150ms spacing between calls so we respect 1 req/sec community burst limits
    await new Promise((r) => setTimeout(r, 150));
  }
  return total;
}

// Lane 3: Continuous rotating regional sweep across 37 high-density global hubs (commercial + private + cargo)
export async function runRegionalHubLane(hubsPerTick = 2) {
  const batch = [];
  for (let i = 0; i < hubsPerTick; i++) {
    batch.push(FUSION_HUBS[(communityHubCursor + i) % FUSION_HUBS.length]);
  }
  communityHubCursor = (communityHubCursor + hubsPerTick) % FUSION_HUBS.length;

  let total = 0;
  for (const [lat, lon] of batch) {
    const res = await fetchCommunityPoint(lat, lon, 250);
    if (res?.flights?.length) total += res.flights.length;
    if (batch.length > 1) await new Promise((r) => setTimeout(r, 120));
  }
  return total;
}

export function getCurrentFusedSnapshot() {
  const now = Date.now();
  pruneFusedPool(now);

  if (fusedPool.size > 0) {
    const allLive = Array.from(fusedPool.values());
    const sourceCounts = {};
    for (const f of allLive) {
      for (const s of f.sources || [f.source]) {
        sourceCounts[s] = (sourceCounts[s] || 0) + 1;
      }
    }
    const prioritized = allLive
      .sort((a, b) => (a.onGround === b.onGround ? b.altitudeFt - a.altitudeFt : a.onGround ? 1 : -1))
      .slice(0, MAX_PLOTTED_AIRCRAFT);

    const srcKeys = Object.keys(sourceCounts);
    const primarySource = srcKeys.length > 1 ? 'fused' : srcKeys[0] || 'opensky';
    const providerHealth = Object.fromEntries(providerStats.entries());
    globalCache = {
      ts: now,
      flights: prioritized,
      totalLive: allLive.length,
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
    source: 'simulated',
    sourceCounts: { simulated: sim.length },
    providerHealth: Object.fromEntries(providerStats.entries()),
    error: `Waiting for free live ADS-B networks (OpenSky, airplanes.live, adsb.lol, adsb.fi, adsb.one). Showing ${sim.length} simulated flights meanwhile.`,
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

export async function enrichFlightDetails({ icao24, callsign, baseFlight = null }) {
  const key = `${String(icao24 || '').toLowerCase()}-${String(callsign || '').toUpperCase()}`;
  const cached = enrichCache.get(key);
  if (cached && Date.now() - cached.ts < ENRICH_CACHE_TTL_MS) {
    return cached.data;
  }

  const cleanHex = String(icao24 || '').toLowerCase();
  const cleanCs = String(callsign || '').trim().toUpperCase();

  let adsbAircraft = null;
  let adsbRoute = null;
  let hexDbAircraft = null;
  let photoUrl = null;
  let photoPhotographer = null;
  let liveRegistryUsed = false;

  // Query free public aircraft registries & photo feeds in parallel
  const tasks = [
    cleanHex
      ? fetchJson(`https://api.adsbdb.com/v0/aircraft/${cleanHex}`, { timeout: 3500 })
          .then((r) => {
            if (r?.response?.aircraft) {
              adsbAircraft = r.response.aircraft;
              liveRegistryUsed = true;
            }
          })
          .catch(() => {})
      : null,
    cleanCs
      ? fetchJson(`https://api.adsbdb.com/v0/callsign/${cleanCs}`, { timeout: 3500 })
          .then((r) => {
            if (r?.response?.flightroute) {
              adsbRoute = r.response.flightroute;
              liveRegistryUsed = true;
            }
          })
          .catch(() => {})
      : null,
    cleanHex
      ? fetchJson(`https://hexdb.io/api/v1/aircraft/${cleanHex}`, { timeout: 3500 })
          .then((r) => {
            if (r && (r.Registration || r.Type || r.RegisteredOwners)) {
              hexDbAircraft = r;
              liveRegistryUsed = true;
            }
          })
          .catch(() => {})
      : null,
    cleanHex
      ? fetchJson(`https://api.planespotters.net/pub/photos/hex/${cleanHex}`, { timeout: 3500 })
          .then((r) => {
            const p = r?.photos?.[0];
            if (p?.thumbnail_large?.src || p?.thumbnail?.src) {
              photoUrl = p.thumbnail_large?.src || p.thumbnail?.src;
              photoPhotographer = p.photographer || null;
            }
          })
          .catch(() => {})
      : null,
  ].filter(Boolean);

  await Promise.all(tasks);

  const flight = baseFlight || {};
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

  const typeCode = String(
    adsbAircraft?.icao_type || hexDbAircraft?.ICAOTypeCode || flight.typeCode || 'B738',
  ).toUpperCase();
  const spec = AIRCRAFT_SPECS[typeCode] || AIRCRAFT_SPECS.B738;

  const make = adsbAircraft?.manufacturer || hexDbAircraft?.Manufacturer || flight.make || spec.make;
  const model = adsbAircraft?.type || hexDbAircraft?.Type || flight.model || spec.model;
  const registration =
    adsbAircraft?.registration || hexDbAircraft?.Registration || flight.registration || `REG-${cleanHex.toUpperCase()}`;
  const registeredOwner =
    adsbAircraft?.registered_owner || hexDbAircraft?.RegisteredOwners || null;
  const ownerCountry =
    adsbAircraft?.registered_owner_country_name || airline?.country || flight.country || 'International';

  if (!photoUrl && adsbAircraft?.url_photo) {
    photoUrl = adsbAircraft.url_photo;
  }

  // Year built / age (if registry doesn't include year built, provide clearly labeled estimate)
  const ageInfo = buildEstimatedYearAndAge(cleanHex, typeCode, airline);

  // Origin / Destination route resolution
  const origin = adsbRoute?.origin
    ? {
        iata: adsbRoute.origin.iata_code || adsbRoute.origin.icao_code,
        icao: adsbRoute.origin.icao_code,
        city: adsbRoute.origin.municipality || adsbRoute.origin.name,
        country: adsbRoute.origin.country_name,
        flag: countryFlag(adsbRoute.origin.country_name),
        lat: Number(adsbRoute.origin.latitude),
        lon: Number(adsbRoute.origin.longitude),
        delayBias: AIRPORT_BY_IATA[adsbRoute.origin.iata_code]?.delayBias ?? 2,
      }
    : flight.origin || AIRPORT_BY_ICAO[cleanCs.slice(0, 4)] || null;

  const dest = adsbRoute?.destination
    ? {
        iata: adsbRoute.destination.iata_code || adsbRoute.destination.icao_code,
        icao: adsbRoute.destination.icao_code,
        city: adsbRoute.destination.municipality || adsbRoute.destination.name,
        country: adsbRoute.destination.country_name,
        flag: countryFlag(adsbRoute.destination.country_name),
        lat: Number(adsbRoute.destination.latitude),
        lon: Number(adsbRoute.destination.longitude),
        delayBias: AIRPORT_BY_IATA[adsbRoute.destination.iata_code]?.delayBias ?? 2,
      }
    : flight.dest || null;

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
      serialNumber: adsbAircraft?.serial_number || hexDbAircraft?.SerialNumber || null,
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
        ? 'Computed from live route distance, speed & delay profile'
        : 'Estimated from airframe position & airline schedule profile',
      liveRouteSource: adsbRoute ? 'adsbdb.com' : flight.origin ? 'simulated' : 'unavailable',
    },
    delay,
    liveRegistryUsed,
    enrichedAt: nowMs,
  };

  enrichCache.set(key, { ts: Date.now(), data: enriched });
  return enriched;
}
