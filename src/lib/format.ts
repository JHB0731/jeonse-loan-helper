/** 금액·이자 계산과 표시용 유틸리티 (클라이언트/서버 공용) */

/** 이자만 납부하는 경우의 월 예상 이자: 대출금액 × (연이율 ÷ 100) ÷ 12, 원 단위 반올림 */
export function monthlyInterest(amount: number, annualRatePercent: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(annualRatePercent)) return NaN;
  return Math.round((amount * (annualRatePercent / 100)) / 12);
}

/** 152602221 → "152,602,221원" */
export function formatWon(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

/** 152602221 → "1억 5,260만 2,221원" (읽기 쉬운 한글 단위) */
export function formatWonKorean(n: number): string {
  if (!Number.isFinite(n)) return "-";
  const v = Math.round(Math.abs(n));
  if (v === 0) return "0원";
  const eok = Math.floor(v / 100_000_000);
  const man = Math.floor((v % 100_000_000) / 10_000);
  const rest = v % 10_000;
  const parts: string[] = [];
  if (eok) parts.push(`${eok.toLocaleString("ko-KR")}억`);
  if (man) parts.push(`${man.toLocaleString("ko-KR")}만`);
  if (rest) parts.push(rest.toLocaleString("ko-KR"));
  return `${n < 0 ? "-" : ""}${parts.join(" ")}원`;
}

/** "1,000,000" / "1000000" / 1000000 → 1000000, 숫자가 아니면 null */
export function parseAmount(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.replace(/[,\s원]/g, "");
  if (!/^\d+$/.test(s)) return null;
  return Number(s);
}

/** 입력창 표시용: 숫자만 남기고 천 단위 콤마 */
export function toCommaString(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("ko-KR");
}

/** "20261123" → "2026.11.23", "202611" → "2026.11" */
export function formatYmd(s: string): string {
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
  if (/^\d{6}$/.test(s)) return `${s.slice(0, 4)}.${s.slice(4, 6)}`;
  return s;
}

export function formatRate(r: number | null): string {
  return r === null || !Number.isFinite(r) ? "-" : `${r.toFixed(2)}%`;
}
