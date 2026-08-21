# 반응형 최종 검증 기록

2026-08-16 기준으로 320×568, 375×812, 406×844, 768×1024, 812×375, 1280×720 뷰포트에서 외관·현관·확장 거실·큰방·욕실·주방 장면을 확인했다. 장면 배경은 화면 밖으로 이탈하지 않도록 배경 크롭을 사용하고, 모바일에서는 제품 목록을 명시적인 탐색 진입점으로 제공한다. 거실의 공기청정기·안마의자·제습기 마커는 실제 기기 중앙에 배치되며, 큰방·욕실·주방은 설치 제안 마커와 하단 탐색 레일을 사용한다.

합성 배경의 코드 근거는 `client/src/pages/Home.tsx`의 장면 선언부에 있다. 거실은 `/manus-storage/coway-living-expanded_24f70988.jpg`, 욕실은 `/manus-storage/bathroom-water-softener-composited_ed701cbd.png`, 주방은 `/manus-storage/kitchen-water-purifier-composited_25dd5814.png`를 사용한다. 플래너·상담·공유·이어보기 상태는 `summaryOpen`, `consultOpen`, `shareOpen`, `resumePlanOpen`으로 분리되어 있으며, 모바일 레이아웃은 `HomeUx.css`의 하단 시트·스크롤·컴팩트 플래너 규칙으로 대응한다.

검사 결과: `pnpm test` 5개 파일, 10개 테스트 통과. `pnpm exec tsc --noEmit` 통과. 반응형 보완 체크포인트는 `240c5a57`이다.
