# Lotus B2B Prospecting · Sukhapiban 3

ระบบค้นหาร้านค้าและธุรกิจสำหรับทีมขาย B2B รอบ Lotus’s สุขาภิบาล 3 รัศมี 5 กม.

## เปิดหน้าแผนที่และรายชื่อร้าน

เปิด [Lotus B2B Prospecting](https://waranyutrkm.github.io/lotus-b2b-sukhapiban3/b2b-prospects/) ได้เลย ไม่ต้องตั้งโดเมนหรือ API key หน้านี้แสดงธุรกิจและสถานที่เป้าหมายจาก OpenStreetMap พร้อมค้นหา/กรองเป็นร้านอาหาร ร้านค้า หน่วยงานรัฐ การศึกษา สุขภาพ สำนักงาน ที่พัก คอนโด ขนส่ง และหมวดอื่น ๆ มีหมุดแผนที่ ตาราง และลิงก์นำทาง Google Maps

สำหรับพิมพ์เป็นชุด ให้เปิด [แผนที่ A3 และบัญชีรายชื่อ A4](https://waranyutrkm.github.io/lotus-b2b-sukhapiban3/print/) มีตัวเลือกพิมพ์แผนที่ A3 แนวนอนอย่างเดียว รายชื่อ A4 แนวตั้งอย่างเดียว หรือทั้งชุด (แผนที่ 1 หน้า + รายชื่อทุกหน้า) รายชื่อเรียงตามกลุ่มธุรกิจและระยะ ข้อมูลพิมพ์มาจาก OSM public snapshot ไม่รวมข้อมูล CRM ส่วนตัวใน Google Sheets

## ฐานข้อมูลและล็อกอินของทีม Sale

ข้อมูล CRM อยู่ใน [Google Sheets · Lotus B2B Sales CRM](https://docs.google.com/spreadsheets/d/1SmnjcW5sADQ_Wzi6wPFQsRvQbOwVbllpXoG6sKyExtU/edit) ผู้ใช้ต้องลงชื่อเข้าใช้ Google และได้รับสิทธิ์จากเจ้าของไฟล์ก่อน ข้อมูลลูกค้าและบันทึกงานขายไม่เก็บใน browser หรือ repo สาธารณะ

ชีตมี 987 รายการในรัศมี 5 กม. (OSM 973 รายการ และโรงเรียนจากชุดข้อมูล กทม. เพิ่มเฉพาะที่ไม่พบใน OSM อีก 14 รายการ) พร้อม Dashboard สรุปกลุ่มธุรกิจ ระยะ สถานะขาย และกิจกรรมเข้าพบ, Visit Log, ลิงก์แผนที่, source/provenance และช่อง Sale สำหรับผู้ตัดสินใจ เบอร์ติดต่อ LINE สินค้าที่สนใจ ซัพพลายเออร์ ความถี่/ปริมาณ/งบซื้อ ปัญหาลูกค้า วันติดตาม งานถัดไป checklist และบันทึกเข้าพบ ข้อมูลนักเรียน ครู และห้องเรียนระบุแหล่งและวันที่ต้นทางในชีต

คอลัมน์สถานะเข้าพบมี dropdown: ยังไม่เข้าร้าน, เข้าร้านแล้ว, พบผู้ตัดสินใจแล้ว, นัดติดตาม, ปฏิเสธ/ไม่สนใจ, ปิดร้าน/เข้าไม่ได้ คอลัมน์สมาชิก Makro และ Lotus แยกกัน โดยเลือกได้: ยังไม่ทราบ, เป็นสมาชิก, ไม่เป็นสมาชิก ส่วนสถานะขายและศักยภาพ lead มี dropdown เช่นกัน

ชีตเริ่มต้นเป็น private เฉพาะเจ้าของไฟล์ หากต้องการให้ทีมใช้ ให้ Share เฉพาะอีเมล Google ของ Sale ที่ได้รับอนุญาต และกำหนดสิทธิ์ตามงาน ห้ามเปิด Anyone with the link เพราะมีข้อมูลติดต่อและเงื่อนไขซื้อขาย

## อัปเดต snapshot OpenStreetMap

ใช้ Node.js 18 ขึ้นไป:

```sh
node scripts/update-snapshot.mjs
```

จากนั้น commit และ push `data/prospects.json` ไปยัง repo นี้ เพื่อให้ GitHub Pages deploy snapshot ใหม่ ข้อมูล OSM public นี้ไม่รวมข้อมูล CRM หรือข้อมูลโรงเรียนที่เติมใน Google Sheets

## แหล่งข้อมูลและเครดิต

ข้อมูลร้านและแผนที่ตั้งต้นใช้ OpenStreetMap contributors, © OpenStreetMap contributors, licensed under the Open Database License (ODbL). ดู [เครดิตและเงื่อนไข](https://www.openstreetmap.org/copyright). Google Maps ใช้เป็นลิงก์นำทางเท่านั้น
