/** 입력 검증 (클라이언트에서 먼저 검사하고, 서버에서 같은 규칙으로 다시 검사) */
import { PRIME_TYPES, REGIONS, REPAY_METHODS, WEDDING_STATUS } from "./codes";
import { parseAmount } from "./format";

export type FieldErrors = Record<string, string>;
export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

const MAX_AMOUNT = 9_999_999_999; // API 항목크기 10자리

export interface ProfileInput {
  regionCode: string;
  rentGrntAmt: number; // 임차보증금
  mmrtAmt: number; // 월세
  age: number; // 만 나이
  weddStcd: string; // 결혼 구분
  incomeAmt: number; // 연소득
  debtAmt: number; // 총 부채
  ownHsCnt: number; // 보유주택 수
  primeCode: string; // 보증 우대 조치 구분 (선택)
}

export interface LimitInput {
  rentGrntAmt: number;
  incomeAmt: number;
  debtAmt: number;
  reqLoanAmt: number; // 대출 신청액
  repayMthdDvcd: string; // 상환방식
  guarntRamt: number; // 기존 HF 보증잔액
}

type Raw = Record<string, unknown>;

function amount(
  raw: Raw,
  key: string,
  label: string,
  errors: FieldErrors,
  opts: { min?: number; required?: boolean } = {},
): number {
  const { min = 0, required = true } = opts;
  const v = raw[key];
  if (v === undefined || v === null || v === "") {
    if (required) errors[key] = `${label}을(를) 입력해 주세요.`;
    return 0;
  }
  const n = parseAmount(v);
  if (n === null) errors[key] = `${label}은(는) 숫자로만 입력해 주세요.`;
  else if (n < min) errors[key] = min > 0 ? `${label}은(는) ${min.toLocaleString("ko-KR")}원 이상이어야 해요.` : `${label}을(를) 확인해 주세요.`;
  else if (n > MAX_AMOUNT) errors[key] = `${label}이(가) 너무 커요. 100억 원 미만으로 입력해 주세요.`;
  return n ?? 0;
}

function integer(raw: Raw, key: string, label: string, min: number, max: number, errors: FieldErrors): number {
  const v = raw[key];
  if (v === undefined || v === null || v === "") {
    errors[key] = `${label}을(를) 입력해 주세요.`;
    return 0;
  }
  const n = parseAmount(v);
  if (n === null || !Number.isInteger(n)) errors[key] = `${label}은(는) 숫자로만 입력해 주세요.`;
  else if (n < min || n > max) errors[key] = `${label}은(는) ${min}~${max} 사이로 입력해 주세요.`;
  return n ?? 0;
}

function oneOf(raw: Raw, key: string, label: string, allowed: readonly string[], errors: FieldErrors, required = true): string {
  const v = raw[key] === undefined || raw[key] === null ? "" : String(raw[key]);
  if (!v && !required) return "";
  if (!allowed.includes(v)) errors[key] = `${label}을(를) 선택해 주세요.`;
  return v;
}

export function validateProfile(raw: Raw): Result<ProfileInput> {
  const errors: FieldErrors = {};
  const value: ProfileInput = {
    regionCode: oneOf(raw, "regionCode", "주택 소재지", REGIONS.map((r) => r.code), errors),
    rentGrntAmt: amount(raw, "rentGrntAmt", "임차보증금", errors, { min: 1 }),
    mmrtAmt: amount(raw, "mmrtAmt", "월세", errors, { required: false }),
    age: integer(raw, "age", "만 나이", 19, 99, errors),
    weddStcd: oneOf(raw, "weddStcd", "혼인 상태", WEDDING_STATUS.map((w) => w.code), errors),
    incomeAmt: amount(raw, "incomeAmt", "연소득", errors),
    debtAmt: amount(raw, "debtAmt", "총 부채", errors),
    ownHsCnt: integer(raw, "ownHsCnt", "보유주택 수", 0, 99, errors),
    primeCode: oneOf(raw, "primeCode", "보증 우대 구분", PRIME_TYPES.map((p) => p.code), errors, false),
  };
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function validateLimit(raw: Raw): Result<LimitInput> {
  const errors: FieldErrors = {};
  const value: LimitInput = {
    rentGrntAmt: amount(raw, "rentGrntAmt", "임차보증금", errors, { min: 1 }),
    incomeAmt: amount(raw, "incomeAmt", "연소득", errors),
    debtAmt: amount(raw, "debtAmt", "총 부채", errors),
    reqLoanAmt: amount(raw, "reqLoanAmt", "대출 신청액", errors, { min: 1 }),
    repayMthdDvcd: oneOf(raw, "repayMthdDvcd", "상환방식", REPAY_METHODS.map((r) => r.code), errors),
    guarntRamt: amount(raw, "guarntRamt", "기존 HF 보증잔액", errors),
  };
  if (!errors.reqLoanAmt && !errors.rentGrntAmt && value.reqLoanAmt > value.rentGrntAmt) {
    errors.reqLoanAmt = "대출 신청액은 임차보증금보다 클 수 없어요.";
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
