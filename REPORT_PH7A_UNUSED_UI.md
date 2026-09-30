# REPORT_PH7A_UNUSED_UI

## 1. 삭제 전 참조 증거 수집 결과

1433개 파일(ts, tsx, mjs, js, json, css; node_modules/dist/.git 제외) 대상 검색 결과:

- `customer-home/client/src/components/ui/sidebar.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `customer-home/client/src/components/ui/menubar.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `customer-home/client/src/components/ui/context-menu.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `customer-home/client/src/components/ui/field.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `customer-home/client/src/components/ui/dropdown-menu.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `customer-home/scripts/build-t2.mjs`
  - `customer-home/.handoff-snapshot.json`
- `partners-recruiting/client/src/components/ui/sidebar.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/menubar.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/context-menu.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/field.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/dropdown-menu.tsx`
  - `customer-home/.handoff-snapshot.json`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/chart.tsx`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/carousel.tsx`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
- `partners-recruiting/client/src/components/ui/calendar.tsx`
  - `customer-home/scripts/harness/line-limit-baseline.json`
  - `partners-recruiting/.handoff-snapshot.json`
  - `partners-recruiting/scripts/harness/line-limit-baseline.json`
  - (참고: `customer-home/server/calendarFeed.test.ts` 내 `text/calendar` 는 iCalendar MIME 타입 리터럴로 UI 컴포넌트와 무관)

14개 파일 모두 `line-limit-baseline.json` 및 `.handoff-snapshot.json` 외 프로덕션/테스트 코드 참조 0건 확인 완료.

## 2. 삭제 실행 목록 (git rm -- <path>)

- `customer-home/client/src/components/ui/sidebar.tsx`
- `customer-home/client/src/components/ui/menubar.tsx`
- `customer-home/client/src/components/ui/context-menu.tsx`
- `customer-home/client/src/components/ui/field.tsx`
- `customer-home/client/src/components/ui/dropdown-menu.tsx`
- `customer-home/scripts/build-t2.mjs`
- `partners-recruiting/client/src/components/ui/sidebar.tsx`
- `partners-recruiting/client/src/components/ui/menubar.tsx`
- `partners-recruiting/client/src/components/ui/context-menu.tsx`
- `partners-recruiting/client/src/components/ui/field.tsx`
- `partners-recruiting/client/src/components/ui/dropdown-menu.tsx`
- `partners-recruiting/client/src/components/ui/chart.tsx`
- `partners-recruiting/client/src/components/ui/carousel.tsx`
- `partners-recruiting/client/src/components/ui/calendar.tsx`

(`ui/dialog.tsx` 및 기타 파일 일체 미삭제 유지)

## 3. partners-recruiting/scripts/harness/line-limit-baseline.json 갱신

- 200줄 초과 파일 실측 결과 (client/src, server): 총 2개
  - `client/src/components/ui/dialog.tsx`: 209줄
  - `client/src/pages/Home.tsx`: 407줄
- `maxOver200Files`: 10 -> 2
- `pages/Home.tsx` lines: 417 -> 407
- 삭제된 8개 파일 항목 제거 완료

## 4. customer-home/scripts/harness/line-limit-baseline.json 갱신

- 삭제된 5개 (`sidebar`, `menubar`, `context-menu`, `field`, `dropdown-menu`) 항목 제거
- 이미 존재하지 않던 stale 3개 (`calendar`, `carousel`, `chart`) 항목 제거
- 나머지 항목 보존 및 BOM 없음 확인

## 5. 검증 (verify)

명령:
`cd partners-recruiting && npx tsc --noEmit && cd ../customer-home && npx tsc --noEmit`
(Windows 실행: `cmd.exe /c "cd partners-recruiting && npx tsc --noEmit && cd ../customer-home && npx tsc --noEmit"`)

출력:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
Exit code: 0 (TypeScript compile error 0건)

## 6. git status --short (이번 작업 변경 파일)

```
D  customer-home/client/src/components/ui/context-menu.tsx
D  customer-home/client/src/components/ui/dropdown-menu.tsx
D  customer-home/client/src/components/ui/field.tsx
D  customer-home/client/src/components/ui/menubar.tsx
D  customer-home/client/src/components/ui/sidebar.tsx
D  customer-home/scripts/build-t2.mjs
 M customer-home/scripts/harness/line-limit-baseline.json
D  partners-recruiting/client/src/components/ui/calendar.tsx
D  partners-recruiting/client/src/components/ui/carousel.tsx
D  partners-recruiting/client/src/components/ui/chart.tsx
D  partners-recruiting/client/src/components/ui/context-menu.tsx
D  partners-recruiting/client/src/components/ui/dropdown-menu.tsx
D  partners-recruiting/client/src/components/ui/field.tsx
D  partners-recruiting/client/src/components/ui/menubar.tsx
D  partners-recruiting/client/src/components/ui/sidebar.tsx
 M partners-recruiting/scripts/harness/line-limit-baseline.json
?? REPORT_PH7A_UNUSED_UI.md
```

## 7. 미수행 항목

- 없음 (0건)

## 8. 범위 밖 발견 사항

- 없음
