import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "전세대출 준비 도우미",
  description: "은행별 전세대출 금리와 월 이자를 비교하고, 내 조건에 맞는 HF 전세보증상품과 예상 보증한도를 조회해요.",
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
        <div className="shell">{children}</div>
        <footer className="site-footer">
          <p>
            데이터 출처: 공공데이터포털 · 한국주택금융공사 오픈API. 이 서비스의 결과는 참고용이며, 실제 대출 조건과 한도는 금융기관 심사 결과에 따라 달라요.
          </p>
        </footer>
      </body>
    </html>
  );
}
