/**
 * 데모 모드(인증키 없음) 전용 샘플 데이터.
 * 화면과 응답에 항상 mode: "demo" 로 표시되며, 실데이터 조회 실패 시에는 절대 사용하지 않는다.
 */
import { REGIONS } from "./codes";
import type { RateRow } from "./rates";
import type { LimitInput, ProfileInput } from "./validate";

const P1 = { periodStart: "20261123", periodEnd: "20261129" };
const P0 = { periodStart: "20261116", periodEnd: "20261122" };

function rows(period: typeof P1, data: [string, number, number, number, number][]): RateRow[] {
  // [은행, 기준금리, 가산금리(90%), 가산금리(100%) , 기간 보정]
  return data.flatMap(([bank, base, add90, add100, adj]) => [
    { bank, ...period, guaranteeRatio: 90, baseRate: base, addRate: add90 + adj, rate: +(base + add90 + adj).toFixed(2) },
    { bank, ...period, guaranteeRatio: 100, baseRate: base, addRate: add100 + adj, rate: +(base + add100 + adj).toFixed(2) },
  ]);
}

const BANKS: [string, number, number, number][] = [
  ["샘플은행 A", 2.78, 1.12, 0.95],
  ["샘플은행 B", 2.81, 1.29, 1.08],
  ["샘플은행 C", 2.78, 1.45, 1.21],
  ["샘플은행 D", 2.92, 0.98, 0.86],
  ["샘플은행 E", 2.81, 1.66, 1.4],
];

export const DEMO_RATE_ROWS: RateRow[] = [
  ...rows(P1, BANKS.map(([b, base, a, c]) => [b, base, a, c, 0])),
  ...rows(P0, BANKS.map(([b, base, a, c]) => [b, base, a, c, 0.05])),
];

export interface Recommendation {
  rank: number;
  grntDvcd: string;
  productName: string;
  guaranteeLimit: number | null; // 최대보증한도(고객별)
  loanLimit: number | null; // 최대대출한도(고객별)
  targets: string[]; // 신청대상 요약
  feeRate: string; // 예상 보증료율
  banks: string; // 취급은행 코드 (| 구분)
  guideUrl: string;
  interestSupport: string;
  detailError?: string;
}

/** 지역별 최대 임차보증금(샘플): 수도권 7억, 그 외 5억 */
export function demoMaxRent(regionCode: string): number {
  return REGIONS.find((r) => r.code === regionCode)?.metro ? 700_000_000 : 500_000_000;
}

/** 간단한 규칙으로 만든 샘플 추천. 실제 HF 심사 기준과 다르다. */
export function demoRecommend(p: ProfileInput): Recommendation[] {
  const effectiveRent = p.rentGrntAmt + p.mmrtAmt * 12 * 20; // 월세를 보증금으로 환산(샘플 가정)
  if (effectiveRent > demoMaxRent(p.regionCode) || p.ownHsCnt > 1) return [];
  const incomeCap = Math.max(0, p.incomeAmt * 4 - p.debtAmt);
  const out: Recommendation[] = [];
  if (p.age <= 39 && p.incomeAmt <= 70_000_000 && p.ownHsCnt === 0) {
    const limit = Math.min(300_000_000, Math.round(p.rentGrntAmt * 0.9), incomeCap);
    if (limit > 0)
      out.push({
        rank: 0,
        grntDvcd: "SAMPLE-Y",
        productName: "[샘플] 청년 전세자금보증",
        guaranteeLimit: limit,
        loanLimit: limit,
        targets: ["만 39세 이하, 연소득 7천만 원 이하", "무주택자"],
        feeRate: "0.02%",
        banks: "004|088|020|081",
        guideUrl: "https://www.hf.go.kr",
        interestSupport: "",
      });
  }
  const gLimit = Math.min(444_444_444, Math.round(p.rentGrntAmt * 0.8), incomeCap);
  if (gLimit > 0)
    out.push({
      rank: 0,
      grntDvcd: "SAMPLE-G",
      productName: "[샘플] 일반 전세자금보증",
      guaranteeLimit: gLimit,
      loanLimit: Math.min(Math.round(p.rentGrntAmt * 0.89), Math.round(gLimit / 0.8)),
      targets: ["임차보증금 7억 원(지방 5억 원) 이하", "1주택 이내"],
      feeRate: "0.02%~0.40%",
      banks: "004|088|020|081|003|011",
      guideUrl: "https://www.hf.go.kr",
      interestSupport: "",
    });
  return out.map((r, i) => ({ ...r, rank: i + 1 }));
}

/** 샘플 보증한도 계산. 실제 HF 산식과 다르다. */
export function demoLimit(l: LimitInput): number {
  const byRent = Math.round(l.rentGrntAmt * 0.8);
  const byIncome = Math.max(0, l.incomeAmt * 4 - l.debtAmt);
  const byRepay = l.repayMthdDvcd === "01" ? 1 : 1.05;
  return Math.max(0, Math.min(byRent, Math.round(byIncome * byRepay), l.reqLoanAmt, 444_444_444) - l.guarntRamt);
}
