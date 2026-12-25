import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const query = '[out:json][timeout:120];(nwr(around:5000,13.807364,100.7250354)[shop];nwr(around:5000,13.807364,100.7250354)[amenity];nwr(around:5000,13.807364,100.7250354)[tourism];nwr(around:5000,13.807364,100.7250354)[craft];nwr(around:5000,13.807364,100.7250354)[office];nwr(around:5000,13.807364,100.7250354)[healthcare];nwr(around:5000,13.807364,100.7250354)[leisure];nwr(around:5000,13.807364,100.7250354)[sport];nwr(around:5000,13.807364,100.7250354)[club];nwr(around:5000,13.807364,100.7250354)[emergency];);out center tags;';
const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    'User-Agent': 'LotusB2BProspecting/0.1 (local sales prospecting app)',
    Accept: 'application/json'
  },
  body: `data=${encodeURIComponent(query)}`,
  signal: AbortSignal.timeout(130000)
});
if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`);
const result = await response.json();
const snapshot = {
  source: 'OpenStreetMap contributors',
  license: 'ODbL',
  center: { lat: 13.807364, lon: 100.7250354 },
  radiusMeters: 5000,
  fetchedAt: new Date().toISOString(),
  elements: (result.elements || []).filter((element) => {
    const latitude = Number.isFinite(element.lat) ? element.lat : element.center?.lat;
    const longitude = Number.isFinite(element.lon) ? element.lon : element.center?.lon;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
    const radians = (degrees) => degrees * Math.PI / 180;
    const dLat = radians(latitude - 13.807364);
    const dLon = radians(longitude - 100.7250354);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(13.807364)) * Math.cos(radians(latitude)) * Math.sin(dLon / 2) ** 2;
    const meters = 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return meters <= 5000;
  })
};
await mkdir(path.join(root, 'data'), { recursive: true });
await writeFile(path.join(root, 'data/prospects.json'), JSON.stringify(snapshot));
console.log(`Saved ${snapshot.elements.length.toLocaleString()} OSM features to data/prospects.json`);
