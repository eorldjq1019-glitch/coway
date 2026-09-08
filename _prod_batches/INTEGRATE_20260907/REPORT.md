# INTEGRATE 2026-09-07 실행 보고서

## 1. 실행 개요 및 절차
- **대상 커밋 4개**: `83c3770` (HOTFIX19-A), `d18a6d7` (P1), `24e4920` (HOTFIX20-A), `5685eb3` (C1)
- **사전 상태 검증**:
  - 현재 브랜치: `main`
  - 시작 HEAD: `1038d8e` (일치 확인 완료)
  - 미커밋 ARTIFACTS 보관: `git stash push -m artifacts -- _prod_batches/ARTIFACTS.json` 완료

## 2. 체리픽(Cherry-pick) 실행 결과
1. `git cherry-pick 83c3770` (HOTFIX19-A)
   - **성공** (새 커밋 ID: `2210599`)
2. `git cherry-pick d18a6d7` (P1)
   - **성공** (새 커밋 ID: `ae169c2`)
3. `git cherry-pick 24e4920` (HOTFIX20-A)
   - **성공** (새 커밋 ID: `b1020d4`)
4. `git cherry-pick 5685eb3` (C1)
   - **충돌 발생 (CONFLICT)**: 8개 다국어 번역 파일
     - `customer-home/client/src/locales/en.json`
     - `customer-home/client/src/locales/id.json`
     - `customer-home/client/src/locales/ja.json`
     - `customer-home/client/src/locales/ko.json`
     - `customer-home/client/src/locales/ms.json`
     - `customer-home/client/src/locales/th.json`
     - `customer-home/client/src/locales/vi.json`
     - `customer-home/client/src/locales/zh.json`
   - **규칙 이행**: "그 외 파일 충돌은 해결하지 말고 `git cherry-pick --abort`·`git stash pop` 후 원인만 보고" 원칙에 따라 즉시 `git cherry-pick --abort` 실행.
5. `git stash pop` 실행
   - 작업 트리의 `_prod_batches/ARTIFACTS.json` 정상 복원 완료.

## 3. 충돌 근본 원인 분석 (Root Cause)
- `C1` 커밋(`5685eb3`)은 `HOTFIX20-A`가 반영되지 않은 베이스에서 생성되었습니다.
- `HOTFIX20-A`(`24e4920` -> `b1020d4`)는 8개 locale JSON 파일의 끝부분(`"admin.drawer.reconsentNeeded"` 바로 뒤)에 `showroom.floorplan.*` 키를 추가했습니다.
- `C1`(`5685eb3`) 또한 동일한 위치(`"admin.drawer.reconsentNeeded"` 바로 뒤)에 `admin.marketing.*`, `partnerPortal.*`, `sharedPlan.*` 키를 추가했습니다.
- 동일 파일의 동일 라인 오프셋(JSON 객체 닫는 괄호 직전)에 서로 다른 키들이 추가되어 Git 자동 병합이 불가능하여 충돌이 발생했습니다.

## 4. 현재 main 브랜치 검증 결과 (19-A · P1 · 20-A 적용 상태)
- `customer-home`: `npm run harness`
  - 총 24개 검증 게이트 중 24개 전건 통과 (TypeScript 엄격 컴파일, vitest 단위/통합 테스트, esbuild 번들링, 200줄 규칙, RBAC/보안 가드, E2E 시뮬레이터 100% PASS)
- `partners-recruiting`: `npm test && npm run build`
  - 테스트: 44개 파일 175개 테스트 전건 통과 (100% PASS)
  - 빌드: Vite 클라이언트 번들링 및 esbuild 서버 번들링 정상 완료

## 5. 최신 Git 로그 (`git log --oneline -7`)
```text
b1020d4 HOTFIX20-A: 쇼룸 핀 번호 단일화·빈 공간 제거·푸터 터치 당김·실사 전환 애니메이션·담기 카드 위치
ae169c2 P1: 파트너스 동의 아코디언·마케팅/야간 동의, 허니팟·멱등, 가짜값 게이트 공용화, i18n 게이트, CMS 미입력 알림
2210599 HOTFIX19-A: 동의 블록 전체동의+아코디언, 야간 수신 동의, 관리자 마케팅 동의 필터·CSV
1038d8e HOTFIX16-E: 히어로 카드 이미지 중복 제거·6색 테마·사진 카드·원바디 라벨 정정
b6c6d47 HOTFIX16-D: 파트너스 헤더 브랜드 리디자인(코웨이 CI 로고·글래스 컨테이너·탭·CTA pill·파비콘)
78ee2b2 HOTFIX16-C: 히어로 카드 안전영역 배치·구간 재설계·SVG 지갑·skip-link
8b14d8f HOTFIX15-E: 본사 보고서 다운로드 헤더 우회 삭제, cmsStatus 오류 위장 제거
```
