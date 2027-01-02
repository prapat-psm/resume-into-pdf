"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keywordLabel } from "@/lib/keyword-label";
import { KEYWORDS, type Keyword } from "@/lib/keywords";
import type { ProfileDraft } from "@/lib/parse";
import { MAX_PDF_BYTES, PDF_TOO_LARGE } from "@/lib/upload-limit";
import { createProfile } from "./actions";
import { ErrorMessage } from "./error-message";

export function ResumeForm({ accountId }: { accountId: string }) {
  const [draft, setDraft] = useState<ProfileDraft>();

  return (
    <section className="rounded-md border bg-card p-6 md:p-8">
      {draft ? (
        <ReviewDraft accountId={accountId} draft={draft} onRestart={() => setDraft(undefined)} />
      ) : (
        <UploadResume onDraft={setDraft} />
      )}
    </section>
  );
}

function UploadResume({ onDraft }: { onDraft: (draft: ProfileDraft) => void }) {
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    const file = body.get("file");
    if (file instanceof File && file.size > MAX_PDF_BYTES) return setError(PDF_TOO_LARGE);
    setError("");
    setReading(true);
    try {
      const res = await fetch("/api/parse", { method: "POST", body });
      const data = await res.json();
      if (res.ok) onDraft(data);
      else setError(data.error);
    } catch {
      setError("เชื่อมต่อไม่สำเร็จ ลองอัปโหลดอีกครั้ง");
    } finally {
      setReading(false);
    }
  }

  return (
    <form onSubmit={upload} className="grid gap-5">
      <h2 className="text-xl font-semibold">เลือกไฟล์เรซูเม่</h2>
      <div className="grid gap-2">
        <Label htmlFor="file">ไฟล์ PDF ไม่เกิน 4 MB</Label>
        <Input
          id="file"
          name="file"
          type="file"
          accept="application/pdf"
          required
          aria-describedby="file-note"
          className="h-12 py-2 file:mr-3 file:cursor-pointer file:text-primary"
        />
        <p id="file-note" className="text-sm text-muted-foreground">
          ใช้ไฟล์เพื่ออ่านข้อความเท่านั้น ไม่เก็บไฟล์ไว้
        </p>
      </div>
      <ErrorMessage text={error} />
      <Button type="submit" size="lg" disabled={reading} className="justify-self-start">
        {reading ? "กำลังอ่านไฟล์…" : "อ่านเรซูเม่"}
      </Button>
    </form>
  );
}

async function saveDraft(
  accountId: string,
  prev: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  try {
    return await createProfile(accountId, prev, form);
  } catch (error) {
    unstable_rethrow(error); // redirect() works by throwing
    return { error: "บันทึกไม่สำเร็จ ข้อมูลที่แก้ไว้ยังอยู่ ลองกดอีกครั้ง" };
  }
}

function ReviewDraft({
  accountId,
  draft,
  onRestart,
}: {
  accountId: string;
  draft: ProfileDraft;
  onRestart: () => void;
}) {
  const [state, submit, saving] = useActionState(saveDraft.bind(null, accountId), {});
  // Controlled, because React resets a form's own fields after an action, also when it returns an error.
  const [name, setName] = useState(draft.name);
  const [position, setPosition] = useState(draft.position);
  const [email, setEmail] = useState(draft.email);
  const [skills, setSkills] = useState(draft.skills);

  const found = KEYWORDS.filter(({ en }) => draft.skills.includes(en));
  const others = KEYWORDS.filter(({ en }) => !draft.skills.includes(en));
  const toggle = (en: string, on: boolean) =>
    setSkills((now) => (on ? [...now, en] : now.filter((skill) => skill !== en)));

  return (
    <form action={submit} className="grid gap-6">
      <h2 className="text-xl font-semibold">ตรวจข้อมูลที่อ่านได้</h2>
      <div className="grid gap-2">
        <Label htmlFor="name">ชื่อ</Label>
        <Input
          id="name"
          name="name"
          autoFocus
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-describedby="name-note"
        />
        <p id="name-note" className="text-sm text-muted-foreground">
          ชื่อที่อ่านจาก PDF อาจเพี้ยน ตรวจตัวสะกดอีกครั้ง
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="position">ตำแหน่งงาน</Label>
        <Input
          id="position"
          name="position"
          maxLength={80}
          value={position}
          onChange={(event) => setPosition(event.target.value)}
          aria-describedby="position-note"
        />
        <p id="position-note" className="text-sm text-muted-foreground">
          ไม่บังคับ แสดงใต้ชื่อ ถ้าเป็นภาษาอังกฤษจะอยู่ในลิงก์ที่สร้างครั้งแรกด้วย
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">อีเมล</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby="email-note"
        />
        <p id="email-note" className="text-sm text-muted-foreground">
          ไม่แสดงบนหน้าโปรไฟล์
        </p>
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-3 text-sm font-medium">ทักษะที่พบ</legend>
        {found.length > 0 ? (
          <SkillList keywords={found} skills={skills} onToggle={toggle} />
        ) : (
          <p className="text-sm text-muted-foreground">ไม่พบทักษะที่ระบบรู้จัก เลือกเองได้จากรายการด้านล่าง</p>
        )}
        <details open={found.length === 0 || undefined}>
          <summary className="cursor-pointer text-sm font-medium text-primary">เพิ่มทักษะที่ระบบไม่พบ</summary>
          <div className="mt-3">
            <SkillList keywords={others} skills={skills} onToggle={toggle} />
          </div>
        </details>
      </fieldset>
      <ErrorMessage text={state.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "กำลังสร้างหน้า…" : "สร้างหน้าโปรไฟล์"}
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={onRestart}>
          เลือกไฟล์อื่น
        </Button>
      </div>
    </form>
  );
}

function SkillList({
  keywords,
  skills,
  onToggle,
}: {
  keywords: Keyword[];
  skills: string[];
  onToggle: (en: string, on: boolean) => void;
}) {
  return (
    <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
      {keywords.map((keyword) => {
        const checked = skills.includes(keyword.en);
        const { main, other } = keywordLabel(keyword);
        return (
          <li key={keyword.en}>
            <Label className="min-h-9 cursor-pointer leading-normal font-normal">
              <Checkbox
                name="skills"
                value={keyword.en}
                checked={checked}
                onCheckedChange={(on) => onToggle(keyword.en, on === true)}
              />
              <span>
                <span className={checked ? "marked" : undefined}>{main}</span>{" "}
                <span className="text-xs text-muted-foreground">{other}</span>
              </span>
            </Label>
          </li>
        );
      })}
    </ul>
  );
}
