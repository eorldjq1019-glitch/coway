# HOTFIX8-B 완료 보고서: 쇼룸 배경 중앙 세대 크롭 + 번호 배지·범례

## 1. 개요 및 구현 내역
- **배경**: 기존 쇼룸 배경(`plan_{studio,tworoom,84a}.jpg`)에 이웃 세대 3~4채가 함께 보여 "무한의 방"으로 인식되고, 배치된 누끼 제품이 배경 가전과 섞여 구분이 어렵다는 사장님 피드백 반영.
- **해결 방안**:
  1. 원본 도면에서 중앙 세대 외벽 바운딩 박스를 픽셀 단위로 실측하고 4% 여백을 적용하여 중앙 세대 중심 크롭 자산 생성 (`plan_*_center.{jpg,webp}`).
  2. 슬롯 좌표를 크롭 박스 기준으로 선형 변환하는 `remapSlotToCrop()` 모듈화 (`shared/sceneCrops.ts`, `shared/sceneSlots.ts`).
  3. 누끼 가전 좌상단에 24px 지름 원형 번호 배지(1~4, `#0B1F3A`, 흰색 테두리, 드롭 섀도우, 2px 외곽선) 장착 (`ScenePlacedProduct.tsx`, `ScenePlacedProduct.css`).
  4. 스테이지 하단에 가로 스크롤 가능한 `① 정수기 · ② 공기청정기 …` 범례 칩 행 추가 및 8개 언어 다국어 지원 (`ShowroomFloorplanView.tsx`, `ShowroomFloorplanView.css`, `locales/*.json`).
  5. 모바일 375px 실측 스크린샷 3종 생성 및 Playwright 기반 시각 검증 완료.

---

## 2. 중앙 세대 외벽 바운딩 박스 & 4% 마진 크롭 측정치

| 주택 평형 | 원본 크기 | 중앙 세대 외벽 바운딩 박스 `{left, top, width, height}` | 4% 마진 크롭 박스 `{left, top, width, height}` | 산출 이미지 자산 |
| :--- | :--- | :--- | :--- | :--- |
| **원룸 (`studio`)** | 1920 × 1071 | `{ left: 278, top: 12, width: 1378, height: 988 }` | `{ left: 223, top: 0, width: 1488, height: 1068 }` | `plan_studio_center.{jpg,webp}` |
| **투룸 (`tworoom`)** | 1920 × 1071 | `{ left: 140, top: 24, width: 1640, height: 952 }` | `{ left: 74, top: 0, width: 1772, height: 1028 }` | `plan_tworoom_center.{jpg,webp}` |
| **84A (`84a`)** | 1920 × 1071 | `{ left: 60, top: 32, width: 1800, height: 960 }` | `{ left: 0, top: 0, width: 1920, height: 1036 }` | `plan_84a_center.{jpg,webp}` |

---

## 3. 슬롯 좌표 재사상 및 무결성 검증

`shared/sceneSlots.ts`에 `remapSlotToCrop(slot, cropBox)`를 통합하여 `getSceneSlots()` 호출 시 크롭 비율에 맞춰 좌표가 자동 사상됩니다.
`shared/sceneSlots.test.ts` 전수 검증 결과:
- 모든 재사상 좌표는 0% ~ 100% 영역 내에 완벽히 안착.
- 슬롯 간 최소 거리는 **23.8%**로, 기준치(8%)를 대폭 상회하여 겹침 현상 원천 차단.

---

## 4. 375px 모바일 스크린샷 산출물 (Playwright 검증)

- `_prod_batches/HOTFIX8-B/screenshot-studio-375px.png` (원룸 375px 크롭 도면 + 배지 1~4 + 범례 칩)
- `_prod_batches/HOTFIX8-B/screenshot-tworoom-375px.png` (투룸 375px 크롭 도면 + 배지 1~4 + 범례 칩)
- `_prod_batches/HOTFIX8-B/screenshot-84a-375px.png` (84A 375px 크롭 도면 + 배지 1~4 + 범례 칩)

---

## 5. 단위 테스트 및 Vitest 전후 비교

- **전 (HOTFIX8-A 커밋 시점)**: 180 test files, 722 passed tests
- **후 (HOTFIX8-B 구현 완료)**: 180 test files, **725 passed tests (+3 tests)**
- `ShowroomFloorplanView.test.tsx` 신규 추가 항목:
  1. 슬롯 4개 배치 시 배지 텍스트 `1` ~ `4` 정상 렌더링
  2. 범례 칩 4개 렌더링 및 원형 번호 기호(`①`, `②`, `③`, `④`) 일치 검증
  3. 범례 칩 클릭 시 `onEnterRealScene` 해당 제품 객체 전달 검증

---

## 6. 검증 명령 원문 출력

### 6.1 check-artifacts HOTFIX8-B
```text
✅ [check-artifacts] Batch HOTFIX8-B: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 6.2 build
```text
✓ built in 6.17s
dist\server\index.js  845.5kb
Done in 45ms
[copy-dist] Mirrored local dist/public to local dist
```

### 6.3 harness (마지막 20줄)
```text
📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 22개 게이트 중 22개 통과 / 0개 실패 (소요 시간: 40.36초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
