# REPORT — PL-UI1B 관리자 개편 후속(글꼴 이름·대비·상단 바 글라스 시험·llms.txt)

- **일자**: 2026-10-31
- **계약**: `PL-UI1B`
- **결과**: 완료 (모든 게이트 통과, 신규 대비 위반 0건, 단독 시험 PASS)

---

## 1. 수정 파일 목록 (owns 대조)

| 파일 경로 | 작업 내용 |
|---|---|
| `customer-home/client/src/components/admin/AdminNavAccordion.css` | `"Pretendard Variable"` -> `'Pretendard'` 교체 (line 23, 61, 121) |
| `customer-home/client/src/pages/AdminShell.css` | `"Pretendard Variable"` -> `'Pretendard'` 교체 (line 5) 및 `.admin-shell-topbar` backdrop-filter 보강 |
| `customer-home/client/src/pages/AdminDeveloperConsole.css` | `.card-status-badge.locked` 하드코딩 색상 -> `var(--admin-danger-text, #dc2626)` 적용 |
| `customer-home/client/src/pages/AdminOperationsMonitor.css` | `.admin-tag-usage-list em` 텍스트 색상 `var(--admin-on-accent)` 지정 |
| `customer-home/client/src/pages/AdminPartnerCampaigns.css` | `.campaign-list button` 하드코딩 fallback 제거 및 토큰 정규화 (`var(--admin-accent-text)`, `var(--admin-bg)`) |
| `customer-home/client/src/pages/AdminPartnerStyles.css` | `.experience-state` 내부 하드코딩 fallback 제거 및 토큰화 (`var(--admin-card)`, `var(--admin-text-muted)`) |
| `customer-home/client/src/pages/AdminProductCatalog.css` | `.product-ai-bg-toggle` 하드코딩 갈색 `#7b6557` -> `var(--admin-text-muted)` 적용 |
| `customer-home/client/src/pages/AdminReferralPerformance.css` | `.performance-metric-card small`, `.referral-state.off`, `.performance-usage-item strong/time` 등 하드코딩 fallback 제거 및 토큰화 |
| `customer-home/client/src/pages/AdminUserApproval.css` | `.admin-approval-hero p`, `.admin-empty-state` 등 하드코딩 fallback 제거 및 토큰화 |
| `customer-home/client/src/components/admin/AdminManualLeadModal.css` | `.admin-manual-lead-header`, `.admin-manual-lead-footer` 하드코딩 `#faf8f5` -> `var(--admin-card)` 적용 |
| `customer-home/client/src/pages/AdminShell.topbar.test.ts` | "rgba 금지" 단언 -> "알파 >= 0.86 + backdrop-filter 존재" 단언으로 변경 |
| `customer-home/client/public/llms.txt` | 1행 제목 및 13행 개요 문장의 "코웨이 공식대리점" -> "장팀장렌탈" 교체 |

---

## 2. 게이트 및 검증 명령 실제 출력 원문

### ① check-fonts (글꼴 검사)
```
$ node scripts/check-fonts.mjs
✅ PASS: [check-fonts] CSS 54개 / @font-face 8개 / 파일 8개 / 라이선스 3개 — 전부 실존
[신선도] 빌드물 없음 — 소스만 검사
```
- **Exit Code**: `0`

### ② check-admin-contrast (관리자 색 대비 검사)
```
$ node scripts/check-admin-contrast.mjs
[check-admin-contrast] 스캔 완료: CSS 42개 파일, TSX 351개 파일
[check-admin-contrast] 총 위반 4건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1666건)
✅ [check-admin-contrast] PASS: 관리자 색 대비 검사를 통과했습니다.
```
- **Exit Code**: `0` (신규 위반 15건 -> 0건 완전 해소)

### ④ check-store-forbidden-words (금지어 검사)
```
$ node scripts/check-store-forbidden-words.mjs
✅ [check-store-forbidden-words] PASS (81개 파일 검사 완료, 금지어 0건)
```
- **Exit Code**: `0`

### ⑤ 단독 vitest (상단 바 및 토큰 시험)
```
$ npx vitest run client/src/pages/AdminShell.topbar.test.ts client/src/pages/ui1.glassTheme.test.ts client/src/pages/adminTokens.test.ts --testTimeout=20000

 Test Files  3 passed (3)
      Tests  9 passed (9)
   Start at  03:49:45
   Duration  344ms (transform 322ms, setup 110ms, import 60ms, tests 309ms, environment 0ms)
```
- **Exit Code**: `0`

---

## 3. 바꾼 규칙 및 색상 목록

1. `AdminDeveloperConsole.css`:
   - `.card-status-badge.locked`: `color: #dc2626;` -> `color: var(--admin-danger-text, #dc2626);`
2. `AdminOperationsMonitor.css`:
   - `.admin-tag-usage-list em`: `color: var(--admin-on-accent);` 추가
3. `AdminPartnerCampaigns.css`:
   - `.campaign-list button`: `color: var(--admin-accent-text, #1493c5);` -> `color: var(--admin-accent-text);`, `background: var(--admin-bg, #f0fbff);` -> `background: var(--admin-bg);`, `border-color` 토큰화
4. `AdminPartnerStyles.css`:
   - `.experience-state`: `background: var(--admin-card); border: 1px dashed var(--admin-card-border); color: var(--admin-text-main);`
   - `.experience-state p`: `color: var(--admin-text-muted);`
5. `AdminProductCatalog.css`:
   - `.product-ai-bg-toggle`: `color: #7b6557;` -> `color: var(--admin-text-muted);`
6. `AdminReferralPerformance.css`:
   - `.performance-metric-card small`: `color: var(--admin-text-muted);`
   - `.referral-state.off`: `background: var(--admin-bg); color: var(--admin-text-muted);`
   - `.performance-usage-item strong`: `color: var(--admin-accent-text);`
   - `.performance-usage-item time`: `color: var(--admin-text-muted);`
7. `AdminUserApproval.css`:
   - `.admin-approval-hero p`: `color: var(--admin-text-muted);`
   - `.admin-empty-state`: `background: var(--admin-card); color: var(--admin-text-muted);`
8. `AdminManualLeadModal.css`:
   - `.admin-manual-lead-header`: `background: var(--admin-card); border-bottom: 1px solid var(--admin-card-border);`
   - `.admin-manual-lead-footer`: `background: var(--admin-card); border-top: 1px solid var(--admin-card-border);`
9. `AdminShell.topbar.test.ts`:
   - `.not.toContain("rgba(")` -> `expect(darkAlpha).toBeGreaterThanOrEqual(0.86)` 및 `expect(darkBlock).toContain("backdrop-filter")` (라이트/다크 양쪽 모두 단언 유지 및 강화)
10. `llms.txt`:
   - 1행: `# 장팀장렌탈 온라인 쇼룸 & AI 에이전트 접수 규격`
   - 13행: `장팀장렌탈의 코웨이 렌탈 제품(정수기, 공기청정기, 비데, 매트리스, 안마의자 등) 카탈로그 정보 및 AI 에이전트 기반 제품 조회·견적·상담 대리 접수 API를 제공합니다.`
