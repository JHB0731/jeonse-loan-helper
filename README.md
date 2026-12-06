# 전세대출 준비 도우미

처음 전셋집을 알아보는 사람이 한국주택금융공사(HF) 공공데이터로

1. 은행별 전세자금대출 금리와 **이자만 납부하는 경우의 월 예상 이자**를 비교하고,
2. 내 조건에 맞는 **HF 전세자금보증상품**을 추천받고,
3. **예상 HF 보증한도**를 조회하는

Next.js(App Router, TypeScript) 웹앱입니다.

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 인증키 입력 (없으면 데모 모드)
npm run dev                  # http://localhost:3000
```

검사 명령

```bash
npm test         # 단위 테스트 (Vitest)
npm run lint     # ESLint
npm run build    # 프로덕션 빌드
npm start        # 빌드 결과 실행
```

> Windows에서 애플리케이션 제어 정책이 rollup 네이티브 모듈을 차단하는 경우가 있어,
> `package.json`의 `overrides`로 rollup을 WASM 빌드(`@rollup/wasm-node`)로 대체했습니다.

## 인증키 설정

1. [공공데이터포털](https://www.data.go.kr)에서 아래 API 3종을 **활용 신청**합니다.
2. 마이페이지에서 발급받은 일반 인증키(Decoding 또는 Encoding 어느 쪽이든 가능)를 `.env.local`에 넣습니다.

```
DATA_GO_KR_SERVICE_KEY=발급받은_인증키
```

- 인증키는 **서버 환경변수로만** 읽고 브라우저로 전달하지 않습니다. 모든 API 호출은 Next.js Route Handler(`/api/*`)에서 처리합니다.
- `.env.local`은 `.gitignore`의 `.env*` 규칙으로 커밋되지 않으며, `.env.example`에는 변수 이름만 있습니다.
- 입력한 소득·부채는 조회 요청(POST 본문)에만 쓰고 저장하거나 로그로 남기지 않습니다.

## 데모 모드

인증키가 없으면 세 기능 모두 **샘플 데이터**로 동작합니다. 화면 상단 배너와 각 결과에 `샘플 데이터` 배지가 표시되고, 샘플 상품명에는 `[샘플]`이 붙습니다.

- 인증키가 있어도 데모를 보고 싶다면 `HF_FORCE_DEMO=true npm run dev`
- 실데이터 모드에서 조회가 실패하면 **API 오류**만 표시하며 샘플값으로 대체하지 않습니다.
- 화면 상태: 조회 중 / 결과 없음 / 입력 오류 / API 오류를 각각 구분해 표시합니다.

## 사용한 API (한국주택금융공사, 공공데이터포털)

| 기능 | API | 사용한 오퍼레이션 |
|---|---|---|
| 은행별 금리 | [전세자금대출 금리 정보](https://www.data.go.kr/data/15082033/openapi.do) | `B551408/rent-loan-rate-info/rate-list` |
| 보증상품 추천 | [전세자금보증상품 추천서비스](https://www.data.go.kr/data/15119396/openapi.do) | `B551408/jnse-rcmd-info-v2/jnse-rcmd-list-v2`, `jnse-prod-dtl-info-v2` |
| 예상 보증한도 | [주택보증 보증한도조회 서비스](https://www.data.go.kr/data/15082042/openapi.do) | `B551408/hg-guarntee-limit-amt/guarntee-info` |

구현 메모 (2026-12 실제 응답으로 확인)

- 금리 API 실제 응답 필드는 명세(`bssYmStart`, `organld`)와 달리 `bssYmdStart`, `bssYmdEnd`, `organId`입니다. 두 표기를 모두 처리합니다.
- 금리 API는 현재 보증비율·기준·가산금리를 0으로, 적용금리만 값으로 주는 은행이 있어 0은 '미제공(보증비율 미표기, -)'으로 표시합니다. 적용금리가 0인 은행은 제외합니다.
- 금리 API가 간헐적으로 게이트웨이 `HTTP_ERROR(04)`를 반환합니다. 이때 화면에 API 오류와 '다시 시도' 버튼을 보여줍니다.
- 주택 소재지는 HF가 지역 기준(최대 임차보증금)을 관리하는 **시·도 단위 법정동코드(10자리)**로 선택하며, 선택한 지역명의 코드를 추천 API `trgtLwdgCd`로 전달합니다.

## 계산식

- 만 나이: 생년월일을 입력하면 오늘(한국 시간) 기준으로 계산합니다. 생일이 지나지 않았으면 1살을 빼고, 2월 29일생은 평년에 3월 1일부터 한 살을 더합니다. 서버에서도 같은 방식으로 다시 계산해 추천 API의 `age`로 전달하며, 생년월일 자체는 외부 API로 보내지 않습니다.

- 월 예상 이자(이자만 납부) = 대출금액 × (연이율 ÷ 100) ÷ 12, 원 단위 반올림
  - 예: 1억 원, 연 4% → 월 333,333원

결과는 참고용이며 실제 대출 가능액과 금리는 은행 심사에서 결정됩니다.
