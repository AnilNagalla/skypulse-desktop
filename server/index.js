import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { getGlobalFlights, getViewportFlights, enrichFlightDetails } from './flightSources.js';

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

  const topCountries = Object.entries(byCountry)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, count]) => ({ name, count }));

  const topAirlines = Object.entries(byAirline)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, count]) => ({ name, count }));

  return {
    totalTracked: flights.length,
    airborne,
    onGround,
    delayed,
    military,
    countriesActive: Object.keys(byCountry).length,
    airlinesActive: Object.keys(byAirline).length,
    topCountries,
    topAirlines,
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

app.get('/api/stats', (_req, res) => {
  res.json({
    ...computeStats(lastGlobalSnapshot.flights),
    source: lastGlobalSnapshot.source,
    ts: lastGlobalSnapshot.ts,
  });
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

wss.on('connection', async (ws) => {
  if (lastGlobalSnapshot.flights.length === 0) {
    lastGlobalSnapshot = await getGlobalFlights();
  }
  ws.send(
    JSON.stringify({
      type: 'snapshot',
      flights: lastGlobalSnapshot.flights,
      stats: computeStats(lastGlobalSnapshot.flights),
      totalLive: lastGlobalSnapshot.totalLive || lastGlobalSnapshot.flights.length,
      source: lastGlobalSnapshot.source,
      error: lastGlobalSnapshot.error,
      ts: Date.now(),
    }),
  );
});

async function refreshLoop() {
  try {
    const data = await getGlobalFlights({ force: true });
    lastGlobalSnapshot = data;
    broadcast({
      type: 'snapshot',
      flights: data.flights,
      stats: computeStats(data.flights),
      totalLive: data.totalLive || data.flights.length,
      source: data.source,
      error: data.error,
      ts: Date.now(),
    });
  } catch (err) {
    console.error('SkyPulse refresh error:', err.message);
  }
}

server.listen(PORT, () => {
  console.log(`SkyPulse server listening on http://localhost:${PORT}`);
  refreshLoop();
  setInterval(refreshLoop, 10_000);
});
