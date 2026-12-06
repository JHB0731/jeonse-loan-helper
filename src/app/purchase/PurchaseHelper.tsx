"use client";

import { useEffect, useState } from "react";
import { AmountField, LiveBadge, postJson, SampleBadge, SelectField, StatusBox, type Status } from "@/components/ui";
import { formatWon, formatWonKorean, formatYmd, parseAmount } from "@/lib/format";
import {
  bandLabel,
  didimdolBand,
  NO_RATE,
  PRODUCT_INFO,
  repayment,
  TERMS,
  type ProductResult,
  type Term,
} from "@/lib/purchase";

type Mode = "demo" | "live";
type Payload = { mode: Mode; today: string; didimdol: ProductResult; bogeumjari: ProductResult };
type Key = "didimdol" | "bogeumjari";

export default function PurchaseHelper({ demo }: { demo: boolean }) {
  const [price, setPrice] = useState("");
  const [funds, setFunds] = useState("");
  const [income, setIncome] = useState("");
  const [term, setTerm] = useState<Term>(30);
  const [loanEdited, setLoanEdited] = useState<string | null>(null);

  const [status, setStatus] = useState<Status>("loading");
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    postJson<Payload>("/api/purchase-rates", undefined).then((r) => {
      if (!alive) return;
      if (r.kind === "ok") {
        setData(r.data);
        setStatus("success");
      } else {
        setError(r.kind === "error" ? r.message : "요청을 처리하지 못했어요.");
        setStatus("error");
      }
    });
    return () => {
      alive = false;
    };
  }, [reload]);

  const priceN = parseAmount(price);
  const fundsN = parseAmount(funds);
  const incomeN = parseAmount(income);
  // 필요한 대출금액 초기값 = 매매가격 − 보유자금 (사용자가 수정하면 수정값 유지)
  const suggested = priceN !== null && fundsN !== null ? Math.max(0, priceN - fundsN) : null;
  // 보유자금 ≥ 매매가격이면 초기값을 비워 두고 '대출이 필요하지 않아요' 안내만 보여준다(오류로 표시하지 않음)
  const loanStr = loanEdited ?? (suggested ? suggested.toLocaleString("ko-KR") : "");
  const loanN = parseAmount(loanStr);

  const errors: Record<string, string> = {};
  if (price && (priceN === null || priceN <= 0)) errors.price = "매매가격을 1원 이상 숫자로 입력해 주세요.";
  if (funds && fundsN === null) errors.funds = "보유자금은 숫자로만 입력해 주세요.";
  if (income && incomeN === null) errors.income = "연소득은 숫자로만 입력해 주세요.";
  if (loanStr && (loanN === null || loanN <= 0)) errors.loan = "대출금액을 1원 이상 입력해 주세요.";
  if (!errors.loan && loanN && priceN && loanN > priceN) errors.loan = "대출금액이 매매가격보다 클 수 없어요.";
  const noLoanNeeded = priceN !== null && fundsN !== null && priceN > 0 && fundsN >= priceN && loanEdited === null;

  const ready = !Object.keys(errors).length && loanN !== null && loanN > 0 && incomeN !== null;
  const missing = [!loanN && !noLoanNeeded && "대출금액(또는 매매가격·보유자금)", incomeN === null && "부부합산 연소득"].filter(Boolean);

  return (
    <>
      {demo ? (
        <div className="demo-banner" role="note">
          <SampleBadge />
          <p>
            인증키가 설정되지 않아 <strong>데모 모드</strong>로 실행 중이에요. 두 상품의 금리는 체험용 샘플 데이터이며 실제 조회 결과가 아니에요.
          </p>
        </div>
      ) : null}

      <section className="card" aria-labelledby="buy-input">
        <header className="card-head">
          <span className="step">1</span>
          <div>
            <h2 id="buy-input">구입 조건 입력</h2>
            <p className="muted">입력값은 이 화면의 계산에만 쓰고 저장하지 않아요.</p>
          </div>
        </header>
        <div className="grid two">
          <AmountField label="매매가격" name="price" value={price} onChange={setPrice} error={errors.price} placeholder="예: 400,000,000" required />
          <AmountField label="보유자금" name="funds" value={funds} onChange={setFunds} error={errors.funds} placeholder="예: 150,000,000" required />
          <AmountField label="부부합산 연소득" name="income" value={income} onChange={setIncome} error={errors.income} placeholder="예: 50,000,000" required />
          <SelectField
            label="상환기간 (만기)"
            name="term"
            value={String(term)}
            onChange={(v) => setTerm(Number(v) as Term)}
            options={TERMS.map((t) => ({ value: String(t), label: `${t}년` }))}
          />
          <AmountField
            label="필요한 대출금액"
            name="loan"
            value={loanStr}
            onChange={(v) => setLoanEdited(v)}
            error={errors.loan}
            hint="매매가격 − 보유자금이 기본값이에요. 직접 수정할 수 있어요."
            required
          />
          {loanEdited !== null ? (
            <div className="field reset-field">
              <button type="button" className="btn ghost" onClick={() => setLoanEdited(null)}>
                매매가격 − 보유자금으로 되돌리기
              </button>
            </div>
          ) : null}
        </div>
        {noLoanNeeded ? (
          <div className="status empty" role="status">
            <strong>대출이 필요하지 않아요</strong>
            <p>보유자금이 매매가격 이상이에요. 그래도 비교해 보고 싶다면 필요한 대출금액을 직접 입력해 주세요.</p>
          </div>
        ) : null}
      </section>

      <section className="card" aria-labelledby="buy-compare">
        <header className="card-head">
          <span className="step">2</span>
          <div>
            <h2 id="buy-compare">두 상품 나란히 비교</h2>
            <p className="muted">같은 대출금액과 만기({term}년)로 계산해요.</p>
          </div>
          {status === "success" && data ? data.mode === "demo" ? <SampleBadge /> : <LiveBadge /> : null}
        </header>

        <StatusBox status={status} message={error}>
          {status === "error" ? (
            <button type="button" className="btn ghost" onClick={() => { setStatus("loading"); setReload((n) => n + 1); }}>
              다시 시도
            </button>
          ) : null}
        </StatusBox>

        {status === "success" && data ? (
          <>
            {!ready && !noLoanNeeded ? (
              <p className="basis">금리는 조회됐어요. {missing.join(", ")}을(를) 입력하면 월 상환액과 총이자를 계산해요.</p>
            ) : null}
            <div className="compare">
              {(["didimdol", "bogeumjari"] as Key[]).map((k) => (
                <ProductCard key={k} k={k} result={data[k]} mode={data.mode} term={term} loan={ready ? loanN : null} income={incomeN} />
              ))}
            </div>
            <TermTable data={data} loan={ready ? loanN : null} income={incomeN} />
            <details className="assumptions" open>
              <summary>적용한 금리 기준과 계산 가정</summary>
              <ul>
                <li>월 상환액은 <strong>원리금균등상환</strong>: 대출금액 × r ÷ (1 − (1 + r)<sup>−n</sup>), r = 연 금리 ÷ 12, n = 만기(년) × 12.</li>
                <li><strong>조회 금리가 만기까지 유지된다고 가정한 예상 상환액</strong>이에요. 거치기간, 중도상환, 우대금리, 보증료·부대비용은 반영하지 않았어요.</li>
                <li>총이자 = 월 상환액(반올림 전) × n − 대출금액, 총상환액 = 대출금액 + 총이자. 원 단위로 반올림해요.</li>
                <li>디딤돌대출: API가 제공하는 부부합산 연소득 구간(2천만·4천만·6천만 원 이하) 중 입력 소득이 속하는 구간과 만기의 금리를 써요. 6천만 원을 넘으면 API에 해당 구간 금리가 없어 &lsquo;{NO_RATE}&rsquo;으로 표시해요.</li>
                <li>u-보금자리론: 만기별 금리를 그대로 써요.</li>
                <li>금리 적용일이 조회일({formatYmd(data.today)}) 이전·당일인 금리 중 가장 최근 것을 사용해요. 금리가 비어 있거나 0이면 &lsquo;{NO_RATE}&rsquo;으로 표시해요.</li>
                <li>신청 자격(무주택, 소득·자산, 주택가격 등)과 실제 한도는 각 상품의 공식 안내에서 확인해 주세요.</li>
              </ul>
            </details>
          </>
        ) : null}
      </section>
    </>
  );
}

function rateFor(k: Key, result: ProductResult, term: Term, income: number | null): { rate: number | null; basis: string } {
  if (!result.ok) return { rate: null, basis: "" };
  const byTerm = result.data.rates[term] ?? {};
  if (k === "bogeumjari") return { rate: byTerm[0] ?? null, basis: `${term}년 만기 금리` };
  if (income === null) return { rate: null, basis: "소득을 입력하면 소득 구간 금리를 골라요" };
  const band = didimdolBand(income);
  if (band === null) return { rate: null, basis: "연소득 6천만 원 초과: API 제공 소득 구간 없음" };
  return { rate: byTerm[band] ?? null, basis: `${bandLabel(band)} · ${term}년 만기 금리` };
}

function ProductCard({ k, result, mode, term, loan, income }: { k: Key; result: ProductResult; mode: Mode; term: Term; loan: number | null; income: number | null }) {
  const info = PRODUCT_INFO[k];
  const { rate, basis } = rateFor(k, result, term, income);
  const r = rate !== null && loan ? repayment(loan, rate, term) : null;

  return (
    <article className="product compare-card" aria-label={info.name}>
      <div className="product-top">
        <h3>{info.name}</h3>
        {mode === "demo" ? <SampleBadge /> : result.ok ? <LiveBadge /> : null}
      </div>
      {!result.ok ? (
        <StatusBox status="error" message={result.error} />
      ) : (
        <>
          <dl className="kv one">
            <div>
              <dt>조회 금리</dt>
              <dd>{rate === null ? <span className="no-rate">{NO_RATE}</span> : `연 ${rate.toFixed(2)}%`}<small>{basis}</small></dd>
            </div>
            <div>
              <dt>금리 적용일</dt>
              <dd>{formatYmd(result.data.applyDy)}</dd>
            </div>
            <div>
              <dt>예상 월 상환액</dt>
              <dd>{r ? formatWon(r.monthly) : "-"}<small>{r ? formatWonKorean(r.monthly) : ""}</small></dd>
            </div>
            <div>
              <dt>총이자</dt>
              <dd>{r ? formatWon(r.totalInterest) : "-"}<small>{r ? formatWonKorean(r.totalInterest) : ""}</small></dd>
            </div>
            <div>
              <dt>총상환액</dt>
              <dd>{r ? formatWon(r.totalPayment) : "-"}<small>{r ? formatWonKorean(r.totalPayment) : ""}</small></dd>
            </div>
          </dl>
          {r ? <p className="small muted">조회 금리가 만기까지 유지된다고 가정한 예상 상환액</p> : null}
        </>
      )}
      <a className="link" href={info.guideUrl} target="_blank" rel="noopener noreferrer">
        {info.guideLabel} ↗
      </a>
    </article>
  );
}

/** 처음 비교할 때 10·15·20·30년 만기를 한눈에 */
function TermTable({ data, loan, income }: { data: Payload; loan: number | null; income: number | null }) {
  return (
    <div className="table-wrap term-table">
      <table className="rate-table">
        <caption className="sr-only">만기별 금리와 예상 월 상환액</caption>
        <thead>
          <tr>
            <th scope="col">만기</th>
            <th scope="col" className="num">{PRODUCT_INFO.didimdol.name}</th>
            <th scope="col" className="num">{PRODUCT_INFO.bogeumjari.name}</th>
          </tr>
        </thead>
        <tbody>
          {TERMS.map((t) => (
            <tr key={t}>
              <th scope="row" data-label="만기">{t}년</th>
              {(["didimdol", "bogeumjari"] as Key[]).map((k) => {
                const res = data[k];
                const { rate } = rateFor(k, res, t, income);
                const m = rate !== null && loan ? repayment(loan, rate, t).monthly : null;
                return (
                  <td key={k} className="num" data-label={PRODUCT_INFO[k].name}>
                    {!res.ok ? "조회 실패" : rate === null ? (k === "didimdol" && income === null ? "-" : NO_RATE) : `연 ${rate.toFixed(2)}%${m ? ` · 월 ${formatWon(m)}` : ""}`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
