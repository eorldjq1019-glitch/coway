# REPORT_TRK1_TRACKCODE

## 1. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/server/partnersSchemas.ts` (수정: trackingEventSchema 내 referralCode 정규화 1줄 변경)
- `partners-recruiting/server/partnersSchemas.tracking.test.ts` (신규 생성: 55줄, 5개 테스트 케이스)
- `REPORT_TRK1_TRACKCODE.md` (신규 생성)

## 2. 파일 줄 수 (wc -l) 및 BOM 검증
```text
partners-recruiting/server/partnersSchemas.ts: 127 lines (hasBOM: false)
partners-recruiting/server/partnersSchemas.tracking.test.ts: 55 lines (hasBOM: false)
```

## 3. git diff --stat (대상 파일)
```text
partners-recruiting/server/partnersSchemas.ts | 2 +-
1 file changed, 1 insertion(+), 1 deletion(-)
```

### 상세 diff
```diff
diff --git a/partners-recruiting/server/partnersSchemas.ts b/partners-recruiting/server/partnersSchemas.ts
index 510b041..9450489 100644
--- a/partners-recruiting/server/partnersSchemas.ts
+++ b/partners-recruiting/server/partnersSchemas.ts
@@ -27,7 +27,7 @@ export const trackingEventSchema = z.object({
   eventType: z.enum(["page_view", "cta_click", "form_started", "form_submitted", "kakao_click", "referral_visit", "share_click"]).transform((val) => val as TrackingEventType),
   path: z.string().trim().max(255),
   visitorId: z.string().trim().min(8).max(80),
-  referralCode: z.string().trim().max(32).optional(),
+  referralCode: z.string().trim().max(32).optional().transform((v) => (v && /^[A-Za-z0-9_-]{3,32}$/.test(v) ? v.toUpperCase() : undefined)),
   utmSource: z.string().trim().max(120).optional(),
   utmMedium: z.string().trim().max(120).optional(),
   utmCampaign: z.string().trim().max(120).optional(),
```

## 4. verify 실행 결과 (1회 포그라운드 실행)
- 명령: `cd partners-recruiting && npx tsc --noEmit && npx vitest run server/partnersSchemas.test.ts server/partnersSchemas.tracking.test.ts`
- Exit Code: `0`
- 출력:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/partnersSchemas.tracking.test.ts (5 tests) 8ms
 ✓ server/partnersSchemas.test.ts (6 tests) 8ms

 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  23:19:21
   Duration  724ms (transform 66ms, setup 35ms, collect 270ms, tests 16ms, environment 0ms, prepare 420ms)
```

## 5. 미수행 및 범위 밖 항목
- 기존 `partnersSchemas.test.ts`는 수정하지 않음 (읽기 전용 유지).
- `consultationInputSchema`, `campaignInputSchema` 내 `referralCode` 2줄은 일체 수정하지 않음.
- 커밋/푸시/세컨드브레인 접근 없음.
