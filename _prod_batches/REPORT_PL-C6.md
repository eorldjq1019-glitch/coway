# PL-C6 보고서: 홈 자주 묻는 질문(FAQ) 섹션 추가

## 1. 수정한 파일 목록 (`owns` 범위 대조)

| 파일 경로 | owns 포함 여부 | 변경 유형 | 라인 수 (200줄 룰) |
|---|---|---|---|
| `customer-home/client/src/store/storeFaq.ts` | ✅ owns 포함 | 신규 생성 | 44줄 (PASS) |
| `customer-home/client/src/store/sections/HomeFaqSection.tsx` | ✅ owns 포함 | 신규 생성 | 40줄 (PASS) |
| `customer-home/client/src/store/sections/HomeFaqSection.test.tsx` | ✅ owns 포함 | 신규 생성 | 80줄 (PASS) |
| `customer-home/client/src/store/StoreHomeContent.tsx` | ✅ owns 포함 | 수정 | 147줄 (PASS) |
| `_prod_batches/REPORT_PL-C6.md` | ✅ owns 포함 | 신규 생성 | 본 보고서 |

> **owns 외 수정 파일**: 0건 (엄격 준수)

---

## 2. 검증 명령의 실제 실행 결과와 exit code

> **규칙 준수**: 사용자 명령(QA 레인 포트 충돌 방지)에 따라 전체 하네스 대신 `tsc` 및 신규/영향 시험 파일 `vitest`를 실행하여 완료를 검증했습니다.

### (1) TypeScript 컴파일 검사 (`npx tsc --noEmit -p .`)
- **실행 명령**: `cd customer-home && npx tsc --noEmit -p .`
- **종료 코드 (Exit Code)**: `0` (에러 0건)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```

### (2) 신규 단위 테스트 (`HomeFaqSection.test.tsx`)
- **실행 명령**: `cd customer-home && npx vitest run client/src/store/sections/HomeFaqSection.test.tsx --testTimeout=20000`
- **종료 코드 (Exit Code)**: `0` (3/3 PASS)

```text
 RUN  v4.1.11 C:/tmp/plc6/customer-home

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  13:02:33
   Duration  1.37s (transform 131ms, setup 41ms, import 161ms, tests 206ms, environment 788ms)
```

### (3) 영향 받는 기존 테스트 확인
- `client/src/store/StoreHomeContent.layout.test.tsx`, `client/src/store/StoreHomeContent.published.test.tsx`: 7 passed (7)
- `client/src/components/admin/home-editor/HomeEditor.test.tsx`: 9 passed (9)

---

## 3. 처리하지 못한 항목

- **없음**: PLAN.md의 모든 명세(1. storeFaq.ts 상수 정의, 2. HomeFaqSection.tsx 구현, 3. StoreHomeContent.tsx 상담 영역 바로 앞 배치, 4. HomeFaqSection.test.tsx 단위 테스트 3건 작성)를 완료했습니다.

---

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)

- **없음**: `owns` 외 범위의 파일 수정 없이 요구사항만을 정확히 외과적으로 반영하였습니다.
