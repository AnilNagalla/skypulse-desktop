import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe2,
  Map as MapIcon,
  Search,
  RefreshCw,
  Pin,
  Radar,
  Tag,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Plane,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import GlobeRadar3D from './components/GlobeRadar3D.jsx';
import MapRadar2D from './components/MapRadar2D.jsx';
import FlightInspector from './components/FlightInspector.jsx';
import { formatAltitude } from './utils/flightMotion.js';

const QUICK_REGIONS = [
  { id: 'world', label: 'World', lat: 24, lon: 12, zoom: 2, scale: 1.0 },
  { id: 'na', label: 'N. America', lat: 38, lon: -96, zoom: 4, scale: 1.9 },
  { id: 'eu', label: 'Europe', lat: 50, lon: 10, zoom: 4, scale: 2.2 },
  { id: 'me', label: 'Middle East', lat: 25, lon: 52, zoom: 5, scale: 2.3 },
  { id: 'in', label: 'India', lat: 21, lon: 78, zoom: 5, scale: 2.4 },
  { id: 'ea', label: 'East Asia', lat: 32, lon: 122, zoom: 4, scale: 2.0 },
  { id: 'oc', label: 'Oceania', lat: -28, lon: 145, zoom: 4, scale: 2.0 },
  { id: 'sa', label: 'S. America', lat: -18, lon: -58, zoom: 4, scale: 1.9 },
];

export default function App() {
  const [flights, setFlights] = useState([]);
  const [stats, setStats] = useState(null);
  const [source, setSource] = useState('connecting');
  const [sourceNote, setSourceNote] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState('globe'); // 'globe' | 'map'
  const [mapStyle, setMapStyle] = useState('dark'); // 'dark' | 'atlas' | 'satellite'
  const [autoRotate, setAutoRotate] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [airlineFilter, setAirlineFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // all | airborne | delayed | military | high

  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);

  const vpTimerRef = useRef(null);

  const mergeViewportFlights = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setFlights((prev) => {
      const map = new Map(prev.map((f) => [f.icao24, f]));
      for (const f of incoming) {
        map.set(f.icao24, f);
      }
      return Array.from(map.values()).slice(0, 2600);
    });
  }, []);

  const fetchGlobal = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/flights${force ? '?force=1' : ''}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setFlights(data.flights || []);
      setStats(data.stats || null);
      setSource(data.source || 'live');
      setSourceNote(data.error || '');
      setLastUpdated(data.ts || Date.now());
    } catch (err) {
      setSourceNote(`Backend sync error: ${err.message}`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Initial load + live WebSocket updates
  useEffect(() => {
    fetchGlobal(false);

    let ws;
    let closed = false;
    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      ws = new WebSocket(url);
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'snapshot' && Array.isArray(msg.flights)) {
            setFlights(msg.flights);
            if (msg.stats) setStats(msg.stats);
            if (msg.source) setSource(msg.source);
            setSourceNote(msg.error || '');
            setLastUpdated(msg.ts || Date.now());
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        if (!closed) setTimeout(connect, 4000);
      };
    };
    connect();

    return () => {
      closed = true;
      ws?.close();
    };
  }, [fetchGlobal]);

  // Keep selectedFlight telemetry fresh when new snapshots arrive
  useEffect(() => {
    if (!selectedFlight) return;
    const updated = flights.find((f) => f.icao24 === selectedFlight.icao24);
    if (updated) setSelectedFlight(updated);
  }, [flights]);

  const handleViewportChange = useCallback((vp) => {
    if (vpTimerRef.current) clearTimeout(vpTimerRef.current);
    vpTimerRef.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          mode: 'viewport',
          lat: String(vp.lat),
          lon: String(vp.lon),
          radiusNm: String(vp.radiusNm || 250),
        });
        if (Number.isFinite(vp.lamin)) {
          params.set('lamin', String(vp.lamin));
          params.set('lomin', String(vp.lomin));
          params.set('lamax', String(vp.lamax));
          params.set('lomax', String(vp.lomax));
        }
        const res = await fetch(`/api/flights?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.source && data.source !== 'simulated') {
          mergeViewportFlights(data.flights);
        }
      } catch {
        // non-fatal viewport fetch
      }
    }, 650);
  }, [mergeViewportFlights]);

  const handleSelectFlight = useCallback(async (flight) => {
    if (!flight) return;
    setSelectedFlight(flight);
    setSelectedDetails(null);
    setDetailsLoading(true);
    setAutoRotate(false);
    try {
      const qs = new URLSearchParams({
        callsign: flight.callsign || '',
        lat: String(flight.lat),
        lon: String(flight.lon),
      });
      const res = await fetch(`/api/flight/${encodeURIComponent(flight.icao24)}?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedDetails(data);
      }
    } catch {
      // leave base flight telemetry visible
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const jumpToRegion = (region) => {
    setFollowSelected(false);
    setAutoRotate(false);
    setFocusTarget({ ...region, nonce: Date.now() });
  };

  const toggleAlwaysOnTop = async () => {
    if (window.skypulse?.toggleAlwaysOnTop) {
      const next = await window.skypulse.toggleAlwaysOnTop();
      setAlwaysOnTop(next);
    }
  };

  const countriesList = useMemo(() => {
    const s = new Set();
    for (const f of flights) if (f.country) s.add(f.country);
    return Array.from(s).sort();
  }, [flights]);

  const airlinesList = useMemo(() => {
    const s = new Set();
    for (const f of flights) if (f.airlineName) s.add(f.airlineName);
    return Array.from(s).sort();
  }, [flights]);

  const filteredFlights = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flights.filter((f) => {
      if (countryFilter !== 'all' && f.country !== countryFilter) return false;
      if (airlineFilter !== 'all' && f.airlineName !== airlineFilter) return false;
      if (statusFilter === 'airborne' && f.onGround) return false;
      if (statusFilter === 'delayed' && !/delay|late/i.test(f.delayStatus || '')) return false;
      if (statusFilter === 'military' && !f.isMilitary) return false;
      if (statusFilter === 'high' && (f.altitudeFt || 0) < 35000) return false;

      if (q) {
        const hay = `${f.flightNumber || ''} ${f.callsign || ''} ${f.airlineName || ''} ${f.country || ''} ${f.registration || ''} ${f.make || ''} ${f.model || ''} ${f.typeCode || ''} ${f.origin?.iata || ''} ${f.dest?.iata || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [flights, search, countryFilter, airlineFilter, statusFilter]);

  const activeRoute = useMemo(() => {
    if (selectedDetails?.route?.origin && selectedDetails?.route?.dest) {
      return selectedDetails.route;
    }
    if (selectedFlight?.origin && selectedFlight?.dest) {
      return { origin: selectedFlight.origin, dest: selectedFlight.dest };
    }
    return null;
  }, [selectedDetails, selectedFlight]);

  const sourceLabel =
    source === 'opensky'
      ? 'LIVE · OPENSKY'
      : source === 'adsb.fi' || source === 'adsb.lol' || source === 'airplanes.live'
        ? `LIVE · ${source.toUpperCase()}`
        : source === 'simulated'
          ? 'GLOBAL SIM FALLBACK'
          : 'CONNECTING…';

  const sourceClass = source === 'simulated' ? 'pill-amber' : source === 'connecting' ? 'pill-muted' : 'pill-live';

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar glass">
        <div className="brand-group">
          <div className="brand-logo">
            <Radar size={18} />
          </div>
          <div>
            <div className="brand-title">SkyPulse</div>
            <div className="brand-sub">Global Flight Radar</div>
          </div>
          <span className={`source-pill mono ${sourceClass}`} title={sourceNote || 'Live ADS-B telemetry'}>
            <span className="pulse-dot" />
            {sourceLabel}
          </span>
        </div>

        <div className="kpi-strip">
          <div className="kpi-item">
            <span className="kpi-val mono">{filteredFlights.length.toLocaleString()}</span>
            <span className="kpi-label">Visible</span>
          </div>
          <div className="kpi-item">
            <span className="kpi-val mono">{stats?.airborne ?? '—'}</span>
            <span className="kpi-label">Airborne</span>
          </div>
          <div className="kpi-item">
            <span className="kpi-val mono">{stats?.countriesActive ?? countriesList.length}</span>
            <span className="kpi-label">Countries</span>
          </div>
          <div className="kpi-item">
            <span className="kpi-val mono">{stats?.airlinesActive ?? airlinesList.length}</span>
            <span className="kpi-label">Airlines</span>
          </div>
          <div className="kpi-item">
            <span className="kpi-val mono warn">{stats?.delayed ?? 0}</span>
            <span className="kpi-label">Delayed</span>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Flight #, airline, country, model…"
            />
          </div>
          <button
            className={`btn-icon ${refreshing ? 'spin' : ''}`}
            onClick={() => fetchGlobal(true)}
            title="Refresh live radar"
          >
            <RefreshCw size={15} />
          </button>
          {window.skypulse?.isElectron && (
            <button
              className={`btn-icon ${alwaysOnTop ? 'active' : ''}`}
              onClick={toggleAlwaysOnTop}
              title="Pin always on top"
            >
              <Pin size={15} />
            </button>
          )}
        </div>
      </header>

      {/* Main Radar Viewport */}
      <main className="radar-stage">
        {viewMode === 'globe' ? (
          <GlobeRadar3D
            flights={filteredFlights}
            selectedFlight={selectedFlight}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            autoRotate={autoRotate}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onViewportChange={handleViewportChange}
          />
        ) : (
          <MapRadar2D
            flights={filteredFlights}
            selectedFlight={selectedFlight}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            mapStyle={mapStyle}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onViewportChange={handleViewportChange}
          />
        )}

        {/* Left Control Sidebar */}
        <aside className={`sidebar-drawer glass ${sidebarOpen ? '' : 'collapsed'}`}>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? 'Hide controls' : 'Show controls'}
          >
            {sidebarOpen ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>

          {sidebarOpen && (
            <div className="sidebar-content">
              {/* View Switcher */}
              <div className="ctrl-group">
                <div className="ctrl-label">Radar Projection</div>
                <div className="segmented">
                  <button
                    className={viewMode === 'globe' ? 'active' : ''}
                    onClick={() => setViewMode('globe')}
                  >
                    <Globe2 size={14} /> 3D Globe
                  </button>
                  <button
                    className={viewMode === 'map' ? 'active' : ''}
                    onClick={() => setViewMode('map')}
                  >
                    <MapIcon size={14} /> 2D Map
                  </button>
                </div>

                {viewMode === 'map' && (
                  <div className="chip-row" style={{ marginTop: 8 }}>
                    {['dark', 'atlas', 'satellite'].map((s) => (
                      <button
                        key={s}
                        className={`chip ${mapStyle === s ? 'active' : ''}`}
                        onClick={() => setMapStyle(s)}
                      >
                        <Layers size={11} /> {s[0].toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                )}

                <div className="chip-row" style={{ marginTop: 8 }}>
                  <button
                    className={`chip ${showLabels ? 'active' : ''}`}
                    onClick={() => setShowLabels((v) => !v)}
                  >
                    <Tag size={11} /> Flight Labels
                  </button>
                  {viewMode === 'globe' && (
                    <button
                      className={`chip ${autoRotate ? 'active' : ''}`}
                      onClick={() => setAutoRotate((v) => !v)}
                    >
                      <RotateCw size={11} /> Auto-Rotate
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Regions */}
              <div className="ctrl-group">
                <div className="ctrl-label">Rotate / Fly To Region</div>
                <div className="region-grid">
                  {QUICK_REGIONS.map((r) => (
                    <button key={r.id} className="region-btn" onClick={() => jumpToRegion(r)}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filters */}
              <div className="ctrl-group">
                <div className="ctrl-label">Filter Airspace</div>
                <div className="select-stack">
                  <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)}>
                    <option value="all">All Countries ({countriesList.length})</option>
                    {countriesList.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select value={airlineFilter} onChange={(e) => setAirlineFilter(e.target.value)}>
                    <option value="all">All Airlines ({airlinesList.length})</option>
                    {airlinesList.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>

                <div className="chip-row" style={{ marginTop: 8 }}>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'airborne', label: 'Airborne' },
                    { id: 'delayed', label: 'Delayed' },
                    { id: 'high', label: 'FL350+' },
                    { id: 'military', label: 'Gov/Mil' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      className={`chip ${statusFilter === st.id ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st.id)}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Flights List */}
              <div className="ctrl-group flight-list-group">
                <div className="ctrl-label">
                  Active Flights ({filteredFlights.length})
                </div>
                <div className="flight-list">
                  {filteredFlights.slice(0, 60).map((f) => {
                    const isSel = selectedFlight?.icao24 === f.icao24;
                    const isLate = /delay|late/i.test(f.delayStatus || '');
                    return (
                      <button
                        key={f.icao24}
                        className={`flight-row ${isSel ? 'selected' : ''}`}
                        onClick={() => {
                          handleSelectFlight(f);
                          setFocusTarget({ lat: f.lat, lon: f.lon, zoom: 5, scale: 2.0, nonce: Date.now() });
                        }}
                      >
                        <div className="flight-row-top">
                          <span className="mono bold flight-num">
                            <Plane size={11} /> {f.flightNumber || f.callsign}
                          </span>
                          <span className={`flight-delay-tag mono ${isLate ? 'warn' : 'pos'}`}>
                            {isLate && <AlertTriangle size={10} />}
                            {isLate ? 'LATE' : `${f.onTimePct ?? 80}%`}
                          </span>
                        </div>
                        <div className="flight-row-sub">
                          <span>{f.flag} {f.airlineName}</span>
                          <span className="mono">{formatAltitude(f.altitudeFt)}</span>
                        </div>
                        {f.origin && f.dest && (
                          <div className="flight-row-route mono">
                            {f.origin.iata} → {f.dest.iata} · {f.typeCode || ''}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Right Aircraft Intelligence Drawer */}
        {selectedFlight && (
          <FlightInspector
            flight={selectedFlight}
            details={selectedDetails}
            loading={detailsLoading}
            followSelected={followSelected}
            onToggleFollow={() => setFollowSelected((v) => !v)}
            onClose={() => {
              setSelectedFlight(null);
              setSelectedDetails(null);
              setFollowSelected(false);
            }}
          />
        )}

        {/* Bottom Altitude Legend & Sync Status */}
        <div className="legend-bar glass mono">
          <span className="legend-item"><i style={{ background: '#94a3b8' }} />GND</span>
          <span className="legend-item"><i style={{ background: '#34d399' }} />&lt;10k ft</span>
          <span className="legend-item"><i style={{ background: '#2dd4bf' }} />10k–24k</span>
          <span className="legend-item"><i style={{ background: '#38bdf8' }} />24k–35k</span>
          <span className="legend-item"><i style={{ background: '#fbbf24' }} />FL350+</span>
          <span className="legend-item"><i style={{ background: '#c084fc' }} />Gov/Mil</span>
          <span className="legend-sep">|</span>
          <span className="legend-sync">
            {lastUpdated ? `Sync ${new Date(lastUpdated).toLocaleTimeString()}` : 'Syncing…'}
          </span>
        </div>
      </main>
    </div>
  );
}
