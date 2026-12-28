import { ResumeForm } from "./upload-form";

export default function Home() {
  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-5 py-10 md:grid-cols-[5fr_6fr] md:gap-14 md:py-20">
      <div>
        <h1 className="max-w-[14ch] text-4xl leading-tight font-semibold text-balance md:text-5xl md:leading-tight">
          เปลี่ยนเรซูเม่เป็นหน้าโปรไฟล์
        </h1>
        <p className="mt-5 max-w-[42ch] text-muted-foreground">
          ระบบอ่านไฟล์แล้วขีดทักษะที่รู้จักไว้ให้ ทั้งภาษาไทยและอังกฤษ คุณตรวจแก้ก่อนสร้างหน้าได้
        </p>
        <p className="mt-8 max-w-[42ch] border-l-2 pl-4 text-lg leading-loose" aria-label="ตัวอย่างคำที่ระบบจับได้">
          พัฒนาระบบจองคิวด้วย <span className="marked">Next.js</span> และ{" "}
          <span className="marked">PostgreSQL</span> ดูแลทีมสี่คน มี<span className="marked">ภาวะผู้นำ</span>
        </p>
      </div>
      <ResumeForm />
    </main>
  );
}
