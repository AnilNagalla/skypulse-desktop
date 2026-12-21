// Comprehensive Global Rail & Metro Network corridors + live moving trains engine.
// Covers: India (separate), South Asia, East Asia, Europe (incl. London, Italy, France, Germany, Spain),
// Middle East, Africa, North America, South America, Australia (separate), and Oceania.
import { countryFlag, stableHash } from './aviationDb.js';

export const RAIL_REGIONS = [
  'World',
  'North America',
  'South America',
  'Europe',
  'Middle East',
  'Africa',
  'India',
  'South Asia',
  'East Asia',
  'Australia',
  'Oceania',
];

export const RAIL_CORRIDORS = [
  // ===================== INDIA (Separate Category) =====================
  {
    id: 'in-delhi-mumbai', region: 'India', name: 'Delhi–Mumbai Trunk / Western DFC',
    operator: 'Indian Railways', trainName: 'Mumbai Rajdhani', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 160, cruiseKmh: 122, origin: 'New Delhi', dest: 'Mumbai Central',
    distanceKm: 1384, onTimePct: 81, avgDelayMin: 16, color: '#fb923c',
    waypoints: [[28.64, 77.22], [27.18, 77.99], [25.21, 75.86], [23.33, 75.04], [22.31, 73.18], [21.17, 72.83], [18.97, 72.82]],
  },
  {
    id: 'in-delhi-kolkata', region: 'India', name: 'Howrah–Delhi Main Line',
    operator: 'Indian Railways', trainName: 'Howrah Rajdhani', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 108, origin: 'New Delhi', dest: 'Howrah (Kolkata)',
    distanceKm: 1451, onTimePct: 78, avgDelayMin: 21, color: '#f59e0b',
    waypoints: [[28.64, 77.22], [26.45, 80.33], [25.43, 81.84], [25.28, 83.12], [24.80, 85.00], [23.79, 86.43], [22.58, 88.34]],
  },
  {
    id: 'in-delhi-chennai', region: 'India', name: 'Delhi–Chennai Grand Trunk',
    operator: 'Indian Railways', trainName: 'Tamil Nadu Express', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 102, origin: 'New Delhi', dest: 'Chennai Central',
    distanceKm: 2182, onTimePct: 77, avgDelayMin: 22, color: '#f97316',
    waypoints: [[28.64, 77.22], [27.18, 78.00], [25.44, 78.57], [23.26, 77.41], [21.15, 79.09], [16.51, 80.62], [13.08, 80.27]],
  },
  {
    id: 'in-mumbai-chennai', region: 'India', name: 'Mumbai–Chennai Southern Trunk',
    operator: 'Indian Railways', trainName: 'CSMT Chennai Express', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 96, origin: 'Mumbai CSMT', dest: 'Chennai Central',
    distanceKm: 1281, onTimePct: 76, avgDelayMin: 23, color: '#fbbf24',
    waypoints: [[18.94, 72.83], [18.53, 73.87], [17.68, 75.91], [15.14, 77.38], [13.63, 79.42], [13.08, 80.27]],
  },
  {
    id: 'in-mumbai-kolkata', region: 'India', name: 'Mumbai–Howrah Diagonal Line',
    operator: 'Indian Railways', trainName: 'Gitanjali Express', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 98, origin: 'Mumbai CSMT', dest: 'Howrah (Kolkata)',
    distanceKm: 1968, onTimePct: 74, avgDelayMin: 26, color: '#ea580c',
    waypoints: [[18.94, 72.83], [20.93, 77.75], [21.15, 79.09], [21.25, 81.63], [22.08, 82.14], [22.80, 86.20], [22.58, 88.34]],
  },
  {
    id: 'in-kolkata-chennai', region: 'India', name: 'East Coast Line (Kolkata–Chennai)',
    operator: 'Indian Railways', trainName: 'Coromandel Express', country: 'India',
    category: 'Trunk Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 100, origin: 'Howrah (Kolkata)', dest: 'Chennai Central',
    distanceKm: 1659, onTimePct: 79, avgDelayMin: 19, color: '#f59e0b',
    waypoints: [[22.58, 88.34], [20.27, 85.84], [19.31, 84.79], [17.72, 83.29], [16.51, 80.62], [13.08, 80.27]],
  },
  {
    id: 'in-howrah-guwahati-vb', region: 'India', name: 'Howrah–Guwahati Vande Bharat Sleeper',
    operator: 'Indian Railways', trainName: 'VB Sleeper 2026', country: 'India',
    category: 'Vande Bharat Sleeper', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 160, cruiseKmh: 118, origin: 'Howrah (Kolkata)', dest: 'Guwahati',
    distanceKm: 998, onTimePct: 86, avgDelayMin: 12, color: '#ffedd5',
    waypoints: [[22.58, 88.34], [24.85, 88.14], [26.72, 88.43], [26.52, 90.52], [26.18, 91.75]],
  },
  {
    id: 'in-delhi-srinagar-vb', region: 'India', name: 'Jammu–Srinagar USBRL Vande Bharat',
    operator: 'Indian Railways', trainName: 'Kashmir Vande Bharat', country: 'India',
    category: 'Vande Bharat', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 92, origin: 'New Delhi', dest: 'Srinagar',
    distanceKm: 845, onTimePct: 84, avgDelayMin: 14, color: '#38bdf8',
    waypoints: [[28.64, 77.22], [30.90, 75.86], [32.71, 74.88], [33.01, 74.93], [33.48, 75.20], [34.04, 74.83]],
  },
  {
    id: 'in-delhi-varanasi-vb', region: 'India', name: 'Delhi–Varanasi Vande Bharat',
    operator: 'Indian Railways', trainName: 'Vande Bharat 22436', country: 'India',
    category: 'Vande Bharat', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 160, cruiseKmh: 130, origin: 'New Delhi', dest: 'Varanasi Jn',
    distanceKm: 759, onTimePct: 89, avgDelayMin: 9, color: '#fb923c',
    waypoints: [[28.64, 77.22], [26.45, 80.33], [25.43, 81.84], [25.32, 82.99]],
  },
  {
    id: 'in-mumbai-ahmedabad', region: 'India', name: 'Mumbai–Ahmedabad Corridor (HSR)',
    operator: 'IR / NHSRCL', trainName: 'Vande Bharat 20901', country: 'India',
    category: 'High-Speed Corridor', gauge: '1,435 / 1,676 mm', electrified: '25 kV AC',
    maxSpeedKmh: 160, cruiseKmh: 132, origin: 'Mumbai Central', dest: 'Ahmedabad Jn',
    distanceKm: 493, onTimePct: 91, avgDelayMin: 7, color: '#f97316',
    waypoints: [[18.97, 72.82], [20.38, 72.92], [21.20, 72.84], [22.31, 73.18], [23.03, 72.60]],
  },
  {
    id: 'in-konkan', region: 'India', name: 'Konkan Coastal Railway (Mumbai–Kochi)',
    operator: 'Konkan Railway', trainName: 'Jan Shatabdi / VB', country: 'India',
    category: 'Coastal Express', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 120, cruiseKmh: 90, origin: 'Mumbai LTT', dest: 'Ernakulam (Kochi)',
    distanceKm: 1296, onTimePct: 80, avgDelayMin: 18, color: '#14b8a6',
    waypoints: [[19.07, 72.89], [16.99, 73.31], [15.27, 73.96], [12.86, 74.84], [11.25, 75.78], [9.97, 76.29]],
  },
  {
    id: 'in-blr-hyd-chn', region: 'India', name: 'South India Triangle (HYD–BLR–MAA)',
    operator: 'Indian Railways', trainName: 'Vande Bharat South', country: 'India',
    category: 'Vande Bharat', gauge: '1,676 mm (Broad)', electrified: '25 kV AC',
    maxSpeedKmh: 130, cruiseKmh: 105, origin: 'Secunderabad (Hyderabad)', dest: 'Chennai Central',
    distanceKm: 970, onTimePct: 85, avgDelayMin: 12, color: '#facc15',
    waypoints: [[17.43, 78.50], [15.82, 78.03], [14.68, 77.60], [12.98, 77.57], [12.92, 79.13], [13.08, 80.27]],
  },
  // India Metro Systems
  {
    id: 'in-delhi-metro', region: 'India', name: 'Delhi Metro (Yellow / Blue / Violet)',
    operator: 'DMRC', trainName: 'Delhi Metro Rapid', country: 'India',
    category: 'Metro Rail', gauge: '1,435 / 1,676 mm', electrified: '25 kV AC',
    maxSpeedKmh: 95, cruiseKmh: 48, origin: 'Samaypur Badli', dest: 'Millennium City (Gurugram)',
    distanceKm: 49, onTimePct: 96, avgDelayMin: 2, color: '#facc15',
    waypoints: [[28.74, 77.14], [28.64, 77.22], [28.55, 77.21], [28.46, 77.07]],
  },
  {
    id: 'in-mumbai-metro', region: 'India', name: 'Mumbai Suburban & Metro Network',
    operator: 'MMRDA / WR / CR', trainName: 'Mumbai Metro Line 3', country: 'India',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 90, cruiseKmh: 46, origin: 'Aarey / Andheri', dest: 'Cuffe Parade',
    distanceKm: 34, onTimePct: 93, avgDelayMin: 4, color: '#2dd4bf',
    waypoints: [[19.14, 72.88], [19.06, 72.85], [18.99, 72.83], [18.91, 72.82]],
  },
  {
    id: 'in-blr-metro', region: 'India', name: 'Bengaluru Namma Metro (Purple / Green)',
    operator: 'BMRCL', trainName: 'Namma Metro', country: 'India',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 85, cruiseKmh: 42, origin: 'Challaghatta', dest: 'Whitefield',
    distanceKm: 43, onTimePct: 95, avgDelayMin: 2, color: '#c084fc',
    waypoints: [[12.90, 77.46], [12.97, 77.59], [12.99, 77.66], [12.99, 77.75]],
  },
  {
    id: 'in-hyd-metro', region: 'India', name: 'Hyderabad Metro (Red / Blue Lines)',
    operator: 'HMRL', trainName: 'Hyderabad Metro', country: 'India',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 80, cruiseKmh: 42, origin: 'Miyapur', dest: 'LB Nagar',
    distanceKm: 29, onTimePct: 96, avgDelayMin: 2, color: '#fb7185',
    waypoints: [[17.49, 78.36], [17.44, 78.44], [17.39, 78.49], [17.35, 78.55]],
  },
  {
    id: 'in-kolkata-metro', region: 'India', name: 'Kolkata Metro (East–West Underwater)',
    operator: 'Indian Railways (KMRC)', trainName: 'Hooghly Underwater Metro', country: 'India',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 80, cruiseKmh: 40, origin: 'Howrah Maidan', dest: 'Salt Lake Sector V',
    distanceKm: 17, onTimePct: 94, avgDelayMin: 3, color: '#34d399',
    waypoints: [[22.58, 88.32], [22.57, 88.35], [22.58, 88.41], [22.57, 88.43]],
  },
  {
    id: 'in-chennai-metro', region: 'India', name: 'Chennai Metro (Blue / Green Lines)',
    operator: 'CMRL', trainName: 'Chennai Metro', country: 'India',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 80, cruiseKmh: 40, origin: 'Wimco Nagar', dest: 'Chennai Airport',
    distanceKm: 33, onTimePct: 96, avgDelayMin: 2, color: '#38bdf8',
    waypoints: [[13.18, 80.31], [13.08, 80.27], [13.02, 80.22], [12.98, 80.16]],
  },

  // ===================== SOUTH ASIA (excl. India) =====================
  {
    id: 'pk-ml1', region: 'South Asia', name: 'Pakistan ML-1 Main Line (Karachi–Lahore–ISB)',
    operator: 'Pakistan Railways', trainName: 'Green Line Express', country: 'Pakistan',
    category: 'Intercity Express', gauge: '1,676 mm (Broad)', electrified: 'Diesel / ML-1 Upgrade',
    maxSpeedKmh: 120, cruiseKmh: 95, origin: 'Karachi Cantt', dest: 'Margalla (Islamabad)',
    distanceKm: 1687, onTimePct: 67, avgDelayMin: 34, color: '#10b981',
    waypoints: [[24.85, 67.04], [25.38, 68.37], [27.71, 68.86], [29.39, 71.69], [30.19, 71.47], [31.56, 74.36], [32.93, 73.73], [33.62, 73.06]],
  },
  {
    id: 'pk-karachi-quetta', region: 'South Asia', name: 'Pakistan Bolan Corridor (Karachi–Quetta)',
    operator: 'Pakistan Railways', trainName: 'Bolan Mail', country: 'Pakistan',
    category: 'Intercity', gauge: '1,676 mm (Broad)', electrified: 'Diesel',
    maxSpeedKmh: 95, cruiseKmh: 72, origin: 'Karachi City', dest: 'Quetta',
    distanceKm: 855, onTimePct: 64, avgDelayMin: 41, color: '#34d399',
    waypoints: [[24.85, 67.00], [26.73, 67.78], [28.28, 68.43], [29.55, 67.88], [30.19, 66.99]],
  },
  {
    id: 'pk-lahore-orange', region: 'South Asia', name: 'Lahore Orange Line Metro',
    operator: 'PMTA', trainName: 'Orange Line Metro', country: 'Pakistan',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 80, cruiseKmh: 42, origin: 'Dera Gujran', dest: 'Ali Town',
    distanceKm: 27, onTimePct: 97, avgDelayMin: 1, color: '#fb923c',
    waypoints: [[31.58, 74.41], [31.57, 74.32], [31.51, 74.28], [31.46, 74.24]],
  },
  {
    id: 'bd-dhaka-mrt', region: 'South Asia', name: 'Dhaka–Chattogram & MRT Line 6',
    operator: 'Bangladesh Railway / DMTCL', trainName: 'Subarna Express / MRT-6', country: 'Bangladesh',
    category: 'Intercity / Metro', gauge: '1,676 / 1,000 mm', electrified: '25 kV AC / Diesel',
    maxSpeedKmh: 100, cruiseKmh: 76, origin: 'Dhaka Kamalapur', dest: 'Chattogram',
    distanceKm: 321, onTimePct: 75, avgDelayMin: 20, color: '#2dd4bf',
    waypoints: [[23.73, 90.42], [23.46, 91.18], [22.90, 91.45], [22.34, 91.83]],
  },
  {
    id: 'lk-coastal', region: 'South Asia', name: 'Sri Lanka Main / Coastal Line',
    operator: 'Sri Lanka Railways', trainName: 'Podi Menike', country: 'Sri Lanka',
    category: 'Intercity', gauge: '1,676 mm (Broad)', electrified: 'Diesel',
    maxSpeedKmh: 85, cruiseKmh: 62, origin: 'Colombo Fort', dest: 'Kandy / Badulla',
    distanceKm: 292, onTimePct: 74, avgDelayMin: 18, color: '#60a5fa',
    waypoints: [[6.93, 79.85], [7.29, 80.63], [6.99, 81.05]],
  },

  // ===================== EUROPE (incl. London, Italy & Metros) =====================
  {
    id: 'uk-london-tube', region: 'Europe', name: 'London Underground (Tube — Elizabeth / Piccadilly / Central)',
    operator: 'Transport for London (TfL)', trainName: 'TfL Elizabeth / Tube', country: 'United Kingdom',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '630 V DC / 25 kV AC',
    maxSpeedKmh: 100, cruiseKmh: 52, origin: 'Heathrow Terminal 5', dest: 'Stratford / Abbey Wood',
    distanceKm: 48, onTimePct: 91, avgDelayMin: 5, color: '#9333ea',
    waypoints: [[51.47, -0.49], [51.51, -0.18], [51.51, -0.12], [51.52, -0.07], [51.54, 0.00], [51.49, 0.12]],
  },
  {
    id: 'uk-ecml', region: 'Europe', name: 'East Coast Main Line (London–Edinburgh)',
    operator: 'LNER', trainName: 'Azuma LNER', country: 'United Kingdom',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 201, cruiseKmh: 175, origin: 'London King’s Cross', dest: 'Edinburgh Waverley',
    distanceKm: 632, onTimePct: 83, avgDelayMin: 11, color: '#f43f5e',
    waypoints: [[51.53, -0.12], [52.57, -0.25], [53.96, -1.09], [54.97, -1.62], [55.95, -3.19]],
  },
  {
    id: 'uk-wcml', region: 'Europe', name: 'West Coast Main Line (London–Glasgow)',
    operator: 'Avanti West Coast', trainName: 'Pendolino 390', country: 'United Kingdom',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 201, cruiseKmh: 170, origin: 'London Euston', dest: 'Glasgow Central',
    distanceKm: 645, onTimePct: 78, avgDelayMin: 15, color: '#38bdf8',
    waypoints: [[51.53, -0.13], [52.48, -1.90], [53.48, -2.23], [54.89, -2.93], [55.86, -4.26]],
  },
  {
    id: 'eu-eurostar', region: 'Europe', name: 'Eurostar Channel Tunnel (London–Paris–Brussels)',
    operator: 'Eurostar', trainName: 'Eurostar e320', country: 'United Kingdom',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 300, cruiseKmh: 245, origin: 'London St Pancras', dest: 'Paris Gare du Nord',
    distanceKm: 492, onTimePct: 86, avgDelayMin: 11, color: '#fbbf24',
    waypoints: [[51.53, -0.12], [51.09, 1.13], [50.63, 3.07], [48.88, 2.36]],
  },
  {
    id: 'it-milan-metro', region: 'Europe', name: 'Milan Metro (M1 / M2 / M3 / M4)',
    operator: 'ATM Milano', trainName: 'Milan Metro M4', country: 'Italy',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 / 1,500 V DC',
    maxSpeedKmh: 90, cruiseKmh: 46, origin: 'Linate Airport', dest: 'San Cristoforo / Rho',
    distanceKm: 28, onTimePct: 95, avgDelayMin: 2, color: '#f43f5e',
    waypoints: [[45.46, 9.28], [45.46, 9.20], [45.47, 9.18], [45.48, 9.12]],
  },
  {
    id: 'it-rome-metro', region: 'Europe', name: 'Rome Metro (Lines A / B / C)',
    operator: 'ATAC Roma', trainName: 'Roma Metro A/B', country: 'Italy',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '1,500 V DC',
    maxSpeedKmh: 90, cruiseKmh: 44, origin: 'Battistini', dest: 'Anagnina',
    distanceKm: 22, onTimePct: 87, avgDelayMin: 6, color: '#fb923c',
    waypoints: [[41.91, 12.42], [41.90, 12.47], [41.90, 12.50], [41.84, 12.59]],
  },
  {
    id: 'it-frecciarossa', region: 'Europe', name: 'Italy HSR (Turin–Milan–Rome–Naples)',
    operator: 'Trenitalia / Italo', trainName: 'Frecciarossa 1000', country: 'Italy',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 300, cruiseKmh: 262, origin: 'Milano Centrale', dest: 'Napoli Centrale',
    distanceKm: 775, onTimePct: 87, avgDelayMin: 9, color: '#ef4444',
    waypoints: [[45.07, 7.68], [45.49, 9.20], [44.50, 11.34], [43.77, 11.25], [41.90, 12.50], [40.85, 14.27]],
  },
  {
    id: 'fr-paris-metro', region: 'Europe', name: 'Paris Métro & RER (A / B / Grand Paris)',
    operator: 'RATP / SNCF', trainName: 'Paris Métro / RER', country: 'France',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC / 25 kV AC',
    maxSpeedKmh: 120, cruiseKmh: 52, origin: 'CDG Airport', dest: 'La Défense / Massy',
    distanceKm: 39, onTimePct: 89, avgDelayMin: 5, color: '#60a5fa',
    waypoints: [[49.00, 2.57], [48.88, 2.36], [48.86, 2.34], [48.89, 2.24]],
  },
  {
    id: 'fr-tgv-med', region: 'Europe', name: 'TGV Sud-Est (Paris–Lyon–Marseille)',
    operator: 'SNCF', trainName: 'TGV INOUI 6101', country: 'France',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 320, cruiseKmh: 268, origin: 'Paris Gare de Lyon', dest: 'Marseille St-Charles',
    distanceKm: 775, onTimePct: 86, avgDelayMin: 10, color: '#38bdf8',
    waypoints: [[48.84, 2.37], [47.32, 5.04], [45.76, 4.86], [43.92, 4.80], [43.30, 5.38]],
  },
  {
    id: 'de-berlin-ubahn', region: 'Europe', name: 'Berlin U-Bahn / S-Bahn Rapid Transit',
    operator: 'BVG / S-Bahn Berlin', trainName: 'Berlin U-Bahn', country: 'Germany',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 80, cruiseKmh: 45, origin: 'Spandau', dest: 'BER Airport',
    distanceKm: 36, onTimePct: 90, avgDelayMin: 5, color: '#facc15',
    waypoints: [[52.53, 13.20], [52.52, 13.38], [52.52, 13.41], [52.36, 13.51]],
  },
  {
    id: 'de-ice-spine', region: 'Europe', name: 'ICE Paris–Frankfurt–Berlin–Munich',
    operator: 'Deutsche Bahn (DB)', trainName: 'ICE 4 Sprinter', country: 'Germany',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '15 kV AC',
    maxSpeedKmh: 300, cruiseKmh: 235, origin: 'Paris Est', dest: 'Berlin Hbf',
    distanceKm: 1060, onTimePct: 71, avgDelayMin: 21, color: '#38bdf8',
    waypoints: [[48.87, 2.36], [49.24, 6.99], [50.10, 8.66], [51.31, 9.45], [52.52, 13.37]],
  },
  {
    id: 'es-madrid-metro', region: 'Europe', name: 'Madrid Metro & Cercanías',
    operator: 'Metro de Madrid', trainName: 'Madrid Metro', country: 'Spain',
    category: 'Metro Rail', gauge: '1,445 mm', electrified: '1,500 V DC',
    maxSpeedKmh: 110, cruiseKmh: 48, origin: 'Barajas Airport', dest: 'Sol / Atocha',
    distanceKm: 24, onTimePct: 94, avgDelayMin: 3, color: '#f43f5e',
    waypoints: [[40.47, -3.57], [40.44, -3.69], [40.42, -3.70], [40.40, -3.69]],
  },
  {
    id: 'es-ave', region: 'Europe', name: 'Madrid–Barcelona–Seville AVE',
    operator: 'Renfe / Iryo', trainName: 'AVE 3102', country: 'Spain',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 310, cruiseKmh: 268, origin: 'Madrid Atocha', dest: 'Barcelona Sants',
    distanceKm: 621, onTimePct: 91, avgDelayMin: 6, color: '#a78bfa',
    waypoints: [[40.41, -3.69], [41.66, -0.91], [41.38, 2.14]],
  },
  {
    id: 'eu-ams-vienna', region: 'Europe', name: 'Amsterdam–Zurich–Vienna Nightjet / Metro',
    operator: 'NS / SBB / ÖBB', trainName: 'ÖBB Railjet / Nightjet', country: 'Austria',
    category: 'Intercity / Night', gauge: '1,435 mm (Standard)', electrified: '15 kV AC',
    maxSpeedKmh: 230, cruiseKmh: 165, origin: 'Amsterdam Centraal', dest: 'Wien Hbf',
    distanceKm: 1150, onTimePct: 84, avgDelayMin: 11, color: '#2dd4bf',
    waypoints: [[52.38, 4.90], [50.94, 6.96], [48.14, 11.56], [47.81, 13.04], [48.18, 16.38]],
  },
  {
    id: 'eu-stockholm-warsaw', region: 'Europe', name: 'Nordic & Central Metro (Stockholm–Warsaw–Prague)',
    operator: 'SL / PKP / ČD', trainName: 'EuroCity / Pendolino', country: 'Poland',
    category: 'Intercity / Metro', gauge: '1,435 mm (Standard)', electrified: '15 / 3 kV',
    maxSpeedKmh: 200, cruiseKmh: 145, origin: 'Warsaw Central', dest: 'Prague Hbf',
    distanceKm: 640, onTimePct: 82, avgDelayMin: 12, color: '#7dd3fc',
    waypoints: [[52.23, 21.00], [50.26, 19.02], [49.82, 18.27], [50.08, 14.43]],
  },

  // ===================== EAST ASIA =====================
  {
    id: 'jp-shinkansen', region: 'East Asia', name: 'Tokaido–Sanyo Shinkansen',
    operator: 'JR Central / JR West', trainName: 'Nozomi N700S', country: 'Japan',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 300, cruiseKmh: 258, origin: 'Tokyo', dest: 'Hakata (Fukuoka)',
    distanceKm: 1175, onTimePct: 98, avgDelayMin: 1, color: '#38bdf8',
    waypoints: [[35.68, 139.77], [35.17, 136.88], [34.98, 135.76], [34.73, 135.50], [34.40, 132.47], [33.59, 130.42]],
  },
  {
    id: 'jp-tokyo-metro', region: 'East Asia', name: 'Tokyo Yamanote & Metro Network',
    operator: 'JR East / Tokyo Metro', trainName: 'Yamanote Loop', country: 'Japan',
    category: 'Metro Rail', gauge: '1,067 / 1,435 mm', electrified: '1,500 V DC',
    maxSpeedKmh: 90, cruiseKmh: 48, origin: 'Shinjuku', dest: 'Tokyo / Shibuya Loop',
    distanceKm: 35, onTimePct: 99, avgDelayMin: 0, color: '#34d399',
    waypoints: [[35.69, 139.70], [35.73, 139.71], [35.71, 139.77], [35.66, 139.70], [35.69, 139.70]],
  },
  {
    id: 'cn-beijing-shanghai', region: 'East Asia', name: 'Beijing–Shanghai High-Speed Rail',
    operator: 'China Railway (CR)', trainName: 'Fuxing Hao G1', country: 'China',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 350, cruiseKmh: 305, origin: 'Beijing South', dest: 'Shanghai Hongqiao',
    distanceKm: 1318, onTimePct: 94, avgDelayMin: 4, color: '#f43f5e',
    waypoints: [[39.86, 116.38], [39.07, 117.06], [36.67, 116.89], [34.27, 117.30], [32.06, 118.80], [31.20, 121.32]],
  },
  {
    id: 'cn-beijing-guangzhou', region: 'East Asia', name: 'Beijing–Guangzhou–HK HSR',
    operator: 'China Railway (CR)', trainName: 'Fuxing G79', country: 'China',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 350, cruiseKmh: 298, origin: 'Beijing West', dest: 'Hong Kong West Kowloon',
    distanceKm: 2440, onTimePct: 92, avgDelayMin: 6, color: '#fb7185',
    waypoints: [[39.89, 116.32], [38.04, 114.51], [34.75, 113.62], [30.61, 114.42], [28.15, 113.06], [23.00, 113.27], [22.30, 114.16]],
  },
  {
    id: 'kr-ktx', region: 'East Asia', name: 'Gyeongbu High-Speed Line (KTX) & Seoul Metro',
    operator: 'KORAIL', trainName: 'KTX-Sancheon', country: 'South Korea',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 305, cruiseKmh: 252, origin: 'Seoul', dest: 'Busan',
    distanceKm: 417, onTimePct: 96, avgDelayMin: 2, color: '#60a5fa',
    waypoints: [[37.55, 126.97], [36.33, 127.43], [35.88, 128.63], [35.11, 129.04]],
  },
  {
    id: 'sg-mrt', region: 'East Asia', name: 'Singapore MRT (North–South / East–West)',
    operator: 'SMRT / SBS Transit', trainName: 'Singapore MRT', country: 'Singapore',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 90, cruiseKmh: 50, origin: 'Changi Airport', dest: 'Tuas Link',
    distanceKm: 57, onTimePct: 98, avgDelayMin: 1, color: '#10b981',
    waypoints: [[1.36, 103.99], [1.31, 103.89], [1.29, 103.85], [1.34, 103.64]],
  },

  // ===================== MIDDLE EAST & AFRICA =====================
  {
    id: 'sa-haramain', region: 'Middle East', name: 'Haramain High-Speed Railway',
    operator: 'SAR', trainName: 'Haramain Talgo 350', country: 'Saudi Arabia',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 300, cruiseKmh: 268, origin: 'Makkah', dest: 'Madinah',
    distanceKm: 450, onTimePct: 95, avgDelayMin: 4, color: '#10b981',
    waypoints: [[21.42, 39.78], [21.52, 39.22], [22.45, 39.11], [24.40, 39.65]],
  },
  {
    id: 'ae-dubai-metro', region: 'Middle East', name: 'Dubai Metro Red Line & Etihad Rail',
    operator: 'RTA / Etihad Rail', trainName: 'Dubai Metro Red', country: 'United Arab Emirates',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 110, cruiseKmh: 58, origin: 'Centrepoint (DXB)', dest: 'Expo 2020 / Jebel Ali',
    distanceKm: 52, onTimePct: 99, avgDelayMin: 0, color: '#f43f5e',
    waypoints: [[25.24, 55.39], [25.20, 55.27], [25.08, 55.14], [24.96, 55.15]],
  },
  {
    id: 'qa-doha-metro', region: 'Middle East', name: 'Doha Metro (Red / Gold / Green)',
    operator: 'Qatar Rail', trainName: 'Doha Metro', country: 'Qatar',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '750 V DC',
    maxSpeedKmh: 100, cruiseKmh: 54, origin: 'Lusail', dest: 'Hamad Int’l Airport',
    distanceKm: 40, onTimePct: 98, avgDelayMin: 1, color: '#c084fc',
    waypoints: [[25.42, 51.49], [25.29, 51.53], [25.26, 51.61]],
  },
  {
    id: 'ma-alboraq', region: 'Africa', name: 'Al Boraq High-Speed Line',
    operator: 'ONCF', trainName: 'Al Boraq 1204', country: 'Morocco',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 320, cruiseKmh: 274, origin: 'Tangier', dest: 'Casablanca',
    distanceKm: 323, onTimePct: 93, avgDelayMin: 5, color: '#f59e0b',
    waypoints: [[35.77, -5.79], [34.26, -6.58], [34.01, -6.84], [33.59, -7.61]],
  },
  {
    id: 'eg-cairo-metro', region: 'Africa', name: 'Cairo Metro & Alexandria Corridor',
    operator: 'Egyptian National Railways', trainName: 'Talgo Cairo–Alex', country: 'Egypt',
    category: 'Intercity / Metro', gauge: '1,435 mm (Standard)', electrified: '1,500 V DC / Diesel',
    maxSpeedKmh: 160, cruiseKmh: 112, origin: 'Cairo Ramses', dest: 'Alexandria',
    distanceKm: 208, onTimePct: 79, avgDelayMin: 15, color: '#60a5fa',
    waypoints: [[30.06, 31.25], [30.79, 31.00], [31.19, 29.91]],
  },
  {
    id: 'za-gautrain', region: 'Africa', name: 'Gautrain Rapid Rail (Johannesburg–Pretoria)',
    operator: 'Bombela / Gautrain', trainName: 'Gautrain Rapid', country: 'South Africa',
    category: 'Rapid Rail / Metro', gauge: '1,435 mm (Standard)', electrified: '25 kV AC',
    maxSpeedKmh: 160, cruiseKmh: 120, origin: 'Johannesburg Park', dest: 'Pretoria Hatfield',
    distanceKm: 80, onTimePct: 97, avgDelayMin: 2, color: '#fbbf24',
    waypoints: [[-26.20, 28.04], [-26.10, 28.05], [-25.99, 28.13], [-25.75, 28.23]],
  },

  // ===================== NORTH AMERICA =====================
  {
    id: 'us-nec-acela', region: 'North America', name: 'Northeast Corridor (Acela)',
    operator: 'Amtrak', trainName: 'Acela 2154', country: 'United States',
    category: 'High-Speed Rail', gauge: '1,435 mm (Standard)', electrified: '25/12 kV AC',
    maxSpeedKmh: 240, cruiseKmh: 148, origin: 'Washington Union', dest: 'Boston South',
    distanceKm: 735, onTimePct: 82, avgDelayMin: 12, color: '#38bdf8',
    waypoints: [[38.90, -77.01], [39.31, -76.62], [39.95, -75.18], [40.75, -73.99], [41.30, -72.93], [42.35, -71.06]],
  },
  {
    id: 'us-nyc-subway', region: 'North America', name: 'NYC Subway & LIRR Rapid Transit',
    operator: 'MTA New York', trainName: 'NYC Express A/1/7', country: 'United States',
    category: 'Metro Rail', gauge: '1,435 mm (Standard)', electrified: '600 V DC',
    maxSpeedKmh: 88, cruiseKmh: 44, origin: 'Inwood–207 St', dest: 'Far Rockaway / JFK',
    distanceKm: 52, onTimePct: 84, avgDelayMin: 7, color: '#60a5fa',
    waypoints: [[40.86, -73.92], [40.75, -73.99], [40.71, -74.01], [40.64, -73.78]],
  },
  {
    id: 'us-zephyr', region: 'North America', name: 'California Zephyr Transcontinental',
    operator: 'Amtrak / BNSF', trainName: 'California Zephyr #5', country: 'United States',
    category: 'Transcontinental', gauge: '1,435 mm (Standard)', electrified: 'Diesel',
    maxSpeedKmh: 127, cruiseKmh: 92, origin: 'Chicago Union', dest: 'Emeryville (SF Bay)',
    distanceKm: 3924, onTimePct: 68, avgDelayMin: 29, color: '#fb923c',
    waypoints: [[41.88, -87.64], [41.26, -95.93], [39.75, -105.00], [40.76, -111.91], [39.53, -119.81], [37.84, -122.29]],
  },
  {
    id: 'us-coast-starlight', region: 'North America', name: 'West Coast Corridor (Seattle–LA)',
    operator: 'Amtrak / UP', trainName: 'Coast Starlight #11', country: 'United States',
    category: 'Intercity', gauge: '1,435 mm (Standard)', electrified: 'Diesel',
    maxSpeedKmh: 127, cruiseKmh: 88, origin: 'Seattle King St', dest: 'Los Angeles Union',
    distanceKm: 2216, onTimePct: 71, avgDelayMin: 24, color: '#2dd4bf',
    waypoints: [[47.60, -122.33], [45.53, -122.68], [40.58, -122.39], [37.80, -122.27], [34.41, -119.69], [34.06, -118.24]],
  },
  {
    id: 'ca-via-corridor', region: 'North America', name: 'Canadian Corridor (Toronto–Montreal)',
    operator: 'VIA Rail', trainName: 'Corridor #62', country: 'Canada',
    category: 'Intercity', gauge: '1,435 mm (Standard)', electrified: 'Diesel',
    maxSpeedKmh: 160, cruiseKmh: 118, origin: 'Toronto Union', dest: 'Montreal Central',
    distanceKm: 540, onTimePct: 74, avgDelayMin: 19, color: '#f43f5e',
    waypoints: [[43.65, -79.38], [44.23, -76.48], [45.42, -75.65], [45.50, -73.57]],
  },

  // ===================== SOUTH AMERICA =====================
  {
    id: 'br-efvm', region: 'South America', name: 'Vitória–Minas Freight & Passenger',
    operator: 'Vale / EFVM', trainName: 'EFVM Express', country: 'Brazil',
    category: 'Freight / Intercity', gauge: '1,000 mm (Meter)', electrified: 'Diesel',
    maxSpeedKmh: 90, cruiseKmh: 68, origin: 'Belo Horizonte', dest: 'Vitória',
    distanceKm: 905, onTimePct: 88, avgDelayMin: 10, color: '#2dd4bf',
    waypoints: [[-19.92, -43.94], [-19.47, -42.54], [-18.85, -41.95], [-20.32, -40.34]],
  },
  {
    id: 'br-sp-metro', region: 'South America', name: 'São Paulo Metro (Lines 1–5)',
    operator: 'Metrô SP', trainName: 'São Paulo Metro', country: 'Brazil',
    category: 'Metro Rail', gauge: '1,600 / 1,435 mm', electrified: '750 / 1,500 V DC',
    maxSpeedKmh: 90, cruiseKmh: 48, origin: 'Tucuruvi', dest: 'Jabaquara',
    distanceKm: 21, onTimePct: 93, avgDelayMin: 3, color: '#38bdf8',
    waypoints: [[-23.48, -46.60], [-23.54, -46.63], [-23.60, -46.64], [-23.64, -46.64]],
  },
  {
    id: 'ar-subte', region: 'South America', name: 'Buenos Aires Subte & Intercity',
    operator: 'Trenes Argentinos', trainName: 'Subte / Rosario Express', country: 'Argentina',
    category: 'Metro / Intercity', gauge: '1,676 / 1,435 mm', electrified: '1,500 V DC / Diesel',
    maxSpeedKmh: 120, cruiseKmh: 84, origin: 'Buenos Aires Retiro', dest: 'Rosario Norte',
    distanceKm: 314, onTimePct: 79, avgDelayMin: 16, color: '#7dd3fc',
    waypoints: [[-34.59, -58.37], [-34.10, -59.02], [-32.94, -60.65]],
  },

  // ===================== AUSTRALIA (Separate Continent) =====================
  {
    id: 'au-indian-pacific', region: 'Australia', name: 'Indian Pacific Transcontinental',
    operator: 'Journey Beyond', trainName: 'Indian Pacific', country: 'Australia',
    category: 'Transcontinental', gauge: '1,435 mm (Standard)', electrified: 'Diesel',
    maxSpeedKmh: 115, cruiseKmh: 82, origin: 'Sydney Central', dest: 'East Perth',
    distanceKm: 4352, onTimePct: 84, avgDelayMin: 14, color: '#fbbf24',
    waypoints: [[-33.88, 151.21], [-31.96, 141.47], [-34.92, 138.59], [-30.75, 121.47], [-31.95, 115.88]],
  },
  {
    id: 'au-the-ghan', region: 'Australia', name: 'The Ghan (Adelaide–Alice Springs–Darwin)',
    operator: 'Journey Beyond', trainName: 'The Ghan', country: 'Australia',
    category: 'Transcontinental', gauge: '1,435 mm (Standard)', electrified: 'Diesel',
    maxSpeedKmh: 115, cruiseKmh: 84, origin: 'Adelaide Parklands', dest: 'Darwin',
    distanceKm: 2979, onTimePct: 86, avgDelayMin: 12, color: '#f59e0b',
    waypoints: [[-34.94, 138.59], [-29.01, 134.75], [-23.70, 133.88], [-19.65, 134.19], [-12.46, 130.84]],
  },
  {
    id: 'au-sydney-metro', region: 'Australia', name: 'Sydney Metro & East Coast XPT',
    operator: 'Sydney Metro / NSW TrainLink', trainName: 'Sydney Metro M1', country: 'Australia',
    category: 'Metro / Intercity', gauge: '1,435 mm (Standard)', electrified: '1,500 V DC / Diesel',
    maxSpeedKmh: 160, cruiseKmh: 96, origin: 'Sydney Central', dest: 'Brisbane / Melbourne',
    distanceKm: 878, onTimePct: 81, avgDelayMin: 13, color: '#34d399',
    waypoints: [[-33.88, 151.21], [-35.28, 149.13], [-36.12, 146.88], [-37.82, 144.95]],
  },

  // ===================== OCEANIA =====================
  {
    id: 'nz-tranzalpine', region: 'Oceania', name: 'TranzAlpine & KiwiRail South Island',
    operator: 'KiwiRail', trainName: 'TranzAlpine', country: 'New Zealand',
    category: 'Intercity Scenic', gauge: '1,067 mm (Cape)', electrified: 'Diesel',
    maxSpeedKmh: 100, cruiseKmh: 62, origin: 'Christchurch', dest: 'Greymouth',
    distanceKm: 223, onTimePct: 91, avgDelayMin: 6, color: '#2dd4bf',
    waypoints: [[-43.54, 172.61], [-43.30, 171.75], [-42.94, 171.56], [-42.45, 171.21]],
  },
  {
    id: 'nz-auckland-rail', region: 'Oceania', name: 'Auckland Metro & Northern Explorer',
    operator: 'Auckland Transport / KiwiRail', trainName: 'Auckland Metro CRL', country: 'New Zealand',
    category: 'Metro / Intercity', gauge: '1,067 mm (Cape)', electrified: '25 kV AC',
    maxSpeedKmh: 110, cruiseKmh: 68, origin: 'Auckland Britomart', dest: 'Hamilton / Wellington',
    distanceKm: 648, onTimePct: 89, avgDelayMin: 8, color: '#14b8a6',
    waypoints: [[-36.84, 174.77], [-37.79, 175.27], [-39.42, 175.40], [-41.28, 174.78]],
  },
];

function lerpRail(waypoints, t) {
  const segCount = waypoints.length - 1;
  const scaled = Math.max(0, Math.min(segCount - 1e-6, t * segCount));
  const idx = Math.floor(scaled);
  const localT = scaled - idx;
  const [lat1, lon1] = waypoints[idx];
  const [lat2, lon2] = waypoints[idx + 1];
  const lat = lat1 + (lat2 - lat1) * localT;
  const lon = lon1 + (lon2 - lon1) * localT;
  const heading = ((Math.atan2((lon2 - lon1) * Math.cos((lat * Math.PI) / 180), lat2 - lat1) * 180) / Math.PI + 360) % 360;
  return { lat, lon, heading };
}

function fmtClock(ms) {
  return new Date(ms).toISOString().slice(11, 16) + ' UTC';
}

function buildActiveTrains() {
  const trains = [];
  const baseTs = Date.now();
  RAIL_CORRIDORS.forEach((c) => {
    [false, true].forEach((reverse, dirIdx) => {
      const id = `${c.id}-${dirIdx === 0 ? 'fwd' : 'rev'}`;
      const h = stableHash(id);
      const pts = reverse ? [...c.waypoints].reverse() : c.waypoints;
      const durationMs = Math.max(25 * 60_000, (c.distanceKm / c.cruiseKmh) * 3600_000);
      const offset = ((h % 1000) / 1000) * durationMs;
      trains.push({
        id,
        corridor: c,
        waypoints: pts,
        reverse,
        durationMs,
        startTs: baseTs - offset,
        trainNumber: `${c.trainName} #${100 + (h % 899)}`,
      });
    });
  });
  return trains;
}

const ACTIVE_TRAINS = buildActiveTrains();

export function getGlobalRailData() {
  const now = Date.now();
  const trains = ACTIVE_TRAINS.map((tr) => {
    const c = tr.corridor;
    const elapsed = (now - tr.startTs) % tr.durationMs;
    const progress = elapsed / tr.durationMs;
    const pos = lerpRail(tr.waypoints, progress);
    const delayMin = (stableHash(tr.id) % 100) >= c.onTimePct ? 6 + (stableHash(tr.id) % 24) : 0;

    const depActual = now - elapsed;
    const depSched = depActual - delayMin * 60_000;
    const arrSched = depSched + tr.durationMs;
    const arrEst = depActual + tr.durationMs;
    const totalMin = Math.round(tr.durationMs / 60_000);

    return {
      id: tr.id,
      kind: 'rail',
      region: c.region,
      corridorId: c.id,
      corridorName: c.name,
      trainNumber: tr.trainNumber,
      operator: c.operator,
      country: c.country,
      flag: countryFlag(c.country),
      category: c.category,
      gauge: c.gauge,
      electrified: c.electrified,
      maxSpeedKmh: c.maxSpeedKmh,
      speedKmh: c.cruiseKmh,
      speedMph: Math.round(c.cruiseKmh * 0.621371),
      lat: Number(pos.lat.toFixed(4)),
      lon: Number(pos.lon.toFixed(4)),
      heading: Number(pos.heading.toFixed(1)),
      origin: tr.reverse ? c.dest : c.origin,
      destination: tr.reverse ? c.origin : c.dest,
      distanceKm: c.distanceKm,
      progressPct: Math.round(progress * 100),
      totalTravelMin: totalMin,
      scheduledDep: fmtClock(depSched),
      actualDep: fmtClock(depActual),
      scheduledArr: fmtClock(arrSched),
      estimatedArr: fmtClock(arrEst),
      delayMinutes: delayMin,
      delayStatus: delayMin > 0 ? `Delayed (+${delayMin}m)` : 'On Time',
      onTimePct: c.onTimePct,
      avgDelayMin: c.avgDelayMin,
      color: c.color,
      updatedAt: now,
    };
  });

  return {
    regions: RAIL_REGIONS,
    corridors: RAIL_CORRIDORS,
    trains,
  };
}
