"use client";

import { useId, type ReactNode } from "react";
import { formatWonKorean, parseAmount, toCommaString } from "@/lib/format";
import { calcManAge, todayKst } from "@/lib/validate";

export function AmountField({
  label,
  name,
  value,
  onChange,
  error,
  hint,
  placeholder = "0",
  required,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const id = useId();
  const n = parseAmount(value);
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required ? null : <span className="optional"> (선택)</span>}
      </label>
      <div className={`input-wrap${error ? " invalid" : ""}`}>
        <input
          id={id}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={`${id}-help`}
          onChange={(e) => onChange(toCommaString(e.target.value))}
        />
        <span className="suffix">원</span>
      </div>
      <p id={`${id}-help`} className={error ? "field-error" : "field-hint"}>
        {error ?? (n !== null && n > 0 ? formatWonKorean(n) : hint ?? " ")}
      </p>
    </div>
  );
}

export function NumberField({
  label,
  name,
  value,
  onChange,
  error,
  suffix,
  hint,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  suffix?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap${error ? " invalid" : ""}`}>
        <input
          id={id}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          aria-invalid={!!error}
          aria-describedby={`${id}-help`}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
        />
        {suffix ? <span className="suffix">{suffix}</span> : null}
      </div>
      <p id={`${id}-help`} className={error ? "field-error" : "field-hint"}>
        {error ?? hint ?? " "}
      </p>
    </div>
  );
}

/** 생년월일 입력 → 오늘(한국 시간) 기준 만 나이 표시 */
export function DateField({ label, name, value, onChange, error }: { label: string; name: string; value: string; onChange: (v: string) => void; error?: string }) {
  const id = useId();
  const today = todayKst();
  const age = value ? calcManAge(value, today) : null;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap${error ? " invalid" : ""}`}>
        <input
          id={id}
          name={name}
          type="date"
          min="1900-01-01"
          max={today}
          autoComplete="bday"
          value={value}
          aria-invalid={!!error}
          aria-describedby={`${id}-help`}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <p id={`${id}-help`} className={error ? "field-error" : "field-hint"}>
        {error ?? (age !== null ? `오늘(${today}) 기준 만 ${age}세` : "만 나이를 자동으로 계산해요")}
      </p>
    </div>
  );
}

export function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  error,
  hint,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  error?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap select${error ? " invalid" : ""}`}>
        <select id={id} name={name} value={value} aria-invalid={!!error} aria-describedby={`${id}-help`} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <p id={`${id}-help`} className={error ? "field-error" : "field-hint"}>
        {error ?? hint ?? " "}
      </p>
    </div>
  );
}

export function SampleBadge() {
  return <span className="badge sample">샘플 데이터</span>;
}

export function LiveBadge() {
  return <span className="badge live">실시간 조회</span>;
}

export type Status = "idle" | "loading" | "success" | "empty" | "invalid" | "error";

export function StatusBox({ status, message, children }: { status: Status; message?: string; children?: ReactNode }) {
  if (status === "loading")
    return (
      <div className="status loading" role="status" aria-live="polite">
        <span className="spinner" aria-hidden /> 조회 중이에요…
      </div>
    );
  if (status === "empty")
    return (
      <div className="status empty" role="status">
        <strong>결과 없음</strong>
        <p>{message ?? "조건에 맞는 결과가 없어요."}</p>
        {children}
      </div>
    );
  if (status === "invalid")
    return (
      <div className="status invalid" role="alert">
        <strong>입력 오류</strong>
        <p>{message ?? "표시된 항목을 확인해 주세요."}</p>
      </div>
    );
  if (status === "error")
    return (
      <div className="status error" role="alert">
        <strong>API 오류</strong>
        <p>{message ?? "조회에 실패했어요."}</p>
        <p className="small">실제 조회 결과가 아니므로 샘플 값은 표시하지 않아요. 잠시 후 다시 시도해 주세요.</p>
        {children}
      </div>
    );
  return null;
}

/** API 호출 공통: 400 → 입력 오류, 그 외 실패 → API 오류 */
export async function postJson<T>(url: string, body: unknown): Promise<
  | { kind: "ok"; data: T }
  | { kind: "invalid"; errors: Record<string, string> }
  | { kind: "error"; message: string }
> {
  try {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (res.status === 400 && data?.errors) return { kind: "invalid", errors: data.errors };
    if (!res.ok || !data) return { kind: "error", message: data?.error ?? `서버 응답 오류 (HTTP ${res.status})` };
    return { kind: "ok", data };
  } catch {
    return { kind: "error", message: "서버에 연결하지 못했어요. 네트워크 상태를 확인해 주세요." };
  }
}
