// Comprehensive global aviation reference data used to enrich live ADS-B telemetry.
// Airport names are stored locally in airportsDb.js for zero-latency lookups.
import { AIRPORT_NAMES_BY_IATA } from './airportsDb.js';

export const AIRLINES = {
  // North America
  AAL: { name: 'American Airlines', iata: 'AA', country: 'United States', flag: '🇺🇸', alliance: 'oneworld', onTimePct: 76, avgDelayMin: 18, avgFleetAge: 13.4, leaseSharePct: 38, color: '#38bdf8' },
  DAL: { name: 'Delta Air Lines', iata: 'DL', country: 'United States', flag: '🇺🇸', alliance: 'SkyTeam', onTimePct: 83, avgDelayMin: 12, avgFleetAge: 14.9, leaseSharePct: 22, color: '#60a5fa' },
  UAL: { name: 'United Airlines', iata: 'UA', country: 'United States', flag: '🇺🇸', alliance: 'Star Alliance', onTimePct: 78, avgDelayMin: 16, avgFleetAge: 15.8, leaseSharePct: 24, color: '#3b82f6' },
  SWA: { name: 'Southwest Airlines', iata: 'WN', country: 'United States', flag: '🇺🇸', alliance: 'Independent', onTimePct: 77, avgDelayMin: 15, avgFleetAge: 11.7, leaseSharePct: 16, color: '#fbbf24' },
  JBU: { name: 'JetBlue Airways', iata: 'B6', country: 'United States', flag: '🇺🇸', alliance: 'Independent', onTimePct: 69, avgDelayMin: 24, avgFleetAge: 12.1, leaseSharePct: 28, color: '#38bdf8' },
  ASA: { name: 'Alaska Airlines', iata: 'AS', country: 'United States', flag: '🇺🇸', alliance: 'oneworld', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 10.6, leaseSharePct: 21, color: '#2dd4bf' },
  NKS: { name: 'Spirit Airlines', iata: 'NK', country: 'United States', flag: '🇺🇸', alliance: 'Independent', onTimePct: 68, avgDelayMin: 26, avgFleetAge: 6.4, leaseSharePct: 65, color: '#facc15' },
  FFT: { name: 'Frontier Airlines', iata: 'F9', country: 'United States', flag: '🇺🇸', alliance: 'Independent', onTimePct: 67, avgDelayMin: 27, avgFleetAge: 5.2, leaseSharePct: 78, color: '#34d399' },
  HAL: { name: 'Hawaiian Airlines', iata: 'HA', country: 'United States', flag: '🇺🇸', alliance: 'Independent', onTimePct: 82, avgDelayMin: 11, avgFleetAge: 11.2, leaseSharePct: 35, color: '#c084fc' },
  ACA: { name: 'Air Canada', iata: 'AC', country: 'Canada', flag: '🇨🇦', alliance: 'Star Alliance', onTimePct: 72, avgDelayMin: 21, avgFleetAge: 12.8, leaseSharePct: 33, color: '#f43f5e' },
  WJA: { name: 'WestJet', iata: 'WS', country: 'Canada', flag: '🇨🇦', alliance: 'Independent', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 11.0, leaseSharePct: 42, color: '#2dd4bf' },
  AMX: { name: 'Aeroméxico', iata: 'AM', country: 'Mexico', flag: '🇲🇽', alliance: 'SkyTeam', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 8.6, leaseSharePct: 72, color: '#60a5fa' },
  FDX: { name: 'FedEx Express', iata: 'FX', country: 'United States', flag: '🇺🇸', alliance: 'Cargo', onTimePct: 88, avgDelayMin: 9, avgFleetAge: 19.2, leaseSharePct: 14, color: '#a78bfa' },
  UPS: { name: 'UPS Airlines', iata: '5X', country: 'United States', flag: '🇺🇸', alliance: 'Cargo', onTimePct: 87, avgDelayMin: 10, avgFleetAge: 21.4, leaseSharePct: 10, color: '#f59e0b' },
  GTI: { name: 'Atlas Air', iata: '5Y', country: 'United States', flag: '🇺🇸', alliance: 'Cargo', onTimePct: 81, avgDelayMin: 15, avgFleetAge: 18.6, leaseSharePct: 44, color: '#fb923c' },
  SKW: { name: 'SkyWest Airlines', iata: 'OO', country: 'United States', flag: '🇺🇸', alliance: 'Regional', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 12.7, leaseSharePct: 26, color: '#7dd3fc' },
  RPA: { name: 'Republic Airways', iata: 'YX', country: 'United States', flag: '🇺🇸', alliance: 'Regional', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 10.2, leaseSharePct: 31, color: '#7dd3fc' },

  // Europe
  BAW: { name: 'British Airways', iata: 'BA', country: 'United Kingdom', flag: '🇬🇧', alliance: 'oneworld', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 13.7, leaseSharePct: 32, color: '#60a5fa' },
  VIR: { name: 'Virgin Atlantic', iata: 'VS', country: 'United Kingdom', flag: '🇬🇧', alliance: 'SkyTeam', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 7.4, leaseSharePct: 68, color: '#f43f5e' },
  EZY: { name: 'easyJet', iata: 'U2', country: 'United Kingdom', flag: '🇬🇧', alliance: 'Independent', onTimePct: 71, avgDelayMin: 22, avgFleetAge: 9.8, leaseSharePct: 41, color: '#fb923c' },
  RYR: { name: 'Ryanair', iata: 'FR', country: 'Ireland', flag: '🇮🇪', alliance: 'Independent', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 9.1, leaseSharePct: 12, color: '#facc15' },
  EIN: { name: 'Aer Lingus', iata: 'EI', country: 'Ireland', flag: '🇮🇪', alliance: 'Independent', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 10.4, leaseSharePct: 58, color: '#10b981' },
  DLH: { name: 'Lufthansa', iata: 'LH', country: 'Germany', flag: '🇩🇪', alliance: 'Star Alliance', onTimePct: 72, avgDelayMin: 21, avgFleetAge: 14.1, leaseSharePct: 18, color: '#fbbf24' },
  EWG: { name: 'Eurowings', iata: 'EW', country: 'Germany', flag: '🇩🇪', alliance: 'Independent', onTimePct: 73, avgDelayMin: 20, avgFleetAge: 12.6, leaseSharePct: 45, color: '#c084fc' },
  AFR: { name: 'Air France', iata: 'AF', country: 'France', flag: '🇫🇷', alliance: 'SkyTeam', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 12.9, leaseSharePct: 46, color: '#38bdf8' },
  KLM: { name: 'KLM Royal Dutch', iata: 'KL', country: 'Netherlands', flag: '🇳🇱', alliance: 'SkyTeam', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 13.3, leaseSharePct: 39, color: '#0ea5e9' },
  IBE: { name: 'Iberia', iata: 'IB', country: 'Spain', flag: '🇪🇸', alliance: 'oneworld', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 10.7, leaseSharePct: 52, color: '#f43f5e' },
  VLG: { name: 'Vueling', iata: 'VY', country: 'Spain', flag: '🇪🇸', alliance: 'Independent', onTimePct: 77, avgDelayMin: 16, avgFleetAge: 9.6, leaseSharePct: 62, color: '#facc15' },
  SWR: { name: 'SWISS', iata: 'LX', country: 'Switzerland', flag: '🇨🇭', alliance: 'Star Alliance', onTimePct: 77, avgDelayMin: 16, avgFleetAge: 11.5, leaseSharePct: 28, color: '#f43f5e' },
  AUA: { name: 'Austrian Airlines', iata: 'OS', country: 'Austria', flag: '🇦🇹', alliance: 'Star Alliance', onTimePct: 80, avgDelayMin: 13, avgFleetAge: 16.4, leaseSharePct: 30, color: '#fb7185' },
  ITY: { name: 'ITA Airways', iata: 'AZ', country: 'Italy', flag: '🇮🇹', alliance: 'SkyTeam', onTimePct: 78, avgDelayMin: 15, avgFleetAge: 7.2, leaseSharePct: 84, color: '#38bdf8' },
  SAS: { name: 'Scandinavian Airlines', iata: 'SK', country: 'Sweden', flag: '🇸🇪', alliance: 'SkyTeam', onTimePct: 79, avgDelayMin: 14, avgFleetAge: 10.3, leaseSharePct: 63, color: '#60a5fa' },
  FIN: { name: 'Finnair', iata: 'AY', country: 'Finland', flag: '🇫🇮', alliance: 'oneworld', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 12.1, leaseSharePct: 48, color: '#93c5fd' },
  TAP: { name: 'TAP Air Portugal', iata: 'TP', country: 'Portugal', flag: '🇵🇹', alliance: 'Star Alliance', onTimePct: 70, avgDelayMin: 24, avgFleetAge: 9.9, leaseSharePct: 74, color: '#34d399' },
  LOT: { name: 'LOT Polish Airlines', iata: 'LO', country: 'Poland', flag: '🇵🇱', alliance: 'Star Alliance', onTimePct: 78, avgDelayMin: 15, avgFleetAge: 11.1, leaseSharePct: 67, color: '#60a5fa' },
  WZZ: { name: 'Wizz Air', iata: 'W6', country: 'Hungary', flag: '🇭🇺', alliance: 'Independent', onTimePct: 71, avgDelayMin: 22, avgFleetAge: 4.5, leaseSharePct: 89, color: '#e879f9' },
  THY: { name: 'Turkish Airlines', iata: 'TK', country: 'Türkiye', flag: '🇹🇷', alliance: 'Star Alliance', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 8.9, leaseSharePct: 54, color: '#f43f5e' },
  CLX: { name: 'Cargolux', iata: 'CV', country: 'Luxembourg', flag: '🇱🇺', alliance: 'Cargo', onTimePct: 84, avgDelayMin: 12, avgFleetAge: 13.8, leaseSharePct: 36, color: '#fb923c' },
  AEE: { name: 'Aegean Airlines', iata: 'A3', country: 'Greece', flag: '🇬🇷', alliance: 'Star Alliance', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 8.8, leaseSharePct: 64, color: '#38bdf8' },
  ICE: { name: 'Icelandair', iata: 'FI', country: 'Iceland', flag: '🇮🇸', alliance: 'Independent', onTimePct: 78, avgDelayMin: 16, avgFleetAge: 11.7, leaseSharePct: 45, color: '#38bdf8' },

  // Middle East & Africa
  UAE: { name: 'Emirates', iata: 'EK', country: 'United Arab Emirates', flag: '🇦🇪', alliance: 'Independent', onTimePct: 81, avgDelayMin: 14, avgFleetAge: 10.6, leaseSharePct: 48, color: '#f59e0b' },
  QTR: { name: 'Qatar Airways', iata: 'QR', country: 'Qatar', flag: '🇶🇦', alliance: 'oneworld', onTimePct: 83, avgDelayMin: 12, avgFleetAge: 8.5, leaseSharePct: 42, color: '#c084fc' },
  ETD: { name: 'Etihad Airways', iata: 'EY', country: 'United Arab Emirates', flag: '🇦🇪', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 8.9, leaseSharePct: 56, color: '#fbbf24' },
  SVA: { name: 'Saudia', iata: 'SV', country: 'Saudi Arabia', flag: '🇸🇦', alliance: 'SkyTeam', onTimePct: 84, avgDelayMin: 11, avgFleetAge: 9.2, leaseSharePct: 49, color: '#10b981' },
  FDB: { name: 'flydubai', iata: 'FZ', country: 'United Arab Emirates', flag: '🇦🇪', alliance: 'Independent', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 5.9, leaseSharePct: 52, color: '#38bdf8' },
  ELY: { name: 'El Al', iata: 'LY', country: 'Israel', flag: '🇮🇱', alliance: 'Independent', onTimePct: 73, avgDelayMin: 20, avgFleetAge: 13.5, leaseSharePct: 37, color: '#60a5fa' },
  ETH: { name: 'Ethiopian Airlines', iata: 'ET', country: 'Ethiopia', flag: '🇪🇹', alliance: 'Star Alliance', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 7.8, leaseSharePct: 35, color: '#34d399' },
  MSR: { name: 'EgyptAir', iata: 'MS', country: 'Egypt', flag: '🇪🇬', alliance: 'Star Alliance', onTimePct: 71, avgDelayMin: 22, avgFleetAge: 10.9, leaseSharePct: 51, color: '#60a5fa' },
  RAM: { name: 'Royal Air Maroc', iata: 'AT', country: 'Morocco', flag: '🇲🇦', alliance: 'oneworld', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 11.4, leaseSharePct: 47, color: '#f43f5e' },
  SAA: { name: 'South African Airways', iata: 'SA', country: 'South Africa', flag: '🇿🇦', alliance: 'Star Alliance', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 12.8, leaseSharePct: 68, color: '#10b981' },

  // Asia-Pacific
  SIA: { name: 'Singapore Airlines', iata: 'SQ', country: 'Singapore', flag: '🇸🇬', alliance: 'Star Alliance', onTimePct: 86, avgDelayMin: 9, avgFleetAge: 7.1, leaseSharePct: 33, color: '#fbbf24' },
  CPA: { name: 'Cathay Pacific', iata: 'CX', country: 'Hong Kong', flag: '🇭🇰', alliance: 'oneworld', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 10.8, leaseSharePct: 44, color: '#14b8a6' },
  ANA: { name: 'All Nippon Airways', iata: 'NH', country: 'Japan', flag: '🇯🇵', alliance: 'Star Alliance', onTimePct: 88, avgDelayMin: 7, avgFleetAge: 9.7, leaseSharePct: 26, color: '#38bdf8' },
  JAL: { name: 'Japan Airlines', iata: 'JL', country: 'Japan', flag: '🇯🇵', alliance: 'oneworld', onTimePct: 89, avgDelayMin: 6, avgFleetAge: 11.2, leaseSharePct: 21, color: '#f43f5e' },
  KAL: { name: 'Korean Air', iata: 'KE', country: 'South Korea', flag: '🇰🇷', alliance: 'SkyTeam', onTimePct: 84, avgDelayMin: 11, avgFleetAge: 10.5, leaseSharePct: 29, color: '#38bdf8' },
  AAR: { name: 'Asiana Airlines', iata: 'OZ', country: 'South Korea', flag: '🇰🇷', alliance: 'Star Alliance', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 12.4, leaseSharePct: 46, color: '#fb923c' },
  CCA: { name: 'Air China', iata: 'CA', country: 'China', flag: '🇨🇳', alliance: 'Star Alliance', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 9.1, leaseSharePct: 38, color: '#f43f5e' },
  CES: { name: 'China Eastern', iata: 'MU', country: 'China', flag: '🇨🇳', alliance: 'SkyTeam', onTimePct: 78, avgDelayMin: 16, avgFleetAge: 8.8, leaseSharePct: 42, color: '#60a5fa' },
  CSN: { name: 'China Southern', iata: 'CZ', country: 'China', flag: '🇨🇳', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 9.3, leaseSharePct: 44, color: '#38bdf8' },
  EVA: { name: 'EVA Air', iata: 'BR', country: 'Taiwan', flag: '🇹🇼', alliance: 'Star Alliance', onTimePct: 85, avgDelayMin: 10, avgFleetAge: 9.0, leaseSharePct: 31, color: '#10b981' },
  CAL: { name: 'China Airlines', iata: 'CI', country: 'Taiwan', flag: '🇹🇼', alliance: 'SkyTeam', onTimePct: 83, avgDelayMin: 11, avgFleetAge: 10.1, leaseSharePct: 37, color: '#c084fc' },
  AIC: { name: 'Air India', iata: 'AI', country: 'India', flag: '🇮🇳', alliance: 'Star Alliance', onTimePct: 72, avgDelayMin: 22, avgFleetAge: 10.2, leaseSharePct: 58, color: '#f43f5e' },
  IGO: { name: 'IndiGo', iata: '6E', country: 'India', flag: '🇮🇳', alliance: 'Independent', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 4.8, leaseSharePct: 81, color: '#60a5fa' },
  THA: { name: 'Thai Airways', iata: 'TG', country: 'Thailand', flag: '🇹🇭', alliance: 'Star Alliance', onTimePct: 78, avgDelayMin: 16, avgFleetAge: 10.9, leaseSharePct: 53, color: '#a78bfa' },
  MAS: { name: 'Malaysia Airlines', iata: 'MH', country: 'Malaysia', flag: '🇲🇾', alliance: 'oneworld', onTimePct: 77, avgDelayMin: 17, avgFleetAge: 9.8, leaseSharePct: 61, color: '#38bdf8' },
  GIA: { name: 'Garuda Indonesia', iata: 'GA', country: 'Indonesia', flag: '🇮🇩', alliance: 'SkyTeam', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 9.4, leaseSharePct: 69, color: '#2dd4bf' },
  PAL: { name: 'Philippine Airlines', iata: 'PR', country: 'Philippines', flag: '🇵🇭', alliance: 'Independent', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 9.7, leaseSharePct: 57, color: '#38bdf8' },
  HVN: { name: 'Vietnam Airlines', iata: 'VN', country: 'Vietnam', flag: '🇻🇳', alliance: 'SkyTeam', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 8.2, leaseSharePct: 66, color: '#2dd4bf' },
  QFA: { name: 'Qantas', iata: 'QF', country: 'Australia', flag: '🇦🇺', alliance: 'oneworld', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 14.3, leaseSharePct: 23, color: '#f43f5e' },
  VOZ: { name: 'Virgin Australia', iata: 'VA', country: 'Australia', flag: '🇦🇺', alliance: 'Independent', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 11.1, leaseSharePct: 72, color: '#fb7185' },
  ANZ: { name: 'Air New Zealand', iata: 'NZ', country: 'New Zealand', flag: '🇳🇿', alliance: 'Star Alliance', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 8.7, leaseSharePct: 34, color: '#14b8a6' },

  // South Asia (expanded)
  PIA: { name: 'Pakistan International Airlines', iata: 'PK', country: 'Pakistan', flag: '🇵🇰', alliance: 'Independent', onTimePct: 68, avgDelayMin: 26, avgFleetAge: 14.5, leaseSharePct: 34, color: '#10b981' },
  ABQ: { name: 'Airblue', iata: 'PA', country: 'Pakistan', flag: '🇵🇰', alliance: 'Independent', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 9.2, leaseSharePct: 78, color: '#38bdf8' },
  SEP: { name: 'SereneAir', iata: 'ER', country: 'Pakistan', flag: '🇵🇰', alliance: 'Independent', onTimePct: 73, avgDelayMin: 20, avgFleetAge: 8.6, leaseSharePct: 82, color: '#f59e0b' },
  FJL: { name: 'Fly Jinnah', iata: '9P', country: 'Pakistan', flag: '🇵🇰', alliance: 'Independent', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 6.1, leaseSharePct: 90, color: '#f43f5e' },
  BBC: { name: 'Biman Bangladesh', iata: 'BG', country: 'Bangladesh', flag: '🇧🇩', alliance: 'Independent', onTimePct: 70, avgDelayMin: 24, avgFleetAge: 9.4, leaseSharePct: 28, color: '#10b981' },
  ALK: { name: 'SriLankan Airlines', iata: 'UL', country: 'Sri Lanka', flag: '🇱🇰', alliance: 'oneworld', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 10.6, leaseSharePct: 76, color: '#60a5fa' },
  RNA: { name: 'Nepal Airlines', iata: 'RA', country: 'Nepal', flag: '🇳🇵', alliance: 'Independent', onTimePct: 66, avgDelayMin: 28, avgFleetAge: 11.2, leaseSharePct: 20, color: '#f43f5e' },

  // Middle East & Central Asia (expanded)
  OMA: { name: 'Oman Air', iata: 'WY', country: 'Oman', flag: '🇴🇲', alliance: 'oneworld', onTimePct: 85, avgDelayMin: 10, avgFleetAge: 8.2, leaseSharePct: 58, color: '#fbbf24' },
  KAC: { name: 'Kuwait Airways', iata: 'KU', country: 'Kuwait', flag: '🇰🇼', alliance: 'Independent', onTimePct: 77, avgDelayMin: 16, avgFleetAge: 7.4, leaseSharePct: 35, color: '#38bdf8' },
  GFA: { name: 'Gulf Air', iata: 'GF', country: 'Bahrain', flag: '🇧🇭', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 7.9, leaseSharePct: 54, color: '#f59e0b' },
  RJA: { name: 'Royal Jordanian', iata: 'RJ', country: 'Jordan', flag: '🇯🇴', alliance: 'oneworld', onTimePct: 78, avgDelayMin: 15, avgFleetAge: 10.4, leaseSharePct: 72, color: '#f43f5e' },
  MEA: { name: 'Middle East Airlines', iata: 'ME', country: 'Lebanon', flag: '🇱🇧', alliance: 'SkyTeam', onTimePct: 79, avgDelayMin: 14, avgFleetAge: 7.8, leaseSharePct: 44, color: '#10b981' },
  IRA: { name: 'Iran Air', iata: 'IR', country: 'Iran', flag: '🇮🇷', alliance: 'Independent', onTimePct: 64, avgDelayMin: 30, avgFleetAge: 18.5, leaseSharePct: 12, color: '#60a5fa' },
  IAW: { name: 'Iraqi Airways', iata: 'IA', country: 'Iraq', flag: '🇮🇶', alliance: 'Independent', onTimePct: 65, avgDelayMin: 29, avgFleetAge: 11.1, leaseSharePct: 15, color: '#34d399' },
  KZR: { name: 'Air Astana', iata: 'KC', country: 'Kazakhstan', flag: '🇰🇿', alliance: 'Independent', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 6.5, leaseSharePct: 68, color: '#38bdf8' },
  UZB: { name: 'Uzbekistan Airways', iata: 'HY', country: 'Uzbekistan', flag: '🇺🇿', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 8.9, leaseSharePct: 32, color: '#2dd4bf' },

  // Europe (expanded)
  NAX: { name: 'Norwegian Air', iata: 'DY', country: 'Norway', flag: '🇳🇴', alliance: 'Independent', onTimePct: 79, avgDelayMin: 15, avgFleetAge: 8.4, leaseSharePct: 81, color: '#f43f5e' },
  DTR: { name: 'DAT / Denmark', iata: 'DX', country: 'Denmark', flag: '🇩🇰', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 12.2, leaseSharePct: 42, color: '#fb7185' },
  BEL: { name: 'Brussels Airlines', iata: 'SN', country: 'Belgium', flag: '🇧🇪', alliance: 'Star Alliance', onTimePct: 77, avgDelayMin: 16, avgFleetAge: 13.5, leaseSharePct: 48, color: '#60a5fa' },
  CSA: { name: 'Smartwings / Czech', iata: 'QS', country: 'Czechia', flag: '🇨🇿', alliance: 'Independent', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 10.7, leaseSharePct: 74, color: '#fb923c' },
  ROT: { name: 'TAROM', iata: 'RO', country: 'Romania', flag: '🇷🇴', alliance: 'SkyTeam', onTimePct: 75, avgDelayMin: 18, avgFleetAge: 14.2, leaseSharePct: 38, color: '#38bdf8' },
  LZB: { name: 'Bulgaria Air', iata: 'FB', country: 'Bulgaria', flag: '🇧🇬', alliance: 'Independent', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 12.1, leaseSharePct: 60, color: '#10b981' },
  ASL: { name: 'Air Serbia', iata: 'JU', country: 'Serbia', flag: '🇷🇸', alliance: 'Independent', onTimePct: 77, avgDelayMin: 16, avgFleetAge: 11.4, leaseSharePct: 84, color: '#60a5fa' },
  CTN: { name: 'Croatia Airlines', iata: 'OU', country: 'Croatia', flag: '🇭🇷', alliance: 'Star Alliance', onTimePct: 78, avgDelayMin: 15, avgFleetAge: 14.8, leaseSharePct: 55, color: '#38bdf8' },

  // Africa (expanded)
  KQA: { name: 'Kenya Airways', iata: 'KQ', country: 'Kenya', flag: '🇰🇪', alliance: 'SkyTeam', onTimePct: 74, avgDelayMin: 19, avgFleetAge: 10.3, leaseSharePct: 62, color: '#f43f5e' },
  APK: { name: 'Air Peace', iata: 'P4', country: 'Nigeria', flag: '🇳🇬', alliance: 'Independent', onTimePct: 68, avgDelayMin: 26, avgFleetAge: 14.7, leaseSharePct: 45, color: '#38bdf8' },
  DAH: { name: 'Air Algérie', iata: 'AH', country: 'Algeria', flag: '🇩🇿', alliance: 'Independent', onTimePct: 72, avgDelayMin: 21, avgFleetAge: 13.9, leaseSharePct: 18, color: '#f43f5e' },
  TAR: { name: 'Tunisair', iata: 'TU', country: 'Tunisia', flag: '🇹🇳', alliance: 'Independent', onTimePct: 69, avgDelayMin: 25, avgFleetAge: 15.1, leaseSharePct: 30, color: '#fb7185' },

  // Latin America & Caribbean (expanded)
  LAN: { name: 'LATAM Airlines', iata: 'LA', country: 'Chile', flag: '🇨🇱', alliance: 'Independent', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 10.6, leaseSharePct: 56, color: '#818cf8' },
  AZU: { name: 'Azul Brazilian', iata: 'AD', country: 'Brazil', flag: '🇧🇷', alliance: 'Independent', onTimePct: 84, avgDelayMin: 10, avgFleetAge: 8.1, leaseSharePct: 74, color: '#38bdf8' },
  GLO: { name: 'GOL Linhas Aéreas', iata: 'G3', country: 'Brazil', flag: '🇧🇷', alliance: 'Independent', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 10.9, leaseSharePct: 79, color: '#fb923c' },
  AVA: { name: 'Avianca', iata: 'AV', country: 'Colombia', flag: '🇨🇴', alliance: 'Star Alliance', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 9.2, leaseSharePct: 71, color: '#f43f5e' },
  CMP: { name: 'Copa Airlines', iata: 'CM', country: 'Panama', flag: '🇵🇦', alliance: 'Star Alliance', onTimePct: 88, avgDelayMin: 8, avgFleetAge: 9.5, leaseSharePct: 41, color: '#38bdf8' },
  ARG: { name: 'Aerolíneas Argentinas', iata: 'AR', country: 'Argentina', flag: '🇦🇷', alliance: 'SkyTeam', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 11.8, leaseSharePct: 63, color: '#7dd3fc' },
  LNE: { name: 'LATAM Ecuador', iata: 'XL', country: 'Ecuador', flag: '🇪🇨', alliance: 'Independent', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 10.2, leaseSharePct: 64, color: '#818cf8' },
  BOV: { name: 'Boliviana de Aviación', iata: 'OB', country: 'Bolivia', flag: '🇧🇴', alliance: 'Independent', onTimePct: 76, avgDelayMin: 17, avgFleetAge: 14.4, leaseSharePct: 58, color: '#38bdf8' },
  LRC: { name: 'Avianca Costa Rica', iata: 'LR', country: 'Costa Rica', flag: '🇨🇷', alliance: 'Star Alliance', onTimePct: 81, avgDelayMin: 13, avgFleetAge: 8.9, leaseSharePct: 69, color: '#f43f5e' },
  LAP: { name: 'LATAM Paraguay', iata: 'PZ', country: 'Paraguay', flag: '🇵🇾', alliance: 'Independent', onTimePct: 82, avgDelayMin: 12, avgFleetAge: 9.8, leaseSharePct: 61, color: '#818cf8' },
  PUA: { name: 'Uruguay / Regional', iata: 'PU', country: 'Uruguay', flag: '🇺🇾', alliance: 'Independent', onTimePct: 80, avgDelayMin: 14, avgFleetAge: 10.5, leaseSharePct: 55, color: '#38bdf8' },
};

export const AIRCRAFT_SPECS = {
  B738: { make: 'Boeing', model: '737-800', category: 'Narrowbody', engines: 2, seats: 189, cruiseKts: 453, rangeKm: 5436, ceilingFt: 41000, wake: 'M', firstFlight: 1997, typAge: [8, 22] },
  B38M: { make: 'Boeing', model: '737 MAX 8', category: 'Narrowbody', engines: 2, seats: 210, cruiseKts: 453, rangeKm: 6570, ceilingFt: 41000, wake: 'M', firstFlight: 2016, typAge: [1, 7] },
  B39M: { make: 'Boeing', model: '737 MAX 9', category: 'Narrowbody', engines: 2, seats: 220, cruiseKts: 453, rangeKm: 6570, ceilingFt: 41000, wake: 'M', firstFlight: 2017, typAge: [1, 6] },
  B744: { make: 'Boeing', model: '747-400', category: 'Widebody / Freighter', engines: 4, seats: 416, cruiseKts: 493, rangeKm: 13450, ceilingFt: 45000, wake: 'H', firstFlight: 1988, typAge: [18, 28] },
  B748: { make: 'Boeing', model: '747-8', category: 'Widebody / Freighter', engines: 4, seats: 467, cruiseKts: 493, rangeKm: 14815, ceilingFt: 43000, wake: 'H', firstFlight: 2010, typAge: [6, 14] },
  B752: { make: 'Boeing', model: '757-200', category: 'Narrowbody', engines: 2, seats: 239, cruiseKts: 459, rangeKm: 7222, ceilingFt: 42000, wake: 'M', firstFlight: 1982, typAge: [21, 30] },
  B763: { make: 'Boeing', model: '767-300ER', category: 'Widebody / Freighter', engines: 2, seats: 290, cruiseKts: 460, rangeKm: 11070, ceilingFt: 43000, wake: 'H', firstFlight: 1986, typAge: [16, 28] },
  B772: { make: 'Boeing', model: '777-200ER', category: 'Widebody', engines: 2, seats: 313, cruiseKts: 482, rangeKm: 13080, ceilingFt: 43100, wake: 'H', firstFlight: 1996, typAge: [15, 25] },
  B77W: { make: 'Boeing', model: '777-300ER', category: 'Widebody', engines: 2, seats: 396, cruiseKts: 487, rangeKm: 13649, ceilingFt: 43100, wake: 'H', firstFlight: 2003, typAge: [6, 17] },
  B77L: { make: 'Boeing', model: '777F Freighter', category: 'Cargo Freighter', engines: 2, seats: 0, cruiseKts: 484, rangeKm: 9200, ceilingFt: 43100, wake: 'H', firstFlight: 2008, typAge: [2, 14] },
  B788: { make: 'Boeing', model: '787-8 Dreamliner', category: 'Widebody', engines: 2, seats: 248, cruiseKts: 488, rangeKm: 13530, ceilingFt: 43000, wake: 'H', firstFlight: 2009, typAge: [4, 13] },
  B789: { make: 'Boeing', model: '787-9 Dreamliner', category: 'Widebody', engines: 2, seats: 296, cruiseKts: 488, rangeKm: 14140, ceilingFt: 43000, wake: 'H', firstFlight: 2013, typAge: [2, 10] },
  B78X: { make: 'Boeing', model: '787-10 Dreamliner', category: 'Widebody', engines: 2, seats: 336, cruiseKts: 488, rangeKm: 11730, ceilingFt: 43000, wake: 'H', firstFlight: 2017, typAge: [1, 7] },
  A319: { make: 'Airbus', model: 'A319', category: 'Narrowbody', engines: 2, seats: 140, cruiseKts: 447, rangeKm: 6950, ceilingFt: 39800, wake: 'M', firstFlight: 1995, typAge: [12, 24] },
  A320: { make: 'Airbus', model: 'A320ceo', category: 'Narrowbody', engines: 2, seats: 180, cruiseKts: 447, rangeKm: 6100, ceilingFt: 39800, wake: 'M', firstFlight: 1987, typAge: [9, 20] },
  A20N: { make: 'Airbus', model: 'A320neo', category: 'Narrowbody', engines: 2, seats: 186, cruiseKts: 447, rangeKm: 6300, ceilingFt: 39800, wake: 'M', firstFlight: 2014, typAge: [1, 8] },
  A321: { make: 'Airbus', model: 'A321ceo', category: 'Narrowbody', engines: 2, seats: 220, cruiseKts: 447, rangeKm: 5950, ceilingFt: 39800, wake: 'M', firstFlight: 1993, typAge: [8, 19] },
  A21N: { make: 'Airbus', model: 'A321neo', category: 'Narrowbody', engines: 2, seats: 244, cruiseKts: 447, rangeKm: 7400, ceilingFt: 39800, wake: 'M', firstFlight: 2016, typAge: [1, 7] },
  BCS3: { make: 'Airbus', model: 'A220-300', category: 'Narrowbody', engines: 2, seats: 160, cruiseKts: 447, rangeKm: 6667, ceilingFt: 41000, wake: 'M', firstFlight: 2015, typAge: [1, 7] },
  A332: { make: 'Airbus', model: 'A330-200', category: 'Widebody', engines: 2, seats: 293, cruiseKts: 470, rangeKm: 13450, ceilingFt: 41450, wake: 'H', firstFlight: 1997, typAge: [10, 21] },
  A333: { make: 'Airbus', model: 'A330-300', category: 'Widebody', engines: 2, seats: 335, cruiseKts: 470, rangeKm: 11750, ceilingFt: 41450, wake: 'H', firstFlight: 1992, typAge: [8, 19] },
  A339: { make: 'Airbus', model: 'A330-900neo', category: 'Widebody', engines: 2, seats: 310, cruiseKts: 475, rangeKm: 13334, ceilingFt: 41450, wake: 'H', firstFlight: 2017, typAge: [1, 6] },
  A359: { make: 'Airbus', model: 'A350-900', category: 'Widebody', engines: 2, seats: 350, cruiseKts: 488, rangeKm: 15000, ceilingFt: 43100, wake: 'H', firstFlight: 2013, typAge: [1, 9] },
  A35K: { make: 'Airbus', model: 'A350-1000', category: 'Widebody', engines: 2, seats: 410, cruiseKts: 488, rangeKm: 16100, ceilingFt: 43100, wake: 'H', firstFlight: 2016, typAge: [1, 7] },
  A388: { make: 'Airbus', model: 'A380-800', category: 'Super Jumbo', engines: 4, seats: 555, cruiseKts: 490, rangeKm: 14800, ceilingFt: 43000, wake: 'J', firstFlight: 2005, typAge: [6, 16] },
  E175: { make: 'Embraer', model: 'E175', category: 'Regional Jet', engines: 2, seats: 88, cruiseKts: 447, rangeKm: 4074, ceilingFt: 41000, wake: 'M', firstFlight: 2003, typAge: [3, 12] },
  E190: { make: 'Embraer', model: 'E190 / E190-E2', category: 'Regional Jet', engines: 2, seats: 114, cruiseKts: 447, rangeKm: 4537, ceilingFt: 41000, wake: 'M', firstFlight: 2004, typAge: [3, 15] },
  CRJ9: { make: 'Bombardier', model: 'CRJ-900', category: 'Regional Jet', engines: 2, seats: 90, cruiseKts: 447, rangeKm: 2876, ceilingFt: 41000, wake: 'M', firstFlight: 2001, typAge: [8, 18] },
  DH8D: { make: 'De Havilland', model: 'Dash 8-Q400', category: 'Turboprop', engines: 2, seats: 78, cruiseKts: 360, rangeKm: 2040, ceilingFt: 25000, wake: 'M', firstFlight: 1998, typAge: [9, 19] },
  AT76: { make: 'ATR', model: '72-600', category: 'Turboprop', engines: 2, seats: 72, cruiseKts: 275, rangeKm: 1528, ceilingFt: 25000, wake: 'M', firstFlight: 2009, typAge: [3, 12] },
  GLF6: { make: 'Gulfstream', model: 'G650ER', category: 'Business Jet', engines: 2, seats: 16, cruiseKts: 516, rangeKm: 13890, ceilingFt: 51000, wake: 'M', firstFlight: 2009, typAge: [2, 11] },
  CL60: { make: 'Bombardier', model: 'Challenger 650', category: 'Business Jet', engines: 2, seats: 12, cruiseKts: 470, rangeKm: 7408, ceilingFt: 41000, wake: 'M', firstFlight: 1978, typAge: [4, 15] },
  C56X: { make: 'Cessna', model: 'Citation XLS+', category: 'Business Jet', engines: 2, seats: 9, cruiseKts: 441, rangeKm: 3889, ceilingFt: 45000, wake: 'M', firstFlight: 1996, typAge: [5, 18] },
};

export const MAJOR_LESSORS = [
  'aercap', 'gecas', 'avolon', 'smbc', 'air lease', 'alc ', 'boc aviation', 'bbam',
  'dae capital', 'dubai aerospace', 'macquarie', 'cdb aviation', 'bocomm', 'icbc leasing',
  'orix aviation', 'nordic aviation', 'jackson square', 'merx', 'griffin global',
  'aviation capital group', 'acg', 'carlyle aviation', 'maverick', 'willis lease',
  'wells fargo trust', 'bank of america', 'wilmington trust', 'bank of utah', 'tvpx',
  'u.s. bank', 'citibank', 'trustee', 'leasing', 'lessor', 'aircraft finance',
  'aviation holdings', 'capital', 'financial services', 'spv',
];

export const HUB_AIRPORTS = [
  // North America
  { iata: 'ATL', icao: 'KATL', city: 'Atlanta', country: 'United States', flag: '🇺🇸', lat: 33.6407, lon: -84.4277, delayBias: -2 },
  { iata: 'LAX', icao: 'KLAX', city: 'Los Angeles', country: 'United States', flag: '🇺🇸', lat: 33.9416, lon: -118.4085, delayBias: 3 },
  { iata: 'ORD', icao: 'KORD', city: 'Chicago', country: 'United States', flag: '🇺🇸', lat: 41.9742, lon: -87.9073, delayBias: 6 },
  { iata: 'DFW', icao: 'KDFW', city: 'Dallas', country: 'United States', flag: '🇺🇸', lat: 32.8998, lon: -97.0403, delayBias: 2 },
  { iata: 'DEN', icao: 'KDEN', city: 'Denver', country: 'United States', flag: '🇺🇸', lat: 39.8561, lon: -104.6737, delayBias: 4 },
  { iata: 'JFK', icao: 'KJFK', city: 'New York', country: 'United States', flag: '🇺🇸', lat: 40.6413, lon: -73.7781, delayBias: 7 },
  { iata: 'SFO', icao: 'KSFO', city: 'San Francisco', country: 'United States', flag: '🇺🇸', lat: 37.6213, lon: -122.379, delayBias: 5 },
  { iata: 'SEA', icao: 'KSEA', city: 'Seattle', country: 'United States', flag: '🇺🇸', lat: 47.4502, lon: -122.3088, delayBias: 2 },
  { iata: 'MIA', icao: 'KMIA', city: 'Miami', country: 'United States', flag: '🇺🇸', lat: 25.7959, lon: -80.287, delayBias: 4 },
  { iata: 'BOS', icao: 'KBOS', city: 'Boston', country: 'United States', flag: '🇺🇸', lat: 42.3656, lon: -71.0096, delayBias: 5 },
  { iata: 'IAH', icao: 'KIAH', city: 'Houston', country: 'United States', flag: '🇺🇸', lat: 29.9902, lon: -95.3368, delayBias: 2 },
  { iata: 'EWR', icao: 'KEWR', city: 'Newark', country: 'United States', flag: '🇺🇸', lat: 40.6895, lon: -74.1745, delayBias: 9 },
  { iata: 'MEM', icao: 'KMEM', city: 'Memphis', country: 'United States', flag: '🇺🇸', lat: 35.0424, lon: -89.9767, delayBias: -4 },
  { iata: 'SDF', icao: 'KSDF', city: 'Louisville', country: 'United States', flag: '🇺🇸', lat: 38.1744, lon: -85.736, delayBias: -3 },
  { iata: 'YYZ', icao: 'CYYZ', city: 'Toronto', country: 'Canada', flag: '🇨🇦', lat: 43.6777, lon: -79.6248, delayBias: 6 },
  { iata: 'YVR', icao: 'CYVR', city: 'Vancouver', country: 'Canada', flag: '🇨🇦', lat: 49.1947, lon: -123.1792, delayBias: 1 },
  { iata: 'MEX', icao: 'MMMX', city: 'Mexico City', country: 'Mexico', flag: '🇲🇽', lat: 19.4363, lon: -99.0721, delayBias: 4 },

  // Europe
  { iata: 'LHR', icao: 'EGLL', city: 'London', country: 'United Kingdom', flag: '🇬🇧', lat: 51.47, lon: -0.4543, delayBias: 6 },
  { iata: 'CDG', icao: 'LFPG', city: 'Paris', country: 'France', flag: '🇫🇷', lat: 49.0097, lon: 2.5479, delayBias: 5 },
  { iata: 'FRA', icao: 'EDDF', city: 'Frankfurt', country: 'Germany', flag: '🇩🇪', lat: 50.0379, lon: 8.5622, delayBias: 6 },
  { iata: 'AMS', icao: 'EHAM', city: 'Amsterdam', country: 'Netherlands', flag: '🇳🇱', lat: 52.3105, lon: 4.7683, delayBias: 4 },
  { iata: 'MAD', icao: 'LEMD', city: 'Madrid', country: 'Spain', flag: '🇪🇸', lat: 40.4983, lon: -3.5676, delayBias: 1 },
  { iata: 'BCN', icao: 'LEBL', city: 'Barcelona', country: 'Spain', flag: '🇪🇸', lat: 41.2974, lon: 2.0833, delayBias: 2 },
  { iata: 'FCO', icao: 'LIRF', city: 'Rome', country: 'Italy', flag: '🇮🇹', lat: 41.8003, lon: 12.2389, delayBias: 3 },
  { iata: 'MUC', icao: 'EDDM', city: 'Munich', country: 'Germany', flag: '🇩🇪', lat: 48.3537, lon: 11.775, delayBias: 2 },
  { iata: 'ZRH', icao: 'LSZH', city: 'Zurich', country: 'Switzerland', flag: '🇨🇭', lat: 47.4582, lon: 8.5555, delayBias: 1 },
  { iata: 'DUB', icao: 'EIDW', city: 'Dublin', country: 'Ireland', flag: '🇮🇪', lat: 53.4264, lon: -6.2499, delayBias: 3 },
  { iata: 'IST', icao: 'LTFM', city: 'Istanbul', country: 'Türkiye', flag: '🇹🇷', lat: 41.2753, lon: 28.7519, delayBias: 4 },
  { iata: 'CPH', icao: 'EKCH', city: 'Copenhagen', country: 'Denmark', flag: '🇩🇰', lat: 55.618, lon: 12.656, delayBias: 0 },
  { iata: 'HEL', icao: 'EFHK', city: 'Helsinki', country: 'Finland', flag: '🇫🇮', lat: 60.3172, lon: 24.9633, delayBias: -1 },
  { iata: 'LIS', icao: 'LPPT', city: 'Lisbon', country: 'Portugal', flag: '🇵🇹', lat: 38.7742, lon: -9.1342, delayBias: 8 },
  { iata: 'ATH', icao: 'LGAV', city: 'Athens', country: 'Greece', flag: '🇬🇷', lat: 37.9364, lon: 23.9445, delayBias: 2 },
  { iata: 'KEF', icao: 'BIKF', city: 'Reykjavik', country: 'Iceland', flag: '🇮🇸', lat: 63.985, lon: -22.6056, delayBias: 1 },
  { iata: 'VIE', icao: 'LOWW', city: 'Vienna', country: 'Austria', flag: '🇦🇹', lat: 48.1103, lon: 16.5697, delayBias: 0 },
  { iata: 'WAW', icao: 'EPWA', city: 'Warsaw', country: 'Poland', flag: '🇵🇱', lat: 52.1657, lon: 20.9671, delayBias: 1 },

  // Middle East & Africa
  { iata: 'DXB', icao: 'OMDB', city: 'Dubai', country: 'United Arab Emirates', flag: '🇦🇪', lat: 25.2532, lon: 55.3657, delayBias: 1 },
  { iata: 'DOH', icao: 'OTHH', city: 'Doha', country: 'Qatar', flag: '🇶🇦', lat: 25.2731, lon: 51.6081, delayBias: -1 },
  { iata: 'AUH', icao: 'OMAA', city: 'Abu Dhabi', country: 'United Arab Emirates', flag: '🇦🇪', lat: 24.433, lon: 54.6511, delayBias: -1 },
  { iata: 'RUH', icao: 'OERK', city: 'Riyadh', country: 'Saudi Arabia', flag: '🇸🇦', lat: 24.9576, lon: 46.6988, delayBias: -2 },
  { iata: 'TLV', icao: 'LLBG', city: 'Tel Aviv', country: 'Israel', flag: '🇮🇱', lat: 32.0055, lon: 34.8854, delayBias: 3 },
  { iata: 'CAI', icao: 'HECA', city: 'Cairo', country: 'Egypt', flag: '🇪🇬', lat: 30.1219, lon: 31.4056, delayBias: 5 },
  { iata: 'ADD', icao: 'HAAB', city: 'Addis Ababa', country: 'Ethiopia', flag: '🇪🇹', lat: 8.9779, lon: 38.7993, delayBias: 2 },
  { iata: 'JNB', icao: 'FAOR', city: 'Johannesburg', country: 'South Africa', flag: '🇿🇦', lat: -26.1367, lon: 28.2411, delayBias: 2 },
  { iata: 'CMN', icao: 'GMMN', city: 'Casablanca', country: 'Morocco', flag: '🇲🇦', lat: 33.3675, lon: -7.5899, delayBias: 3 },
  { iata: 'LOS', icao: 'DNMM', city: 'Lagos', country: 'Nigeria', flag: '🇳🇬', lat: 6.5774, lon: 3.3212, delayBias: 7 },
  { iata: 'NBO', icao: 'HKJK', city: 'Nairobi', country: 'Kenya', flag: '🇰🇪', lat: -1.3192, lon: 36.9278, delayBias: 3 },

  // Asia-Pacific
  { iata: 'SIN', icao: 'WSSS', city: 'Singapore', country: 'Singapore', flag: '🇸🇬', lat: 1.3644, lon: 103.9915, delayBias: -3 },
  { iata: 'HND', icao: 'RJTT', city: 'Tokyo', country: 'Japan', flag: '🇯🇵', lat: 35.5494, lon: 139.7798, delayBias: -4 },
  { iata: 'NRT', icao: 'RJAA', city: 'Tokyo Narita', country: 'Japan', flag: '🇯🇵', lat: 35.772, lon: 140.3929, delayBias: -3 },
  { iata: 'ICN', icao: 'RKSI', city: 'Seoul', country: 'South Korea', flag: '🇰🇷', lat: 37.4602, lon: 126.4407, delayBias: -1 },
  { iata: 'HKG', icao: 'VHHH', city: 'Hong Kong', country: 'Hong Kong', flag: '🇭🇰', lat: 22.308, lon: 113.9185, delayBias: 1 },
  { iata: 'TPE', icao: 'RCTP', city: 'Taipei', country: 'Taiwan', flag: '🇹🇼', lat: 25.0777, lon: 121.2328, delayBias: 0 },
  { iata: 'PVG', icao: 'ZSPD', city: 'Shanghai', country: 'China', flag: '🇨🇳', lat: 31.1443, lon: 121.8083, delayBias: 5 },
  { iata: 'PEK', icao: 'ZBAA', city: 'Beijing', country: 'China', flag: '🇨🇳', lat: 40.0799, lon: 116.6031, delayBias: 4 },
  { iata: 'CAN', icao: 'ZGGG', city: 'Guangzhou', country: 'China', flag: '🇨🇳', lat: 23.3924, lon: 113.2988, delayBias: 3 },
  { iata: 'DEL', icao: 'VIDP', city: 'Delhi', country: 'India', flag: '🇮🇳', lat: 28.5562, lon: 77.1, delayBias: 4 },
  { iata: 'BOM', icao: 'VABB', city: 'Mumbai', country: 'India', flag: '🇮🇳', lat: 19.0896, lon: 72.8656, delayBias: 6 },
  { iata: 'BLR', icao: 'VOBL', city: 'Bengaluru', country: 'India', flag: '🇮🇳', lat: 13.1986, lon: 77.7066, delayBias: 1 },
  { iata: 'BKK', icao: 'VTBS', city: 'Bangkok', country: 'Thailand', flag: '🇹🇭', lat: 13.69, lon: 100.7501, delayBias: 2 },
  { iata: 'KUL', icao: 'WMKK', city: 'Kuala Lumpur', country: 'Malaysia', flag: '🇲🇾', lat: 2.7456, lon: 101.7099, delayBias: 2 },
  { iata: 'CGK', icao: 'WIII', city: 'Jakarta', country: 'Indonesia', flag: '🇮🇩', lat: -6.1256, lon: 106.6559, delayBias: 3 },
  { iata: 'MNL', icao: 'RPLL', city: 'Manila', country: 'Philippines', flag: '🇵🇭', lat: 14.5086, lon: 121.0198, delayBias: 8 },
  { iata: 'SGN', icao: 'VVTS', city: 'Ho Chi Minh City', country: 'Vietnam', flag: '🇻🇳', lat: 10.8188, lon: 106.652, delayBias: 3 },
  { iata: 'SYD', icao: 'YSSY', city: 'Sydney', country: 'Australia', flag: '🇦🇺', lat: -33.9399, lon: 151.1753, delayBias: 2 },
  { iata: 'MEL', icao: 'YMML', city: 'Melbourne', country: 'Australia', flag: '🇦🇺', lat: -37.669, lon: 144.841, delayBias: 2 },
  { iata: 'AKL', icao: 'NZAA', city: 'Auckland', country: 'New Zealand', flag: '🇳🇿', lat: -37.0082, lon: 174.785, delayBias: -1 },

  // Latin America
  { iata: 'GRU', icao: 'SBGR', city: 'São Paulo', country: 'Brazil', flag: '🇧🇷', lat: -23.4356, lon: -46.4731, delayBias: 3 },
  { iata: 'GIG', icao: 'SBGL', city: 'Rio de Janeiro', country: 'Brazil', flag: '🇧🇷', lat: -22.8099, lon: -43.2506, delayBias: 2 },
  { iata: 'EZE', icao: 'SAEZ', city: 'Buenos Aires', country: 'Argentina', flag: '🇦🇷', lat: -34.8222, lon: -58.5358, delayBias: 4 },
  { iata: 'SCL', icao: 'SCEL', city: 'Santiago', country: 'Chile', flag: '🇨🇱', lat: -33.393, lon: -70.7858, delayBias: 0 },
  { iata: 'BOG', icao: 'SKBO', city: 'Bogotá', country: 'Colombia', flag: '🇨🇴', lat: 4.7016, lon: -74.1469, delayBias: 4 },
  { iata: 'LIM', icao: 'SPJC', city: 'Lima', country: 'Peru', flag: '🇵🇪', lat: -12.0219, lon: -77.1143, delayBias: 2 },
  { iata: 'PTY', icao: 'MPTO', city: 'Panama City', country: 'Panama', flag: '🇵🇦', lat: 9.0714, lon: -79.3835, delayBias: -3 },
  { iata: 'UIO', icao: 'SEQM', city: 'Quito', country: 'Ecuador', flag: '🇪🇨', lat: -0.1292, lon: -78.3575, delayBias: 2 },
  { iata: 'VVI', icao: 'SLVR', city: 'Santa Cruz', country: 'Bolivia', flag: '🇧🇴', lat: -17.6448, lon: -63.1354, delayBias: 3 },
  { iata: 'SJO', icao: 'MROC', city: 'San José', country: 'Costa Rica', flag: '🇨🇷', lat: 9.9939, lon: -84.2088, delayBias: 1 },
  { iata: 'ASU', icao: 'SGAS', city: 'Asunción', country: 'Paraguay', flag: '🇵🇾', lat: -25.24, lon: -57.52, delayBias: 1 },
  { iata: 'MVD', icao: 'SUMU', city: 'Montevideo', country: 'Uruguay', flag: '🇺🇾', lat: -34.8384, lon: -56.0308, delayBias: 0 },

  // Pakistan & South Asia (expanded)
  { iata: 'KHI', icao: 'OPKC', city: 'Karachi', country: 'Pakistan', flag: '🇵🇰', lat: 24.9065, lon: 67.1608, delayBias: 5 },
  { iata: 'LHE', icao: 'OPLA', city: 'Lahore', country: 'Pakistan', flag: '🇵🇰', lat: 31.5216, lon: 74.4036, delayBias: 5 },
  { iata: 'ISB', icao: 'OPIS', city: 'Islamabad', country: 'Pakistan', flag: '🇵🇰', lat: 33.549, lon: 72.8257, delayBias: 4 },
  { iata: 'DAC', icao: 'VGHS', city: 'Dhaka', country: 'Bangladesh', flag: '🇧🇩', lat: 23.8433, lon: 90.3978, delayBias: 7 },
  { iata: 'CMB', icao: 'VCBI', city: 'Colombo', country: 'Sri Lanka', flag: '🇱🇰', lat: 7.1808, lon: 79.8841, delayBias: 3 },
  { iata: 'KTM', icao: 'VNKT', city: 'Kathmandu', country: 'Nepal', flag: '🇳🇵', lat: 27.6966, lon: 85.3591, delayBias: 8 },

  // Middle East & Central Asia (expanded)
  { iata: 'MCT', icao: 'OOMS', city: 'Muscat', country: 'Oman', flag: '🇴🇲', lat: 23.5933, lon: 58.2844, delayBias: -1 },
  { iata: 'KWI', icao: 'OKKK', city: 'Kuwait City', country: 'Kuwait', flag: '🇰🇼', lat: 29.2266, lon: 47.9689, delayBias: 2 },
  { iata: 'BAH', icao: 'OBBI', city: 'Bahrain', country: 'Bahrain', flag: '🇧🇭', lat: 26.2708, lon: 50.6336, delayBias: 0 },
  { iata: 'AMM', icao: 'OJAI', city: 'Amman', country: 'Jordan', flag: '🇯🇴', lat: 31.7226, lon: 35.9932, delayBias: 2 },
  { iata: 'BEY', icao: 'OLBA', city: 'Beirut', country: 'Lebanon', flag: '🇱🇧', lat: 33.8209, lon: 35.4884, delayBias: 3 },
  { iata: 'IKA', icao: 'OIIE', city: 'Tehran', country: 'Iran', flag: '🇮🇷', lat: 35.4161, lon: 51.1522, delayBias: 7 },
  { iata: 'BGW', icao: 'ORBI', city: 'Baghdad', country: 'Iraq', flag: '🇮🇶', lat: 33.2625, lon: 44.2346, delayBias: 6 },
  { iata: 'ALA', icao: 'UAAA', city: 'Almaty', country: 'Kazakhstan', flag: '🇰🇿', lat: 43.3521, lon: 77.0405, delayBias: 2 },
  { iata: 'TAS', icao: 'UTTT', city: 'Tashkent', country: 'Uzbekistan', flag: '🇺🇿', lat: 41.2579, lon: 69.2812, delayBias: 1 },

  // Europe (expanded)
  { iata: 'OSL', icao: 'ENGM', city: 'Oslo', country: 'Norway', flag: '🇳🇴', lat: 60.1939, lon: 11.1004, delayBias: 1 },
  { iata: 'BRU', icao: 'EBBR', city: 'Brussels', country: 'Belgium', flag: '🇧🇪', lat: 50.9014, lon: 4.4844, delayBias: 3 },
  { iata: 'PRG', icao: 'LKPR', city: 'Prague', country: 'Czechia', flag: '🇨🇿', lat: 50.1008, lon: 14.26, delayBias: 1 },
  { iata: 'OTP', icao: 'LROP', city: 'Bucharest', country: 'Romania', flag: '🇷🇴', lat: 44.5711, lon: 26.085, delayBias: 3 },
  { iata: 'SOF', icao: 'LBSF', city: 'Sofia', country: 'Bulgaria', flag: '🇧🇬', lat: 42.6967, lon: 23.4114, delayBias: 2 },
  { iata: 'BEG', icao: 'LYBE', city: 'Belgrade', country: 'Serbia', flag: '🇷🇸', lat: 44.8184, lon: 20.3091, delayBias: 2 },
  { iata: 'ZAG', icao: 'LDZA', city: 'Zagreb', country: 'Croatia', flag: '🇭🇷', lat: 45.7429, lon: 16.0688, delayBias: 1 },

  // Africa (expanded)
  { iata: 'ALG', icao: 'DAAG', city: 'Algiers', country: 'Algeria', flag: '🇩🇿', lat: 36.691, lon: 3.2154, delayBias: 4 },
  { iata: 'TUN', icao: 'DTTA', city: 'Tunis', country: 'Tunisia', flag: '🇹🇳', lat: 36.851, lon: 10.2272, delayBias: 5 },
];

export const AIRPORT_BY_IATA = Object.fromEntries(
  HUB_AIRPORTS.map((a) => [a.iata, { ...a, name: a.name || AIRPORT_NAMES_BY_IATA[a.iata] || `${a.city} Airport` }]),
);
export const AIRPORT_BY_ICAO = Object.fromEntries(
  HUB_AIRPORTS.map((a) => [a.icao, { ...a, name: a.name || AIRPORT_NAMES_BY_IATA[a.iata] || `${a.city} Airport` }]),
);

export const COUNTRY_FLAGS = {
  'United States': '🇺🇸',
  'Canada': '🇨🇦',
  'Mexico': '🇲🇽',
  'United Kingdom': '🇬🇧',
  'Ireland': '🇮🇪',
  'Germany': '🇩🇪',
  'France': '🇫🇷',
  'Netherlands': '🇳🇱',
  'Belgium': '🇧🇪',
  'Spain': '🇪🇸',
  'Switzerland': '🇨🇭',
  'Austria': '🇦🇹',
  'Italy': '🇮🇹',
  'Sweden': '🇸🇪',
  'Denmark': '🇩🇰',
  'Norway': '🇳🇴',
  'Finland': '🇫🇮',
  'Portugal': '🇵🇹',
  'Poland': '🇵🇱',
  'Czechia': '🇨🇿',
  'Romania': '🇷🇴',
  'Bulgaria': '🇧🇬',
  'Serbia': '🇷🇸',
  'Croatia': '🇭🇷',
  'Hungary': '🇭🇺',
  'Greece': '🇬🇷',
  'Iceland': '🇮🇸',
  'Luxembourg': '🇱🇺',
  'Türkiye': '🇹🇷',
  'Turkey': '🇹🇷',
  'United Arab Emirates': '🇦🇪',
  'Qatar': '🇶🇦',
  'Saudi Arabia': '🇸🇦',
  'Oman': '🇴🇲',
  'Kuwait': '🇰🇼',
  'Bahrain': '🇧🇭',
  'Jordan': '🇯🇴',
  'Lebanon': '🇱🇧',
  'Iran': '🇮🇷',
  'Iraq': '🇮🇶',
  'Kazakhstan': '🇰🇿',
  'Uzbekistan': '🇺🇿',
  'Israel': '🇮🇱',
  'Egypt': '🇪🇬',
  'Ethiopia': '🇪🇹',
  'Morocco': '🇲🇦',
  'Algeria': '🇩🇿',
  'Tunisia': '🇹🇳',
  'South Africa': '🇿🇦',
  'Nigeria': '🇳🇬',
  'Kenya': '🇰🇪',
  'Singapore': '🇸🇬',
  'Hong Kong': '🇭🇰',
  'Japan': '🇯🇵',
  'South Korea': '🇰🇷',
  'China': '🇨🇳',
  'Taiwan': '🇹🇼',
  'India': '🇮🇳',
  'Pakistan': '🇵🇰',
  'Bangladesh': '🇧🇩',
  'Sri Lanka': '🇱🇰',
  'Nepal': '🇳🇵',
  'Thailand': '🇹🇭',
  'Malaysia': '🇲🇾',
  'Indonesia': '🇮🇩',
  'Philippines': '🇵🇭',
  'Vietnam': '🇻🇳',
  'Australia': '🇦🇺',
  'New Zealand': '🇳🇿',
  'Chile': '🇨🇱',
  'Brazil': '🇧🇷',
  'Colombia': '🇨🇴',
  'Panama': '🇵🇦',
  'Argentina': '🇦🇷',
  'Peru': '🇵🇪',
  'Ecuador': '🇪🇨',
  'Bolivia': '🇧🇴',
  'Costa Rica': '🇨🇷',
  'Paraguay': '🇵🇾',
  'Uruguay': '🇺🇾',
};

export function countryFlag(country) {
  return COUNTRY_FLAGS[country] || '🌐';
}

// Deterministic hash so enrichment attributes stay consistent across refreshes for the same aircraft
export function stableHash(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function detectAirlineFromCallsign(callsign = '') {
  const cs = String(callsign).trim().toUpperCase();
  if (!cs) return null;
  const prefix = cs.slice(0, 3);
  if (AIRLINES[prefix]) return { icao: prefix, ...AIRLINES[prefix] };
  return null;
}

export function detectMilitary(callsign = '', dbFlags = 0) {
  if (dbFlags & 1) return true;
  const cs = String(callsign).trim().toUpperCase();
  return /^(RCH|REACH|AF1|SAM|EXEC|CNV|DUKE|NATO|RRR|ASCOT|GAF|FAF|IAM|MMF|QID|HKY|VADER|BOLT|KNIFE|KING)/.test(cs);
}

export function detectOwnershipStatus({ registeredOwner, airlineName, isMilitary, icao24, leaseSharePct }) {
  if (isMilitary) {
    return {
      status: 'Government / Military',
      badge: 'GOV / MIL',
      owner: registeredOwner || 'State / Defense Ministry',
      lessor: null,
      confidence: 'Inferred from callsign/flags',
      tone: 'violet',
    };
  }

  const ownerStr = String(registeredOwner || '').trim();
  const lower = ownerStr.toLowerCase();

  if (ownerStr) {
    const matchedLessor = MAJOR_LESSORS.find((l) => lower.includes(l));
    if (matchedLessor) {
      return {
        status: 'Leased',
        badge: 'LEASED',
        owner: ownerStr,
        lessor: ownerStr,
        confidence: 'Registry owner matches aircraft lessor / trustee',
        tone: 'amber',
      };
    }
    if (airlineName && lower.includes(airlineName.toLowerCase().split(' ')[0])) {
      return {
        status: 'Owned by Airline',
        badge: 'OWNED',
        owner: ownerStr,
        lessor: null,
        confidence: 'Registry owner matches operating airline',
        tone: 'emerald',
      };
    }
    return {
      status: 'Registered Owner',
      badge: 'REGISTERED',
      owner: ownerStr,
      lessor: null,
      confidence: 'Live aircraft registry record',
      tone: 'sky',
    };
  }

  // Fallback profile when public registry omits owner/lease contract
  const h = stableHash(icao24 || airlineName || 'x') % 100;
  const share = Number.isFinite(leaseSharePct) ? leaseSharePct : 48;
  if (h < share) {
    const sampleLessors = ['AerCap', 'Avolon', 'SMBC Aviation Capital', 'Air Lease Corporation', 'BOC Aviation', 'BBAM', 'DAE Capital'];
    const lessor = sampleLessors[h % sampleLessors.length];
    return {
      status: 'Likely Leased',
      badge: 'LIKELY LEASED',
      owner: `${lessor} (typical fleet lessor)`,
      lessor,
      confidence: `Estimated from airline fleet lease ratio (${share}%) — live registry owner not published`,
      tone: 'amber',
    };
  }
  return {
    status: 'Likely Owned',
    badge: 'LIKELY OWNED',
    owner: airlineName || 'Operating Airline',
    lessor: null,
    confidence: `Estimated from airline fleet ownership ratio (${100 - share}%) — live registry owner not published`,
    tone: 'emerald',
  };
}

export function buildDelayProfile({ icao24, callsign, airline, origin, dest, onGround, speedKts, altitudeFt }) {
  const h = stableHash(`${icao24}-${callsign}`);
  const baseOnTime = airline?.onTimePct ?? 77;
  const originBias = origin?.delayBias ?? 2;
  const destBias = dest?.delayBias ?? 2;

  const onTimePct = Math.max(48, Math.min(95, Math.round(baseOnTime - (originBias + destBias) * 0.45 + ((h % 9) - 4))));
  const delayedPct = 100 - onTimePct;
  const avgDelayMin = Math.max(4, Math.round((airline?.avgDelayMin ?? 16) + (originBias + destBias) * 0.5 + ((h % 7) - 3)));

  // Historical breakdown sums to 100%
  const minorDelayPct = Math.round(delayedPct * 0.52);
  const moderateDelayPct = Math.round(delayedPct * 0.30);
  const severeDelayPct = Math.max(0, delayedPct - minorDelayPct - moderateDelayPct);

  // Current flight live/estimated status anchored to airline baseOnTime + hash so map & inspector always agree
  const roll = (h >> 3) % 100;
  let liveStatus = 'On Time';
  let delayMinutes = 0;
  let tone = 'emerald';

  const statusThreshold = Math.max(48, Math.min(95, Math.round(baseOnTime + ((h % 9) - 4))));
  const statusMinorPct = Math.round((100 - statusThreshold) * 0.52);
  const statusModPct = Math.round((100 - statusThreshold) * 0.30);

  if (roll < Math.round(statusThreshold * 0.25)) {
    liveStatus = 'Early';
    delayMinutes = -(5 + (h % 14));
    tone = 'teal';
  } else if (roll < statusThreshold) {
    liveStatus = 'On Time';
    delayMinutes = 0;
    tone = 'emerald';
  } else if (roll < statusThreshold + statusMinorPct) {
    delayMinutes = 12 + (h % 18);
    liveStatus = `Minor Delay (+${delayMinutes}m)`;
    tone = 'amber';
  } else if (roll < statusThreshold + statusMinorPct + statusModPct) {
    delayMinutes = 31 + (h % 29);
    liveStatus = `Delayed (+${delayMinutes}m)`;
    tone = 'orange';
  } else {
    delayMinutes = 62 + (h % 75);
    liveStatus = `Significantly Late (+${delayMinutes}m)`;
    tone = 'rose';
  }

  let flightPhase = 'Cruising';
  if (onGround) flightPhase = speedKts > 20 ? 'Taxi / Takeoff' : 'At Gate / Parked';
  else if (altitudeFt < 10000) flightPhase = 'Climb / Approach';

  return {
    liveStatus,
    delayMinutes,
    tone,
    flightPhase,
    onTimePct,
    delayedPct,
    avgDelayMin,
    breakdown: {
      onTime: onTimePct,
      minor15to30: minorDelayPct,
      moderate30to60: moderateDelayPct,
      severe60Plus: severeDelayPct,
    },
    flightsPerMonthSample: 24 + (h % 66),
    sourceLabel: 'Historical airline/route benchmark (connect optional schedule API for live gate times)',
  };
}

export function buildEstimatedYearAndAge(icao24, typeCode, airline) {
  const spec = AIRCRAFT_SPECS[typeCode];
  const h = stableHash(`${icao24}-${typeCode}`);
  const currentYear = new Date().getFullYear();
  let ageYears;
  if (spec?.typAge) {
    const [minA, maxA] = spec.typAge;
    ageYears = minA + (h % Math.max(1, maxA - minA + 1));
  } else if (airline?.avgFleetAge) {
    ageYears = Math.max(1, Math.round(airline.avgFleetAge + ((h % 9) - 4)));
  } else {
    ageYears = 3 + (h % 16);
  }
  const builtYear = currentYear - ageYears;
  return {
    builtYear,
    ageYears,
    ageSource: 'Estimated from airframe type & fleet profile',
  };
}
