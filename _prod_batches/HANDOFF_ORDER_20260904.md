
# 핸드오프 순서 (2026-09-04 13:20 확정)
1. `_prod_batches/M35F_FOLLOWUP_PLAN.md`
2. `_prod_batches/PE_PARTNERS_LANDING_PLAN.md` (P-E1→E4)
3. `_prod_batches/M40_PRODUCT_IMAGES_R2_PLAN.md` (M40a→b)
같은 저장소이므로 하나가 끝나고 다음을 넘긴다.

> 2026-09-04 13:30: 2·3번은 `COMBINED_PE_M40_PLAN.md` 하나로 합쳐 넘긴다(M35f 완료 확인 조건 내장).

> 17:55: 남은 플랜 전부 `COMBINED_M39_M46_PLAN.md` 하나로(M39·M43·M44·M45·M46). M44 선행: Vercel `CRON_SECRET`.

> 18:15: 그 다음 `M47_M48_PLAN.md`(M36·M37·M38 잔여+테스트 정직화 / 서버 아키텍처·쿼리 최적화). COMBINED_M39_M46 검수 후 넘긴다.

> 18:35: `M49_CI_SECURITY_PLAN.md`(gitleaks·Semgrep·CodeQL·Dependabot·pre-commit·하네스 CI). M47·M48과 독립, 언제든 가능.

> 2026-09-05 08:20: 다음 묶음 `COMBINED_M47_M49_PLAN.md`(M47·M48·M49). COMBINED_M39_M46 검수·push 후 넘긴다.

- PE2(파트너스 Portrait 껍데기 전면 재설계) — `_prod_batches/PE2_PARTNERS_PORTRAIT_RESKIN_PLAN.md` — **M50 커밋 이후** 실행. PE2a→PE2b→PE2c.

- REMAINING_PLAN_20260905 — M49 마무리(미커밋이면) → M46b → M50 → PE2a → PE2b → PE2c. 단일 실행. 2026-09-05 12:20 작성.

- M51(쇼룸 배경 제품 누끼 슬롯 배치, 핀 대체) — `M51_SCENE_CUTOUT_SLOTS_PLAN.md` — PE2c 다음(REMAINING #6).

- M47b(관리자 MFA 등록 실배선·강제 전환) — REMAINING_PLAN_20260905.md 하단 절 — M51 다음(REMAINING #7, 마지막).

- FIX_20260905 — REMAINING 검수 정정 FIX-A(MFA 보안)→B(M50 금액·정산·법적)→C(PE2 히어로·지갑)→D(M51·M49·M46b). push는 이 뒤에.

- FIX2_20260905 — FIX 재검수 잔여(Tailwind 간격 붕괴 치명·MFA 잔여·M50 잔여·테스트 env). push는 이 뒤에.

- M52(MFA QR + 분실 복구 UI) — `M52_MFA_QR_RECOVERY_PLAN.md` — FIX2 다음, N2 push 전.

- FIX3_20260905 — FIX2 재검수 잔여(auth.me 시크릿 유출·VITEST 우회·auth.me Firebase 경로·카운터·12h·정산 partnerId·테스트 전용 DOM 제거). M52 다음, push 직전.

- M52B — M52 잔여(복구 UI 라우트 등록·배너 단일화·잔여 경고·8KB 캡). FIX3 다음, push 직전.

- FIX4_20260906 — FIX3 잔여(listUsers 시크릿 화이트리스트·정산보드 실데이터·테스트 정직화). M52B 다음, push 직전.

- M53(A 사장 MFA 복구 권한·dependabot 보안전용 → B 에이전트 접수 API+동의 확인 → C 정적 셸 JSON-LD → D 정산보드·우아한 실패) — `M53_PLAN.md`. 2026-09-06.

- M54_M55 — M54-A 파트너스 배포 준비·컬렉션 정합 → M54-B 포털 정산 유출 차단·수수료 실값 → M55-A 관리자 UX → M55-B 배치 스케줄 → M55-C 고객 취소/삭제요청·런북. 2026-09-06 05:20.

- M56(A partners env fail-closed·런북 정합 → B 데드코드·감사로그 중복·Offer priceSpecification → C 인박스·토큰발급 i18n → D developer 별칭 단일 정규화) — `M56_PLAN.md`. 2026-09-06 09:10. push 전 파트너스 Vercel에 UPSTASH 2종 추가 필요(고객용 값 복사).

- HOTFIX8(A 상품 이미지 500: 서버 정규화·프록시 404·img 폴백 → B 쇼룸 중앙 크롭+번호 배지·범례 → C zod jitless·구글폰트 제거·SVG path) — `HOTFIX8_SCENE_IMAGES_PLAN.md`. M56 커밋 뒤 실행. 2026-09-06 11:50.

- HOTFIX9(0 check-json-imports 게이트 → A·B·C cherry-pick 재착지 → D0 감시 테스트 고정 → D 재작업) — `HOTFIX9_RELAND_PLAN.md`. HOTFIX8 롤백(ac8bd65) 뒤. 2026-09-06 23:05.

- HOTFIX10 — 도면 화면 상단 빈 공간(100dvh 가운데 정렬) 제거. 2026-09-07 01:25.

- HOTFIX11 — Firestore Timestamp 패키지 이중(7.x 직접의존 vs admin 내장 8.x) → MFA 등록 500. 2026-09-07 01:55.

- HOTFIX12 — 상담 상세 드로어 다크 테마·모바일 스크롤·[object Object]·이관 완료 문구. 2026-09-07 02:25.

- HOTFIX13(A 파기 자동화: 버튼 파기 제거·주민번호 야간 자동 파기·계약 5년 → B 사장 전용 CSV). 2026-09-07 02:50.

- HOTFIX14 — 개인정보 화면 가드(워터마크·홀드 표시·이탈 가림, 복사·인쇄 차단은 미도입). HOTFIX13 뒤. 2026-09-07 03:05.

- HOTFIX15(A 가짜 데이터 제거+check-fake-fallback 게이트 → B 파트너스 오류 표면화 → C 사장 전용 본사 보고용 암호화 xlsx, 횟수 제한 없음). HOTFIX14 뒤. 2026-09-07 04:50.

- HOTFIX16 — 파트너스 히어로 스크롤 시퀀스(렌탈.mp4 프레임 실측 기반)·레인보우 단어 잘림. HOTFIX15-C 뒤. 2026-09-07 07:40.

- HOTFIX15-D — 15 검수 잔여(보고서 파일 1회용·삭제, 쿼리 필터·인덱스, 청크 가드, CTI CMS화). HOTFIX16 뒤. 2026-09-07 08:10.

- HOTFIX17(A 리드 무결성·개인정보 3건 → B 파트너스↔고객앱 흐름 4건) → HOTFIX18(A 노출·헤더·관측 → B partners 패리티·게이트·i18n). 15-D 뒤. 2026-09-07 08:30.
- HOTFIX16-B(지갑 금액 시뮬레이터 덮어쓰기) — 15-D 종료 후(partners 트리 충돌 회피). 2026-09-07 06:45.
- HOTFIX19-A(고객용 동의 아코디언, 워크트리 병렬) → 19-B(파트너스, 16-C 뒤) → 19-C(관리자 마케팅 동의자 페이지, 19-A 뒤). 2026-09-07 09:40.
- HOTFIX16-D(파트너스 헤더 브랜드 리디자인, 로고 webp 3종 배치 완료) — 16-C 뒤, 19-B와 순서 무관(파일 겹침 없음: 16-D는 SiteHeader/TextSizeControl/tokens.css/index.css/index.html, 19-B는 ConsentAccordion/Apply/index.css → index.css 겹침이라 순차). 2026-09-07 10:10.
- HOTFIX20-A(쇼룸 번호·레이아웃·푸터 터치·전환·담기 카드) → 20-B(실치수 크기·누끼 폴백·84a 슬롯). customer-home이라 19-A 종료 후 워크트리에서. 2026-09-07 11:20.
- 통합(2026-09-07 13:00, 사장님 "합칠 수 있는 건 합쳐"): P1(=19-B+18-B 1·3·4·5, partners, 16-E 뒤) → C1(=19-C+18-A+18-B 4·5·6, customer-home 워크트리, 20-A 뒤) → C2(=20-B, C1 뒤) → X1(=17-B+18-B 2, 양 앱, 마지막). 원문은 MERGED_PLAN_20260907.md.
- P2-IMG(히어로 실사 자산 연결, partners) 2026-09-07 21:40. 자산 커밋은 클로드.
- C4-A(실사 뷰 방 배경 합성) ‖ C4-B(R2 전량 카탈로그 시드, apply는 클로드) — X1·P2-IMG-FIX 뒤. 2026-09-08 00:40.
- C5(자체 클라이언트 오류 수집, Sentry 제거 — 사장님: env 늘리지 말 것) — C4-C·C4-D 뒤. 2026-09-08 07:00.
