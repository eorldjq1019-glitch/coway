# REPORT_Q2c — 실주행이 잡은 결함 2종 정정 + Q2a 마무리

작성: 클로드(2026-09-19 03:30 KST). agy 는 코드 수정(6.6분)까지 하고 lane 재주행·REPORT·커밋을 빠뜨렸다. 클로드가 실주행·검수·커밋.

## 결함 1 — `/admin/system` ScaleThresholdsCard 가 존재하지 않는 라우터를 호출 (프로덕션 재현)
- 증거(실주행 facts-q2a, 시드 레인): `consoleErrors: ["Failed to load resource: the server responded with a status of 404 (Not Found)", "[API Query Error] code=NOT_FOUND path=systemConfig.getScaleThresholds"]`
- 원인: `client/src/components/admin/ScaleThresholdsCard.tsx:14-19` — `(trpc as any).systemConfig.getScaleThresholds` / `.updateScaleThresholds`. 라우터 마운트 이름은 `systemConfigs`(server/routers.ts:63)이고 두 프로시저는 서버에 **존재하지 않았다**(`grep -rn getScaleThresholds server/routers` 0건, db 헬퍼 `server/db/scaleThresholds.ts:50` 만 존재). any 캐스트 + 옵셔널 체이닝이라 tsc·하네스가 못 잡았다(F16 패턴).
- 수정: `server/routers/systemConfigsScale.ts`(신규, `scaleProcedures` = getScaleThresholds(manager)·updateScaleThresholds(president, zod 5필드 ≥0, saveScaleThresholds + createAuditLog)) → `systemConfigs.ts` 의 `router({...})` 에 스프레드. `server/db/scaleThresholds.ts` 에 `saveScaleThresholds` 추가. 카드는 `trpc.systemConfigs.*` 타입 호출로 교체(`as any` 0건).
- 테스트: `server/routers/systemConfigsScale.test.ts` 4건 + `ScaleThresholdsCard.test.tsx` 2건 → 6/6 PASS (`npx vitest run` 원문: `Tests  6 passed (6)`). `npx tsc --noEmit` 0 에러.

## 결함 2 — routes-all 이 정상 RBAC 차단을 FAIL 로 잡음
- `/admin/developer-console`·`/admin/callcenter` 는 `AdminProtected minRole="super_admin"`(App.tsx:78,89). 시드 QA 계정은 president 라 "상위 관리자 전용 메뉴입니다" 차단 화면이 정상이다.
- 수정: `routes-all.mjs` 에 `ROLE_RANK` + 라우트별 `minRole`, 주행 계정 role 이 낮으면 차단 heading 을 기대하고 `denied: true` 로 기록.

## 실주행 (클로드, 포그라운드)
```
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json
exit=0
{"routes":{"total":31,"fail":0},"scenarios":{"total":0,"pass":0,"fail":0,"skipped":0}}
denied /admin/developer-console
denied /admin/callcenter
netstat -ano | grep -E ':(3002|3012|8080) ' | grep LISTEN → (없음) "ports closed"
```
- 이전 2회 재주행은 fail 10·28 이었다 — 원인은 코드가 아니라 **Q5 레인과의 동시 실행**: `lane.mjs:42,151` 이 회수 단계에서 포트 3002/3012(/8080) 리스너 PID 를 무조건 `taskkill` 하므로 병렬 레인이 서로의 dev 서버를 죽인다. 레인은 **한 번에 하나만**(README·Q6 게이트에 명시할 것).

## 부수 산출물
- `expected.json` write-safe 에 `systemConfigs.updateScaleThresholds` 추가(68 → 69), `MUTATION_TIERS.md` 150행 추가, ARTIFACTS Q2b pass 기대 69.

## 하네스
(아래 커밋 직전 클로드 실행 원문 — REPORT_Q2a.md 참조)

```
$ npm run harness   # 클로드 실행, Q2c attempt 3 후
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증
exit=0
```
