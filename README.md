# Resume into profile

อัปโหลดเรซูเม่ PDF ระบบจับทักษะทั้งไทยและอังกฤษ ตรวจแก้ แล้วได้หน้าโปรไฟล์

```
อัปโหลด PDF ─▶ อ่านข้อความ ─▶ จับ keyword ─▶ ผู้ใช้ตรวจแก้ ─▶ /u/[slug]
```

## เริ่มใช้

ต้องมี Node 22.18 ขึ้นไป

```bash
npm install
npm run dev
```

เปิด http://127.0.0.1:3000 แล้วลองกับ `test/fixtures/thai-resume.pdf`

## ทดสอบ

```bash
npm run check                    # lint, typecheck, Vitest, build
npx playwright install chromium  # ครั้งแรกครั้งเดียว
npm run test:e2e                 # Playwright
```

## ใช้อะไร

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, unpdf, zod, Vitest และ Playwright

## ข้อจำกัดตอนนี้

- จับได้เฉพาะคำใน `lib/keywords.ts` ไม่ได้ใช้ AI อ่านเรซูเม่
- PDF ที่เป็นภาพสแกนอ่านไม่ได้
- เก็บข้อมูลเป็นไฟล์ใน `.data/profiles` จึงใช้ได้บนเครื่องเดียว ถ้าจะ deploy ต้องเปลี่ยนเป็น database ที่ `lib/profile-store.ts`
- แอปเปิดได้จากเครื่องที่รันเท่านั้น (`--hostname 127.0.0.1` ใน `package.json`) เพราะยังไม่มี login
- ไม่มีระบบ login คนที่มีลิงก์เปิดหน้าโปรไฟล์ได้ อีเมลไม่แสดงบนหน้านั้น

## เอกสาร

| ไฟล์ | เนื้อหา |
|---|---|
| [AGENTS.md](AGENTS.md) | กฎของโปรเจกต์ สำหรับคนและ AI |
| [DESIGN.md](DESIGN.md) | สี ตัวอักษร และสิ่งที่ห้ามทำ |
| [docs/WORKFLOW.md](docs/WORKFLOW.md) | ขั้นตอนทำงาน และ AI review |
| [docs/superpowers/plans](docs/superpowers/plans) | แผนงาน |
