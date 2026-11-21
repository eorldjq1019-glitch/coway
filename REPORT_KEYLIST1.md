# REPORT_KEYLIST1

## 1. 수정 및 추가/삭제 파일 목록 (`owns` 대조)
- `PLAN.md` (추적 해제, `git rm --cached`)
- `REPORT.md` (삭제, `git rm`)
- `customer-home/server/llmProviders.ts` (신규)
- `customer-home/server/db/admin.systemConfig.ts` (수정)
- `customer-home/server/routers/llmOps.ts` (수정)
- `customer-home/server/routers/featureFlagsRouter.ts` (수정)
- `customer-home/client/src/components/admin/AdminApiKeyPanel.tsx` (수정)
- `customer-home/client/src/pages/AdminDeveloperSections.tsx` (수정)
- `customer-home/client/src/lib/customerRefetch.ts` (수정)
- `customer-home/server/llmOps.keyHeader.test.ts` (수정)
- `customer-home/server/auditCoverage.test.ts` (수정)
- `customer-home/server/featureFlags.test.ts` (수정)
- `customer-home/server/capacity/savingMode.test.ts` (수정)
- `customer-home/client/src/lib/customerRefetch.test.ts` (수정)
- `customer-home/client/src/pages/AdminDeveloperSections.test.tsx` (수정)
- `customer-home/client/src/components/admin/AdminApiKeyPanel.test.tsx` (신규)

## 2. 추가/수정한 시험 이름 목록
- `server/llmOps.keyHeader.test.ts`:
  - `testConnection 추가 공급자 6종: 주소와 Bearer 헤더`
  - `testConnection: 목록 밖 공급자는 BAD_REQUEST 이고 외부 호출 0`
  - `getApiKeysStatus: 9개 공급자, 이름 포함, 원문 키 미노출`
  - `deleteApiKey: 개발자는 지우고, 대표는 FORBIDDEN 이며 문서가 남는다`
- `server/auditCoverage.test.ts`:
  - `1. Verifies 5 key mutation procedures ...` (deleteApiKey 감사 로그 단언 추가)
- `server/featureFlags.test.ts`:
  - `publicFlags 응답에 savingMode 가 없다`
- `server/capacity/savingMode.test.ts`:
  - `featureFlagsRouter.publicFlags 응답에 savingMode 가 없다(사장님 11-21 공개 응답에서 제거)`
- `client/src/lib/customerRefetch.test.ts`:
  - `CUSTOMER_STALE_TIMES.FEATURE_FLAGS` 30초 검증
- `client/src/pages/AdminDeveloperSections.test.tsx`:
  - `기능 구역은 홈 영상 패널을 다시 그리지 않는다(외부 섹션 설정에만 둔다)`
- `client/src/components/admin/AdminApiKeyPanel.test.tsx`:
  - `저장된 키가 없으면 입력 줄 1개, 추가를 누르면 2개`
  - `저장된 키는 가려진 값과 연결 확인·삭제만 보이고, 새 줄 회사 목록에서 빠진다`
  - `회사를 안 고르고 저장하면 안내가 나오고 저장 호출 0`
  - `키를 안 넣고 저장하면 안내가 나오고 저장 호출 0`
  - `회사와 키를 넣고 저장하면 llm.<id> 로 비밀 저장한다`
  - `삭제는 확인창에서 예일 때만 호출한다`

## 3. verify 실행 결과 (exit code 0)
```
 RUN  v4.1.11 A:/lanes/coway-keys1/customer-home


 Test Files  14 passed (14)
      Tests  95 passed (95)
   Start at  16:34:17
   Duration  3.98s (transform 7.48s, setup 531ms, import 20.80s, tests 8.31s, environment 4.69s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
(`npx tsc --noEmit` exit code 0)
