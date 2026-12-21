// Shared geographic region bounding boxes so Flights, Ships & Navy, and Rail & Metros
// all filter consistently when any Region button is clicked.

export const REGION_BOUNDS = {
  'North America': { latMin: 12, latMax: 75, lonMin: -168, lonMax: -50 },
  'South America': { latMin: -58, latMax: 13, lonMin: -84, lonMax: -32 },
  'Europe': { latMin: 35, latMax: 72, lonMin: -25, lonMax: 42 },
  'Middle East': { latMin: 12, latMax: 42, lonMin: 32, lonMax: 61 },
  'Africa': { latMin: -36, latMax: 37, lonMin: -20, lonMax: 52 },
  'India': { latMin: 6, latMax: 37.5, lonMin: 68, lonMax: 97.5 },
  'South Asia': { latMin: 5, latMax: 38, lonMin: 60, lonMax: 98 },
  'East Asia': { latMin: -11, latMax: 54, lonMin: 94, lonMax: 150 },
  'Australia': { latMin: -45, latMax: -9, lonMin: 110, lonMax: 156 },
  'Oceania': { latMin: -49, latMax: 5, lonMin: 145, lonMax: 180 },
};

export function itemMatchesRegion(item, regionId) {
  if (!regionId || regionId === 'World') return true;
  // Prefer explicit region tag (e.g. rail corridors where India & South Asia are strictly separated)
  if (item.region) return item.region === regionId;

  const box = REGION_BOUNDS[regionId];
  if (!box) return true;
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;

  // For South Asia flights/vessels, exclude India box so India & South Asia stay consistent with Rail
  if (regionId === 'South Asia' && item.country === 'India') return false;
  if (regionId === 'India' && item.country && item.country !== 'India') {
    // Allow aircraft physically flying inside Indian airspace, or match country
    return lat >= box.latMin && lat <= box.latMax && lon >= box.lonMin && lon <= box.lonMax;
  }

  return lat >= box.latMin && lat <= box.latMax && lon >= box.lonMin && lon <= box.lonMax;
}
