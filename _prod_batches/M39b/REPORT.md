# M39b 배치 실행 결과 보고서 (REPORT)

> **M39b: 쇼룸 푸터 복원 + 스냅 저항**  
> 플랜: `_prod_batches/COMBINED_M47_M49_PLAN.md` ([0부 — M47보다 먼저] M39b)  
> 검증 명령: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M39b && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 구현 요약

1. **쇼룸 푸터 스냅 섹션 복원**:
   - `pages/Home.tsx`: 쇼룸 2·3단계 반환부를 `.showroom-snap-container`로 감싸고, `<main className="home-tour hybrid-1an-tour">` 하단에 `<section className="showroom-snap-footer" ref={footerRef}><SiteFooter configs={publicConfigs.data} /></section>` 복원 완료.
   - `components/home/1an/HybridShowroom1An.css`:
     - `.showroom-snap-container`: `height: 100dvh`, `overflow-y: auto`, `scroll-snap-type: y mandatory`, `scroll-behavior: smooth` 선언.
     - `.hybrid-1an-tour`: `scroll-snap-align: start`, `scroll-snap-stop: always` 선언.
     - `.showroom-snap-footer`: `scroll-snap-align: start`, `scroll-snap-stop: always` 선언.

2. **스냅 저항 (Snap Resistance) & 제스처 영역 한정**:
   - `client/src/lib/snapResistance.ts`:
     - `createOverscrollAccumulator`: 휠·터치 델타를 누적하여 임계값 **200** 초과 시에만 스냅 전환이 트리거되도록 구현.
     - 400ms 초과 시 누적 리셋, 400ms 내 반대 방향 입력 시 누적 리셋.
     - `isFooterGestureZone`: 씬 캔버스(`.hybrid-1an-main-stage`, `.floorplan-svg-viewport`, `.realscene-canvas`, `canvas`) 위 세로 입력은 푸터 스냅 발동 차단(누적 0).
     - 가전 바(`.showroom-bottom-dock-nav`), 손잡이 띠(`.showroom-footer-handle`), 푸터(`.showroom-snap-footer`)에서만 푸터 이동/복귀 제스처 허용.
     - 모달/바텀시트 오픈 시(`isSheetOpen`) 스냅 비활성화.
   - `client/src/components/home/1an/ShowroomBottomApplianceBar.tsx` & `.css`:
     - 상단에 높이 20px 얇은 손잡이 띠(`.showroom-footer-handle`) 추가.
     - 우측에 `사업자 정보 ∨` (`showroom.footerHandle`) 버튼 배치하여 클릭 시 저항 없이 푸터로 즉시 스크롤(키보드/스크린리더 접근성 보장).
     - 8개 언어(`ko`, `en`, `ms`, `th`, `id`, `vi`, `zh`, `ja`) 사전 키 등록 완료.

3. **테스트 구축 및 가드**:
   - `client/src/lib/snapResistance.test.ts`:
     - 누적 150 -> 미이동
     - 누적 220 -> 이동
     - 반대 방향 입력 시 리셋
     - 400ms 타임아웃 시 리셋
     - 캔버스 영역 입력 시 누적 0 및 `isFooterGestureZone` 차단 검증.
     - 6개 테스트 전건 통과.
   - `client/src/lib/cssClassGuard.test.ts`:
     - "M39b: 쇼룸 main 뒤에 SiteFooter 렌더" 테스트 케이스 추가 및 통과.

4. **200줄 단일 책임 원칙 (200-Line Rule) 100% 준수**:
   - `snapResistance.ts`: 144줄
   - `snapResistance.test.ts`: 106줄
   - `cssClassGuard.test.ts`: 116줄
   - `HybridShowroom1An.tsx`: 182줄
   - `HybridShowroom1An.css`: 124줄
   - `ShowroomBottomApplianceBar.tsx`: 110줄
   - `ShowroomBottomApplianceBar.css`: 189줄
   - `Home.tsx`: 186줄

---

## 2. 검증 결과 및 증거

### ① 아티팩트 가드 검증 (`node scripts/check-artifacts.mjs M39b`)
```
✅ [check-artifacts] Batch M39b: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② 다국어 가드 검증 (`node scripts/check-i18n.mjs`)
```
[check-i18n] 동적 키 제외        : 21건 (${} 포함 템플릿 리터럴)
[check-i18n] 코드→사전 누락     : 0건 / 허용: 0건
[check-i18n] 언어별 미번역       : 0건 / 허용: 0건
[check-i18n] 비-ko 한글 복사     : 0건 (목표: 0)
[check-i18n] 고객 TSX 한글 리터럴: 478건 / 기준: 484건
✅ [check-i18n] 모든 다국어 검사 통과
```

### ③ TypeScript 엄격 컴파일 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(0 errors, Exit Code 0)
```

### ④ 단위 및 통합 테스트 (`npx vitest run`)
```
Test Files  134 passed | 3 skipped (137)
     Tests  521 passed | 3 skipped (524)
  Duration  19.53s
```

### ⑤ 프로덕션 번들 및 정적 셸 생성 (`npm run build`)
```
dist/public/index.html                            2.39 kB
dist/public/assets/index-CWa5rhj5.js            172.26 kB
dist/public/assets/Home-BddQKLgR.js             117.88 kB
✓ built in 7.63s
✓ 8 locale static shells generated
```

### ⑥ 종합 검증 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)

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
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 28.23초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
