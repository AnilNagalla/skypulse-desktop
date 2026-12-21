// Global Maritime Vessels & Naval Fleet live movement engine.
// Generates realistic continuous positions along real ocean shipping lanes & naval patrol zones.
import { countryFlag, stableHash } from './aviationDb.js';

export const MAJOR_PORTS = [
  { code: 'CNSHA', name: 'Shanghai', country: 'China', lat: 31.23, lon: 121.47 },
  { code: 'SGSIN', name: 'Singapore', country: 'Singapore', lat: 1.26, lon: 103.82 },
  { code: 'NLRTM', name: 'Rotterdam', country: 'Netherlands', lat: 51.92, lon: 4.48 },
  { code: 'AEJEA', name: 'Jebel Ali (Dubai)', country: 'United Arab Emirates', lat: 24.98, lon: 55.06 },
  { code: 'PKKHI', name: 'Karachi Port', country: 'Pakistan', lat: 24.84, lon: 66.98 },
  { code: 'PKGWD', name: 'Gwadar Port', country: 'Pakistan', lat: 25.12, lon: 62.33 },
  { code: 'INNSA', name: 'Nhava Sheva (Mumbai)', country: 'India', lat: 18.95, lon: 72.95 },
  { code: 'INMAA', name: 'Chennai', country: 'India', lat: 13.08, lon: 80.29 },
  { code: 'LKCMB', name: 'Colombo', country: 'Sri Lanka', lat: 6.94, lon: 79.84 },
  { code: 'KRPUS', name: 'Busan', country: 'South Korea', lat: 35.10, lon: 129.04 },
  { code: 'JPYOK', name: 'Yokohama (Tokyo)', country: 'Japan', lat: 35.44, lon: 139.64 },
  { code: 'USLAX', name: 'Los Angeles / Long Beach', country: 'United States', lat: 33.74, lon: -118.27 },
  { code: 'USNYC', name: 'New York / New Jersey', country: 'United States', lat: 40.67, lon: -74.04 },
  { code: 'USMIA', name: 'PortMiami', country: 'United States', lat: 25.78, lon: -80.17 },
  { code: 'USSEA', name: 'Seattle / Tacoma', country: 'United States', lat: 47.60, lon: -122.35 },
  { code: 'GBFXT', name: 'Felixstowe / Southampton', country: 'United Kingdom', lat: 50.90, lon: -1.40 },
  { code: 'DEHAM', name: 'Hamburg', country: 'Germany', lat: 53.54, lon: 9.96 },
  { code: 'MAPTM', name: 'Tanger Med', country: 'Morocco', lat: 35.88, lon: -5.50 },
  { code: 'EGPSD', name: 'Port Said (Suez)', country: 'Egypt', lat: 31.26, lon: 32.30 },
  { code: 'ZADUR', name: 'Durban', country: 'South Africa', lat: -29.87, lon: 31.05 },
  { code: 'BRSSZ', name: 'Santos', country: 'Brazil', lat: -23.96, lon: -46.31 },
  { code: 'PAPTY', name: 'Panama (Balboa)', country: 'Panama', lat: 8.95, lon: -79.57 },
  { code: 'AUSYD', name: 'Sydney', country: 'Australia', lat: -33.86, lon: 151.21 },
];

// Multi-waypoint ocean corridors so vessels stay strictly in the water
export const SHIPPING_LANES = [
  {
    id: 'asia-europe',
    name: 'Asia–Europe Mainline (Suez)',
    waypoints: [
      [31.2, 122.4], [22.1, 114.2], [11.5, 110.2], [1.2, 103.8], [5.8, 95.3],
      [6.0, 80.2], [14.0, 66.5], [12.8, 45.0], [20.5, 38.5], [29.9, 32.5],
      [33.8, 25.0], [36.2, 14.5], [36.0, -5.6], [42.0, -9.8], [49.8, -4.5], [51.9, 4.1],
    ],
  },
  {
    id: 'trans-pacific',
    name: 'Trans-Pacific Express',
    waypoints: [
      [35.4, 140.8], [39.5, 155.0], [42.5, 172.0], [42.0, -172.0],
      [39.8, -155.0], [36.5, -135.0], [33.7, -118.4],
    ],
  },
  {
    id: 'trans-atlantic',
    name: 'North Atlantic Corridor',
    waypoints: [
      [40.6, -73.6], [41.5, -62.0], [44.2, -48.0], [47.5, -32.0],
      [49.5, -16.0], [49.9, -4.8], [51.8, 3.8],
    ],
  },
  {
    id: 'arabian-sea-gulf',
    name: 'Arabian Sea · Karachi–Gulf–India',
    waypoints: [
      [25.0, 55.0], [26.4, 56.4], [24.8, 61.5], [25.0, 62.4],
      [24.6, 66.9], [20.5, 69.8], [18.8, 72.7], [10.0, 75.8], [6.5, 79.8],
    ],
  },
  {
    id: 'cape-route',
    name: 'Cape of Good Hope Route',
    waypoints: [
      [1.2, 103.8], [-6.0, 92.0], [-19.5, 68.0], [-30.2, 32.0],
      [-35.0, 18.4], [-22.0, 8.0], [-2.0, -4.0], [18.0, -19.5], [36.0, -7.5],
    ],
  },
  {
    id: 'us-east-south-america',
    name: 'Americas Atlantic Lane',
    waypoints: [
      [40.5, -73.8], [32.0, -77.5], [25.5, -79.8], [18.5, -69.0],
      [6.0, -48.0], [-8.0, -33.5], [-23.9, -45.8], [-35.2, -55.8],
    ],
  },
  {
    id: 'pacific-south',
    name: 'Asia–Australia–Pacific',
    waypoints: [
      [35.4, 140.5], [20.0, 143.0], [2.0, 148.0], [-14.0, 155.0],
      [-33.8, 151.6], [-37.0, 165.0],
    ],
  },
  {
    id: 'panama-pacific',
    name: 'US West–Panama Canal',
    waypoints: [
      [33.6, -118.4], [26.0, -114.5], [18.5, -105.0], [12.0, -90.5], [8.8, -79.6],
    ],
  },
];

const COMMERCIAL_FLEET = [
  { name: 'MSC Irina', imo: '9929429', mmsi: '636022491', type: 'Container Ship', operator: 'MSC', country: 'Switzerland', gt: 236184, lengthM: 399, beamM: 61, draftM: 16.5, built: 2023, speedKts: 19.2, color: '#38bdf8' },
  { name: 'Ever Alot', imo: '9893955', mmsi: '352001789', type: 'Container Ship', operator: 'Evergreen Marine', country: 'Taiwan', gt: 236228, lengthM: 400, beamM: 61, draftM: 16.4, built: 2022, speedKts: 20.1, color: '#10b981' },
  { name: 'Maersk Mc-Kinney Møller', imo: '9619907', mmsi: '219018271', type: 'Container Ship', operator: 'Maersk', country: 'Denmark', gt: 194849, lengthM: 399, beamM: 59, draftM: 15.8, built: 2013, speedKts: 18.6, color: '#38bdf8' },
  { name: 'CMA CGM Jacques Saadé', imo: '9839179', mmsi: '228386800', type: 'LNG Container', operator: 'CMA CGM', country: 'France', gt: 236583, lengthM: 400, beamM: 61, draftM: 16.0, built: 2020, speedKts: 19.5, color: '#60a5fa' },
  { name: 'COSCO Shipping Universe', imo: '9795610', mmsi: '477174700', type: 'Container Ship', operator: 'COSCO Shipping', country: 'China', gt: 215553, lengthM: 400, beamM: 59, draftM: 16.1, built: 2018, speedKts: 18.9, color: '#f43f5e' },
  { name: 'ONE Innovation', imo: '9939137', mmsi: '636022871', type: 'Container Ship', operator: 'ONE (Ocean Network Express)', country: 'Japan', gt: 235311, lengthM: 400, beamM: 61, draftM: 16.5, built: 2023, speedKts: 19.8, color: '#e879f9' },
  { name: 'Hapag-Lloyd Berlin Express', imo: '9943877', mmsi: '218024820', type: 'Container Ship', operator: 'Hapag-Lloyd', country: 'Germany', gt: 229376, lengthM: 400, beamM: 61, draftM: 16.0, built: 2023, speedKts: 19.4, color: '#fb923c' },
  { name: 'Al Mayeda', imo: '9337755', mmsi: '538003212', type: 'LNG Tanker', operator: 'QatarEnergy / Nakilat', country: 'Qatar', gt: 162400, lengthM: 345, beamM: 54, draftM: 12.0, built: 2009, speedKts: 17.8, color: '#fbbf24' },
  { name: 'TI Europe', imo: '9235268', mmsi: '205363000', type: 'Oil Tanker (ULCC)', operator: 'Euronav', country: 'Belgium', gt: 234006, lengthM: 380, beamM: 68, draftM: 24.5, built: 2002, speedKts: 14.2, color: '#f59e0b' },
  { name: 'PNSC Quetta', imo: '9258844', mmsi: '463001204', type: 'Oil Tanker', operator: 'Pakistan National Shipping Corp', country: 'Pakistan', gt: 58400, lengthM: 244, beamM: 42, draftM: 14.2, built: 2003, speedKts: 13.8, color: '#10b981' },
  { name: 'PNSC Karachi', imo: '9260299', mmsi: '463001205', type: 'Bulk Carrier', operator: 'Pakistan National Shipping Corp', country: 'Pakistan', gt: 41200, lengthM: 225, beamM: 32, draftM: 12.8, built: 2005, speedKts: 13.2, color: '#34d399' },
  { name: 'Icon of the Seas', imo: '9829930', mmsi: '311001189', type: 'Cruise Ship', operator: 'Royal Caribbean', country: 'United States', gt: 248663, lengthM: 365, beamM: 48, draftM: 9.2, built: 2023, speedKts: 21.3, color: '#2dd4bf' },
  { name: 'Queen Mary 2', imo: '9241061', mmsi: '310627000', type: 'Ocean Liner', operator: 'Cunard Line', country: 'United Kingdom', gt: 149215, lengthM: 345, beamM: 41, draftM: 10.3, built: 2003, speedKts: 22.5, color: '#2dd4bf' },
  { name: 'Berge Everest', imo: '9447550', mmsi: '235085327', type: 'Bulk Carrier (Valemax)', operator: 'Berge Bulk', country: 'Singapore', gt: 195199, lengthM: 361, beamM: 65, draftM: 23.0, built: 2011, speedKts: 13.6, color: '#94a3b8' },
  { name: 'Hoegh Aurora', imo: '9962689', mmsi: '257992000', type: 'Ro-Ro Car Carrier', operator: 'Höegh Autoliners', country: 'Norway', gt: 84000, lengthM: 200, beamM: 38, draftM: 9.0, built: 2024, speedKts: 17.5, color: '#7dd3fc' },
  { name: 'Shipping Corp Desh Vishal', imo: '9391062', mmsi: '419001824', type: 'Oil Tanker (VLCC)', operator: 'Shipping Corp of India', country: 'India', gt: 162100, lengthM: 333, beamM: 60, draftM: 21.5, built: 2009, speedKts: 14.5, color: '#fb923c' },
];

const NAVAL_FLEET = [
  { name: 'USS Gerald R. Ford (CVN-78)', imo: 'NAVAL-CVN78', mmsi: '369970078', type: 'Aircraft Carrier', operator: 'U.S. Navy', country: 'United States', gt: 100000, lengthM: 337, beamM: 78, draftM: 12.0, built: 2017, speedKts: 24.5, color: '#c084fc', isNavy: true },
  { name: 'USS Abraham Lincoln (CVN-72)', imo: 'NAVAL-CVN72', mmsi: '369970072', type: 'Aircraft Carrier', operator: 'U.S. Navy', country: 'United States', gt: 104600, lengthM: 333, beamM: 77, draftM: 11.9, built: 1989, speedKts: 23.0, color: '#c084fc', isNavy: true },
  { name: 'USS Arleigh Burke (DDG-51)', imo: 'NAVAL-DDG51', mmsi: '369970051', type: 'Guided-Missile Destroyer', operator: 'U.S. Navy', country: 'United States', gt: 9200, lengthM: 154, beamM: 20, draftM: 9.4, built: 1991, speedKts: 21.8, color: '#a78bfa', isNavy: true },
  { name: 'HMS Queen Elizabeth (R08)', imo: 'NAVAL-R08', mmsi: '235107774', type: 'Aircraft Carrier', operator: 'Royal Navy', country: 'United Kingdom', gt: 65000, lengthM: 284, beamM: 73, draftM: 11.0, built: 2017, speedKts: 22.0, color: '#c084fc', isNavy: true },
  { name: 'INS Vikrant (R11)', imo: 'NAVAL-R11', mmsi: '419000011', type: 'Aircraft Carrier', operator: 'Indian Navy', country: 'India', gt: 45000, lengthM: 262, beamM: 62, draftM: 8.4, built: 2022, speedKts: 21.4, color: '#c084fc', isNavy: true },
  { name: 'INS Visakhapatnam (D66)', imo: 'NAVAL-D66', mmsi: '419000066', type: 'Stealth Destroyer', operator: 'Indian Navy', country: 'India', gt: 7400, lengthM: 163, beamM: 17, draftM: 6.5, built: 2021, speedKts: 22.6, color: '#a78bfa', isNavy: true },
  { name: 'PNS Tughril (F-261)', imo: 'NAVAL-F261', mmsi: '463900261', type: 'Guided-Missile Frigate', operator: 'Pakistan Navy', country: 'Pakistan', gt: 4200, lengthM: 134, beamM: 16, draftM: 5.0, built: 2021, speedKts: 20.5, color: '#a78bfa', isNavy: true },
  { name: 'PNS Alamgir (F-260)', imo: 'NAVAL-F260', mmsi: '463900260', type: 'Frigate', operator: 'Pakistan Navy', country: 'Pakistan', gt: 4100, lengthM: 138, beamM: 14, draftM: 6.7, built: 2010, speedKts: 19.2, color: '#a78bfa', isNavy: true },
  { name: 'PNS Yarmook (F-271)', imo: 'NAVAL-F271', mmsi: '463900271', type: 'Corvette / OPV', operator: 'Pakistan Navy', country: 'Pakistan', gt: 2300, lengthM: 91, beamM: 14, draftM: 4.0, built: 2020, speedKts: 18.8, color: '#a78bfa', isNavy: true },
  { name: 'FS Charles de Gaulle (R91)', imo: 'NAVAL-R91', mmsi: '227000091', type: 'Nuclear Aircraft Carrier', operator: 'French Navy', country: 'France', gt: 42500, lengthM: 261, beamM: 64, draftM: 9.4, built: 2001, speedKts: 21.5, color: '#c084fc', isNavy: true },
  { name: 'JS Izumo (DDH-183)', imo: 'NAVAL-183', mmsi: '431999183', type: 'Helicopter Carrier', operator: 'JMSDF', country: 'Japan', gt: 27000, lengthM: 248, beamM: 38, draftM: 7.5, built: 2015, speedKts: 20.8, color: '#c084fc', isNavy: true },
  { name: 'CNS Shandong (17)', imo: 'NAVAL-CN17', mmsi: '412000017', type: 'Aircraft Carrier', operator: 'PLAN', country: 'China', gt: 66000, lengthM: 305, beamM: 75, draftM: 10.5, built: 2019, speedKts: 21.0, color: '#c084fc', isNavy: true },
  { name: 'HMAS Canberra (L02)', imo: 'NAVAL-L02', mmsi: '503000002', type: 'Amphibious Assault Ship', operator: 'Royal Australian Navy', country: 'Australia', gt: 27500, lengthM: 230, beamM: 32, draftM: 7.1, built: 2014, speedKts: 18.4, color: '#a78bfa', isNavy: true },
  { name: 'FGS Sachsen (F219)', imo: 'NAVAL-F219', mmsi: '211211900', type: 'Air-Defense Frigate', operator: 'German Navy', country: 'Germany', gt: 5800, lengthM: 143, beamM: 17, draftM: 5.0, built: 2004, speedKts: 20.0, color: '#a78bfa', isNavy: true },
];

function lerpPolyline(waypoints, t) {
  const segCount = waypoints.length - 1;
  const scaled = Math.max(0, Math.min(segCount - 1e-6, t * segCount));
  const idx = Math.floor(scaled);
  const localT = scaled - idx;
  const [lat1, lon1] = waypoints[idx];
  const [lat2, lon2] = waypoints[idx + 1];

  // Handle antimeridian wrap smoothly
  let dLon = lon2 - lon1;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;

  const lat = lat1 + (lat2 - lat1) * localT;
  let lon = lon1 + dLon * localT;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;

  const heading = ((Math.atan2(dLon * Math.cos((lat * Math.PI) / 180), lat2 - lat1) * 180) / Math.PI + 360) % 360;
  return { lat, lon, heading };
}

function buildVesselRoster() {
  const roster = [];
  const allTemplates = [];

  // Repeat commercial fleet across lanes for a vibrant global maritime map (~76 vessels + 14 navy)
  for (let rep = 0; rep < 4; rep++) {
    COMMERCIAL_FLEET.forEach((tpl, idx) => {
      allTemplates.push({
        ...tpl,
        id: `${tpl.imo}-${rep}`,
        name: rep === 0 ? tpl.name : `${tpl.name} ${['II', 'Star', 'Venture'][rep - 1]}`,
        mmsi: `${Number(tpl.mmsi) + rep * 17 + idx}`,
        laneIdx: (idx + rep * 3) % SHIPPING_LANES.length,
        reverse: (idx + rep) % 2 === 1,
        isNavy: false,
      });
    });
  }

  NAVAL_FLEET.forEach((tpl, idx) => {
    const laneIdx =
      tpl.country === 'Pakistan' ? 3 :
      tpl.country === 'India' ? 3 :
      tpl.country === 'Japan' || tpl.country === 'China' ? 1 :
      tpl.country === 'Australia' ? 6 :
      idx % SHIPPING_LANES.length;
    allTemplates.push({
      ...tpl,
      id: tpl.imo,
      laneIdx,
      reverse: idx % 2 === 1,
      isNavy: true,
    });
  });

  const baseTs = Date.now();
  allTemplates.forEach((v, i) => {
    const h = stableHash(v.id);
    const lane = SHIPPING_LANES[v.laneIdx];
    const pts = v.reverse ? [...lane.waypoints].reverse() : lane.waypoints;
    const durationMs = (v.isNavy ? 12 : 24) * 3600 * 1000 + (h % 8) * 3600 * 1000;
    const startOffset = ((h % 1000) / 1000) * durationMs;
    const originPort = MAJOR_PORTS[h % MAJOR_PORTS.length];
    const destPort = MAJOR_PORTS[(h + 5 + (i % 7)) % MAJOR_PORTS.length];

    roster.push({
      ...v,
      laneName: lane.name,
      waypoints: pts,
      durationMs,
      startTs: baseTs - startOffset,
      originPort,
      destPort,
      ageYears: new Date().getFullYear() - v.built,
    });
  });

  return roster;
}

const VESSEL_ROSTER = buildVesselRoster();

export function getGlobalVessels() {
  const now = Date.now();
  return VESSEL_ROSTER.map((v) => {
    const elapsed = (now - v.startTs) % v.durationMs;
    const progress = elapsed / v.durationMs;
    const pos = lerpPolyline(v.waypoints, progress);
    const remMs = v.durationMs - elapsed;
    const etaHours = Math.max(1, Math.round(remMs / 3600_000));

    return {
      id: v.id,
      kind: 'vessel',
      name: v.name,
      imo: v.imo,
      mmsi: v.mmsi,
      type: v.type,
      operator: v.operator,
      country: v.country,
      flag: countryFlag(v.country),
      isNavy: Boolean(v.isNavy),
      color: v.color,
      lat: Number(pos.lat.toFixed(4)),
      lon: Number(pos.lon.toFixed(4)),
      heading: Number(pos.heading.toFixed(1)),
      speedKts: v.speedKts,
      grossTonnage: v.gt,
      lengthM: v.lengthM,
      beamM: v.beamM,
      draftM: v.draftM,
      builtYear: v.built,
      ageYears: v.ageYears,
      laneName: v.laneName,
      origin: v.originPort.name,
      destination: v.destPort.name,
      progressPct: Math.round(progress * 100),
      etaHours,
      status: v.isNavy ? 'Active Patrol / Underway' : 'Underway Using Engine',
      updatedAt: now,
    };
  });
}
