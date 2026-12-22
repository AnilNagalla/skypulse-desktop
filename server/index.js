import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  getGlobalFlights,
  getViewportFlights,
  enrichFlightDetails,
  runOpenSkyLane,
  runGlobalSpecialLane,
  runRegionalHubLane,
  getCurrentFusedSnapshot,
} from './flightSources.js';
import { getGlobalVessels, SHIPPING_LANES } from './maritimeDb.js';
import { getGlobalRailData } from './railDb.js';
import { getWeatherRadarMeta, getSpaceData, getAirportMetar } from './spaceWeather.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 4176);

const app = express();
app.use(cors());
app.use(express.json());

let lastGlobalSnapshot = { ts: 0, flights: [], totalLive: 0, source: 'initializing', error: null };

function computeStats(flights = []) {
  const byCountry = {};
  const byAirline = {};
  let airborne = 0;
  let onGround = 0;
  let delayed = 0;
  let military = 0;

  for (const f of flights) {
    if (f.onGround) onGround++;
    else airborne++;
    if (f.isMilitary) military++;
    if (f.delayStatus && /delay|late/i.test(f.delayStatus)) delayed++;

    const c = f.country || 'Unknown';
    byCountry[c] = (byCountry[c] || 0) + 1;

    const a = f.airlineName || 'Unknown';
    byAirline[a] = (byAirline[a] || 0) + 1;
  }

  return {
    totalTracked: flights.length,
    airborne,
    onGround,
    delayed,
    military,
    countriesActive: Object.keys(byCountry).length,
    airlinesActive: Object.keys(byAirline).length,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'skypulse-desktop',
    source: lastGlobalSnapshot.source,
    flights: lastGlobalSnapshot.flights.length,
    ts: Date.now(),
  });
});

app.get('/api/flights', async (req, res) => {
  try {
    const mode = req.query.mode || 'global';
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const radiusNm = Number(req.query.radiusNm || 250);
    const lamin = Number(req.query.lamin);
    const lomin = Number(req.query.lomin);
    const lamax = Number(req.query.lamax);
    const lomax = Number(req.query.lomax);

    const hasBounds = [lamin, lomin, lamax, lomax].every(Number.isFinite);
    const bounds = hasBounds ? { lamin, lomin, lamax, lomax } : null;

    if (mode === 'viewport' && (Number.isFinite(lat) || hasBounds)) {
      const vp = await getViewportFlights({ lat, lon, radiusNm, bounds });
      return res.json({
        flights: vp.flights,
        stats: computeStats(vp.flights),
        source: vp.source,
        error: vp.error,
        ts: vp.ts,
      });
    }

    const data = await getGlobalFlights({ force: req.query.force === '1' });
    lastGlobalSnapshot = data;
    const filtered = bounds
      ? data.flights.filter(
          (f) => f.lat >= bounds.lamin && f.lat <= bounds.lamax && f.lon >= bounds.lomin && f.lon <= bounds.lomax,
        )
      : data.flights;

    res.json({
      flights: filtered,
      stats: computeStats(data.flights),
      totalLive: data.totalLive || data.flights.length,
      source: data.source,
      sourceCounts: data.sourceCounts || {},
      error: data.error,
      ts: data.ts,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/flight/:icao24', async (req, res) => {
  try {
    const icao24 = String(req.params.icao24 || '').toLowerCase();
    const callsign = String(req.query.callsign || '').toUpperCase();
    const baseFlight =
      lastGlobalSnapshot.flights.find((f) => f.icao24 === icao24) ||
      (callsign ? lastGlobalSnapshot.flights.find((f) => f.callsign === callsign) : null) || {
        icao24,
        callsign,
        lat: Number(req.query.lat),
        lon: Number(req.query.lon),
      };

    const details = await enrichFlightDetails({ icao24, callsign: callsign || baseFlight.callsign, baseFlight });
    res.json(details);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/vessels', (_req, res) => {
  const vessels = getGlobalVessels();
  res.json({
    vessels,
    lanes: SHIPPING_LANES,
    stats: {
      total: vessels.length,
      commercial: vessels.filter((v) => !v.isNavy).length,
      navy: vessels.filter((v) => v.isNavy).length,
    },
    ts: Date.now(),
  });
});

app.get('/api/rail', (_req, res) => {
  const rail = getGlobalRailData();
  res.json({
    ...rail,
    stats: {
      corridors: rail.corridors.length,
      trains: rail.trains.length,
      delayed: rail.trains.filter((t) => t.delayMinutes > 0).length,
    },
    ts: Date.now(),
  });
});

app.get('/api/stats', (_req, res) => {
  const vessels = getGlobalVessels();
  const rail = getGlobalRailData();
  res.json({
    ...computeStats(lastGlobalSnapshot.flights),
    vessels: vessels.length,
    navyVessels: vessels.filter((v) => v.isNavy).length,
    trains: rail.trains.length,
    railCorridors: rail.corridors.length,
    source: lastGlobalSnapshot.source,
    ts: lastGlobalSnapshot.ts,
  });
});

app.get('/api/sources', (_req, res) => {
  const snap = getCurrentFusedSnapshot();
  res.json({
    source: snap.source,
    totalLive: snap.totalLive,
    commercial: snap.commercialCount ?? snap.flights.filter((f) => !f.isMilitary).length,
    military: snap.militaryCount ?? snap.flights.filter((f) => f.isMilitary).length,
    plotted: snap.flights.length,
    sourceCounts: snap.sourceCounts || {},
    providerHealth: snap.providerHealth || {},
    ts: Date.now(),
  });
});

app.get('/api/weather', async (_req, res) => {
  res.json(await getWeatherRadarMeta());
});

app.get('/api/space', async (_req, res) => {
  res.json(await getSpaceData());
});

app.get('/api/metar/:icao', async (req, res) => {
  const metar = await getAirportMetar(req.params.icao);
  res.json({ ok: Boolean(metar), metar });
});

// Serve built React UI in production / Electron packaged mode
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) return res.status(404).end();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

function buildSnapshotPayload(data) {
  const vessels = getGlobalVessels();
  const rail = getGlobalRailData();
  return {
    type: 'snapshot',
    flights: data.flights,
    vessels,
    shippingLanes: SHIPPING_LANES,
    railCorridors: rail.corridors,
    trains: rail.trains,
    stats: {
      ...computeStats(data.flights),
      vessels: vessels.length,
      navyVessels: vessels.filter((v) => v.isNavy).length,
      trains: rail.trains.length,
      railCorridors: rail.corridors.length,
    },
    totalLive: data.totalLive || data.flights.length,
    source: data.source,
    sourceCounts: data.sourceCounts || {},
    error: data.error,
    ts: Date.now(),
  };
}

let pollingEnabled = true;

app.post('/api/polling', (req, res) => {
  const next = Boolean(req.body?.enabled);
  const resumed = !pollingEnabled && next;
  pollingEnabled = next;
  if (resumed) {
    runRegionalHubLane(1).then(() => broadcastCurrentSnapshot()).catch(() => {});
  }
  res.json({ ok: true, pollingEnabled });
});

function broadcastCurrentSnapshot() {
  const snap = getCurrentFusedSnapshot();
  lastGlobalSnapshot = snap;
  broadcast(buildSnapshotPayload(snap));
}

wss.on('connection', async (ws) => {
  const snap = getCurrentFusedSnapshot();
  lastGlobalSnapshot = snap;
  ws.send(JSON.stringify(buildSnapshotPayload(snap)));
});

async function startCollectorJobs() {
  // 1. Prioritize commercial global hubs first so the map fills with thousands of commercial flights immediately
  await Promise.allSettled([
    runOpenSkyLane(),
    runRegionalHubLane(6),
  ]);
  broadcastCurrentSnapshot();

  // 2. Run global unfiltered /mil, /ladd, /pia sweeps staggered slightly after commercial baseline
  setTimeout(() => {
    if (!pollingEnabled) return;
    runGlobalSpecialLane().then(() => broadcastCurrentSnapshot()).catch(() => {});
  }, 4_000);

  // Lane 1: OpenSky global baseline (every 75s, independent backoff if unreachable or 429)
  setInterval(() => {
    if (!pollingEnabled) return;
    runOpenSkyLane().catch(() => {});
  }, 75_000);

  // Lane 2: Unfiltered global /v2/mil, /v2/ladd, /v2/pia sweeps (every 4 min to respect adsb.lol 500/day free quota)
  setInterval(() => {
    if (!pollingEnabled) return;
    runGlobalSpecialLane().catch(() => {});
  }, 240_000);

  // Lane 3: Continuous rotating commercial/cargo/private sweep across 50 global hubs via adsb.fi v3
  // 1 hub every 2.2s = ~0.45 req/sec (well below adsb.fi's 1 req/sec limit); full world sweep every ~110s!
  setInterval(() => {
    if (!pollingEnabled) return;
    runRegionalHubLane(1).catch(() => {});
  }, 2_200);

  // Lane 4: Push freshly accumulated & deduplicated snapshot to all connected UI windows (every 25s so UI stays responsive)
  setInterval(() => {
    if (!pollingEnabled) return;
    broadcastCurrentSnapshot();
  }, 25_000);
}

server.listen(PORT, () => {
  console.log(`World Radar server listening on http://localhost:${PORT}`);
  console.log('Starting multi-lane ADS-B collector (adsb.fi v3 + adsb.lol + OpenSky optional)...');
  startCollectorJobs();
});
