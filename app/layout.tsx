import type { Metadata } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";

const anuphan = Anuphan({ variable: "--font-anuphan", subsets: ["latin", "thai"] });

export const metadata: Metadata = {
  title: "เรซูเม่เป็นหน้าโปรไฟล์",
  description: "อัปโหลดเรซูเม่ PDF ตรวจข้อมูลที่อ่านได้ แล้วสร้างหน้าโปรไฟล์",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={anuphan.variable}>
      <body>{children}</body>
    </html>
  );
}
