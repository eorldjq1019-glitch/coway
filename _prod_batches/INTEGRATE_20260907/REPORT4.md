# INTEGRATE 4차 — FIX2 + C4-B cherry-pick 실행 보고서

## 1. 실행 개요 및 중단 사유
- **목표 커밋**:
  1. `5b5d54f` (P2-IMG-FIX2: 슬롯 카드 실제 가시성 정정(스택 순서·클리핑·불투명도) + 픽셀 게이트)
  2. `fa50c04` (C4-B: R2 매니페스트 전량 카탈로그 시드(dry-run/apply)·관리자 동기화 버튼·published 카테고리 정렬)
- **사전 상태 검증**:
  - 브랜치: `main`
  - HEAD: `25eefb7` (C4-A2) 확인
  - `_prod_batches/ARTIFACTS.json` 변경 감지되어 `git stash push -m artifacts4 -- _prod_batches/ARTIFACTS.json` 수행 완료
  - `customer-home/shared/sceneAssets.generated.json` 미수정 상태 확인
- **체리픽 실행 및 충돌**:
  - `git cherry-pick 5b5d54f` 실행
  - 충돌 발생 파일:
    - `partners-recruiting/client/src/components/WalletArt.tsx`
    - `partners-recruiting/client/src/components/WalletCard.tsx`
- **근본 원인 분석 (Root Cause)**:
  - `5b5d54f` (P2-IMG-FIX2)의 직전 부모 커밋은 `75cd7a6` (P2-IMG-FIX: *슬롯 카드 가시 범위(지갑 위 45%~슬롯) 재정의, 시나리오 전환 금액 굴림 복원*)입니다.
  - 현재 `main` 브랜치에는 선행 작업인 `75cd7a6` (P2-IMG-FIX)가 반영(체리픽/머지)되어 있지 않습니다.
  - 따라서 `5b5d54f`가 `75cd7a6`에서 도입된 함수/상수(`WALLET_CARD_VISIBLE_END`, `calcCardTopPercent`, `animate` 등)를 수정하는 과정에서 `main`의 기존 코드(`17d8b7c` 기준)와 충돌이 발생했습니다.
- **계약 규정 및 조치 (`PLAN4.md` 규칙 이행)**:
  - `PLAN4.md` 17행 명세:
    > "충돌이 `customer-home/client/src/locales/*.json`·`_prod_batches/ARTIFACTS.json`뿐이면 로케일 합집합·ARTIFACTS theirs, `git add`, `GIT_EDITOR=true git cherry-pick --continue`. **그 외 충돌은 abort·보고**."
  - 충돌 파일이 `locales/*.json` 및 `ARTIFACTS.json` 이외의 파일이며, `owns` 경계 밖이므로 지침에 따라 즉시 `git cherry-pick --abort`를 실행하고 작업을 중단 후 보고합니다.
  - 이후 `git stash pop`을 실행하여 작업 트리(`_prod_batches/ARTIFACTS.json` 등)를 원래 상태로 복원 완료했습니다.

---

## 2. 충돌 세부 로그

```text
$ git cherry-pick 5b5d54f
Auto-merging partners-recruiting/client/src/components/WalletArt.test.tsx
Auto-merging partners-recruiting/client/src/components/WalletArt.tsx
CONFLICT (content): Merge conflict in partners-recruiting/client/src/components/WalletArt.tsx
Auto-merging partners-recruiting/client/src/components/WalletCard.test.tsx
Auto-merging partners-recruiting/client/src/components/WalletCard.tsx
CONFLICT (content): Merge conflict in partners-recruiting/client/src/components/WalletCard.tsx
error: could not apply 5b5d54f... P2-IMG-FIX2: 슬롯 카드 실제 가시성 정정(스택 순서·클리핑·불투명도) + 픽셀 게이트
```

---

## 3. 커밋 계통 구조 확인

```text
* 5b5d54f (p2fix) P2-IMG-FIX2: 슬롯 카드 실제 가시성 정정(스택 순서·클리핑·불투명도) + 픽셀 게이트
* 75cd7a6 P2-IMG-FIX: 슬롯 카드 가시 범위(지갑 위 45%~슬롯) 재정의, 시나리오 전환 금액 굴림 복원 (※ main에 누락됨)
* 78e9a32 chore(rules): common-security 사본을 코빌원 원본과 동기화(check-rules --sync)
| \
|  * 25eefb7 (HEAD -> main) C4-A2: 실사 뷰 가로 화면 배경 2겹
|  * 14bba37 C4-A: 실사 뷰 방 배경 합성
|  * ec91e7c X1: 파트너스 알림 컬렉션 통일...
|  * 8d0fa08 C4-ASSET: 빈 방 배경 46종...
| /
* 17d8b7c (origin/main) P2-IMG: 히어로 지갑·슬롯 카드·사진 카드 실사 자산 연결
```

---

## 4. 권장 후속 조치 (Claude / Planner에 전달)
- `75cd7a6` (P2-IMG-FIX)를 먼저 `main`에 체리픽한 후 `5b5d54f` (P2-IMG-FIX2)를 체리픽하거나, 두 커밋을 순서대로 체리픽하는 계획서 갱신이 필요합니다.
