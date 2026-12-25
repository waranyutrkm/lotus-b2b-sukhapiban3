(() => {
  const categories = [
    ['food', 'ร้านอาหาร / เครื่องดื่ม', '#d47d39', 'ร้านอาหาร คาเฟ่ อาหารจานด่วน และศูนย์อาหาร'],
    ['food_retail', 'ค้าปลีกอาหาร / ของสด', '#b84e3f', 'ร้านสะดวกซื้อ ซูเปอร์มาร์เก็ต ร้านของชำ และร้านขายอาหาร'],
    ['market_wholesale', 'ตลาด / ค้าส่ง', '#9b5a3d', 'ตลาด ร้านค้าส่ง และจุดรวมร้านค้า'],
    ['specialty_retail', 'ร้านค้าปลีกเฉพาะทาง', '#a65d62', 'ร้านจักรยาน เฟอร์นิเจอร์ เครื่องใช้ไฟฟ้า และร้านเฉพาะทาง'],
    ['condo', 'คอนโด / อพาร์ตเมนต์', '#58806d', 'อาคารชุด หอพัก และอาคารพักอาศัยหลายยูนิต'],
    ['housing', 'หมู่บ้าน / ชุมชนที่อยู่อาศัย', '#709078', 'โครงการหมู่บ้านและพื้นที่ชุมชนพักอาศัย ใช้เป็นพื้นที่สำรวจ'],
    ['education', 'โรงเรียน / การศึกษา', '#7a5e9b', 'โรงเรียน อนุบาล วิทยาลัย และมหาวิทยาลัย'],
    ['health', 'โรงพยาบาล / คลินิก / ร้านยา', '#bd536a', 'โรงพยาบาล คลินิก ทันตแพทย์ และร้านขายยา'],
    ['office', 'สำนักงาน / บริษัท', '#397f87', 'สำนักงาน บริษัท และผู้ให้บริการธุรกิจ'],
    ['government', 'หน่วยงานรัฐ / สาธารณะ', '#314f74', 'สำนักงานเขต ตำรวจ ไปรษณีย์ และหน่วยงานราชการ'],
    ['finance', 'ธนาคาร / การเงิน', '#4e6d9b', 'ธนาคาร ATM และธุรกิจการเงิน'],
    ['logistics', 'ขนส่งสินค้า / โลจิสติกส์', '#556d7c', 'บริษัทขนส่ง พัสดุ ย้ายของ และโลจิสติกส์'],
    ['transport', 'สถานี / การเดินทาง', '#687888', 'สถานีรถ ป้ายรถ ท่าเรือ และจุดเปลี่ยนการเดินทาง'],
    ['automotive', 'รถยนต์ / ซ่อมบำรุง', '#8b5d45', 'ศูนย์รถ ร้านซ่อม อะไหล่ ยาง และล้างรถ'],
    ['fuel', 'ปั๊มน้ำมัน / พลังงาน', '#6b7c49', 'สถานีบริการน้ำมันและก๊าซ'],
    ['lodging', 'โรงแรม / ที่พักรายวัน', '#b88736', 'โรงแรม โฮสเทล และที่พักระยะสั้น'],
    ['community', 'ศาสนสถาน / ศูนย์ชุมชน', '#528d87', 'วัด มัสยิด โบสถ์ และศูนย์ชุมชน'],
    ['recreation', 'กีฬา / นันทนาการ / ท่องเที่ยว', '#4d8a9d', 'สวน สนามกีฬา ฟิตเนส และแหล่งท่องเที่ยว'],
    ['industrial', 'โรงงาน / คลังสินค้า', '#636b61', 'พื้นที่ผลิต โรงงาน และโกดัง'],
    ['commercial', 'ศูนย์การค้า / พื้นที่พาณิชย์', '#8a7047', 'ศูนย์การค้า อาคารพาณิชย์ และพื้นที่ค้าปลีก'],
    ['public_amenity', 'สิ่งอำนวยความสะดวกสาธารณะ', '#879493', 'ที่จอดรถ ห้องน้ำ ศาลารอรถ และสาธารณูปโภค'],
    ['unclassified', 'อาคารทั่วไป / ยังไม่จัดหมวด', '#9a9a92', 'แท็กยังบอกไม่ได้ว่าเป็นกิจการประเภทใด ให้ตรวจพื้นที่ก่อน']
  ].map(([id, label, color, description]) => ({ id, label, color, description }));

  const has = (value, values) => values.includes(value);
  const localBusinessCategories = new Set([
    'food', 'food_retail', 'market_wholesale', 'specialty_retail', 'education', 'health', 'office',
    'government', 'finance', 'logistics', 'automotive', 'fuel', 'lodging', 'community', 'industrial'
  ]);
  const chainPattern = /7\s*[-/]?\s*(?:11|eleven)|seven\s*eleven|เซเว่น|บิ๊ก\s*ซี|big\s*c|มินิบิ๊กซี|lotus'?s?|โลตัส|makro|แม็คโคร|tops|ท็อปส์|cj\s*more|family\s*mart|แฟมิลี่มาร์ท|starbucks|สตาร์บัคส์|cafe\s*amazon|amazon\s*cafe|คาเฟ่\s*อเมซอน|kfc|mcdonald|แมคโดนัลด์|ptt|ปตท|bangchak|บางจาก|shell|เชลล์|susco|b\s*-?\s*quik|โตโยต้า|toyota/i;
  const mallPattern = /\bmall\b|shopping\s*(?:center|centre)|ห้าง|ศูนย์การค้า/i;
  function classify(tags = {}) {
    if (tags.government || tags.office === 'government' || has(tags.amenity, ['townhall', 'police', 'fire_station', 'post_office', 'courthouse', 'public_building'])) return 'government';
    if (has(tags.amenity, ['bank', 'atm']) || tags.office === 'financial') return 'finance';
    if (has(tags.amenity, ['school', 'kindergarten', 'college', 'university']) || tags.education) return 'education';
    if (tags.healthcare || has(tags.amenity, ['hospital', 'clinic', 'doctors', 'dentist', 'pharmacy', 'nursing_home'])) return 'health';
    if (has(tags.amenity, ['restaurant', 'cafe', 'fast_food', 'food_court', 'bar', 'pub', 'ice_cream', 'canteen']) || tags.cuisine || tags.shop === 'restaurant') return 'food';
    if (has(tags.shop, ['supermarket', 'convenience', 'grocery', 'greengrocer', 'butcher', 'seafood', 'fishmonger', 'deli', 'bakery', 'food', 'farm', 'dairy', 'frozen_food'])) return 'food_retail';
    if (has(tags.amenity, ['marketplace']) || has(tags.shop, ['wholesale', 'trade'])) return 'market_wholesale';
    if (has(tags.amenity, ['fuel']) || tags.shop === 'fuel') return 'fuel';
    if (has(tags.shop, ['car', 'car_repair', 'car_parts', 'tyres', 'motorcycle']) || has(tags.amenity, ['car_wash', 'vehicle_inspection'])) return 'automotive';
    if (tags.office === 'moving_company' || tags.office === 'logistics' || tags.office === 'delivery' || tags.amenity === 'parcel_locker') return 'logistics';
    if (tags.public_transport || has(tags.amenity, ['bus_station', 'ferry_terminal']) || has(tags.railway, ['station', 'halt'])) return 'transport';
    if (has(tags.tourism, ['hotel', 'guest_house', 'motel', 'hostel']) || has(tags.building, ['hotel', 'guest_house'])) return 'lodging';
    if (has(tags.building, ['apartments', 'apartment', 'condominium', 'dormitory']) || tags.tourism === 'apartment') return 'condo';
    if (tags.landuse === 'residential' || tags.building === 'residential') return 'housing';
    if (has(tags.amenity, ['place_of_worship', 'community_centre', 'social_facility'])) return 'community';
    if (tags.leisure || tags.sport || tags.club || has(tags.tourism, ['attraction', 'museum', 'zoo', 'theme_park'])) return 'recreation';
    if (tags.industrial || tags.landuse === 'industrial' || has(tags.building, ['industrial', 'warehouse'])) return 'industrial';
    if (has(tags.shop, ['mall', 'department_store', 'shopping_centre'])) return 'commercial';
    if (tags.shop) return 'specialty_retail';
    if (tags.office) return 'office';
    if (has(tags.landuse, ['commercial', 'retail']) || has(tags.building, ['commercial', 'retail'])) return 'commercial';
    if (has(tags.amenity, ['shelter', 'toilets', 'parking', 'parking_space', 'telephone', 'drinking_water', 'fountain', 'vending_machine', 'recycling'])) return 'public_amenity';
    return 'unclassified';
  }
  function exclusionReason(tags = {}) {
    const values = [tags.brand, tags.operator, tags['name:th'], tags.name].filter(Boolean);
    const chain = values.find((value) => chainPattern.test(value));
    if (chain) return `เชน/คู่แข่ง: ${chain}`;
    if (has(tags.shop, ['mall', 'supermarket', 'department_store', 'shopping_centre']) || tags.landuse === 'retail') return 'ห้าง/ค้าปลีกขนาดใหญ่';
    if (tags.building === 'retail' && !tags.shop && !tags.amenity && !tags.office) return 'อาคารหรือพื้นที่ค้าปลีก ไม่ใช่ร้านยืนยันแล้ว';
    if (mallPattern.test(values.join(' '))) return 'ห้าง/ศูนย์การค้า';
    return '';
  }
  function isLocalLead(tags = {}) {
    return !exclusionReason(tags) && localBusinessCategories.has(classify(tags));
  }
  function localSegment(tags = {}) {
    const excluded = exclusionReason(tags);
    if (excluded) return { id: 'excluded', label: 'ตัดออก · เชน/คู่แข่ง/ห้าง', reason: excluded };
    if (!isLocalLead(tags)) return { id: 'area', label: 'พื้นที่อ้างอิง / ไม่ใช่ร้าน', reason: 'ไม่ใช่กิจการเป้าหมาย Local' };
    const named = Boolean(tags['name:th'] || tags.name || tags.brand || tags.operator);
    return named
      ? { id: 'named', label: 'ร้านมีชื่อบนแผนที่', reason: '' }
      : { id: 'general', label: 'ร้าน Local ทั่วไป', reason: 'ไม่มีชื่อกิจการชัดเจนในข้อมูลแผนที่ · ตรวจหน้างาน' };
  }
  window.ProspectCategories = {
    categories,
    classify,
    exclusionReason,
    isLocalLead,
    localSegment,
    byId: new Map(categories.map((category) => [category.id, category]))
  };
})();
