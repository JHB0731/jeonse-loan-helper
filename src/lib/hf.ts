/**
 * 한국주택금융공사(HF) 공공데이터 API 호출 공통 모듈 — 서버 전용.
 * 인증키는 서버 환경변수 DATA_GO_KR_SERVICE_KEY 에서만 읽고, 브라우저로 보내지 않는다.
 * 사용자 입력(소득·부채 등)은 요청에만 쓰고 로그로 남기지 않는다.
 */
export const HF_BASE_URL = "https://apis.data.go.kr/B551408";

export class HfApiError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "HfApiError";
  }
}

/** 인증키가 없거나 HF_FORCE_DEMO=true 이면 null → 데모 모드 */
export function getServiceKey(): string | null {
  if (process.env.HF_FORCE_DEMO === "true") return null;
  const key = process.env.DATA_GO_KR_SERVICE_KEY?.trim();
  return key ? key : null;
}

export function isDemoMode(): boolean {
  return getServiceKey() === null;
}

export type HfItem = Record<string, unknown>;
export interface HfResult {
  items: HfItem[];
  totalCount: number;
}

/** 공공데이터포털 게이트웨이 오류(XML/JSON)와 HF 응답(header/body) 모두를 해석한다. */
export function parseHfResponse(text: string, httpStatus = 200): HfResult {
  const trimmed = text.trim();
  if (trimmed.startsWith("<")) {
    const msg = trimmed.match(/<returnAuthMsg>([^<]*)<\/returnAuthMsg>/)?.[1] ?? trimmed.match(/<resultMsg>([^<]*)<\/resultMsg>/)?.[1];
    const code = trimmed.match(/<returnReasonCode>([^<]*)<\/returnReasonCode>/)?.[1] ?? trimmed.match(/<resultCode>([^<]*)<\/resultCode>/)?.[1];
    throw new HfApiError(`공공데이터 API 오류: ${msg ?? "알 수 없는 응답"}${code ? ` (코드 ${code})` : ""}`, code);
  }
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(trimmed);
  } catch {
    throw new HfApiError(`공공데이터 API 응답을 해석하지 못했어요. (HTTP ${httpStatus})`);
  }

  const gw = (json.OpenAPI_ServiceResponse as Record<string, unknown> | undefined)?.cmmMsgHeader as Record<string, string> | undefined;
  if (gw) {
    throw new HfApiError(`공공데이터 API 오류: ${gw.returnAuthMsg ?? gw.errMsg ?? "알 수 없는 오류"} (코드 ${gw.returnReasonCode ?? "-"})`, gw.returnReasonCode);
  }

  const root = (json.response as Record<string, unknown> | undefined) ?? json;
  const header = root.header as Record<string, string> | undefined;
  const body = (root.body as Record<string, unknown> | undefined) ?? {};
  if (!header) throw new HfApiError(`공공데이터 API 응답 형식이 예상과 달라요. (HTTP ${httpStatus})`);
  if (header.resultCode !== "00") {
    throw new HfApiError(`공공데이터 API 오류: ${header.resultMsg ?? "알 수 없는 오류"} (코드 ${header.resultCode})`, header.resultCode);
  }

  return { items: extractItems(body), totalCount: Number(body.totalCount ?? 0) };
}

/** body.items 가 배열 / {item: [...]} / {item: {...}} / [{item: {...}}] 이거나 body.item 단건인 경우를 모두 배열로 */
export function extractItems(body: Record<string, unknown>): HfItem[] {
  const unwrap = (x: unknown): HfItem[] => {
    if (!x || x === "") return [];
    if (Array.isArray(x)) return x.flatMap((e) => (e && typeof e === "object" && "item" in e ? unwrap((e as HfItem).item) : [e as HfItem]));
    if (typeof x === "object") return "item" in (x as HfItem) ? unwrap((x as HfItem).item) : [x as HfItem];
    return [];
  };
  return body.items !== undefined ? unwrap(body.items) : unwrap(body.item);
}

export async function callHf(path: string, params: Record<string, string | number>, key: string): Promise<HfResult> {
  // 포털은 인코딩 키와 디코딩 키를 함께 발급한다. 이미 인코딩된 키(% 포함)는 그대로 쓴다.
  const encodedKey = key.includes("%") ? key : encodeURIComponent(key);
  const qs = new URLSearchParams({
    pageNo: "1",
    numOfRows: "100",
    dataType: "JSON",
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });
  const url = `${process.env.HF_API_BASE_URL || HF_BASE_URL}/${path}?serviceKey=${encodedKey}&${qs}`;

  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new HfApiError("공공데이터 API에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  return parseHfResponse(await res.text(), res.status);
}

export function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function errorMessage(e: unknown): string {
  return e instanceof HfApiError ? e.message : "조회 중 알 수 없는 오류가 발생했어요.";
}

export const NO_STORE = { "Cache-Control": "no-store" };
