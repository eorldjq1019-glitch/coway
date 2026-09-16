# REPORT_COWAY_LEFTOVER_B2.md

## 1. 개요 및 작업 요약
- **목적**: B Leaf 잔여물 2차 정정 (sol 재검수 반려 P1 3건 + P2 1건 + 하네스 정적 게이트 1건 완결)
- **작업 내용**:
  1. **헬퍼 이동 (게이트 통과)**: `server/routers/adminMergeGuard.ts` 및 테스트를 `server/_core/` 로 이동하고 구 파일 삭제. `routers/admin.ts` import 경로 조정. `scripts/harness/01-static-guard.mjs`의 "tRPC 라우터 100% 바인딩" 게이트 PASS 복구.
  2. **병합 가드 규칙 보강**:
     - `keepRank === callerRank && keepUser.openId !== caller.openId` -> FORBIDDEN "동급 타인 계정으로는 병합할 수 없습니다."
     - `callerRole !== "super_admin" && !caller.branchId` -> FORBIDDEN "소속 지점이 없는 계정은 병합할 수 없습니다."
     - 10개 단위 테스트 전건 통과.
  3. **문서 ID(`doc.id`) 우회 차단**:
     - `SystemConfiguration` 타입에 `id?: string` 추가.
     - `listPublicSystemConfigs`: `!(item.isSecret === 1 || isServerSecretKey(item.id) || isServerSecretKey(item.key))` 적용.
     - `systemConfigsRouter.list`: `cfg.isSecret === 1 || isServerSecretKey(cfg.key) || isServerSecretKey(cfg.id ?? "")` 적용.
     - 문서 id `llm.gemini` + `key: site_title` 우회 시 마스킹 및 응답 내 secret 0건 검증.
  4. **오탐 완화 (`isServerSecretKey`)**:
     - 우선순위: ① `inputIsSecret === 1` -> ② `k.startsWith("llm.")` -> ③ 비-시크릿 접미사(`_label`, `_title`, `_name`, `_desc`, `_description`, `_url`, `_enabled`, `_count`, `_limit`, `_days`) -> false -> ④ 부분문자열 매칭 -> true -> ⑤ false.
     - 8종 키 판정 및 복합 우선순위 검증 완료.

---

## 2. owns 수정 파일 목록 대조
계약된 owns 목록 내 파일만 수정/생성/삭제되었습니다.
- [x] `server/routers/adminMergeGuard.ts` (삭제 - 0건 확인)
- [x] `server/routers/adminMergeGuard.test.ts` (삭제 - 0건 확인)
- [x] `server/_core/adminMergeGuard.ts` (신규 생성)
- [x] `server/_core/adminMergeGuard.test.ts` (신규 생성)
- [x] `server/routers/admin.ts` (수정: import 경로 변경)
- [x] `server/db/admin.systemConfig.ts` (수정: 타입, isServerSecretKey 우선순위, listPublicSystemConfigs)
- [x] `server/routers/systemConfigs.ts` (수정: list 프로시저 doc.id 검증)
- [x] `server/routers/systemConfig.test.ts` (수정: 오탐 완화 및 doc.id 우회 차단 단언 추가)
- [x] `server/routers/systemConfigs.test.ts` (수정: listAllSystemConfigs 목 id 보강 및 doc.id bypass 단언)
- [x] `server/routers/admin.test.ts` (수정: presidentUser 픽스처 branchId 보강)
- [x] `PROGRESS_B2.md` (신규 생성)
- [x] `REPORT_COWAY_LEFTOVER_B2.md` (신규 생성)

---

## 3. 200줄 원칙 검증 (`wc -l`)
```
  192 server/routers/admin.ts
   85 server/db/admin.systemConfig.ts
  193 server/routers/systemConfigs.ts
  470 total
```
-> 3개 프로덕션 파일 모두 200줄 이하 엄격 준수.

---

## 4. 검증 게이트 실행 결과

### (1) TypeScript 컴파일
- 명령어: `npx tsc --noEmit -p .`
- 결과: **Exit 0 (0 errors)**

### (2) tRPC 라우터 바인딩 검증
- 명령어: `node -e "import('./scripts/harness/01-static-guard.mjs').then(m=>m.runStaticGuard(process.cwd())).then(r=>console.log(r.gates.find(g=>g.name.includes('바인딩'))))"`
- 결과:
```json
{ "name": "tRPC 라우터 100% 바인딩", "pass": true }
```

### (3) 타겟 테스트 스위트 (9개 파일)
- 명령어: `npx vitest run server/_core/adminMergeGuard.test.ts server/routers/admin.test.ts server/routers/systemConfig.test.ts server/routers/systemConfigs.test.ts server/moduleSurface.test.ts server/admin.approval.test.ts server/rbac.tier.test.ts server/idor.test.ts server/auth.logout.test.ts`
- 결과:
```
 Test Files  9 passed (9)
      Tests  77 passed (77)
   Start at  07:32:39
   Duration  4.19s (transform 2.33s, setup 122ms, collect 21.56s, tests 129ms, environment 2ms, prepare 1.94s)
```

### (4) 하네스 검증 게이트 (전체 35개)
- 명령어: `npm run harness`
- 결과: **35 / 35 PASS (100%)**
```
------------------------------------------------------------
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 71.72초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 미완료 항목 및 발견 사항
- 처리하지 못한 항목: **0건** (PLAN.md의 4대 항목 전건 완결)
- 범위 밖이라 안 고친 사항: **없음**
- Git 커밋/푸시: PLAN.md 지침(`커밋 금지`, `push 금지`, `git log --oneline -1 = 8e6f1da`) 준수하여 커밋 및 원격 push를 실행하지 않음.
