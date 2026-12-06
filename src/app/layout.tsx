import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "전세대출 준비 도우미",
  description: "전세대출 금리·보증상품·보증한도와 주택 구입 대출(디딤돌·u-보금자리론)을 공공데이터로 비교해요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#14171c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <div className="shell">
          <Nav />
          {children}
        </div>
        <footer className="site-footer">
          <p>
            데이터 출처: 공공데이터포털 · 한국주택금융공사 오픈API. 이 서비스의 결과는 참고용이며, 실제 대출 조건과 한도는 금융기관 심사 결과에 따라 달라요.
          </p>
        </footer>
      </body>
    </html>
  );
}
