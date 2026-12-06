import { connection } from "next/server";
import { Suspense } from "react";
import { isDemoMode } from "@/lib/hf";
import JeonseHelper from "./JeonseHelper";

// 인증키 유무(데모 모드)는 요청 시점의 서버 환경변수로 판단
async function Helper() {
  await connection();
  return <JeonseHelper demo={isDemoMode()} />;
}

export default function Home() {
  return (
    <main>
      <div className="hero">
        <p className="eyebrow">처음 전셋집을 알아보는 분을 위한</p>
        <h1>전세대출 준비 도우미</h1>
        <p className="muted">금리 비교 → 보증상품 추천 → 예상 보증한도 순서로 차근차근 확인해 보세요.</p>
      </div>
      <Suspense fallback={<div className="status loading">불러오는 중이에요…</div>}>
        <Helper />
      </Suspense>
    </main>
  );
}
