import React from 'react';
import { X, Ship, TrainFront, Anchor, Shield, Clock, Gauge, Info, Navigation } from 'lucide-react';
import { formatEta } from '../utils/flightMotion.js';

export default function EntityInspector({ entity, onClose }) {
  if (!entity) return null;

  if (entity.kind === 'vessel') {
    const v = entity;
    return (
      <aside className="inspector-drawer glass">
        <div className="inspector-header">
          <div>
            <div className="inspector-callsign-row">
              <span className="inspector-callsign" style={{ fontSize: 17 }}>{v.name}</span>
            </div>
            <div className="inspector-airline">
              <span>{v.flag}</span>
              <span>{v.operator}</span>
              <span className={`owner-badge ${v.isNavy ? 'badge-violet' : 'badge-sky'}`}>
                {v.isNavy ? 'NAVAL FLEET' : 'COMMERCIAL'}
              </span>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        <div className="inspector-body">
          <div className="aircraft-photo-card">
            <div className="aircraft-photo-fallback" style={{ color: v.isNavy ? '#c084fc' : '#38bdf8' }}>
              {v.isNavy ? <Shield size={44} strokeWidth={1.3} /> : <Ship size={44} strokeWidth={1.3} />}
              <div className="fallback-model">{v.type}</div>
              <div className="fallback-sub mono">IMO: {v.imo} · MMSI: {v.mmsi}</div>
            </div>
          </div>

          <div className="insp-card">
            <div className="route-row">
              <div className="airport-col">
                <div className="tel-label">Origin Port</div>
                <div className="airport-city bold" style={{ color: '#f8fafc', fontSize: 12 }}>{v.origin}</div>
              </div>
              <div className="route-center">
                <div className="route-track">
                  <div className="route-fill" style={{ width: `${v.progressPct}%`, background: v.isNavy ? '#a78bfa' : '#2dd4bf' }} />
                </div>
                <div className="route-meta mono">{v.laneName} · ETA ~{v.etaHours}h</div>
              </div>
              <div className="airport-col right">
                <div className="tel-label">Destination</div>
                <div className="airport-city bold" style={{ color: '#f8fafc', fontSize: 12 }}>{v.destination}</div>
              </div>
            </div>
          </div>

          <div className="insp-section-title">
            <Navigation size={13} /> Live Maritime Telemetry
          </div>
          <div className="telemetry-grid">
            <div className="tel-cell">
              <span className="tel-label">Speed</span>
              <span className="tel-val mono">{v.speedKts} kts</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Course</span>
              <span className="tel-val mono">{v.heading}°</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Progress</span>
              <span className="tel-val mono">{v.progressPct}%</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Latitude</span>
              <span className="tel-val mono">{v.lat.toFixed(2)}°</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Longitude</span>
              <span className="tel-val mono">{v.lon.toFixed(2)}°</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Status</span>
              <span className="tel-val" style={{ fontSize: 11 }}>{v.isNavy ? 'Patrol' : 'Underway'}</span>
            </div>
          </div>

          <div className="insp-section-title">
            <Anchor size={13} /> Vessel Specifications
          </div>
          <div className="insp-card">
            <div className="spec-row">
              <span>{v.isNavy ? 'Displacement' : 'Gross Tonnage'}</span>
              <span className="mono bold">{v.grossTonnage?.toLocaleString()} t</span>
            </div>
            <div className="spec-row">
              <span>Dimensions (L × B)</span>
              <span className="mono">{v.lengthM} m × {v.beamM} m</span>
            </div>
            <div className="spec-row">
              <span>Draft</span>
              <span className="mono">{v.draftM} m</span>
            </div>
            <div className="spec-row">
              <span>Built / Age</span>
              <span className="mono bold">{v.builtYear} ({v.ageYears} yrs)</span>
            </div>
            <div className="spec-row">
              <span>Flag State</span>
              <span>{v.flag} {v.country}</span>
            </div>
            <div className="data-note">
              <Info size={11} /> Simulated AIS lane telemetry for commercial shipping & naval patrol corridors
            </div>
          </div>
        </div>
      </aside>
    );
  }

  if (entity.kind === 'rail') {
    const t = entity;
    return (
      <aside className="inspector-drawer glass">
        <div className="inspector-header">
          <div>
            <div className="inspector-callsign-row">
              <span className="inspector-callsign" style={{ fontSize: 17 }}>{t.trainNumber}</span>
            </div>
            <div className="inspector-airline">
              <span>{t.flag}</span>
              <span>{t.operator}</span>
              <span className={`owner-badge ${t.ownership === 'Private' ? 'badge-amber' : t.ownership === 'Public-Private' ? 'badge-violet' : 'badge-emerald'}`}>
                {t.ownership || 'Government'}
              </span>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        <div className="inspector-body">
          <div className="aircraft-photo-card">
            <div className="aircraft-photo-fallback" style={{ color: t.color || '#fbbf24' }}>
              <TrainFront size={44} strokeWidth={1.3} />
              <div className="fallback-model">{t.corridorName}</div>
              <div className="fallback-sub mono">{t.serviceType || t.category} · {t.origin} → {t.destination}</div>
            </div>
          </div>

          <div className="insp-section-title">
            <Clock size={13} /> Rail Schedule & Travel Time
          </div>
          <div className="insp-card">
            <div className="total-time-row">
              <span className="tel-label">Total Journey Time</span>
              <span className="mono bold sky-text">{formatEta(t.totalTravelMin)}</span>
            </div>
            <div className="times-grid">
              <div className="time-box">
                <div className="tel-label">Departure</div>
                <div className="time-pair"><span>Scheduled</span><span className="mono bold">{t.scheduledDep}</span></div>
                <div className="time-pair"><span>Actual</span><span className={`mono bold ${t.delayMinutes > 0 ? 'warn' : 'pos'}`}>{t.actualDep}</span></div>
              </div>
              <div className="time-box">
                <div className="tel-label">Arrival</div>
                <div className="time-pair"><span>Planned</span><span className="mono bold">{t.scheduledArr}</span></div>
                <div className="time-pair"><span>Estimated</span><span className={`mono bold ${t.delayMinutes > 0 ? 'warn' : 'pos'}`}>{t.estimatedArr}</span></div>
              </div>
            </div>
          </div>

          <div className="insp-section-title">
            <Gauge size={13} /> Speed & Corridor Specs
          </div>
          <div className="telemetry-grid">
            <div className="tel-cell">
              <span className="tel-label">Speed</span>
              <span className="tel-val mono">{t.speedKmh} km/h</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Max Line</span>
              <span className="tel-val mono">{t.maxSpeedKmh} km/h</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Distance</span>
              <span className="tel-val mono">{t.distanceKm.toLocaleString()} km</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Status</span>
              <span className={`tel-val ${t.delayMinutes > 0 ? 'warn' : 'pos'}`}>{t.delayStatus}</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">On-Time %</span>
              <span className="tel-val mono pos">{t.onTimePct}%</span>
            </div>
            <div className="tel-cell">
              <span className="tel-label">Avg Delay</span>
              <span className="tel-val mono">{t.avgDelayMin}m</span>
            </div>
          </div>

          <div className="insp-card">
            <div className="spec-row">
              <span>Track Gauge</span>
              <span className="mono">{t.gauge}</span>
            </div>
            <div className="spec-row">
              <span>Power / Electrification</span>
              <span className="mono">{t.electrified}</span>
            </div>
            <div className="spec-row">
              <span>Country</span>
              <span>{t.flag} {t.country}</span>
            </div>
            <div className="data-note">
              <Info size={11} /> Major global rail corridor network & simulated live train progress
            </div>
          </div>
        </div>
      </aside>
    );
  }

  return null;
}
