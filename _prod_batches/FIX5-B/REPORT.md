# FIX5-B 검증 보고서 (M53 잔여 정정 및 보안 강화)

## 1. 개요 및 목적
M53 검수 잔여 정정 항목 이행:
- 최고관리자 5건 문구 → "개발자"(`admin.role.super_admin`) 정정 및 미배선 데드코드(`AdminUserRoleSelect.tsx`, `AdminSystemConfig.tsx`) 삭제
- `expireUnconfirmedAgentIntakes` 최대 10회 배치 반복 처리 및 `MFA_RESET_ROLES` 연동
- 정적 셸(`build-i18n-shells.mjs`) HTML 이스케이프(`escapeHtml`), 더미 사업자 정보(123-45-67890, 통일로 10) 완전 제거, `data-static-products="true"` 속성 부여, 8개 로케일 파일 기반 다국어 렌더링
- `check-static-shell.mjs` JSON-LD 파싱 및 `@type: Organization` 검사, dist 부재 시 하네스 자동 빌드 보완
- 파트너스 FAQ JSON-LD 빌드 스크립트(`build-jsonld.mjs`) 신설 및 prebuild 파이프라인 연동
- `HousingSelectionScreen.tsx` 은닉 `decodeURIComponent` 문자열 제거 및 8개 로케일 i18n 키 전환, 하네스 percent-encoded 한글 탐지 게이트 추가
- `data-testid` 2건 제거 (`HousingSelectionScreen.tsx`, partners `Home.tsx`), `role="status"` 접근성 기반 쿼리 전환
- `SettlementBoard.tsx`에서 `initialPartners` prop 및 로컬 `confirmedPartnerIds` state 제거, 서버 `confirmedAt` 기반 확정 처리
- `partnerSettlements.ts` referralCodes 쿼리에 `.limit(500)` 방어 적용
- partners `Home.tsx` degraded 판정에 `heroSlidesQuery.isError` 포함
- `useHomeProducts.ts` DB 장애/비어있음 시 정적 카탈로그 제품군 자동 폴백 연동
- `mfa.router.test.ts` devUser openId 타임스탬프 난수화로 live Upstash Redis 레이트리밋 누적 방지

---

## 2. 신규 테스트 결함 주입 및 검증 (Revert Diff Hunk & Failing Output)

### [Test 1] `scripts/build-i18n-shells.test.mjs` - (a) XSS 태그 escapeHtml 누락 시 실패 검증

#### Reverted Diff Hunk
```diff
--- a/customer-home/scripts/build-i18n-shells.mjs
+++ b/customer-home/scripts/build-i18n-shells.mjs
@@ -11,7 +11,3 @@
 export function escapeHtml(str) {
   if (typeof str !== "string") return "";
-  return str
-    .replace(/&/g, "&amp;")
-    .replace(/</g, "&lt;")
-    .replace(/>/g, "&gt;")
-    .replace(/"/g, "&quot;")
-    .replace(/'/g, "&#39;");
+  return str;
 }
```

#### Failing Output
```text
✖ (a) escapeHtml escapes special characters and snapshot XSS payload appears only as escaped entity (1.8625ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + '<img onerror=1>'
  - '&lt;img onerror=1&gt;'
  
      at TestContext.<anonymous> (file:///C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-i18n-shells.test.mjs:13:10)
    code: 'ERR_ASSERTION',
    actual: '<img onerror=1>',
    expected: '&lt;img onerror=1&gt;',
    operator: 'strictEqual'
```

---

### [Test 2] `scripts/build-i18n-shells.test.mjs` - (b) 더미 사업자 번호(123-45-67890) 주입 시 실패 검증

#### Reverted Diff Hunk
```diff
--- a/customer-home/scripts/build-i18n-shells.mjs
+++ b/customer-home/scripts/build-i18n-shells.mjs
@@ -71,3 +71,3 @@
 function buildJsonLdScripts(lang, meta, siteUrl, snapshot, dict) {
   const baseUrl = siteUrl ? siteUrl.replace(/\/+$/, "") : "https://coway.com";
-  const orgName = snapshot?.organization?.name || dict["footer.company"] || "Coway";
+  const orgName = snapshot?.organization?.name || "123-45-67890";
```

#### Failing Output
```text
✖ (b) default snapshot produces HTML with zero occurrences of dummy business info (123-45-67890) (25.4983ms)
  AssertionError [ERR_ASSERTION]: Dummy business reg number found in ko HTML
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-i18n-shells.test.mjs:62:10)
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false
```

---

### [Test 3] `scripts/build-i18n-shells.test.mjs` - (d) data-static-products 속성 누락 시 실패 검증

#### Reverted Diff Hunk
```diff
--- a/customer-home/scripts/build-i18n-shells.mjs
+++ b/customer-home/scripts/build-i18n-shells.mjs
@@ -124,1 +124,1 @@
-    scripts.push(`<script type="application/ld+json" data-static-products="true">${JSON.stringify(productsGraph).replace(/</g, "\\u003c")}</script>`);
+    scripts.push(`<script type="application/ld+json">${JSON.stringify(productsGraph).replace(/</g, "\\u003c")}</script>`);
```

#### Failing Output
```text
✖ (d) Product JSON-LD script contains data-static-products="true" attribute (26.6156ms)
  AssertionError [ERR_ASSERTION]: data-static-products="true" missing
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-i18n-shells.test.mjs:97:10)
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true
```

---

### [Test 4] `HousingSelectionScreen.test.tsx` - 장애 안내 배너 누락 시 실패 검증

#### Reverted Diff Hunk
```diff
--- a/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
+++ b/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
@@ -57,5 +57,0 @@
-      {isError && (
-        <div role="status" className="py-2 px-4 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-center text-xs font-semibold text-amber-300">
-          {t("showroom.housing.degradedBanner")}
-        </div>
-      )}
```

#### Failing Output
```text
 FAIL  client/src/components/home/1an/HousingSelectionScreen.test.tsx > M53-D: HousingSelectionScreen API 장애 시 우아한 폴백 검증 > 1. useHomeProducts status가 error일 때 안내 배너가 표시되고 기본 카드가 렌더링된다
AssertionError: expected null not to be null
 ❯ client/src/components/home/1an/HousingSelectionScreen.test.tsx:68:24
     67|     const banner = container.querySelector('[role="status"]');
     68|     expect(banner).not.toBeNull();
```

---

## 3. FIX5-B 수정 및 생성 파일 목록 (owns 대조)
- `customer-home/client/src/components/admin/AdminApiKeyPanel.tsx` (수정: 최고관리자 -> 개발자)
- `customer-home/client/src/components/admin/AdminCustomerSettingsTab.tsx` (수정: 최고관리자 -> 개발자)
- `customer-home/client/src/components/admin/AdminUserRoleSelect.tsx` (삭제: 미사용 데드코드)
- `customer-home/client/src/components/admin/SettlementBoard.tsx` (수정: initialPartners 및 로컬 state 제거, confirmedAt 지원, 192줄)
- `customer-home/client/src/components/admin/SettlementBoard.test.tsx` (수정: anti-! 준수, confirmedAt 검증 추가)
- `customer-home/client/src/pages/AdminAuth.tsx` (수정: 최고관리자 -> 개발자)
- `customer-home/client/src/pages/AdminCustomers.tsx` (수정: 최고관리자 -> 개발자, 정적 셸 스냅샷 갱신 버튼 배선, 195줄)
- `customer-home/client/src/pages/AdminSystemConfig.tsx` (삭제: 미배선 페이지)
- `customer-home/server/_core/roles.ts` (수정: canResetMfa가 MFA_RESET_ROLES 사용)
- `customer-home/server/db/agentIntake.ts` (수정: expireUnconfirmedAgentIntakes 최대 10회 배치 반복)
- `customer-home/server/db/partnerSettlements.ts` (수정: referralCodes 조회 시 .limit(500) 추가)
- `customer-home/scripts/build-i18n-shells.mjs` (수정: escapeHtml, data-static-products, 8로케일 연동, 175줄)
- `customer-home/scripts/build-i18n-shells.test.mjs` (신규: XSS 이스케이프, 더미 정보 제거, data-static-products 검증)
- `customer-home/scripts/check-static-shell.mjs` (수정: JSON-LD 파싱 후 @type === Organization 검사)
- `customer-home/scripts/check-i18n.mjs` (수정: percent-encoded 한글 은닉 문자열 탐지 게이트)
- `customer-home/scripts/harness.mjs` (수정: dist 부재 시 vite build & build-i18n-shells 선행 실행)
- `customer-home/scripts/export-static-snapshot.mjs` (수정: 더미 사업자 정보 제거)
- `customer-home/shared/staticSnapshot.json` (수정: 더미 정보 제거된 빈 골격 snapshot)
- `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx` (수정: decodeURIComponent 제거, data-testid 제거, role="status")
- `customer-home/client/src/components/home/1an/HousingSelectionScreen.test.tsx` (수정: role="status" 쿼리 및 koDict 연동)
- `customer-home/client/src/hooks/useHomeProducts.ts` (수정: DB 장애/빈값 시 initialCatalog 정적 제품군 폴백)
- `customer-home/client/src/locales/*.json` (수정: showroom.housing.degradedBanner 8개 언어 추가)
- `customer-home/server/mfa.router.test.ts` (수정: devUser openId 난수화로 Redis rate limit 누적 해소)
- `partners-recruiting/client/index.html` (수정: FAQPage ld+json 자리표시자 추가)
- `partners-recruiting/scripts/build-jsonld.mjs` (신규: faqFallback 기반 FAQPage ld+json 자동 주입)
- `partners-recruiting/package.json` (수정: prebuild 및 test에 build-jsonld.mjs 연동)
- `partners-recruiting/client/src/pages/Home.tsx` (수정: data-testid 제거, role="status", heroSlidesQuery degraded 포함)
- `partners-recruiting/client/src/pages/Home.test.tsx` (수정: data-testid 제거, anti-! 준수, 지갑 금액 regex 단언)
- `_prod_batches/FIX5-B/REPORT.md` (신규: 본 검증 보고서)

---

## 4. 완료 판정 및 거버넌스 준수
- 200줄 단일 책임 원칙: 수정 및 신설된 모든 파일 200줄 이하 엄격 준수
- Anti-! 룰: Non-null assertion 전면 금지 준수
- i18n 규격: 8개 로케일 사전 키 동기화 100% 완료
