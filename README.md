# 🎓 Campus Equipment & Infrastructure Monitoring System (UniPulse)
### Open-Source University Equipment & Infrastructure Health Monitoring System
### ระบบตรวจสอบสถานะและตรวจวัดการทำงานของอุปกรณ์ในมหาวิทยาลัย (โอเพนซอร์ส)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-brightgreen.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/TailwindCSS-v4-38bdf8.svg)](https://tailwindcss.com/)
[![Docker Ready](https://img.shields.io/badge/Docker-Ready-2496ed.svg)](https://www.docker.com/)

---

## 🌟 จุดเด่นและภาพรวมโครงการ (Overview)

**UniPulse (Campus Equipment & Infrastructure Monitoring System)** คือระบบมอนิเตอร์และตรวจวัดความพร้อมในการใช้งานของอุปกรณ์เครือข่ายและโครงสร้างพื้นฐานในมหาวิทยาลัยแบบรวมศูนย์ ออกแบบมาเพื่อดูแลสวิตช์เครือข่าย (Network Switch), จุดกระจายสัญญาณไวไฟ (WiFi Access Point), โปรเจกเตอร์, เซิร์ฟเวอร์ และอุปกรณ์ประจำอาคาร โดยมีจุดเด่นสำคัญ:

- 🗺️ **ผังแม่บท "ผังมหาวิทยาลัยรวม ปี2570" & แผนที่ดาวเทียม Google Maps (130 จุดหมุดถาวร + ปักพิกัด GPS/ลิงก์)**: แสดงผลผังแม่บทและภาพถ่ายดาวเทียม Google Maps ครบทั้ง **110 อาคาร (130 จุด)** พร้อมระบบ **ปักพิกัด GPS / วางลิงก์ Google Maps** รองรับทั้งเลข `Lat, Lng`, พิกัดองศา (DMS), ลิงก์เต็ม และลิงก์แชร์สั้นจากมือถือ (`maps.app.goo.gl`) พร้อมตัวเลือกแปลงพิกัดแสดงบนผังแม่บทอัตโนมัติ
- 🌓 **ระบบสลับโหมดสว่างและโหมดมืด (Light & Dark Mode Switcher)**: รองรับทั้ง **โหมดสว่าง (Light Mode)** สีขาวสบายตาเป็นค่าเริ่มต้น และ **โหมดมืด (Dark Mode)** สีม่วงหลวง (BRU Royal Purple & Gold) พร้อมปุ่มสลับโหมดลอยตัวทรงกลม (`🌙 / ☀️`) ที่มุมขวาล่าง และจดจำสถานะผ่าน `localStorage`
- 🧭 **แถบนำทางสองระดับแบบจัดกึ่งกลาง (2-Tier Centered Navigation Bar)**: จัดระเบียบส่วนหัวเว็บ (Header) เป็น 2 ระดับอย่างสมดุล แถวบนสำหรับตราสัญลักษณ์ มรภ.บุรีรัมย์ และสถานะ SLA ส่วนแถวล่างจัดวางแท็บเมนูหลัก 5 หมวดไว้ **กึ่งกลางหน้าจอ 100%** พร้อมเว้นพื้นที่ซ้าย-ขวาสำหรับฟังก์ชันในอนาคต
- 🏢 **ระบบโครงสร้างอาคารอัตโนมัติ (Building 1–23 Auto-Seeding)**: ปรับลดความซับซ้อนให้จัดการอุปกรณ์ระดับ **อาคาร (อาคาร 1 ถึง 23)** ได้โดยตรง พร้อมกลไกสร้างข้อมูลอาคารเริ่มต้นให้อัตโนมัติเมื่อเปิดระบบบนเครื่องใหม่ (ย้ายเครื่องแล้วข้อมูลอาคารไม่หาย)
- 📊 **กราฟวิเคราะห์ความเสถียรและ Latency ย้อนหลัง (Performance & Latency Graph)**: พล็อตกราฟเส้นและพื้นที่ (SVG Area Chart) แบบเรียลไทม์ พร้อมแถบ Availability Timeline มาร์กจุดที่สัญญาณดับ (Outage Drop) สีแดงให้เห็นทันที
- ⏱️ **ตรวจสอบประวัติการดับย้อนหลัง (Downtime History & Uptime)**: บันทึกวันและเวลาที่ดับ (Started), เวลาที่กู้คืน (Recovered), รวมระยะเวลาดับ (Downtime Duration) และระยะเวลาเปิดทำงานต่อเนื่อง (Uptime) อย่างแม่นยำตามเวลาไทย (GMT+7)
- 🏷️ **ระบบจัดการเลขครุภัณฑ์และยี่ห้อ (Hardware Asset Tracking)**: รองรับการบันทึกเลขครุภัณฑ์, ยี่ห้อ (Cisco, Aruba, Ruijie, TP-Link ฯลฯ), รุ่น และส่งออกรายงาน CSV
- 📡 **ระบบตรวจสอบ SNMP แบบคู่ขนาน (Dual SNMP v2c & SNMP v3 USM)**: รองรับทั้ง **SNMP v2c** (Community String สำหรับอุปกรณ์ทั่วไป/รุ่นเก่า) และ **SNMP v3** (User-based Security Model ตามมาตรฐาน RFC 3414) ที่มีระบบยืนยันตัวตน (SHA-1/MD5) และเข้ารหัสข้อมูลแพ็กเก็ตแบบ End-to-End ด้วย **AES-128** ป้องกันการดักจับรหัสผ่าน (Packet Sniffing) บนสาย LAN ได้อย่างสมบูรณ์
- 📖 **คู่มือการใช้งานระบบในตัว (Built-in User Manual)**: มีปุ่มเปิดคู่มือการใช้งานที่ Footer ด้านล่างสุด แสดงคำแนะนำการใช้งานอย่างละเอียดใน 4 หมวดหลัก (ภาพรวม, ผังอาคาร, อุปกรณ์, เหตุการณ์) ล็อกขนาดหน้าต่างคงที่พร้อมรองรับการเลื่อนอ่านด้วยลูกกลิ้งเมาส์
- ⚡ **เสถียรบน Windows & Linux พร้อมตัวจำลอง (Cross-Platform Engine & Simulator)**: ระบบ Ping ทำงานผ่าน Background Thread Pool ที่เข้ากันได้กับ Windows ทุกรุ่น ทุกภาษา (ไม่ติดปัญหา Event Loop บน Windows) พร้อมสคริปต์ `mock_devices.py` และ `mock_switch.py` (รองรับทั้ง SNMP v2c และ v3) สำหรับทดสอบ
- 🛡️ **ระบบตรวจสอบและรองรับ IP ครอบคลุม (Flexible IP Support & Simulator Mode)**: ตรวจสอบความถูกต้องของรูปแบบ IP Address และ Hostname โดยรองรับทั้งวงเครือข่ายภายในมหาวิทยาลัย (เช่น `10.153.0.0/16`), วงเครือข่ายภายนอก (Public IP) พร้อมแยกโหมดอุปกรณ์จำลอง (`127.0.0.1`) ไว้อย่างชัดเจน
- 🔐 **ระบบเข้าสู่ระบบกลาง BRU SSO พร้อม Super Admin & Strict Allowlist (RBAC + JWT)**: ยืนยันตัวตนผ่าน API กลางของมหาวิทยาลัยราชภัฏบุรีรัมย์ (`POST https://sso.bru.ac.th/api/login`) แบบ **Strict Allowlist** อนุญาตเฉพาะบัญชีที่กำหนดไว้ใน `SUPER_ADMIN_USERS` (`.env`) หรือผู้ที่ Super Admin เพิ่มสิทธิ์ในระบบเท่านั้น พร้อมออก Signed JWT Token คุมสิทธิ์ทั้งหน้าเว็บและ API หลังบ้าน (3 ระดับ: `SUPER_ADMIN`, `ADMIN`, `VIEWER`) โดยไม่เก็บรหัสผ่านลงฐานข้อมูลท้องถิ่น
- 📲 **แจ้งเตือนทันทีผ่าน Telegram Bot**: แจ้งเตือนเข้ากลุ่มช่างเทคนิคทันทีเมื่ออุปกรณ์ดับ (OFFLINE) และแจ้งเมื่อกู้คืนกลับมา (RECOVERED) แบบ Asynchronous ไม่ทำให้ระบบหน่วง

---

## 🏗️ สถาปัตยกรรมระบบ (Architecture)

```mermaid
flowchart TD
    subgraph Campus["มหาวิทยาลัย & อาคาร 1–23 (Campus Infrastructure)"]
        SW["⚡ สวิตช์เครือข่าย (Core/Distribution Switch)<br>• ICMP Ping • SNMP v2c / v3 USM (Port 161)"]
        AP["📶 อุปกรณ์ไวไฟ (Access Point)<br>• ICMP Ping • SNMP / TCP Port"]
        SRV["🖥️ เซิร์ฟเวอร์ & คอมพิวเตอร์แล็บ<br>• Agent Telemetry Push (CPU/RAM/Disk)"]
    end

    subgraph CoreSystem["UniPulse Core System"]
        Engine["Monitoring Engine (Asynchronous Loop)<br>• Thread-Safe Ping (Win/Linux) • SNMP v2c/v3 (AES/SHA) • TCP/HTTP/PJLink<br>• Uptime & Incident Tracker"]
        DB[("SQLite / PostgreSQL<br>Auto-Seed Buildings 1–23")]
        API["FastAPI REST Backend (Async SQLAlchemy)<br>• /api/v1/auth/login (SSO Proxy)<br>• /api/v1/devices<br>• /api/v1/locations<br>• /api/v1/incidents<br>• /api/v1/stats"]
        WebUI["React 19 + Tailwind CSS v4 Dashboard<br>• BRU SSO Gateway (RBAC)<br>• Interactive Campus Map (! Alert Pins)<br>• Performance Latency Graph<br>• Live Matrix & Incident Resolve"]
    end

    subgraph ExternalAuth["ระบบยืนยันตัวตนกลาง (Authentication)"]
        BRUSSO["🎓 BRU SSO Central Server<br>https://sso.bru.ac.th/api/login<br>(X-API-Key Protection)"]
    end

    subgraph Alerts["ระบบแจ้งเตือน (Notifications)"]
        TelegramBot["Telegram Bot API<br>(กลุ่มช่างเทคนิค & ผู้ดูแลระบบ)"]
    end

    Campus -->|Health Check / Telemetry| Engine
    Engine --> DB
    DB --> API
    API --> WebUI
    WebUI -->|Login Credentials| API
    API -->|Validate Staff / User| BRUSSO
    Engine -->|Async Offline/Recovery Alert| Alerts
```

---

## 🚀 ฟีเจอร์หลัก (Key Features)

### 1. ผังแผนที่แม่บทและแผนที่ดาวเทียม Google Maps (Dual Campus Map Modes)
- **ผังแม่บทพิมพ์เขียวจำลอง (Interactive Blueprint Master Plan):** ใช้ภาพผังแม่บทจริง (`campus-map.jpg`) พร้อมหมุดระบุตำแหน่งอุปกรณ์และแสดงสถานะสดแบบ Local 100% ไม่ง้อเน็ตภายนอก เหมาะสำหรับเครือข่าย Intranet/LAN ปิด
- **แผนที่ดาวเทียม Google Maps มรภ.บุรีรัมย์ (Google Live Satellite Embed):** ผสานแผนที่ Google Maps พิกัดมหาวิทยาลัยราชภัฏบุรีรัมย์ (`14.9908457, 103.1024334`) ครอบคลุมพื้นที่วิทยาเขตหลัก อาคารเรียน 1-23 หอประชุม และ BRU DOME พร้อมปุ่มสลับชั้นภาพถ่ายดาวเทียม (Satellite Hybrid) หรือแผนที่ถนน (Road Map) และปุ่มเปิดดูแบบเต็มจอ
- **ปุ่มสลับโหมด 3 มุมมอง:** เลือกเปลี่ยนโหมดได้อย่างอิสระที่แถบด้านบน:
  - 🗺️ **"ผังแม่บทพิมพ์เขียว (ระบุอุปกรณ์)"**: ตรวจสอบตำแหน่งอุปกรณ์ หมุดสถานะ UP/DOWN และคลิกเลือกอาคาร
  - 🛰️ **"Google Maps (ดาวเทียม)"**: สำรวจพื้นที่จริงรอบมหาวิทยาลัยผ่านภาพถ่ายดาวเทียมกูเกิล
  - 🏢 **"รายชื่ออาคาร 1–23"**: ตารางภาพรวมรายอาคาร
- **คลิกเพื่อตรวจสอบอุปกรณ์ (Click-to-Inspect):** กดที่หมายเลขอาคาร `1–23` บนผังแม่บท ระบบจะเลื่อนไปยังรายละเอียดของอาคารนั้นทันที พร้อมแสดงสุขภาพสัญญาณ (Signal SLA %), ความหน่วงเฉลี่ย และรายการอุปกรณ์ทั้งหมดพร้อมป้าย **`UP (ออนไลน์)`** / **`DOWN (ขาดการเชื่อมต่อ)`**
- **แจ้งเตือนด้วยเครื่องหมาย `!` บนผัง:** หากอุปกรณ์ในอาคารใดเกิดสถานะ **`DOWN`** ระบบจะแสดงเครื่องหมาย **`!`** สีแดงกระพริบเตือนบนหมายเลขอาคารนั้นในผังทันที (และแสดงจุดสีเขียวเมื่อออนไลน์ครบทุกตัว)
- **ซูมและดูตัวอย่างข้อมูล:** มีปุ่มซูมเข้า-ออก-รีเซ็ตขนาด และ Hover Tooltip แสดงจำนวนอุปกรณ์กับสถานะเมื่อนำเมาส์ไปชี้

### 2. โครงสร้างอาคารอัตโนมัติ & การจัดการครุภัณฑ์ (Auto-Seed Buildings 1–23 & Assets)
- ออกแบบให้ระบุตำแหน่งอุปกรณ์ผูกกับ **อาคาร 1 ถึง 23** โดยตรง สะดวกและลดขั้นตอน (ตัดชั้นข้อมูลห้องที่ไม่จำเป็นออก)
- **ทำไมก่อนหน้านี้ย้ายเครื่องแล้ว "อาคาร" หาย?**
  - ระบบใช้ฐานข้อมูล SQLite (`unipulse.db`) และมีการตั้งค่าใน `.gitignore` (`*.db`, `*.sqlite3`, `data/`) ไม่ให้ส่งไฟล์ฐานข้อมูลขึ้น GitHub ทำให้เมื่อ `git clone` ไปรันบนเครื่องใหม่ ระบบจะสร้างฐานข้อมูลว่างขึ้นมาใหม่ รายชื่ออาคารที่เคยเพิ่มไว้จึงหายไป
- **สิ่งที่แก้ไขให้แล้ว (Auto-Seeding):**
  - เพิ่มฟังก์ชัน `ensure_default_buildings` ใน `backend/init_defaults.py` (ทำงานอัตโนมัติใน `lifespan` ของ `backend/main.py`) หากเปิดระบบด้วยฐานข้อมูลว่าง ระบบจะสร้าง **อาคาร 1–23** ให้ทันทีโดยอัตโนมัติ
- รองรับข้อมูลเลขครุภัณฑ์, ยี่ห้อ, รุ่น, ปุ่ม **แก้ไขข้อมูล (Edit)** และ **Export CSV**

> [!IMPORTANT]
> **ข้อควรทราบและสิ่งที่ต้องทำเมื่อย้ายเครื่อง / ใช้งานบนเซิร์ฟเวอร์จริง (Production Guide):**
> - **ขอบเขตของ Auto-Seeding:** กลไกนี้ช่วยสร้างเฉพาะ **รายชื่ออาคาร 1–23 ตั้งต้น** เท่านั้น ข้อมูลอุปกรณ์ (Devices), ประวัติการดับ (Incidents) และ Log ที่คุณเพิ่มเองบนเครื่องหนึ่งจะอยู่ในไฟล์ `unipulse.db` ของเครื่องนั้น ไม่ได้ตามมาทาง GitHub
> - **กรณีย้ายเครื่องทดสอบ (Local ➔ Local):** หากต้องการให้ *ข้อมูลอุปกรณ์และประวัติทั้งหมด* ตามไปเครื่องใหม่ด้วย ต้องคัดลอกไฟล์ `unipulse.db` (และ `.env`) จากเครื่องเดิมมาวางในโฟลเดอร์รูทของเครื่องใหม่
> - **กรณีติดตั้งบนเซิร์ฟเวอร์จริง (Production Server — แนะนำ):**
>   1. **ติดตั้งที่ Server กลางเครื่องเดียว:** ให้ทีมงาน/ผู้ดูแลเข้าใช้งานผ่าน `http://<IP-ของเซิร์ฟเวอร์>:8000` แทนการรันแยกคนละเครื่อง เพื่อให้ทุกคนดูข้อมูลชุดเดียวกัน
>   2. **เก็บฐานข้อมูลแบบถาวร (Persistent Data):** หากใช้งานผ่าน **Docker** ([`docker-compose.yml`](docker-compose.yml)) ระบบจะผูก Volume `./data:/app/data` เก็บไฟล์ `unipulse.db` ไว้นอก Container (`DATABASE_URL=sqlite+aiosqlite:////app/data/unipulse.db`) เพื่อไม่ให้ข้อมูลหายเมื่อ Rebuild หรืออัปเดตโค้ด
>   3. **ใช้ฐานข้อมูลกลาง PostgreSQL (สำหรับใช้งานจริง/หลายแอดมิน):** แนะนำเปลี่ยนค่า `DATABASE_URL` ใน `.env` ไปชี้ที่ PostgreSQL Server กลาง (เช่น `postgresql+asyncpg://user:pass@host:5432/unipulsedb` โดยติดตั้ง `asyncpg` เพิ่มเติม) และตั้งเวลาสำรองฐานข้อมูล (Backup) อย่างสม่ำเสมอ

### 3. กราฟวิเคราะห์ประสิทธิภาพ (Performance & Latency Graph)
- กราฟเส้นและพื้นที่ไล่เฉดสี (SVG Area Chart) แสดงค่า Latency (ms) ย้อนหลัง
- **Outage Drop Marker:** แสดงจุดสีแดงเรืองแสงตรงตำแหน่งเวลาที่อุปกรณ์ดับ
- **Availability Strips:** แถบ Timeline บล็อกสีเขียว (ปกติ), สีเหลือง (หน่วง >150ms), สีแดง (ดับ) พร้อม Hover Tooltip แสดงวัน เวลา และข้อความผลตรวจ
- เลือกดูข้อมูลย้อนหลังได้ 20, 50 หรือ 100 รอบล่าสุด พร้อมคำนวณ Uptime %, Avg Latency, Min/Peak Latency และจำนวนครั้งที่สัญญาณหลุด

### 4. บันทึกประวัติการดับและกู้คืน (Downtime & Incidents)
- บันทึก Incident อัตโนมัติเมื่ออุปกรณ์ขาดการเชื่อมต่อครบเกณฑ์ที่กำหนด
- คำนวณระยะเวลาที่ดับรวม (Downtime Duration) และแสดงผลตามเวลาไทย (GMT+7)
- กู้คืนและปิดเคส (**RESOLVED**) ให้อัตโนมัติเมื่ออุปกรณ์กลับมาตอบสนองปกติ พร้อมรองรับการกด **รับเรื่อง (Acknowledge)** และบันทึกหมายเหตุการแก้ไข

### 5. รองรับโปรโตคอลตรวจจับหลากหลาย (Multi-Protocol Checks)
- **ICMP Ping:** ใช้ Thread Pool (`asyncio.to_thread`) รองรับทั้ง Windows (ภาษาไทย/อังกฤษ) และ Linux โดยไม่เกิดปัญหา Event Loop
- **SNMP Dual Protocol (v2c & v3 USM):**
  - **SNMP v2c:** ดึงค่า `sysUpTime` (OID `1.3.6.1.2.1.1.3.0`) ด้วย Community String สำหรับสวิตช์และ AP ทั่วไป
  - **SNMP v3 (USM - RFC 3414):** มาตรฐานความปลอดภัยระดับองค์กร รองรับการยืนยันตัวตนด้วย Username + Hash (`SHA-1` / `MD5`) และการเข้ารหัสลับแพ็กเก็ตแบบ End-to-End ด้วย `AES-128` ป้องกันการดักฟังข้อมูลและขโมยรหัสผ่านบนสาย LAN (รองรับทั้งระดับ `authPriv`, `authNoPriv`, `noAuthNoPriv`)
- **TCP Port / HTTP / HTTPS / PJLink:** ตรวจสอบพอร์ตเว็บ (80/443), SSH (22), เว็บพอร์ทัล และโปรเจกเตอร์เครือข่าย (พอร์ต 4352)
- **Agent Telemetry:** รับค่า CPU / RAM / Disk จากสคริปต์ `agent/lab_pc_agent.py` สำหรับเครื่อง PC ห้องแล็บ

### 6. ระบบสลับโหมดสว่างและโหมดมืด (Dual-Theme: Light & Dark Mode)
- **ค่าเริ่มต้นเป็นโหมดสว่าง (Clean Light Mode):** ปรับโทนสีพื้นหลังหลักเป็นสีขาวสะอาดตา (`bg-slate-50 / bg-white`) คอนทราสต์ตัวอักษรอ่านง่าย เหมาะสำหรับการใช้งานในเวลากลางวันและห้องทำงานทั่วไป
- **โหมดมืดสีม่วงหลวง มรภ.บุรีรัมย์ (BRU Royal Purple Dark Mode):** ถ่ายทอดเอกลักษณ์สีม่วง–ทองของมหาวิทยาลัยราชภัฏบุรีรัมย์อย่างโดดเด่น สบายตาเมื่อมอนิเตอร์บนจอขนาดใหญ่ในศูนย์คอมพิวเตอร์
- **ปุ่มเปลี่ยนโหมดลอยตัว (Floating Toggle Button):** ปุ่มกลมมินิมอลมุมขวาล่าง (`🌙 / ☀️`) เปลี่ยนโหมดได้ในคลิกเดียวจากทุกหน้า
- **จดจำสถานะผ่าน LocalStorage:** ระบบจะบันทึกโหมดที่ผู้ใช้เลือกไว้โดยอัตโนมัติ เปิดเว็บใหม่ก็ยังคงเป็นโหมดเดิม
- **ปรับแต่งสีครอบคลุม 100% (Full Theme Adaptation):** ปรับจูนทั้ง Welcome Banner, แผนที่ผังแม่บท, กราฟ Latency, ตารางอุปกรณ์, ป้ายกำกับสถานะ, กล่องสรุปสถิติ, เมนูตั้งค่า และ Popup Modal ทั้งหมด

### 7. แถบนำทางสองระดับแบบจัดกึ่งกลาง (2-Tier Centered Navigation Bar)
- **Tier 1 (Header หลัก):** แสดงตรามหาวิทยาลัยราชภัฏบุรีรัมย์ ชื่อระบบ BRU UniPulse, ป้าย SLA รวม, ปุ่มรีเฟรช และลิงก์ไปยังเว็บไซต์มหาวิทยาลัย
- **Tier 2 (เมนูนำทาง):** จัดเมนูนำทางทั้ง 5 ส่วน (`ภาพรวม`, `ผังอาคาร`, `อุปกรณ์`, `เหตุการณ์`, `ตั้งค่า & Telegram`) ให้อยู่ **กึ่งกลางหน้าจออย่างสมบูรณ์แบบ** พร้อมคงระยะห่างซ้าย-ขวาอย่างสวยงาม ไม่ทับซ้อนกับตราสัญลักษณ์หรือปุ่มระบบ

### 8. ระบบตรวจสอบและรองรับ IP เครือข่าย (Flexible IP Support & Simulator Mode)
- **รองรับทุกวงเครือข่ายอย่างยืดหยุ่น:** Backend ใน `backend/security.py` รองรับการลงทะเบียนอุปกรณ์ได้ทุกวงเครือข่าย ทั้งวงเครือข่ายภายในมหาวิทยาลัย (เช่น `10.153.0.0/16` วง มรภ.บุรีรัมย์), วง LAN ภายใน (`192.168.x.x`, `10.x.x.x`), วง Public IP ภายนอก (เช่น `8.8.8.8`) ตลอดจน Hostname/Domain ต่างๆ
- **รองรับโหมดจำลองสำหรับทดสอบ (Simulator / Mock Device Mode):** มีช่องตัวเลือก **`[✓] ใช้อุปกรณ์จำลองสำหรับทดสอบ`** ในหน้าต่างเพิ่มอุปกรณ์ เพื่ออนุญาตให้ใช้งาน IP Loopback `127.0.0.1` ร่วมกับ `mock_switch.py` และ `mock_devices.py` ได้อย่างสะดวก พร้อมติดป้ายกำกับ **`🧪 จำลอง`** ให้เห็นชัดเจนในหน้ารายการอุปกรณ์และผังอาคาร

### 9. ระบบคู่มือการใช้งานในตัว (Built-in User Manual)
- มีปุ่ม **"คู่มือการใช้งานระบบ"** ในแถบ Footer ด้านล่างสุดถัดจากเว็บไซต์หลักมหาวิทยาลัย จัดวางสไตล์มินิมอลเรียบเนียน ไร้กรอบรบกวนสายตา
- รวบรวมคำแนะนำการใช้งานอย่างละเอียดครอบคลุม 4 หมวดหลัก:
  1. **ภาพรวม (Dashboard):** การอ่านค่าสถานะ SLA สุขภาพระบบ ปริมาณอุปกรณ์ UP/DOWN และระบบ Auto Refresh 15 วินาที
  2. **ผังอาคาร (Campus Map):** การใช้งานแผนที่แม่บท 23 อาคาร ความหมายของสีอาคาร และการตรวจเช็คอุปกรณ์ประจำอาคาร
  3. **อุปกรณ์ (Devices):** วิธีการลงทะเบียนอุปกรณ์, การเลือกประเภทตรวจจับ (Ping, SNMP v2c, SNMP v3) และระบบความปลอดภัย IP
  4. **เหตุการณ์ (Incidents):** วงจรชีวิตของ Incident เมื่ออุปกรณ์ดับ การรับเรื่อง (Acknowledge) และการบันทึกผลกู้คืน
- ล็อกขนาดหน้าต่างคงที่ ไม่เด้งขยายตามปริมาณข้อความ พร้อมรองรับการเลื่อนอ่านด้วยลูกกลิ้งเมาส์ (Mouse Wheel) ได้อย่างลื่นไหล

### 10. ระบบเข้าสู่ระบบกลาง BRU SSO, Super Admin และควบคุมสิทธิ์ (Strict Allowlist & JWT RBAC)
- **ใช้บัญชี BRU SSO อย่างเดียว + Strict Allowlist:** ยืนยันตัวตนผ่าน `https://sso.bru.ac.th/api/login` โดย **อนุญาตให้เข้าใช้งานเฉพาะบัญชีที่อยู่ใน `SUPER_ADMIN_USERS` (`.env`) หรือบัญชีที่ Super Admin เพิ่มชื่อไว้ในระบบ (`authorized_users`) และมีสถานะอนุญาตเท่านั้น** (บัญชีอื่นจะถูกปฏิเสธด้วย HTTP `403 Forbidden`)
- **หน้าจัดการสิทธิ์ผู้ใช้สำหรับ Super Admin (`จัดการสิทธิ์ผู้ใช้`):**
  - เพิ่ม/ลบ/แก้ไขชื่อและหมายเหตุของผู้มีสิทธิ์เข้าใช้งานด้วย Username ของ BRU SSO
  - ปรับเปลี่ยนระดับสิทธิ์ (`SUPER_ADMIN`, `ADMIN`, `VIEWER`) และกดระงับสิทธิ์ (`Suspend`) หรือเปิดสิทธิ์ได้ทันทีแบบ Real-time
  - ป้องกันไม่ให้ลบ ลดสิทธิ์ หรือระงับบัญชีตั้งต้นจาก `.env` และบัญชีของตนเอง
- **Signed JWT Token & API Protection:** ออก HS256 JWT Token หลังเข้าสู่ระบบ และบังคับตรวจสอบ Token + Role บน Backend Router ทุกตัว (`devices`, `locations`, `incidents`, `stats`, `settings`, `auth/users`) โดยตรวจสอบสิทธิ์สดจากฐานข้อมูลทุก Request (ระงับสิทธิ์แล้วมีผลทันที) และไม่มีการเก็บรหัสผ่านไว้ในฐานข้อมูลท้องถิ่น

#### ตารางเปรียบเทียบความต่างของทั้ง 3 ระดับสิทธิ์ (Role Comparison)

| ความสามารถ / สิทธิ์การใช้งาน | `SUPER_ADMIN` | `ADMIN` | `VIEWER` |
| :--- | :---: | :---: | :---: |
| ดู Dashboard, ผังอาคาร, รายการอุปกรณ์, กราฟ/Logs, Export CSV | ✅ | ✅ | ✅ |
| เพิ่ม / แก้ไข / ลบอุปกรณ์ และสั่งตรวจสถานะ (`Ping` / `SNMP`) ทันที | ✅ | ✅ | ❌ |
| ปักหมุด / แก้ไข / ลบหมุด GPS และแปลงลิงก์ Google Maps | ✅ | ✅ | ❌ |
| รับเรื่อง (`Acknowledge`) และปิดเคส (`Resolve`) เหตุการณ์ขัดข้อง | ✅ | ✅ | ❌ |
| ทดสอบส่งข้อความแจ้งเตือน Telegram | ✅ | ✅ | ❌ |
| **จัดการผู้มีสิทธิ์เข้าระบบ (เพิ่ม/ลบ/ระงับ/เปลี่ยน Role ผู้ใช้)** | ✅ | ❌ | ❌ |

---

## 📝 บันทึกการปรับปรุงล่าสุด (Changelog)

### เวอร์ชันอัปเดตล่าสุด (9 ธันวาคม 2569)
- 🛡️ **เพิ่มระบบ Super Admin และควบคุมสิทธิ์แบบ Strict Allowlist (BRU SSO + JWT RBAC):**
  - เพิ่มตาราง `authorized_users` (`backend/models.py`) และโมดูล HS256 JWT + Role Dependency (`backend/auth_utils.py`) สำหรับตรวจสอบสิทธิ์ทุก API Router
  - กำหนด Super Admin ตั้งต้นผ่าน `SUPER_ADMIN_USERS` ในไฟล์ `.env` พร้อมซิงค์เข้าฐานข้อมูลอัตโนมัติตอนเริ่มต้นระบบ
  - ปรับ `POST /api/v1/auth/login` เป็น **Strict Allowlist** เข้าใช้งานได้เฉพาะบัญชีที่อยู่ใน `SUPER_ADMIN_USERS` หรือได้รับสิทธิ์จาก Super Admin เท่านั้น และนำบัญชี Whitelist แบบ Hardcode ออก
  - เพิ่มหน้า **จัดการสิทธิ์ผู้ใช้ (`UsersView.tsx`)** เฉพาะ `SUPER_ADMIN` สำหรับเพิ่ม/ลบ/แก้ไข/ระงับสิทธิ์ และกำหนดบทบาท 3 ระดับ (`SUPER_ADMIN`, `ADMIN`, `VIEWER`)
  - ปรับ Frontend ทุกหน้า (`App.tsx`, `Navbar.tsx`, `api.ts` และหน้า View ต่างๆ) ให้แนบ Bearer Token และแสดงปุ่ม/เมนูตามระดับสิทธิ์ของผู้ใช้งาน

### เวอร์ชัน (3 ธันวาคม 2569)
- 🗺️ **อัปเดตผังแม่บทใหม่ "ผังมหาวิทยาลัยรวม ปี2570" & หมุดถาวร 130 จุดทั้ง 2 แผนที่:**
  - แทนที่ภาพผังแม่บทใหม่ (`frontend/public/campus-map.jpg`) และจัดเก็บหมุดอาคารทั้ง **130 จุด** แบบถาวรใน `frontend/src/data/campusMapPins.ts` และ `frontend/src/data/googleMapPins.ts` ให้ตรงกันครบทุกจุด
  - ปรับฝั่ง Google Maps (`GoogleCampusMap.tsx`) ให้ใช้หมุดถาวรเป็นหลักแทนระบบปักเองเดิม และเปิดให้เลื่อนดูแผนที่ได้อิสระ
  - แก้ไข CSS Stacking Context (`relative z-0 isolate`) ของแผนที่ทั้ง 2 แบบ เพื่อป้องกันหมุดลอยทะลุแถบ Navbar เมื่อเลื่อนหน้าจอ
- 📍 **เพิ่มระบบปักพิกัด GPS และแกะลิงก์ Google Maps หลายรูปแบบ (`CoordinatePinModal.tsx`):**
  - รองรับการวางเลข `Lat, Lng` (`14.98910, 103.10000`), พิกัดองศา (DMS), ลิงก์ Google Maps เต็ม (`!3d...!4d...`, `?q=`, `@lat,lng`), `geo:` URI และ **ลิงก์สั้นจากมือถือ (`maps.app.goo.gl`, `goo.gl`)** ผ่าน Backend API `POST /api/v1/locations/resolve-map-link`
  - รองรับทั้งการกด **"ดูตำแหน่งทันที"** บน Google Maps และการบันทึกหมุดพิกัดลงฐานข้อมูล (`custom_pins` ผ่าน `/api/v1/locations/custom-pins`)
  - เพิ่มตัวเลือกเสริม **"แสดงหมุดนี้บนผังแม่บทพิมพ์เขียวด้วย"** โดยคำนวณแปลงพิกัด `(Lat, Lng) → (x%, y%)` อัตโนมัติจากจุดอ้างอิง 93 อาคาร (`geoToBlueprint.ts`) พร้อมปรับแก้องศา/ตำแหน่งได้
- 🔐 **ปรับปรุงหน้าเข้าสู่ระบบ:**
  - เปลี่ยนข้อความปุ่มเข้าสู่ระบบใน `LoginView.tsx` เป็น **`เข้าสู่ระบบด้วย Bru SSO`**

### เวอร์ชัน (25 พฤศจิกายน 2569)
- 🔐 **เชื่อมต่อระบบเข้าสู่ระบบกลาง BRU SSO (Buriram Rajabhat University Single Sign-On):**
  - พัฒนาโมดูล `backend/routers/auth.py` ทำหน้าที่เป็น Secure Gateway เชื่อมต่อไปยัง `https://sso.bru.ac.th/api/login` ด้วย `X-API-Key`
  - เพิ่มระบบตรวจสิทธิ์ (RBAC): กรองอนุญาตเฉพาะอาจารย์และเจ้าหน้าที่/บุคลากร (`staff_id`, `departmentid`) และ Whitelist บัญชีนักศึกษาผู้ทดสอบระบบ (`660112230046`)
  - หน้าต่างเข้าสู่ระบบ (`LoginView.tsx`) รองรับสถานะ Loading Spinner ระหว่างยืนยันสิทธิ์กับ SSO และแสดงข้อความแจ้งเตือนความผิดพลาดภาษาไทยอย่างชัดเจน
  - ปรับปรุงการจัดเก็บ `BRU_SSO_API_KEY` ผ่านตัวแปรสภาพแวดล้อม (`.env`) ป้องกันกุญแจ API รั่วไหลขึ้น GitHub 100%

### เวอร์ชัน (23 พฤศจิกายน 2569)
- 📍 **เพิ่มระบบปักเลขอาคารบน Google Maps เอง (Custom Building Pinning on Google Maps):**
  - รองรับอาคารครบทั้ง **110 แห่ง** ตามเอกสารผังแม่บททางการของ มรภ.บุรีรัมย์
  - ระบบปักตำแหน่งและลากย้ายหมุดได้อิสระ บันทึกพิกัดจริง (Lat/Lng) ลงในฐานข้อมูล SQLite (`building_pins`) และ LocalStorage อัตโนมัติ
  - **ระบบจำกัดขอบเขตในเขตมหาวิทยาลัย (Campus Boundary Geofencing):** ตรวจสอบพิกัดด้วย Ray-Casting Algorithm 28 จุดพิกัดรอบเขต มรภ.บุรีรัมย์ ป้องกันการปักหมุดนอกเขต พร้อมแจ้งเตือนแบบ Fixed Toast Alert สีแดงชัดเจนทุกระดับการซูม
  - จัดระเบียบปุ่ม "รายชื่ออาคาร (110)" ขึ้นไปอยู่แถบด้านบนสุด และซ่อนปุ่มสลับแผนที่ไม่จำเป็นเมื่อเปิดหน้ารายชื่ออาคาร เพื่อความสะอาดตา
- 🌐 **ปลดล็อกข้อจำกัด IP Address รองรับทุกวงเครือข่ายอย่างอิสระ (Flexible IP Support):**
  - ปรับปรุง `backend/security.py` ให้อนุญาตการลงทะเบียนอุปกรณ์ด้วย IP Address หรือ Hostname ได้ทุกวงเครือข่าย ทั้ง Private Subnet, Public IP และ Localhost/Simulation
- 🗺️ **เตรียมพื้นที่ผังแม่บทพิมพ์เขียวฉบับปรับปรุงใหม่ (Master Blueprint Map Revamp):**
  - เคลียร์แผนที่และหมุดตัวเลข 1-23 เดิมในส่วนผังแม่บทออก เพื่อเตรียมพื้นที่โล่ง (Clean Blank State) รองรับภาพแผนที่ใหม่ที่กำลังจัดทำ
- 🎨 **ปรับแต่งแถบเครื่องมือ Google Maps:**
  - นำปุ่มเปิด Google Maps เต็มจอออก และจัดเรียงปุ่มควบคุมทั้งหมด (ดาวเทียม/แผนที่, ปักเลขอาคาร, ผังแม่บทพิมพ์เขียว) ชิดขวาอย่างเป็นระเบียบ สวยงาม

### เวอร์ชัน (20 พฤศจิกายน 2569)
- 🔐 **ปรับปรุงระบบเข้าสู่ระบบเริ่มต้น (Initial Login Gateway & Logout Flow):**
  - กำหนดให้เปิดโปรแกรม/เว็บมาจะพบกับหน้า **"เข้าสู่ระบบ (Sign In)"** มรภ.บุรีรัมย์ เป็นด่านแรก
  - โหมดจำลอง (Prototype): สามารถกรอกชื่อผู้ใช้และรหัสผ่านใดๆ เพื่อเข้าใช้งานระบบได้ทันทีโดยไม่ต้องพึ่งพาฐานข้อมูลจริง
  - เปลี่ยนปุ่มในแถบด้านบน (Header/Navbar) เป็น **"ออกจากระบบ"** (พร้อมป้ายระบุชื่อผู้ใช้) คลิกแล้วออกจากระบบและนำกลับไปสู่หน้า Login ทันที

### เวอร์ชัน (18 พฤศจิกายน 2569)
- 📡 **เพิ่มระบบตรวจสอบ SNMP v3 (USM - RFC 3414) คู่ขนานกับ SNMP v2c:**
  - ยกระดับความปลอดภัยจากการส่งรหัส Community String แบบ Plaintext ใน v2c เป็นระบบ User-based Security Model (USM) ใน v3
  - รองรับ 3 Security Levels: `authPriv` (ยืนยันตัวตน + เข้ารหัสข้อมูลแพ็กเก็ตด้วย AES-128 แนะนำสูงสุด), `authNoPriv`, `noAuthNoPriv`
  - ทำงานผ่านระบบ Asynchronous RFC 3414 Engine Discovery ตรวจสอบ EngineID และดึงค่า Uptime โดยตรง
  - จัดระเบียบหน้าต่างลงทะเบียนอุปกรณ์ให้มีปุ่มสลับแท็บ v2c / v3 และจัดช่องกรอกแบบ 2 คอลัมน์สมมาตรสวยงาม ไม่ตกบรรทัด
  - อัปเดตสคริปต์ `mock_switch.py` ให้จำลองการตอบสนองได้ทั้ง SNMP v2c และ SNMP v3
- 📖 **เพิ่มระบบคู่มือการใช้งาน (User Manual Modal) ที่ Footer ด้านล่างสุด:**
  - เพิ่มปุ่มลิงก์ "คู่มือการใช้งานระบบ" สไตล์เรียบเนียน ไร้กรอบ ข้าง "เว็บไซต์หลัก bru.ac.th"
  - รวบรวมวิธีใช้งาน 4 หมวดหมู่สำคัญ (ภาพรวม, ผังอาคาร, อุปกรณ์, เหตุการณ์)
  - ล็อกความสูงหน้าต่างคงที่ ไม่เด้งขยายตามเนื้อหา พร้อมเปิดให้ใช้ลูกกลิ้งเมาส์เลื่อนอ่านได้ลื่นไหล
- 🏢 **ตรึงโครงสร้างอาคาร 1–23 ถาวร (Fixed Campus Buildings):**
  - นำปุ่มลบอาคาร (Trash) และปุ่มเพิ่มอาคารออก เพื่อคงจำนวนอาคารตามผังแม่บทมหาวิทยาลัยจริง 23 อาคาร (รวมหอประชุม BRU DOME)
- 🐛 **แก้ไข Z-Index ของ Tooltip ในผังแผนที่:**
  - ปรับปรุง Layer ให้การ์ด Tooltip ลอยอยู่เหนือหมุดตัวเลขอุปกรณ์อย่างถูกต้อง ไม่โดนตัวเลขทับ
- 🛡️ **ยกระดับความปลอดภัยเครือข่ายและการจำกัดวง IP (IP Whitelisting & SSRF Protection):**
  - เพิ่มระบบตรวจสอบ IP Address ใน `backend/security.py` อนุญาตเฉพาะวงเครือข่ายมหาวิทยาลัย (`10.153.0.0/16` และ Private Subnet)
  - บล็อก Public IP ภายนอก และ IP ต้องห้าม เพื่อป้องกันช่องโหว่ SSRF และการสแกนระบบ
  - เพิ่มช่องเลือก **"🧪 ใช้อุปกรณ์จำลองสำหรับทดสอบ (Simulator / Mock Device)"** ในหน้าต่างลงทะเบียนอุปกรณ์ รองรับการทดสอบด้วย `mock_switch.py` และ `mock_devices.py` บน `127.0.0.1`
  - เพิ่มป้ายกำกับสถานะ **`🧪 จำลอง`** ในหน้ารายการอุปกรณ์และหน้าผังอาคาร
- 🎨 **แก้ไขสี Hover ใน Dark Mode:**
  - แก้ไขปุ่มตัวกรองสถานะในหน้าบันทึกเหตุการณ์ (Incidents) ไม่ให้กลืนเป็นสีขาวเมื่อนำเมาส์ไปชี้ในโหมดมืด
  - ปรับปรุงสี Hover บนการ์ดอุปกรณ์ในหน้าแดชบอร์ดและปุ่มเลือกอาคารให้คมชัด
- 🔒 **ปรับปรุงความปลอดภัย `.env.example`:**
  - ลบ Token และ Chat ID ตัวจริงออกจากไฟล์ตัวอย่าง ป้องกันข้อมูลรั่วไหลบน GitHub

### เวอร์ชัน (16 พฤศจิกายน 2569)
- ✨ **เพิ่มระบบ Light / Dark Mode**:
  - กำหนดโหมดสว่าง (Light Mode) สีขาวสะอาดตาเป็นค่าเริ่มต้น
  - เพิ่มปุ่มสลับโหมดกลมลอยตัวมุมขวาล่าง (`fixed bottom-5 right-5`)
  - ปรับ Welcome Banner บน Dashboard ให้เป็นสีสว่างพร้อมเฉดสีม่วง-ทองอ่อนในโหมดสว่าง และสีม่วงเข้มในโหมดมืด
  - ปรับแต่งหน้าผังอาคาร (Campus View), ตารางอุปกรณ์ (Devices), บันทึกเหตุการณ์ (Incidents), หน้าระบบตั้งค่า (Settings) และ Modal ทุกจุดให้รองรับทั้งสองโหมดอย่างไร้รอยต่อ
- 🎨 **ปรับโครงสร้าง Navbar เป็น 2 ระดับ (2-Tier Header)**:
  - แยกแถวแสดงตรามหาวิทยาลัยและสถานะ SLA (แถวบน) ออกจากแถบเมนูนำทาง (แถวล่าง)
  - จัดแถบเมนู 5 หมวดหลักให้อยู่กึ่งกลางหน้าจออย่างสมดุล สวยงาม และเว้นพื้นที่สำหรับฟังก์ชันเพิ่มเติม
- 🧹 **ปรับปรุงความเข้ากันได้ของ CSS**:
  - ตรวจสอบและแทนที่คลาส Tailwind CSS v4 ที่ไม่เป็นมาตรฐาน เพื่อให้แสดงผลได้ถูกต้องและสม่ำเสมอบนเบราว์เซอร์ทุกตัว (Chrome, Edge, Firefox, Safari)

---

## ⚡ เริ่มต้นใช้งาน (Quick Start)

### ข้อกำหนดเบื้องต้น (Prerequisites)
- **Python 3.10+** (แนะนำ 3.12+)
- **Node.js 18+** (สำหรับการ Build Frontend)

### 1. ติดตั้งไลบรารี Backend
```bash
pip install -r backend/requirements.txt
```

### 2. ตั้งค่าไฟล์สภาพแวดล้อม (`.env`) — Super Admin, BRU SSO และ Telegram
คัดลอกไฟล์ `.env.example` เป็น `.env`:
```powershell
copy .env.example .env
```

เปิดไฟล์ `.env` แล้วตั้งค่าในส่วนสำคัญดังนี้ *(ห้ามนำ API Key / Token จริงขึ้น Git)*:

#### 🔐 ก. ตั้งค่า Super Admin และ BRU SSO
```env
# --- BRU SSO Authentication ---
BRU_SSO_API_KEY=your_bru_sso_api_key_here
BRU_SSO_LOGIN_URL=https://sso.bru.ac.th/api/login
BRU_SSO_VERIFY_SSL=false

# --- Super Admin & Access Control (Strict Allowlist) ---
# ใส่ชื่อผู้ใช้ BRU SSO ของ Super Admin ตั้งต้น (คั่นหลายคนด้วยจุลภาค ,)
SUPER_ADMIN_USERS=your_bru_sso_username
ALLOW_OFFLINE_LOGIN=false
JWT_SECRET_KEY=
JWT_EXPIRE_HOURS=24
AGENT_API_KEY=
```
**ขั้นตอนการเพิ่มสิทธิ์ผู้ใช้งานโดย Super Admin:**
1. กำหนดชื่อผู้ใช้ BRU SSO ของผู้ดูแลระบบตั้งต้นใน `SUPER_ADMIN_USERS` (เช่น `user1,user2`)
2. ส่วน `JWT_SECRET_KEY` สามารถ **เว้นว่างไว้ได้** (ระบบจะสุ่มสร้างและบันทึกไว้ใน `.jwt_secret` ให้อัตโนมัติ), `AGENT_API_KEY` เว้นว่างไว้หากใช้ `lab_pc_agent.py` แบบไม่ล็อกคีย์ (หรือส่งคู่กับ `--api-key`), และ `ALLOW_OFFLINE_LOGIN=false` เพื่อป้องกันการล็อกอินแบบไม่ผ่าน BRU SSO (เปิดเป็น `true` เฉพาะตอนต้องการทดสอบแบบ Offline)
3. หลังเปิดเซิร์ฟเวอร์ ให้เข้าสู่ระบบด้วยบัญชีที่ตั้งไว้ใน `SUPER_ADMIN_USERS`
4. กดไปที่แท็บ **"จัดการสิทธิ์ผู้ใช้ (Users)"** เพื่อเพิ่มชื่อผู้ใช้ BRU SSO คนอื่นๆ และกำหนดบทบาท (`SUPER_ADMIN`, `ADMIN`, `VIEWER`) หรือกดระงับสิทธิ์/เปิดใช้งานได้ทันที

#### 📲 ข. ตั้งค่าแจ้งเตือนผ่าน Telegram Bot
```env
# --- Telegram Notification Settings ---
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
TELEGRAM_CHAT_ID=your_telegram_chat_id_here
```
**ขั้นตอนการเตรียมค่า Telegram:**
1. **สร้างบอท:** เปิด Telegram ค้นหา `@BotFather` แล้วพิมพ์คำสั่ง `/newbot` เพื่อรับค่า **Bot Token** มาใส่ใน `TELEGRAM_BOT_TOKEN`
2. **หา Chat ID / Group ID:** ส่งข้อความทักทายบอทที่สร้างไว้ (หรือดึงบอทเข้ากลุ่มช่างเทคนิค) จากนั้นเช็ค ID ผ่าน `@userinfobot` หรือ `@RawDataBot` แล้วนำมาใส่ใน `TELEGRAM_CHAT_ID`
3. **ทดสอบการแจ้งเตือน:** รีสตาร์ตเซิร์ฟเวอร์ แล้วเข้าสู่ระบบในฐานะ `SUPER_ADMIN` หรือ `ADMIN` ไปที่แท็บ **"ตั้งค่า & Telegram"** แล้วกดปุ่ม **"ทดสอบส่งการแจ้งเตือน Telegram"**

### 3. ติดตั้งและ Build Frontend
```bash
cd frontend
npm install
npm run build
cd ..
```

### 4. เริ่มต้นเซิร์ฟเวอร์ UniPulse
```powershell
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
เปิดเบราว์เซอร์ไปที่: **`http://127.0.0.1:8000`** *(ระบบจะสร้างฐานข้อมูลและอาคาร 1–110 ให้อัตโนมัติในการรันครั้งแรก)*

### คำสั่งจัดการฐานข้อมูลเพิ่มเติม (Database Utilities)
- **ล้างฐานข้อมูลให้สะอาด (คงอาคาร 1–110 ตามผังแม่บท):** `python reset_db.py`
- **เติมอาคาร 1–23 ในฐานข้อมูลเดิม (Legacy):** `python seed_buildings.py`
- **นำเข้าข้อมูลตัวอย่างสำหรับสาธิต (Demo Devices & Logs):** `python -m backend.seed_data`

---

## 🧪 การทดสอบระบบ (Testing & Simulation)

### การทดสอบที่ 1: เชื่อมต่ออุปกรณ์จริงด้วย IP ในเครือข่าย
1. คลิกปุ่ม **"+ เพิ่มอุปกรณ์ใหม่"** บนหน้าเว็บ
2. กรอกชื่ออุปกรณ์ และ IP จริงในเครือข่าย (เช่น `10.153.0.10`) และเลือก **อาคาร** ที่ตั้งอยู่
3. เลือกวิธีตรวจสอบเป็น **`PING`** (ค่าเริ่มต้น)
4. กด **"บันทึกอุปกรณ์"** แล้วกดปุ่ม **"Ping"** ที่รายการอุปกรณ์ หรือดูที่เมนู **ผังอาคาร (Campus)**
5. ระบบจะแสดงสถานะ **`UP (ออนไลน์)`** สีเขียวพร้อมค่า Ping (ms) จริงทันที

---

### การทดสอบที่ 2: จำลองสวิตช์ด้วย SNMP v2c และ SNMP v3 (USM — RFC 3414) (`mock_switch.py`)
สคริปต์ `mock_switch.py` จำลองสวิตช์เครือข่ายจริงด้วย `pysnmp` รองรับทั้ง **SNMP v2c** และ **SNMP v3 (USM)** ที่ยืนยันตัวตน (SHA/MD5) และเข้ารหัสข้อมูล (AES-128/DES) ตามมาตรฐาน RFC 3414 พร้อมกันบนพอร์ตเดียว:

1. **เปิด PowerShell อีกหน้าต่าง แล้วรันตัวจำลองสวิตช์:**
   ```powershell
   # แนะนำใช้พอร์ต 1161 เพื่อไม่ต้องเปิด PowerShell แบบ Administrator (หรือเว้น --port เพื่อใช้พอร์ต 161)
   python mock_switch.py --port 1161
   ```
   *(สามารถกำหนดค่าเองเพิ่มเติมได้ เช่น `--community`, `--v3-user`, `--v3-security-level`, `--v3-auth-proto`, `--v3-auth-key`, `--v3-priv-proto`, `--v3-priv-key` — รหัสผ่าน SNMP v3 ต้องยาวอย่างน้อย 8 ตัวอักษรตาม RFC 3414)*

2. **เลือกทดสอบได้ทั้ง 2 โปรโตคอลในหน้าเว็บ (ไม่ต้องติ๊กช่องโหมดจำลอง เพื่อให้ระบบยิงแพ็กเก็ตจริงไปหา `mock_switch.py`):**
   - **แบบที่ 2.1 — ทดสอบ SNMP v2c:**
     - IP Address: `127.0.0.1` | Port: `1161`
     - วิธีตรวจ: **`SNMP`** → แท็บ **`SNMP v2c`** | Community String: `public`
   - **แบบที่ 2.2 — ทดสอบ SNMP v3 (USM — ยืนยันตัวตน + เข้ารหัสจริง):**
     - IP Address: `127.0.0.1` | Port: `1161`
     - วิธีตรวจ: **`SNMP`** → แท็บ **`SNMP v3 (USM)`**
     - Security Level: **`authPriv`** | Username: `admin`
     - Auth Protocol: **`SHA`** | Auth Password / Key: `AuthPass123`
     - Privacy Protocol: **`AES`** | Privacy Password / Key: `PrivPass123`
   - กด **"ลงทะเบียนอุปกรณ์"** → ระบบจะแสดงสถานะ **`UP (ออนไลน์)`** พร้อม **Uptime ~14 วัน** และ `EngineID` จริงจากตัวจำลอง

3. **ทดสอบความปลอดภัย & การแจ้งเตือน (Negative Test + Failover):**
   - **ทดสอบกรอกรหัสผิด (USM Verification):** กดแก้ไขอุปกรณ์ SNMP v3 แล้วเปลี่ยน Auth Key หรือ Priv Key ให้ผิด 1 ตัว จากนั้นกดปุ่ม **Ping** → ระบบจะปฏิเสธการเชื่อมต่อจริงและแสดงสาเหตุชัดเจนในหน้าต่างวิเคราะห์ปัญหา (`SNMP v3 Auth Failed` หรือ `SNMP v3 Decryption Failed`)
   - **ทดสอบอุปกรณ์ดับ & กู้คืน:** กด `Ctrl + C` เพื่อปิด `mock_switch.py` → เมื่อตรวจไม่พบครบ 2 รอบ สถานะจะเปลี่ยนเป็น **`DOWN`**, เปิด **Incident** และส่งแจ้งเตือนเข้า **Telegram** ทันที และจะกู้คืนเป็น **`UP`** พร้อมปิด Incident อัตโนมัติเมื่อเปิดสคริปต์ใหม่

---

### การทดสอบที่ 3: จำลอง Switch & WiFi AP พร้อมทดสอบป้าย `!` บนแผนที่ (`mock_devices.py`)
สคริปต์ Interactive CLI Simulator สำหรับทดสอบสลับสถานะอุปกรณ์สองตัวพร้อมกัน:

1. **เพิ่มอุปกรณ์ทดสอบทั้ง 2 ตัวในหน้าเว็บ** (แนะนำให้เลือกอยู่ **อาคารเดียวกัน** เพื่อทดสอบบนผังแผนที่):
   - **ตัวที่ 1 (Switch):** ประเภท `NETWORK_SWITCH`, IP `127.0.0.1`, วิธีตรวจ **`SNMP`**, พอร์ต **`161`**, Community `public`
   - **ตัวที่ 2 (WiFi AP):** ประเภท `ACCESS_POINT`, IP `127.0.0.1`, วิธีตรวจ **`SNMP`**, พอร์ต **`162`**, Community `public`
2. **เปิด PowerShell รันคำสั่งจำลอง:**
   ```powershell
   python mock_devices.py
   ```
3. **กดปุ่มคีย์ลัดบนคีย์บอร์ดในหน้าต่างโปรแกรมจำลอง:**
   - กด **`[1]`** : สลับสถานะ Switch (พอร์ต `161`) ระหว่าง **ONLINE <-> OFFLINE**
   - กด **`[2]`** : สลับสถานะ WiFi AP (พอร์ต `162`) ระหว่าง **ONLINE <-> OFFLINE**
   - กด **`[3]`** : จำลอง Switch ไฟกระชาก/รีบูต (รีเซ็ต Uptime กลับเป็น `0s`)
   - กด **`[4]`** : จำลอง WiFi AP ไฟกระชาก/รีบูต (รีเซ็ต Uptime กลับเป็น `0s`)
   - กด **`[s]`** : แสดงสรุปสถานะปัจจุบันของอุปกรณ์จำลอง
   - กด **`[q]`** : ออกจากโปรแกรมจำลอง
4. **สังเกตผลบนผังแผนที่:** ไปที่เมนู **ผังอาคาร (Campus)** แล้วกด `[1]` เพื่อปิด Switch -> บนหมายเลขอาคารนั้นในผังแผนที่จะขึ้นสัญลักษณ์ **`!`** สีแดงกระพริบเตือน และเมื่อคลิกที่เลขอาคารจะเห็นอุปกรณ์ตัวนั้นขึ้น **`DOWN (ขาดการเชื่อมต่อ)`** ทันที!

---

## 📁 โครงสร้างโปรเจกต์ (Project Structure)

```text
unipulse/
├── agent/
│   ├── lab_pc_agent.py          # Script สำหรับส่ง Telemetry (CPU/RAM/Disk) จากเครื่องแล็บ
│   └── README.md
├── backend/
│   ├── main.py                  # FastAPI entrypoint, Lifespan auto-seeding & SPA serving
│   ├── config.py                # Environment configuration & defaults
│   ├── auth_utils.py            # HS256 JWT token utilities, Strict Allowlist & RBAC dependencies
│   ├── database.py              # SQLAlchemy async engine & session
│   ├── models.py                # Building, Room, Device, HealthLog, Incident, CustomPin, AuthorizedUser models
│   ├── schemas.py               # Pydantic v2 schemas
│   ├── init_defaults.py         # Auto-seed อาคาร 1–110 เมื่อเริ่มต้นระบบด้วยฐานข้อมูลว่าง
│   ├── seed_data.py             # Seed demo university buildings, devices & incidents
│   ├── requirements.txt
│   ├── monitor/
│   │   ├── checker.py           # Thread-safe Ping, SNMP v2c, TCP Port, HTTP, PJLink checkers
│   │   └── scheduler.py         # Background periodic loop, uptime & recovery handling
│   ├── alerts/
│   │   └── telegram_notify.py   # Asynchronous Telegram Bot notification dispatcher
│   └── routers/
│       ├── auth.py              # BRU SSO login, JWT /me & Super Admin user management (/api/v1/auth/*)
│       ├── devices.py           # Device CRUD, manual ping, telemetry, logs & incidents
│       ├── locations.py         # Campus buildings, custom GPS pins & Google Maps link resolver
│       ├── incidents.py         # Incident acknowledge & resolution
│       ├── stats.py             # Dashboard statistics & SLA analytics
│       └── settings.py          # System settings & test alerts
├── frontend/
│   ├── public/
│   │   └── campus-map.jpg       # รูปภาพผังแม่บทมหาวิทยาลัยราชภัฏบุรีรัมย์ (ปี 2570)
│   ├── src/
│   │   ├── data/
│   │   │   ├── campusMapPins.ts     # พิกัดหมุดอาคาร 130 จุดบนผังแม่บทพิมพ์เขียว
│   │   │   └── googleMapPins.ts     # พิกัดหมุดอาคาร 130 จุดบน Google Maps
│   │   ├── components/
│   │   │   ├── CampusMap.tsx        # Interactive Campus Map พร้อมหมุด 130 จุด, Zoom & GPS pins
│   │   │   ├── GoogleCampusMap.tsx  # Google Maps Live Satellite Embed & GPS pins
│   │   │   ├── CoordinatePinModal.tsx # หน้าต่างกรอกพิกัด Lat/Lng หรือวางลิงก์ Google Maps
│   │   │   ├── CampusView.tsx       # หน้าผังอาคาร (สลับ Blueprint / Google Maps / Grid) และสรุปรายอาคาร
│   │   │   ├── DashboardView.tsx    # Live matrix, KPI cards & quick ping check
│   │   │   ├── DevicesView.tsx      # ตารางจัดการอุปกรณ์ ค้นหา กรอง และ Export CSV
│   │   │   ├── DeviceModal.tsx      # ฟอร์มเพิ่ม/แก้ไขข้อมูลอุปกรณ์
│   │   │   ├── DeviceGraph.tsx      # Interactive SVG Performance & Latency Area Chart
│   │   │   ├── DeviceLogsModal.tsx  # หน้าต่างดูกราฟ ประวัติ Downtime และ Log สด
│   │   │   ├── IncidentsView.tsx    # จัดการเหตุการณ์ขัดข้องและบันทึกผลแก้ไข
│   │   │   ├── Navbar.tsx           # แถบนำทางหลักและตัวแจ้งเตือนสถานะ
│   │   │   ├── SettingsView.tsx     # ตั้งค่าเวลาตรวจสอบและเชื่อมต่อ Telegram Bot
│   │   │   ├── UserManualModal.tsx  # หน้าต่างคู่มือการใช้งานระบบ (5 หมวดหมู่หลัก)
│   │   │   ├── UsersView.tsx        # หน้าจัดการผู้มีสิทธิ์เข้าระบบสำหรับ Super Admin
│   │   │   └── LoginView.tsx        # หน้าจอเข้าสู่ระบบ BRU SSO (Buriram Rajabhat University Single Sign-On)
│   │   ├── utils/
│   │   │   ├── date.ts              # จัดรูปแบบวันเวลาไทย (GMT+7) และคำนวณระยะเวลา
│   │   │   ├── coordinateParser.ts  # แปลงพิกัดหลายรูปแบบ (Decimal, DMS, Google Maps URL)
│   │   │   └── geoToBlueprint.ts    # แปลงพิกัด Lat/Lng เป็นตำแหน่ง % บนผังแม่บท
│   │   ├── api.ts               # Frontend API client
│   │   ├── types.ts             # TypeScript interfaces
│   │   └── App.tsx              # Main application layout & polling
│   └── package.json
├── mock_devices.py              # Interactive Switch (161) & WiFi AP (162) CLI simulator
├── mock_switch.py               # Dedicated SNMP Switch simulator (v2c & real RFC 3414 v3 USM)
├── seed_buildings.py            # สคริปต์เพิ่มอาคาร 1–23 เข้าฐานข้อมูลที่มีอยู่ (Legacy)
├── reset_db.py                  # สคริปต์ล้างฐานข้อมูลและสร้างอาคาร 1–110 เริ่มต้น
├── docker-compose.yml           # Production Docker deployment
├── Dockerfile                   # Multi-stage production container build
├── .env.example                 # Example environment file
└── LICENSE                      # MIT License
```

---

## 📜 ใบอนุญาต (License)

โครงการนี้เผยแพร่ภายใต้ใบอนุญาต **[MIT License](LICENSE)** — คุณสามารถนำไปใช้งาน แก้ไข หรือต่อยอดในสถาบันการศึกษาของคุณได้อย่างอิสระโดยไม่มีค่าใช้จ่าย
