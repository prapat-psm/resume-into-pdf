import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth";
import { oldLinkWillRedirect, profileStore } from "@/lib/profile-store";
import { signIn, signOut } from "./auth/actions";
import { DeleteAccount } from "./delete-account";
import { ErrorMessage } from "./error-message";
import { ResumeForm } from "./upload-form";

export default async function Home({ searchParams }: PageProps<"/">) {
  const user = await getUser();
  const profile = user && (await profileStore.getOwn(user.id));
  const loginFailed = (await searchParams).login === "failed";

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
      {user ? (
        <div>
          <form action={signOut} className="mb-6 flex items-center justify-between gap-4 border-b pb-3">
            <p className="min-w-0 text-sm wrap-anywhere text-muted-foreground">
              เข้าสู่ระบบด้วย <span className="text-foreground">{user.email}</span>
            </p>
            <Button type="submit" variant="ghost">
              ออกจากระบบ
            </Button>
          </form>
          {profile && (
            <section aria-label="โปรไฟล์ของฉัน" className="mb-6 grid gap-2">
              <Link
                href={`/u/${profile.slug}`}
                className="justify-self-start font-medium text-primary underline underline-offset-4"
              >
                เปิดหน้าโปรไฟล์
              </Link>
              <p className="text-sm">
                {profile.shared
                  ? "แชร์อยู่ ทุกคนที่มีลิงก์เปิดดูได้ แม้คุณออกจากระบบแล้ว"
                  : "ส่วนตัว เฉพาะคุณที่เห็น กดแชร์ได้ในหน้าโปรไฟล์"}
              </p>
              <p className="text-sm text-muted-foreground">
                อัปโหลดใหม่จะแทนที่ข้อมูลเดิม{" "}
                {oldLinkWillRedirect(profile.slug)
                  ? "ลิงก์จะเปลี่ยนตามชื่อกับตำแหน่ง และลิงก์เดิมจะพาไปลิงก์ใหม่"
                  : "และได้ลิงก์รูปแบบใหม่ ลิงก์เดิมจะเปิดไม่ได้อีก ถ้าเคยแชร์ไว้ต้องส่งลิงก์ใหม่ให้"}
              </p>
            </section>
          )}
          <ResumeForm accountId={user.id} />
          <div className="mt-4">
            <DeleteAccount accountId={user.id} />
          </div>
        </div>
      ) : (
        <SignIn failed={loginFailed} />
      )}
    </main>
  );
}

function SignIn({ failed }: { failed: boolean }) {
  return (
    <section className="grid content-start gap-5 self-start rounded-md border bg-card p-6 md:p-8">
      <h2 className="text-xl font-semibold">เข้าสู่ระบบก่อนอัปโหลด</h2>
      <p className="text-sm text-muted-foreground">
        หนึ่งบัญชีมีหนึ่งหน้าโปรไฟล์ คุณแก้หรือลบข้อมูลของตัวเองได้ทุกเมื่อ
      </p>
      <ErrorMessage text={failed ? "เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง" : undefined} />
      <form action={signIn}>
        <Button type="submit" size="lg">
          เข้าสู่ระบบด้วย Google
        </Button>
      </form>
    </section>
  );
}
