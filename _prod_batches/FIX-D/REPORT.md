# FIX-D: M51·M49·M46b 잔여 정정 완료 보고서

> **실행 일시**: 2026-09-05  
> **대상 도메인**: customer-home, CI/CD 워크플로우, 공통 설정

---

## 1. 개요 및 구현 상세

### 1.1 M51: 가전 누끼 슬롯 배치 및 도면 배경 자동화
1. **ScenePlacedProduct 이미지 선택 로직 정정 (`ScenePlacedProduct.tsx`)**:
   - 기존 `slot.allow[0]`로 슬롯의 첫 번째 허용 카테고리를 강제 적용하던 문제를 수정.
   - 배치된 제품 자체의 카테고리(`product.category || product.id`)를 기준으로 매핑(`getApplianceForCategory`)하여, 연수기가 공기청정기 허용 슬롯에 배치되어도 정상적으로 연수기 이미지가 렌더링되도록 보장.
   - 툴팁 컴포넌트 클래스를 도면 핀과 동일한 `.floorplan-pin-tooltip`으로 일원화.
   - 단위 테스트: `ScenePlacedProduct.test.tsx`에서 연수기(water_softener)가 air 허용 슬롯에 배치되었을 때 연수기 이미지가 선택되는 동작 및 툴팁 렌더링 검증 완료 (4개 테스트 통과).

2. **_empty 배경 빌드 스크립트 및 import.meta.glob 제거 (`build-scene-assets.mjs`)**:
   - `scripts/build-scene-assets.mjs` 스크립트를 작성하고 `package.json`의 `prebuild` 훅에 연결.
   - `client/public/assets/*_empty.{jpg,webp}` 파일 실존 여부를 검사하여 `shared/sceneAssets.generated.json` 생성.
   - `HousingSelectionScreen.tsx` (slide 3) 및 `ShowroomFloorplanView.tsx`에서 빌드 시점 생성된 JSON을 정적 import하여 빈 평면도 배경 분기를 안전하게 처리.
   - `import.meta.glob("/public/assets/…")` 런타임 미동작 코드 완전 제거.

3. **도면 평면도 인터랙션 및 단위 테스트 (`ShowroomFloorplanView.tsx`, `ShowroomFloorplanView.test.tsx`)**:
   - 미배치 가전 더보기(`floorplan-more-chip`) 칩에 클릭 이벤트 및 44px 이상 터치 타깃(`min-height: 44px`, `pointer-events: auto`) 적용.
   - 클릭 시 미배치 가전 목록을 확인하고 직접 해당 가전 실사 뷰로 진입할 수 있는 모달 시트 구현.
   - `ShowroomFloorplanView.test.tsx` 신설:
     - 핀 마커 DOM(`.floorplan-pin`)이 0개인지 단언 (누끼 전면 배치 규격).
     - 배치된 제품 수가 `min(선택 가전 수, 슬롯 수)`와 정확히 일치하는지 단언.
     - 더보기 버튼 및 가전 버튼의 44px 최소 터치 타깃 준수 단언.
   - 200줄 룰 엄격 준수: 198줄 유지.

### 1.2 M49: CI/CD 보안 파이프라인 및 거버넌스 실질화
1. **파트너스 CI 실질 검사 연결 (`.github/workflows/partners-recruiting-ci.yml`)**:
   - 기존 `echo "Skipping ..."`으로 무력화되어 있던 `gitleaks` 및 `semgrep` 단계를 실제 분석 액션(`gitleaks-action`, `returntocorp/semgrep-action`)으로 교체.
2. **Husky & lint-staged 설정 (`customer-home/package.json`)**:
   - `scripts.prepare: "husky"` 등록.
   - `lint-staged`에 `tsc --noEmit -p customer-home`을 추가하여 커밋 전 엄격 타입 검사 강제.
3. **Gitleaks 화이트리스트 정제 (`.gitleaks.toml`)**:
   - `.*\.md$` 및 `_prod_batches/.*` 정규식 전면 제외 규칙을 삭제하여 시크릿 탐지 사각지대 해소.
   - 공개 Cloudflare R2 버킷 URL 패턴만 정확하게 allowlist에 남김.
4. **Dependabot 보안 프로덕션 전용 격리 (`.github/dependabot.yml`)**:
   - `allow: dependency-type: production` 지정.
   - `open-pull-requests-limit: 3` 제한 적용.
5. **Security 워크플로우 Critical 감사 경고 job 신설 (`.github/workflows/security.yml`)**:
   - `audit` job 신규 추가: `npm audit --audit-level=critical` 실행 (`continue-on-error: true`).

### 1.3 M46b: 서버 DB 계층 `ENV.isTestEnv` / `isTest()` 분기 완전 삭제
1. **분기 제거 및 의존성 주입 리팩토링**:
   - `customer-home/server/db/cspReports.ts`: `inMemoryReports` 및 `isTestEnv` 분기 완전 삭제, `customDb` 파라미터 주입 지원.
   - `customer-home/server/db/rateGuard.ts`: `isTestEnv` 분기 완전 삭제, `customDb` 파라미터 주입 지원.
   - `customer-home/server/db/autoAssign.ts`: `hasFirebaseCredentials` / `isTestEnv` 분기 완전 삭제, 프로덕션 로직 일원화.
2. **테스트 격리 및 모듈 목킹 (`csp.test.ts`, `referralTracking.test.ts`, `consultations.idempotency.test.ts`)**:
   - `csp.test.ts`: 인메모리 `mockDb`를 `saveCspReport` 및 `getRecentCspViolationCount`에 직접 주입하여 검증.
   - `referralTracking.test.ts`, `consultations.idempotency.test.ts`: `vi.mock("./db/autoAssign")` 및 `vi.mock("./db/rateGuard")` 적용.
3. **코드베이스 무결성 검증**:
   - `grep -rn "isTestEnv\|isTest()" customer-home/server/db customer-home/server/routers` 실행 시, FIX-A에서 명시한 `userMfa.ts` 인메모리 테스트 가드를 제외하고 0건 확인.

---

## 2. DB 계층 분기 삭제 Diff (M46b 3항)

```diff
--- a/customer-home/server/db/autoAssign.ts
+++ b/customer-home/server/db/autoAssign.ts
@@ -4,14 +4,6 @@
 import { ymdKst, startOfDayKst } from "../../shared/kst.js";
-import { ENV } from "../_core/env.js";
-
-function hasFirebaseCredentials(): boolean {
-  if (ENV.isTestEnv) {
-    return firestore.constructor?.name !== "Firestore";
-  }
-  return true;
-}
 
 export async function getAutoAssignConfig(): Promise<AutoAssignConfig> {
-  if (!hasFirebaseCredentials()) return { enabled: true, mode: "roundRobin", onlyOnDuty: true };
   try {
     const snap = await firestore.collection("systemConfigs").doc("autoAssign").get();
@@ -38,7 +29,6 @@
 ): Promise<{ isDuplicate: boolean; docId?: string; portalToken?: string; portalExpiresAt?: Date; reapplyCount?: number }> {
-  if (!hasFirebaseCredentials()) return { isDuplicate: false };
   try {
@@ -68,9 +58,6 @@
 }): Promise<{ assigned: boolean; assigneeId: string | null; reason?: string }> {
-  if (!hasFirebaseCredentials()) {
-    return { assigned: false, assigneeId: null, reason: "no_credentials" };
-  }
   const config = await getAutoAssignConfig();

--- a/customer-home/server/db/cspReports.ts
+++ b/customer-home/server/db/cspReports.ts
@@ -1,6 +1,5 @@
 import { Timestamp } from "firebase-admin/firestore";
 import { firestore } from "../_core/firestore.js";
-import { ENV } from "../_core/env.js";
 
-const inMemoryReports: Array<{ id: string; report: any; createdAt: Date }> = [];
-
@@ -30,19 +27,17 @@
-export async function saveCspReport(params: {
-  report: Record<string, unknown>;
-  userAgent?: string;
-  ip?: string;
-}): Promise<string> {
+export async function saveCspReport(
+  params: {
+    report: Record<string, unknown>;
+    userAgent?: string;
+    ip?: string;
+  },
+  customDb?: any
+): Promise<string> {
   const now = new Date();
   const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
-
-  if (ENV.isTestEnv) {
-    const id = `test-csp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
-    inMemoryReports.push({ id, report: params.report, createdAt: now });
-    return id;
-  }
+  const db = customDb ?? firestore;
 
--- a/customer-home/server/db/rateGuard.ts
+++ b/customer-home/server/db/rateGuard.ts
@@ -1,7 +1,6 @@
 import crypto from "crypto";
 import { firestore } from "../_core/firestore.js";
 import { captureServerError } from "../_core/monitoring.js";
-import { ENV } from "../_core/env.js";
 
@@ -24,7 +23,6 @@
   customDb?: any
 ): Promise<RateGuardCheckResult> {
   if (!phone) return { allowed: true };
-  if (ENV.isTestEnv && !customDb && firestore.constructor?.name === "Firestore") return { allowed: true };
```

---

## 3. 검증 결과 요약

- **Artifacts Check**: `node scripts/check-artifacts.mjs FIX-D` -> PASS (Exit 0)
- **Unit & Integration Tests**: `vitest run` -> 154 passed, 602 tests passed 100%
- **Verification Harness**: `npm run harness` -> 21개 전 게이트 100% 통과 (Exit 0)
- **Production Build**: `npm run build` -> Prebuild(asset map) + Vite + esbuild + i18n shells 0-에러 성공 (Exit 0)
