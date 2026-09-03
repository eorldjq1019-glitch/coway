# M33a REPORT: check-artifacts 검증기에 absent · maxLines · minCount 추가

## 1. 개요 및 구현 내용
- `customer-home/scripts/check-artifacts.mjs` 검사기에 3개 검사 항목 신설:
  - `absent`: 지정된 파일이 존재하면 안 됨 (`[ABSENT] Must not exist: <path>`)
  - `maxLines`: 지정된 파일의 줄 수(끝 개행 제외)가 지정치 이하여야 함 (`[MAXLINES] <path> has N lines > M`)
  - `minCount`: 지정된 디렉터리 내 파일 개수(재귀 탐색, `node_modules`/히든 제외)가 지정치 이상이어야 함 (`[MINCOUNT] <dir> has N files < M`)
- 성공 메시지 문구 변경: `(files, grep, wired, absent, maxLines, minCount verified)`
- 자체 단위 테스트 `customer-home/scripts/check-artifacts.test.mjs`에 `absent`, `maxLines`, `minCount` 위반 및 전건 통과 케이스 4건 추가 (총 10건 테스트 전원 통과).

---

## 2. 검증 실행 결과

### (1) 단위 테스트 및 M33a/M28 검증 출력
```
> cmd.exe /c "node --test scripts/check-artifacts.test.mjs && node scripts/check-artifacts.mjs M33a && node scripts/check-artifacts.mjs M28"

✔ check-artifacts: 정상 케이스(files, grep, wired 모두 만족) PASS (11.6903ms)
✔ check-artifacts: files 누락 시 FAIL (5.6564ms)
✔ check-artifacts: grep 정규식 불일치 시 FAIL (6.6381ms)
✔ check-artifacts: wired 심볼 미사용(정의 파일 및 테스트 파일에만 존재) 시 FAIL (9.0287ms)
✔ check-artifacts: wired 객체 { symbol, trigger } 정상 통과 (8.3689ms)
✔ check-artifacts: wired 객체 { symbol, trigger } 트리거 부재 시 FAIL (11.5394ms)
✔ check-artifacts: absent 위반 시 FAIL (6.34ms)
✔ check-artifacts: maxLines 초과 시 FAIL (6.9215ms)
✔ check-artifacts: minCount 미달 시 FAIL (6.6546ms)
✔ check-artifacts: absent, maxLines, minCount 조건 모두 만족 시 PASS (7.7487ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 190.1801
✅ [check-artifacts] Batch M33a: PASS (files, grep, wired, absent, maxLines, minCount verified)
✅ [check-artifacts] Batch M28: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

---

## 3. M33e 전 기준선 (node scripts/check-artifacts.mjs M32 실행 출력 전문)
```
❌ [check-artifacts] Batch M32: FAIL with 8 error(s):
  - [ABSENT] Must not exist: customer-home/server/_core/llm.ts
  - [ABSENT] Must not exist: customer-home/server/_core/map.ts
  - [ABSENT] Must not exist: customer-home/server/_core/voiceTranscription.ts
  - [ABSENT] Must not exist: customer-home/client/src/components/home/HomeTourStage.tsx
  - [ABSENT] Must not exist: customer-home/client/src/components/DashboardLayout.tsx
  - [ABSENT] Must not exist: customer-home/client/src/components/DashboardLayoutSkeleton.tsx
  - [MAXLINES] customer-home/server/db/business.ts has 491 lines > 200
  - [MAXLINES] customer-home/server/db/admin.ts has 371 lines > 200
```
이 8건은 M33e 배치에서 6개 미사용 파일 삭제 및 2개 대형 db 모듈 분리를 통해 전건 해소됩니다.
