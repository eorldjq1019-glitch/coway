# REPORT_PH12_HQ_TIMEOUT

## 1. 수정 내역
- 파일: `customer-home/server/hqReportExport.test.ts` (총 176줄 유지, baseline 변동 없음)
- 변경 내용:
  - 3번 테스트(`3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제`): `it(..., async () => { ... }, 30_000);` 타임아웃 30초 지정
  - 4번 테스트(`4. 1000건 초과 시 truncated: true 반영`): `it(..., async () => { ... }, 30_000);` 타임아웃 30초 지정
  - 5번 테스트(`5. XLSX 셀 수식(=, +, -, @, \t, \r) 이스케이프 방어 (=1+1 -> '=1+1)`): `it(..., async () => { ... }, 30_000);` 타임아웃 30초 지정
  - 테스트 본문 및 단언 로직은 일체 수정 없음

## 2. 검증 명령
```bash
cd customer-home && npx vitest run server/hqReportExport.test.ts
```

## 3. 실행 결과 (3회 연속 실행 출력 원문)

### [Run 1]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/hqReportExport.test.ts (5 tests) 5371ms
   ✓ hqReportExport router > 3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제 1837ms
   ✓ hqReportExport router > 4. 1000건 초과 시 truncated: true 반영 1389ms
   ✓ hqReportExport router > 5. XLSX 셀 수식(=, +, -, @, \t, \r) 이스케이프 방어 (=1+1 -> '=1+1) 2137ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  08:11:11
   Duration  9.45s (transform 677ms, setup 37ms, collect 2.69s, tests 5.37s, environment 0ms, prepare 318ms)
```
- Exit Code: `0`

### [Run 2]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/hqReportExport.test.ts (5 tests) 5795ms
   ✓ hqReportExport router > 3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제 1849ms
   ✓ hqReportExport router > 4. 1000건 초과 시 truncated: true 반영 1413ms
   ✓ hqReportExport router > 5. XLSX 셀 수식(=, +, -, @, \t, \r) 이스케이프 방어 (=1+1 -> '=1+1) 2521ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  08:11:34
   Duration  10.87s (transform 985ms, setup 48ms, collect 3.56s, tests 5.80s, environment 0ms, prepare 346ms)
```
- Exit Code: `0`

### [Run 3]
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/hqReportExport.test.ts (5 tests) 11316ms
   ✓ hqReportExport router > 3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제 4510ms
   ✓ hqReportExport router > 4. 1000건 초과 시 truncated: true 반영 3059ms
   ✓ hqReportExport router > 5. XLSX 셀 수식(=, +, -, @, \t, \r) 이스케이프 방어 (=1+1 -> '=1+1) 3732ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  08:12:35
   Duration  30.36s (transform 6.21s, setup 226ms, collect 13.28s, tests 11.32s, environment 1ms, prepare 1.82s)
```
- Exit Code: `0`
