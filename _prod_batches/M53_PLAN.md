---
intent: 배포 후 후속 — ① MFA 복구 권한을 사장(president)에게도 부여 ② dependabot을 보안 패치 전용으로 ③ 에이전트 친화 정적 셸(JSON-LD·가격·핵심 문구·robots·llms.txt) ④ 에이전트 접수 API + 고객 동의 확인 절차(전사 규칙 security.md §11) ⑤ 정산 보드 실데이터·API 장애 시 화면 공백 방지
risk: medium
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조; 대화형 명령 금지)
attempt: 1
prior_failure:
  - 지난 배치들에서 신설 페이지의 라우트 미등록, 컴포넌트 미렌더 테스트, 테스트 전용 prop/DOM, REPORT 되돌림 diff 허위가 반복됐다. 이번엔 각 항목의 완료 조건을 "사용자 경로에서 동작"으로 적고, 되돌림 diff는 실제 hunk만 인정한다
  - M48이 vercel.json에 미존재 함수 패턴을 넣어 배포가 실패했다 — vercel.json·CI yml 변경은 vercelConfig.test로 고정
open:
  - dependabot "보안 업데이트만"은 저장소 설정(GitHub → Settings → Code security → Dependabot security updates 켬)이 필요하다 — 사장님 클릭 1회. yml만으로는 버전 업데이트를 끄는 것까지만 된다
---

# M53 — 배포 후 후속 (2026-09-06, 순서 M53-A → M53-B → M53-C → M53-D)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. **push 금지.** 세컨드브레인 접근 금지. 대화형 명령 금지. 배치별 독립 커밋 `M53-A:`~`M53-D:`. 8개 로케일 실번역. 375px 기준. 운영 컴포넌트에 테스트 전용 prop·DOM 금지. 테스트는 testing-library로 렌더·이벤트. REPORT의 되돌림 증빙은 **실제 `git stash` diff hunk + FAIL 출력** — 코드에 없는 식별자가 diff에 있으면 허위로 간주. vercel.json은 `functions` 패턴이 파일에 매칭되어야 한다(`vercelConfig.test.ts`). **금지·허용 짝**: 새 npm 의존성 금지 — 단 `M53-B`의 OpenAPI 문서는 손으로 쓴 JSON(패키지 불필요), `M53-C` 정적 셸은 기존 `scripts/build-i18n-shells.mjs` 확장만 허용.

---
## M53-A — 사장 MFA 복구 권한 + dependabot 보안 전용 (작음, 먼저)
**사실**: 등급 `server/_core/roles.ts:8-12` agent1 < manager2 < president3 < developer4 < super_admin5. `securityMfa.disable`은 `ctx.user.role !== "super_admin"`이면 FORBIDDEN(`securityMfa.ts:186`). `MfaRecoveryPanel.tsx:52-53,65` 배너·버튼 모두 super_admin 기준. `.github/dependabot.yml`은 `allow: production` + limit 3 → 보안 무관 버전 업데이트 PR도 생성(어제 프리뷰 실패 6건).
**할 일**
0. **등급 정리(사장님 확정 2026-09-06)**: 회사 위계는 **개발자(=최고관리자) > 사장 > 팀장 > 상담원** 4단이다. 코드의 `developer`(4)와 `super_admin`(5)은 같은 사람(개발자)을 가리키므로 **`developer` 등급을 폐기**한다 — `roles.ts`에 `developer`는 남기되 `DEPRECATED` 주석 + 랭크를 `super_admin`과 동일(5)로, 권한 승인 UI의 선택지에서 제거, 기존 `developer` 계정은 로그인 시 `super_admin`으로 취급(마이그레이션 스크립트 `scripts/migrate-developer-role.mjs`로 문서 role을 `super_admin`으로 갱신, 감사로그). 화면 표기(사장님 확정): super_admin → **"개발자"**("최고관리자" 표기 금지), president → "사장", manager → "팀장", agent → "상담원". 코드 내부명은 그대로(super_admin), 사용자에게 보이는 문구만. 8개 로케일. 완료 조건: `grep -rn "최고관리자" customer-home/client/src` 0건(테스트 제외).
1. `securityMfa.disable`: 허용 실행자 = `super_admin`(개발자) **또는 `president`(사장)**. 대상 제한: 사장은 **팀장·상담원·다른 사장**만 리셋, 개발자는 본인 외 전부. 본인 리셋은 여전히 거부. 감사로그 `mfa_reset`에 실행자 role 기록. 상수는 `roles.ts`에 `MFA_RESET_ROLES`·`canResetMfa(actor, target)` 순수 함수로(테스트 대상).
2. `MfaRecoveryPanel`: 버튼 노출·활성은 `canResetMfa(currentUser, target)` 결과로. 배너 조건: **복구 가능 계정(president+super_admin) 합이 2명 미만**이면 경고("복구 가능한 관리자가 1명입니다…"). 8개 로케일 문구 갱신.
3. 테스트: `canResetMfa` 표 테스트(president→manager O, president→super_admin X, president→본인 X, super_admin→president O, 기존 developer 문서 → super_admin으로 취급), 라우터 테스트(president가 manager 리셋 성공·developer 리셋 FORBIDDEN), 패널 렌더 테스트(president 로그인 시 manager 행 버튼 보임·developer 행 버튼 없음).
4. `.github/dependabot.yml`: 두 디렉터리 모두 `open-pull-requests-limit: 0`(버전 업데이트 PR 생성 중단; **보안 업데이트는 저장소 설정으로 별도 동작**). 파일 상단 주석에 "보안 업데이트는 GitHub Settings → Code security → Dependabot security updates ON 필요(사장님)" 명시. `vercelConfig.test.ts`에 dependabot.yml 파싱 + limit 0 단언 추가.
**owns**: `customer-home/server/_core/roles.ts`, `customer-home/scripts/migrate-developer-role.mjs`, `customer-home/server/routers/{securityMfa,admin}.ts`, `customer-home/client/src/components/admin/AdminUserRoleSelect.tsx`, `customer-home/server/{mfa.router,roles.canReset}.test.ts`, `customer-home/server/vercelConfig.test.ts`, `customer-home/client/src/components/admin/{MfaRecoveryPanel,MfaRecoveryPanel.test}.tsx`, `customer-home/client/src/pages/AdminStaffApprovals.tsx`, `customer-home/client/src/locales/*.json`, `.github/dependabot.yml`, `_prod_batches/M53-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M53-A && npm run harness`

---
## M53-B — 에이전트 접수 API + 동의 확인 절차 (전사 규칙 §11)
**사실**: 접수는 `server/routers/consultations.ts:40` `create: publicProcedure`(idempotencyKey uuid 필수 `:43`, 포털 토큰 발급 `:87`, 중복 시 기존 반환 `:111`). 문자는 수동(관리자 "문구 생성"). `client/public/llms.txt`·OpenAPI 없음. 처리방침 초안은 `server/db/legalDocs.ts` 시드 + `AdminLegalDocs` 편집.
**할 일**
1. `server/routers/agentIntake.ts` + Express 라우트 `POST /api/agent/consultations`(JSON, tRPC 아님 — 에이전트 호환): 스키마 = `name, phone, productInterest[], housingType?, preferredTime?, consentAsserted: true, agent: { name, version?, contact? }, idempotencyKey(uuid)`. 그 외 필드는 **폐기**(strict). `phone` 없으면 400. 내부적으로 기존 `create` 로직 함수(`createConsultationCore`로 추출, 라우터 두 곳이 공유)를 호출하되 `source: "agent"`, `status: "agent_pending_confirmation"`으로 저장. 응답: `{ id, status: "pending_confirmation", message: "고객 확인 후 접수가 확정됩니다" }` — 포털 토큰은 **응답에 넣지 않는다**.
2. **고객 확인**: 접수 직후 관리자 인박스에 "대리 접수 대기" 카드(기존 `LeadInbox`) + 관리자용 "확인 문자 문구 생성"(기존 수동 문자 흐름 재사용, 링크 `/confirm/{token}`). 고객이 링크에서 "본인이 요청한 상담이 맞습니다" 버튼 → `status: "confirmed"`, `consentConfirmedAt` 기록. 미확인 접수는 72시간 후 야간 배치(`nightly`)가 `expired`로 전환하고 연락처는 마스킹 보존(기존 retention 규칙).
3. **감사로그**: `agent_intake_received`(agent 식별자·IP 해시(`IP_HASH_SECRET`)·시각·제출 필드 목록), `agent_intake_confirmed`(고객 확인 시각). WORM 컬렉션 재사용.
4. 레이트리밋 `agent:ip` 10회/시간 + `agent:phone` 3회/일(기존 `rateGuard`), 멱등성 키 재사용 시 동일 응답, 스팸 2차 방어(M30) 통과 필수.
5. `client/public/llms.txt`(사이트 설명·접수 규칙·"고객 동의 없는 제출 금지, 확인 절차 있음"·OpenAPI 위치) + `client/public/openapi.json`(수기 작성, 위 스키마·응답·에러 코드). `robots.txt`에 `User-agent: GPTBot`·`ClaudeBot`·`Google-Extended` Allow(`/admin`·`/api` Disallow 유지).
6. 처리방침 시드에 "AI 에이전트 등 대리인을 통한 접수" 항목 추가(수집 경로·확인 절차·72시간 보유·확인 후 일반 접수와 동일 처리). `AdminLegalDocs`에서 편집 가능.
7. 관리자 인박스에서 `source: agent` 배지 + 확인 상태 표시. 8개 로케일.
8. 테스트(깨뜨려 확인): phone 없음 → 400 / 초과 필드 → 폐기되어 저장 안 됨 / 미확인 상태에서 관리자 화면에 "확정"으로 안 보임 / 확인 링크 클릭 → confirmed / 감사로그 2건 존재 / 레이트리밋 11회째 429 / 응답에 portalToken 없음 / `llms.txt`·`openapi.json` 존재 + JSON 파싱 가능.
**owns**: `customer-home/server/routers.ts`, `customer-home/server/routers/{agentIntake,consultations}.ts`, `customer-home/server/_core/{app,agentIntakeRoutes}.ts`, `customer-home/server/db/{consultations,agentIntake,legalDocs,retention}.ts`, `customer-home/server/_core/cronRoutes.ts`, `customer-home/server/{agentIntake,agentIntake.confirm}.test.ts`, `customer-home/client/public/{llms.txt,openapi.json,robots.txt}`, `customer-home/client/src/pages/{ConfirmIntake,LegalPage}.tsx`, `customer-home/client/src/App.tsx`, `customer-home/client/src/components/admin/LeadInboxPanel.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/vercel.json`(rewrite 1줄만, functions 변경 금지), `_prod_batches/M53-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M53-B && npm run harness`

---
## M53-C — 에이전트 친화 정적 셸 (SEO/AI 크롤러)
**사실**: `scripts/build-i18n-shells.mjs`는 `<title>`만 치환(`:76`)하고 h1·p 텍스트 0개. `ProductJsonLd.tsx`는 React 실행 후 생성(크롤러 미노출). 파트너스 JSON-LD 없음.
**할 일**
1. `build-i18n-shells.mjs` 확장: 각 로케일 셸 `<body>` 첫 부분에 **noscript 아닌 실제 정적 블록**(`<section id="static-shell" hidden>` 대신 화면에 보이되 React 마운트 시 교체되는 `#root` 내부 초기 HTML)으로 h1(사이트 제목)·핵심 문구 3줄·대표 제품군 목록·"상담 접수 16시 이전 → 다음날 기사 연락" 안내·사업자 정보(있을 때만)를 삽입. 문구 소스는 `client/src/locales/*.json` 기존 키(신규 하드코딩 금지).
2. JSON-LD를 **빌드 시점**에 삽입: `Organization`(코웨이 공식대리점, 연락처는 CMS 값 있을 때만), `WebSite`, `FAQPage`(CMS FAQ 스냅샷 — 빌드 스크립트가 서버 없이 접근 가능한 `shared/*.json` 스냅샷을 읽는다; 스냅샷 생성은 관리자 "정적 셸 갱신" 버튼 → `scripts/export-static-snapshot.mjs`가 Firestore에서 FAQ·가격 범위를 `shared/staticSnapshot.json`으로 내보냄. 스냅샷 없으면 FAQ·가격 블록 생략), `Product`+`Offer`(제품군별 **월 렌탈료 범위**·등록비·설치비 — 스냅샷 값, 없으면 생략). 기존 `ProductJsonLd.tsx`는 클라이언트에서 중복 삽입하지 않게 `id` 충돌 확인 후 제거 또는 보완.
3. 파트너스: `partners-recruiting` 빌드에 `Organization`·`FAQPage`(faqFallback) JSON-LD + 정적 h1·문구.
4. 테스트: 빌드 산출 `dist/public/{ko,en}/index.html`에 `<h1>` 1개·`application/ld+json` ≥2·`Organization` 존재, JSON 파싱 가능(`JSON.parse`), 스냅샷 없을 때도 빌드 exit 0. 하네스에 게이트 추가(`check-static-shell`).
**owns**: `customer-home/scripts/{build-i18n-shells,export-static-snapshot,check-static-shell}.mjs`, `customer-home/shared/staticSnapshot.json`, `customer-home/scripts/harness.mjs`, `customer-home/package.json`, `customer-home/client/src/components/home/ProductJsonLd.tsx`, `customer-home/client/src/components/ProductJsonLd.test.tsx`, `customer-home/client/src/pages/AdminSystemConfig.tsx`(버튼 1개), `customer-home/server/routers/systemConfigs.ts`, `partners-recruiting/client/index.html`, `partners-recruiting/scripts/**`, `partners-recruiting/package.json`, `_prod_batches/M53-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M53-C && npm run build && npm run harness && cd ../partners-recruiting && npm run build && npm test`

---
## M53-D — 정산 보드 실데이터 + API 장애 시 화면 공백 방지
**사실**: `SettlementBoard.tsx:27`이 존재하지 않는 `listForMonth`를 참조해 운영 화면이 항상 빈 목록. 파트너스 홈은 API 실패 시 히어로 아래 섹션이 통째로 사라짐(클로드 실측: 서버 다운 상태에서 지갑·프로세스·FAQ 미렌더).
**할 일**
1. `partnerSettlementRouter.listForMonth(yearMonth)` 신설: 파트너별 `partnerId·name·cowaySellerCode·estimated·hqAmount·confirmedAt·unmapped`. `SettlementBoard`는 이 쿼리만 사용(`as any` 제거). 테스트: 라우터 단위 + 보드 렌더(2명 → 2행, 확정 클릭 → partnerId 전달).
2. 파트너스 홈 우아한 실패: `public.config`·`heroSlides`·`content` 쿼리 실패 시 **기본값으로 렌더**(지갑은 `DEFAULT_COMMISSION`, FAQ는 `faqFallback`, 프로세스 카드는 정적) + 상단에 작은 "일부 정보를 불러오지 못했습니다" 배너. 섹션 단위 `ErrorBoundary`(기존 컴포넌트 재사용). 테스트: tRPC mock이 reject해도 지갑 금액·FAQ 4개·CTA 렌더.
3. 고객용 홈도 같은 규칙: 주거 카드·제품 목록 쿼리 실패 시 정적 폴백 + 배너.
**owns**: `customer-home/server/routers/partnerSettlementRouter.ts`, `customer-home/server/db/partnerSettlements.ts`, `customer-home/server/partnerSettlements.test.ts`, `customer-home/client/src/components/admin/{SettlementBoard,SettlementBoard.test}.tsx`, `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx`, `customer-home/client/src/components/home/**/*.test.tsx`, `partners-recruiting/client/src/pages/Home.tsx`, `partners-recruiting/client/src/components/{WalletCard,HeroCollage,ErrorBoundary}.tsx`, `partners-recruiting/client/src/**/*.test.tsx`, `_prod_batches/M53-D/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M53-D && npm run harness && cd ../partners-recruiting && npm run check && npm test`

## 완료 후
`git log --oneline -5`, 하네스 마지막 6줄, partners test/build 마지막 3줄, 정적 셸 `dist/public/ko/index.html` JSON-LD 발췌, 에이전트 접수 테스트 출력. push 금지(클로드 검수 후 N2).
