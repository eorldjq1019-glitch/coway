# REPORT PL-LP8B — 문의 시트 잠금 요일 안내·신청 시작 기록

## 1. 개요 및 변경 내역
- **작업 목적**: 새 홈 문의 시트(`InquirySheet.tsx`)에 관리자 "신청 잠금 요일(`applyLockedWeekdays`)" 안내 및 제출 버튼 비활성화 적용, 첫 입력 시 `form_started` 이벤트(path: "landing_sheet") 기록 연동.
- **수정/추가 파일**:
  - `partners-recruiting/client/src/components/landing/InquirySheet.tsx` (수정: 잠금 안내 컴포넌트 마운트, disabled 및 submit 방어, form_started 1회 기록)
  - `partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx` (신규: 잠금 안내 및 버튼 잠금, 미잠금 시 활성, form_started 1회 기록 vitest 테스트)

## 2. 바꾼 줄 및 구현 상세
- `InquirySheet.tsx` 라인 수: 183줄 (200줄 미만 준수)
- `ApplyDayLockNotice`, `isDayLocked` import 재사용 (`@/pages/ApplyDayLockNotice`)
- `trpc.public.track.useMutation()` 및 `track as trackEvent` 연동으로 첫 입력(`name`, `phone`, `time`, `via`, `consent`) 시 1회만 `landing_sheet` 경로로 `form_started` 및 `apply_start` 이벤트 발송.
- 잠금 상태(`isLocked`) 시 `ApplyDayLockNotice` 알림 노출, submit 버튼 disabled 처리 및 `handleSubmit` 즉시 return 방어.

## 3. 검증 결과 (verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build)
- 단일 vitest (`lp8b.sheetLock.test.tsx`, `lp2.inquiry.test.tsx`, `lpw.wiring.test.tsx`, `Apply.dayLock.test.tsx`): 4 passed (17 tests passed)
- `npm run check`: exit 0 (tsc --noEmit 0 Errors)
- `npm run harness`: exit 0 (11/11 게이트 전원 PASS)
- `npm test`: exit 0 (140 files passed / 684 tests passed)
- `npm run build`: exit 0 (vite build + esbuild bundle 0-error)

### Verify 실행 끝 부분 출력
```text
vite v7.3.6 building client environment for production...
transforming...
✓ 2556 modules transformed.
rendering chunks...
computing gzip size...
✓ built in 4.96s

  server-dist\index.js  80.2kb

Done in 23ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
