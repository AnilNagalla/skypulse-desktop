import React from 'react';
import {
  X,
  Plane,
  Crosshair,
  Clock,
  Building2,
  Gauge,
  Compass,
  Navigation,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Info,
} from 'lucide-react';
import { formatAltitude, formatEta, formatClockLocal } from '../utils/flightMotion.js';

export default function FlightInspector({
  flight,
  details,
  loading,
  followSelected,
  onToggleFollow,
  onClose,
}) {
  if (!flight) return null;

  const d = details || {};
  const specs = d.aircraftSpecs || {};
  const own = d.ownership || {};
  const delay = d.delay || {};
  const route = d.route || {};
  const airline = d.airline || {};
  const bd = delay.breakdown || {};

  const origin = route.origin || flight.origin;
  const dest = route.dest || flight.dest;
  const progress = route.progressPct ?? flight.progressPct ?? 48;

  const delayToneClass =
    delay.tone === 'emerald' || delay.tone === 'teal'
      ? 'pos'
      : delay.tone === 'amber'
        ? 'warn'
        : delay.tone === 'orange' || delay.tone === 'rose'
          ? 'neg'
          : 'neutral';

  const ownershipToneClass =
    own.tone === 'emerald'
      ? 'badge-emerald'
      : own.tone === 'amber'
        ? 'badge-amber'
        : own.tone === 'violet'
          ? 'badge-violet'
          : 'badge-sky';

  const googleQuery = [
    flight.flightNumber || flight.callsign,
    airline.name && airline.name !== 'Unknown' && airline.name !== 'Private / Charter'
      ? airline.name
      : flight.airlineName && flight.airlineName !== 'Unknown' && flight.airlineName !== 'Private / Charter'
        ? flight.airlineName
        : '',
    'flight',
  ]
    .filter(Boolean)
    .join(' ');
  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}`;

  return (
    <aside className="inspector-drawer glass">
      <div className="inspector-header">
        <div>
          <div className="inspector-callsign-row">
            <span className="inspector-callsign mono">{flight.flightNumber || flight.callsign}</span>
            <span className="inspector-reg mono">{d.registration || flight.registration || flight.icao24?.toUpperCase()}</span>
          </div>
          <div className="inspector-airline">
            <span>{airline.flag || flight.flag || '🌐'}</span>
            <span>{airline.name || flight.airlineName || 'Commercial Operator'}</span>
            {airline.alliance && <span className="chip-subtle">{airline.alliance}</span>}
          </div>
        </div>
        <div className="inspector-header-actions">
          <button
            className="btn-icon btn-google"
            onClick={() => window.open(googleSearchUrl, '_blank', 'noopener,noreferrer')}
            title={`Search Google for ${googleQuery}`}
            aria-label={`Search Google for ${googleQuery}`}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
          </button>
          <button
            className={`btn-icon ${followSelected ? 'active' : ''}`}
            onClick={onToggleFollow}
            title="Lock camera on this aircraft"
          >
            <Crosshair size={15} />
          </button>
          <button className="btn-icon" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="inspector-body">
        {/* Aircraft Photo */}
        <div className="aircraft-photo-card">
          {d.photoUrl ? (
            <>
              <img src={d.photoUrl} alt={`${d.make || ''} ${d.model || ''}`} className="aircraft-photo" />
              {d.photoPhotographer && (
                <span className="photo-credit">Photo: {d.photoPhotographer}</span>
              )}
            </>
          ) : (
            <div className="aircraft-photo-fallback">
              <Plane size={42} strokeWidth={1.3} />
              <div className="fallback-model">
                {d.make || flight.make || 'Aircraft'} {d.model || flight.model || flight.typeCode || ''}
              </div>
              <div className="fallback-sub mono">ICAO24: {flight.icao24?.toUpperCase()}</div>
            </div>
          )}
        </div>

        {/* Route Card */}
        {(() => {
          const vr = flight.verticalRateFpm ?? 0;
          const alt = flight.altitudeFt ?? 0;
          // Lucide <Plane /> points upper-right (-45° from horizontal), so +45° is EXACTLY flat East.
          let routePhase = delay.flightPhase || 'En Route';
          let planeRotateDeg = 45; // flat right = cruising / level
          if (flight.onGround) {
            routePhase = flight.speedKts > 20 ? 'Taxi / Takeoff' : 'At Gate';
            planeRotateDeg = flight.speedKts > 20 ? 32 : 45;
          } else if (alt > 0 && alt < 6000 && vr < -250) {
            routePhase = 'Landing / Approach';
            planeRotateDeg = 72; // nose down
          } else if (vr < -350) {
            routePhase = 'Descending';
            planeRotateDeg = 65; // nose down
          } else if (vr > 350 && alt < 35000) {
            routePhase = 'Climbing';
            planeRotateDeg = 20; // nose up
          } else if (alt >= 25000) {
            routePhase = 'Cruising Altitude';
            planeRotateDeg = 45; // flat
          }

          const renderAirportTooltip = (ap, label, align) => {
            if (!ap) return null;
            const bias = Number.isFinite(ap.delayBias) ? ap.delayBias : null;
            const biasLabel =
              bias === null
                ? null
                : bias <= 0
                  ? 'Low delay tendency'
                  : bias <= 3
                    ? 'Moderate delay tendency'
                    : 'Elevated delay tendency';
            return (
              <div className={`airport-tooltip ${align}`} role="tooltip">
                <div className="at-head">
                  <span className="mono bold">{ap.iata || ap.icao || label}</span>
                  {ap.icao && ap.icao !== ap.iata && <span className="at-icao mono">{ap.icao}</span>}
                  {ap.flag && <span className="at-flag">{ap.flag}</span>}
                </div>
                <div className="at-name">{ap.name || ap.city || `${label} Airport`}</div>
                {(ap.city || ap.country) && (
                  <div className="at-loc">
                    {[ap.city, ap.country].filter(Boolean).join(', ')}
                  </div>
                )}
                {Number.isFinite(ap.lat) && Number.isFinite(ap.lon) && (
                  <div className="at-meta mono">
                    {ap.lat.toFixed(2)}°, {ap.lon.toFixed(2)}°
                  </div>
                )}
                {biasLabel && (
                  <div className={`at-bias ${bias <= 0 ? 'pos' : bias <= 3 ? 'neutral' : 'warn'}`}>
                    {biasLabel}
                  </div>
                )}
              </div>
            );
          };

          return (
            <div className="insp-card route-card">
              <div className="route-row">
                <div className="airport-col airport-hover" tabIndex={0}>
                  <div className="airport-code mono">{origin?.iata || 'DEP'}</div>
                  <div className="airport-city">{origin?.city || 'Origin pending'}</div>
                  {renderAirportTooltip(origin, 'Origin', 'left')}
                </div>
                <div className="route-center">
                  <div className="route-track">
                    <div className="route-fill" style={{ width: `${progress}%` }} />
                    <Plane
                      size={14}
                      className="route-plane-dot"
                      style={{
                        left: `${progress}%`,
                        transform: `translate(-50%, -50%) rotate(${planeRotateDeg}deg)`,
                      }}
                    />
                  </div>
                  <div className="route-meta mono">{routePhase}</div>
                </div>
                <div className="airport-col right airport-hover" tabIndex={0}>
                  <div className="airport-code mono">{dest?.iata || 'ARR'}</div>
                  <div className="airport-city">{dest?.city || 'Destination pending'}</div>
                  {renderAirportTooltip(dest, 'Destination', 'right')}
                </div>
              </div>
              {(origin?.name || dest?.name) && (
                <div className="route-airport-names">
                  <span className="airport-name-item" title={origin?.name || origin?.city || ''}>
                    {origin?.name || origin?.city || ''}
                  </span>
                  <span className="airport-name-item right" title={dest?.name || dest?.city || ''}>
                    {dest?.name || dest?.city || ''}
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Total Flight Time & Schedule Times (ABOVE Live Telemetry) */}
        <div className="insp-section-title">
          <Clock size={13} /> Flight Time & Schedule
        </div>
        <div className="insp-card">
          <div className="total-time-row">
            <span className="tel-label">Total Flight Time</span>
            <span className="mono bold sky-text">
              {route.totalFlightTimeMin ? formatEta(route.totalFlightTimeMin) : loading ? 'Calculating…' : '—'}
            </span>
          </div>
          <div className="times-grid">
            <div className="time-box">
              <div className="tel-label">Origin Departure ({origin?.iata || 'DEP'})</div>
              <div className="time-pair">
                <span>Scheduled</span>
                <span className="mono bold">{formatClockLocal(route.scheduledDepIso)}</span>
              </div>
              <div className="time-pair">
                <span>Actual / Start</span>
                <span className={`mono bold ${delay.delayMinutes > 30 ? 'neg' : delay.delayMinutes > 0 ? 'warn' : 'pos'}`}>
                  {formatClockLocal(route.actualDepIso)}
                </span>
              </div>
            </div>
            <div className="time-box">
              <div className="tel-label">Arrival ({dest?.iata || 'ARR'})</div>
              <div className="time-pair">
                <span>Planned Land</span>
                <span className="mono bold">{formatClockLocal(route.scheduledArrIso)}</span>
              </div>
              <div className="time-pair">
                <span>Est. Landing</span>
                <span className={`mono bold ${delay.delayMinutes > 30 ? 'neg' : delay.delayMinutes > 0 ? 'warn' : 'pos'}`}>
                  {formatClockLocal(route.estimatedArrIso)}
                  {delay.delayMinutes > 0 ? ` (+${delay.delayMinutes}m)` : delay.delayMinutes < 0 ? ` (${delay.delayMinutes}m)` : ''}
                </span>
              </div>
            </div>
          </div>
          <div className="data-note">
            <Info size={11} /> {route.timeSourceLabel || 'Local time shown · connect schedule API for live gate times'}
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="insp-section-title">
          <Navigation size={13} /> Live Telemetry
        </div>
        <div className="telemetry-grid">
          <div className="tel-cell">
            <span className="tel-label">Altitude</span>
            <span className="tel-val mono">{formatAltitude(flight.altitudeFt)}</span>
          </div>
          <div className="tel-cell">
            <span className="tel-label">Ground Speed</span>
            <span className="tel-val mono">{flight.speedKts ?? '—'} kts</span>
          </div>
          <div className="tel-cell">
            <span className="tel-label">Heading</span>
            <span className="tel-val mono"><Compass size={12} /> {flight.heading ?? 0}°</span>
          </div>
          <div className="tel-cell">
            <span className="tel-label">Vertical Rate</span>
            <span className="tel-val mono">
              {flight.verticalRateFpm > 0 ? `+${flight.verticalRateFpm}` : flight.verticalRateFpm ?? 0} fpm
            </span>
          </div>
          <div className="tel-cell">
            <span className="tel-label">Squawk</span>
            <span className="tel-val mono">{flight.squawk || '—'}</span>
          </div>
          <div className="tel-cell">
            <span className="tel-label">Flight Phase</span>
            <span className="tel-val">{delay.flightPhase || (flight.onGround ? 'On Ground' : 'Cruising')}</span>
          </div>
        </div>

        {/* Delay & On-Time Performance */}
        <div className="insp-section-title">
          <Clock size={13} /> Schedule & Delay Reliability
        </div>
        <div className="insp-card">
          <div className="delay-top">
            <div>
              <div className="tel-label">Current Status</div>
              <div className={`delay-status-big ${delayToneClass}`}>
                {delay.delayMinutes > 10 ? <AlertTriangle size={15} /> : <ShieldCheck size={15} />}
                <span>{delay.liveStatus || flight.delayStatus || 'On Time'}</span>
              </div>
            </div>
            <div className="delay-kpis">
              <div className="delay-kpi">
                <span className="mono bold pos">{delay.onTimePct ?? flight.onTimePct ?? '—'}%</span>
                <span className="tel-label">On Time</span>
              </div>
              <div className="delay-kpi">
                <span className="mono bold warn">{delay.delayedPct ?? (100 - (flight.onTimePct || 78))}%</span>
                <span className="tel-label">Delayed</span>
              </div>
              <div className="delay-kpi">
                <span className="mono bold">{delay.avgDelayMin ?? '—'}m</span>
                <span className="tel-label">Avg Delay</span>
              </div>
            </div>
          </div>

          {bd.onTime != null && (
            <>
              <div className="delay-bar">
                <div className="seg-ontime" style={{ width: `${bd.onTime}%` }} title={`On time: ${bd.onTime}%`} />
                <div className="seg-minor" style={{ width: `${bd.minor15to30}%` }} title={`15–30m late: ${bd.minor15to30}%`} />
                <div className="seg-mod" style={{ width: `${bd.moderate30to60}%` }} title={`30–60m late: ${bd.moderate30to60}%`} />
                <div className="seg-sev" style={{ width: `${bd.severe60Plus}%` }} title={`60m+ late: ${bd.severe60Plus}%`} />
              </div>
              <div className="delay-legend mono">
                <span><i className="dot seg-ontime" />On Time {bd.onTime}%</span>
                <span><i className="dot seg-minor" />15–30m {bd.minor15to30}%</span>
                <span><i className="dot seg-mod" />30–60m {bd.moderate30to60}%</span>
                <span><i className="dot seg-sev" />60m+ {bd.severe60Plus}%</span>
              </div>
            </>
          )}
          <div className="data-note">
            <Info size={11} /> {delay.sourceLabel || 'Historical airline/route benchmark'}
          </div>
        </div>

        {/* Ownership & Lease Intelligence */}
        <div className="insp-section-title">
          <Building2 size={13} /> Ownership & Lease Status
        </div>
        <div className="insp-card">
          <div className="owner-top">
            <span className={`owner-badge ${ownershipToneClass}`}>
              {own.badge || 'LOADING'}
            </span>
            <span className="owner-country">
              {d.ownerFlag || flight.flag} {d.ownerCountry || flight.country}
            </span>
          </div>
          <div className="owner-name">{loading && !details ? 'Looking up registry…' : own.owner || airline.name}</div>
          <div className="owner-sub">{own.status || 'Checking aircraft registry'}</div>
          {own.lessor && (
            <div className="spec-row">
              <span>Lessor / Trustee</span>
              <span className="mono">{own.lessor}</span>
            </div>
          )}
          <div className="data-note">
            <Info size={11} /> {own.confidence || 'Querying adsbdb.com & hexdb.io'}
          </div>
        </div>

        {/* Aircraft Make, Model & Age */}
        <div className="insp-section-title">
          <Gauge size={13} /> Aircraft Profile & Age
        </div>
        <div className="insp-card">
          <div className="spec-row">
            <span>Make & Model</span>
            <span className="bold">{d.make || flight.make || '—'} {d.model || flight.model || ''}</span>
          </div>
          <div className="spec-row">
            <span>ICAO Type / Class</span>
            <span className="mono">{d.typeCode || flight.typeCode || '—'} · {d.category || flight.category || 'Commercial'}</span>
          </div>
          <div className="spec-row">
            <span><Calendar size={11} /> Airframe Age</span>
            <span className="mono bold">
              {specs.ageYears != null ? `${specs.ageYears} yrs (built ~${specs.builtYear})` : '—'}
            </span>
          </div>
          <div className="spec-row">
            <span>Seats / Engines</span>
            <span className="mono">{specs.seats ? `${specs.seats} pax` : 'Cargo / N/A'} · {specs.engines || 2}x Jet</span>
          </div>
          <div className="spec-row">
            <span>Max Range / Ceiling</span>
            <span className="mono">
              {specs.rangeKm ? `${specs.rangeKm.toLocaleString()} km` : '—'} · {specs.ceilingFt ? `FL${Math.round(specs.ceilingFt / 100)}` : '—'}
            </span>
          </div>
          <div className="spec-row">
            <span>ICAO24 Hex / Wake</span>
            <span className="mono">{flight.icao24?.toUpperCase()} · Cat {specs.wakeCategory || 'M'}</span>
          </div>
          {specs.serialNumber && (
            <div className="spec-row">
              <span>Serial (MSN)</span>
              <span className="mono">{specs.serialNumber}</span>
            </div>
          )}
          <div className="data-note">
            <Info size={11} /> {d.liveRegistryUsed ? 'Merged live registry (adsbdb/hexdb) + ' : ''}{specs.ageSource || 'Type profile'}
          </div>
        </div>
      </div>
    </aside>
  );
}
