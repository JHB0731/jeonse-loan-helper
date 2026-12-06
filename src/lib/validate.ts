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

/** 오늘(한국 시간) 날짜 YYYY-MM-DD */
export function todayKst(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 생년월일(YYYY-MM-DD)로 기준일의 만 나이. 생일이 지나지 않았으면 1살 뺀다. 2월 29일생은 평년에 3월 1일부터 한 살 더한다. */
export function calcManAge(birth: string, today = todayKst()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null; // 없는 날짜
  if (birth > today) return null;
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - y;
  if (tm < mo || (tm === mo && td < d)) age -= 1;
  return age;
}

function birthAge(raw: Raw, errors: FieldErrors): number {
  const v = raw.birthDate === undefined || raw.birthDate === null ? "" : String(raw.birthDate);
  if (!v) {
    errors.birthDate = "생년월일을 입력해 주세요.";
    return 0;
  }
  const age = calcManAge(v);
  if (age === null) errors.birthDate = "올바른 생년월일을 입력해 주세요.";
  else if (age < 19) errors.birthDate = `만 ${age}세예요. 만 19세 이상부터 조회할 수 있어요.`;
  else if (age > 99) errors.birthDate = "생년월일을 확인해 주세요.";
  return age ?? 0;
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
    age: birthAge(raw, errors), // 생년월일로 계산한 만 나이 (생년월일 자체는 API로 보내지 않음)
    weddStcd: oneOf(raw, "weddStcd", "혼인 상태", WEDDING_STATUS.map((w) => w.code), errors),
    incomeAmt: amount(raw, "incomeAmt", "연소득", errors),
    debtAmt: amount(raw, "debtAmt", "총 부채", errors, { required: false }), // 부채가 없으면 비워 두면 0원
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
    debtAmt: amount(raw, "debtAmt", "총 부채", errors, { required: false }), // 부채가 없으면 비워 두면 0원
    reqLoanAmt: amount(raw, "reqLoanAmt", "대출 신청액", errors, { min: 1 }),
    repayMthdDvcd: oneOf(raw, "repayMthdDvcd", "상환방식", REPAY_METHODS.map((r) => r.code), errors),
    guarntRamt: amount(raw, "guarntRamt", "기존 HF 보증잔액", errors, { required: false }),
  };
  if (!errors.reqLoanAmt && !errors.rentGrntAmt && value.reqLoanAmt > value.rentGrntAmt) {
    errors.reqLoanAmt = "대출 신청액은 임차보증금보다 클 수 없어요.";
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
