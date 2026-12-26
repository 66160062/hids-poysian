# 12-factor audit

ให้คะแนน HIDS ตาม [12 factors](https://12factor.net) ข้อละ 0–10 ต่ำกว่า 7 ถือว่าต่ำและต้องแก้

- คะแนน "ก่อน" วัดที่ commit `1f540e4` เลขบรรทัดในหัวข้อ "ก่อน" อ้างอิง commit นี้
- คะแนน "หลัง" วัดที่ commit `fc2f6b1` เลขบรรทัดในหัวข้อ "หลัง" อ้างอิง commit นี้
- คะแนนเป็นการประเมินจากโค้ดใน repo และผลทดสอบในเครื่อง ไม่ได้เข้าไปดูค่าจริงบน Render หรือ Supabase

| Factor | ก่อน | หลัง | Commit |
| --- | :-: | :-: | --- |
| I. Codebase | 9 | 9 | |
| II. Dependencies | 7 | 7 | |
| III. Config | **4** | 9 | `e0d21a9` |
| IV. Backing services | **6** | 8 | `3b69ea5` |
| V. Build, release, run | **6** | 8 | `1a0d80d` |
| VI. Processes | **5** | 7 | `19c1496`, `fc2f6b1` |
| VII. Port binding | 9 | 9 | |
| VIII. Concurrency | **4** | 7 | `7ccabb4` |
| IX. Disposability | **3** | 7 | `eb0028d` |
| X. Dev/prod parity | **4** | 7 | `d3bfcbe` |
| XI. Logs | 8 | 8 | |
| XII. Admin processes | **5** | 8 | `559f7b5` |

## I. Codebase: 9 → 9

- repo เดียวมีทั้ง `backend/` และ `Frontend/` และทุก environment ใช้โค้ดชุดเดียวกัน
- เพิ่มคะแนนได้โดยเก็บการตั้งค่า deploy ไว้ใน repo (เช่น `render.yaml`) ตอนนี้ค่าอยู่ใน dashboard ของ Render เท่านั้น

## II. Dependencies: 7 → 7

- มี lockfile ทั้งสามชุดและ CI ใช้ `npm ci` (`.github/workflows/ci.yml:33`)
- backend import `multer` ตอนรัน (`backend/src/defects/defects.controller.ts:23`) แต่ `backend/package.json` ไม่ได้ประกาศไว้ ใช้ได้เพราะ `@nestjs/platform-express` ติดตั้งมาให้
- เพิ่มคะแนนได้โดยประกาศ `multer` และใส่ `engines` ใน `backend/package.json`

## III. Config: 4 → 9

**ก่อน**

- ไม่มีการตรวจ environment ตอนเริ่มทำงาน ยกเว้น `JWT_SECRET` (`backend/src/auth/auth.module.ts:34`)
- ถ้าลืมตั้งค่า ลิงก์ที่ส่งลูกค้าและหน้าที่ใช้สร้าง PDF จะชี้ไป `localhost` เงียบๆ (`backend/src/auth/auth.service.ts:94`, `backend/src/reports/reports.service.ts:842`)
- README มี `SMTP_SECURE` ที่ไม่มีโค้ดอ่าน (`README.md:87`) แต่ขาด `LINK_BASE_URL` และ `FRONTEND_URL`

**หลัง**

- backend ตรวจตัวแปรทุกตัวตอนเริ่มทำงาน และบอกปัญหาทั้งหมดในครั้งเดียวโดยไม่พิมพ์ค่า (`backend/src/config/env.validation.ts:69`)
- `backend/.env.example` อธิบายทุกตัวแปร มี test เทียบกับโค้ดให้ตรงกันเสมอ (`backend/src/config/env.validation.spec.ts:75`)

เพิ่มคะแนนได้โดยให้ Frontend ตรวจ `VITE_API_URL` ตอน build

## IV. Backing services: 6 → 8

**ก่อน**

- `SMTP_PORT` เป็น string เสมอ เงื่อนไข `port === 465` จึงไม่เคยเป็นจริง (`backend/src/mail/mail.service.ts:27`, `:43`) เปลี่ยนไปใช้ผู้ให้บริการที่ใช้ port 465 ไม่ได้
- รายงานโหลดรูป "ไม่มีรูป" จาก Supabase ของ production ในทุก environment (`Frontend/src/components/DefectReport.vue:872`)

**หลัง**

- port 465 ใช้ TLS ได้ (`backend/src/mail/mail.service.ts:27`)
- เปลี่ยนรูปได้ด้วย `VITE_UNKNOWN_DEFECT_IMAGE_URL` (`Frontend/src/components/DefectReport.vue:872`)

เพิ่มคะแนนได้โดยย้ายชื่อ bucket (`backend/src/storage/storage.service.ts:7`) ไปเป็น environment variable

## V. Build, release, run: 6 → 8

**ก่อน**

- migration รันตอน server เริ่มทำงาน (`backend/src/database/typeorm.config.ts:132`) คำสั่ง release มีอยู่ (`backend/package.json:27`) แต่ไม่มีอะไรเคยรันมัน
- log ไม่บอกว่ากำลังรัน release ไหน

**หลัง**

- ชุด e2e รัน build, release และ run แยกกันตามลำดับจริง (`backend/test/support/stack.ts:160`)
- log ตอนเริ่มบอก commit (`backend/src/main.ts:33`)
- ถ้าไม่มีขั้น release server ยังรัน migration ให้เองเหมือนเดิม

เพิ่มคะแนนได้โดยตั้งขั้น release บน Render (ดูข้อ 3 ด้านล่าง)

## VI. Processes: 5 → 7

**ก่อน**

- คิวสร้าง PDF อยู่ในหน่วยความจำ (`backend/src/reports/reports.service.ts:51`, `:56`, `:59`) restart แล้วงานหาย PDF ค้างเป็นฉบับเก่าจนกว่าจะมีคนเปิดรายงานหรือ sweep รายชั่วโมงมาเจอ

**หลัง**

- ตอนปิด server จดรอบที่ยังสร้าง PDF ไม่เสร็จลงฐานข้อมูล (`backend/src/reports/reports.service.ts:169`)
- process ถัดไปหารอบเหล่านั้นสองครั้งหลัง boot คือที่ 5 วินาทีและ 5 นาที แล้วสร้างต่อ (`:194`)
- process ที่ตั้ง `DISABLE_REPORT_SWEEP=true` ไม่ทำทั้งสองอย่าง (`:104`) งานค้างต้องรอ `npm run reports:sweep` ซึ่งทำได้ครั้งละไม่เกิน 3 รอบ

เพิ่มคะแนนได้โดยเก็บคิวไว้ในฐานข้อมูลตั้งแต่ตอนสั่งงาน ตอนนี้ถ้า process ถูก kill ทันทีหรือเปิด flag ไว้ ต้องรอ sweep รายชั่วโมง

## VII. Port binding: 9 → 9

- NestJS เปิด HTTP server เองและอ่าน port จาก `PORT` (`backend/src/main.ts:31`)
- เพิ่มคะแนนได้โดยมี health check ที่ตรวจฐานข้อมูลด้วย ตอนนี้มีแค่ `GET /`

## VIII. Concurrency: 4 → 7

**ก่อน**

- ตัวกันงานซ้อนใช้ได้ใน process เดียว ถ้าสอง instance สร้าง PDF รอบเดียวกัน ทั้งคู่จะเซฟทับกัน (`backend/src/reports/reports.service.ts:478`) และเหลือไฟล์ขยะใน storage
- ทุก instance รัน sweep ของตัวเอง (`:89`)

**หลัง**

- instance ที่เซฟทีหลังลบไฟล์ของตัวเองและใช้ไฟล์ของอีกฝ่าย (`backend/src/reports/reports.service.ts:568`) มี e2e ที่รันสอง process พร้อมกัน
- `npm run reports:sweep` แยก sweep ออกจาก web ได้ (`backend/package.json:16`)

เพิ่มคะแนนได้โดยแยก Chromium ไปอยู่ใน worker ตอนนี้ยังใช้หน่วยความจำก้อนเดียวกับ API

## IX. Disposability: 3 → 7

**ก่อน**

- ไม่มี `enableShutdownHooks` (`backend/src/main.ts`) SIGTERM จึงตัดงานทันที `onModuleDestroy` (`backend/src/reports/reports.service.ts:101`) ไม่เคยทำงาน
- อีเมลอนุมัติส่งแบบไม่รอผล (`backend/src/inspection-rounds/inspection-rounds.service.ts:1304`) deploy ทับจังหวะนั้น ลูกค้าไม่ได้อีเมลและไม่มี log

**หลัง**

- รออีเมลไม่เกิน 15 วินาที (`backend/src/inspection-rounds/inspection-rounds.service.ts:1330`) แล้วรอ PDF อีกไม่เกิน 10 วินาที (`backend/src/reports/reports.service.ts:154`) รวมแล้วไม่เกิน 30 วินาทีที่ Render ให้
- ถ้าอีเมลไม่ทัน log บอกเลขรอบ

เพิ่มคะแนนได้โดยเก็บอีเมลที่ต้องส่งไว้ในฐานข้อมูลแล้วส่งซ้ำได้ ตอนนี้อีเมลที่ใช้เวลาเกิน 15 วินาทียังหาย แต่มี log ให้ตามส่ง

## X. Dev/prod parity: 4 → 7

**ก่อน**

- development ใช้ `synchronize` ส่วน production ใช้ migration (`backend/src/database/typeorm.config.ts:129`)
- ไม่มี migration ที่สร้างตารางชุดแรก สร้างฐานข้อมูลเปล่าแบบ production ไม่ได้ (Postgres error 42P01)
- CI ไม่มี e2e

**หลัง**

- ทุก environment ใช้ migration ชุดเดียวกัน (`backend/src/database/typeorm.config.ts:130`) มี test สร้างฐานข้อมูลเปล่าแล้วเทียบกับ entity (`backend/test/migrations.e2e-spec.ts`)
- มี Postgres 16 ในเครื่องผ่าน `compose.yaml` และ CI รัน e2e ทั้ง backend และเบราว์เซอร์ (`.github/workflows/ci.yml:59`)

เพิ่มคะแนนได้โดยเลิกใช้ Supabase ของ production ใน `backend/.env` ของเครื่อง dev (ดูข้อ 5)

## XI. Logs: 8 → 8

- เขียน log ออก stdout ผ่าน Nest `Logger` ไม่มีไฟล์ log
- มี `console.error` หนึ่งจุด (`backend/src/defect-categories/defect-categories.service.ts:27`) และ log มีอีเมลลูกค้า (`backend/src/mail/mail.service.ts:89`)
- เพิ่มคะแนนได้โดยใช้ log แบบ JSON และไม่เขียนอีเมลลูกค้าลง log

## XII. Admin processes: 5 → 8

**ก่อน**

- สร้าง admin คนแรกได้ด้วย SQL เท่านั้น
- script สองตัวมีค่าเชื่อมต่อฐานข้อมูลของตัวเอง (`backend/scripts/migrate-house-plans.ts:22`, `backend/scripts/mock-defects-round.ts:64`)

**หลัง**

- `npm run admin:create` รันจาก `dist/` ด้วยค่าเดียวกับ server (`backend/package.json:15`)
- script ใช้ DataSource เดียวกัน และการเชื่อมต่อไม่แก้ schema เอง (`backend/src/database/data-source.ts:32`)

เพิ่มคะแนนได้โดยย้ายไฟล์ SQL ใน `backend/scripts/` ที่ยังใช้อยู่ไปเป็น migration

## สิ่งที่ต้องทำบนระบบจริง

โค้ดใน repo ทำแทนไม่ได้ ทำข้อ 1 และ 2 ก่อน deploy

1. **ตรวจ environment บน Render** เปิด backend service → Environment แล้วดูว่ามีครบ:
   - `NODE_ENV=production`, `FRONTEND_URL`, `LINK_BASE_URL`, `JWT_SECRET`
   - `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

   ถ้าขาดหรือผิดรูปแบบ server ใหม่จะไม่เริ่มทำงาน และ log บอกชื่อตัวแปร ถ้าเดิมไม่ได้ตั้ง `NODE_ENV=production` แปลว่า `synchronize` เคยทำงานกับฐานข้อมูลจริง และ `DB_SSL` จะเปลี่ยนเป็นเปิดเมื่อตั้งค่านี้
2. **สำรองฐานข้อมูล** ใน Supabase → Database → Backups หรือใช้ `pg_dump` การ deploy ครั้งแรกจะรัน `InitialSchema` ซึ่งไม่แก้ตารางที่มีอยู่ เพิ่มแค่หนึ่งแถวในตาราง `migrations`
3. **แยกขั้น release (ไม่บังคับ)** ถ้า plan ของ Render รองรับ Pre-Deploy Command ให้ใส่ `npm run migration:run:prod` (root directory เป็น `backend`) แล้วตั้ง `DB_MIGRATIONS_RUN=false`
4. **ก่อนเพิ่มเป็นหลาย instance** สร้าง Render Cron Job ที่รัน `npm run reports:sweep` ทุกชั่วโมงด้วย environment เดียวกัน แล้วตั้ง `DISABLE_REPORT_SWEEP=true` ที่ web service ห้ามตั้ง flag โดยไม่มี Cron Job เพราะเมื่อเปิด flag งานนี้เป็นตัวเดียวที่สร้าง PDF ที่ค้างจากการ restart ต่อ PDF จึงอาจล้าหลังได้ถึงหนึ่งชั่วโมง หรือนานกว่านั้นถ้าค้างเกิน 3 รอบ
5. **แยกฐานข้อมูล dev** เปลี่ยน `DB_*` และ `SUPABASE_*` ใน `backend/.env` ของแต่ละเครื่องจาก production เป็น `docker compose up -d` และ Supabase project สำหรับ dev ระหว่างที่ยังใช้ร่วมกัน ให้ตั้งสองตัวนี้ในเครื่อง dev:
   - `DISABLE_REPORT_SWEEP=true` ไม่อย่างนั้นเครื่อง dev จะสร้าง PDF ผ่านหน้า localhost ทับรายงานจริง
   - `DB_MIGRATIONS_RUN=false` ไม่อย่างนั้นการเปิด branch ที่มี migration ใหม่จะแก้ฐานข้อมูลจริง

   สองตัวนี้ไม่ได้กันทุกอย่าง การแก้ข้อมูลหรือเปิดรายงานที่ล้าหลังผ่าน backend ในเครื่องยังสร้าง PDF ทับของจริงได้
6. **เทียบเวอร์ชัน Postgres** รัน `select version();` ใน Supabase SQL Editor ถ้าไม่ใช่ 16 ให้แก้ image ใน `compose.yaml` และ `.github/workflows/ci.yml`
7. **บังคับ CI** เพิ่ม job `e2e` เป็น required check ของ branch `main` บน GitHub
