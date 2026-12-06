/**
 * 화면 선택값 ↔ API 코드표.
 * 지역: HF 전세자금보증 기준은 시·도 단위로 관리되며(지역별 최대임차보증금 API가 시·도 법정동코드로 응답),
 * 아래 코드는 행정표준코드관리시스템의 시·도 법정동코드(10자리)다.
 */
export const REGIONS = [
  { code: "1100000000", name: "서울특별시", metro: true },
  { code: "2600000000", name: "부산광역시", metro: false },
  { code: "2700000000", name: "대구광역시", metro: false },
  { code: "2800000000", name: "인천광역시", metro: true },
  { code: "2900000000", name: "광주광역시", metro: false },
  { code: "3000000000", name: "대전광역시", metro: false },
  { code: "3100000000", name: "울산광역시", metro: false },
  { code: "3611000000", name: "세종특별자치시", metro: false },
  { code: "4100000000", name: "경기도", metro: true },
  { code: "5100000000", name: "강원특별자치도", metro: false },
  { code: "4300000000", name: "충청북도", metro: false },
  { code: "4400000000", name: "충청남도", metro: false },
  { code: "5200000000", name: "전북특별자치도", metro: false },
  { code: "4600000000", name: "전라남도", metro: false },
  { code: "4700000000", name: "경상북도", metro: false },
  { code: "4800000000", name: "경상남도", metro: false },
  { code: "5000000000", name: "제주특별자치도", metro: false },
] as const;

export type RegionCode = (typeof REGIONS)[number]["code"];

export function regionName(code: string): string {
  return REGIONS.find((r) => r.code === code)?.name ?? code;
}

/** 결혼 구분 (추천 API weddStcd) */
export const WEDDING_STATUS = [
  { code: "1", label: "미혼" },
  { code: "2", label: "기혼" },
  { code: "3", label: "신혼 (혼인 7년 이내)" },
  { code: "4", label: "결혼예정 (3개월 이내)" },
] as const;

/** 보증 우대 조치 구분 (추천 API grntPrmeActnDvcdCont, 선택) */
export const PRIME_TYPES = [
  { code: "", label: "해당 없음" },
  { code: "01", label: "2자녀 이상" },
  { code: "02", label: "다문화가정" },
  { code: "03", label: "한부모가구" },
] as const;

/** 상환방식 (보증한도 API repayMthdDvcd) */
export const REPAY_METHODS = [
  { code: "01", label: "일시상환" },
  { code: "02", label: "원금균등상환" },
  { code: "03", label: "원금불균등상환" },
  { code: "04", label: "원리금균등상환" },
  { code: "05", label: "체증식상환" },
  { code: "06", label: "혼합형상환" },
] as const;

/** 금융기관코드 → 은행명 (추천상품 상세의 취급은행 trtBankCont 표시용) */
export const BANKS: Record<string, string> = {
  "002": "KDB산업은행",
  "003": "IBK기업은행",
  "004": "KB국민은행",
  "007": "수협은행",
  "011": "NH농협은행",
  "020": "우리은행",
  "023": "SC제일은행",
  "031": "iM뱅크",
  "032": "부산은행",
  "034": "광주은행",
  "035": "제주은행",
  "037": "전북은행",
  "039": "경남은행",
  "081": "하나은행",
  "088": "신한은행",
  "089": "케이뱅크",
  "090": "카카오뱅크",
  "092": "토스뱅크",
};

export function bankNames(codes: string): string[] {
  return codes
    .split("|")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => BANKS[c] ?? `기관코드 ${c}`);
}
