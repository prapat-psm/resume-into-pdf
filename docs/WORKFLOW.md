# Workflow

ใช้ plugin `superpowers` เป็นหลัก และมี agent สองตัวตรวจซ้ำก่อนเปิด PR

```
คิด ─▶ วางแผน ─▶ เขียนแบบ TDD ─▶ automate ─▶ tester ─▶ คน push ─▶ AI review
                      ▲               │          │                     │
                      └───────────────┴── แก้ไม่เกิน 3 loop ───────────┘
```

| ขั้น | ใช้อะไร | ได้อะไร |
|---|---|---|
| 1. คิด | `superpowers:brainstorming` | ขอบเขตที่ตกลงกันแล้ว |
| 2. วางแผน | `superpowers:writing-plans` | ไฟล์ใน `docs/superpowers/plans/` |
| 3. เขียน | `superpowers:executing-plans` และ `test-driven-development` | โค้ดพร้อม test |
| 4. ตรวจอัตโนมัติ | agent `automate` | test ครบทุกพฤติกรรมที่เปลี่ยน |
| 5. ลองทำให้พัง | agent `tester` | ตารางปัญหาและ edge cases |
| 6. เปิด PR | เจ้าของ repo push | CI และ AI review เริ่มเอง |

เรียก agent ใน Claude Code ด้วยข้อความ เช่น "ใช้ automate ตรวจงานนี้ แล้วต่อด้วย tester"

งานเล็ก เช่น แก้คำผิด ข้ามขั้น 1 และ 2 ได้

## กฎ 3 loop

หนึ่ง loop คือแก้แล้วตรวจใหม่หนึ่งครั้ง

| Review | ถ้ายังมี critical หรือ must fix |
|---|---|
| รอบ 1, 2, 3 | แก้ loop ที่ 1, 2, 3 |
| รอบ 4 | หยุดแก้ สรุป root cause และ solution idea ให้คนเลือก |

รอบที่ผ่านแล้วจะเริ่มนับใหม่ ส่วนการรันซ้ำบน commit เดิมไม่นับเพิ่ม บน GitHub ระบบนับให้เอง หลังรอบ 4 ให้เลือกแนวทางแล้วติด label `ai-review-again` เพื่อเริ่มใหม่ ในเครื่องให้คนที่สั่ง agent เป็นคนนับ

## AI review

ผลมาเป็นคอมเมนต์เดียวต่อรอบ มีสี่ตาราง

| ตาราง | ความหมาย | ขวาง merge |
|---|---|---|
| Critical | ช่องโหว่ ข้อมูลรั่วหรือหาย flow หลักพัง | ใช่ |
| Must fix | bug จริง ผิดกฎ หรือไม่มี test | ใช่ |
| Nice to have | ทำให้ดีขึ้น | ไม่ |
| Edge cases | สถานการณ์ที่ควรคิดถึง และตอนนี้เกิดอะไรขึ้น | ไม่ |

"ขวาง" คือ check เป็นสีแดง จะห้าม merge จริงต้องตั้ง branch protection ให้ check `review` เป็น required

### ตั้งค่าครั้งแรก

1. เพิ่ม secret หนึ่งตัวใน Settings > Secrets and variables > Actions
   - `CLAUDE_CODE_OAUTH_TOKEN` ถ้ามี Claude Pro หรือ Max สร้างด้วยคำสั่ง `claude setup-token`
   - `ANTHROPIC_API_KEY` ถ้าจ่ายตามการใช้งาน
2. สร้าง label ชื่อ `ai-review-again`

ถ้ายังไม่มี secret งานจะข้าม review และขึ้นคำเตือน PR จาก fork จะไม่ถูก review เพราะ GitHub ไม่ส่ง secret ให้
