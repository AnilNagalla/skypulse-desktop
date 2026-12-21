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
  Ship,
  TrainFront,
  AlertTriangle,
  Layers,
  Satellite,
  Shield,
} from 'lucide-react';
import GlobeRadar3D from './components/GlobeRadar3D.jsx';
import MapRadar2D from './components/MapRadar2D.jsx';
import FlightInspector from './components/FlightInspector.jsx';
import EntityInspector from './components/EntityInspector.jsx';
import { formatAltitude } from './utils/flightMotion.js';

const QUICK_REGIONS = [
  { id: 'World', label: 'World', lat: 24, lon: 12, zoom: 2, scale: 1.0 },
  { id: 'North America', label: 'North America', lat: 39, lon: -96, zoom: 4, scale: 1.9 },
  { id: 'South America', label: 'South America', lat: -18, lon: -58, zoom: 4, scale: 1.9 },
  { id: 'Europe', label: 'Europe', lat: 49, lon: 8, zoom: 5, scale: 2.3 },
  { id: 'Middle East', label: 'Middle East', lat: 25, lon: 50, zoom: 5, scale: 2.3 },
  { id: 'Africa', label: 'Africa', lat: 8, lon: 18, zoom: 4, scale: 1.9 },
  { id: 'India', label: 'India', lat: 21.5, lon: 78.5, zoom: 5, scale: 2.6 },
  { id: 'South Asia', label: 'South Asia', lat: 27, lon: 73, zoom: 5, scale: 2.4 },
  { id: 'East Asia', label: 'East Asia', lat: 33, lon: 120, zoom: 4, scale: 2.0 },
  { id: 'Australia', label: 'Australia', lat: -26, lon: 134, zoom: 4, scale: 2.2 },
  { id: 'Oceania', label: 'Oceania', lat: -36, lon: 162, zoom: 4, scale: 2.1 },
];

const VIEW_OPTIONS = [
  { id: 'globe', label: '3D Globe', icon: Globe2 },
  { id: 'dark', label: 'Dark Map', icon: MapIcon },
  { id: 'atlas', label: 'Regular Map', icon: Layers },
  { id: 'satellite', label: 'Satellite', icon: Satellite },
];

const TOP_TABS = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'flights', label: 'Flights', icon: Plane },
  { id: 'vessels', label: 'Ships & Navy', icon: Ship },
  { id: 'rail', label: 'Railways', icon: TrainFront },
];

export default function App() {
  const [flights, setFlights] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [shippingLanes, setShippingLanes] = useState([]);
  const [railCorridors, setRailCorridors] = useState([]);
  const [trains, setTrains] = useState([]);
  const [stats, setStats] = useState(null);
  const [source, setSource] = useState('connecting');
  const [sourceNote, setSourceNote] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Top domain tab + interactive layer checkboxes
  const [activeTab, setActiveTab] = useState('all'); // all | flights | vessels | rail
  const [layers, setLayers] = useState({ flights: true, vessels: true, rail: true });

  // 4 viewpoints: 'globe' | 'dark' | 'atlas' | 'satellite'
  const [viewOption, setViewOption] = useState('globe');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('World');
  const [countryFilter, setCountryFilter] = useState('all');
  const [airlineFilter, setAirlineFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [selectedEntity, setSelectedEntity] = useState(null); // vessel or rail
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);

  const vpTimerRef = useRef(null);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'all') setLayers({ flights: true, vessels: true, rail: true });
    else if (tabId === 'flights') setLayers({ flights: true, vessels: false, rail: false });
    else if (tabId === 'vessels') setLayers({ flights: false, vessels: true, rail: false });
    else if (tabId === 'rail') setLayers({ flights: false, vessels: false, rail: true });
  };

  const toggleLayer = (key) => {
    setLayers((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const count = Number(next.flights) + Number(next.vessels) + Number(next.rail);
      if (count === 3) setActiveTab('all');
      else if (next.flights && count === 1) setActiveTab('flights');
      else if (next.vessels && count === 1) setActiveTab('vessels');
      else if (next.rail && count === 1) setActiveTab('rail');
      else setActiveTab('all');
      return next;
    });
  };

  const mergeViewportFlights = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setFlights((prev) => {
      const map = new Map(prev.map((f) => [f.icao24, f]));
      for (const f of incoming) map.set(f.icao24, f);
      return Array.from(map.values()).slice(0, 2600);
    });
  }, []);

  const fetchAll = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const [fRes, vRes, rRes] = await Promise.all([
        fetch(`/api/flights${force ? '?force=1' : ''}`),
        fetch('/api/vessels'),
        fetch('/api/rail'),
      ]);
      if (fRes.ok) {
        const data = await fRes.json();
        setFlights(data.flights || []);
        setStats((prev) => ({ ...(prev || {}), ...(data.stats || {}) }));
        setSource(data.source || 'live');
        setSourceNote(data.error || '');
        setLastUpdated(data.ts || Date.now());
      }
      if (vRes.ok) {
        const vd = await vRes.json();
        setVessels(vd.vessels || []);
        setShippingLanes(vd.lanes || []);
      }
      if (rRes.ok) {
        const rd = await rRes.json();
        setRailCorridors(rd.corridors || []);
        setTrains(rd.trains || []);
      }
    } catch (err) {
      setSourceNote(`Backend sync error: ${err.message}`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(false);
    let ws;
    let closed = false;
    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'snapshot') {
            if (Array.isArray(msg.flights)) setFlights(msg.flights);
            if (Array.isArray(msg.vessels)) setVessels(msg.vessels);
            if (Array.isArray(msg.shippingLanes)) setShippingLanes(msg.shippingLanes);
            if (Array.isArray(msg.railCorridors)) setRailCorridors(msg.railCorridors);
            if (Array.isArray(msg.trains)) setTrains(msg.trains);
            if (msg.stats) setStats(msg.stats);
            if (msg.source) setSource(msg.source);
            setSourceNote(msg.error || '');
            setLastUpdated(msg.ts || Date.now());
          }
        } catch {}
      };
      ws.onclose = () => { if (!closed) setTimeout(connect, 4000); };
    };
    connect();
    return () => { closed = true; ws?.close(); };
  }, [fetchAll]);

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
        if (data.source && data.source !== 'simulated') mergeViewportFlights(data.flights);
      } catch {}
    }, 650);
  }, [mergeViewportFlights]);

  const handleSelectFlight = useCallback(async (flight) => {
    if (!flight) return;
    setSelectedEntity(null);
    setSelectedFlight(flight);
    setSelectedDetails(null);
    setDetailsLoading(true);
    setAutoRotate(false);
    try {
      const qs = new URLSearchParams({ callsign: flight.callsign || '', lat: String(flight.lat), lon: String(flight.lon) });
      const res = await fetch(`/api/flight/${encodeURIComponent(flight.icao24)}?${qs.toString()}`);
      if (res.ok) setSelectedDetails(await res.json());
    } catch {} finally {
      setDetailsLoading(false);
    }
  }, []);

  const handleSelectEntity = useCallback((entity) => {
    setSelectedFlight(null);
    setSelectedDetails(null);
    setFollowSelected(false);
    setAutoRotate(false);
    setSelectedEntity(entity);
  }, []);

  const jumpToRegion = (region) => {
    setRegionFilter(region.id);
    setFollowSelected(false);
    setAutoRotate(false);
    setFocusTarget({ ...region, nonce: Date.now() });
  };

  const toggleAlwaysOnTop = async () => {
    if (window.skypulse?.toggleAlwaysOnTop) setAlwaysOnTop(await window.skypulse.toggleAlwaysOnTop());
  };

  const countriesList = useMemo(() => {
    const s = new Set();
    for (const f of flights) if (f.country) s.add(f.country);
    for (const v of vessels) if (v.country) s.add(v.country);
    for (const t of trains) if (t.country) s.add(t.country);
    return Array.from(s).sort();
  }, [flights, vessels, trains]);

  const airlinesList = useMemo(() => {
    const s = new Set();
    for (const f of flights) if (f.airlineName) s.add(f.airlineName);
    return Array.from(s).sort();
  }, [flights]);

  const q = search.trim().toLowerCase();

  const filteredFlights = useMemo(() => flights.filter((f) => {
    if (countryFilter !== 'all' && f.country !== countryFilter) return false;
    if (airlineFilter !== 'all' && f.airlineName !== airlineFilter) return false;
    if (statusFilter === 'airborne' && f.onGround) return false;
    if (statusFilter === 'delayed' && !/delay|late/i.test(f.delayStatus || '')) return false;
    if (statusFilter === 'military' && !f.isMilitary) return false;
    if (statusFilter === 'high' && (f.altitudeFt || 0) < 35000) return false;
    if (q) {
      const hay = `${f.flightNumber || ''} ${f.callsign || ''} ${f.airlineName || ''} ${f.country || ''} ${f.registration || ''} ${f.make || ''} ${f.model || ''} ${f.origin?.iata || ''} ${f.dest?.iata || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [flights, q, countryFilter, airlineFilter, statusFilter]);

  const filteredVessels = useMemo(() => vessels.filter((v) => {
    if (countryFilter !== 'all' && v.country !== countryFilter) return false;
    if (statusFilter === 'military' && !v.isNavy) return false;
    if (q) {
      const hay = `${v.name} ${v.operator} ${v.country} ${v.type} ${v.origin} ${v.destination}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [vessels, q, countryFilter, statusFilter]);

  const filteredTrains = useMemo(() => trains.filter((t) => {
    if (regionFilter !== 'World' && t.region !== regionFilter) return false;
    if (countryFilter !== 'all' && t.country !== countryFilter) return false;
    if (statusFilter === 'delayed' && t.delayMinutes <= 0) return false;
    if (q) {
      const hay = `${t.trainNumber} ${t.corridorName} ${t.operator} ${t.country} ${t.region || ''} ${t.origin} ${t.destination} ${t.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [trains, q, regionFilter, countryFilter, statusFilter]);

  const activeRoute = useMemo(() => {
    if (selectedDetails?.route?.origin && selectedDetails?.route?.dest) return selectedDetails.route;
    if (selectedFlight?.origin && selectedFlight?.dest) return { origin: selectedFlight.origin, dest: selectedFlight.dest };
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
      {/* Top Bar with Domain Switcher Tabs */}
      <header className="topbar glass">
        <div className="brand-group">
          <div className="brand-logo"><Radar size={18} /></div>
          <div>
            <div className="brand-title">SkyPulse</div>
            <div className="brand-sub">Air · Sea · Rail</div>
          </div>
          <span className={`source-pill mono ${sourceClass}`} title={sourceNote || 'Live telemetry'}>
            <span className="pulse-dot" />
            {sourceLabel}
          </span>
        </div>

        {/* Top Domain Tabs: All | Flights | Ships & Navy | Railways */}
        <nav className="top-tabs">
          {TOP_TABS.map((tab) => {
            const Icon = tab.icon;
            const count =
              tab.id === 'all'
                ? filteredFlights.length + filteredVessels.length + filteredTrains.length
                : tab.id === 'flights'
                  ? filteredFlights.length
                  : tab.id === 'vessels'
                    ? filteredVessels.length
                    : filteredTrains.length;
            return (
              <button
                key={tab.id}
                className={`top-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => handleTabChange(tab.id)}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                <span className="tab-count mono">{count}</span>
              </button>
            );
          })}
        </nav>

        <div className="topbar-actions">
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Flight, ship, train, country…"
            />
          </div>
          <button className={`btn-icon ${refreshing ? 'spin' : ''}`} onClick={() => fetchAll(true)} title="Refresh all feeds">
            <RefreshCw size={15} />
          </button>
          {window.skypulse?.isElectron && (
            <button className={`btn-icon ${alwaysOnTop ? 'active' : ''}`} onClick={toggleAlwaysOnTop} title="Pin always on top">
              <Pin size={15} />
            </button>
          )}
        </div>
      </header>

      {/* Main Radar Stage */}
      <main className="radar-stage">
        {viewOption === 'globe' ? (
          <GlobeRadar3D
            flights={filteredFlights}
            vessels={filteredVessels}
            shippingLanes={shippingLanes}
            railCorridors={railCorridors}
            trains={filteredTrains}
            layers={layers}
            selectedFlight={selectedFlight}
            selectedEntity={selectedEntity}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            autoRotate={autoRotate}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onSelectEntity={handleSelectEntity}
            onViewportChange={handleViewportChange}
          />
        ) : (
          <MapRadar2D
            flights={filteredFlights}
            vessels={filteredVessels}
            shippingLanes={shippingLanes}
            railCorridors={railCorridors}
            trains={filteredTrains}
            layers={layers}
            selectedFlight={selectedFlight}
            selectedEntity={selectedEntity}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            mapStyle={viewOption}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onSelectEntity={handleSelectEntity}
            onViewportChange={handleViewportChange}
          />
        )}

        {/* Prominent 4-Option Viewpoint Switcher (Globe + 3 Map Types) */}
        <div className="viewpoint-pill glass">
          {VIEW_OPTIONS.map((v) => {
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                className={`vp-btn ${viewOption === v.id ? 'active' : ''}`}
                onClick={() => setViewOption(v.id)}
              >
                <Icon size={13} /> {v.label}
              </button>
            );
          })}
        </div>

        {/* Left Floating Sidebar */}
        <aside className={`sidebar-drawer glass ${sidebarOpen ? '' : 'collapsed'}`}>
          <button className="sidebar-toggle" onClick={() => setSidebarOpen((v) => !v)}>
            {sidebarOpen ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>

          {sidebarOpen && (
            <div className="sidebar-content">
              {/* Interactive Layer Checkboxes */}
              <div className="ctrl-group">
                <div className="ctrl-label">Visible Layers</div>
                <div className="layer-checks">
                  <label className={`layer-check ${layers.flights ? 'on' : ''}`}>
                    <input type="checkbox" checked={layers.flights} onChange={() => toggleLayer('flights')} />
                    <Plane size={13} /> <span>Flights ({filteredFlights.length})</span>
                  </label>
                  <label className={`layer-check ${layers.vessels ? 'on' : ''}`}>
                    <input type="checkbox" checked={layers.vessels} onChange={() => toggleLayer('vessels')} />
                    <Ship size={13} /> <span>Ships &amp; Navy ({filteredVessels.length})</span>
                  </label>
                  <label className={`layer-check ${layers.rail ? 'on' : ''}`}>
                    <input type="checkbox" checked={layers.rail} onChange={() => toggleLayer('rail')} />
                    <TrainFront size={13} /> <span>Railways ({filteredTrains.length})</span>
                  </label>
                </div>

                <div className="chip-row" style={{ marginTop: 8 }}>
                  <button className={`chip ${showLabels ? 'active' : ''}`} onClick={() => setShowLabels((v) => !v)}>
                    <Tag size={11} /> Labels
                  </button>
                  {viewOption === 'globe' && (
                    <button className={`chip ${autoRotate ? 'active' : ''}`} onClick={() => setAutoRotate((v) => !v)}>
                      <RotateCw size={11} /> Auto-Rotate
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Regions */}
              <div className="ctrl-group">
                <div className="ctrl-label">Region ({regionFilter})</div>
                <div className="region-grid">
                  {QUICK_REGIONS.map((r) => (
                    <button
                      key={r.id}
                      className={`region-btn ${regionFilter === r.id ? 'active' : ''}`}
                      onClick={() => jumpToRegion(r)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filters */}
              <div className="ctrl-group">
                <div className="ctrl-label">Filter Network</div>
                <div className="select-stack">
                  <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)}>
                    <option value="all">All Countries ({countriesList.length})</option>
                    {countriesList.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {layers.flights && (
                    <select value={airlineFilter} onChange={(e) => setAirlineFilter(e.target.value)}>
                      <option value="all">All Airlines ({airlinesList.length})</option>
                      {airlinesList.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  )}
                </div>
                <div className="chip-row" style={{ marginTop: 8 }}>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'airborne', label: 'Airborne' },
                    { id: 'delayed', label: 'Delayed' },
                    { id: 'military', label: 'Navy/Mil' },
                    { id: 'high', label: 'FL350+' },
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

              {/* Dynamic Active List */}
              <div className="ctrl-group flight-list-group">
                <div className="ctrl-label">
                  {activeTab === 'vessels'
                    ? `Ships & Navy (${filteredVessels.length})`
                    : activeTab === 'rail'
                      ? `Live Trains (${filteredTrains.length})`
                      : `Active Traffic`}
                </div>
                <div className="flight-list">
                  {(activeTab === 'vessels' || (activeTab === 'all' && layers.vessels && !layers.flights)) &&
                    filteredVessels.slice(0, 45).map((v) => (
                      <button
                        key={v.id}
                        className={`flight-row ${selectedEntity?.id === v.id ? 'selected' : ''}`}
                        onClick={() => {
                          handleSelectEntity(v);
                          setFocusTarget({ lat: v.lat, lon: v.lon, zoom: 5, scale: 2.0, nonce: Date.now() });
                        }}
                      >
                        <div className="flight-row-top">
                          <span className="bold flight-num">
                            {v.isNavy ? <Shield size={11} style={{ color: '#c084fc' }} /> : <Ship size={11} style={{ color: '#2dd4bf' }} />}
                            {v.name}
                          </span>
                          <span className="mono" style={{ fontSize: 10, color: v.isNavy ? '#c084fc' : '#2dd4bf' }}>
                            {v.speedKts} kts
                          </span>
                        </div>
                        <div className="flight-row-sub">
                          <span>{v.flag} {v.operator}</span>
                          <span>{v.type}</span>
                        </div>
                      </button>
                    ))}

                  {(activeTab === 'rail' || (activeTab === 'all' && layers.rail && !layers.flights && !layers.vessels)) &&
                    filteredTrains.map((t) => (
                      <button
                        key={t.id}
                        className={`flight-row ${selectedEntity?.id === t.id ? 'selected' : ''}`}
                        onClick={() => {
                          handleSelectEntity(t);
                          setFocusTarget({ lat: t.lat, lon: t.lon, zoom: 5, scale: 2.2, nonce: Date.now() });
                        }}
                      >
                        <div className="flight-row-top">
                          <span className="bold flight-num">
                            <TrainFront size={11} style={{ color: t.color }} /> {t.trainNumber}
                          </span>
                          <span className={`flight-delay-tag mono ${t.delayMinutes > 0 ? 'warn' : 'pos'}`}>
                            {t.delayMinutes > 0 ? 'LATE' : `${t.onTimePct}%`}
                          </span>
                        </div>
                        <div className="flight-row-sub">
                          <span>{t.flag} {t.operator}</span>
                          <span className="mono">{t.speedKmh} km/h</span>
                        </div>
                        <div className="flight-row-route mono">{t.origin} → {t.destination}</div>
                      </button>
                    ))}

                  {(activeTab === 'flights' || (activeTab === 'all' && layers.flights)) &&
                    filteredFlights.slice(0, 45).map((f) => {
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

        {/* Right Inspector Drawer */}
        {selectedFlight && (
          <FlightInspector
            flight={selectedFlight}
            details={selectedDetails}
            loading={detailsLoading}
            followSelected={followSelected}
            onToggleFollow={() => setFollowSelected((v) => !v)}
            onClose={() => { setSelectedFlight(null); setSelectedDetails(null); setFollowSelected(false); }}
          />
        )}
        {selectedEntity && (
          <EntityInspector entity={selectedEntity} onClose={() => setSelectedEntity(null)} />
        )}

        {/* Bottom Unified Legend Bar */}
        <div className="legend-bar glass mono">
          <span className="legend-item"><i style={{ background: '#38bdf8' }} />Flights</span>
          <span className="legend-item"><i style={{ background: '#2dd4bf' }} />Ships</span>
          <span className="legend-item"><i style={{ background: '#c084fc' }} />Navy/Mil</span>
          <span className="legend-item"><i style={{ background: '#fbbf24' }} />Rail</span>
          <span className="legend-sep">|</span>
          <span className="legend-sync">
            {stats?.countriesActive ? `${stats.countriesActive} countries · ` : ''}
            {lastUpdated ? `Sync ${new Date(lastUpdated).toLocaleTimeString()}` : 'Syncing…'}
          </span>
        </div>
      </main>
    </div>
  );
}
