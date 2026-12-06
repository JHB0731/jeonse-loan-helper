import { demoRecommend, type Recommendation } from "@/lib/demo";
import { callHf, errorMessage, getServiceKey, NO_STORE, toNumber } from "@/lib/hf";
import { validateProfile } from "@/lib/validate";


/**
 * 고객 특성별 전세자금보증상품 추천.
 * 소득·부채 등 입력값은 이 요청의 조회에만 쓰고 저장하거나 로그로 남기지 않는다(POST 본문으로 받아 URL 로그에도 남지 않음).
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ errors: { form: "요청 형식이 올바르지 않아요." } }, { status: 400, headers: NO_STORE });
  }
  const v = validateProfile(body);
  if (!v.ok) return Response.json({ errors: v.errors }, { status: 400, headers: NO_STORE });
  const p = v.value;

  const key = getServiceKey();
  if (!key) return Response.json({ mode: "demo", items: demoRecommend(p) }, { headers: NO_STORE });

  try {
    const params: Record<string, string | number> = {
      numOfRows: 10,
      rentGrntAmt: p.rentGrntAmt,
      trgtLwdgCd: p.regionCode,
      age: p.age,
      weddStcd: p.weddStcd,
      myIncmAmt: p.incomeAmt,
      myTotDebtAmt: p.debtAmt,
      ownHsCnt: p.ownHsCnt,
      mmrtAmt: p.mmrtAmt,
    };
    if (p.primeCode) params.grntPrmeActnDvcdCont = p.primeCode;

    const { items } = await callHf("jnse-rcmd-info-v2/jnse-rcmd-list-v2", params, key);
    const sorted = [...items].sort((a, b) => Number(a.rcmdProrRnk ?? 99) - Number(b.rcmdProrRnk ?? 99));

    // 추천 결과에는 보증구분코드만 오므로 상품 상세(이름·대상·보증료율·취급은행)를 함께 조회
    const details = await Promise.allSettled(
      sorted.map((it) => callHf("jnse-rcmd-info-v2/jnse-prod-dtl-info-v2", { grntDvcd: String(it.grntDvcd) }, key)),
    );

    const result: Recommendation[] = sorted.map((it, i) => {
      const d = details[i];
      const detail = d.status === "fulfilled" ? d.value.items[0] : undefined;
      const code = String(it.grntDvcd ?? "");
      return {
        rank: Number(it.rcmdProrRnk ?? i + 1),
        grntDvcd: code,
        productName: detail?.rcmdProdNm ? String(detail.rcmdProdNm) : `보증상품 (코드 ${code})`,
        guaranteeLimit: toNumber(it.grntLmtAmt),
        loanLimit: toNumber(it.loanLmtAmt),
        targets: detail?.reqTrgtCont ? String(detail.reqTrgtCont).split("|").map((s) => s.trim()).filter(Boolean) : [],
        feeRate: detail?.exptGrfeRateCont ? String(detail.exptGrfeRateCont) : "",
        banks: detail?.trtBankCont ? String(detail.trtBankCont) : "",
        guideUrl: detail?.guidUrl ? String(detail.guidUrl) : "",
        interestSupport: detail?.intSprtCont ? String(detail.intSprtCont) : "",
        detailError: detail ? undefined : "상품 상세정보를 불러오지 못했어요.",
      };
    });
    return Response.json({ mode: "live", items: result }, { headers: NO_STORE });
  } catch (e) {
    return Response.json({ mode: "live", error: errorMessage(e) }, { status: 502, headers: NO_STORE });
  }
}
