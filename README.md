# Resume into profile

เข้าสู่ระบบด้วย Google แล้วอัปโหลดเรซูเม่ PDF ระบบจับทักษะทั้งไทยและอังกฤษ ตรวจแก้ แล้วได้หน้าโปรไฟล์

```
อัปโหลด PDF ─▶ อ่านข้อความ ─▶ จับ keyword ─▶ ผู้ใช้ตรวจแก้ ─▶ /u/[slug]
```

## เริ่มใช้

ต้องมี Node 22.18 ขึ้นไป

1. สร้าง project ใน [Neon](https://console.neon.tech) เลือก region Singapore
2. สร้าง OAuth client แบบ Web application ใน [Google Cloud](https://console.cloud.google.com/auth/clients) ใส่ redirect URI เป็น `http://127.0.0.1:3000/api/auth/callback/google` ถ้าแอปอยู่ในโหมด Testing ให้เพิ่มอีเมลตัวเองเป็น test user
3. ติดตั้ง และสร้างไฟล์ `.env.local`

```bash
npm install
cp .env.example .env.local
```

4. เปิด `.env.local` ใส่ค่าให้ครบ คำอธิบายอยู่ในไฟล์ แล้วเปิดแอป

```bash
npm run db:migrate           # สร้างตาราง ทำซ้ำเมื่อมี migration ใหม่
npm run dev
```

เปิด http://127.0.0.1:3000 แล้วลองกับ `test/fixtures/thai-resume.pdf` ต้องพิมพ์ `127.0.0.1` ไม่ใช่ `localhost` เพราะ cookie ของสองชื่อนี้แยกกัน

ห้ามส่งหรือ commit ค่าใน `.env.local` ใครได้ไปจะเปิดข้อมูลของผู้ใช้ทุกคนได้

## ทดสอบ

```bash
npm run check                    # lint, typecheck, Vitest, build
npx playwright install chromium  # ครั้งแรกครั้งเดียว
npm run db:start                 # Postgres สำหรับ test ต้องเปิด Docker ก่อน
npm run test:db                  # สิทธิ์ข้อมูล และ login
npm run test:e2e                 # Playwright หลัง build แล้ว
```

Test ใช้ Postgres บนเครื่องเสมอ ไม่อ่าน `.env.local` จึงไม่แตะข้อมูลจริง

## ใช้อะไร

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, Neon (Postgres), Drizzle ORM, Better Auth, unpdf, zod, Vitest และ Playwright

## ข้อจำกัดตอนนี้

- จับได้เฉพาะคำใน `lib/keywords.ts` ไม่ได้ใช้ AI อ่านเรซูเม่
- PDF ที่เป็นภาพสแกนอ่านไม่ได้
- หนึ่งบัญชีมีหนึ่งโปรไฟล์ อัปโหลดใหม่คือแทนที่ของเดิม
- โปรไฟล์เริ่มเป็นส่วนตัว เจ้าของกดแชร์และหยุดแชร์ได้ทุกเมื่อ
- ระหว่างที่แชร์ คนที่มีลิงก์เปิดหน้าโปรไฟล์ได้โดยไม่ต้อง login เห็นแค่ชื่อ ตำแหน่งงาน และทักษะ ไม่เห็นอีเมล
- login อยู่ได้ 30 วัน แล้วต้องเข้าสู่ระบบใหม่
- ยังไม่ได้ deploy แอปเปิดได้จากเครื่องที่รันเท่านั้น (`--hostname 127.0.0.1` ใน `package.json`)

## เอกสาร

| ไฟล์ | เนื้อหา |
|---|---|
| [AGENTS.md](AGENTS.md) | กฎของโปรเจกต์ สำหรับคนและ AI |
| [DESIGN.md](DESIGN.md) | สี ตัวอักษร และสิ่งที่ห้ามทำ |
| [docs/WORKFLOW.md](docs/WORKFLOW.md) | ขั้นตอนทำงาน และ AI review |
| [docs/superpowers/plans](docs/superpowers/plans) | แผนงาน |
