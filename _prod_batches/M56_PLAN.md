---
intent: 실운영 준비도 점검의 "곧 필요"·"나중" 잔여와 검수 잔여를 한 번에 정리 — partners env fail-closed(보안), 데드코드·중복 라우트 제거, Offer 비표준 필드 정정, 인박스·토큰발급 하드코딩 한국어 i18n, developer 별칭 단일 정규화, 런북 이중화 해소
risk: medium
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - M54-B가 보안 테스트 6개를 삭제하고 하네스 PASS를 보고했다. 이번엔 테스트 파일 삭제·skip 금지, 테스트 수는 배치 전보다 줄 수 없다
  - M55-C가 기존 purgeLeadImmediately를 두고 마스킹을 재구현했다. 이번엔 기존 함수·키를 먼저 grep하고 재사용한다
open:
  - none
---

# M56 — 곧필요·나중 잔여 정리 (2026-09-06, M56-A → B → C → D 순서 고정)

**선행 조건**: HEAD가 `64bf12d`(HOTFIX7) 이상. 사장님 결정 사항 없음(모두 기술 정리). 새 env 변수 없음. 단, **M56-A 배포 후 Vercel 파트너스 프로젝트에 `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`이 없으면 부팅이 실패**한다(고객용 프로젝트 값을 복사하면 된다) — 클로드가 push 전에 사장님께 Vercel 값 존재 확인을 요청한다.

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인(`second-brain`) 접근 금지. 대화형 명령 금지(`gitleaks`·`vercel` 등 프롬프트 뜨는 명령 금지). 배치별 독립 커밋, 커밋 제목은 `M56-A: …` 형식으로 아래 제목 그대로. 테스트 파일 삭제·`.skip`·`.only` 금지 — **각 배치의 vitest 총 케이스 수는 배치 전보다 크거나 같아야 한다**(REPORT에 전후 숫자). 8개 로케일(`client/src/locales/*.json`) 실번역 — 한국어 값 복붙 금지. 운영 컴포넌트에 테스트 전용 prop·DOM 금지. REPORT는 명령 출력 원문(요약·각색 금지).
허용: 기존 함수 시그니처를 바꾸지 않는 내부 리팩터, 새 테스트 파일 추가, 로케일 JSON 키 추가.

---
## M56-A — partners env fail-closed + 런북 정합
**사실**: `partners-recruiting/server/_core/env.ts:3` `cookieSecret: process.env.JWT_SECRET ?? ""` — 운영에서 빈 시크릿으로 세션 쿠키 서명. `:26` Upstash 누락 시 `console.warn`만(fail-open). `env.test.ts:55`가 이 fail-open을 "정상"으로 고정. 루트 `docs/operations-runbook.md` §3은 "Fail-Closed"라고 적혀 있어 코드와 모순. `customer-home/docs/operations-runbook.md`는 별개 내용(제품 운영 매뉴얼)인데 같은 이름.
**할 일**
1. `validateCoreEnv()`: 운영(`isProduction`)에서 `UPSTASH_REDIS_REST_URL`/`TOKEN` 미설정 → throw. warn 분기 삭제. 비운영은 지금처럼 warn만. **`JWT_SECRET`은 파트너스에서 `env.ts:3` 외 사용처가 0건이므로 필수화하지 않는다** — `cookieSecret` 필드 자체를 삭제한다(`grep -rn cookieSecret partners-recruiting/server` 0건 확인).
2. `env.test.ts:55` 케이스를 반대로 뒤집는다: 운영 + Upstash 누락 → throw, 운영 + Upstash 있음 → 통과(JWT_SECRET 없어도 통과), 개발 + 누락 → throw 안 함. 총 케이스 수는 줄지 않는다.
3. 루트 `docs/operations-runbook.md` §3.2 Partners에 필수 변수(UPSTASH 2종)를 "누락 시 부팅 실패"로, JWT_SECRET은 "파트너스 불필요"로 명시. `customer-home/docs/operations-runbook.md`는 **파일명을 `product-operations-manual.md`로 변경**(내용 수정 금지)하고, 루트 런북 상단에 "제품 운영 매뉴얼 → `customer-home/docs/product-operations-manual.md`" 링크 한 줄. 이 파일을 참조하는 곳(`grep -rn "operations-runbook" --include=*.md --include=*.ts --include=*.json .`)이 있으면 경로 갱신.
4. `partners-recruiting/OPERATIONS.md`에 같은 3변수 필수 표기.
**owns**: `partners-recruiting/server/_core/env.ts`, `partners-recruiting/server/_core/env.test.ts`, `partners-recruiting/OPERATIONS.md`, `docs/operations-runbook.md`, `customer-home/docs/operations-runbook.md`, `customer-home/docs/product-operations-manual.md`, `_prod_batches/M56-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M56-A && cd ../partners-recruiting && npm test && npm run build`

---
## M56-B — 데드코드·중복 라우트·JSON-LD 정정
**사실**: import 0건 파일 3개 — `customer-home/server/db/securityAlerts.ts`, `server/services/callSummaryWorker.ts`, `server/services/settlementManager.ts`(services 폴더 전체). 감사로그 목록 2중 — `server/routers/auditLogsRouter.ts:6` `list`(cap 200)와 `server/routers/adminOps.ts:177` `auditLogs`(cap 5000), 둘 다 `listAuditLogs` 호출. 클라이언트는 `AdminAuditLogs.tsx:29` `trpc.auditLogs.list`만 사용. `scripts/build-i18n-shells.mjs:114-121` AggregateOffer에 비표준 속성 `registrationFee`·`installFee`. `client/src/components/ProductJsonLd.tsx`와 `client/src/components/home/ProductJsonLd.tsx` 중복.
**할 일**
1. 위 3파일과 빈 `server/services/` 폴더 삭제. 삭제 후 `grep -rn "securityAlerts\|callSummaryWorker\|settlementManager" customer-home/server customer-home/client` 0건.
2. `adminOps.auditLogs` 프로시저 삭제. `auditLogsRouter.list`의 limit 상한을 **1000**으로 올리고 `firebaseAdminProcedure` 유지. 클라이언트에 `adminOps.auditLogs` 호출이 있으면 `auditLogs.list`로 교체(현재 0건이면 REPORT에 grep 원문).
3. AggregateOffer의 `registrationFee`·`installFee`를 schema.org 표준으로 옮긴다: `priceSpecification: [{ "@type": "UnitPriceSpecification", "name": "등록비", "price": <registrationFee>, "priceCurrency": "KRW" }, { … "name": "설치비" … }]`. 값이 없으면 항목 생략(`priceSpecification` 자체를 빈 배열로 남기지 않는다). `scripts/*.test.mjs`에 케이스 추가: 스냅샷에 등록비만 있으면 priceSpecification 길이 1, 둘 다 없으면 키 부재, `registrationFee` 키는 산출 HTML에 0건.
4. `ProductJsonLd.tsx` 2벌 중 **`client/src/components/home/ProductJsonLd.tsx`를 남기고** `client/src/components/ProductJsonLd.tsx` 삭제, import 경로 갱신. `data-static-products` 중복 방지 로직이 남은 쪽에 있어야 한다(`grep -n "data-static-products" client/src/components/home/ProductJsonLd.tsx` 1건 이상).
**owns**: `customer-home/server/db/securityAlerts.ts`, `customer-home/server/services/**`, `customer-home/server/routers/{adminOps,auditLogsRouter}.ts`, `customer-home/scripts/build-i18n-shells.mjs`, `customer-home/scripts/*.test.mjs`, `customer-home/client/src/components/ProductJsonLd.tsx`, `customer-home/client/src/components/home/ProductJsonLd.tsx`, `customer-home/client/src/**/*.tsx`(import 경로 갱신에 한함), `_prod_batches/M56-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M56-B && npm run build && npm run harness`

---
## M56-C — 인박스·토큰발급 하드코딩 한국어 i18n
**사실**: `LeadInboxPanel.tsx` 한글 리터럴 12건 중 `t()` 미경유 7건 — `:27,:31,:36,:37,:41`(toast), `:83` `사유: … "단순 변심"`, `:119` `"복사됨"/"문구 복사"`. `PartnerTokenIssuer.tsx` `:48,:63,:123,:127,:132`. 기존 `t("agent.pendingConfirmation") || "대리 접수 대기"` 패턴은 폴백 리터럴이라 허용.
**할 일**
1. 위 12건을 `t()` 키로 이동, 8로케일 JSON에 실번역 추가. 키 네임스페이스는 기존 인박스 키와 같은 접두어를 쓴다(`grep -n "agent\.\|inbox\." client/src/locales/ko.json`으로 확인해 첫 번째 접두어 채택).
2. `smsTemplates.ts`의 SMS 문구는 고객이 받는 문자라 **한국어 고정 유지**(i18n 대상 아님). 건드리지 않는다.
3. 하네스 하드코딩 게이트(`scripts/check-hardcoded*.mjs` 또는 harness 내 해당 게이트 — `grep -n "hardcod" scripts/harness.mjs`로 확인)에 이 두 파일이 검사 대상에 들어 있는지 확인. 빠져 있으면 대상에 추가하고, 그 결과 새로 잡히는 위반이 있으면 같은 배치에서 해결.
4. 테스트: `LeadInboxPanel.test.tsx`(기존 파일 있으면 거기에) — `t` 목이 키를 그대로 돌려주도록 하고 렌더 결과에 `[가-힣]` 0건(폴백 리터럴 제외 목 설정으로).
**owns**: `customer-home/client/src/components/admin/{LeadInboxPanel,PartnerTokenIssuer}.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/scripts/check-hardcoded*.mjs`, `customer-home/scripts/harness.mjs`, `_prod_batches/M56-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M56-C && npm run harness`

---
## M56-D — `developer` 별칭 단일 정규화 (인증 경로, 클로드 보안 검수 대상)
**사실**: `server/_core/roles.ts:16` `normalizeRole("developer") → "super_admin"`이 있지만, `server/_core/trpc.ts:39,85,94,106,115,132` 등 약 40곳이 여전히 `"developer"`를 개별 비교. 클라이언트 `App.tsx:77,84`·`AdminNavAccordion.tsx:10,18,46,85-90` `minRole="developer"`. `shared/roles.ts:7,16,34`.
**할 일**
1. 인증 컨텍스트 생성 지점(`server/_core/trpc.ts`의 `createContext` 또는 user 로드 직후 — `grep -n "ctx.user\s*=\|user: " server/_core/trpc.ts server/_core/context.ts`로 확인) **한 곳**에서 `user.role = normalizeRole(user.role)`. 이후 서버의 `"developer"` 문자열 비교를 전부 제거(`super_admin`만 남김). 단, `admin.users.ts:43,57` 오너 부트스트랩이 Firestore에 `developer`를 **쓰는** 코드는 `super_admin`으로 바꾼다. 읽기 호환(기존 문서의 `developer` 값)은 normalizeRole이 담당.
2. `shared/roles.ts`의 `UserRole` 유니온에서 `"developer"`를 제거하되, `normalizeRole` 입력 타입은 `string`으로 유지. 역할 순서 배열(`:16,:34`)에서도 제거.
3. 클라이언트 `minRole="developer"` → `"super_admin"`, `AdminNavAccordion` 타입 유니온 갱신. UI 라벨은 계속 "개발자"(`admin.role.super_admin` 키).
4. 테스트(`roles.canReset.test.ts` 또는 신규 `roles.normalize.test.ts`): (a) Firestore user 문서 `role: "developer"`로 로그인한 ctx가 `developerProcedure`·`superAdminProcedure` 통과 (b) `role: "president"`는 `superAdminProcedure` 거부 (c) `grep -rn '"developer"' server client shared --include=*.ts --include=*.tsx | grep -v test | grep -v normalizeRole` 0건을 REPORT에 원문 첨부.
5. `firestore.rules`에는 `developer` 0건(현재도 0건) — 변경 없음, REPORT에 grep 원문.
**owns**: `customer-home/server/_core/{trpc,roles,context}.ts`, `customer-home/server/db/admin.users.ts`, `customer-home/server/routers/**/*.ts`(`"developer"` 문자열 제거에 한함), `customer-home/shared/roles.ts`, `customer-home/client/src/App.tsx`, `customer-home/client/src/components/admin/AdminNavAccordion.tsx`, `customer-home/client/src/**/*.tsx`(`"developer"` 문자열 제거에 한함), `customer-home/server/**/*.test.ts`, `_prod_batches/M56-D/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M56-D && npm run build && npm run harness`

## 완료 후
각 배치 `_prod_batches/M56-X/REPORT.md`: 커밋 해시, verify 마지막 20줄 원문, vitest 전후 케이스 수, 지시된 grep 원문. push는 클로드가 검수 후 N2로 별도 진행.
