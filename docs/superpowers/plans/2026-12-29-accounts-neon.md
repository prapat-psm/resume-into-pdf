# Accounts on Neon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ผู้ใช้ login ด้วย Google แล้วมีหน้าโปรไฟล์ของตัวเองใน Neon แก้และลบได้ โดยข้อมูลไม่รั่วข้ามคน

**Architecture:** Drizzle ถือ schema และ migration, Auth.js เก็บ user และ session ในตารางเดียวกัน `lib/auth.ts` ตอบว่าใคร login อยู่ `lib/profile-store.ts` เป็นที่เดียวที่อ่านเขียนโปรไฟล์และรับ `ownerId` ทุกครั้ง

**Tech Stack:** ของเดิม เพิ่ม `drizzle-orm@0.45`, `pg@8`, `next-auth@5.0.0-beta.32` (ล็อกเวอร์ชันตรงตัว), `@auth/drizzle-adapter@1` และ dev: `drizzle-kit@0.31`, `@types/pg`

**Spec:** `docs/superpowers/specs/2026-12-29-accounts-neon-design.md`

## Global Constraints

- ตัวแปร: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_URL` ห้ามตัวไหนขึ้นต้นด้วย `NEXT_PUBLIC_`
- `ownerId` มาจาก session เท่านั้น ห้ามรับจากฟอร์มหรือ URL
- Test ต่อได้เฉพาะ host `127.0.0.1` หรือ `localhost` ไม่ใช่ให้ throw ก่อนต่อ
- email และเนื้อหาเรซูเม่ห้ามออกหน้า public และห้าม log รวมถึงใน error ของ database
- slug ต่อท้ายด้วย `randomBytes(8)` แบบ hex และไม่เปลี่ยนเมื่อบันทึกซ้ำ
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย UI ทำตาม `DESIGN.md`
- Commit เป็นชื่อ `prapat-psm` ไม่มี AI attribution

## Review Focus

1. query ลืมกรองเจ้าของ เพราะไม่มี RLS แล้ว → test สองบัญชีต้อง fail (Task 2)
2. Database ล่มตอนมีคน login อยู่ → หน้า error ไม่ใช่ปุ่ม login เพราะ `auth()` กลืน error แล้วคืน `null` (Task 3)
3. session หมดระหว่างตรวจแก้หรือกดลบ → บอกตามจริง และข้อมูลที่พิมพ์ยังอยู่ (Task 4)
4. บันทึกพร้อมกันสองแท็บ → แถวเดียว ลิงก์เดียว (Task 2)
5. Neon พักอยู่แล้วตื่นช้า → รอได้ ไม่ขึ้น error ทันที (Task 2)

## ภาพรวม task

| # | Task | ขึ้นกับ | ของเดิมที่ใช้ต่อ |
|---|---|---|---|
| 1 | Schema, migration และ Postgres บนเครื่อง | - | ข้อจำกัดของตารางจากแผนเดิม |
| 2 | Profile store ด้วย Drizzle | 1 | test เกือบทั้งหมด |
| 3 | Login ด้วย Google | 1 | ข้อความ |
| 4 | ต่อเข้ากับหน้าจอ | 2, 3 | หน้าจอและ action ทั้งหมด |
| 5 | E2E และ CI | 4 | test ทั้งหมด |
| 6 | Neon จริงและเอกสาร | 5 | - |

รวมเป็น PR เดียว ของเดิมอยู่ใน branch `accounts-app` บนเครื่องที่ทำงาน และสำรองเป็น bundle

## File Structure

```
compose.yaml                         Postgres 17 บนเครื่อง
drizzle.config.ts                    ชี้ไป schema และ drizzle/
drizzle/*.sql                        migration ที่ Drizzle สร้าง
lib/db/schema.ts                     users, accounts, sessions, profiles
lib/db/index.ts                      db
lib/auth.ts                          ตั้งค่า Auth.js และ getUserId
app/api/auth/[...nextauth]/route.ts  รับผู้ใช้กลับจาก Google
app/auth/actions.ts                  signIn, signOut
lib/profile-store.ts                 เขียนใหม่ด้วย Drizzle
test/local-db.ts                     newAccount() และด่านกัน database จริง
```

---

### Task 1: Schema, migration และ Postgres บนเครื่อง

**Files:** Create `compose.yaml`, `drizzle.config.ts`, `lib/db/schema.ts`, `lib/db/index.ts`, `drizzle/`, `test/local-db.ts` · Test `lib/db/schema.dbtest.ts`, `vitest.db.config.mts`

**Interfaces:** Produces `users`, `accounts`, `sessions`, `profiles`, `db`, `newAccount(): Promise<{ id: string; sessionToken: string }>`

```ts
export const profiles = pgTable("profile", {
  ownerId: text("owner_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  skills: text("skills").array().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 1: เขียน test ที่ยัง fail** ชื่อว่าง ชื่อ 81 ตัว email 255 ตัว และ skills 101 รายการ → `23514` · บัญชีเดียวสองแถว → `23505` · ลบ user แล้วโปรไฟล์หาย · `DATABASE_URL` ที่ไม่ใช่เครื่องเรา → helper throw ก่อนต่อ
- [ ] **Step 2: รัน** `npm run test:db` คาดว่า FAIL
- [ ] **Step 3: เขียน schema** ตาราง Auth.js ตามที่ `@auth/drizzle-adapter` กำหนด ยกเว้น `verificationToken` และ `authenticator` ซึ่งไม่ได้ใช้ เพิ่ม `check()` ตาม Step 1
- [ ] **Step 4: สร้าง migration** script `db:start`, `db:generate`, `db:migrate`, `test:db` แล้วอ่าน SQL ที่ได้ก่อน commit
- [ ] **Step 5: รัน** `npm run test:db` คาดว่า PASS
- [ ] **Step 6: Commit** `feat: add accounts and profiles tables`

---

### Task 2: Profile store ด้วย Drizzle

**Files:** Modify `lib/profile-store.ts` · Test `lib/profile-store.dbtest.ts`

**Interfaces:** Produces

```ts
save(ownerId: string, draft: ProfileDraft): Promise<{ slug: string }>;
getOwn(ownerId: string): Promise<(ProfileDraft & { slug: string }) | null>;
remove(ownerId: string): Promise<void>;
getPublic(slug: string): Promise<{ name: string; skills: string[] } | null>;
```

- [ ] **Step 1: เขียน test ที่ยัง fail** สองบัญชี: `getOwn`, `save`, `remove` ของ B ไม่กระทบแถวของ A · บันทึกซ้ำได้ slug เดิม · `Promise.all` สี่ครั้งได้ slug เดียว · ชื่อไทยได้ `^user-[a-f0-9]{16}$` · `getPublic` คืนแค่ `name`, `skills` · slug แปลกและยาว 300 ตัว → `null` · database ล่ม → throw และข้อความไม่มี email
- [ ] **Step 2: รัน** คาดว่า FAIL
- [ ] **Step 3: เขียน store** `save` เป็นคำสั่งเดียว `insert ... onConflictDoUpdate({ target: ownerId })` ที่ไม่แตะ slug เดิม ต่อ database โดยรอได้ 10 วินาที
- [ ] **Step 4: รัน** คาดว่า PASS แล้วลองลบ `where ownerId` ออกทีละจุด test ต้อง fail ทุกจุด
- [ ] **Step 5: Commit** `feat: store profiles with Drizzle`

---

### Task 3: Login ด้วย Google

**Files:** Create `lib/auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/auth/actions.ts`, `.env.example` · Test `lib/auth.dbtest.ts`

**Interfaces:** Produces `getUserId(): Promise<string | null>`, `signIn(): Promise<void>`, `signOut(): Promise<void>`

- [ ] **Step 1: เขียน test ที่ยัง fail** session ถูกต้อง → id · ไม่มี cookie, token ปลอม, session หมดอายุ → `null` · มี cookie แต่ database ล่ม → throw · login แล้วแถว `accounts` ไม่มี `access_token`, `refresh_token`, `id_token`
- [ ] **Step 2: รัน** คาดว่า FAIL
- [ ] **Step 3: เขียน** provider Google, `session: { strategy: "database" }`, `pages: { signIn: "/", error: "/" }` และตัด token ก่อน `linkAccount` ส่วน `getUserId` ถ้ามี cookie แต่ `auth()` คืน `null` ให้ query database หนึ่งครั้ง เพื่อแยก "ล่ม" ออกจาก "ไม่ได้ login"
- [ ] **Step 4: รัน** คาดว่า PASS
- [ ] **Step 5: Commit** `feat: sign in with Google`

**ถ้าเลือก Better Auth** interface และ test ชุดเดิม เปลี่ยนแค่ package เป็น `better-auth@1.7`, route เป็น `app/api/auth/[...all]/route.ts`, ตัวแปรเป็น `BETTER_AUTH_SECRET` กับ `BETTER_AUTH_URL` และตารางใน Task 1 ตาม schema ของ Better Auth ส่วน redirect URI ใน Google เหมือนกัน

---

### Task 4: ต่อเข้ากับหน้าจอ

**Files:** นำ `app/page.tsx`, `app/my-profile.tsx`, `app/error.tsx`, `app/error-message.tsx`, `app/upload-form.tsx`, `app/actions.ts`, `app/api/parse/route.ts`, `app/u/[slug]/page.tsx`, `lib/upload-limit.ts` และ test ของไฟล์เหล่านี้มาจาก `accounts-app` แล้วเปลี่ยนไปใช้ `getUserId()` กับ store ใหม่

- [ ] **Step 1: ย้าย test มาก่อน** แล้วรัน `npm test -- app` คาดว่า FAIL
- [ ] **Step 2: ย้ายโค้ด** ข้อความและหน้าตาเหมือนที่ทำไว้ทุกจุด
- [ ] **Step 3: รัน** `npm run check` คาดว่า PASS แล้วดูที่กว้าง 390px และ 1200px
- [ ] **Step 4: Commit** `feat: one profile per account`

---

### Task 5: E2E และ CI

**Files:** Create `e2e/session.ts`, `e2e/account.spec.ts` · Modify `e2e/resume.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `.claude/agents/*.md`

- [ ] **Step 1: ย้าย test มา** `signInAsNewUser` สร้าง user กับ session ใน Postgres บนเครื่องแล้วใส่ cookie ตัด test ที่เป็นเรื่องของ Supabase เท่านั้น (ต่ออายุ token) ที่เหลือห้ามลดสิ่งที่ตรวจ
- [ ] **Step 2: รัน** `npm run test:e2e` คาดว่า PASS ทั้ง desktop และ mobile
- [ ] **Step 3: CI** ใช้ Postgres 17 เป็น service แล้วรัน `db:migrate`, `test:db`, `test:e2e`
- [ ] **Step 4: Commit** `test: cover accounts end to end`

---

### Task 6: Neon จริงและเอกสาร

- [ ] **Step 1: เจ้าของโปรเจกต์** สร้าง Neon project ที่ Singapore ใส่ pooled connection string ใน `.env.local` แล้วรัน `npm run db:migrate`
- [ ] **Step 2: เจ้าของโปรเจกต์** สร้าง Google OAuth client ใส่ redirect URI `http://127.0.0.1:3000/api/auth/callback/google`
- [ ] **Step 3: ลอง login จริง** อัปโหลด เปิดลิงก์จาก incognito และลบ
- [ ] **Step 4: แก้เอกสาร** README, AGENTS และ `.env.example`
- [ ] **Step 5: Commit** `docs: explain Neon and login`

---

## ตรวจก่อนจบ

ตาม `docs/WORKFLOW.md`: agent `automate`, `tester` และ reviewer ใหม่หนึ่งคน แล้วเปิด PR ให้ AI review แก้ไม่เกิน 3 loop
