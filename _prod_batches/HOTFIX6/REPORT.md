# HOTFIX6 작업 보고서: 파트너스 prebuild 상위 디렉터리 의존 제거

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **`copy-shared.mjs` 격리 자급 폴백**:
   - `../customer-home/shared/productImageManifest.json` 원본이 존재하면 복사.
   - Vercel Root Directory 격리 환경 등으로 상위 경로 부재 시, 커밋된 사본(`partners-recruiting/shared/productImageManifest.json`)이 존재하면 경고 후 `exit 0` 통과. 사본까지 없을 때만 `exit 1`.
2. **`copy-fonts.mjs` 사본 폴백 강화**:
   - `node_modules` 폰트 원본 부재 시 `client/public/fonts`에 기커밋된 폰트 파일이 있으면 경고 출력 후 정상 진행.
3. **`build-jsonld.mjs` 소스 보존 및 번들 주입**:
   - 소스 파일(`client/index.html`)을 덮어쓰지 않고 `dist/public/index.html` 및 `dist/index.html`에 FAQ JSON-LD 주입.
   - `package.json`의 `prebuild`에서 제거하고 `build` 스크립트 마지막(`vite build` 이후)으로 이동.
4. **`prebuild.test.mjs` 신설 및 `npm test` 연동**:
   - 임시 격리 디렉터리에 `partners-recruiting`만 단독 복사 후, 상위 `customer-home` 부재 상태에서 `node scripts/copy-shared.mjs` 실행 시 `exit 0` 및 사본 보존 검증.
   - 사본 삭제 시 `exit 1` 오류 처리 검증.
5. **`OPERATIONS.md` 빌드 컨텍스트 규칙 고지**:
   - Vercel 빌드는 Root Directory 밖을 보지 못하므로 prebuild는 디렉터리 내부에서 자급해야 한다는 원칙 명시.

### 이유 (Reason)
- 파트너스 프로덕션(coway-124d)이 f58ab1a 커밋 이후 최신 빌드로 갱신되지 않는 현상이 발생함.
- Vercel이 Root Directory(`partners-recruiting`) 빌드 시 상위 디렉터리(`customer-home`)를 빌드 컨텍스트에 포함하지 않아 `scripts/copy-shared.mjs`의 `exit 1` 크래시로 prebuild 및 전체 배포가 중단되었음.
- 커밋된 매니페스트 사본이 이미 `partners-recruiting/shared/`에 존재하므로, 상위 디렉터리가 없는 격리 빌드에서도 사본을 활용해 자급자족 빌드가 가능하도록 수정함.

### 제약 (Constraint)
- **200줄 단일 책임 원칙 준수**: 수정 및 신설된 모든 파일(`copy-shared.mjs`, `copy-fonts.mjs`, `build-jsonld.mjs`, `prebuild.test.mjs`, `package.json`, `OPERATIONS.md`, `REPORT.md`) 200줄 이하 엄격 유지.
- **TypeScript Strict Mode 100% 준수**: `npm run check` 0 에러 유지.
- **원격 푸시 금지 & second-brain 미기록**: 지시사항에 따라 second-brain 수정 없이 단일 커밋 준비.

### 다음 확인 (Next Action)
- `check-artifacts HOTFIX6` 통과 후 단일 커밋(`HOTFIX6: partners prebuild 상위 디렉터리 의존 제거`) 작성.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

- `partners-recruiting/scripts/copy-shared.mjs` (수정: 사본 존재 시 exit 0 폴백)
- `partners-recruiting/scripts/copy-fonts.mjs` (수정: 커밋 폰트 사본 안전 폴백)
- `partners-recruiting/scripts/build-jsonld.mjs` (수정: dist/public/index.html 주입)
- `partners-recruiting/scripts/prebuild.test.mjs` (신규: 격리 환경 자급 빌드 및 실패 검증)
- `partners-recruiting/package.json` (수정: prebuild/build/test 스크립트 재배치)
- `partners-recruiting/OPERATIONS.md` (수정: Vercel 빌드 컨텍스트 원칙 명시)
- `_prod_batches/HOTFIX6/REPORT.md` (신규: 본 보고서)

---

## 3. 검증 실행 결과

### A. TypeScript Check (`npm run check`)
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit
Exit Code: 0
```

### B. Production Build (`npm run build`)
```
> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs
✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
Exit Code: 0
```

### C. Isolation Unit Test (`node scripts/prebuild.test.mjs`)
```
🧪 [prebuild.test] Starting prebuild isolation test...
⚠️ Source productImageManifest.json not found, using committed copy in partners-recruiting/shared
  ✅ Case 1 passed: exit 0 when customer-home is missing but committed copy exists.
  ✅ Case 2 passed: exit 1 when both source and copy are missing.
🎉 [prebuild.test] All isolation tests passed successfully!
Exit Code: 0
```

### D. Full Test Suite (`npm test`)
```
Test Files  36 passed (36)
     Tests  130 passed (130)
Exit Code: 0
```

### E. Artifacts Spec Check (`node scripts/check-artifacts.mjs HOTFIX6`)
```
✅ [check-artifacts] Batch HOTFIX6: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0
```

