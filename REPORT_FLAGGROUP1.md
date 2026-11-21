# REPORT_FLAGGROUP1

## 바뀐 파일
- `customer-home/client/src/lib/featureFlagGroups.ts` (신규)
- `customer-home/client/src/lib/featureFlagGroups.test.ts` (신규)
- `customer-home/client/src/components/admin/DevFeatureCard.tsx` (신규)
- `customer-home/client/src/pages/AdminDeveloperConsole.tsx` (수정)
- `customer-home/client/src/pages/AdminDeveloperConsole.css` (수정)
- `REPORT_FLAGGROUP1.md` (신규)

## `AdminDeveloperConsole.tsx` 최종 줄 수
- 158줄 (200줄 이하)

## 새 시험 5개 이름 (`featureFlagGroups.test.ts`)
1. `keeps fixed category order and preserves input order within each group`
2. `orders all five known categories consistently`
3. `places unknown categories after known ones sorted alphabetically`
4. `places null, empty, or missing category into OTHER at the end with label 기타`
5. `returns empty array for empty input and preserves total item count`

## verify 마지막 줄
- `✅ [check-css-classes] PASS (위반 8건 기준선 일치)` (exit 0)
