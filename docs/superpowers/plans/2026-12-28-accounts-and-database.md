# Accounts and Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ผู้ใช้ login แล้วมีหน้าโปรไฟล์ของตัวเองใน Supabase แก้และลบได้ โดยข้อมูลไม่รั่วข้ามคน

**Architecture:** Postgres เป็นคนบังคับสิทธิ์ผ่าน RLS แอปใช้ session ของผู้ใช้จาก cookie กับ publishable key เท่านั้น หน้า public อ่านผ่าน function ที่คืนแค่ชื่อกับทักษะ `lib/profile-store.ts` ยังเป็นที่เดียวที่คุยกับ database

**Tech Stack:** ของเดิม เพิ่ม `@supabase/supabase-js@2`, `@supabase/ssr@0.12` และ `supabase@3` (CLI, dev dependency)

**Spec:** `docs/superpowers/specs/2026-12-28-accounts-and-database-design.md`

## Global Constraints

- ตัวแปร: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (ค่าเริ่มต้น `http://127.0.0.1:3000`)
- ห้ามมี secret key หรือ `service_role` ใน `app/` และ `lib/` ใช้ได้เฉพาะใน `e2e/` กับ Supabase บนเครื่อง
- สร้าง Supabase client ใหม่ทุก request ห้ามเก็บระดับ module
- ตรวจผู้ใช้ที่ server ด้วย `getClaims()` ห้ามใช้ `getSession()`
- email ห้ามออกหน้า public และห้าม log
- หนึ่งบัญชีมีหนึ่งโปรไฟล์ บันทึกซ้ำแล้ว slug เดิมต้องไม่เปลี่ยน
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย UI ทำตาม `DESIGN.md`
- Commit เป็นชื่อ `prapat-psm` ไม่มี AI attribution และถามก่อน push

## Review Focus

1. คน B พยายามอ่าน แก้ ลบ หรือสร้างแถวในชื่อคน A → ไม่ได้ทุกกรณี (Task 1)
2. session หมดอายุระหว่างตรวจแก้ → บอกให้ login ใหม่ ข้อมูลที่พิมพ์ไว้ยังอยู่ (Task 5)
3. กดยกเลิกที่หน้า Google หรือเปิด callback ด้วย code ปลอม → กลับหน้าแรกพร้อมข้อความ ไม่ใช่หน้า error (Task 3)
4. กดบันทึกพร้อมกันสองแท็บ → ได้โปรไฟล์เดียว ลิงก์เดียว (Task 4)
5. Supabase ล่มหรือถูกพัก → หน้าโปรไฟล์แสดง error ไม่ใช่ 404 ที่ทำให้เข้าใจว่าถูกลบ (Task 4)

## ภาพรวม task

| # | Task | ขึ้นกับ | PR |
|---|---|---|---|
| 1 | ตารางและสิทธิ์ใน database | - | A |
| 2 | Supabase client และ session | - | B |
| 3 | Login และ logout | 2 | B |
| 4 | Profile store บน Supabase | 1, 2 | B |
| 5 | ต่อเข้ากับหน้าจอ | 3, 4 | B |
| 6 | E2E กับ Supabase จริงใน CI | 5 | B |
| 7 | สร้าง project จริงและเอกสาร | 6 | B |

PR A มีแค่ database จึง merge ก่อนได้โดยแอปทำงานเหมือนเดิม และ AI review ตรวจส่วนสิทธิ์ข้อมูลได้ละเอียด Task 2 อยู่ PR B เพราะเมื่อเริ่มใช้ `proxy.ts` แล้วแอปจะเปิดไม่ได้ถ้ายังไม่ตั้งตัวแปร

## File Structure

```
supabase/config.jsonc                    Supabase บนเครื่อง
supabase/migrations/*_profiles.sql      ตาราง RLS และ function
supabase/tests/profiles.test.sql        pgTAP
lib/supabase/env.ts                     อ่านและตรวจตัวแปร
lib/supabase/server.ts                  client ต่อหนึ่ง request
lib/supabase/session.ts                 ต่ออายุ session
proxy.ts                                เรียก session.ts
lib/auth.ts                             getUserId
app/auth/actions.ts                     signIn, signOut
app/auth/callback/route.ts              รับผู้ใช้กลับจาก Google
lib/profile-store.ts                    เขียนใหม่ให้ใช้ Supabase
app/my-profile.tsx                      เปิดดู และลบข้อมูล
e2e/session.ts                          login ให้ test
```

---

### Task 1: ตารางและสิทธิ์ใน database

**Files:** Create `supabase/config.jsonc` (จาก `npx supabase init`), `supabase/migrations/20261228000000_profiles.sql` · Test `supabase/tests/profiles.test.sql` · Modify `package.json`, `.github/workflows/ci.yml`

**Interfaces:** Produces ตาราง `public.profiles(owner_id, slug, name, email, skills, updated_at)` และ `get_public_profile(p_slug text) → (name text, skills text[])`

- [ ] **Step 1: ติดตั้ง CLI** `npm i -D supabase@3 && npx supabase init` เพิ่ม script `"test:db": "supabase test db"`

- [ ] **Step 2: เขียน pgTAP ที่ยัง fail** ใน transaction เดียวที่ rollback ตอนจบ สร้าง user A และ B ใน `auth.users` สลับตัวตนด้วย `set local role authenticated` และ `set local request.jwt.claims` แล้วตรวจ

| ตัวตน | ทำอะไร | ต้องได้ |
|---|---|---|
| A | insert แถวของ A แล้ว select | 1 แถว |
| B | select, update, delete | 0 แถวทุกคำสั่ง |
| B | insert โดยใส่ `owner_id` ของ A | error `42501` |
| anon | `select * from profiles` | error `42501` |
| anon | `get_public_profile('<slug ของ A>')` | 1 แถว มีแค่ `name`, `skills` |
| anon | `get_public_profile('%')` | 0 แถว |
| postgres | ลบ user A จาก `auth.users` | แถวของ A หายด้วย |

- [ ] **Step 3: รัน** `npx supabase start && npm run test:db` คาดว่า FAIL เพราะยังไม่มีตาราง

- [ ] **Step 4: เขียน migration** ลอง SQL นี้กับ Postgres 16 แล้ว สิทธิ์ตรงตามตารางข้างบน

```sql
create table public.profiles (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,100}$'),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 254),
  skills text[] not null default '{}' check (cardinality(skills) <= 100),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

create policy "owner only" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create function public.get_public_profile(p_slug text)
returns table (name text, skills text[])
language sql stable security definer set search_path = ''
as $$ select p.name, p.skills from public.profiles p where p.slug = p_slug $$;

revoke all on function public.get_public_profile(text) from public;
grant execute on function public.get_public_profile(text) to anon, authenticated;
```

- [ ] **Step 5: รัน** `npx supabase db reset && npm run test:db` คาดว่า PASS
- [ ] **Step 6: เพิ่ม job `database` ใน CI** รัน `npm ci`, `npx supabase start`, `npm run test:db`
- [ ] **Step 7: Commit** `feat: add profiles table with owner-only access` แล้วเปิด PR A

---

### Task 2: Supabase client และ session

**Files:** Create `lib/supabase/env.ts`, `lib/supabase/server.ts`, `lib/supabase/session.ts`, `proxy.ts`, `lib/auth.ts`, `.env.example` · Test `lib/supabase/env.test.ts`, `lib/auth.test.ts` · Modify `.gitignore` (`!.env.example`), `playwright.config.ts`, `ci.yml`

**Interfaces:** Produces
- `readEnv(env: Record<string, string | undefined>): { url: string; key: string; siteUrl: string }`
- `createClient(): Promise<SupabaseClient>`
- `updateSession(request: NextRequest): Promise<NextResponse>`
- `getUserId(client: SupabaseClient): Promise<string | null>`

- [ ] **Step 1: เขียน test ที่ยัง fail**

```ts
it("names the variable that is missing", () => {
  expect(() => readEnv({})).toThrow("NEXT_PUBLIC_SUPABASE_URL");
});
it("refuses a secret key, which would skip every access rule", () => {
  expect(() => readEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_x" })).toThrow("publishable");
});
it("uses 127.0.0.1 when the site URL is not set", () => {
  expect(readEnv(valid).siteUrl).toBe("http://127.0.0.1:3000");
});
```

`getUserId`: มี `claims.sub` คืนค่านั้น, ไม่มี claims หรือมี error คืน `null`

- [ ] **Step 2: รัน** `npm test -- lib/supabase lib/auth` คาดว่า FAIL
- [ ] **Step 3: เขียน** ตามตัวอย่าง Next.js ของ Supabase: `createServerClient` กับ `getAll` และ `setAll` ใน `session.ts` ต้องใส่ header ที่ `setAll` ส่งมาลง response และเรียก `getClaims()` ทันทีหลังสร้าง client `matcher` ข้าม `_next/static`, `_next/image` และไฟล์รูป ส่งค่า `NEXT_PUBLIC_*` เข้า `readEnv` ทีละตัวแบบเขียนชื่อเต็ม
- [ ] **Step 4: รัน** `npm run check` คาดว่า PASS
- [ ] **Step 5: ให้ CI และ Playwright มีค่าตัวแปร** ชี้ไปที่ Supabase บนเครื่อง แล้ว `npm run test:e2e` ต้องยังผ่าน
- [ ] **Step 6: Commit** `feat: keep Supabase sessions in cookies`

---

### Task 3: Login และ logout

**Files:** Create `app/auth/actions.ts`, `app/auth/callback/route.ts` · Test `app/auth/callback/route.test.ts`, `app/auth/actions.test.ts`

**Interfaces:** Consumes `createClient`, `readEnv` · Produces `signIn(): Promise<void>`, `signOut(): Promise<void>`, `GET(request: Request): Promise<Response>`

- [ ] **Step 1: เขียน test ที่ยัง fail** mock เฉพาะ `createClient`
  - code ถูกต้อง → redirect ไป `${siteUrl}/`
  - ไม่มี code, หรือ `exchangeCodeForSession` คืน error → redirect ไป `${siteUrl}/?login=failed`
  - `?code=x&next=https://evil.test` → ยังไปที่ `${siteUrl}/` เพราะไม่รับ `next` เลย
  - `signIn` เรียก `signInWithOAuth` ด้วย `provider: "google"` และ `redirectTo: ${siteUrl}/auth/callback` แล้ว redirect ไป URL ที่ได้
  - `signOut` ใช้ `scope: "local"` แล้ว redirect ไป `/`
- [ ] **Step 2: รัน** `npm test -- app/auth` คาดว่า FAIL
- [ ] **Step 3: เขียนทั้งสองไฟล์** `signIn` ที่ได้ error redirect ไป `/?login=failed`
- [ ] **Step 4: รัน** `npm test -- app/auth` คาดว่า PASS
- [ ] **Step 5: Commit** `feat: sign in with Google`

---

### Task 4: Profile store บน Supabase

**Files:** Modify `lib/profile-store.ts` · Test `lib/profile-store.test.ts` (เขียนใหม่ให้รันกับ Supabase บนเครื่อง), `vitest.db.config.mts`

**Interfaces:** Consumes ตารางจาก Task 1 · Produces

```ts
type Profile = ProfileDraft & { slug: string };
type PublicProfile = { name: string; skills: string[] };
createProfileStore(client: SupabaseClient): {
  save(ownerId: string, draft: ProfileDraft): Promise<{ slug: string }>;
  getOwn(ownerId: string): Promise<Profile | null>;
  remove(ownerId: string): Promise<void>;
  getPublic(slug: string): Promise<PublicProfile | null>;
};
toSlug(name: string): string;
```

- [ ] **Step 1: เขียน test ที่ยัง fail** ใช้ user จริงสองคนจาก Supabase บนเครื่อง
  - บันทึกแล้วอ่านกลับได้ครบ slug ตรง `^jane-doe-[a-f0-9]{6}$` ชื่อไทยได้ `^user-[a-f0-9]{6}$`
  - บันทึกครั้งที่สองด้วยชื่อใหม่ → ข้อมูลใหม่ slug เดิม
  - `Promise.all([save, save])` → slug เดียวกัน มีหนึ่งแถว
  - `getPublic` คืนแค่ `{ name, skills }` และใช้ได้โดยไม่ login
  - `getPublic("../secret")`, slug ยาว 300 ตัว และหลัง `remove` → `null`
  - client ที่ชี้ไปพอร์ตที่ไม่มีใครฟัง → `getPublic` ต้อง throw ไม่ใช่คืน `null`
- [ ] **Step 2: เพิ่ม script** `"test:store": "vitest run --config vitest.db.config.mts"` และตัดไฟล์นี้ออกจาก `npm test` เพื่อให้รัน unit test ได้โดยไม่ต้องมี Docker
- [ ] **Step 3: รัน** `npm run test:store` คาดว่า FAIL
- [ ] **Step 4: เขียน store** `save` ลอง update แถวของเจ้าของก่อน ถ้าไม่มีแถวให้ insert พร้อม slug ใหม่ ถ้าได้ `23505` ให้เริ่มใหม่ รวมไม่เกิน 3 ครั้ง error อื่นให้ throw โดยไม่ใส่ข้อมูลผู้ใช้ในข้อความ
- [ ] **Step 5: รัน** `npm run test:store` คาดว่า PASS แล้วเพิ่มลง job `database` ใน CI
- [ ] **Step 6: Commit** `feat: store profiles in Supabase`

---

### Task 5: ต่อเข้ากับหน้าจอ

**Files:** Create `app/my-profile.tsx`, `app/error.tsx` · Modify `app/page.tsx`, `app/actions.ts`, `app/api/parse/route.ts`, `app/upload-form.tsx`, `app/u/[slug]/page.tsx` · Test `app/actions.test.ts`, `app/api/parse/route.test.ts`

**Interfaces:** Consumes `getUserId`, `createProfileStore`, `signIn`, `signOut` · Produces `createProfile` (signature เดิม), `deleteProfile(): Promise<void>`

- [ ] **Step 1: เขียน test ที่ยัง fail**
  - `POST /api/parse` โดยไม่ login → 401 พร้อม `กรุณาเข้าสู่ระบบก่อน` และไม่อ่าน PDF
  - `createProfile` โดยไม่ login → `{ error: "หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่ในแท็บอื่น แล้วกดสร้างอีกครั้ง" }` และไม่บันทึก
  - `createProfile` ใช้ `ownerId` จาก session แม้ฟอร์มส่ง `ownerId` อื่นมา
  - `deleteProfile` ลบเฉพาะของ user ใน session แล้ว redirect ไป `/`
- [ ] **Step 2: รัน** `npm test -- app` คาดว่า FAIL
- [ ] **Step 3: แก้ action และ route ให้ test ผ่าน**
- [ ] **Step 4: แก้หน้าจอ**
  - หน้าแรกไม่ login: ปุ่มเดียวคือ `เข้าสู่ระบบด้วย Google` ถ้ามี `?login=failed` แสดง `เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง`
  - login แล้ว: ฟอร์มอัปโหลด และปุ่ม `ออกจากระบบ` แบบ ghost
  - มีโปรไฟล์แล้ว: ลิงก์ `เปิดหน้าโปรไฟล์`, ข้อความ `อัปโหลดใหม่จะแทนที่ข้อมูลเดิม ลิงก์เดิมยังใช้ได้` และปุ่ม `ลบข้อมูลของฉัน` ที่ต้องกดยืนยันอีกครั้งในหน้าเดิม
  - หน้าโปรไฟล์ใช้ `getPublic`
  - `error.tsx`: `เปิดหน้านี้ไม่ได้ชั่วคราว ลองใหม่อีกครั้ง` พร้อมปุ่มลองใหม่
- [ ] **Step 5: รัน** `npm run check` คาดว่า PASS แล้วดูหน้าจอจริงที่กว้าง 390px และ 1200px
- [ ] **Step 6: Commit** `feat: one profile per account`

---

### Task 6: E2E กับ Supabase จริงใน CI

**Files:** Create `e2e/session.ts` · Modify `e2e/resume.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`

**Interfaces:** Produces `signInAs(context: BrowserContext, email: string): Promise<void>` สร้าง user บน Supabase บนเครื่อง แล้วใส่ cookie ที่ `@supabase/ssr` สร้างให้ ต้อง throw ถ้า URL ไม่ใช่ `127.0.0.1` หรือ `localhost`

- [ ] **Step 1: เขียน test ที่ยัง fail**
  - ไม่ login เห็นปุ่ม Google และไม่เห็นช่องอัปโหลด
  - login → อัปโหลด → แก้ → ได้หน้าโปรไฟล์ → เปิดด้วย browser ที่ไม่ login ได้ และ HTML ไม่มี email
  - อัปโหลดใหม่แล้ว URL เดิม ข้อมูลใหม่
  - A ลบข้อมูล → หน้าของ A ตอบ 404 หน้าของ B ยังอยู่
  - ลบ cookie ระหว่างตรวจแก้แล้วกดสร้าง → เห็นข้อความให้ login ใหม่ และชื่อที่พิมพ์ยังอยู่
- [ ] **Step 2: ปรับ test เดิมให้ login ก่อน** ห้ามลดสิ่งที่ตรวจ
- [ ] **Step 3: รัน** `npm run test:e2e` คาดว่า PASS ทั้ง desktop และ mobile
- [ ] **Step 4: ย้าย E2E ไป job `database` ใน CI** เพราะต้องใช้ Supabase
- [ ] **Step 5: Commit** `test: cover accounts end to end`

---

### Task 7: สร้าง project จริงและเอกสาร

**Files:** Modify `README.md`, `AGENTS.md`, `.gitignore`, `.env.example`

- [ ] **Step 1: สร้าง Supabase project ใหม่** ชื่อ `resume-into-pdf` region Singapore ถ้ามีค่าใช้จ่ายให้หยุดและถามก่อน ห้ามใช้ project "Portfolio"
- [ ] **Step 2: ใช้ migration** แล้วเช็ก security advisor คำเตือนที่ยอมรับได้มีแค่ `get_public_profile` เป็น security definer ซึ่งตั้งใจ
- [ ] **Step 3: เจ้าของโปรเจกต์ตั้งค่า Google** สร้าง OAuth client ใส่ callback `https://<ref>.supabase.co/auth/v1/callback` แล้วใส่ client ID กับ secret ใน Supabase dashboard เพิ่ม `http://127.0.0.1:3000/auth/callback` ใน Redirect URLs และปิด Email provider
- [ ] **Step 4: ลอง login จริง** อัปโหลด เปิดลิงก์จาก incognito และลบ
- [ ] **Step 5: แก้เอกสาร** README บอกวิธีตั้ง `.env.local` และ `npx supabase start`, AGENTS เพิ่มกฎเรื่อง secret key, RLS และ client ต่อ request ลบเรื่องไฟล์ JSON
- [ ] **Step 6: Commit** `docs: explain accounts and local Supabase`

---

## ตรวจก่อนจบ

ตาม `docs/WORKFLOW.md`: agent `automate` แล้ว `tester` แล้วเปิด PR B ให้ AI review แก้ไม่เกิน 3 loop
