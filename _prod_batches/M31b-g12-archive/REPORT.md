# M31b REPORT: G12 레거시 집투어 모델 코빌웹 레퍼런스 이관 (커밋 92d2766)

## 1. 개요 및 배경
- **이관 배경**: 코웨이 저장소의 과거 G12 3D 집투어 모델(아파트 평형별 가상공간 렌더링 및 가전 배치 뷰어)은 코웨이 쇼룸 1안 표준화로 인해 메인 번들에서 제외되었으나, **코빌웹(COBIL-web) 인테리어/부동산 솔루션의 핵심 3D 컴포넌트 레퍼런스**로 영구 보존 이관되었습니다.
- **원본 커밋**: `92d2766`
- **이관 대상 파일**:
  1. `HomeTourStage.tsx` (3D 공간 스테이지 렌더러 및 카메라 시점 제어)
  2. `RoomSheet.tsx` (방별 가전/가구 목록 바텀시트)
  3. `Home.tsx` (초기 집투어 오케스트레이션 페이지 원본)
  4. `MANIFEST.json` 및 `README.md` (C4 Level 3 아키텍처 다이어그램 및 코빌웹 활용 가이드)

---

## 2. 격리 및 무결성 검증
- **번들 격리**: `customer-home/tsconfig.json`의 `exclude`에 `legacy_reference`를 추가하여 코웨이 프로덕션 빌드 번들 크기 0KB 영향 유지.
- **매니페스트 무결성 검증 (`verify-legacy-tour-manifest.mjs`)**:
  - `git show 92d2766:<path>` 명령으로 깃 커밋 원본과 이관 파일 간의 바이트 및 내용 무결성 전수 검증 완료.

---

## 3. 검증 결과
1. `node scripts/verify-legacy-tour-manifest.mjs`
   - **결과**: 3개 컴포넌트 무결성 검증 100% 통과 (exit 0)
2. `node scripts/check-artifacts.mjs M31b`
   - **결과**: `Batch M31b: PASS (all files, grep, and wired symbols verified)` (exit 0)
3. `npm run harness`
   - **결과**: 16개 검증 게이트 100% 통과 (exit 0)
