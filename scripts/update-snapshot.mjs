import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const center = { lat: 13.807364, lon: 100.7250354 };
const radiusMeters = 5000;
const candidateTags = [
  '[shop]', '[amenity]', '[tourism]', '[craft]', '[office]', '[healthcare]',
  '[leisure]', '[sport]', '[club]', '[emergency]', '[social_facility]',
  '[education]', '[government]', '[industrial]',
  '[public_transport~"^(station|stop_area|terminal)$"]',
  '[landuse~"^(retail|commercial|industrial)$"]',
  '[building~"^(retail|commercial|industrial|warehouse|public)$"]',
  '[building~"^(apartments|apartment|condominium|residential|dormitory|hotel|mixed_use)$"][name]',
  '[landuse=residential][name]'
];
const query = `[out:json][timeout:180];(${candidateTags.map((tag) => `nwr(around:${radiusMeters},${center.lat},${center.lon})${tag};`).join('')});out center tags;`;
const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    'User-Agent': 'LotusB2BProspecting/0.1 (local sales prospecting app)',
    Accept: 'application/json'
  },
  body: `data=${encodeURIComponent(query)}`,
  signal: AbortSignal.timeout(180000)
});
if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`);
const result = await response.json();
const snapshot = {
  source: 'OpenStreetMap contributors',
  license: 'ODbL',
  center,
  radiusMeters,
  fetchedAt: new Date().toISOString(),
  elements: [...new Map((result.elements || []).filter((element) => {
    const latitude = Number.isFinite(element.lat) ? element.lat : element.center?.lat;
    const longitude = Number.isFinite(element.lon) ? element.lon : element.center?.lon;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
    const radians = (degrees) => degrees * Math.PI / 180;
    const dLat = radians(latitude - center.lat);
    const dLon = radians(longitude - center.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(center.lat)) * Math.cos(radians(latitude)) * Math.sin(dLon / 2) ** 2;
    const meters = 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return meters <= radiusMeters;
  }).map((element) => [`${element.type}/${element.id}`, element])).values()]
};
await mkdir(path.join(root, 'data'), { recursive: true });
await writeFile(path.join(root, 'data/prospects.json'), JSON.stringify(snapshot));
console.log(`Saved ${snapshot.elements.length.toLocaleString()} OSM features to data/prospects.json`);
