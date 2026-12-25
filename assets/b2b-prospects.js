const STORE_KEY = 'lotus-b2b-local-v2';
const DB_NAME = 'lotus-b2b-prospects';
const CENTER = { lat: 13.807364, lon: 100.7250354 };
const RADIUS_METERS = 5000;
const PAGE_SIZE = 50;
let dbPromise;
let businesses = [];
let visibleLimit = PAGE_SIZE;
let filtered = [];
let fieldMap;
let markerLayer;

const byId = (id) => document.getElementById(id);

function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('businesses')) db.createObjectStore('businesses', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('เปิด local database ไม่สำเร็จ'));
  });
  return dbPromise;
}

async function readCache() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['businesses', 'meta'], 'readonly');
    const records = tx.objectStore('businesses').getAll();
    const meta = tx.objectStore('meta').get(STORE_KEY);
    tx.oncomplete = () => resolve({ records: records.result || [], meta: meta.result || null });
    tx.onerror = () => reject(tx.error || new Error('อ่านข้อมูล local ไม่สำเร็จ'));
  });
}

async function writeCache(records, fetchedAt) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['businesses', 'meta'], 'readwrite');
    const store = tx.objectStore('businesses');
    store.clear();
    for (const record of records) store.put(record);
    tx.objectStore('meta').put({ key: STORE_KEY, fetchedAt, recordCount: records.length, source: 'OpenStreetMap' });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('บันทึกข้อมูลร้านลง local ไม่สำเร็จ'));
    tx.onabort = () => reject(tx.error || new Error('การบันทึกข้อมูลร้านถูกยกเลิก'));
  });
}

function distanceMeters(a, b) {
  const rad = (degrees) => degrees * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function normaliseElement(element, fetchedAt) {
  const tags = element.tags || {};
  const lat = Number.isFinite(element.lat) ? element.lat : element.center?.lat;
  const lon = Number.isFinite(element.lon) ? element.lon : element.center?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    key: `${element.type}/${element.id}`,
    osmType: element.type,
    osmId: element.id,
    lat,
    lon,
    distanceMeters: Math.round(distanceMeters(CENTER, { lat, lon })),
    tags,
    source: 'OpenStreetMap contributors · ODbL',
    retrievedAt: fetchedAt
  };
}

function labelFor(record) {
  const tags = record.tags;
  return tags.name || tags['name:th'] || tags.brand || tags.operator || tags.shop || tags.amenity || tags.tourism || tags.craft || `ร้านไม่มีชื่อ · ${record.osmType}/${record.osmId}`;
}

function categoryFor(record) {
  const tags = record.tags;
  if (tags.government || tags.office === 'government' || ['townhall', 'police', 'fire_station', 'post_office', 'courthouse', 'public_building'].includes(tags.amenity)) return 'government';
  if (['school', 'kindergarten', 'college', 'university', 'language_school', 'music_school'].includes(tags.amenity) || tags.education) return 'education';
  if (tags.healthcare || ['hospital', 'clinic', 'doctors', 'dentist', 'pharmacy'].includes(tags.amenity)) return 'health';
  if (['restaurant', 'cafe', 'fast_food', 'food_court', 'bar', 'pub', 'ice_cream', 'canteen'].includes(tags.amenity) || tags.cuisine) return 'food';
  if (tags.shop) return 'retail';
  if (tags.tourism || tags.building === 'hotel') return 'lodging';
  if (tags.office) return 'office';
  if (tags.industrial || tags.landuse === 'industrial') return 'industrial';
  if (['apartments', 'apartment', 'condominium', 'residential', 'dormitory', 'mixed_use'].includes(tags.building) || tags.landuse === 'residential') return 'residential';
  if (tags.public_transport || ['station', 'halt'].includes(tags.railway)) return 'transport';
  if (tags.leisure || tags.sport || tags.club) return 'community';
  if (['retail', 'commercial'].includes(tags.landuse) || ['retail', 'commercial', 'warehouse'].includes(tags.building)) return 'commercial';
  if (tags.craft) return 'craft';
  return 'services';
}

function categoryLabel(record) {
  const tags = record.tags;
  const group = {
    government: 'หน่วยงานรัฐ', education: 'การศึกษา', health: 'สุขภาพ', food: 'อาหาร/เครื่องดื่ม',
    retail: 'ค้าปลีก/ค้าส่ง', lodging: 'ที่พัก', office: 'สำนักงาน/ธุรกิจ', industrial: 'ผลิต/อุตสาหกรรม',
    residential: 'ที่พักอาศัย/คอนโด', transport: 'ขนส่ง', community: 'ชุมชน/กีฬา/นันทนาการ',
    commercial: 'พื้นที่พาณิชย์', craft: 'ช่าง/ผู้ผลิต', services: 'บริการ/อื่น ๆ'
  }[categoryFor(record)];
  const value = tags.shop || tags.amenity || tags.tourism || tags.craft || tags.office || tags.healthcare || tags.leisure || tags.sport || tags.club || tags.building || tags.landuse || tags.public_transport || tags.industrial;
  const names = {
    restaurant: 'ร้านอาหาร', cafe: 'คาเฟ่', fast_food: 'อาหารจานด่วน', food_court: 'ศูนย์อาหาร',
    bar: 'บาร์', pub: 'ผับ', ice_cream: 'ไอศกรีม', canteen: 'โรงอาหาร', marketplace: 'ตลาด',
    hotel: 'โรงแรม', guest_house: 'เกสต์เฮาส์', hostel: 'โฮสเทล', bakery: 'เบเกอรี่',
    supermarket: 'ซูเปอร์มาร์เก็ต', convenience: 'ร้านสะดวกซื้อ', restaurant_supply: 'อุปกรณ์ร้านอาหาร',
    doctors: 'คลินิก/แพทย์', dentist: 'ทันตแพทย์', pharmacy: 'ร้านยา', veterinary: 'สัตวแพทย์',
    company: 'บริษัท', government: 'หน่วยงานรัฐ', financial: 'การเงิน', insurance: 'ประกัน',
    fitness_centre: 'ฟิตเนส', sports_centre: 'ศูนย์กีฬา', pitch: 'สนามกีฬา', playground: 'สนามเด็กเล่น',
    bank: 'ธนาคาร', hospital: 'โรงพยาบาล', clinic: 'คลินิก', parking: 'ที่จอดรถ', post_office: 'ไปรษณีย์',
    bus_station: 'สถานีรถโดยสาร', ferry_terminal: 'ท่าเรือ', school: 'โรงเรียน', college: 'วิทยาลัย', university: 'มหาวิทยาลัย',
    fuel: 'สถานีบริการน้ำมัน', park: 'สวนสาธารณะ', attraction: 'แหล่งท่องเที่ยว', townhall: 'สำนักงานเขต', apartments: 'อาคารชุด',
    residential: 'ที่พักอาศัย', commercial: 'พื้นที่พาณิชย์', industrial: 'โรงงาน/อุตสาหกรรม', station: 'สถานี', kindergarten: 'อนุบาล'
  };
  const detail = value ? (names[value] || value.replaceAll('_', ' ')) : '';
  return detail && detail !== group ? `${group} · ${detail}` : group;
}

function formatDistance(meters) {
  if (meters < 1000) return `${meters} ม.`;
  return `${(meters / 1000).toFixed(1)} กม.`;
}

function status(message, error = false) {
  const node = byId('status');
  node.textContent = message;
  node.className = `status${error ? ' error' : ''}`;
}

function mapsUrl(record) {
  return `https://www.google.com/maps/dir/?api=1&destination=${record.lat},${record.lon}`;
}

function contactSummary(tags) {
  const out = [];
  if (tags.phone || tags['contact:phone']) out.push(tags.phone || tags['contact:phone']);
  if (tags.website || tags['contact:website']) out.push(tags.website || tags['contact:website']);
  return out;
}

function createBusinessCard(record, index) {
  const tags = record.tags;
  const card = document.createElement('article');
  card.className = 'place-card';
  const main = document.createElement('div');
  main.className = 'place-main';
  const number = document.createElement('span');
  number.className = 'place-number';
  number.textContent = String(index + 1).padStart(2, '0');
  const info = document.createElement('div');
  info.className = 'place-info';
  const title = document.createElement('h3');
  title.textContent = labelFor(record);
  const type = document.createElement('p');
  type.textContent = categoryLabel(record);
  info.append(title, type);
  const chips = document.createElement('div');
  chips.className = 'place-meta';
  for (const chip of [formatDistance(record.distanceMeters), tags.cuisine?.replaceAll(';', ', '), tags.opening_hours]) {
    if (!chip) continue;
    const item = document.createElement('span');
    item.className = 'meta-chip';
    item.textContent = chip;
    chips.append(item);
  }
  info.append(chips);
  for (const detail of [tags['addr:full'], [tags['addr:street'], tags['addr:housenumber'], tags['addr:suburb']].filter(Boolean).join(' '), ...contactSummary(tags)]) {
    if (!detail) continue;
    const line = document.createElement('p');
    line.textContent = detail;
    info.append(line);
  }
  main.append(number, info);
  card.append(main);
  const actions = document.createElement('div');
  actions.className = 'place-actions';
  const google = document.createElement('a');
  google.className = 'text-button google-button';
  google.href = mapsUrl(record);
  google.target = '_blank';
  google.rel = 'noopener noreferrer';
  google.textContent = 'เปิด Google Maps ↗';
  actions.append(google);
  const lead = document.createElement('button');
  lead.type = 'button';
  lead.className = 'text-button lead-button';
  lead.textContent = 'เพิ่มบันทึกขาย';
  lead.addEventListener('click', () => openLead(record));
  actions.append(lead);
  card.append(actions);
  const details = document.createElement('details');
  details.className = 'more-tags';
  const summary = document.createElement('summary');
  summary.textContent = `ดูข้อมูลต้นทางทั้งหมด (${Object.keys(tags).length} fields)`;
  const pre = document.createElement('pre');
  pre.textContent = JSON.stringify({
    osm: { type: record.osmType, id: record.osmId, latitude: record.lat, longitude: record.lon },
    tags
  }, null, 2);
  details.append(summary, pre);
  card.append(details);
  return card;
}

function addressFor(record) {
  const t = record.tags;
  return t['addr:full'] || [t['addr:housenumber'], t['addr:street'], t['addr:suburb'], t['addr:city']].filter(Boolean).join(' ');
}

function createTableRow(record, index) {
  const row = document.createElement('tr');
  const name = document.createElement('th');
  name.scope = 'row';
  name.textContent = labelFor(record);
  const type = document.createElement('td');
  type.textContent = categoryLabel(record);
  const distance = document.createElement('td');
  distance.textContent = formatDistance(record.distanceMeters);
  const phone = document.createElement('td');
  phone.textContent = record.tags.phone || record.tags['contact:phone'] || '—';
  const address = document.createElement('td');
  address.textContent = addressFor(record) || '—';
  const cuisine = document.createElement('td');
  cuisine.textContent = record.tags.cuisine?.replaceAll(';', ', ') || record.tags.brand || '—';
  const hours = document.createElement('td');
  hours.textContent = record.tags.opening_hours || '—';
  const websiteCell = document.createElement('td');
  const websiteValue = record.tags.website || record.tags['contact:website'];
  if (websiteValue) {
    try {
      const url = new URL(websiteValue.startsWith('http') ? websiteValue : `https://${websiteValue}`);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad protocol');
      const website = document.createElement('a');
      website.href = url.href;
      website.target = '_blank';
      website.rel = 'noopener noreferrer';
      website.textContent = 'เว็บไซต์ ↗';
      websiteCell.append(website);
    } catch { websiteCell.textContent = websiteValue; }
  } else websiteCell.textContent = '—';
  const mapCell = document.createElement('td');
  const map = document.createElement('a');
  map.href = mapsUrl(record);
  map.target = '_blank';
  map.rel = 'noopener noreferrer';
  map.textContent = 'เปิดแผนที่ ↗';
  mapCell.append(map);
  const noteCell = document.createElement('td');
  const note = document.createElement('button');
  note.type = 'button';
  note.className = 'table-note-button';
  note.textContent = 'บันทึกใน CRM';
  note.addEventListener('click', () => openLead(record));
  noteCell.append(note);
  row.append(name, type, distance, phone, address, cuisine, hours, websiteCell, mapCell, noteCell);
  return row;
}

function initialiseMap() {
  if (!window.L || fieldMap) return;
  fieldMap = L.map('area-map', { scrollWheelZoom: false }).setView([CENTER.lat, CENTER.lon], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(fieldMap);
  markerLayer = L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 48 });
  fieldMap.addLayer(markerLayer);
  const radius = L.circle([CENTER.lat, CENTER.lon], { radius: RADIUS_METERS, color: '#07877f', weight: 1, fillOpacity: 0.035 });
  radius.addTo(fieldMap);
  L.marker([CENTER.lat, CENTER.lon], { title: 'Lotus’s สุขาภิบาล 3' }).addTo(fieldMap).bindTooltip('Lotus’s สุขาภิบาล 3');
}

function renderMap() {
  initialiseMap();
  if (!markerLayer) return;
  markerLayer.clearLayers();
  for (const record of filtered) {
    const marker = L.marker([record.lat, record.lon], { title: labelFor(record) });
    const popup = document.createElement('div');
    popup.className = 'map-place-detail';
    const title = document.createElement('strong');
    title.textContent = labelFor(record);
    const meta = document.createElement('p');
    meta.textContent = `${categoryLabel(record)} · ${formatDistance(record.distanceMeters)}`;
    const link = document.createElement('a');
    link.href = mapsUrl(record);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'นำทางด้วย Google Maps ↗';
    popup.append(title, meta, link);
    marker.bindPopup(popup);
    markerLayer.addLayer(marker);
  }
}

function renderBusinesses() {
  const query = byId('filter-text').value.trim().toLocaleLowerCase('th');
  const selectedCategory = byId('category-filter').value;
  filtered = businesses.filter((record) => {
    const categoryOk = selectedCategory === 'all' || categoryFor(record) === selectedCategory;
    const searchable = `${labelFor(record)} ${categoryLabel(record)} ${JSON.stringify(record.tags)}`.toLocaleLowerCase('th');
    return categoryOk && (!query || searchable.includes(query));
  });
  byId('result-count').textContent = String(businesses.length);
  byId('loaded-count').textContent = `แสดง ${Math.min(visibleLimit, filtered.length).toLocaleString('th-TH')} จาก ${filtered.length.toLocaleString('th-TH')} สถานที่ที่ตรงตัวกรอง · ข้อมูลสาธารณะจาก OSM`;
  const list = byId('results');
  list.replaceChildren();
  const table = byId('table-results');
  table.replaceChildren();
  filtered.slice(0, visibleLimit).forEach((record, index) => table.append(createTableRow(record, index)));
  const tableMore = byId('table-more');
  tableMore.hidden = visibleLimit >= filtered.length;
  tableMore.textContent = `แสดงเพิ่มอีก ${Math.min(PAGE_SIZE, filtered.length - visibleLimit).toLocaleString('th-TH')} แถว`;
  renderMap();
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = businesses.length ? 'ไม่พบร้านตามคำค้นหรือตัวกรองนี้' : 'ยังไม่มีข้อมูลร้าน · กดอัปเดตข้อมูลร้านเพื่อค้นหารอบสาขา';
    list.append(empty);
    const emptyRow = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 10;
    cell.textContent = empty.textContent;
    emptyRow.append(cell);
    table.append(emptyRow);
    renderMap();
    return;
  }
  filtered.slice(0, visibleLimit).forEach((record, index) => list.append(createBusinessCard(record, index)));
  if (visibleLimit < filtered.length) {
    const more = document.createElement('button');
    more.className = 'load-more';
    more.type = 'button';
    more.textContent = `โหลดเพิ่มอีก ${Math.min(PAGE_SIZE, filtered.length - visibleLimit)} ร้าน`;
    more.addEventListener('click', () => { visibleLimit += PAGE_SIZE; renderBusinesses(); });
    list.append(more);
  }
}

function displayFetchedAt(fetchedAt, count) {
  const formatted = new Date(fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
  status(`บันทึกข้อมูล ${count.toLocaleString('th-TH')} สถานที่ในรัศมี 5 กม. · อัปเดต ${formatted}`);
}

async function loadBusinesses({ refresh = false } = {}) {
  const button = byId('search-button');
  button.disabled = true;
  button.textContent = 'กำลังดึงข้อมูล…';
  status('กำลังเรียกข้อมูลร้านทั้งหมดในรัศมี 5 กม. จาก OpenStreetMap…');
  try {
    const apiUrl = new URL('../api/b2b/osm-prospects', window.location.href);
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ radiusMeters: RADIUS_METERS })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || result.error || 'ดึงข้อมูลร้านไม่สำเร็จ');
    const fetchedAt = result.fetchedAt || new Date().toISOString();
    const records = (result.elements || []).map((element) => normaliseElement(element, fetchedAt)).filter(Boolean);
    const unique = [...new Map(records.map((record) => [record.key, record])).values()]
      .filter((record) => record.distanceMeters <= RADIUS_METERS)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
    await writeCache(unique, fetchedAt);
    businesses = unique;
    visibleLimit = PAGE_SIZE;
    renderBusinesses();
    displayFetchedAt(fetchedAt, unique.length);
  } catch (error) {
    try {
      const snapshotUrl = new URL('../data/prospects.json', window.location.href);
      const snapshotResponse = await fetch(snapshotUrl, { cache: refresh ? 'reload' : 'default' });
      if (!snapshotResponse.ok) throw error;
      const snapshot = await snapshotResponse.json();
      const fetchedAt = snapshot.fetchedAt || new Date().toISOString();
      const records = (snapshot.elements || []).map((element) => normaliseElement(element, fetchedAt)).filter(Boolean);
      businesses = [...new Map(records.map((record) => [record.key, record])).values()]
        .filter((record) => record.distanceMeters <= RADIUS_METERS)
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
      await writeCache(businesses, fetchedAt);
      visibleLimit = PAGE_SIZE;
      renderBusinesses();
      const formatted = new Date(fetchedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
      status(`แสดงข้อมูลสำรอง ${businesses.length.toLocaleString('th-TH')} สถานที่จาก OpenStreetMap · ชุดข้อมูล ${formatted}`);
      return;
    } catch {
      // Use the most recent browser-local cache below when neither live API nor the static snapshot is available.
    }
    const cache = await readCache().catch(() => ({ records: [], meta: null }));
    businesses = cache.records.filter((record) => record.distanceMeters <= RADIUS_METERS);
    renderBusinesses();
    status(cache.records.length
      ? `อัปเดตจาก OpenStreetMap ไม่สำเร็จ · แสดงข้อมูล local ล่าสุด ${cache.records.length.toLocaleString('th-TH')} ร้าน`
      : `${error.message || 'เชื่อมต่อ OpenStreetMap ไม่ได้'} · เปิดหน้านี้ผ่าน local preview server หรือเว็บที่ deploy แล้ว`, true);
  } finally {
    button.disabled = false;
    button.textContent = '↻ อัปเดตข้อมูลร้าน';
  }
}

function openLead(record) {
  byId('selected-place').textContent = `${labelFor(record)} · ${categoryLabel(record)} · ${formatDistance(record.distanceMeters)} · รหัส ${record.key}`;
  byId('lead-panel').hidden = false;
  byId('lead-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function initialise() {
  byId('results').hidden = true;
  byId('table-wrap').hidden = false;
  byId('search-button').addEventListener('click', () => loadBusinesses({ refresh: true }));
  byId('filter-text').addEventListener('input', () => { visibleLimit = PAGE_SIZE; renderBusinesses(); });
  byId('category-filter').addEventListener('change', () => { visibleLimit = PAGE_SIZE; renderBusinesses(); });
  byId('table-more').addEventListener('click', () => { visibleLimit += PAGE_SIZE; renderBusinesses(); });
  byId('export-csv').addEventListener('click', () => {
    const headers = ['ชื่อร้าน', 'ประเภท', 'ระยะทางเมตร', 'เบอร์โทร', 'เว็บไซต์', 'ที่อยู่', 'latitude', 'longitude', 'OSM type', 'OSM id', 'OSM tags'];
    const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = filtered.map((record) => [
      labelFor(record), categoryLabel(record), record.distanceMeters,
      record.tags.phone || record.tags['contact:phone'], record.tags.website || record.tags['contact:website'],
      addressFor(record), record.lat, record.lon, record.osmType, record.osmId, JSON.stringify(record.tags)
    ]);
    const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(quote).join(',')).join('\r\n')}`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'lotus-sukhapiban3-b2b-prospects.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });
  for (const button of document.querySelectorAll('.view-button')) {
    button.addEventListener('click', () => {
      const cards = button.dataset.view === 'cards';
      byId('results').hidden = !cards;
      byId('table-wrap').hidden = cards;
      document.querySelectorAll('.view-button').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
    });
  }
  byId('close-lead').addEventListener('click', () => { byId('lead-panel').hidden = true; });
  initialiseMap();

  if (window.location.protocol === 'file:') {
    status('หน้านี้เปิดด้วย file:// จึงเรียก API เพื่อดึงข้อมูลไม่ได้ · เปิดผ่าน local preview server', true);
    return;
  }
  try {
    const cache = await readCache();
    businesses = cache.records.filter((record) => record.distanceMeters <= RADIUS_METERS);
    renderBusinesses();
    if (cache.records.length && cache.meta?.fetchedAt) {
      displayFetchedAt(cache.meta.fetchedAt, cache.records.length);
      const age = Date.now() - new Date(cache.meta.fetchedAt).getTime();
      if (age < 24 * 60 * 60 * 1000) return;
    }
  } catch {
    status('กำลังเตรียม local database ก่อนดึงข้อมูล…');
  }
  await loadBusinesses();
}

initialise().catch((error) => status(`เปิด local database ไม่สำเร็จ: ${error.message}`, true));
