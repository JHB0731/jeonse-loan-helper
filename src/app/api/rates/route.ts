import { connection } from "next/server";
import { DEMO_RATE_ROWS } from "@/lib/demo";
import { callHf, errorMessage, getServiceKey, NO_STORE } from "@/lib/hf";
import { normalizeRates } from "@/lib/rates";


/** 은행별 전세자금대출 금리 */
export async function GET() {
  await connection(); // 요청마다 실행 (빌드 시 사전 렌더링 방지)
  const key = getServiceKey();
  if (!key) return Response.json({ mode: "demo", rows: DEMO_RATE_ROWS }, { headers: NO_STORE });

  try {
    const { items } = await callHf("rent-loan-rate-info/rate-list", { numOfRows: 1000 }, key);
    return Response.json({ mode: "live", rows: normalizeRates(items) }, { headers: NO_STORE });
  } catch (e) {
    return Response.json({ mode: "live", error: errorMessage(e) }, { status: 502, headers: NO_STORE });
  }
}
