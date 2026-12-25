const CENTER = { lat: 13.807364, lon: 100.7250354 };
const RADIUS = 5000;
const PAGE_SIZE = 16;
const GROUPS = window.ProspectCategories.categories.map(({ id, label, color }) => [id, label, color]);
const GROUP_MAP = window.ProspectCategories.byId;
const GRADE_MAP = {
  A: { stars: '★★★', color: '#08745f', label: 'โอกาสตรง · ร้านอาหาร/ค้าปลีกอาหาร' },
  B: { stars: '★★', color: '#c77c25', label: 'สถาบัน/ที่พัก · ตรวจฝ่ายจัดซื้อ' },
  C: { stars: '★', color: '#647785', label: 'ธุรกิจทั่วไป · คัดกรองเพิ่ม' },
  D: { stars: '—', color: '#a4acab', label: 'ไม่เข้าเกณฑ์เป้าหมาย A/B' }
};
const LOCAL_COLORS = { named: '#08745f', general: '#c77c25' };
const DIRECT_FOOD_AMENITIES = new Set(['restaurant', 'cafe', 'fast_food', 'food_court', 'canteen', 'bar', 'pub', 'ice_cream', 'marketplace']);
const DIRECT_FOOD_SHOPS = new Set(['supermarket', 'convenience', 'grocery', 'greengrocer', 'butcher', 'seafood', 'fishmonger', 'deli', 'bakery', 'food', 'farm', 'wholesale', 'dairy', 'frozen_food']);
const INSTITUTION_AMENITIES = new Set(['school', 'kindergarten', 'college', 'university', 'hospital', 'clinic', 'doctors', 'nursing_home']);
const LODGING_TYPES = new Set(['hotel', 'guest_house', 'motel', 'hostel']);
let records = [];
let areaMap;
let markerLayer;
let radiusArea;
let mapTileLayer;
let mapReady = Promise.resolve();

function groupOf(tags) {
  return window.ProspectCategories.classify(tags);
}

function distanceMeters(lat, lon) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(lat - CENTER.lat);
  const dLon = radians(lon - CENTER.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(CENTER.lat)) * Math.cos(radians(lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function displayName(record) {
  const tags = record.tags;
  const named = [tags['name:th'], tags.name, tags['name:en'], tags.official_name, tags.loc_name, tags.alt_name, tags.short_name, tags.brand, tags.operator]
    .find((value) => typeof value === 'string' && value.trim());
  return named || `ไม่ระบุชื่อกิจการ · ${detailType(tags)}`;
}

function alternativeNames(record) {
  const tags = record.tags;
  const primary = displayName(record).normalize('NFKC').toLocaleLowerCase('th');
  const fields = [
    ['ชื่อในแผนที่', tags.name],
    ['อังกฤษ', tags['name:en']],
    ['ทางการ', tags.official_name],
    ['ชื่ออื่น', tags.alt_name],
    ['ท้องถิ่น', tags.loc_name],
    ['ชื่อย่อ', tags.short_name],
    ['ชื่อเดิม', tags.old_name],
    ['แบรนด์', tags.brand],
    ['ผู้ดำเนินการ', tags.operator]
  ];
  const seen = new Set([primary]);
  return fields.filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([label, value]) => [label, value.trim()])
    .filter(([, value]) => {
      const normalized = value.normalize('NFKC').toLocaleLowerCase('th');
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    })
    .map(([label, value]) => `${label}: ${value}`);
}

function prospectGrade(tags, name, sourceType = '') {
  const segment = window.ProspectCategories.localSegment(tags);
  if (segment.id === 'excluded') return { grade: 'D', stars: GRADE_MAP.D.stars, color: GRADE_MAP.D.color, reason: segment.reason };
  if (segment.id === 'area') return { grade: 'D', stars: GRADE_MAP.D.stars, color: GRADE_MAP.D.color, reason: segment.reason };
  const hasRealName = Boolean(tags.name || tags['name:th'] || tags.brand || tags.operator || (sourceType === 'BMA school' && name));
  if (!hasRealName) return { grade: 'C', stars: GRADE_MAP.C.stars, color: GRADE_MAP.C.color, reason: 'ร้าน Local ทั่วไป · ไม่มีชื่อชัดเจนในแผนที่ · ตรวจหน้างานก่อนเสนอขาย' };
  if (DIRECT_FOOD_AMENITIES.has(tags.amenity) || DIRECT_FOOD_SHOPS.has(tags.shop) || tags.craft === 'food' || tags.industrial === 'food') {
    return { grade: 'A', stars: GRADE_MAP.A.stars, color: GRADE_MAP.A.color, reason: 'ร้านอาหาร/ค้าปลีกอาหาร · เสนอวัตถุดิบสด · ตรวจครัว ผู้ซื้อ รอบสั่ง และซัพพลายเออร์' };
  }
  if (sourceType === 'BMA school' || INSTITUTION_AMENITIES.has(tags.amenity) || tags.healthcare || LODGING_TYPES.has(tags.tourism) || LODGING_TYPES.has(tags.building)) {
    return { grade: 'B', stars: GRADE_MAP.B.stars, color: GRADE_MAP.B.color, reason: 'สถาบัน/สุขภาพ/ที่พัก · อาจจัดซื้อเป็นรอบ · หาแผนกจัดซื้อหรือผู้ดูแลครัว' };
  }
  if (tags.government || tags.office || ['townhall', 'post_office', 'courthouse', 'public_building'].includes(tags.amenity)) {
    return { grade: 'C', stars: GRADE_MAP.C.stars, color: GRADE_MAP.C.color, reason: 'หน่วยงาน/สำนักงาน · ตรวจว่ามีโรงอาหาร/สวัสดิการและผู้จัดซื้อก่อนนัด' };
  }
  if (tags.shop || tags.industrial || ['retail', 'commercial'].includes(tags.landuse) || ['retail', 'commercial', 'warehouse'].includes(tags.building)) {
    return { grade: 'C', stars: GRADE_MAP.C.stars, color: GRADE_MAP.C.color, reason: 'ธุรกิจทั่วไป · ถามการใช้วัตถุดิบสดและผู้มีอำนาจซื้อก่อนนัด' };
  }
  return { grade: 'D', stars: GRADE_MAP.D.stars, color: GRADE_MAP.D.color, reason: 'ไม่ใช่ร้าน/องค์กรที่เข้าเกณฑ์ซื้ออาหารสดจากแท็กสาธารณะ' };
}

function normalizeName(value) {
  return value.normalize('NFKC').toLocaleLowerCase('th').replace(/[^\p{L}\p{N}]/gu, '');
}

function distanceBetween(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(a.lat - b.lat);
  const dLon = radians(a.lon - b.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function dedupeCloseNamedTargets(list) {
  const result = [];
  const sorted = [...list].sort((a, b) => Number(Boolean(b.tags.phone || b.tags['contact:phone'])) - Number(Boolean(a.tags.phone || a.tags['contact:phone'])));
  for (const record of sorted) {
    const sourceName = [record.tags['name:th'], record.tags.name, record.tags['name:en'], record.tags.official_name, record.tags.alt_name, record.tags.loc_name, record.tags.short_name, record.tags.brand, record.tags.operator].find((value) => typeof value === 'string' && value.trim());
    if (!sourceName) {
      result.push(record);
      continue;
    }
    const normalized = normalizeName(sourceName);
    const duplicate = result.find((existing) => {
      const existingName = [existing.tags['name:th'], existing.tags.name, existing.tags['name:en'], existing.tags.official_name, existing.tags.alt_name, existing.tags.loc_name, existing.tags.short_name, existing.tags.brand, existing.tags.operator].find((value) => typeof value === 'string' && value.trim());
      return existingName && normalizeName(existingName) === normalized && distanceBetween(existing, record) <= 35;
    });
    if (!duplicate) result.push(record);
  }
  return result;
}

function detailType(tags) {
  const raw = tags.shop || tags.amenity || tags.tourism || tags.office || tags.healthcare || tags.craft || tags.leisure || tags.sport || tags.building || tags.landuse || tags.public_transport || tags.industrial || 'ธุรกิจ/สถานที่';
  const labels = {
    restaurant: 'ร้านอาหาร', cafe: 'คาเฟ่', fast_food: 'อาหารจานด่วน', food_court: 'ศูนย์อาหาร', bar: 'บาร์', marketplace: 'ตลาด',
    bakery: 'เบเกอรี่', supermarket: 'ซูเปอร์มาร์เก็ต', convenience: 'ร้านสะดวกซื้อ', wholesale: 'ค้าส่ง',
    townhall: 'สำนักงานเขต', police: 'สถานีตำรวจ', post_office: 'ไปรษณีย์', school: 'โรงเรียน', kindergarten: 'อนุบาล',
    college: 'วิทยาลัย', university: 'มหาวิทยาลัย', hospital: 'โรงพยาบาล', clinic: 'คลินิก', doctors: 'แพทย์',
    dentist: 'ทันตแพทย์', pharmacy: 'ร้านยา', company: 'บริษัท', government: 'หน่วยงานรัฐ', hotel: 'โรงแรม',
    guest_house: 'เกสต์เฮาส์', apartments: 'อาคารชุด', residential: 'ที่พักอาศัย', station: 'สถานี', bma_school: 'โรงเรียน กทม.',
    fitness_centre: 'ฟิตเนส', sports_centre: 'ศูนย์กีฬา', park: 'สวนสาธารณะ', playground: 'สนามเด็กเล่น', shelter: 'ศาลาพัก', toilets: 'ห้องน้ำสาธารณะ',
    parking: 'ที่จอดรถ', fuel: 'สถานีบริการน้ำมัน', warehouse: 'คลังสินค้า'
  };
  const rawLabel = labels[raw] || raw.replaceAll('_', ' ');
  const cuisine = tags.cuisine ? ` · ${tags.cuisine.replaceAll(';', ', ')}` : '';
  return `${rawLabel}${cuisine}`;
}

function distanceLabel(meters) {
  return meters < 1000 ? `${meters} ม.` : `${(meters / 1000).toFixed(1)} กม.`;
}

function selectedGroup() {
  return document.getElementById('group-filter').value;
}

function currentRecords() {
  const selected = selectedGroup();
  return records.filter((record) => window.ProspectCategories.isLocalLead(record.tags)
    && (selected === 'all' || window.ProspectCategories.localSegment(record.tags).id === selected));
}

function populateSummary(list) {
  document.getElementById('total-count').textContent = list.length.toLocaleString('th-TH');
  document.getElementById('food-count').textContent = list.filter((record) => window.ProspectCategories.localSegment(record.tags).id === 'named').length.toLocaleString('th-TH');
  document.getElementById('retail-count').textContent = list.filter((record) => window.ProspectCategories.localSegment(record.tags).id === 'general').length.toLocaleString('th-TH');
  document.getElementById('institution-count').textContent = list.filter((record) => record.grade === 'A').length.toLocaleString('th-TH');
  document.getElementById('stay-count').textContent = list.filter((record) => record.grade === 'B' || record.grade === 'C').length.toLocaleString('th-TH');

  const legend = document.getElementById('legend');
  legend.replaceChildren();
  const gradeRows = [
    ['named', 'มีชื่อบนแผนที่'],
    ['general', 'ร้าน Local ทั่วไป']
  ];
  for (const [segmentId, label] of gradeRows) {
    const item = document.createElement('li');
    const dot = document.createElement('i');
    dot.className = 'legend-dot';
    dot.style.backgroundColor = LOCAL_COLORS[segmentId];
    const name = document.createElement('span');
    name.textContent = label;
    const total = document.createElement('b');
    total.textContent = list.filter((record) => window.ProspectCategories.localSegment(record.tags).id === segmentId).length.toLocaleString('th-TH');
    item.append(dot, name, total);
    legend.append(item);
  }

  const rangeCounts = [[0, 1000], [1000, 2000], [2000, 3000], [3000, 5001]].map(([min, max]) => list.filter((record) => record.distanceMeters >= min && record.distanceMeters < max).length);
  const ranges = ['0–1 กม.', '1–2 กม.', '2–3 กม.', '3–5 กม.'];
  const bands = document.getElementById('distance-bands');
  bands.replaceChildren();
  ranges.forEach((label, index) => {
    const item = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = label;
    const total = document.createElement('strong');
    total.textContent = rangeCounts[index].toLocaleString('th-TH');
    item.append(text, total);
    bands.append(item);
  });

  const nearest = document.getElementById('nearest-places');
  nearest.replaceChildren();
  [...list].sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, 14).forEach((record) => {
    const item = document.createElement('li');
    const name = document.createElement('b');
    name.textContent = displayName(record);
    const distance = document.createElement('span');
    distance.textContent = distanceLabel(record.distanceMeters);
    item.append(name, distance);
    nearest.append(item);
  });
}

function drawMap(list) {
  if (!window.L) return;
  if (!areaMap) {
    areaMap = L.map('area-map', { scrollWheelZoom: false, zoomControl: false }).setView([CENTER.lat, CENTER.lon], 12);
    mapTileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
    mapReady = new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(fallback);
        resolve();
      };
      const fallback = setTimeout(finish, 12000);
      mapTileLayer.once('load', finish);
      mapTileLayer.addTo(areaMap);
    });
    markerLayer = L.layerGroup().addTo(areaMap);
    radiusArea = L.circle([CENTER.lat, CENTER.lon], { radius: RADIUS, color: '#e18844', weight: 1.2, fillColor: '#e18844', fillOpacity: .025 }).addTo(areaMap);
    L.circleMarker([CENTER.lat, CENTER.lon], { radius: 8, color: '#fff', weight: 2.4, fillColor: '#d93255', fillOpacity: 1 }).addTo(areaMap).bindTooltip('Lotus’s สุขาภิบาล 3');
    const branchIcon = L.divIcon({
      className: 'branch-map-icon',
      html: '<span class="branch-map-label"><b>LOTUS’S</b><small>สุขาภิบาล 3 · จุดศูนย์กลาง</small></span>',
      iconSize: [142, 37],
      iconAnchor: [8, 35]
    });
    L.marker([CENTER.lat, CENTER.lon], { icon: branchIcon, keyboard: false, interactive: false }).addTo(areaMap);
    L.control.scale({ imperial: false, maxWidth: 65 }).addTo(areaMap);
    areaMap.fitBounds(radiusArea.getBounds(), { padding: [14, 14] });
  }
  markerLayer.clearLayers();
  for (const record of list) {
    const localId = window.ProspectCategories.localSegment(record.tags).id;
    L.circleMarker([record.lat, record.lon], { radius: record.grade === 'A' ? 4.2 : 3.5, color: '#fff', weight: .8, fillColor: LOCAL_COLORS[localId], fillOpacity: .94 }).addTo(markerLayer);
  }
  areaMap.invalidateSize();
}

function createDirectoryPage(pageRecords, pageIndex, pageCount, allList) {
  const page = document.createElement('section');
  page.className = 'directory-page page';
  const head = document.createElement('header');
  head.className = 'directory-head';
  const titleBlock = document.createElement('div');
  const kicker = document.createElement('p');
  kicker.className = 'kicker';
  kicker.textContent = 'LOTUS B2B · FIELD DIRECTORY';
  const title = document.createElement('h2');
  title.textContent = 'Local รอบสาขา · ร้านมีชื่อและร้านทั่วไป';
  titleBlock.append(kicker, title);
  const number = document.createElement('span');
  number.className = 'directory-count';
  number.textContent = `หน้า ${String(pageIndex + 1).padStart(2, '0')} / ${String(pageCount).padStart(2, '0')}`;
  head.append(titleBlock, number);

  const context = document.createElement('div');
  context.className = 'directory-context';
  const groupNames = [...new Set(pageRecords.map((record) => window.ProspectCategories.localSegment(record.tags).label))];
  const label = document.createElement('span');
  label.textContent = groupNames.join(' · ');
  const total = document.createElement('span');
  total.textContent = `${pageRecords.length} รายการ · แสดงชื่อที่พบในข้อมูลแผนที่ให้มากที่สุด`;
  context.append(label, total);

  const list = document.createElement('div');
  list.className = 'directory-items';
  pageRecords.forEach((record, localIndex) => {
    const item = document.createElement('article');
    item.className = 'directory-item';
    const idx = document.createElement('span');
    idx.className = 'directory-number';
    idx.textContent = String(pageIndex * PAGE_SIZE + localIndex + 1).padStart(3, '0');
    const name = document.createElement('strong');
    name.className = 'directory-name';
    name.textContent = displayName(record);
    const grade = document.createElement('span');
    grade.className = `directory-grade grade-${record.grade}`;
    grade.textContent = `${record.grade} ${record.stars}`;
    const distance = document.createElement('span');
    distance.className = 'directory-distance';
    distance.textContent = distanceLabel(record.distanceMeters);
    const priority = document.createElement('span');
    priority.className = 'directory-priority';
    priority.append(grade, distance);
    name.title = [displayName(record), ...alternativeNames(record), record.priorityReason].filter(Boolean).join(' · ');
    const aliases = document.createElement('span');
    aliases.className = 'directory-alias';
    aliases.textContent = alternativeNames(record).join(' · ');
    aliases.title = aliases.textContent;
    const kind = document.createElement('span');
    kind.className = 'directory-type';
    const phone = record.tags.phone || record.tags['contact:phone'];
    const website = record.tags.website || record.tags['contact:website'] || record.tags.url;
    const schoolSize = record.tags.students ? ` · นักเรียน ${Number(record.tags.students).toLocaleString('th-TH')}` : '';
    kind.textContent = `${GROUP_MAP.get(record.group).label} · ${detailType(record.tags)}${schoolSize}`;
    const contact = document.createElement('span');
    contact.className = 'directory-phone';
    contact.textContent = phone ? `โทร ${phone}` : website ? `เว็บ ${website}` : '';
    item.append(idx, name, priority, aliases, kind, contact);
    list.append(item);
  });

  const foot = document.createElement('footer');
  foot.className = 'directory-foot';
  const source = document.createElement('span');
  source.textContent = 'ข้อมูลสาธารณะ OSM + BMA Schools (31 ก.ค. 2024) · ไม่รวมเชน/ห้าง · ชื่อและพิกัดควรตรวจหน้างาน';
  const allCount = document.createElement('span');
  allCount.textContent = `${allList.length.toLocaleString('th-TH')} จุดในตัวกรอง`;
  foot.append(source, allCount);
  page.append(head, context, list, foot);
  return page;
}

function renderDirectories() {
  const list = dedupeCloseNamedTargets(currentRecords().filter((record) => window.ProspectCategories.isLocalLead(record.tags) && record.grade !== 'D'))
    .sort((a, b) => (window.ProspectCategories.localSegment(a.tags).id === window.ProspectCategories.localSegment(b.tags).id ? 0 : window.ProspectCategories.localSegment(a.tags).id === 'named' ? -1 : 1) || (a.grade === b.grade ? 0 : a.grade === 'A' ? -1 : b.grade === 'A' ? 1 : a.grade === 'B' ? -1 : b.grade === 'B' ? 1 : 0) || GROUPS.findIndex(([id]) => id === a.group) - GROUPS.findIndex(([id]) => id === b.group) || a.distanceMeters - b.distanceMeters || displayName(a).localeCompare(displayName(b), 'th'));
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const container = document.getElementById('directories');
  container.replaceChildren();
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const pageRecords = list.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);
    container.append(createDirectoryPage(pageRecords, pageIndex, pageCount, list));
  }
  populateSummary(list);
  drawMap(list);
}

async function printMode(mode) {
  document.body.dataset.printMode = mode;
  if (mode !== 'list' && areaMap) {
    document.body.classList.add('print-map-prep');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    areaMap.invalidateSize({ pan: false });
    const zoomBefore = areaMap.getZoom();
    areaMap.fitBounds(radiusArea.getBounds(), { padding: [14, 14], animate: false });
    if (areaMap.getZoom() !== zoomBefore && mapTileLayer) {
      await Promise.race([
        new Promise((resolve) => mapTileLayer.once('load', resolve)),
        new Promise((resolve) => setTimeout(resolve, 12000))
      ]);
    } else {
      await mapReady;
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 350));
  window.print();
}

async function loadBoard() {
  const state = document.getElementById('load-state');
  try {
    const [osmResponse, schoolResponse] = await Promise.all([
      fetch('../data/prospects.json', { cache: 'no-cache' }),
      fetch('../data/bma-school-prospects.json', { cache: 'no-cache' })
    ]);
    if (!osmResponse.ok) throw new Error(`โหลดชุดข้อมูล OSM ไม่ได้ (${osmResponse.status})`);
    if (!schoolResponse.ok) throw new Error(`โหลดข้อมูลโรงเรียน กทม. ไม่ได้ (${schoolResponse.status})`);
    const [snapshot, schoolSnapshot] = await Promise.all([osmResponse.json(), schoolResponse.json()]);
    const osmRecords = (snapshot.elements || []).map((element) => {
      const tags = element.tags || {};
      const lat = Number.isFinite(element.lat) ? element.lat : element.center?.lat;
      const lon = Number.isFinite(element.lon) ? element.lon : element.center?.lon;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const name = tags.name || tags['name:th'] || tags.brand || tags.operator || '';
      const priority = prospectGrade(tags, name, tags.source_type || '');
      return { ...element, tags, lat, lon, distanceMeters: distanceMeters(lat, lon), group: groupOf(tags), ...priority, priorityReason: priority.reason, source: 'OpenStreetMap' };
    }).filter((record) => record && record.distanceMeters <= RADIUS);
    const schoolRecords = (schoolSnapshot.elements || []).map((school) => {
      const tags = {
        name: school.name,
        amenity: 'school',
        source_type: 'BMA school',
        school_type: school.schoolType || 'โรงเรียน กทม.',
        phone: school.phone || '',
        website: school.website || '',
        'addr:full': school.address || '',
        students: school.students || '',
        teachers: school.staff || '',
        classrooms: school.classrooms || ''
      };
      const lat = Number(school.lat);
      const lon = Number(school.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const priority = prospectGrade(tags, school.name, 'BMA school');
      return { type: 'bma-school', id: school.id, tags, lat, lon, distanceMeters: distanceMeters(lat, lon), group: 'education', ...priority, priorityReason: priority.reason, source: 'BMA Schools' };
    }).filter((record) => record && record.distanceMeters <= RADIUS);
    records = [...new Map([...osmRecords, ...schoolRecords].map((record) => [`${record.type}/${record.id}`, record])).values()];
    const selector = document.getElementById('group-filter');
    for (const [id, label] of [['named', 'ร้านมีชื่อบนแผนที่'], ['general', 'ร้าน Local ทั่วไป']]) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = label;
      selector.append(option);
    }
    selector.addEventListener('change', renderDirectories);
    document.getElementById('print-map').addEventListener('click', () => printMode('map'));
    document.getElementById('print-list').addEventListener('click', () => printMode('list'));
    document.getElementById('print-all').addEventListener('click', () => printMode('all'));
    window.addEventListener('afterprint', () => {
      delete document.body.dataset.printMode;
      document.body.classList.remove('print-map-prep');
      if (areaMap) areaMap.invalidateSize({ pan: false });
    });
    const fetchedAt = snapshot.fetchedAt ? new Date(snapshot.fetchedAt) : new Date();
    document.getElementById('source-date').textContent = `OSM ${fetchedAt.toLocaleDateString('th-TH', { dateStyle: 'medium' })} · BMA ${schoolSnapshot.sourceDate || 'ไม่ระบุวันที่'}`;
    renderDirectories();
    state.hidden = true;
  } catch (error) {
    state.textContent = `เปิดข้อมูลพิมพ์ไม่ได้: ${error.message}`;
  }
}

document.addEventListener('DOMContentLoaded', loadBoard);
