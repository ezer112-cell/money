import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "은영 ♥ 진수 부부 자산노트 | 우리 가정 자산흐름 관리",
  description:
    "은영·진수 부부의 급여 분배 흐름도, 보유 자산 현황, 2026년 저축 목표 트래커, 가계부 지출 분석 및 장기 복리 시뮬레이션",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "부부 자산노트",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F4F6F9",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-[#F4F6F9] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
