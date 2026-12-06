"use client";

import { useEffect, useMemo, useState } from "react";
import { AmountField, DateField, LiveBadge, NumberField, postJson, SampleBadge, SelectField, StatusBox, type Status } from "@/components/ui";
import { bankNames, PRIME_TYPES, REGIONS, REPAY_METHODS, regionName, WEDDING_STATUS } from "@/lib/codes";
import type { Recommendation } from "@/lib/demo";
import { formatRate, formatWon, formatWonKorean, formatYmd, monthlyInterest, parseAmount } from "@/lib/format";
import { listPeriods, listRatios, ratioLabel, selectRows, type RateRow } from "@/lib/rates";
import { validateLimit, validateProfile, type FieldErrors } from "@/lib/validate";

type Mode = "demo" | "live";

export default function JeonseHelper({ demo }: { demo: boolean }) {
  const [loanAmount, setLoanAmount] = useState("100,000,000");
  const [profile, setProfile] = useState({
    regionCode: REGIONS[0].code as string,
    rentGrntAmt: "",
    mmrtAmt: "",
    birthDate: "",
    weddStcd: "1",
    incomeAmt: "",
    debtAmt: "",
    ownHsCnt: "0",
    primeCode: "",
  });

  return (
    <>
      {demo ? (
        <div className="demo-banner" role="note">
          <SampleBadge />
          <p>
            인증키가 설정되지 않아 <strong>데모 모드</strong>로 실행 중이에요. 아래 금리·추천·한도는 모두 체험용 샘플 데이터이며 실제 조회 결과가 아니에요.
          </p>
        </div>
      ) : null}
      <RateSection amount={loanAmount} setAmount={setLoanAmount} />
      <RecommendSection profile={profile} setProfile={setProfile} />
      <LimitSection profile={profile} loanAmount={loanAmount} />
    </>
  );
}

/* ───────────── 1. 은행별 금리와 월 이자 ───────────── */

function RateSection({ amount, setAmount }: { amount: string; setAmount: (v: string) => void }) {
  const [status, setStatus] = useState<Status>("loading");
  const [rows, setRows] = useState<RateRow[]>([]);
  const [mode, setMode] = useState<Mode>("live");
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("");
  const [ratio, setRatio] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    postJson<{ mode: Mode; rows: RateRow[] }>("/api/rates", undefined).then((r) => {
      if (!alive) return;
      if (r.kind !== "ok") {
        setStatus("error");
        setError(r.kind === "error" ? r.message : "요청을 처리하지 못했어요.");
        setRows([]);
        return;
      }
      setMode(r.data.mode);
      setRows(r.data.rows);
      const periods = listPeriods(r.data.rows);
      if (!periods.length) {
        setStatus("empty");
        return;
      }
      setPeriod(periods[0].key);
      setRatio(listRatios(r.data.rows, periods[0].key)[0] ?? null);
      setStatus("success");
    });
    return () => {
      alive = false;
    };
  }, [reload]);

  const periods = useMemo(() => listPeriods(rows), [rows]);
  const ratios = useMemo(() => (period ? listRatios(rows, period) : []), [rows, period]);
  const visible = useMemo(() => (period && ratio !== null ? selectRows(rows, period, ratio) : []), [rows, period, ratio]);
  const amountNum = parseAmount(amount);
  const amountError = amount && (amountNum === null || amountNum <= 0) ? "대출금액을 1원 이상 숫자로 입력해 주세요." : amountNum && amountNum > 9_999_999_999 ? "100억 원 미만으로 입력해 주세요." : undefined;
  const current = periods.find((p) => p.key === period);

  return (
    <section className="card" aria-labelledby="rate-title">
      <header className="card-head">
        <span className="step">1</span>
        <div>
          <h2 id="rate-title">은행별 금리와 월 이자 비교</h2>
          <p className="muted">HF 보증 전세자금대출의 은행별 적용금리를 같은 기준기간·보증비율로 비교해요.</p>
        </div>
        {status === "success" ? mode === "demo" ? <SampleBadge /> : <LiveBadge /> : null}
      </header>

      <div className="grid two">
        <AmountField label="희망 대출금액" name="loanAmount" value={amount} onChange={setAmount} error={amountError} required />
        {periods.length ? (
          <SelectField
            label="조회 기준기간"
            name="period"
            value={period}
            onChange={(v) => {
              setPeriod(v);
              setRatio(listRatios(rows, v)[0] ?? null);
            }}
            options={periods.map((p) => ({ value: p.key, label: `${formatYmd(p.start)} ~ ${formatYmd(p.end)}` }))}
          />
        ) : null}
      </div>

      {ratios.length ? (
        <div className="segmented" role="radiogroup" aria-label="부분보증비율">
          <span className="seg-label">보증비율</span>
          {ratios.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={r === ratio} className={r === ratio ? "on" : ""} onClick={() => setRatio(r)}>
              {ratioLabel(r)}
            </button>
          ))}
        </div>
      ) : null}

      <StatusBox status={status} message={status === "empty" ? "조회된 금리 정보가 없어요." : error}>
        {status === "error" ? (
          <button type="button" className="btn ghost" onClick={() => { setStatus("loading"); setReload((n) => n + 1); }}>
            다시 시도
          </button>
        ) : null}
      </StatusBox>

      {status === "success" && current ? (
        <>
          <p className="basis">
            조회 기준기간 <strong>{formatYmd(current.start)} ~ {formatYmd(current.end)}</strong> · 부분보증비율 <strong>{ratio === null ? "-" : ratioLabel(ratio)}</strong>
            {mode === "demo" ? " · 샘플 데이터" : ""}
          </p>
          {visible.length === 0 ? (
            <StatusBox status="empty" message="선택한 기준기간·보증비율에 해당하는 금리가 없어요." />
          ) : (
            <div className="table-wrap">
              <table className="rate-table">
                <thead>
                  <tr>
                    <th scope="col">은행</th>
                    <th scope="col" className="num">기준금리</th>
                    <th scope="col" className="num">가산금리</th>
                    <th scope="col" className="num">적용금리</th>
                    <th scope="col" className="num">월 예상 이자<br /><span className="th-sub">이자만 납부 시</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r, i) => {
                    const m = amountNum && !amountError ? monthlyInterest(amountNum, r.rate) : null;
                    return (
                      <tr key={r.bank} className={i === 0 ? "best" : ""}>
                        <th scope="row" data-label="은행">
                          {r.bank}
                          {i === 0 ? <span className="tag">최저</span> : null}
                        </th>
                        <td className="num" data-label="기준금리">{formatRate(r.baseRate)}</td>
                        <td className="num" data-label="가산금리">{formatRate(r.addRate)}</td>
                        <td className="num strong" data-label="적용금리">연 {formatRate(r.rate)}</td>
                        <td className="num strong" data-label="월 예상 이자">{m === null ? "-" : formatWon(m)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="note">
            월 예상 이자는 <strong>이자만 납부하는 경우의 월 예상 이자</strong>로, 대출금액 × (연이율 ÷ 100) ÷ 12 로 계산해요. 예: 1억 원, 연 4% → 월 약 333,333원. 실제 금리는 신용도·우대조건에 따라 달라져요.
          </p>
        </>
      ) : null}
    </section>
  );
}

/* ───────────── 2. 내 조건에 맞는 전세보증상품 ───────────── */

type Profile = {
  regionCode: string;
  rentGrntAmt: string;
  mmrtAmt: string;
  birthDate: string;
  weddStcd: string;
  incomeAmt: string;
  debtAmt: string;
  ownHsCnt: string;
  primeCode: string;
};

function RecommendSection({ profile, setProfile }: { profile: Profile; setProfile: (p: Profile) => void }) {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [items, setItems] = useState<Recommendation[]>([]);
  const [mode, setMode] = useState<Mode>("live");
  const [message, setMessage] = useState("");
  const set = (k: keyof Profile) => (v: string) => setProfile({ ...profile, [k]: v });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateProfile(profile);
    if (!v.ok) {
      setErrors(v.errors);
      setStatus("invalid");
      return;
    }
    setErrors({});
    setStatus("loading");
    const r = await postJson<{ mode: Mode; items: Recommendation[] }>("/api/recommend", profile);
    if (r.kind === "invalid") {
      setErrors(r.errors);
      setStatus("invalid");
    } else if (r.kind === "error") {
      setMessage(r.message);
      setItems([]);
      setStatus("error");
    } else {
      setMode(r.data.mode);
      setItems(r.data.items);
      setStatus(r.data.items.length ? "success" : "empty");
    }
  }

  return (
    <section className="card" aria-labelledby="rcmd-title">
      <header className="card-head">
        <span className="step">2</span>
        <div>
          <h2 id="rcmd-title">내 조건에 맞는 전세보증상품 찾기</h2>
          <p className="muted">한국주택금융공사(HF) 전세자금보증상품 중 내 조건에 맞는 상품을 추천받아요.</p>
        </div>
      </header>

      <form onSubmit={submit} noValidate>
        <div className="grid two">
          <SelectField
            label="주택 소재지"
            name="regionCode"
            value={profile.regionCode}
            onChange={set("regionCode")}
            options={REGIONS.map((r) => ({ value: r.code, label: r.name }))}
            error={errors.regionCode}
            hint={`법정동코드 ${profile.regionCode}`}
          />
          <AmountField label="임차보증금" name="rentGrntAmt" value={profile.rentGrntAmt} onChange={set("rentGrntAmt")} error={errors.rentGrntAmt} placeholder="예: 200,000,000" required />
          <AmountField label="월세" name="mmrtAmt" value={profile.mmrtAmt} onChange={set("mmrtAmt")} error={errors.mmrtAmt} hint="순수 전세면 비워 두세요" />
          <DateField label="생년월일" name="birthDate" value={profile.birthDate} onChange={set("birthDate")} error={errors.birthDate} />
          <SelectField label="혼인 상태" name="weddStcd" value={profile.weddStcd} onChange={set("weddStcd")} options={WEDDING_STATUS.map((w) => ({ value: w.code, label: w.label }))} error={errors.weddStcd} />
          <AmountField label="연소득" name="incomeAmt" value={profile.incomeAmt} onChange={set("incomeAmt")} error={errors.incomeAmt} hint="기혼이면 부부합산 연소득" placeholder="예: 40,000,000" required />
          <AmountField label="총 부채" name="debtAmt" value={profile.debtAmt} onChange={set("debtAmt")} error={errors.debtAmt} hint="부채가 없으면 비워 두세요 (0원으로 조회)" />
          <NumberField label="보유주택 수" name="ownHsCnt" value={profile.ownHsCnt} onChange={set("ownHsCnt")} error={errors.ownHsCnt} suffix="채" hint="본인과 배우자 합산" />
          <SelectField label="보증 우대 구분 (선택)" name="primeCode" value={profile.primeCode} onChange={set("primeCode")} options={PRIME_TYPES.map((p) => ({ value: p.code, label: p.label }))} error={errors.primeCode} />
        </div>
        <p className="privacy">입력한 소득·부채는 이번 조회에만 사용하고 저장하거나 기록하지 않아요.</p>
        <button type="submit" className="btn primary" disabled={status === "loading"}>
          {status === "loading" ? "조회 중…" : "추천 상품 조회"}
        </button>
      </form>

      <StatusBox
        status={status}
        message={
          status === "empty"
            ? `${regionName(profile.regionCode)} · 입력한 조건으로 추천 가능한 HF 전세보증상품이 없어요. 임차보증금, 보유주택 수, 소득 조건을 확인해 보세요.`
            : status === "error"
              ? message
              : undefined
        }
      />

      {status === "success" ? (
        <div className="results">
          <div className="results-head">
            <h3>추천 결과 {items.length}건</h3>
            {mode === "demo" ? <SampleBadge /> : <LiveBadge />}
          </div>
          <ol className="product-list">
            {items.map((it) => (
              <li key={it.grntDvcd + it.rank} className="product">
                <div className="product-top">
                  <span className="rank">{it.rank}순위</span>
                  <h4>{it.productName}</h4>
                  {mode === "demo" ? <SampleBadge /> : null}
                </div>
                <dl className="kv">
                  <div>
                    <dt>최대 보증한도</dt>
                    <dd>{it.guaranteeLimit === null ? "-" : formatWon(it.guaranteeLimit)}<small>{it.guaranteeLimit ? formatWonKorean(it.guaranteeLimit) : ""}</small></dd>
                  </div>
                  <div>
                    <dt>최대 대출한도</dt>
                    <dd>{it.loanLimit === null ? "-" : formatWon(it.loanLimit)}<small>{it.loanLimit ? formatWonKorean(it.loanLimit) : ""}</small></dd>
                  </div>
                  {it.feeRate ? (
                    <div>
                      <dt>예상 보증료율</dt>
                      <dd>연 {it.feeRate}</dd>
                    </div>
                  ) : null}
                </dl>
                {it.targets.length ? (
                  <ul className="targets">
                    {it.targets.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                ) : null}
                {it.interestSupport ? <p className="small">{it.interestSupport}</p> : null}
                {it.banks ? <p className="small muted">취급은행: {bankNames(it.banks).join(", ")}</p> : null}
                {it.detailError ? <p className="small warn">{it.detailError}</p> : null}
                {it.guideUrl ? (
                  <a className="link" href={it.guideUrl} target="_blank" rel="noopener noreferrer">
                    상품 안내 보기 ↗
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}

/* ───────────── 3. 예상 HF 보증한도 ───────────── */

function LimitSection({ profile, loanAmount }: { profile: Profile; loanAmount: string }) {
  const [reqLoanAmt, setReqLoanAmt] = useState("");
  const [touched, setTouched] = useState(false);
  const [repay, setRepay] = useState("01");
  const [guarntRamt, setGuarntRamt] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [limit, setLimit] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("live");
  const [message, setMessage] = useState("");

  // 1단계 희망 대출금액을 대출 신청액 초기값으로 사용 (사용자가 직접 바꾸면 유지)
  const reqValue = touched ? reqLoanAmt : loanAmount;

  const payload = {
    rentGrntAmt: profile.rentGrntAmt,
    incomeAmt: profile.incomeAmt,
    debtAmt: profile.debtAmt,
    reqLoanAmt: reqValue,
    repayMthdDvcd: repay,
    guarntRamt,
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateLimit(payload);
    if (!v.ok) {
      setErrors(v.errors);
      setStatus("invalid");
      return;
    }
    setErrors({});
    setStatus("loading");
    const r = await postJson<{ mode: Mode; limit: number | null }>("/api/limit", payload);
    if (r.kind === "invalid") {
      setErrors(r.errors);
      setStatus("invalid");
    } else if (r.kind === "error") {
      setMessage(r.message);
      setLimit(null);
      setStatus("error");
    } else {
      setMode(r.data.mode);
      setLimit(r.data.limit);
      setStatus(r.data.limit === null ? "empty" : "success");
    }
  }

  const reused = [
    { key: "rentGrntAmt", label: "임차보증금", value: profile.rentGrntAmt },
    { key: "incomeAmt", label: "연소득", value: profile.incomeAmt },
    { key: "debtAmt", label: "총 부채", value: profile.debtAmt },
  ];
  const reusedErrors = reused.filter((r) => errors[r.key]);

  return (
    <section className="card" aria-labelledby="limit-title">
      <header className="card-head">
        <span className="step">3</span>
        <div>
          <h2 id="limit-title">예상 HF 보증한도 조회</h2>
          <p className="muted">2단계에서 입력한 값을 그대로 쓰고, 대출 신청 정보만 추가로 입력해요.</p>
        </div>
      </header>

      <dl className="reused">
        {reused.map((r) => {
          const n = parseAmount(r.value);
          return (
            <div key={r.key} className={errors[r.key] ? "invalid" : ""}>
              <dt>{r.label}</dt>
              <dd>{n === null ? (r.key === "debtAmt" && !r.value ? "없음 (0원)" : "미입력") : formatWonKorean(n)}</dd>
            </div>
          );
        })}
      </dl>
      {reusedErrors.length ? (
        <ul className="field-error list">
          {reusedErrors.map((r) => (
            <li key={r.key}>2단계 · {errors[r.key]}</li>
          ))}
        </ul>
      ) : null}

      <form onSubmit={submit} noValidate>
        <div className="grid three">
          <AmountField
            label="대출 신청액"
            name="reqLoanAmt"
            value={reqValue}
            onChange={(v) => {
              setTouched(true);
              setReqLoanAmt(v);
            }}
            error={errors.reqLoanAmt}
            hint="1단계 희망 대출금액이 기본값이에요"
            required
          />
          <SelectField label="상환방식" name="repayMthdDvcd" value={repay} onChange={setRepay} options={REPAY_METHODS.map((r) => ({ value: r.code, label: r.label }))} error={errors.repayMthdDvcd} />
          <AmountField label="기존 HF 보증잔액" name="guarntRamt" value={guarntRamt} onChange={setGuarntRamt} error={errors.guarntRamt} hint="없으면 비워 두세요 (0원으로 조회)" />
        </div>
        <button type="submit" className="btn primary" disabled={status === "loading"}>
          {status === "loading" ? "조회 중…" : "보증한도 조회"}
        </button>
      </form>

      <StatusBox status={status} message={status === "empty" ? "입력한 조건으로 산출된 보증한도가 없어요." : status === "error" ? message : undefined} />

      {status === "success" && limit !== null ? (
        <div className="limit-result">
          <div className="limit-main">
            <p className="limit-label">
              예상 HF 보증한도 {mode === "demo" ? <SampleBadge /> : <LiveBadge />}
            </p>
            <p className="limit-amount">{formatWon(limit)}</p>
            <p className="muted">{formatWonKorean(limit)}</p>
          </div>
          <aside className="limit-note" role="note">
            <strong>실제 대출 가능액은 은행 심사에서 결정돼요.</strong>
            <p>이 금액은 HF 보증서 기준의 예상 보증한도예요. 은행별 심사(신용도, 소득 증빙, 주택 권리관계 등)에 따라 실제 대출 가능액은 달라질 수 있어요.</p>
            {mode === "demo" ? <p className="warn">샘플 산식으로 계산한 체험용 값이에요.</p> : null}
          </aside>
        </div>
      ) : null}
    </section>
  );
}
