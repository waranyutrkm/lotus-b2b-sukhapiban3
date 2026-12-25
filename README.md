# Lotus B2B Prospecting · Sukhapiban 3

ระบบค้นหาร้านค้าและธุรกิจสำหรับทีมขาย B2B รอบ Lotus’s สุขาภิบาล 3 รัศมี 10 กม.

## เปิดใช้งาน

หลัง GitHub Pages deploy เสร็จ เปิด `https://waranyutrkm.github.io/lotus-b2b-sukhapiban3/` หรือส่งลิงก์นี้ให้ทีมได้เลย ไม่ต้องตั้งโดเมนหรือ API key

หน้าเว็บแสดงข้อมูลสำรองจาก OpenStreetMap ที่รวมร้านและจุดธุรกิจรอบสาขา ณ วันที่สร้าง snapshot รวมทั้งสิ้น 3,150 OSM features (จุดที่มีพิกัดและอยู่ในรัศมี 10 กม. 3,126 รายการ) ค้นหาและกรองในตารางได้ แสดงหมุดบนแผนที่ ดาวน์โหลดรายชื่อร้าน CSV และเปิดนำทางด้วย Google Maps ได้ บันทึก lead พร้อมข้อมูลผู้ตัดสินใจซื้อ ซัพพลายเออร์ ปริมาณ/ความถี่จัดซื้อ งบและข้อกำหนดส่งของ เลือกหมวดและ SKU จาก Fresh Picks ใส่ pipeline/ศักยภาพ lead และ checklist ก่อนจบการเข้าพบ จากนั้นส่งออกข้อมูล lead เป็น CSV ได้

บันทึก lead ที่กรอกในหน้าเว็บจะอยู่ใน browser ของอุปกรณ์นั้นผ่าน IndexedDB/localStorage เท่านั้น และยังไม่ซิงก์ข้ามทีม ส่งต่อรายการติดตามด้วยปุ่ม “ส่งออก lead CSV”

## อัปเดตข้อมูล OSM

ใช้ Node.js 18 ขึ้นไป:

```sh
node scripts/update-snapshot.mjs
```

จากนั้น commit และ push `data/prospects.json` ไปยัง repo นี้ เพื่อให้ GitHub Pages deploy snapshot ใหม่

## แหล่งข้อมูลและเครดิต

ข้อมูลร้านและแผนที่ใช้ OpenStreetMap contributors, © OpenStreetMap contributors, licensed under the Open Database License (ODbL). ดู [เครดิตและเงื่อนไข](https://www.openstreetmap.org/copyright). Google Maps ใช้เป็นลิงก์นำทางเท่านั้น
