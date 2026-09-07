# C4-A 진행 현황 (PROGRESS.md)

- [x] 1. ShowroomRealsceneView 방 배경 레이어(`<img class="realscene-room-bg">`) 연결 및 `realsceneTypes.ts`에 `resolveRoomBackground`, `getFloorLine`, 바닥선/바닥 그림자 구현
- [x] 2. `resolveProductSceneImage` 완성 컷 모드 분리(sceneImages 있을 때만 완성 컷, 없으면 합성 모드) 및 인덕션 특례(`CUP-30KS`) 삭제
- [x] 3. 배경 전환: 가전 이동 시 AnimatePresence 크로스페이드(220ms, prefers-reduced-motion 즉시)
- [x] 4. 단위 테스트: 합성 모드 / 완성 컷 모드 분리 및 resolveRoomBackground / getFloorLine / CUP-30KS 배제 검증
- [x] 5. 검증 게이트: check-artifacts, vitest, build, harness, check_realscene_bg.py(12개 스크린샷) 100% 통과
