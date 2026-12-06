import { describe, expect, it } from "vitest";
import { demoLimit, demoRecommend } from "./demo";
import { formatWon, formatWonKorean, monthlyInterest, parseAmount, toCommaString } from "./format";
import { extractItems, HfApiError, parseHfResponse } from "./hf";
import { listPeriods, listRatios, normalizeRates, selectRows } from "./rates";
import { calcManAge, validateLimit, validateProfile } from "./validate";

describe("월 이자 계산", () => {
  it("1억 원, 연 4% → 월 333,333원", () => {
    expect(monthlyInterest(100_000_000, 4)).toBe(333_333);
    expect(formatWon(monthlyInterest(100_000_000, 4))).toBe("333,333원");
  });
  it("2억 원, 연 3.85% → 641,667원 (반올림)", () => {
    expect(monthlyInterest(200_000_000, 3.85)).toBe(641_667);
  });
});

describe("금액 표시", () => {
  it("한글 단위", () => {
    expect(formatWonKorean(152_602_221)).toBe("1억 5,260만 2,221원");
    expect(formatWonKorean(300_000_000)).toBe("3억원");
    expect(formatWonKorean(0)).toBe("0원");
  });
  it("입력 정리", () => {
    expect(toCommaString("0012a345")).toBe("12,345");
    expect(parseAmount("1,000,000")).toBe(1_000_000);
    expect(parseAmount("1e5")).toBeNull();
  });
});

const validProfile = {
  regionCode: "1100000000",
  rentGrntAmt: "200,000,000",
  mmrtAmt: "",
  birthDate: "1997-06-15",
  weddStcd: "1",
  incomeAmt: "40,000,000",
  debtAmt: "0",
  ownHsCnt: "0",
  primeCode: "",
};

describe("입력 검증", () => {
  it("정상 입력", () => {
    const r = validateProfile(validProfile);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.rentGrntAmt).toBe(200_000_000);
  });
  it("누락·형식 오류", () => {
    const r = validateProfile({ ...validProfile, rentGrntAmt: "", birthDate: "2015-01-01", regionCode: "9999999999", incomeAmt: "abc" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["birthDate", "incomeAmt", "regionCode", "rentGrntAmt"]);
  });
  it("대출 신청액 > 임차보증금", () => {
    const r = validateLimit({ rentGrntAmt: "100,000,000", incomeAmt: "1", debtAmt: "0", reqLoanAmt: "200,000,000", repayMthdDvcd: "01", guarntRamt: "0" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.reqLoanAmt).toMatch(/임차보증금/);
  });
});

describe("HF 응답 해석", () => {
  it("정상 + items 배열", () => {
    const r = parseHfResponse(
      JSON.stringify({ header: { resultCode: "00", resultMsg: "정상" }, body: { totalCount: 1, items: [{ rcmdProrRnk: 1, grntDvcd: "2D" }] } }),
    );
    expect(r.items).toEqual([{ rcmdProrRnk: 1, grntDvcd: "2D" }]);
  });
  it("body.item 단건, response 래핑, items.item", () => {
    expect(parseHfResponse(JSON.stringify({ header: { resultCode: "00" }, body: { item: { guarntLimitAmt: "1" } } })).items).toHaveLength(1);
    expect(extractItems({ items: { item: [{ a: 1 }, { a: 2 }] } })).toHaveLength(2);
    expect(extractItems({ items: "" })).toEqual([]);
    expect(parseHfResponse(JSON.stringify({ response: { header: { resultCode: "00" }, body: { items: { item: { a: 1 } } } } })).items).toEqual([{ a: 1 }]);
  });
  it("결과 없음", () => {
    expect(parseHfResponse(JSON.stringify({ header: { resultCode: "00" }, body: { totalCount: 0, items: [] } })).items).toEqual([]);
  });
  it("게이트웨이 오류(JSON/XML)와 결과코드 오류는 예외", () => {
    const gw = JSON.stringify({ OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg: "HTTP_ERROR", returnAuthMsg: "HTTP 에러", returnReasonCode: "04" } } });
    expect(() => parseHfResponse(gw)).toThrow(HfApiError);
    expect(() => parseHfResponse(gw)).toThrow(/HTTP 에러.*04/);
    expect(() => parseHfResponse("<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>등록되지 않은 서비스키</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>")).toThrow(/서비스키.*30/);
    expect(() => parseHfResponse(JSON.stringify({ header: { resultCode: "99", resultMsg: "오류" }, body: {} }))).toThrow(/99/);
    expect(() => parseHfResponse("not json", 500)).toThrow(/HTTP 500/);
  });
});

describe("금리 정규화", () => {
  const items = [
    { bssYmStart: "20261123", bssYmEnd: "20261129", organld: "A은행", interest1_1: "90", interest2_1: "2.8", interest3_1: "1.1", interest4_1: "3.9", interest1_2: "100", interest2_2: "2.8", interest3_2: "0.9", interest4_2: "3.7" },
    { bssYmStart: "20261123", bssYmEnd: "20261129", organId: "B은행", interest1_1: "90", interest4_1: "3.5", interest1_2: "100", interest4_2: "0" },
    { bssYmStart: "20261116", bssYmEnd: "20261122", organld: "A은행", interest1_1: "90", interest4_1: "4.0" },
  ];
  const rows = normalizeRates(items);
  it("보증비율별 행으로 펼치고 금리 0은 제외", () => {
    expect(rows).toHaveLength(4);
  });
  it("최신 기간 우선, 같은 기간·비율끼리 낮은 금리순", () => {
    const periods = listPeriods(rows);
    expect(periods[0].start).toBe("20261123");
    expect(listRatios(rows, periods[0].key)[0]).toBe(90);
    expect(selectRows(rows, periods[0].key, 90).map((r) => r.bank)).toEqual(["B은행", "A은행"]);
  });
});

describe("데모 데이터", () => {
  it("다주택이면 추천 결과 없음", () => {
    const r = validateProfile({ ...validProfile, ownHsCnt: "2" });
    if (r.ok) expect(demoRecommend(r.value)).toEqual([]);
  });
  it("청년 조건이면 2건, 이름에 [샘플] 표시", () => {
    const r = validateProfile(validProfile);
    if (r.ok) {
      const out = demoRecommend(r.value);
      expect(out).toHaveLength(2);
      expect(out.every((o) => o.productName.startsWith("[샘플]"))).toBe(true);
    }
  });
  it("보증한도는 0 이상", () => {
    expect(demoLimit({ rentGrntAmt: 2e8, incomeAmt: 4e7, debtAmt: 0, reqLoanAmt: 1.5e8, repayMthdDvcd: "01", guarntRamt: 0 })).toBe(150_000_000);
    expect(demoLimit({ rentGrntAmt: 2e8, incomeAmt: 0, debtAmt: 0, reqLoanAmt: 1.5e8, repayMthdDvcd: "01", guarntRamt: 1e8 })).toBe(0);
  });
});

describe("실제 금리 응답 형식 (2026-12 확인)", () => {
  it("bssYmdStart/organId, 보증비율 0 + 적용금리만 있는 행", () => {
    const rows = normalizeRates([
      { bssYmdStart: "20261123", bssYmdEnd: "20261129", organId: "우리은행", interest1_1: "0", interest2_1: "0", interest3_1: "0", interest4_1: "4.55", interest1_2: "0", interest4_2: "0" },
      { bssYmdStart: "20261123", bssYmdEnd: "20261129", organId: "산업은행", interest1_1: "0", interest4_1: "0", interest1_2: "0", interest4_2: "0" },
    ]);
    expect(rows).toEqual([{ bank: "우리은행", periodStart: "20261123", periodEnd: "20261129", guaranteeRatio: 0, baseRate: null, addRate: null, rate: 4.55 }]);
  });
});

describe("생년월일 → 만 나이", () => {
  it("생일 전후", () => {
    expect(calcManAge("1997-12-07", "2026-12-06")).toBe(28);
    expect(calcManAge("1997-12-06", "2026-12-06")).toBe(29);
  });
  it("2월 29일생은 평년 3월 1일에 한 살", () => {
    expect(calcManAge("2004-02-29", "2027-02-28")).toBe(22);
    expect(calcManAge("2004-02-29", "2027-03-01")).toBe(23);
  });
  it("없는 날짜·미래 날짜는 오류", () => {
    expect(calcManAge("2001-02-30", "2026-12-06")).toBeNull();
    expect(calcManAge("2030-01-01", "2026-12-06")).toBeNull();
  });
});

describe("부채·보증잔액이 없는 경우", () => {
  it("총 부채를 비우면 0원으로 통과", () => {
    const r = validateProfile({ ...validProfile, debtAmt: "" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.debtAmt).toBe(0);
  });
  it("보증한도: 부채·기존 보증잔액을 비워도 0원으로 통과", () => {
    const r = validateLimit({ rentGrntAmt: "200,000,000", incomeAmt: "40,000,000", debtAmt: "", reqLoanAmt: "100,000,000", repayMthdDvcd: "01", guarntRamt: "" });
    expect(r.ok).toBe(true);
    if (r.ok) expect([r.value.debtAmt, r.value.guarntRamt]).toEqual([0, 0]);
  });
  it("숫자가 아닌 값은 여전히 입력 오류", () => {
    const r = validateProfile({ ...validProfile, debtAmt: "없음" });
    expect(r.ok).toBe(false);
  });
});
