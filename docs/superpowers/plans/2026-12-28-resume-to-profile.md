# Resume to Profile Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** อัพโหลด resume (PDF) → จับ keyword → user ตรวจแก้ → สร้างหน้า profile ของ new user

**Architecture:** Next.js app เดียว `POST /api/parse` อ่าน PDF แล้วคืน draft, user แก้ในฟอร์ม, Server Action บันทึกเป็น JSON แล้ว redirect ไป `/u/[slug]` การจับ keyword ใช้ dictionary (ไม่เรียก AI) จึงเร็วพอที่จะทำใน request เดียว ไม่ต้องมี background job

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind, unpdf 3, zod 4, Vitest 5, pdf-lib (test fixture)

**Spec:** ไม่มีไฟล์ spec คำขอคือ "สร้าง sideproject ในการทดลอง อัพโหลดไฟล์ resume ในการจับ keyword และแปลงเป็นหน้า page ของ new user"

## สิ่งที่เปลี่ยนจาก plan เดิม (2026-12-28)

เจ้าของโปรเจกต์อนุมัติ plan แบบ Native พร้อมคำขอเพิ่ม ส่วนนี้มีผลเหนือเนื้อหาด้านล่าง

- Dictionary เก็บสองภาษา แต่ละคำมี `en`, `th`, `category` และ `aliases` ไทยกับอังกฤษ
- เพิ่ม `lib/thai.ts` เพราะ PDF ไทยเก็บวรรณยุกต์เป็นรหัสพิเศษ ถ้าไม่ซ่อมจะจับคำไทยไม่ได้
- ผู้ใช้เพิ่ม skill จาก dictionary เองได้ และ server รับเฉพาะ skill ที่อยู่ใน dictionary จึงไม่ต้องจำกัด 50 รายการ
- ปิด `cacheComponents` ที่ Next.js 16.5 เปิดให้เอง เพื่อให้ `/u/missing` ตอบ 404 จริง
- ใช้ Node >= 22.18 เพราะสคริปต์ AI review รัน TypeScript ตรง ๆ
- เพิ่ม Playwright, shadcn/ui, CI และ AI review
- โค้ดอยู่ที่ root ของ repo ไม่ได้สร้างโฟลเดอร์ `resume-page`

## Global Constraints

สิ่งที่ plan ตัดสินใจเอง (เปลี่ยนได้ก่อนเริ่มทำ):

- Node >= 22.12
- รับเฉพาะ PDF ขนาดไม่เกิน 4 MB (`4 * 1024 * 1024`) ตรวจจาก header `%PDF-`
- รันบนเครื่องตัวเองเท่านั้น: เก็บที่ `.data/profiles/*.json` (ใช้บน Vercel ไม่ได้)
- ไม่มี auth, ไม่มี AI/OCR
- ไม่เก็บไฟล์ PDF, เก็บ email แต่ไม่แสดงบนหน้า public
- ข้อความ error ที่ user เห็นเป็นภาษาไทย

## Review Focus

1. PDF แบบ scan ไม่มี text → บอกว่าอ่านไม่ได้ ไม่สร้าง draft ว่าง (Task 3)
2. บรรทัดแรกเป็น "RESUME" / "Curriculum Vitae" → ไม่เอามาเป็นชื่อ (Task 2)
3. ชื่อภาษาไทย → ชื่อยังอยู่ครบ และ URL ใช้งานได้ (Task 2, 4)
4. หาชื่อหรือ email ไม่เจอ → ได้ค่าว่างให้กรอกเอง ไม่เดา (Task 2)
5. slug แปลกปลอมเช่น `../secret` → 404 ไม่อ่านไฟล์นอกโฟลเดอร์ (Task 4)

## File Structure

```
lib/keywords.ts        dictionary + matcher
lib/parse.ts           text → ProfileDraft
lib/pdf.ts             PDF bytes → text
lib/profile-store.ts   slug + อ่าน/เขียน JSON
app/api/parse/route.ts upload endpoint
app/actions.ts         createProfile
app/upload-form.tsx    upload + แก้ draft
app/page.tsx           หน้าแรก
app/u/[slug]/page.tsx  หน้า profile
test/make-pdf.ts       สร้าง PDF สำหรับ test
```

---

### Task 1: Scaffold และ keyword matcher

**Files:**
- Create: `vitest.config.ts`, `lib/keywords.ts`
- Modify: `package.json`, `.gitignore`
- Test: `lib/keywords.test.ts`

**Interfaces:**
- Produces: `matchKeywords(text: string): string[]` คืนชื่อมาตรฐาน ไม่ซ้ำ เรียงตาม dictionary

- [ ] **Step 1: สร้างโปรเจกต์**

```bash
npx create-next-app@16 resume-page --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes
cd resume-page
npm i unpdf@3 zod@4
npm i -D vitest@5 pdf-lib
```

เพิ่ม script `"test": "vitest run"` ใน `package.json`, เพิ่ม `.data/` ใน `.gitignore`, และให้ `vitest.config.ts` ใช้ environment `node` กับ alias `@` ชี้ที่ root

- [ ] **Step 2: เขียน test ที่ยัง fail**

```ts
import { expect, it } from 'vitest'
import { matchKeywords } from './keywords'

it('maps aliases to one canonical name', () => {
  expect(matchKeywords('reactjs, React.js, NEXTJS, node.js')).toEqual(['React', 'Next.js', 'Node.js'])
})

it('respects word boundaries', () => {
  expect(matchKeywords('JavaScript and reactive design')).toEqual(['JavaScript'])
})

it('does not count React Native as React', () => {
  expect(matchKeywords('React Native developer')).toEqual(['React Native'])
})

it('does not treat the verb "go" as the language', () => {
  expect(matchKeywords('go to market')).toEqual([])
  expect(matchKeywords('Golang services')).toEqual(['Go'])
})
```

- [ ] **Step 3: รัน `npm test`** — คาดว่า FAIL เพราะยังไม่มี `./keywords`

- [ ] **Step 4: เขียน `matchKeywords` ใน `lib/keywords.ts`**

Dictionary ตามลำดับนี้ (ชื่อมาตรฐาน: aliases) match แบบไม่สนตัวพิมพ์:

| ชื่อ | aliases |
|---|---|
| React | react, reactjs, react.js |
| React Native | react native |
| Next.js | next.js, nextjs |
| TypeScript | typescript |
| JavaScript | javascript |
| Node.js | node.js, nodejs |
| Go | golang |
| Vitest | vitest |
| Tailwind CSS | tailwind, tailwindcss, tailwind css |
| Supabase | supabase |
| PostgreSQL | postgresql, postgres |
| Docker | docker |

ลอง alias ที่ยาวที่สุดก่อน แล้วแทนช่วงที่ match ด้วยช่องว่าง ขอบคำใช้ `(?<![A-Za-z0-9])` และ `(?![A-Za-z0-9])` และต้อง escape จุดใน alias

- [ ] **Step 5: รัน `npm test`** — คาดว่า PASS

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: scaffold and keyword matcher"`

---

### Task 2: แปลง text เป็น draft

**Files:**
- Create: `lib/parse.ts`
- Test: `lib/parse.test.ts`

**Interfaces:**
- Consumes: `matchKeywords(text: string): string[]`
- Produces: `type ProfileDraft = { name: string; email: string; skills: string[] }` และ `parseResume(text: string): ProfileDraft`

- [ ] **Step 1: เขียน test ที่ยัง fail**

```ts
import { expect, it } from 'vitest'
import { parseResume } from './parse'

it('reads name, email and skills', () => {
  expect(parseResume('Jane Doe\njane@example.com\nSkills: React, Vitest')).toEqual({
    name: 'Jane Doe',
    email: 'jane@example.com',
    skills: ['React', 'Vitest'],
  })
})

it.each(['RESUME', 'Curriculum Vitae', 'CV'])('skips the "%s" title line', (title) => {
  expect(parseResume(`${title}\nJane Doe`).name).toBe('Jane Doe')
})

it('keeps a Thai name', () => {
  expect(parseResume('สมชาย ใจดี\nsomchai@example.com').name).toBe('สมชาย ใจดี')
})

it('returns empty values instead of guessing', () => {
  expect(parseResume('jane_at_example\n081-234-5678')).toEqual({ name: '', email: '', skills: [] })
})
```

- [ ] **Step 2: รัน `npm test lib/parse`** — คาดว่า FAIL

- [ ] **Step 3: เขียน `parseResume` ใน `lib/parse.ts`**

ชื่อ = บรรทัดแรกที่ไม่ว่าง ไม่ใช่หัวข้อ (resume, curriculum vitae, cv) ไม่มีตัวเลข `@` หรือ `_` และยาวไม่เกิน 80 ตัวอักษร

- [ ] **Step 4: รัน `npm test lib/parse`** — คาดว่า PASS

- [ ] **Step 5: Commit** — `git add lib && git commit -m "feat: parse resume text"`

---

### Task 3: อ่าน PDF และ upload endpoint

**Files:**
- Create: `lib/pdf.ts`, `app/api/parse/route.ts`, `test/make-pdf.ts`
- Test: `app/api/parse/route.test.ts`

**Interfaces:**
- Consumes: `parseResume(text: string): ProfileDraft`
- Produces: `extractResumeText(bytes: Uint8Array): Promise<string>`, `POST(req: Request): Promise<Response>` รับ form field `file` คืน `ProfileDraft` หรือ `{ error: string }`

- [ ] **Step 1: เขียน fixture และ test ที่ยัง fail**

`test/make-pdf.ts`: `makePdf(lines: string[]): Promise<Uint8Array>` ใช้ pdf-lib ฟอนต์ Helvetica หนึ่งหน้า บรรทัดละ 20pt ถ้า `lines` ว่างให้ได้หน้าเปล่า

```ts
import { expect, it } from 'vitest'
import { makePdf } from '@/test/make-pdf'
import { POST } from './route'

function upload(bytes: Uint8Array) {
  const form = new FormData()
  form.set('file', new File([bytes as BlobPart], 'cv.pdf'))
  return POST(new Request('http://test/api/parse', { method: 'POST', body: form }))
}

it('returns a draft from a PDF', async () => {
  const res = await upload(await makePdf(['Jane Doe', 'jane@example.com', 'Next.js']))
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ name: 'Jane Doe', email: 'jane@example.com', skills: ['Next.js'] })
})

it('rejects a non-PDF renamed to .pdf', async () => {
  expect((await upload(new TextEncoder().encode('hello'))).status).toBe(400)
})

it('rejects a file over 4 MB', async () => {
  expect((await upload(new Uint8Array(4 * 1024 * 1024 + 1))).status).toBe(413)
})

it('rejects a PDF with no text', async () => {
  const res = await upload(await makePdf([]))
  expect(res.status).toBe(422)
  expect((await res.json()).error).toContain('อ่านข้อความ')
})

it('rejects a broken PDF', async () => {
  expect((await upload(new TextEncoder().encode('%PDF-broken'))).status).toBe(422)
})
```

- [ ] **Step 2: รัน `npm test app/api`** — คาดว่า FAIL

- [ ] **Step 3: เขียน `extractResumeText` และ `POST`**

ใช้ `extractText(await getDocumentProxy(bytes), { mergePages: true })` จาก unpdf (ทดลองแล้วว่ายังรักษาการขึ้นบรรทัดใหม่) กรณีไม่มีไฟล์ตอบ 400, อ่านไม่ได้หรือไม่มี text ตอบ 422 พร้อม `อ่านข้อความจาก PDF ไม่ได้`

- [ ] **Step 4: รัน `npm test`** — คาดว่า PASS ทั้งหมด

- [ ] **Step 5: Commit** — `git add lib app test && git commit -m "feat: pdf upload endpoint"`

---

### Task 4: Profile store

**Files:**
- Create: `lib/profile-store.ts`
- Test: `lib/profile-store.test.ts`

**Interfaces:**
- Consumes: `ProfileDraft`
- Produces: `type Profile = ProfileDraft & { slug: string }`, `createProfileStore(dir: string)` คืน `{ create(draft: ProfileDraft): Promise<Profile>; get(slug: string): Promise<Profile | null> }`, และ `profileStore` ที่ใช้ `process.env.PROFILE_DIR ?? '.data/profiles'`

- [ ] **Step 1: เขียน test ที่ยัง fail**

```ts
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import { createProfileStore } from './profile-store'

let store: ReturnType<typeof createProfileStore>
beforeEach(async () => {
  store = createProfileStore(await mkdtemp(join(tmpdir(), 'p-')))
})

const draft = { name: 'Jane Doe', email: 'jane@example.com', skills: ['React'] }

it('saves and reads back a profile', async () => {
  const saved = await store.create(draft)
  expect(saved.slug).toMatch(/^jane-doe-[a-f0-9]{6}$/)
  expect(await store.get(saved.slug)).toEqual(saved)
})

it('gives the same name two different slugs', async () => {
  expect((await store.create(draft)).slug).not.toBe((await store.create(draft)).slug)
})

it('uses a safe slug for a Thai name', async () => {
  expect((await store.create({ ...draft, name: 'สมชาย ใจดี' })).slug).toMatch(/^user-[a-f0-9]{6}$/)
})

it.each(['../secret', 'missing'])('returns null for %s', async (slug) => {
  expect(await store.get(slug)).toBeNull()
})
```

- [ ] **Step 2: รัน `npm test profile-store`** — คาดว่า FAIL

- [ ] **Step 3: เขียน store** — หนึ่ง profile ต่อหนึ่งไฟล์ `<slug>.json`, `get` รับเฉพาะ slug ที่ตรง `^[a-z0-9-]+$`, `create` สร้างโฟลเดอร์ถ้ายังไม่มี

- [ ] **Step 4: รัน `npm test profile-store`** — คาดว่า PASS

- [ ] **Step 5: Commit** — `git add lib && git commit -m "feat: profile store"`

---

### Task 5: ฟอร์มและหน้า profile

**Files:**
- Create: `app/actions.ts`, `app/upload-form.tsx`, `app/u/[slug]/page.tsx`
- Modify: `app/page.tsx`
- Test: `app/actions.test.ts`

**Interfaces:**
- Consumes: `POST /api/parse`, `profileStore`, `ProfileDraft`
- Produces: `createProfile(prev: { error?: string }, form: FormData): Promise<{ error?: string }>`

- [ ] **Step 1: เขียน test ที่ยัง fail**

```ts
import { expect, it, vi } from 'vitest'

const { create, redirect } = vi.hoisted(() => ({
  create: vi.fn(async () => ({ slug: 'jane-abc123' })),
  redirect: vi.fn(),
}))
vi.mock('@/lib/profile-store', () => ({ profileStore: { create } }))
vi.mock('next/navigation', () => ({ redirect }))

import { createProfile } from './actions'

function form(name: string, email: string) {
  const data = new FormData()
  data.set('name', name)
  data.set('email', email)
  data.append('skills', 'React')
  return data
}

it('rejects invalid input without saving', async () => {
  expect((await createProfile({}, form('', 'bad'))).error).toBeTruthy()
  expect(create).not.toHaveBeenCalled()
})

it('saves and redirects to the profile', async () => {
  await createProfile({}, form('Jane', 'jane@example.com'))
  expect(create).toHaveBeenCalledWith({ name: 'Jane', email: 'jane@example.com', skills: ['React'] })
  expect(redirect).toHaveBeenCalledWith('/u/jane-abc123')
})
```

- [ ] **Step 2: รัน `npm test actions`** — คาดว่า FAIL

- [ ] **Step 3: เขียน `createProfile`** — `'use server'`, validate ด้วย zod: `name` trim ยาว 1-80, `email` เป็น `z.email()`, `skills` ไม่เกิน 50 รายการ

- [ ] **Step 4: รัน `npm test`** — คาดว่า PASS ทั้งหมด

- [ ] **Step 5: เขียน UI**

- `upload-form.tsx` (client): เลือกไฟล์ `accept="application/pdf"` → เรียก `/api/parse` → แสดง loading หรือ error → แสดงฟอร์ม `name`, `email`, checkbox `skills` ที่แก้ได้ → ส่งด้วย `useActionState(createProfile, {})`
- `page.tsx`: หัวข้อและ `<UploadForm />`
- `u/[slug]/page.tsx`: `params` เป็น `Promise<{ slug: string }>`, ไม่เจอให้ `notFound()`, แสดง `name` และ `skills` เท่านั้น

- [ ] **Step 6: ตรวจของจริง** — `npm run build` ต้องผ่าน จากนั้น `npm run dev` แล้วอัพโหลด resume จริง 2-3 ไฟล์ (มีแบบ 2 column และภาษาไทย) ตรวจว่าแก้ draft ได้ สร้างหน้าได้ และ `/u/missing` เป็น 404

- [ ] **Step 7: Commit** — `git add app && git commit -m "feat: upload form and profile page"`

---

## ต่อยอดภายหลัง (ไม่อยู่ใน plan นี้)

ย้าย store ไป Supabase, เพิ่ม auth, ใช้ LLM สกัด experience, OCR
