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
  MapPin,
  CloudRain,
  Siren,
  Orbit,
} from 'lucide-react';
import GlobeRadar3D from './components/GlobeRadar3D.jsx';
import MapRadar2D from './components/MapRadar2D.jsx';
import FlightInspector from './components/FlightInspector.jsx';
import EntityInspector from './components/EntityInspector.jsx';
import CityInspector from './components/CityInspector.jsx';
import { formatAltitude } from './utils/flightMotion.js';
import { itemMatchesRegion } from './utils/regions.js';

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

const CITY_METRO_JUMPS = [
  { id: 'London', label: 'London Tube', lat: 51.515, lon: -0.125, zoom: 11, country: 'United Kingdom' },
  { id: 'Paris', label: 'Paris Métro', lat: 48.86, lon: 2.34, zoom: 11, country: 'France' },
  { id: 'Milan', label: 'Milan Metro', lat: 45.47, lon: 9.19, zoom: 11, country: 'Italy' },
  { id: 'Rome', label: 'Rome Metro', lat: 41.90, lon: 12.49, zoom: 11, country: 'Italy' },
  { id: 'Berlin', label: 'Berlin U-Bahn', lat: 52.52, lon: 13.38, zoom: 11, country: 'Germany' },
  { id: 'Madrid', label: 'Madrid Metro', lat: 40.42, lon: -3.70, zoom: 11, country: 'Spain' },
  { id: 'Delhi', label: 'Delhi Metro', lat: 28.62, lon: 77.21, zoom: 11, country: 'India' },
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
  { id: 'rail', label: 'Rail & Metros', icon: TrainFront },
];

export default function App() {
  const [flights, setFlights] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [shippingLanes, setShippingLanes] = useState([]);
  const [railCorridors, setRailCorridors] = useState([]);
  const [trains, setTrains] = useState([]);
  const [stats, setStats] = useState(null);
  const [totalLive, setTotalLive] = useState(null);
  const [sourceCounts, setSourceCounts] = useState({});
  const [source, setSource] = useState('connecting');
  const [sourceNote, setSourceNote] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Top header interactive layer checkboxes — ONLY Flights checked by default
  const [activeTab, setActiveTab] = useState('flights');
  const [layers, setLayers] = useState({
    flights: true,
    vessels: false,
    rail: false,
    weather: false,
    alerts: false,
    space: false,
  });
  const [weatherMeta, setWeatherMeta] = useState(null);
  const [satellites, setSatellites] = useState([]);

  // 4 viewpoints: 'globe' | 'dark' | 'atlas' | 'satellite'
  const [viewOption, setViewOption] = useState('globe');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showCities, setShowCities] = useState(true);
  const [showFlags, setShowFlags] = useState(false);
  const [showFlightTracks, setShowFlightTracks] = useState(false);
  const [showDayNight, setShowDayNight] = useState(false);
  const [resolvedRoutes, setResolvedRoutes] = useState({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('World');
  const [countryFilter, setCountryFilter] = useState('all');
  const [airlineFilter, setAirlineFilter] = useState('all');
  const [ownershipFilter, setOwnershipFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [selectedEntity, setSelectedEntity] = useState(null); // vessel or rail
  const [selectedCity, setSelectedCity] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);

  const vpTimerRef = useRef(null);

  // Focus-aware polling: pauses live background refreshes when tab/window is unfocused unless Always On is checked
  const [alwaysOn, setAlwaysOn] = useState(false);
  const [isAppFocused, setIsAppFocused] = useState(
    () => (typeof document !== 'undefined' ? !document.hidden && (typeof document.hasFocus === 'function' ? document.hasFocus() : true) : true),
  );
  const shouldPoll = alwaysOn || isAppFocused;

  useEffect(() => {
    const updateFocus = () => {
      const visible = !document.hidden;
      const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
      setIsAppFocused(visible && focused);
    };
    document.addEventListener('visibilitychange', updateFocus);
    window.addEventListener('focus', updateFocus);
    window.addEventListener('blur', updateFocus);
    return () => {
      document.removeEventListener('visibilitychange', updateFocus);
      window.removeEventListener('focus', updateFocus);
      window.removeEventListener('blur', updateFocus);
    };
  }, []);

  useEffect(() => {
    fetch('/api/polling', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: shouldPoll }),
    }).catch(() => {});
  }, [shouldPoll]);

  const clearSelectedFlight = () => {
    setSelectedFlight(null);
    setSelectedDetails(null);
    setFollowSelected(false);
  };

  const allLayersOn = Object.values(layers).every(Boolean);

  const handleToggleAllLayers = () => {
    if (allLayersOn) {
      setLayers({ flights: false, vessels: false, rail: false, weather: false, alerts: false, space: false });
      clearSelectedFlight();
      setActiveTab('flights');
    } else {
      setLayers({ flights: true, vessels: true, rail: true, weather: true, alerts: true, space: true });
      setActiveTab('all');
    }
  };

  const toggleLayer = (key) => {
    setLayers((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (key === 'flights' && !next.flights) {
        clearSelectedFlight();
      }
      const domainCount = Number(next.flights) + Number(next.vessels) + Number(next.rail);
      if (domainCount === 1 && next.flights) setActiveTab('flights');
      else if (domainCount === 1 && next.vessels) setActiveTab('vessels');
      else if (domainCount === 1 && next.rail) setActiveTab('rail');
      else setActiveTab('all');
      return next;
    });
  };

  // Lazy-fetch RainViewer radar tile URL only when Weather checkbox is checked AND polling is active
  useEffect(() => {
    if (!layers.weather || !shouldPoll) return;
    let active = true;
    const loadWeather = async () => {
      try {
        const res = await fetch('/api/weather');
        if (res.ok && active) {
          const data = await res.json();
          if (data?.tileUrl) setWeatherMeta(data);
        }
      } catch {}
    };
    loadWeather();
    const t = setInterval(loadWeather, 5 * 60_000);
    return () => { active = false; clearInterval(t); };
  }, [layers.weather, shouldPoll]);

  // Lazy-fetch live ISS telemetry only when Space checkbox is checked AND polling is active
  useEffect(() => {
    if (!layers.space || !shouldPoll) return;
    let active = true;
    const loadSpace = async () => {
      try {
        const res = await fetch('/api/space');
        if (res.ok && active) {
          const data = await res.json();
          if (Array.isArray(data?.satellites)) setSatellites(data.satellites);
        }
      } catch {}
    };
    loadSpace();
    const t = setInterval(loadSpace, 10_000);
    return () => { active = false; clearInterval(t); };
  }, [layers.space, shouldPoll]);

  const mergeViewportFlights = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setFlights((prev) => {
      const map = new Map(prev.map((f) => [f.icao24, f]));
      for (const f of incoming) map.set(f.icao24, f);
      return Array.from(map.values()).slice(0, 15000);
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
        if (Number.isFinite(data.totalLive)) setTotalLive(data.totalLive);
        if (data.sourceCounts) setSourceCounts(data.sourceCounts);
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
            if (Number.isFinite(msg.totalLive)) setTotalLive(msg.totalLive);
            if (msg.sourceCounts) setSourceCounts(msg.sourceCounts);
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

  const handleViewportChange = useCallback(() => {
    // Background collector already gathers global flights continuously; avoid extra live HTTP
    // calls on pan/zoom so the map stays responsive and never stalls.
  }, []);

  const handleSelectFlight = useCallback(async (flight) => {
    if (!flight) return;
    setSelectedEntity(null);
    setSelectedCity(null);
    setSelectedFlight(flight);
    setSelectedDetails(null);
    setDetailsLoading(true);
    setAutoRotate(false);
    try {
      const qs = new URLSearchParams({ callsign: flight.callsign || '', lat: String(flight.lat), lon: String(flight.lon) });
      const res = await fetch(`/api/flight/${encodeURIComponent(flight.icao24)}?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedDetails(data);
        if ((data.route?.origin && data.route?.dest) || (Array.isArray(data.trackPoints) && data.trackPoints.length >= 2)) {
          setResolvedRoutes((prev) => ({
            ...prev,
            [flight.icao24]: {
              origin: data.route?.origin || prev[flight.icao24]?.origin || null,
              dest: data.route?.dest || prev[flight.icao24]?.dest || null,
              trackPoints: Array.isArray(data.trackPoints) && data.trackPoints.length >= 2
                ? data.trackPoints
                : prev[flight.icao24]?.trackPoints || [],
            },
          }));
        }
        if (data.liveTelemetry) {
          setSelectedFlight((prev) =>
            prev && prev.icao24 === flight.icao24 ? { ...prev, ...data.liveTelemetry } : prev,
          );
        }
      }
    } catch {} finally {
      setDetailsLoading(false);
    }
  }, []);

  const handleSelectEntity = useCallback((entity) => {
    setSelectedFlight(null);
    setSelectedDetails(null);
    setSelectedCity(null);
    setFollowSelected(false);
    setAutoRotate(false);
    setSelectedEntity(entity);
  }, []);

  const handleSelectCity = useCallback((city) => {
    setSelectedFlight(null);
    setSelectedDetails(null);
    setSelectedEntity(null);
    setFollowSelected(false);
    setAutoRotate(false);
    setSelectedCity(city);
  }, []);

  const resetAllFilters = useCallback(() => {
    setRegionFilter('World');
    setCountryFilter('all');
    setAirlineFilter('all');
    setOwnershipFilter('all');
    setStatusFilter('all');
    setSearch('');
  }, []);

  const jumpToRegion = (region) => {
    // Cancel any pending viewport fetch so it cannot race with a reset/region change
    if (vpTimerRef.current) clearTimeout(vpTimerRef.current);
    setRegionFilter(region.id);
    // Clear stale country/airline/ownership filters so counts always reflect the chosen region accurately
    setCountryFilter('all');
    setAirlineFilter('all');
    setOwnershipFilter('all');
    if (region.id === 'World') {
      setStatusFilter('all');
      setSearch('');
    }
    setFollowSelected(false);
    setAutoRotate(false);
    setFocusTarget({ ...region, nonce: Date.now() });
  };

  const hasActiveFilters =
    regionFilter !== 'World' ||
    countryFilter !== 'all' ||
    airlineFilter !== 'all' ||
    ownershipFilter !== 'all' ||
    statusFilter !== 'all' ||
    search.trim() !== '';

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
    if (!itemMatchesRegion(f, regionFilter)) return false;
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
  }), [flights, q, regionFilter, countryFilter, airlineFilter, statusFilter]);

  const filteredVessels = useMemo(() => vessels.filter((v) => {
    if (!itemMatchesRegion(v, regionFilter)) return false;
    if (countryFilter !== 'all' && v.country !== countryFilter) return false;
    if (statusFilter === 'military' && !v.isNavy) return false;
    if (q) {
      const hay = `${v.name} ${v.operator} ${v.country} ${v.type} ${v.origin} ${v.destination}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [vessels, q, regionFilter, countryFilter, statusFilter]);

  const filteredTrains = useMemo(() => trains.filter((t) => {
    if (!itemMatchesRegion(t, regionFilter)) return false;
    if (countryFilter !== 'all' && t.country !== countryFilter) return false;
    if (ownershipFilter !== 'all' && (t.ownership || 'Government') !== ownershipFilter) return false;
    if (statusFilter === 'delayed' && t.delayMinutes <= 0) return false;
    if (q) {
      const hay = `${t.trainNumber} ${t.corridorName} ${t.operator} ${t.country} ${t.region || ''} ${t.origin} ${t.destination} ${t.category || ''} ${t.ownership || ''} ${t.serviceType || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [trains, q, regionFilter, countryFilter, ownershipFilter, statusFilter]);

  const activeRoute = useMemo(() => {
    if (!layers.flights) return null;
    const tp = selectedDetails?.trackPoints?.length >= 2
      ? selectedDetails.trackPoints
      : selectedFlight?.icao24
        ? resolvedRoutes[selectedFlight.icao24]?.trackPoints || null
        : null;
    if (selectedDetails?.route?.origin && selectedDetails?.route?.dest) {
      return { ...selectedDetails.route, trackPoints: tp };
    }
    if (selectedFlight?.origin && selectedFlight?.dest) {
      return { origin: selectedFlight.origin, dest: selectedFlight.dest, trackPoints: tp };
    }
    if (tp && tp.length >= 2) {
      return { origin: null, dest: null, trackPoints: tp };
    }
    return null;
  }, [selectedDetails, selectedFlight, resolvedRoutes]);

  const activeFeedCount = Object.keys(sourceCounts || {}).filter((k) => k !== 'simulated').length;
  const sourceLabel =
    source === 'fused'
      ? `LIVE · FUSED (${activeFeedCount} FEEDS)`
      : source === 'opensky'
        ? 'LIVE · OPENSKY'
        : source === 'adsb.fi' || source === 'adsb.lol' || source === 'airplanes.live' || source === 'adsb.one'
          ? `LIVE · ${source.toUpperCase()}`
          : source === 'simulated'
            ? 'GLOBAL SIM FALLBACK'
            : 'CONNECTING…';
  const sourceClass = source === 'simulated' ? 'pill-amber' : source === 'connecting' ? 'pill-muted' : 'pill-live';

  // Dynamic live summaries for the top KPI bar & contextual sub-section line
  const flightSummary = useMemo(() => {
    const total = filteredFlights.length;
    let airborne = 0;
    let onGround = 0;
    let delayed = 0;
    let military = 0;
    const airlines = new Set();
    const countries = new Set();
    for (const f of filteredFlights) {
      if (f.onGround) onGround++;
      else airborne++;
      if (f.isMilitary) military++;
      if (/delay|late/i.test(f.delayStatus || '')) delayed++;
      if (f.airlineName) airlines.add(f.airlineName);
      if (f.country) countries.add(f.country);
    }
    const onTime = Math.max(0, total - delayed);
    return {
      total,
      airborne,
      onGround,
      onTime,
      delayed,
      onTimePct: total > 0 ? Math.round((onTime / total) * 100) : 0,
      military,
      airlines: airlines.size,
      countries: countries.size,
    };
  }, [filteredFlights]);

  const vesselSummary = useMemo(() => {
    const total = filteredVessels.length;
    const navy = filteredVessels.filter((v) => v.isNavy).length;
    const commercial = total - navy;
    const countries = new Set(filteredVessels.map((v) => v.country).filter(Boolean)).size;
    return { total, commercial, navy, lanes: shippingLanes.length, countries };
  }, [filteredVessels, shippingLanes]);

  const railSummary = useMemo(() => {
    const total = filteredTrains.length;
    const metros = filteredTrains.filter((t) => /metro|underground|subway|u-bahn|rapid/i.test(t.category || '')).length;
    const gov = filteredTrains.filter((t) => (t.ownership || 'Government') === 'Government').length;
    const priv = filteredTrains.filter((t) => t.ownership === 'Private').length;
    const intercity = total - metros;
    const delayed = filteredTrains.filter((t) => (t.delayMinutes || 0) > 0).length;
    const onTime = Math.max(0, total - delayed);
    const corridors = new Set(filteredTrains.map((t) => t.corridorId)).size;
    const countries = new Set(filteredTrains.map((t) => t.country).filter(Boolean)).size;
    return {
      total,
      metros,
      gov,
      priv,
      intercity,
      onTime,
      delayed,
      onTimePct: total > 0 ? Math.round((onTime / total) * 100) : 0,
      corridors,
      countries,
    };
  }, [filteredTrains]);

  const summaryItems = useMemo(() => {
    if (activeTab === 'flights') {
      return [
        { label: 'In the Air', value: flightSummary.airborne, cls: 'sky' },
        { label: 'On Time', value: `${flightSummary.onTime} (${flightSummary.onTimePct}%)`, cls: 'pos' },
        { label: 'Delayed', value: flightSummary.delayed, cls: 'warn' },
        { label: 'On Ground', value: flightSummary.onGround, cls: '' },
        { label: 'Gov / Mil', value: flightSummary.military, cls: 'violet' },
        { label: 'Airlines', value: flightSummary.airlines, cls: '' },
        { label: 'Countries', value: flightSummary.countries, cls: '' },
      ];
    }
    if (activeTab === 'vessels') {
      return [
        { label: 'Total Vessels', value: vesselSummary.total, cls: 'teal' },
        { label: 'Commercial', value: vesselSummary.commercial, cls: '' },
        { label: 'Naval Fleet', value: vesselSummary.navy, cls: 'violet' },
        { label: 'Underway', value: vesselSummary.total, cls: 'pos' },
        { label: 'Ocean Lanes', value: vesselSummary.lanes, cls: '' },
        { label: 'Flag States', value: vesselSummary.countries, cls: '' },
      ];
    }
    if (activeTab === 'rail') {
      return [
        { label: 'Active Trains', value: railSummary.total, cls: 'warn' },
        { label: 'Metros / Tube', value: railSummary.metros, cls: 'sky' },
        { label: 'Gov-Owned', value: railSummary.gov, cls: 'pos' },
        { label: 'Private', value: railSummary.priv, cls: 'warn' },
        { label: 'On Time', value: `${railSummary.onTime} (${railSummary.onTimePct}%)`, cls: 'pos' },
        { label: 'Delayed', value: railSummary.delayed, cls: 'warn' },
        { label: 'Corridors', value: railSummary.corridors, cls: '' },
      ];
    }
    // 'all' tab
    return [
      { label: 'Total Active', value: flightSummary.total + vesselSummary.total + railSummary.total, cls: 'sky' },
      { label: 'In the Air', value: flightSummary.airborne, cls: 'sky' },
      { label: 'Flights On Time', value: flightSummary.onTime, cls: 'pos' },
      { label: 'Flights Delayed', value: flightSummary.delayed, cls: 'warn' },
      { label: 'Ships & Navy', value: `${vesselSummary.total} (${vesselSummary.navy} navy)`, cls: 'teal' },
      { label: 'Rail & Metros', value: `${railSummary.total} (${railSummary.metros} metro)`, cls: 'warn' },
      { label: 'Countries', value: countriesList.length, cls: '' },
    ];
  }, [activeTab, flightSummary, vesselSummary, railSummary, countriesList.length]);

  const summarySubline = useMemo(() => {
    const regionTxt = regionFilter !== 'World' ? ` · Region: ${regionFilter}` : '';
    const selTxt = selectedFlight
      ? ` · Selected: ${selectedFlight.flightNumber || selectedFlight.callsign} (${selectedFlight.airlineName})`
      : selectedEntity
        ? ` · Selected: ${selectedEntity.name || selectedEntity.trainNumber}`
        : '';

    if (activeTab === 'flights') {
      const liveTxt = totalLive && totalLive > flightSummary.total ? ` (${totalLive.toLocaleString()} live worldwide)` : '';
      const srcEntries = Object.entries(sourceCounts || {}).filter(([k, v]) => k !== 'simulated' && v > 0);
      const srcTxt = srcEntries.length > 0
        ? ` · Feeds: ${srcEntries.map(([k, v]) => `${k} ${v.toLocaleString()}`).join(' + ')}`
        : '';
      const noteTxt = sourceNote ? ` · ${sourceNote}` : '';
      return `Flights Summary — ${flightSummary.airborne.toLocaleString()} airborne${liveTxt}, ${flightSummary.onTime.toLocaleString()} on time (${flightSummary.onTimePct}%), ${flightSummary.delayed.toLocaleString()} delayed across ${flightSummary.airlines} airlines & ${flightSummary.countries} countries${regionTxt}${srcTxt}${selTxt}${noteTxt}`;
    }
    if (activeTab === 'vessels') {
      return `Ships & Navy Summary — ${vesselSummary.commercial} commercial vessels + ${vesselSummary.navy} naval fleet ships underway across ${vesselSummary.lanes} global ocean shipping lanes${regionTxt}${selTxt}`;
    }
    if (activeTab === 'rail') {
      return `Rail & Metros Summary — ${railSummary.total} live trains across ${railSummary.corridors} corridors (includes ${railSummary.metros} metro lines in India, London, Italy, Europe & worldwide) · OpenRailwayMap real tracks active on 2D maps${regionTxt}${selTxt}`;
    }
    return `Unified Air · Sea · Rail — ${flightSummary.airborne} flights airborne (${flightSummary.onTime} on time, ${flightSummary.delayed} delayed) · ${vesselSummary.total} ships & navy · ${railSummary.total} trains & metros${regionTxt}${selTxt}`;
  }, [activeTab, flightSummary, vesselSummary, railSummary, regionFilter, selectedFlight, selectedEntity]);

  return (
    <div className="app-shell">
      {/* Top Bar with Domain Switcher Tabs */}
      <header className="topbar glass">
        <div className="brand-group">
          <div className="brand-logo"><Radar size={18} /></div>
          <div>
            <div className="brand-title">World Radar</div>
            <div className="brand-sub">Air · Sea · Rail · Space</div>
          </div>
          <span className={`source-pill mono ${sourceClass}`} title={sourceNote || 'Live telemetry'}>
            <span className="pulse-dot" />
            {sourceLabel}
          </span>
        </div>

        {/* Top Header Layer Checkboxes (ONLY Flights checked by default; add/remove any layer individually) */}
        <nav className="top-tabs" aria-label="Map layers">
          <button
            className={`top-tab ${allLayersOn ? 'active' : ''}`}
            onClick={handleToggleAllLayers}
            title={allLayersOn ? 'Uncheck all layers' : 'Enable all layers'}
          >
            <Layers size={13} />
            <span>All</span>
          </button>
          {[
            { key: 'flights', label: 'Flights', icon: Plane, count: filteredFlights.length, title: 'Live global aircraft' },
            { key: 'vessels', label: 'Ships', icon: Ship, count: filteredVessels.length, title: 'Commercial vessels & naval fleet' },
            { key: 'rail', label: 'Rail', icon: TrainFront, count: filteredTrains.length, title: 'Global rail & metro networks' },
            { key: 'weather', label: 'Weather', icon: CloudRain, count: null, title: 'Live RainViewer precipitation radar (2D maps)' },
            {
              key: 'alerts',
              label: 'Alerts',
              icon: Siren,
              count: flights.filter((f) => f.squawk === '7700' || f.squawk === '7600' || f.squawk === '7500').length,
              title: 'Emergency squawks (7700/7600/7500) & METAR weather',
            },
            { key: 'space', label: 'Space', icon: Orbit, count: satellites.length || 1, title: 'Day/Night terminator & live ISS tracker' },
          ].map((item) => {
            const Icon = item.icon;
            const checked = Boolean(layers[item.key]);
            return (
              <label
                key={item.key}
                className={`top-tab top-tab-check ${checked ? 'active' : ''} ${item.key === 'alerts' && item.count > 0 ? 'alert-hot' : ''}`}
                title={item.title}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleLayer(item.key)}
                />
                <Icon size={13} />
                <span>{item.label}</span>
                {item.count !== null && <span className="tab-count mono">{item.count}</span>}
              </label>
            );
          })}
          <label
            className={`top-tab top-tab-check ${alwaysOn ? 'active' : ''}`}
            title="Keep live polling active even when this window/tab is unfocused (unchecked = pause refreshes while unfocused to save API & bandwidth)"
          >
            <input
              type="checkbox"
              checked={alwaysOn}
              onChange={(e) => setAlwaysOn(e.target.checked)}
            />
            <span>Always On</span>
          </label>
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

      {/* Dynamic Summary Bar + Top-Right Color Legend + Contextual Sub-Section Line */}
      <section className="summary-strip glass">
        <div className="summary-top-row">
          <div className="summary-kpis">
            {summaryItems.map((it) => (
              <div className="summary-kpi" key={it.label}>
                <span className="summary-label">{it.label}</span>
                <span className={`summary-val mono ${it.cls}`}>{it.value}</span>
              </div>
            ))}
          </div>
          <div className="map-legend" aria-label="Map color legend">
            <span className="legend-title">
              {activeTab === 'vessels'
                ? 'Fleet:'
                : activeTab === 'rail'
                  ? 'Rail:'
                  : 'Map Alt:'}
            </span>
            {activeTab !== 'vessels' && activeTab !== 'rail' && (
              <>
                <span className="legend-item" title="On ground or below 500 ft">
                  <span className="legend-dot" style={{ background: '#94a3b8' }} />
                  <span>Ground</span>
                </span>
                <span className="legend-item" title="Climb / approach (500–10,000 ft)">
                  <span className="legend-dot" style={{ background: '#34d399' }} />
                  <span>&lt;10k</span>
                </span>
                <span className="legend-item" title="Mid altitude (10,000–24,000 ft)">
                  <span className="legend-dot" style={{ background: '#2dd4bf' }} />
                  <span>10–24k</span>
                </span>
                <span className="legend-item" title="High cruise (24,000–35,000 ft)">
                  <span className="legend-dot" style={{ background: '#38bdf8' }} />
                  <span>24–35k</span>
                </span>
                <span
                  className="legend-item"
                  title="Yellow plane on map = FL350+ cruise altitude (35,000+ ft), NOT delayed. Check Delayed KPI or Flight Inspector for schedule delay."
                >
                  <span className="legend-dot" style={{ background: '#fbbf24' }} />
                  <span>FL350+</span>
                </span>
                <span className="legend-item" title="Government or military aircraft">
                  <span className="legend-dot" style={{ background: '#c084fc' }} />
                  <span>Mil</span>
                </span>
              </>
            )}
            {activeTab === 'vessels' && (
              <>
                <span className="legend-item" title="Commercial cargo, tanker & passenger vessels">
                  <span className="legend-dot" style={{ background: '#2dd4bf' }} />
                  <span>Commercial</span>
                </span>
                <span className="legend-item" title="Naval fleet ships">
                  <span className="legend-dot" style={{ background: '#c084fc' }} />
                  <span>Naval Fleet</span>
                </span>
              </>
            )}
            {activeTab === 'rail' && (
              <>
                <span className="legend-item" title="Metro / Underground / rapid transit">
                  <span className="legend-dot" style={{ background: '#38bdf8' }} />
                  <span>Metro</span>
                </span>
                <span className="legend-item" title="Government-owned rail operator">
                  <span className="legend-dot" style={{ background: '#34d399' }} />
                  <span>Gov</span>
                </span>
                <span className="legend-item" title="Private rail operator">
                  <span className="legend-dot" style={{ background: '#fbbf24' }} />
                  <span>Private</span>
                </span>
              </>
            )}
            {activeTab === 'all' && (
              <>
                <span className="legend-sep">|</span>
                <span className="legend-item" title="Commercial shipping lanes & vessels">
                  <span className="legend-dot" style={{ background: '#2dd4bf' }} />
                  <span>Ships</span>
                </span>
                <span className="legend-item" title="Global rail corridors & trains">
                  <span className="legend-dot" style={{ background: '#f59e0b' }} />
                  <span>Rail</span>
                </span>
              </>
            )}
          </div>
        </div>
        <div className="summary-subline mono">{summarySubline}</div>
      </section>

      {/* Main Radar Stage */}
      <main className="radar-stage">
        {viewOption === 'globe' ? (
          <GlobeRadar3D
            flights={filteredFlights}
            vessels={filteredVessels}
            shippingLanes={shippingLanes}
            railCorridors={railCorridors}
            trains={filteredTrains}
            satellites={satellites}
            weatherMeta={weatherMeta}
            layers={layers}
            showCities={showCities}
            showFlags={showFlags}
            showFlightTracks={showFlightTracks}
            showDayNight={showDayNight}
            resolvedRoutes={resolvedRoutes}
            selectedFlight={selectedFlight}
            selectedEntity={selectedEntity}
            selectedCity={selectedCity}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            autoRotate={autoRotate}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onSelectEntity={handleSelectEntity}
            onSelectCity={handleSelectCity}
            onViewportChange={handleViewportChange}
            onToggleAutoRotate={() => setAutoRotate((v) => !v)}
          />
        ) : (
          <MapRadar2D
            flights={filteredFlights}
            vessels={filteredVessels}
            shippingLanes={shippingLanes}
            railCorridors={railCorridors}
            trains={filteredTrains}
            satellites={satellites}
            weatherMeta={weatherMeta}
            layers={layers}
            showCities={showCities}
            showFlags={showFlags}
            showFlightTracks={showFlightTracks}
            showDayNight={showDayNight}
            resolvedRoutes={resolvedRoutes}
            selectedFlight={selectedFlight}
            selectedEntity={selectedEntity}
            selectedCity={selectedCity}
            selectedRoute={activeRoute}
            followSelected={followSelected}
            mapStyle={viewOption}
            showLabels={showLabels}
            focusTarget={focusTarget}
            onSelectFlight={handleSelectFlight}
            onSelectEntity={handleSelectEntity}
            onSelectCity={handleSelectCity}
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

        {/* Top-Right Center Map Options (all three unchecked by default) */}
        <div
          className={`map-options-pill glass ${selectedFlight || selectedEntity || selectedCity ? 'shifted' : ''}`}
        >
          <label
            className={`map-opt-check ${showFlags ? 'on' : ''}`}
            title="Show country flag of each aircraft's airline / origin country"
          >
            <input
              type="checkbox"
              checked={showFlags}
              onChange={(e) => setShowFlags(e.target.checked)}
            />
            <span>Country Flags</span>
          </label>
          <label
            className={`map-opt-check ${showFlightTracks ? 'on' : ''}`}
            title="Show flight trajectory lines from origin to destination"
          >
            <input
              type="checkbox"
              checked={showFlightTracks}
              onChange={(e) => setShowFlightTracks(e.target.checked)}
            />
            <span>Flight Tracks</span>
          </label>
          <label
            className={`map-opt-check ${showDayNight ? 'on' : ''}`}
            title="Show real-time Day / Night solar terminator shadow"
          >
            <input
              type="checkbox"
              checked={showDayNight}
              onChange={(e) => setShowDayNight(e.target.checked)}
            />
            <span>Day / Night</span>
          </label>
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
                  <button className={`chip ${showCities ? 'active' : ''}`} onClick={() => setShowCities((v) => !v)} title="Show countries & major cities when zoomed in">
                    <MapPin size={11} /> Cities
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

                {layers.rail && (
                  <>
                    <div className="ctrl-label" style={{ marginTop: 10 }}>Zoom City Metro / Tube</div>
                    <div className="chip-row">
                      {CITY_METRO_JUMPS.map((city) => (
                        <button
                          key={city.id}
                          className="chip"
                          onClick={() => {
                            if (viewOption === 'globe') setViewOption('dark');
                            setActiveTab('rail');
                            setLayers({ flights: false, vessels: false, rail: true });
                            setRegionFilter('World');
                            setCountryFilter(city.country);
                            setOwnershipFilter('all');
                            setAutoRotate(false);
                            setFocusTarget({ lat: city.lat, lon: city.lon, zoom: city.zoom, scale: 3.8, nonce: Date.now() });
                          }}
                        >
                          {city.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Filters */}
              <div className="ctrl-group">
                <div className="ctrl-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Filter Network</span>
                  {hasActiveFilters && (
                    <button
                      className="chip"
                      style={{ padding: '2px 7px', fontSize: 10, color: '#38bdf8', borderColor: 'rgba(56,189,248,0.45)' }}
                      onClick={resetAllFilters}
                      title="Reset all filters back to World totals"
                    >
                      Reset All
                    </button>
                  )}
                </div>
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
                  {layers.rail && (
                    <select value={ownershipFilter} onChange={(e) => setOwnershipFilter(e.target.value)}>
                      <option value="all">All Rail Ownership (Gov &amp; Private)</option>
                      <option value="Government">Government-Owned (National / Metro)</option>
                      <option value="Private">Private / Open-Access (Italo, FlixTrain, Lumo…)</option>
                      <option value="Public-Private">Public-Private (Eurostar, Elizabeth Line…)</option>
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
        {selectedCity && (
          <CityInspector
            city={selectedCity}
            onZoomCity={(c) => {
              if (viewOption === 'globe') setViewOption('dark');
              setFocusTarget({ lat: c.lat, lon: c.lon, zoom: 11, scale: 3.6, nonce: Date.now() });
            }}
            onClose={() => setSelectedCity(null)}
          />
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
