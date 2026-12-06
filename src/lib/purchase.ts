/** 주택 구입 대출(디딤돌대출·u-보금자리론) 금리 선택과 원리금균등상환 계산 — 클라이언트/서버 공용 */
import { toNumber, type HfItem } from "./hf";

export const TERMS = [10, 15, 20, 30] as const;
export type Term = (typeof TERMS)[number];

/** 디딤돌 API가 제공하는 소득 구간 상한(원) — 부부합산 연소득이 상한 이하인 가장 낮은 구간을 적용 */
export const DIDIMDOL_BANDS = [20_000_000, 40_000_000, 60_000_000] as const;
export type Band = (typeof DIDIMDOL_BANDS)[number];

export interface ProductRates {
  applyDy: string; // 금리적용일 YYYYMMDD
  /** 디딤돌: rates[term][band], 보금자리: rates[term][0] */
  rates: Partial<Record<Term, Partial<Record<number, number>>>>;
}

export type ProductResult = { ok: true; data: ProductRates } | { ok: false; error: string };

export const NO_RATE = "조회 가능한 금리 없음";

/** 소득 구간 선택: 20,000,000원 → 2천만 이하, 20,000,001원 → 4천만 이하, 60,000,001원 이상 → null */
export function didimdolBand(income: number): Band | null {
  return DIDIMDOL_BANDS.find((b) => income <= b) ?? null;
}

export function bandLabel(b: Band): string {
  return `연소득 ${b / 10_000_000}천만 원 이하 구간`;
}

/** YYYYMMDD 문자열 비교로, 조회일(today) 이전·당일 중 가장 최근 금리적용일의 항목을 고른다. */
export function pickEffective(items: HfItem[], today: string): HfItem | null {
  const valid = items
    .map((it) => ({ it, d: String(it.applyDy ?? "").trim() }))
    .filter(({ d }) => /^\d{8}$/.test(d) && d <= today)
    .sort((a, b) => (a.d < b.d ? 1 : -1));
  return valid[0]?.it ?? null;
}

const rate = (v: unknown) => {
  const n = toNumber(v);
  return n !== null && n > 0 ? n : undefined; // 누락·0·음수는 금리 없음
};

export function parseDidimdol(items: HfItem[], today: string): ProductRates | null {
  const it = pickEffective(items, today);
  if (!it) return null;
  const rates: ProductRates["rates"] = {};
  for (const t of TERMS) {
    rates[t] = {};
    for (const b of DIDIMDOL_BANDS) {
      const r = rate(it[`interest_${t}y_${b / 10_000}`]);
      if (r !== undefined) rates[t]![b] = r;
    }
  }
  return { applyDy: String(it.applyDy), rates };
}

export function parseBogeumjari(items: HfItem[], today: string): ProductRates | null {
  const it = pickEffective(items, today);
  if (!it) return null;
  const rates: ProductRates["rates"] = {};
  for (const t of TERMS) {
    const r = rate(it[`interest_${t}y`]);
    rates[t] = r === undefined ? {} : { 0: r };
  }
  return { applyDy: String(it.applyDy), rates };
}

/** 원리금균등상환 월 상환액: P·r / (1 − (1+r)^−n), r = 연이율/12/100 */
export function amortizedPayment(principal: number, annualRatePercent: number, years: number): number {
  const n = years * 12;
  const r = annualRatePercent / 100 / 12;
  if (principal <= 0 || n <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

export interface Repayment {
  monthly: number; // 원 단위 반올림
  totalPayment: number;
  totalInterest: number;
}

export function repayment(principal: number, annualRatePercent: number, years: number): Repayment {
  const m = amortizedPayment(principal, annualRatePercent, years);
  const total = m * years * 12;
  return { monthly: Math.round(m), totalPayment: Math.round(total), totalInterest: Math.round(total - principal) };
}

/** 오늘(한국 시간) YYYYMMDD */
export function todayYmd(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
}

export const PRODUCT_INFO = {
  didimdol: {
    name: "내집마련 디딤돌대출",
    guideUrl: "https://nhuf.molit.go.kr",
    guideLabel: "주택도시기금 공식 안내에서 자격·한도 확인",
    rateBasis: "부부합산 연소득 구간과 만기에 맞는 금리",
  },
  bogeumjari: {
    name: "u-보금자리론",
    guideUrl: "https://bank.hf.go.kr/IBMN01M002",
    guideLabel: "한국주택금융공사 보금자리론 안내에서 자격·한도 확인",
    rateBasis: "만기별 금리",
  },
} as const;

/** 데모 모드 샘플 금리 (실제 값 아님) */
export function demoPurchaseRates(today: string): { didimdol: ProductRates; bogeumjari: ProductRates } {
  return {
    didimdol: {
      applyDy: today,
      rates: {
        10: { 20_000_000: 2.85, 40_000_000: 3.2, 60_000_000: 3.55 },
        15: { 20_000_000: 2.95, 40_000_000: 3.3, 60_000_000: 3.65 },
        20: { 20_000_000: 3.05, 40_000_000: 3.4, 60_000_000: 3.75 },
        30: { 20_000_000: 3.1, 40_000_000: 3.45, 60_000_000: 3.8 },
      },
    },
    bogeumjari: { applyDy: today, rates: { 10: { 0: 4.1 }, 15: { 0: 4.2 }, 20: { 0: 4.25 }, 30: { 0: 4.3 } } },
  };
}
