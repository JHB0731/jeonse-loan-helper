import { afterEach, describe, expect, it, vi } from "vitest";
import { amortizedPayment, didimdolBand, parseBogeumjari, parseDidimdol, pickEffective, repayment } from "./purchase";

vi.mock("next/server", () => ({ connection: async () => {} }));

describe("원리금균등상환", () => {
  it("2억 원, 연 4%, 30년 → 월 954,831원", () => {
    expect(Math.round(amortizedPayment(200_000_000, 4, 30))).toBe(954_831);
    const r = repayment(200_000_000, 4, 30);
    expect(r.monthly).toBe(954_831);
    expect(r.totalPayment).toBe(r.totalInterest + 200_000_000);
    expect(r.totalInterest).toBe(143_739_013);
  });
  it("금리 0%면 원금 균등 분할", () => {
    expect(amortizedPayment(120_000_000, 0, 10)).toBe(1_000_000);
  });
});

describe("디딤돌 소득 구간 경계", () => {
  it.each([
    [0, 20_000_000],
    [20_000_000, 20_000_000],
    [20_000_001, 40_000_000],
    [40_000_000, 40_000_000],
    [60_000_000, 60_000_000],
  ])("%i원 → %i원 이하 구간", (income, band) => expect(didimdolBand(income)).toBe(band));
  it("6천만 원 초과는 구간 없음", () => expect(didimdolBand(60_000_001)).toBeNull());
});

const live = { applyDy: "20261206", interest_10y_2000: "2.85", interest_10y_4000: "3.2", interest_10y_6000: "3.55", interest_30y_2000: "3.1", interest_30y_4000: "", interest_30y_6000: "0" };

describe("금리 파싱", () => {
  it("디딤돌: 소득 구간·만기별, 누락·0은 제외", () => {
    const p = parseDidimdol([live], "20261206")!;
    expect(p.rates[10]).toEqual({ 20_000_000: 2.85, 40_000_000: 3.2, 60_000_000: 3.55 });
    expect(p.rates[30]).toEqual({ 20_000_000: 3.1 });
    expect(p.rates[15]).toEqual({});
  });
  it("보금자리: 만기별", () => {
    const p = parseBogeumjari([{ applyDy: "20261206", interest_10y: "5.1", interest_30y: "5.3" }], "20261206")!;
    expect(p.rates[10]).toEqual({ 0: 5.1 });
    expect(p.rates[20]).toEqual({});
  });
  it("금리 적용일: 조회일 이후(미래)는 제외하고 가장 최근 것을 선택", () => {
    const items = [{ applyDy: "20261201", v: 1 }, { applyDy: "20261206", v: 2 }, { applyDy: "20261210", v: 3 }];
    expect(pickEffective(items, "20261206")?.v).toBe(2);
    expect(pickEffective([{ applyDy: "20261210" }], "20261206")).toBeNull();
    expect(parseBogeumjari([{ applyDy: "20261210", interest_10y: "5" }], "20261206")).toBeNull();
  });
});

describe("/api/purchase-rates", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("한 상품만 API 오류여도 다른 상품 결과는 반환", async () => {
    vi.stubEnv("DATA_GO_KR_SERVICE_KEY", "test-key");
    vi.stubEnv("HF_FORCE_DEMO", "");
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("didimdol")
        ? new Response(JSON.stringify({ OpenAPI_ServiceResponse: { cmmMsgHeader: { returnAuthMsg: "HTTP 에러", returnReasonCode: "04" } } }))
        : new Response(JSON.stringify({ header: { resultCode: "00" }, body: { item: { applyDy: "20000101", interest_30y: "4.3" } } })),
    );
    const { GET } = await import("@/app/api/purchase-rates/route");
    const j = await (await GET()).json();
    expect(j.mode).toBe("live");
    expect(j.didimdol).toEqual({ ok: false, error: "공공데이터 API 오류: HTTP 에러 (코드 04)" });
    expect(j.bogeumjari.ok).toBe(true);
    expect(j.bogeumjari.data.rates[30]).toEqual({ 0: 4.3 });
  });
  it("인증키가 없으면 두 상품 모두 데모", async () => {
    vi.stubEnv("DATA_GO_KR_SERVICE_KEY", "");
    const { GET } = await import("@/app/api/purchase-rates/route");
    const j = await (await GET()).json();
    expect(j.mode).toBe("demo");
    expect(j.didimdol.ok && j.bogeumjari.ok).toBe(true);
  });
});
