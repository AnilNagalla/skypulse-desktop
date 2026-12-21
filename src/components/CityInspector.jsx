import React from 'react';
import { X, MapPin, Users, Calendar, Languages, Sparkles, Clock, Coins, Mountain, ZoomIn } from 'lucide-react';

export default function CityInspector({ city, onZoomCity, onClose }) {
  if (!city) return null;

  return (
    <aside className="inspector-drawer glass">
      <div className="inspector-header">
        <div>
          <div className="inspector-callsign-row">
            <span className="inspector-callsign" style={{ fontSize: 20 }}>
              {city.flag} {city.name}
            </span>
          </div>
          <div className="inspector-airline">
            <span>{city.country}</span>
            <span className="chip-subtle">{city.region}</span>
            {city.airportCode && (
              <span className="inspector-reg mono">{city.airportCode}</span>
            )}
          </div>
        </div>
        <div className="inspector-header-actions">
          {onZoomCity && (
            <button
              className="btn-icon"
              onClick={() => onZoomCity(city)}
              title="Zoom deep into this city"
            >
              <ZoomIn size={15} />
            </button>
          )}
          <button className="btn-icon" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="inspector-body">
        <div className="insp-card city-hero-card">
          <div className="city-hero-row">
            <MapPin size={18} style={{ color: '#38bdf8' }} />
            <div>
              <div className="tel-label">Coordinates</div>
              <div className="mono bold" style={{ fontSize: 12 }}>
                {Math.abs(city.lat).toFixed(3)}°{city.lat >= 0 ? 'N' : 'S'}, {Math.abs(city.lon).toFixed(3)}°{city.lon >= 0 ? 'E' : 'W'}
              </div>
            </div>
          </div>
        </div>

        {/* Population & Formation */}
        <div className="telemetry-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="tel-cell">
            <span className="tel-label"><Users size={11} /> Population</span>
            <span className="tel-val bold" style={{ fontSize: 12.5 }}>{city.population}</span>
          </div>
          <div className="tel-cell">
            <span className="tel-label"><Clock size={11} /> Time Zone</span>
            <span className="tel-val mono">{city.timeZone}</span>
          </div>
        </div>

        <div className="insp-card">
          <div className="spec-row">
            <span><Calendar size={12} /> Formed / Built</span>
            <span className="bold" style={{ textAlign: 'right', maxWidth: 205 }}>{city.founded}</span>
          </div>
          <div className="spec-row">
            <span><Languages size={12} /> Languages</span>
            <span style={{ textAlign: 'right', maxWidth: 205 }}>{city.languages}</span>
          </div>
          <div className="spec-row">
            <span><Coins size={12} /> Currency</span>
            <span className="mono">{city.currency}</span>
          </div>
          <div className="spec-row">
            <span><Mountain size={12} /> Elevation</span>
            <span className="mono">{city.elevationM} m</span>
          </div>
        </div>

        {/* Famous For */}
        <div className="insp-section-title">
          <Sparkles size={13} /> Famous For
        </div>
        <div className="insp-card">
          <div className="chip-row">
            {(city.famousFor || []).map((item) => (
              <span key={item} className="city-tag">{item}</span>
            ))}
          </div>
        </div>

        {/* City Insight */}
        <div className="insp-section-title">
          <MapPin size={13} /> City Insight &amp; Heritage
        </div>
        <div className="insp-card">
          <p className="city-insight-text">{city.insight}</p>
        </div>
      </div>
    </aside>
  );
}
