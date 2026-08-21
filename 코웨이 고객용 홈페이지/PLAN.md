# 코웨이 고객용 홈페이지 — 보완 작업 플랜

마누스 AI 초안(rental-home-experience)에 대한 전수 검수 결과와 보완 계획.
검수 기준일: 2026-08-21 / 검수 방식: 정적 코드 판독 (의존성 설치 실패로 실행 검증 미수행)

---

## Phase 0 — 기준선 확보 (모든 후속 작업의 전제)

### 0-1. 루트 중복 파일 정리
마누스 export 과정에서 정식 구조(`client/`, `server/`, `shared/`, `drizzle/`)와
**바이트 동일한 플랫 사본 60여 개가 루트에 중복**되어 있다.
대조 결과 `Home.tsx`, `App.tsx`, `routers.ts`, `db.ts`, `schema.ts`, `rateLimit.ts`,
`adminCatalog.ts`, `CustomerPortal.tsx` 전부 `diff` 무차이 확인.

- 루트의 `*.tsx`, `*.ts`, `*.css`, `*.sql` 중 `client/`·`server/`·`shared/`·`drizzle/` 하위에
  동일 파일이 존재하는 것을 삭제한다. 삭제 전 `diff`로 동일성을 1건씩 확인하고,
  차이가 있는 파일은 삭제하지 말고 목록으로 보고한다.
- 빈 폴더 `rental-home-experience/`와 `rental-home-experience.zip`을 삭제한다.
- 루트의 `*.md` 문서는 `docs/`와 대조 후 중복만 삭제한다.
- 루트 `pasted_file_*.png` 22개와 `코웨이*.png` 9개는 실제 참조 여부를 확인하고,
  미참조 자산은 `docs/assets/` 또는 별도 폴더로 옮긴다. **삭제하지 않는다.**

### 0-2. 버전 관리 시작
현재 `.git`이 없어 모든 변경이 되돌릴 수 없는 상태다.

- `git init` 후 0-1 정리 **이전** 상태를 첫 커밋으로 남긴다.
  (정리 커밋과 분리해야 잘못 지운 파일을 복구할 수 있다)

### 0-3. 설치 차단 요인 제거
```
@builder.io/vite-plugin-jsx-loc@0.1.1 → peer vite ^4 || ^5
프로젝트 vite ^7.1.7 → npm install 실패 (ERESOLVE)
```
- `@builder.io/vite-plugin-jsx-loc`은 마누스 편집기 전용 devDependency다.
  `package.json`과 `vite.config.ts`에서 제거한다.
  (버전 충돌을 억지로 우회하지 말고 불필요한 의존성을 걷어낸다)
- `vite-plugin-manus-runtime`, `client/public/__manus__/` 도 함께 검토해
  로컬/자체 배포에 불필요하면 제거 대상으로 보고한다. **이번 단계에서 제거는 하지 않는다.**

### 0-4. 기준선 기록 — 게이트
아래 4개를 실행하고 결과를 그대로 `docs/baseline-2026-08-21.md`에 붙여넣는다.
하나라도 실패하면 **Phase 1로 넘어가지 말고 실패 로그와 함께 중단 보고**한다.

```
pnpm install
pnpm check          # tsc --noEmit
pnpm test           # vitest run
pnpm build
```

---

## Phase 1 — 보안·법적 결함 (Critical)

### 1-1. JWT 세션 서명키가 빈 문자열로 동작 【최우선】
`server/_core/env.ts:3` — `cookieSecret: process.env.JWT_SECRET ?? ""`
`server/_core/sdk.ts:157` — 이 값을 그대로 HS256 서명·검증 키로 사용.

`JWT_SECRET`이 미설정이면 **빈 문자열 키로 서명된 세션 토큰을 서버가 정상 검증**한다.
공격자가 임의 `openId`로 세션을 위조할 수 있고, 기동 시 아무 경고도 없다.
코드베이스 전체에 가드가 없음(`grep JWT_SECRET` 결과 2건이 전부).

- 서버 기동 시점에 `JWT_SECRET` 필수 검증을 추가한다.
  미설정이거나 32자 미만이면 **프로세스를 종료**한다(경고 로그만 남기지 말 것).
- `DATABASE_URL`, `VITE_FIREBASE_PROJECT_ID`도 같은 방식으로 필수 검증에 포함한다.
  (`firebaseToken.ts:9`는 미설정 시 매 요청마다 throw — 기동 시 잡는 편이 맞다)
- `.env.example`을 새로 작성해 필요한 환경변수를 전부 명시한다. 실제 값은 넣지 않는다.
- 세션 만료 기본값이 `ONE_YEAR_MS`(1년)다. 30일로 줄인다.

### 1-2. 레이트리밋이 전 사용자 단일 버킷으로 붕괴
`server/routers.ts:33`
```ts
const ip = String(ctx.req.ip || ctx.req.headers["x-forwarded-for"] || "unknown")...
assertRateLimit(`consultation:${ip}`);
```
`server/index.ts:38`에 `app.set("trust proxy", ...)`가 **없다.**
프록시/LB 뒤에서 `req.ip`는 항상 프록시 IP 하나로 고정된다. express는 `req.ip`를 항상
채우므로 뒤의 `x-forwarded-for` fallback은 도달 불가능한 죽은 코드다.

결과: 전 방문자가 버킷 하나를 공유 → **15분당 상담 신청 총 5건**으로 전체 서비스가 막힌다.
고객 전환 경로 정면에 있는 가용성 결함.

- `server/index.ts`에 `app.set("trust proxy", 1)`을 추가한다.
  (실제 프록시 홉 수에 맞춰 조정하고, 근거를 주석으로 남긴다)
- 키 계산에서 죽은 `x-forwarded-for` fallback을 제거하고 `req.ip` 단독으로 단순화한다.
- 배포 환경이 프록시 뒤가 아닐 경우도 있으므로, `trust proxy` 설정값을
  환경변수로 뺄지 여부를 판단해 보고한다.

### 1-3. 개인정보 수집·이용 동의가 실제로 기록되지 않음 【법적】
`client/src/pages/Home.tsx:1014`
```tsx
<label className="consent-line"><input type="checkbox" required /><span>상담 안내를 위한 개인정보 수집·이용에 동의합니다.</span></label>
```
체크박스에 **state 바인딩이 없다.** 그리고 `Home.tsx:752`에서 `consent: true`를 하드코딩해 전송한다.
서버의 `z.literal(true)` 검증도, DB의 `consentAt: now` 기록도 전부 무의미하다 —
클라이언트가 항상 `true`를 보내기 때문.

브라우저 `required` 속성이 유일한 관문이라 개발자도구로 우회 가능하고,
그 경우 **동의하지 않은 개인정보가 동의한 것으로 DB에 기록**된다.

- 체크박스를 `useState`에 바인딩하고 그 값을 `consent`로 전송한다.
- 서버의 `z.literal(true)`는 유지한다 (이제 실제 관문이 된다).
- 마케팅 수신 동의(`marketingConsent`)는 현재 폼에 항목 자체가 없고 항상 `false`로 저장된다.
  선택 항목으로 폼에 추가하고 별도 체크박스로 분리한다.
  (필수 동의와 선택 동의를 하나로 묶지 않는다)
- 동의 문구에 수집 항목·이용 목적·보유 기간을 명시한다. 현재 문구는 이 셋이 모두 없다.

### 1-4. 고객 포털이 내부 CRM 데이터를 통째로 노출
`server/routers.ts:35` — `return request` (DB 행 전체 반환)

`drizzle/schema.ts:197` 기준으로 고객에게 그대로 전달되는 내부 필드:
`operatorNote`(운영자 내부 메모), `assigneeId`/`assigneeName`(담당자 신원), `priority`,
`slaDueAt`, `leadStage`, `contractReadiness`, `portalToken`.

`CustomerPortal.tsx`가 실제 사용하는 것은 `name`, `leadStage`, `preferredAt`,
`planJson`, `preferredChannel` 5개뿐이다.

- `portal.get`이 위 5개 필드만 선택해 반환하도록 화이트리스트를 적용한다.
- `portal.reschedule`의 반환값도 함께 점검한다.

### 1-5. 개인정보 요청 API의 IDOR
`server/routers.ts:54` `createPrivacyRequest`는 공개 프로시저인데
`consultationId`를 임의로 받고 **소유권을 전혀 검증하지 않는다.**
자기 이메일로 남의 `consultationId`에 `delete`/`anonymize` 요청을 걸 수 있고,
레이트리밋이 없어 정수 ID 전수 스팸도 가능하다.

- `consultationId` 직접 입력을 제거하고, `portalToken`으로만 대상을 특정하도록 바꾼다.
- `assertRateLimit`을 적용한다.

### 1-6. 스토리지 프록시가 인증 없는 공개 오브젝트 게이트
`server/_core/storageProxy.ts:5` — `/manus-storage/*`가 임의 key를 그대로
presign 요청으로 넘긴다. 인증도, key 형식 검증도, 경로 허용목록도 없다.
고객용 장면 이미지와 `admin-assets/`가 같은 버킷에 있어, key를 아는 사람은
관리자 업로드 자산을 그대로 받을 수 있다.

- key에 `..` 및 상위 경로 이동 패턴을 차단한다.
- 공개 허용 prefix를 화이트리스트로 제한한다(장면·제품 이미지만).
  `admin-assets/`는 이 경로로 서빙하지 않는다.

### 1-7. 자산 업로드 경로 순회
`server/routers.ts:108`
```ts
storagePut(`admin-assets/${input.assetType}/${input.entityId}/${input.fileName}`, ...)
```
`fileName`(max 255), `entityId`(max 96) 모두 문자 종류 제한이 없다.
`server/storage.ts:20` `normalizeKey`는 선행 슬래시만 제거하므로
`../../` 형태로 버킷 내 임의 경로에 쓸 수 있다.
관리자 인증이 걸려 있어 즉시 악용 위험은 낮지만, 오브젝트 키 조작이 성립한다.

- `fileName`·`entityId`에 `[A-Za-z0-9._-]` 화이트리스트 정규식을 적용한다.
- `mimeType`이 클라이언트 자기신고 값이다. 업로드 바이트의 매직 넘버로 실제 타입을 검증한다.

### 1-8. 마커 클릭 통계 조작 가능
`server/routers.ts:26` `analytics.markerClick`은 공개·무제한이다.
이 수치가 관리자 대시보드의 제품별 인기도 판단 근거로 쓰인다.

- `sessionId` 기준 레이트리밋을 적용한다.

### 1-9. 레이트리밋 자체의 구조적 한계
`server/rateLimit.ts:3` — `const buckets = new Map()`이 만료 엔트리를 **삭제하지 않는다.**
같은 키가 다시 올 때만 덮어쓰므로 IP 종류만큼 무한 증식한다.
프로세스 메모리라 재배포 시 초기화되고, 인스턴스가 여러 개면 무력화된다.

- 만료 엔트리 정리를 추가한다(주기적 sweep 또는 조회 시 정리).
- 단일 인스턴스 전제인지 확인하고, 다중 인스턴스라면 공유 스토어가 필요하다는 점을
  코드 주석과 보고서에 명시한다. **이번 단계에서 공유 스토어 도입은 하지 않는다.**

### 1-10. 테스트에 Firebase API 키 하드코딩
`server/firebase.api-key.test.ts:6` — `expect(key).toBe("AIzaSy...")`
Firebase 웹 API 키는 클라이언트 번들에 노출되는 값이라 비밀은 아니지만,
특정 프로젝트 키를 소스에 박아두면 프로젝트 교체 시 테스트가 깨진다.

- 값 일치 검증을 형식 검증(`/^AIza/`)으로 바꾼다. (`firebase.config.test.ts:7`가 이미 이 방식)

---

## Phase 2 — 관리자 카탈로그 DB 이관

### 2-0. 현재 상태 (검수 결과)
**관리자 콘솔 전체가 고객 화면과 연결되어 있지 않다.**

- `client/src/lib/adminCatalog.ts:72` — 제품·가격·마커좌표·노출여부·모델명·배지가
  전부 `localStorage["rental-home-admin-catalog"]`에 저장된다.
- `drizzle/schema.ts`의 테이블 28개 중 **`products` 테이블이 없다.**
  서버에 저장되는 것은 `sceneProductOrders`(노출 순서)뿐이다.
- `client/src/pages/Home.tsx:193` — `getStoredCatalog()`는 **접속한 브라우저의**
  localStorage를 읽는다. 고객 브라우저에는 이 키가 없으므로 항상 `null`이고,
  항상 `Home.tsx:129~` 및 `adminCatalog.ts:55` `initialCatalog`의 하드코딩 값이 렌더된다.

결과:
1. 관리자가 가격을 바꾸면 **그 관리자의 브라우저에만** 반영된다. 고객도, 다른 관리자도 못 본다.
2. 제품 CRUD·Bulk Edit·이미지 편집·마커 좌표 편집·순서 변경이 전부 로컬 한정이다.
3. 렌탈 요금 변경에 **재배포가 필요**하다.
4. `todo.md`의 "관리자 편집 결과를 실제 사용자 홈 투어 구성으로 즉시 미리보기한다" 등
   다수 항목이 완료로 체크되어 있으나, 같은 브라우저 안에서만 성립한다.

### 2-1. 스키마 신설
`drizzle/schema.ts`에 추가하고 마이그레이션을 생성한다.

- `products` — `adminCatalog.ts:10` `CatalogProduct` 타입을 기준으로 컬럼을 설계한다.
  `id`, `sceneId`, `name`, `category`, `model`, `manufacturerModelNumber`,
  `powerValue`, `powerUnit`, `installationConditions`, `badge`, `image`,
  `specs`, `description`, `monthlyFee`, `placementLabel`, `size`, `visible`
- `productRentalPlans` — 약정 기간별 월 요금 (`3년/5년/7년/9년`).
  현재 `rentalPlans: Record<string, number>`를 JSON으로 뭉뚱그리지 말고 정규화한다.
- `productPositions` — 화면별(desktop/tablet/mobile) `left`/`top` 좌표.
- `products.tags`는 기존 `catalogTags` 테이블과 연결한다. 새 태그 테이블을 만들지 않는다.

**주의: 스키마 변경은 되돌리기 어렵다. 마이그레이션 SQL을 생성한 뒤
`drizzle-kit migrate` 실행 전에 반드시 중단하고 SQL을 보고한다.**

### 2-2. 서버 API
- 공개 조회 `products.published` — `visible=true`인 제품만, 게시 상태 기준으로 반환한다.
  기존 `adminOps.sceneOrders`(공개)의 정렬 로직과 통합한다.
- 관리자 CRUD — 전부 `firebaseAdminProcedure`로 보호한다.
  (기존 `adminOps` 70개 프로시저 중 68개가 이미 이 방식이다. 같은 패턴을 따른다)
- 모든 변경은 기존 `createAuditLog`로 감사 로그를 남긴다. 새 감사 체계를 만들지 않는다.

### 2-3. 클라이언트 전환
- `Home.tsx:192~` `products` useMemo가 `getStoredCatalog()` 대신 서버 쿼리를 쓰도록 바꾼다.
  `Home.tsx:129~`의 하드코딩 `defaultProducts`는 **삭제하지 말고** 시드 데이터로 옮긴다
  (DB가 비었을 때의 초기 카탈로그로 사용).
- 관리자 화면(`AdminBulkEditPanel`, `AdminSceneEditor`, `AdminImageEditor`)의
  저장 경로를 `saveStoredCatalog` → 서버 mutation으로 교체한다.
- `adminCatalog.ts`의 순수 함수(`reorderCatalogProducts`, `applyCatalogBulkEdit`,
  `normalizePowerSpecification`)는 **그대로 재사용**한다. 테스트가 이미 붙어 있다
  (`adminCatalog.test.ts`). localStorage 접근 함수만 걷어낸다.
- 기존 localStorage 카탈로그를 서버로 1회 올리는 마이그레이션 경로를 관리자 화면에 제공한다
  (기존 편집 내용을 잃지 않기 위함).

### 2-4. 시드
- `initialCatalog`의 제품 9종을 DB 시드 스크립트로 옮긴다.
- 시드는 멱등해야 한다(재실행해도 중복 생성되지 않을 것).

---

## Phase 3 — 기능 결손

### 3-1. 고객 포털이 도달 불가능한 죽은 기능
`consultations.create`는 `portalToken`을 반환하지만, 클라이언트 전체에서
`portalToken`을 사용하는 코드가 **한 군데도 없다**(`grep portalToken client/` 결과 0건).
`Home.tsx:274` `onSuccess: () => setConsultSent(true)` — 응답을 통째로 버린다.

`/my-consultation/:token` 링크를 만드는 코드도, 알림 발송도 없다
(`todo.md` 351번에 "실제 외부 발송은 공급자 자격 증명 연결 후 활성화"로 명시).
즉 `CustomerPortal.tsx` 전체와 `portal.get`/`portal.reschedule` API가
실사용 고객에게 영원히 닿지 않는다.

- 상담 신청 완료 화면에 포털 링크를 노출하고 복사 버튼을 제공한다.
- 링크 유효기간(30일)을 함께 안내한다. (`CustomerPortal.tsx:21`에 이미 문구가 있다)
- 알림톡/SMS 자동 발송은 **이번 범위에 넣지 않는다.** 공급자 자격 증명이 없다.
  링크 노출만으로 포털을 도달 가능하게 만든다.

### 3-2. DB 장애가 빈 화면으로 위장됨
`server/db.ts` — `if (!db) return []` 패턴이 25곳, `return null`이 2곳.
`DATABASE_URL` 미설정이나 연결 실패 시 조회가 조용히 빈 배열을 반환하고,
UI는 이를 정상적인 "데이터 없음"으로 렌더한다. 장애가 눈에 보이지 않는다.

- 조회 함수가 DB 부재 시 빈 배열 대신 오류를 던지도록 바꾼다.
- 1-1의 기동 시 `DATABASE_URL` 필수 검증과 함께 처리하면 대부분 예방된다.
- 클라이언트 쿼리에 오류 상태 UI가 있는지 점검한다.
  (`Home.tsx:190` `publishedOrders`는 `retry: false`라 실패 시 조용히 넘어간다)

---

## Phase 4 — 검증

Phase 1~3 각각을 끝낼 때마다 아래를 실행하고 결과를 보고한다.
**통과 여부를 추정하지 말고 실제 출력을 붙여넣는다.**

```
pnpm check
pnpm test
pnpm build
```

추가로 작성할 테스트:
- 1-1: `JWT_SECRET` 미설정 시 기동 실패
- 1-2: 서로 다른 IP가 독립 버킷을 갖는지
- 1-3: `consent: false` 전송 시 서버 거부
- 1-4: `portal.get` 응답에 `operatorNote`·`assigneeId`가 없는지
- 1-5: 남의 `consultationId`로 개인정보 요청이 거부되는지
- 1-7: `../` 포함 `fileName` 업로드 거부
- 2-2: 비관리자의 제품 CRUD 접근 거부
- 2-3: 관리자 가격 변경이 공개 조회 API에 반영되는지

---

## 범위 밖 (이번에 하지 않음 — 별도 판단 필요)

- `Home.tsx` 1033줄 / `useState` 46개 / `useEffect` 13개 단일 파일 분할.
  프로젝트 코딩 규칙(파일을 작게, 단일 책임)에 어긋나지만,
  Phase 1~3과 같은 파일을 광범위하게 건드리므로 충돌을 피해 분리한다.
- 마누스 종속 제거(`vite-plugin-manus-runtime`, `BUILT_IN_FORGE_*`, `_core/sdk.ts` OAuth,
  `/manus-storage` 스토리지). 자체 배포로 옮길 때 별도 계획이 필요하다.
- 이미지 6개에 `loading="lazy"` 미적용 (`grep` 결과 0/6). 사소하나 Phase 3에 끼워도 무방.
- `phone` 정규화(`routers.ts:33`)가 `replace(/[^0-9+\-]/g, "")` 후 길이를 재검증하지 않는다.
  `min(7)`은 스트립 이전 검사라 빈 문자열이 저장될 수 있다.

---

## 실행 원칙

- Phase 0-4의 게이트를 통과하지 못하면 Phase 1로 넘어가지 않는다.
- **DB 마이그레이션 실행(`drizzle-kit migrate`) 전에 반드시 중단하고 SQL을 보고한다.**
- 파일 삭제는 `diff`로 동일성을 확인한 뒤에만 한다. 확신이 없으면 남기고 보고한다.
- 각 Phase 종료 시 `pnpm check`·`pnpm test`·`pnpm build`의 실제 출력을 보고한다.
- 계획에 없는 리팩터링을 끼워넣지 않는다.
