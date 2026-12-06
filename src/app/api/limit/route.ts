import { demoLimit } from "@/lib/demo";
import { callHf, errorMessage, getServiceKey, NO_STORE, toNumber } from "@/lib/hf";
import { validateLimit } from "@/lib/validate";


/** 전세자금보증 보증한도금액 조회. 입력값은 조회에만 쓰고 저장·로그하지 않는다. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ errors: { form: "요청 형식이 올바르지 않아요." } }, { status: 400, headers: NO_STORE });
  }
  const v = validateLimit(body);
  if (!v.ok) return Response.json({ errors: v.errors }, { status: 400, headers: NO_STORE });
  const l = v.value;

  const key = getServiceKey();
  if (!key) return Response.json({ mode: "demo", limit: demoLimit(l) }, { headers: NO_STORE });

  try {
    const { items } = await callHf(
      "hg-guarntee-limit-amt/guarntee-info",
      {
        numOfRows: 10,
        reqLoanAmt: l.reqLoanAmt,
        repayMthdDvcd: l.repayMthdDvcd,
        guarntRamt: l.guarntRamt,
        incmAmt: l.incomeAmt,
        debtAmt: l.debtAmt,
        rentGuarntAmt: l.rentGrntAmt,
      },
      key,
    );
    const limit = toNumber(items[0]?.guarntLimitAmt);
    return Response.json({ mode: "live", limit }, { headers: NO_STORE });
  } catch (e) {
    return Response.json({ mode: "live", error: errorMessage(e) }, { status: 502, headers: NO_STORE });
  }
}
