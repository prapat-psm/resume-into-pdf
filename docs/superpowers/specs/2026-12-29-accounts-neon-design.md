# Design: บัญชีผู้ใช้และ database (Neon + Drizzle)

สถานะ: อนุมัติแล้ว 2026-12-29 โดยเลือก Better Auth แทนแผน Supabase ใน PR 3 ซึ่งจะปิดโดยไม่ merge

## ทำไม

ตอนนี้ข้อมูลอยู่เป็นไฟล์ในเครื่อง และไม่มี login เป้าหมายคือให้แต่ละคนมีหน้าโปรไฟล์ของตัวเอง แก้และลบได้ โดยไม่มีใครเห็นข้อมูลที่ไม่ควรเห็น เจ้าของโปรเจกต์เลือก Neon, Better Auth และ Drizzle แทน Supabase

## สิ่งที่ผู้ใช้จะเจอ (เหมือนแผนเดิม)

```
ยังไม่ login     หน้าแรก ─▶ [เข้าสู่ระบบด้วย Google]
login แล้ว       หน้าแรก ─▶ อัปโหลด ─▶ ตรวจแก้ ─▶ /u/[slug]
กลับมาอีกครั้ง    หน้าแรก: เปิดดู · อัปโหลดใหม่ · ลบบัญชีและข้อมูล
คนที่ได้ลิงก์     /u/[slug] เห็นชื่อและทักษะ ไม่ต้อง login
```

หนึ่งบัญชีมีหนึ่งหน้า อัปโหลดใหม่คือแทนที่ของเดิม ลิงก์เดิมยังใช้ได้ ลบแล้วตอบ 404 ทันที

เพิ่มเมื่อ 2027-01-01: การลบคือลบทั้งบัญชี รวมชื่อและอีเมลในตาราง `user` และหน้าแรกแสดงอีเมลของบัญชีที่ login

เพิ่มเมื่อ 2027-01-02: ลิงก์เป็น `/u/[name]-[position]-[uuid]` และหน้า public แสดงตำแหน่งงานด้วย โปรไฟล์ที่มีอยู่แล้วคงลิงก์เดิม

## อะไรเปลี่ยนจากแผน Supabase

| เรื่อง | Supabase | แผนนี้ |
|---|---|---|
| ใครกันสิทธิ์ | database (RLS) | **โค้ดเรา** ใน `lib/profile-store.ts` |
| ทางเข้าข้อมูล | แอป และ REST ที่เปิดสาธารณะ | แอปทางเดียว ไม่มี REST ให้ยิงตรง |
| ความลับในแอป | ไม่มี | `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET` |
| ตาราง | เขียน SQL เอง | เขียนเป็น TypeScript แล้ว Drizzle สร้าง SQL |
| `proxy.ts` | ต้องมีเพื่อต่ออายุ session | ไม่ต้องมี session อยู่ได้ 30 วันนับจาก login |
| Database สำหรับ test | Supabase หลาย container | Postgres container เดียว |

ข้อที่ต้องระวังที่สุดคือแถวแรก ถ้า query ลืมกรองเจ้าของ ข้อมูลจะรั่ว ไม่มีด่านที่สองช่วยกัน จึงบังคับว่า

- function ที่อ่านหรือแก้ข้อมูลเต็มรับ `ownerId` เป็นตัวแรกเสมอ และ `ownerId` มาจาก session เท่านั้น
- `getPublic` select แค่ `name` กับ `skills`
- มี test ที่ใช้สองบัญชีกับ Postgres จริงทุก function

## ทางเลือกที่พิจารณา

### ตัวจัดการ login

| ทาง | ได้ | เสีย |
|---|---|---|
| Auth.js v5 | ตัวอย่างและบทความเยอะ | v5 ยังเป็น beta (`5.0.0-beta.32`) ทีม Better Auth ดูแลต่อ โดยเน้น security patch และเรื่องด่วน และแนะนำให้โปรเจกต์ใหม่ใช้ Better Auth |
| **Better Auth 1.7 (เลือก)** | เป็น stable, พัฒนาต่อเนื่อง, ใช้กับ Drizzle ได้ | ใหม่กว่า ตัวอย่างน้อยกว่า |

ที่มา: [Auth.js joins Better Auth](https://better-auth.com/blog/authjs-joins-better-auth) (22 ก.ย. 2025) และ [Security update July 2026](https://better-auth.com/blog/security-update-july-2026) สองตัวนี้ต่างกันที่ตาราง login ใน Task 1, Task 3 และตัวช่วย login ใน test ของ Task 5

### Session

เก็บใน database ไม่ใช้ JWT เพราะยกเลิกได้ทันที แลกกับการอ่าน database เพิ่มหนึ่งครั้งต่อหน้า

### ตัวเชื่อม database

ใช้ `pg` ผ่าน `drizzle-orm/node-postgres` กับ pooled connection string ของ Neon โค้ดเดียวกันใช้ได้ทั้งบนเครื่อง ใน CI และกับ Neon จริง ไม่ใช้ driver HTTP ของ Neon เพราะต่อกับ Postgres ธรรมดาตรง ๆ ไม่ได้

## ข้อจำกัดของ Neon แผนฟรี

1 GB ต่อ project, 100 CU-hours ต่อเดือน พักเองเมื่อไม่มีคนใช้ 5 นาที แล้วตื่นเองเมื่อมี request การเปิดครั้งแรกหลังพักจึงช้ากว่าปกติ ([Neon plans](https://neon.com/docs/introduction/plans.md) เช็กเมื่อ 2026-12-29)

## ไม่ทำในรอบนี้

Deploy, ใช้ AI อ่านเรซูเม่, OCR, เก็บไฟล์ PDF, ย้ายไฟล์ JSON เดิม

## สิ่งที่ห้ามเกิด

- คนหนึ่งอ่าน แก้ หรือลบข้อมูลของอีกคนได้
- email ออกไปหน้า public หรืออยู่ใน log
- ความลับเข้า repo หรือไปถึง browser
- test ไปแตะ database จริง
- เก็บ token ของ Google ทั้งที่ไม่ได้ใช้
