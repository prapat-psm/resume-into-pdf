# เจ้าของเปิดปิดการแชร์เอง Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task.

**Goal:** หน้า `/u/[slug]` เป็นส่วนตัวจนกว่าเจ้าของจะกดแชร์ และเจ้าของปิดหรือเปิดใหม่ได้ทุกเมื่อ

**Architecture:** เพิ่มคอลัมน์ `shared` ในตาราง `profile` ค่าเริ่มต้น `false` `getPublic` คืนเฉพาะแถวที่ `shared = true` เจ้าของเห็นหน้าของตัวเองผ่าน `getOwn` ที่กรองด้วย `ownerId` จาก session

**Tech Stack:** Next.js 16 Server Action, Drizzle, Neon, Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-12-29-accounts-neon-design.md` (เพิ่มบรรทัดของวันที่ 2027-01-03 ใน Task 3)

## สิ่งที่ผู้ใช้จะเจอ

```
สร้างโปรไฟล์ ─▶ /u/[slug] (เจ้าของเท่านั้น)
                 ส่วนตัว เฉพาะคุณที่เห็นหน้านี้        [แชร์หน้านี้]
กดแชร์ ────────▶ แชร์อยู่ ทุกคนที่มีลิงก์เปิดดูได้      [คัดลอกลิงก์] [หยุดแชร์]
```

| ใครเปิด | ส่วนตัว | แชร์อยู่ |
|---|---|---|
| เจ้าของที่ login อยู่ | เห็น พร้อมปุ่มแชร์ | เห็น พร้อมปุ่มหยุดแชร์ |
| คนอื่น หรือเจ้าของที่ออกจากระบบแล้ว | 404 เหมือนลิงก์ที่ไม่มีจริง | เห็นชื่อ ตำแหน่ง ทักษะ |

## Global Constraints

- โปรไฟล์ที่มีอยู่แล้วกลายเป็นส่วนตัวหลัง migrate เพราะเจ้าของยังไม่เคยกดแชร์
- อัปโหลดใหม่คงสถานะแชร์เดิม หยุดแชร์แล้วแชร์ใหม่ได้ลิงก์เดิม
- คนนอกแยกไม่ออกว่าลิงก์เป็นส่วนตัวหรือไม่มีจริง
- `ownerId` มาจาก `getUserId()` เท่านั้น `shownTo` ใช้เทียบบัญชีเท่านั้น email ไม่ออกไปที่ `/u/[slug]`
- ปุ่มหลักสีน้ำเงินหนึ่งปุ่มต่อหน้า ใช้ component ใน `components/ui`

## Review Focus

- เปลี่ยนเป็นส่วนตัวแล้ว คนที่เปิดหน้าค้างไว้ reload ต้องได้ 404
- บัญชี ก กดแชร์หรือหยุดแชร์ของบัญชี ข ไม่ได้
- ลิงก์ที่มีคำเก่าแต่ uuid ถูก ต้องไม่ redirect เมื่อเป็นส่วนตัว เพราะจะเผยชื่อใหม่
- metadata ของหน้าส่วนตัวต้องไม่มีชื่อ
- ออกจากระบบแล้วกด back จากหน้าส่วนตัวต้องไม่เห็นโปรไฟล์

### Task 1: เก็บสถานะแชร์

**Files:** `lib/db/schema.ts`, `drizzle/0002_profile_shared.sql`, `lib/profile-store.ts`, test: `lib/profile-store.dbtest.ts`

**Produces:** `setShared(ownerId: string, shared: boolean): Promise<void>`, `getOwn` คืน `shared: boolean`, `getPublic(slug)` คืน `null` เมื่อไม่ได้แชร์

- [ ] test ที่ fail: โปรไฟล์ใหม่ `getPublic` เป็น `null`; หลัง `setShared(jane, true)` อ่านได้ทั้งลิงก์ปัจจุบันและลิงก์คำเก่า; หลัง `false` เป็น `null` ทั้งคู่; `save` ซ้ำคง `shared`; `setShared(somchai, …)` ไม่เปลี่ยนของ jane
- [ ] `shared: boolean("shared").notNull().default(false)` แล้ว `npm run db:generate -- --name profile_shared`
- [ ] `npm run test:db` ผ่าน แล้ว commit

### Task 2: ปุ่มแชร์

**Files:** `app/actions.ts`, `app/u/[slug]/page.tsx`, สร้าง `app/u/[slug]/share-bar.tsx`, `app/page.tsx`, test: `app/actions.test.ts`, `e2e/account.spec.ts`

**Consumes:** `setShared`, `getOwn` · **Produces:** `setSharing(shownTo: string, shared: boolean): Promise<{ error?: string }>`

- [ ] test ที่ fail ของ action: ไม่มี session, คนละบัญชี, `shared` ที่ไม่ใช่ boolean ไม่เรียก `setShared`
- [ ] e2e ที่ fail: ผู้ชมได้ 404 ก่อนแชร์, 200 หลังแชร์, 404 หลังหยุดแชร์; ข้อ back ใน Review Focus; จอ 390px ไม่ scroll แนวนอน
- [ ] หน้า `/u/[slug]` ลอง `getOwn` ของผู้ที่ login ก่อน ถ้า slug ตรงหรือ uuid ตรงแสดงแถบเจ้าของ ไม่อย่างนั้นใช้ `getPublic`
- [ ] หน้าแรกบอกสถานะ "ส่วนตัว" หรือ "แชร์อยู่" แทนข้อความเดิมใน PR 8
- [ ] ทุก test ผ่าน แล้ว commit

### Task 3: เอกสารและตรวจซ้ำ

- [ ] แก้ README, AGENTS.md และ spec ให้ตรง
- [ ] `npm run check`, `test:db`, `test:e2e`, agent `automate` แล้ว `tester`

## หลัง merge

ต้องรัน `npm run db:migrate` บน Mac ก่อนเปิดโค้ดใหม่

## ไม่ทำในรอบนี้

วันหมดอายุของลิงก์, แชร์เฉพาะบางคน, สร้างลิงก์ใหม่แทนลิงก์เดิม
