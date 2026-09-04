# M39 배치 실행 결과 보고서 (REPORT)

> **M39: 도면 뷰 정리 (원형 번호핀, 원본 도면 교체, 100dvh 푸터 침범 제거, 가전바 썸네일 개선)**  
> 플랜: `_prod_batches/COMBINED_M39_M46_PLAN.md` ([1부] M39)  
> 검증 명령: `cd customer-home && node scripts/measure-floorplan-offset.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M39 && npm run harness` (전체 exit code: 0 PASS)

---

## 0. 특이사항 및 사전 승인

- **owns 예외 승인: consultationLocks.test.ts mock 1줄, 사유: unhandled rejection**
  - M35c 기존 테스트 파일 `customer-home/server/consultationLocks.test.ts`의 `firebase-admin/firestore` mock 객체에 `getFirestore: vi.fn(() => ({}))` 1줄 누락으로 인한 vitest unhandled rejection 발생을 사용자 확인 및 사전 승인을 받아 외과적으로 1줄 보완.

---

## 1. 구현 요약

1. **도면 여백 측정 및 정밀 좌표 변환 (`measure-floorplan-offset.mjs`, `floorplanGeometry.ts`)**:
   - sharp를 통해 `plan_{type}_padded.jpg` (2496×1392) 대비 원본 `plan_{type}.jpg` (1920×1071)의 오프셋을 픽셀 단위로 실측:
     - `plan_studio`: `offX = 288px`, `offY = 160px`
     - `plan_tworoom`: `offX = 288px`, `offY = 160px`
     - `plan_84a`: `offX = 288px`, `offY = 160px`
   - `shared/floorplanGeometry.ts`에 상수 및 `paddedToOriginalPercent`, `originalToPaddedPercent` 구현.
   - `client/src/lib/floorplanGeometry.test.ts`를 통해 변환 왕복(round-trip) 및 핀 0~100% 범위 무결성 검증 (3/3 pass).

2. **모바일 24px 원형 번호 핀 및 충돌 해소 (`pinCollisions.ts`, `ShowroomFloorplanView.tsx`)**:
   - 화면 폭 < 480px(모바일):
     - 지름 24px 원형 번호핀(`pinNumber` 1~N)으로 렌더링.
     - 1차 탭/롱프레스 시 1.2초 동안 가전명 툴팁 노출(오탭 방지). 2차 탭 시 실사 뷰 진입.
   - 화면 폭 >= 480px(태블릿/PC): 기존 라벨 pill 형태 유지.
   - `pinCollisions.ts`에 `isPointMode` 지원 추가하여 24px 충돌 박스 계산.
   - `pinCollisions.test.ts`에 모바일 375px 스테이지에서 8개 핀 겹침 0개 케이스 검증 추가 (8/8 pass).

3. **하단 가전 바 범례 연동 및 썸네일 개선 (`ShowroomBottomApplianceBar.tsx`, `.css`)**:
   - `shared/floorplanPins.ts`를 단일 소스로 하여 도면 핀 번호와 1:1 일치하는 16px 좌상단 원형 번호 배지 배치.
   - 어두운 독 배경에서 투명 배경 제품 사진이 묻히지 않도록 28px 백색 원형 배경(`background: #ffffff`, 1px 헤어라인 테두리) 내 22px `object-fit: contain` 이미지 적용.
   - 상호 연동 인터랙션: 도면 핀 탭 시 하단 바 칩 하이라이트(`is-linked` 1.5s), 하단 칩 탭 시 도면 핀 바운스(`scale 1.3 -> 1`, 400ms).

4. **100dvh 선언 및 쇼룸 푸터 침범 차단 (`Home.tsx`, `ShowroomHeader.tsx`, CSS 3종)**:
   - 쇼룸 컨테이너 3종 CSS(`HybridShowroom1An.css`, `ShowroomFloorplanView.css`, `ShowroomRealsceneView.css`)에 `height: 100vh; height: 100dvh;` fallback 선언.
   - `Home.tsx`에서 2·3단계 쇼룸 뷰에는 `<SiteFooter />`를 미렌더링하고, 대신 `ShowroomHeader.tsx`에 "약관·개인정보" 링크 2개를 배치하여 법적 필수 고지 충족.
   - `cssClassGuard.test.ts`에 100dvh 누락 방지 가드 테스트 추가 (4/4 pass).

---

## 2. 375px 모바일 DOM 실측 결과 (0-Collision Verification)

```json
{
  "stage": {
    "width": 343,
    "height": 214
  },
  "rects": [
    {
      "index": 1,
      "id": "mattress",
      "name": "매트리스",
      "left": 57,
      "top": 95,
      "right": 81,
      "bottom": 119,
      "width": 24,
      "height": 24
    },
    {
      "index": 2,
      "id": "bidet",
      "name": "비데",
      "left": 84,
      "top": 53,
      "right": 108,
      "bottom": 77,
      "width": 24,
      "height": 24
    },
    {
      "index": 3,
      "id": "softener",
      "name": "연수기",
      "left": 106,
      "top": 10,
      "right": 130,
      "bottom": 34,
      "width": 24,
      "height": 24
    },
    {
      "index": 4,
      "id": "style",
      "name": "의류청정기",
      "left": 97,
      "top": 91,
      "right": 121,
      "bottom": 115,
      "width": 24,
      "height": 24
    },
    {
      "index": 5,
      "id": "air",
      "name": "공기청정기",
      "left": 142,
      "top": 101,
      "right": 166,
      "bottom": 125,
      "width": 24,
      "height": 24
    },
    {
      "index": 6,
      "id": "massage",
      "name": "안마의자",
      "left": 217,
      "top": 115,
      "right": 241,
      "bottom": 139,
      "width": 24,
      "height": 24
    },
    {
      "index": 7,
      "id": "induction",
      "name": "인덕션",
      "left": 213,
      "top": 39,
      "right": 237,
      "bottom": 63,
      "width": 24,
      "height": 24
    },
    {
      "index": 8,
      "id": "purifier",
      "name": "정수기",
      "left": 240,
      "top": 65,
      "right": 264,
      "bottom": 89,
      "width": 24,
      "height": 24
    }
  ],
  "footerRenderedInShowroom": false
}
```

---

## 3. 검증 결과

1. `node scripts/measure-floorplan-offset.mjs`: Exit code 0 (PASS, 288/160px 실측 완료)
2. `npm run check`: Exit code 0 (TypeScript 엄격 검사 0 Errors)
3. `npx vitest run`: Exit code 0 (126 passed, 502 tests passed, 0 errors)
4. `npm run build`: Exit code 0 (esbuild 서버 번들링 및 정적 셸 8개국어 생성 완료)
5. `node scripts/check-artifacts.mjs M39`: Exit code 0 (PASS)
6. `npm run harness`: Exit code 0 (20개 게이트 전건 통과 100%)
