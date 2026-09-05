# HOTFIX7 작업 보고서: 파트너스 패키지 매니저 npm 단일화

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **`pnpm-lock.yaml` 및 `packageManager` 필드 제거**:
   - `partners-recruiting/pnpm-lock.yaml` 삭제 및 `package.json`의 `packageManager` 필드 제거.
   - `package.json` 내 peer dependency 충돌(`@builder.io/vite-plugin-jsx-loc`의 `vite` peer 요구사항)을 root `overrides`로 명시해 npm 단일 체계 완성.
   - `package-lock.json`을 `npm install --package-lock-only`로 갱신하여 `npm ci --ignore-scripts --dry-run` 정상 통과(exit code 0).
2. **`server/vercelConfig.test.ts` 회귀 방지 테스트 추가**:
   - 디렉터리에 lockfile이 정확히 1개(`package-lock.json`)인지 검증.
   - `pnpm-lock.yaml` 부재 검증 (복원 시 즉시 테스트 실패).
   - `package.json`에 `packageManager` 필드 부재 검증.
3. **`OPERATIONS.md` 패키지 매니저 표준 1줄 명시**:
   - "패키지 매니저는 npm 단일. pnpm-lock.yaml을 다시 만들지 말 것(Vercel이 pnpm frozen-lockfile로 전환해 배포가 깨진다)" 원칙 기록.

### 이유 (Reason)
- Vercel 배포가 f58ab1a 커밋 이후 지속 실패(사장님 로그 `ERR_PNPM_OUTDATED_LOCKFILE`).
- `pnpm-lock.yaml`과 `package.json`의 `packageManager: pnpm@10.4.1`이 남아 있어 Vercel이 pnpm frozen-lockfile로 의존성을 설치하려 했으나, PE2 이후 의존성 변경이 npm(`package-lock.json`)으로만 반영되어 pnpm 락파일이 outdated 상태였음.
- customer-home과 동일하게 npm 단일 체계로 통합하여 Vercel이 일관되게 npm ci/install을 실행하도록 변경함.

### 제약 (Constraint)
- **200줄 단일 책임 원칙 준수**: 수정 및 신설 파일 전수 200줄 이하 유지 (`vercelConfig.test.ts`: 73줄, `package.json`: 120줄, `OPERATIONS.md`: 69줄, 본 보고서: ~95줄).
- **TypeScript Strict Mode 100%**: `npm run check` 0 에러.
- **원격 푸시 금지 & second-brain 미기록**: 사용자 지시에 따라 원격 push 미실행, second-brain 수정 일체 배제, 단일 로컬 커밋으로 완결.

### 다음 확인 (Next Action)
- 단일 커밋(`HOTFIX7: partners pnpm 락 제거·npm 단일화(배포 실패 원인)`) 생성 및 verify 명령 전수 통과 확인.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

- `partners-recruiting/pnpm-lock.yaml` (삭제: pnpm 락파일 제거)
- `partners-recruiting/package.json` (수정: packageManager 제거 및 overrides 정합화)
- `partners-recruiting/package-lock.json` (수정: npm ci 정합 동기화)
- `partners-recruiting/server/vercelConfig.test.ts` (수정: lockfile 1개 및 packageManager 부재 검증 테스트 추가)
- `partners-recruiting/OPERATIONS.md` (수정: npm 단일 원칙 1줄 추가)
- `_prod_batches/HOTFIX7/REPORT.md` (신규: 본 보고서)

---

## 3. 검증 실행 결과

### A. Lockfile 정합 검증 (`npm ci --ignore-scripts --dry-run`)
```
change @upstash/ratelimit v2.0.8 => 2.0.8
change @upstash/core-analytics v0.0.10 => 0.0.10
remove @medv/finder 4.0.2
remove vite-plugin-manus-runtime 0.0.59
remove modern-screenshot 4.7.0

removed 3 packages, and changed 2 packages in 1s
Exit Code: 0
```

### B. TypeScript Check (`npm run check`)
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit
Exit Code: 0
```

### C. Test Suite (`npm test`)
```
 Test Files  36 passed (36)
      Tests  132 passed (132)
   Duration  5.17s
Exit Code: 0
```

### D. Artifacts Spec Check (`node scripts/check-artifacts.mjs HOTFIX7`)
```
✅ [check-artifacts] Batch HOTFIX7: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0
```