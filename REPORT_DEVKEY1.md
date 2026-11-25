# REPORT_DEVKEY1

## 1. 수정·추가 파일 (owns 대조)
- `customer-home/client/src/lib/blockDevtoolsKeys.ts` (신규)
- `customer-home/client/src/lib/blockDevtoolsKeys.test.ts` (신규)
- `customer-home/client/src/lib/blockDevtoolsKeys.wiring.test.ts` (신규)
- `customer-home/client/src/main.tsx` (수정)
- `customer-home/client/src/admin-main.tsx` (수정)
- `partners-recruiting/client/src/lib/blockDevtoolsKeys.ts` (신규)
- `partners-recruiting/client/src/lib/blockDevtoolsKeys.test.ts` (신규)
- `partners-recruiting/client/src/lib/blockDevtoolsKeys.wiring.test.ts` (신규)
- `partners-recruiting/client/src/main.tsx` (수정)

## 2. verify 실행 결과 (exit code 0)
```text
 RUN  v4.1.11 A:/lanes/coway-pdtrend1/partners-recruiting


 Test Files  2 passed (2)
      Tests  17 passed (17)
   Start at  06:06:37
   Duration  1.33s (transform 319ms, setup 238ms, import 323ms, tests 13ms, environment 0ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
(`customer-home` 3 files / 23 tests passed + `tsc --noEmit` exit 0, `partners-recruiting` 2 files / 17 tests passed + `tsc --noEmit` exit 0)

## 3. 못 한 항목
- 없음

## 4. 범위 밖 발견 사항
- 없음

## 2차

- 수정: `customer-home/client/src/lib/blockDevtoolsKeys.ts`, `partners-recruiting/client/src/lib/blockDevtoolsKeys.ts` (`!e.altKey` 추가)
- 시험: `customer-home/client/src/lib/blockDevtoolsKeys.test.ts`, `partners-recruiting/client/src/lib/blockDevtoolsKeys.test.ts` (`Ctrl+Alt+Shift+C AltGr 대문자` 추가)
- verify: exit code 0

```
 RUN  v4.1.11 A:/lanes/coway-pdtrend1/partners-recruiting


 Test Files  2 passed (2)
      Tests  18 passed (18)
   Start at  06:18:46
   Duration  225ms (transform 71ms, setup 52ms, import 54ms, tests 8ms, environment 0ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
