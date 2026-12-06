import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { isDemoMode } from "@/lib/hf";
import PurchaseHelper from "./PurchaseHelper";

export const metadata: Metadata = {
  title: "주택 구입 대출 비교 · 대출 준비 도우미",
  description: "내집마련 디딤돌대출과 u-보금자리론의 금리, 월 상환액, 총이자를 같은 조건으로 비교해요.",
};

async function Helper() {
  await connection();
  return <PurchaseHelper demo={isDemoMode()} />;
}

export default function PurchasePage() {
  return (
    <main>
      <div className="hero">
        <p className="eyebrow">처음 내 집을 사는 분을 위한</p>
        <h1>주택 구입 대출 비교</h1>
        <p className="muted">내집마련 디딤돌대출과 u-보금자리론을 같은 대출금액·만기로 나란히 비교해요.</p>
      </div>
      <Suspense fallback={<div className="status loading">불러오는 중이에요…</div>}>
        <Helper />
      </Suspense>
    </main>
  );
}
