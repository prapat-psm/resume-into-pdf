import { Button } from "@/components/ui/button";
import { getUserId } from "@/lib/auth";
import { profileStore } from "@/lib/profile-store";
import { signIn, signOut } from "./auth/actions";
import { ErrorMessage } from "./error-message";
import { MyProfile } from "./my-profile";
import { ResumeForm } from "./upload-form";

export default async function Home({ searchParams }: PageProps<"/">) {
  const userId = await getUserId();
  const profile = userId && (await profileStore.getOwn(userId));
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
      {userId ? (
        <div>
          {profile && <MyProfile slug={profile.slug} />}
          <ResumeForm />
          <form action={signOut} className="mt-4">
            <Button type="submit" variant="ghost" className="-ml-4">
              ออกจากระบบ
            </Button>
          </form>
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
