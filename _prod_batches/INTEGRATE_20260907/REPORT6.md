# INTEGRATE 6차 — C4-D + C5 + C5-B cherry-pick 및 ARTIFACTS 동기화 실행 보고서

## 1. 실행 개요 및 절차
- **체리픽 대상 커밋**:
  - `5a45b11` (C4-D): published 가격 null·variants 포함, 카테고리 별칭 통일, 기본 제품 중복 숨김
  - `ca43969` (C5): 자체 클라이언트 오류 수집(/api/client-error·Firestore 집계·운영 모니터 탭) — Sentry 제거
  - `5c8e0c9` (C5-B): 규모 임계 알림(오류 3,000/4,500·방문 8,000, 월 1회)
- **사전 상태 검증 (Step 0)**:
  - 브랜치: `main`
  - HEAD: `dd91147` (C4-C) 확인
  - `_prod_batches/ARTIFACTS.json` 변경 사항 stash 격리 보관 (`integrate-artifacts-stash`)
- **체리픽 순차 실행 (Step 1~3)**:
  1. `git cherry-pick 5a45b11` (C4-D):
     - `ShowroomRealsceneView.tsx` 1개 파일에서 content conflict 발생 (로케일 등 타 파일은 clean auto-merge).
     - **수동 병합 이행**: C4-C의 `getUniformScale` 누끼 균일 스케일 로직(`stageRef`, `stageBox`, `ResizeObserver`, `style={uniform.style}`)과 C4-D의 variants/색상 칩 로직(`VariantColorChips`, `selectedVariantId`, `rawNukki.thumbUrl`)을 양쪽 모두 100% 보존하여 병합 완료. 199줄로 200줄 규칙 준수.
     - 커밋 생성: `b6bf42f`
  2. `git cherry-pick ca43969` (C5): 충돌 없이 자동 병합 완료 (커밋: `ba482d9`)
  3. `git cherry-pick 5c8e0c9` (C5-B): 충돌 없이 자동 병합 완료 (커밋: `786c695`)
- **ARTIFACTS 동기화 (Step 4)**:
  - `git stash pop` 성공적 복원
  - `_prod_batches/ARTIFACTS.json` 스테이징 후 커밋: `chore(integrate): ARTIFACTS 동기화(C4-D·C5·C5-B)` (커밋: `8ddaedd`)

---

## 2. 병합한 `ShowroomRealsceneView.tsx` Diff 요약

C4-C(HEAD `dd91147`) 대비 C4-D 체리픽(`b6bf42f`) 반영 요약:
1. `VariantColorChips` 컴포넌트 import 추가
2. `variants` 및 `selectedVariantId` 상태 관리 추가:
   - `useEffect`로 활성 모델 변경 시 `selectedVariantId` 자동 동기화
   - `completedSceneImg`에 `selectedVariant?.id` 전달
3. `rawNukki` 경로 우선순위에 `selectedVariant?.thumbUrl` 추가
4. C4-C의 핵심 스케일 로직 100% 보존:
   - `stageRef`, `stageBox`, `ResizeObserver` 리사이즈 감지 로직 유지
   - `const uniform = getUniformScale(rawNukki || nukkiSrc, stageBox, currentAppliance.id)` 호출 유지
   - `<div ref={stageRef} className="realscene-mobile-stage realscene">` 참조 유지
   - `<img src={nukkiSrc} ... style={uniform.style} />` 인라인 균일 크기 스타일 유지
5. `VariantColorChips` UI 렌더링 추가:
   - 하단 캡슐 바 상단에 `variants.length > 0`일 때 색상 칩 바 렌더링
6. `MobileProductModelSheet`의 `onSelectModel` 콜백에서 선택된 모델의 `selectedVariantId`를 실사 뷰 상태로 동기화

---

## 3. 최신 Git 로그 (`git log --oneline -7`)

```text
8ddaedd chore(integrate): ARTIFACTS 동기화(C4-D·C5·C5-B)
786c695 C5-B: 규모 임계 알림(오류 3,000/4,500·방문 8,000, 월 1회)
ba482d9 C5: 자체 클라이언트 오류 수집(/api/client-error·Firestore 집계·운영 모니터 탭) — Sentry 제거
b6bf42f C4-D: published 가격 null·variants 포함, 카테고리 별칭 통일, 기본 제품 중복 숨김
dd91147 C4-C: 누끼 알파 bbox 기반 균일 크기(실사 뷰·가전바·라인업)
6629c5a C4-B-FIX: 카탈로그 시드 fail-closed(자격증명 없으면 실패, 오류 삼킴 제거, 커밋 후 재조회 검증, 300건 분할)
ccd1c19 chore(integrate): ARTIFACTS 동기화(FIX·FIX2·C4-B)
```

---

## 4. `verify` 명령 실행 결과

### 4.1 C4-C 균일 크기 게이트 (`python ../_prod_batches/C4-C/check_uniform.py`)
- **결과**: `ALL PASS 🎉` (Exit Code 0)
- **검증 상세**:
  - 3개 뷰포트(mobile-375, tablet-683, desktop-1280) x 8대 가전 크기 오차: **0.00% ~ 0.22%** (기준 6.0% 이내 전건 통과)
  - 정수기 3개 모델 회전 시 높이 편차: **0.00%** (기준 6.0% 이내 통과)
  - 하단 독 8개 아이콘 높이 편차: **0.00%** (기준 15.0% 이내 통과)
  - 스크린샷: 총 13장 생성 (최소 기준 9장 충족)
  - **결론**: `ShowroomRealsceneView.tsx` 수동 병합이 C4-C의 균일 크기 스케일 로직을 전혀 손상시키지 않고 완벽하게 보존함.

### 4.2 Vitest 단위/통합 테스트 (`npx vitest run`)
- **결과**: `221 test files passed`, `940 tests passed` (100% PASS, Exit Code 0)

### 4.3 TypeScript 컴파일 (`npm run check`)
- **결과**: `0 Errors` (Exit Code 0)

### 4.4 Vite & esbuild 프로덕션 빌드 (`npm run build`)
- **결과**: 클라이언트 및 서버 빌드 성공 (Exit Code 0)

### 4.5 하네스 검증 (`npm run harness`)
- **결과**: 24개 게이트 중 23개 PASS / 1개 FAIL (Exit Code 1)
- **실패 항목**:
  ```text
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 200줄 단일 책임 원칙 준수(래칫): client/src/components/home/1an/MobileProductModelSheet.tsx: 기존 200줄 초과 파일 줄 수 증가 (153줄 -> 155줄)
  ```
- **원인 분석**:
  - `MobileProductModelSheet.tsx`는 현재 155줄로 200줄 상한 자체는 위반하지 않음.
  - 그러나 `scripts/harness/line-limit-baseline.json`에 153줄로 래칫 등록되어 있음.
  - C4-C(`dd91147`)에서 bbox 유니폼 스케일 적용을 위해 줄이 추가(152줄)되었고, C4-D(`5a45b11`)에서 카테고리 별칭 통일(`resolveCategoryAlias`) 로직이 추가(151줄)되었음.
  - Git cherry-pick 자동 병합 과정에서 양쪽 커밋의 변경사항이 모두 합쳐지며 155줄로 증가하여 래칫에 걸림.
  - PLAN6.md 규칙 ("코드 수정은 1번 파일 충돌 해결에 한함") 및 handoff contract `owns` 제약에 따라 해당 파일 및 baseline JSON을 임의 수정하지 않고 보고함.

---

## 5. 계약 이행 요약
1. **수정한 파일 목록 (`owns` 대조)**:
   - `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` (일치, 199줄)
   - `_prod_batches/ARTIFACTS.json` (일치)
   - `_prod_batches/INTEGRATE_20260907/REPORT6.md` (일치)
2. **미처리 항목**: 없음
3. **범위 밖이라 고치지 않은 발견 사항**:
   - `client/src/components/home/1an/MobileProductModelSheet.tsx`: C4-C와 C4-D의 정상 auto-merge 결과 155줄로 래칫 baseline(153줄)을 2줄 초과. `owns` 범위 밖이자 "코드 수정은 1번 파일 충돌 해결에 한함" 규칙에 따라 수정하지 않음.
