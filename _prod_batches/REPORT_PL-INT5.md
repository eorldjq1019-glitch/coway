# REPORT PL-INT5

1. 수정 파일(owns 대조):
   - customer-home/scripts/admin-qa/scenarios/destructive-partnerApi.mjs (owns 포함, 186행 orderDate를 대상 월 cYearMonth 기준 `${cYearMonth}-01`로 변경)
   - _prod_batches/REPORT_PL-INT5.md (owns 포함, 생성)

2. verify 실제 출력 및 exit code (exit 0):
```
$ cd customer-home && node --check scripts/admin-qa/scenarios/destructive-partnerApi.mjs && npx vitest run scripts/admin-qa --testTimeout=20000

 RUN  v4.1.11 C:/tmp/plint5/customer-home

 Test Files  16 passed (16)
      Tests  157 passed (157)
   Start at  13:05:24
   Duration  6.80s (transform 2.29s, setup 533ms, import 3.18s, tests 8.28s, environment 2ms)
```

3. 처리하지 못한 항목: 없음
4. 범위 밖이라 안 고친 발견 사항: 없음
