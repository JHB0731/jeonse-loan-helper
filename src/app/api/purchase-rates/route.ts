import { connection } from "next/server";
import { callHf, errorMessage, getServiceKey, NO_STORE } from "@/lib/hf";
import { demoPurchaseRates, parseBogeumjari, parseDidimdol, todayYmd, type ProductRates, type ProductResult } from "@/lib/purchase";

async function load(path: string, parse: (items: never[], today: string) => ProductRates | null, key: string, today: string): Promise<ProductResult> {
  try {
    const { items } = await callHf(path, { numOfRows: 100 }, key);
    const data = parse(items as never[], today);
    return data ? { ok: true, data } : { ok: false, error: "조회일에 유효한 금리 적용일 정보가 없어요." };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** 디딤돌대출·u-보금자리론 금리. 한 상품이 실패해도 다른 상품 결과는 그대로 반환한다. */
export async function GET() {
  await connection();
  const today = todayYmd();
  const key = getServiceKey();
  if (!key) {
    const d = demoPurchaseRates(today);
    return Response.json({ mode: "demo", today, didimdol: { ok: true, data: d.didimdol }, bogeumjari: { ok: true, data: d.bogeumjari } }, { headers: NO_STORE });
  }
  const [didimdol, bogeumjari] = await Promise.all([
    load("didimdol-loan-rate/didimdol-info", parseDidimdol, key, today),
    load("u-loan-rate/uloan-info", parseBogeumjari, key, today),
  ]);
  return Response.json({ mode: "live", today, didimdol, bogeumjari }, { headers: NO_STORE });
}
