# SkyPulse Desktop — Live Global Flight Radar & Aircraft Intelligence

A powerful **local desktop app** built with **Electron + React + Node.js (WebSocket)** — designed in the same sleek obsidian radar aesthetic as `globepulse-desktop` — to track flights in real time across the globe on both an **interactive 3D rotating globe** and a **zoomable 2D world map** (Dark / Atlas / Satellite).

## One-Line Download & Run Locally

### macOS / Linux (Desktop App)

```bash
git clone https://github.com/AnilNagalla/skypulse-desktop.git && cd skypulse-desktop && npm install && npm start
```

### Run in Development Mode (Hot Reload + Electron)

```bash
npm run dev
```

### Run as a Local Web Dashboard (Browser Mode)

```bash
npm run build && npm run dev:server
# Open http://localhost:4176
```

### Build Native macOS `.dmg` Installer

```bash
npm run build:mac
```

---

## Key Features

- **Dual Interactive Radar Views**
  - **3D Rotating Globe (`d3-geo` + `world-atlas`):** Drag to rotate smoothly anywhere on Earth, scroll to zoom, toggle auto-rotate, see crisp country borders, atmospheric glow, flight labels, contrails, and great-circle route arcs.
  - **2D World Map (`Leaflet`):** Switch between **Dark**, **Atlas (OpenStreetMap)**, and **Satellite (Esri)** layers with a high-FPS animated canvas aircraft overlay.
- **Continuous 60fps Motion**
  - Uses spherical great-circle **dead-reckoning interpolation** between live WebSocket updates so every aircraft glides smoothly along its heading and ground speed.
- **Viewport-Aware Global Coverage**
  - As you rotate the globe or pan/zoom the map, SkyPulse queries live ADS-B traffic right over the airspace you're looking at and merges it with the global feed.
- **Zero-Key Multi-Source Aviation Data**
  - **Live Positions:** OpenSky Network (`/api/states/all`), with automatic failover to community ADS-B networks (`adsb.fi`, `adsb.lol`, `airplanes.live`). If external APIs are rate-limited or offline, SkyPulse seamlessly switches to a **high-fidelity global simulation fallback** (460+ flights across 70+ world hubs) and clearly labels the data source badge in the top bar.
  - **Aircraft Registry & Photos:** Queries `adsbdb.com`, `hexdb.io`, and `planespotters.net` on click to fetch real registration/tail numbers, make, model, registered owners, origin/destination routes, and aircraft photos.
- **Click Any Flight for Full Aircraft Intelligence**
  - Live telemetry (Altitude, Ground Speed, Heading, Vertical Rate, Squawk, Phase)
  - Great-circle route arc & live progress bar with distance & ETA
  - **Make, Model & Age** (type code, engines, seats, cruise speed, range, ceiling, wake category, built year & age estimate)
  - **Ownership & Lease Status** (detects major aircraft lessors & trustees such as AerCap, Avolon, SMBC Aviation Capital, Air Lease Corp, BOC Aviation, BBAM, Wells Fargo Trust, Wilmington Trust, etc., clearly distinguishing live registry records from fleet-ratio estimates)
  - **Delay & On-Time Performance** (current status badge, On-Time %, Delayed %, Average Delay minutes, and color-coded delay frequency breakdown)
- **Powerful Filtering & Search**
  - Filter live by **Country**, **Airline**, **Flight Status** (`All`, `Airborne`, `Delayed`, `FL350+`, `Gov/Mil`), or instant search by flight #, callsign, registration, airport IATA, or aircraft model.
  - One-click **Follow Aircraft** camera lock.

## Optional Environment Variables

If you have free API credentials for higher rate limits on OpenSky Network:

```bash
export OPENSKY_CLIENT_ID="your-client-id"
export OPENSKY_CLIENT_SECRET="your-client-secret"
```

## Notes on Data Transparency

- Live ADS-B feeds provide position, altitude, speed, heading, squawk, and callsign.
- Free public registries (`adsbdb.com`, `hexdb.io`) often publish owner/operator strings, which SkyPulse inspects against known lessor/trustee registries. When a specific airframe's lease contract, exact build year, or live gate delay isn't published by free APIs, SkyPulse displays clearly labeled **fleet/type estimates** and **historical airline/route benchmarks**.
