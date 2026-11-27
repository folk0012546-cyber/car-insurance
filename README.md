# คุมประกันรถ & พ.ร.บ. — คู่มือติดตั้ง

แอปมือถือ (PWA) บน GitHub Pages + Firebase
แจ้งเตือนเด้งเข้ามือถือทุกเช้าเมื่อเหลือ 30 / 15 / 3 วัน และวันหมดอายุ (ใช้ได้ฟรีทั้งหมด ไม่ต้องใช้แพ็กเกจ Blaze)

---

## ขั้นที่ 1 — สร้างโปรเจกต์ Firebase (ประมาณ 10 นาที)

1. เข้า https://console.firebase.google.com แล้วกด **Add project / สร้างโปรเจกต์**
2. ตั้งชื่อ เช่น `car-insurance` ปิด Google Analytics ได้ แล้วกด **Create**
3. **เปิด Google Sign-In**
   - เมนูซ้าย **Build > Authentication** แล้วกด **Get started**
   - เลือก **Google** แล้วกด **Enable** เลือกอีเมล support แล้วกด **Save**
   - แท็บ **Settings > Authorized domains** กด **Add domain** แล้วใส่ `folk0012546-cyber.github.io`
4. **สร้างฐานข้อมูล**
   - เมนู **Build > Realtime Database** แล้วกด **Create Database**
   - เลือก location **Singapore (asia-southeast1)** แล้วเลือก **Start in locked mode**
   - แท็บ **Rules** ลบของเดิม วางเนื้อหาจากไฟล์ `database.rules.json` แล้วกด **Publish**
   - จดลิงก์ฐานข้อมูลที่หัวหน้า (เช่น `https://car-insurance-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app`)
5. **ลงทะเบียนเว็บแอป**
   - กด ⚙ **Project settings** แล้วเลื่อนลงไปกดไอคอน **</>** (Web)
   - ตั้งชื่อ `car-ins-web` ไม่ต้องติ๊ก Hosting แล้วกด **Register app**
   - คัดลอกค่าใน `firebaseConfig` (apiKey, authDomain …) ไปวางแทนในไฟล์ **`firebase-config.js`**
6. **สร้าง VAPID key (สำหรับ push)**
   - Project settings แท็บ **Cloud Messaging**
   - หัวข้อ **Web Push certificates** กด **Generate key pair**
   - คัดลอก key ไปวางที่ `self.VAPID_KEY` ในไฟล์ `firebase-config.js`
7. **ดาวน์โหลดกุญแจสำหรับระบบส่งแจ้งเตือน**
   - Project settings แท็บ **Service accounts** กด **Generate new private key** แล้วกด **Generate key**
   - จะได้ไฟล์ `.json` มา **เก็บไว้เป็นความลับ ห้ามอัปโหลดขึ้น GitHub** (ใช้ในขั้นที่ 3)

## ขั้นที่ 2 — อัปโหลดขึ้น GitHub Pages

1. ไปที่ https://github.com/new ตั้งชื่อ repo `car-insurance` เลือก **Public** แล้วกด **Create repository**
2. กด **uploading an existing file** แล้วลากไฟล์เหล่านี้เข้าไป:
   `index.html`, `app.js`, `styles.css`, `firebase-config.js` (ที่แก้แล้ว), `firebase-messaging-sw.js`, `manifest.json`, `database.rules.json`, `README.md`, โฟลเดอร์ `icons` และโฟลเดอร์ `notify`
   แล้วกด **Commit changes**
3. **ไฟล์ workflow** (โฟลเดอร์ `.github` มักลากไม่ขึ้นเพราะเป็นโฟลเดอร์ซ่อน):
   - กด **Add file > Create new file**
   - ช่องชื่อไฟล์พิมพ์ `.github/workflows/notify.yml`
   - วางเนื้อหาจากไฟล์ `notify.yml` แล้วกด **Commit changes**
4. **เปิด Pages:** **Settings > Pages** ช่อง Branch เลือก `main` และ `/ (root)` แล้วกด **Save**
   - รอ 1–2 นาที จะได้ลิงก์ `https://folk0012546-cyber.github.io/car-insurance/`

## ขั้นที่ 3 — ตั้งค่าระบบส่งแจ้งเตือนรายวัน

1. ใน repo ไปที่ **Settings > Secrets and variables > Actions** แล้วกด **New repository secret** เพิ่ม 3 ตัว:

   | Name | Secret |
   |---|---|
   | `FIREBASE_SERVICE_ACCOUNT` | เปิดไฟล์ .json จากขั้นที่ 1 ข้อ 7 ด้วย Notepad แล้วคัดลอก **ทั้งไฟล์** มาวาง |
   | `FIREBASE_DB_URL` | ลิงก์ฐานข้อมูลจากขั้นที่ 1 ข้อ 4 |
   | `APP_URL` | `https://folk0012546-cyber.github.io/car-insurance/` |

2. แท็บ **Actions** ถ้ามีปุ่ม enable workflows ให้กดเปิดก่อน

## ขั้นที่ 4 — ติดตั้งบนมือถือ

**iPhone (iOS 16.4 ขึ้นไป)**
1. เปิดลิงก์แอปด้วย **Safari**
2. กดปุ่มแชร์ ⬆ แล้วเลือก **เพิ่มไปยังหน้าจอโฮม**
3. เปิดแอปจากไอคอนบนหน้าจอโฮม (ห้ามเปิดจาก Safari) แล้วเข้าสู่ระบบด้วย Google
4. กด **เปิดแจ้งเตือน** แล้วกด **อนุญาต**

**Android**
1. เปิดลิงก์ด้วย **Chrome**
2. กดเมนู ⋮ แล้วเลือก **ติดตั้งแอป / เพิ่มลงในหน้าจอหลัก**
3. เปิดแอป เข้าสู่ระบบ แล้วกด **เปิดแจ้งเตือน**

## ขั้นที่ 5 — ทดสอบ

1. ในแอป กด ⋯ แล้วกด **ทดสอบแจ้งเตือนบนเครื่องนี้** ควรมีแจ้งเตือนเด้งทันที
2. ใน GitHub แท็บ **Actions** เลือก **แจ้งเตือนประกันรถรายวัน** แล้วกด **Run workflow** (ติ๊ก test ไว้) แล้วกด **Run workflow** อีกครั้ง
   - ภายใน 1–2 นาที มือถือควรได้ข้อความ "ระบบแจ้งเตือนรายวันทำงานแล้ว ✓" แม้จะปิดแอปอยู่
   - ถ้าเป็นกากบาทแดง ให้กดเข้าไปดู log แล้วส่งข้อความ error มาให้ Claude ดู

## ย้ายข้อมูลจากเวอร์ชันบนเว็บ (artifact)
1. ในเวอร์ชันเว็บ กด **ส่งออก CSV**
2. ในแอปมือถือ กด ⋯ แล้วกด **นำเข้า CSV** แล้วเลือกไฟล์

## หมายเหตุ
- แจ้งเตือนจะส่งทุกเช้าประมาณ 08:15–08:45 น. (GitHub อาจส่งช้ากว่ากำหนดเล็กน้อย)
- กรมธรรม์แต่ละงวดจะเตือนช่วงละครั้ง คือ ≤30 วัน, ≤15 วัน, ≤3 วัน, วันหมด และหมดแล้ว พอกด **ต่ออายุแล้ว** ระบบจะเริ่มนับงวดใหม่
- ถ้ามีหลายรายการในวันเดียว (เกิน 5) จะรวมเป็นข้อความสรุปข้อความเดียว
- ใช้หลายเครื่องได้ด้วยบัญชี Google เดียวกัน ทุกเครื่องที่กดเปิดแจ้งเตือนจะได้ข้อความ
- GitHub จะหยุด workflow ตามเวลาอัตโนมัติถ้า repo ไม่มีการแก้ไขเกิน 60 วัน แล้วจะส่งอีเมลเตือนมาก่อน ให้เข้าไปกด **Enable workflow** ในแท็บ Actions
