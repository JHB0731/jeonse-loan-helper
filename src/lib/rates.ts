/** 전세자금대출 금리 API(rent-loan-rate-info/rate-list) 응답 정규화 */
import { toNumber, type HfItem } from "./hf";

export interface RateRow {
  bank: string;
  periodStart: string; // 기준기간 시작 (YYYYMMDD)
  periodEnd: string; // 기준기간 끝
  guaranteeRatio: number; // 부분보증비율 (%)
  baseRate: number | null; // 기준금리
  addRate: number | null; // 가산금리
  rate: number; // 적용금리
}

/** 한 행에 보증비율 1·2 두 세트가 들어 있으므로 보증비율별 행으로 펼친다. 적용금리가 없거나 0이면 제외. */
export function normalizeRates(items: HfItem[]): RateRow[] {
  const rows: RateRow[] = [];
  for (const it of items) {
    // 명세 표기는 organld(소문자 L)이지만 실제 응답이 organId일 가능성도 함께 처리
    const bank = String(it.organld ?? it.organId ?? it.organNm ?? "").trim();
    // 명세는 bssYmStart/End, 실제 응답은 bssYmdStart/End (2026-12 확인) — 둘 다 처리
    const periodStart = String(it.bssYmdStart ?? it.bssYmStart ?? "").trim();
    const periodEnd = String(it.bssYmdEnd ?? it.bssYmEnd ?? "").trim();
    if (!bank || !periodStart) continue;
    for (const n of [1, 2]) {
      // 실제 응답에서 보증비율·기준·가산금리가 0(미제공)이고 적용금리만 오는 경우가 있어 0은 '미제공'으로 취급
      const ratio = toNumber(it[`interest1_${n}`]) ?? 0;
      const rate = toNumber(it[`interest4_${n}`]);
      if (rate === null || rate <= 0) continue;
      rows.push({
        bank,
        periodStart,
        periodEnd,
        guaranteeRatio: ratio,
        baseRate: positive(toNumber(it[`interest2_${n}`])),
        addRate: positive(toNumber(it[`interest3_${n}`])),
        rate,
      });
    }
  }
  return rows;
}

const positive = (v: number | null) => (v !== null && v > 0 ? v : null);

export const ratioLabel = (r: number) => (r > 0 ? `${r}%` : "보증비율 미표기");

export const periodKey = (r: Pick<RateRow, "periodStart" | "periodEnd">) => `${r.periodStart}-${r.periodEnd}`;

/** 기준기간 목록(최신순) */
export function listPeriods(rows: RateRow[]): { key: string; start: string; end: string }[] {
  const map = new Map<string, { key: string; start: string; end: string }>();
  for (const r of rows) map.set(periodKey(r), { key: periodKey(r), start: r.periodStart, end: r.periodEnd });
  return [...map.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
}

/** 해당 기간의 보증비율 목록 — 행이 많은 비율이 먼저 */
export function listRatios(rows: RateRow[], period: string): number[] {
  const count = new Map<number, number>();
  for (const r of rows) if (periodKey(r) === period) count.set(r.guaranteeRatio, (count.get(r.guaranteeRatio) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([k]) => k);
}

/** 같은 기준기간·보증비율 행만 금리 낮은 순 */
export function selectRows(rows: RateRow[], period: string, ratio: number): RateRow[] {
  return rows.filter((r) => periodKey(r) === period && r.guaranteeRatio === ratio).sort((a, b) => a.rate - b.rate || a.bank.localeCompare(b.bank, "ko"));
}
