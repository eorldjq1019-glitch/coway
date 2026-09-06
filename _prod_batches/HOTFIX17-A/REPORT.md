# HOTFIX17-A 검증 보고서: 리드 무결성·개인정보 차단 3건

## 1. 개요
- **배치 ID**: `HOTFIX17-A`
- **목적**: 
  1. 중복 상담 신청 시 기존 리드의 portalToken/confirmationToken 반환 차단 (전화번호만으로 타인 상담 포털 접근 취약점 원천 방어)
  2. 중복 재신청 시 기존 leadStage(installed, consulting 등) 보존 및 reopenedAt, reopenCount 갱신 (무조건 new 초기화 방지)
  3. 예약 희망일 전송 시 KST 변환 유틸(toKstDateString) 적용으로 날짜 역전 방지 및 kstGuard 검사 client/src 확대 (래칫 적용)

---

## 2. 3대 수정 사항 및 원문 출력 (Raw Outputs)

### ① 중복 상담 신청 응답 JSON 원문 (토큰 완전 배제)
중복 신청 시 `isDuplicate: true`, `docId`만 반환하며 `portalToken`, `confirmationToken`, `/my-consultation/`이 응답 JSON에 전혀 포함되지 않음을 단언 검증:

```json
{"id":"consult-existing-001","isDuplicate":true}
```

- `portalToken` 검출 건수: 0건
- `confirmationToken` 검출 건수: 0건
- `/my-consultation/` 검출 건수: 0건

### ② 안내 문자 재발송 4회차 429 에러 원문 (레이트리밋 3회/일 초과)
기존 SMS 발송 로직 재사용 및 3회 초과 시 429 TOO_MANY_REQUESTS 차단 검증:

```text
=== RAW 429 ERROR OUTPUT ===
code: TOO_MANY_REQUESTS
message: 문자 재발송 한도(1일 3회)를 초과했습니다.
============================
```

### ③ client/src 내 KST 비준수 잔여 목록 (총 14건, scripts/harness/baseline.json 등록 완료)
`BookingDialog.tsx`의 2건 위반(min, value)을 `toKstDateString`으로 완벽히 교체 후 잔여 14건 원문:

```json
[
  {
    "file": "components/admin/AdminProductPromotionsTab.tsx",
    "line": 24,
    "content": "from: now.toISOString().slice(0, 10),"
  },
  {
    "file": "components/admin/AdminProductPromotionsTab.tsx",
    "line": 25,
    "content": "to: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),"
  },
  {
    "file": "components/admin/AgentPerformanceTable.tsx",
    "line": 54,
    "content": "link.setAttribute(\"download\", `coway_agent_performance_${new Date().toISOString().slice(0, 10)}.csv`);"
  },
  {
    "file": "components/admin/CallbackScheduler.tsx",
    "line": 19,
    "content": "const defaultDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);"
  },
  {
    "file": "components/admin/CallbackScheduler.tsx",
    "line": 109,
    "content": "min={new Date().toISOString().slice(0, 10)}"
  },
  {
    "file": "components/admin/pricing/AdminPriceTableBulk.tsx",
    "line": 28,
    "content": "a.download = `coway_pricing_tables_${new Date().toISOString().slice(0, 10)}.csv`;"
  },
  {
    "file": "components/admin/pricing/AdminPricingHistory.tsx",
    "line": 36,
    "content": "a.download = `coway_${title}_history_${new Date().toISOString().slice(0, 10)}.csv`;"
  },
  {
    "file": "components/admin/pricing/AdminSpecialCodeStats.tsx",
    "line": 40,
    "content": "a.download = `coway_special_code_stats_${new Date().toISOString().slice(0, 10)}.csv`;"
  },
  {
    "file": "components/home/EstimateReceiptWidget.tsx",
    "line": 44,
    "content": "a.download = `coway_estimate_${new Date().toISOString().slice(0, 10)}.png`;"
  },
  {
    "file": "lib/contactGuard.ts",
    "line": 62,
    "content": "const currentMinutes = now.getHours() * 60 + now.getMinutes();"
  },
  {
    "file": "pages/AdminAuditLogs.tsx",
    "line": 78,
    "content": "a.download = `coway-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;"
  },
  {
    "file": "pages/adminPartner/campaignUtils.ts",
    "line": 13,
    "content": "anchor.download = `coway-partners-${new Date().toISOString().slice(0, 10)}.csv`;"
  },
  {
    "file": "pages/AdminPartnerContent.tsx",
    "line": 34,
    "content": "consentDate: item.consentRecordedAt ? new Date(item.consentRecordedAt).toISOString().slice(0, 10) : \"\","
  },
  {
    "file": "pages/PartnerPortal.tsx",
    "line": 119,
    "content": "? lead.createdAt.toISOString().slice(0, 10)"
  }
]
```

---

## 3. 다국어(i18n) 8개 언어 동기화 완료
- `ko.json`, `en.json`, `ja.json`, `zh.json`, `vi.json`, `th.json`, `ms.json`, `id.json`
- `dialog.sent.duplicateTitle`, `dialog.sent.duplicateDesc`, `dialog.sent.resendSms`, `dialog.sent.resendingSms`, `dialog.sent.resendSuccess`, `dialog.sent.resendLimit` 6개 키 실번역 완료.
- `scripts/check-i18n.mjs` 검사: 누락 0건, 미번역 0건 PASS.

---

## 4. 검증 파이프라인 전건 통과 (Exit Code 0)
1. `node scripts/check-artifacts.mjs HOTFIX17-A`: PASS (exit 0)
2. `npx vitest run server/`: 106 test files passed, 436 tests passed (exit 0)
3. `npx vitest run client/src/components/home/ConsultSentView.test.tsx`: 2 tests passed (exit 0)
4. `npm run build`: Vite 및 esbuild 번들링 성공 (exit 0)
5. `npm run harness`: 24개 검증 게이트 100% 통과 (exit 0)

