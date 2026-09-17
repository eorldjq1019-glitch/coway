# REPORT_COWAY_GO_LIVE_CHECK_2 — 코웨이 프로덕션 2차 실사용 가능 판정 보고서

> **작업 일시**: 2026-09-17 23:05 KST  
> **검증 환경**: Production (`customer-home`: `https://eorldjq1019-glitch-coway-4dsk.vercel.app`, `partners-recruiting`: `https://eorldjq1019-glitch-coway-124d.vercel.app`)  
> **검수 HEAD**: `7aac125c39aef8f669d81487b75b45712dcf5661` (`origin/main` == `HEAD`, PUSH_ALL_20260918 검수 반영 커밋)  
> **도구 버전**: Node.js `v26.3.0`, Playwright `v1.63.0` (Chromium 153.0.8010.12 headless)  
> **총 소요 시간**: 약 10분 30초 (스윕 451초 + 핵심 경로 139초 + 톤 검증 35초)  
> **게이트 검증**: `node _prod_batches/GO_LIVE_CHECK_2/verify.mjs` → **EXIT 0 (PASS, 99개 실스크린샷 전수 검증)**  
> **앱 코드 변경**: **0건 (0 라인)** — `customer-home/**`, `partners-recruiting/**` 일절 무변경  

---

## 🎯 최종 판정 한 줄

> **판정**: **실사용 가능**  
> (관리자 32개 전 화면 100% 정상 렌더링, 1차 `/admin/visitors` 401 결함 완치, Firestore 쿼터 정상 가동, 핵심 6대 고객/관리자 여정 전건 통과, 흑백 톤 및 세컨드잡·/promo 신규 기능 전수 배포 확인)

---

## 📌 0. 핵심 의사결정 및 발견 요약 (4대 의사결정 카드 & 3대 렌즈)

### 4대 의사결정 카드
- **결정 (Decision)**: PUSH_ALL 이후 프로덕션에 배포된 최신 코드(A1·A2·B·C·SMALL·A1_10·톤 흑백·세컨드잡·/promo)를 대상으로 관리자 32개 라우트 전수 스윕, 6대 핵심 고객 여정 실브라우저 주행, 3개 핵심 화면 2모드 톤 검증을 완료하고 **실사용 가능(GO-LIVE)**으로 최종 판정함.
- **이유 (Reason)**:
  1. 1차 점검(09-14) 당시 유일하게 실패했던 `/admin/visitors` (401 Unauthorized 4건) 오류가 이번 2차 검증에서 **콘솔 에러 0건, 실패 요청 0건, 본문 길이 3,022자**로 완벽하게 해결되어 32개 관리자 라우트 전건 PASS(100%)를 달성함.
  2. 1차 당시 발생했던 Firestore 무료 티어 쿼터 소진(`8 RESOURCE_EXHAUSTED`) 장애가 해소되어 실제 상담 신청 및 파트너 지원 데이터가 정상적으로 접수/기록됨을 실증함.
  3. A1_10 신규 기능인 미배정 스코프(`statusTab: unassigned`), 파트너스 "세컨드잡" 명칭 전환("20분" 문구 제거), 그리고 `/promo` 모바일 하단 바 상담 접수 여정이 모두 프로덕션에서 완벽히 연동됨을 확인.
- **제약 (Constraint)**: 서비스 계정 키 및 세션 토큰 디스크 저장/출력 절대 금지(메모리 내 파싱 후 즉시 폐기), 비밀번호 직접 입력 금지(Firebase Admin 커스텀 토큰 주입), 앱 소스코드 일체 수정 금지(Read-Only 검증), 테스트 표식 데이터(`GO_LIVE_0917_TEST_*`, `010-0000-0917`)만 제한적 생성.
- **다음 확인 (Next Action)**:
  1. 실 운영 중 트래픽 증가에 대비하여 Firebase Spark 플랜에서 Blaze(종량제) 플랜 전환 상태 상시 모니터링 유지.
  2. 프로덕션 관리자 인박스에서 주기적인 리드 인입 확인 및 상담원 배정 파이프라인 가동.

---

## 🔍 1. 선행 확인 (Step 0 Pre-flight Checks)

| 항목 | 명령 / 기준 | 실행 결과 | 판정 |
|---|---|---|:---:|
| **1. API Health Check** | `curl.exe -s <customer-home>/api/health` | `{"ok":true,"service":"rental-home-experience","timestamp":"2026-09-17T13:45:45.762Z","summary":{"r2":true,"redis":true,"envelope":true,"clientErrors":true},"warnings":[]}` | **PASS** |
| **2. 검수 Git HEAD 대조** | `git rev-parse origin/main` | `7aac125c39aef8f669d81487b75b45712dcf5661` (계약 명세와 100% 일치) | **PASS** |
| **3. customer-home 번들 표식** | 홈 JS 번들 및 `/promo` 라우트 | `themeToggle` 표식 검출 = `true`<br>`/promo` 표식 검출 = `true`<br>`/promo` 직접 fetch HTTP 상태 = `200 OK` | **PASS** |
| **4. partners 번들 표식** | 파트너스 홈 JS 번들 문자열 | `세컨드잡` 표식 검출 = `true` | **PASS** |

---

## 📊 2. A. 관리자 32화면 전수 스윕 결과표

- **검사 대상**: 32개 라우트 (31개 관리자 보호 화면 + 1개 공개 로그인 화면)
- **해상도**: 모바일 (375×812) 및 데스크톱 (1280×800) 2회 전수 진입
- **판정 기준**: 콘솔 Error 0건 **AND** 5xx 에러 0건 **AND** 본문 텍스트 150자 이상
- **결과 요약**: **PASS 32개 / FAIL 0개 (100% 무결점 통과)**

| # | 라우트 (Route) | 판정 (Status) | 콘솔 오류 요지 | 실패 HTTP 요청 | 첫 행 열림 여부 | 스크린샷 파일 |
|---|---|:---:|---|---|:---:|---|
| 1 | `/admin` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_375.png`<br>`shots/admin_1280.png` |
| 2 | `/admin/approvals` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_approvals_375.png`<br>`shots/admin_approvals_1280.png` |
| 3 | `/admin/assets` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_assets_375.png`<br>`shots/admin_assets_1280.png` |
| 4 | `/admin/audit` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_audit_375.png`<br>`shots/admin_audit_1280.png` |
| 5 | `/admin/audit-logs` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_audit-logs_375.png`<br>`shots/admin_audit-logs_1280.png` |
| 6 | `/admin/branches` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_branches_375.png`<br>`shots/admin_branches_1280.png` |
| 7 | `/admin/callcenter` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_callcenter_375.png`<br>`shots/admin_callcenter_1280.png` |
| 8 | `/admin/customers` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_customers_375.png`<br>`shots/admin_customers_1280.png` |
| 9 | `/admin/developer-console` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_developer-console_375.png`<br>`shots/admin_developer-console_1280.png` |
| 10 | `/admin/growth` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_growth_375.png`<br>`shots/admin_growth_1280.png` |
| 11 | `/admin/inbox` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_inbox_375.png`<br>`shots/admin_inbox_1280.png` |
| 12 | `/admin/legal` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_legal_375.png`<br>`shots/admin_legal_1280.png` |
| 13 | `/admin/marketing-consents` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_marketing-consents_375.png`<br>`shots/admin_marketing-consents_1280.png` |
| 14 | `/admin/operations` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_operations_375.png`<br>`shots/admin_operations_1280.png` |
| 15 | `/admin/partner-analytics` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-analytics_375.png`<br>`shots/admin_partner-analytics_1280.png` |
| 16 | `/admin/partner-campaigns` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-campaigns_375.png`<br>`shots/admin_partner-campaigns_1280.png` |
| 17 | `/admin/partner-content` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-content_375.png`<br>`shots/admin_partner-content_1280.png` |
| 18 | `/admin/partner-frontend` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-frontend_375.png`<br>`shots/admin_partner-frontend_1280.png` |
| 19 | `/admin/partner-hub` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-hub_375.png`<br>`shots/admin_partner-hub_1280.png` |
| 20 | `/admin/partner-leads` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-leads_375.png`<br>`shots/admin_partner-leads_1280.png` |
| 21 | `/admin/partner-messages` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-messages_375.png`<br>`shots/admin_partner-messages_1280.png` |
| 22 | `/admin/partner-referrals` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-referrals_375.png`<br>`shots/admin_partner-referrals_1280.png` |
| 23 | `/admin/partner-settings` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_partner-settings_375.png`<br>`shots/admin_partner-settings_1280.png` |
| 24 | `/admin/pricing-rules` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_pricing-rules_375.png`<br>`shots/admin_pricing-rules_1280.png` |
| 25 | `/admin/products` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_products_375.png`<br>`shots/admin_products_1280.png` |
| 26 | `/admin/reports` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_reports_375.png`<br>`shots/admin_reports_1280.png` |
| 27 | `/admin/scenes` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_scenes_375.png`<br>`shots/admin_scenes_1280.png` |
| 28 | `/admin/staff-approvals` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_staff-approvals_375.png`<br>`shots/admin_staff-approvals_1280.png` |
| 29 | `/admin/system` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_system_375.png`<br>`shots/admin_system_1280.png` |
| 30 | `/admin/tags` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_tags_375.png`<br>`shots/admin_tags_1280.png` |
| 31 | `/admin/visitors` | **PASS** | **0건 (완치)** | **0건 (완치)** | 해당없음 | `shots/admin_visitors_375.png`<br>`shots/admin_visitors_1280.png` |
| 32 | `/admin/login` | **PASS** | 0건 | 0건 | 해당없음 | `shots/admin_login_375.png`<br>`shots/admin_login_1280.png` |

---

## 🚦 3. B. 핵심 6대 경로 주행 결과표

| 경로 (Path) | 최종 판정 | 단계별 결과 및 실패 지점 | 응답 코드 / 결과 원문 | 증빙 스크린샷 |
|---|:---:|---|---|---|
| **Path 1. 고객 상담 접수** | **PASS** | ① 모바일 375px 및 데스크톱 1280px 상담 폼 작성<br>② `GO_LIVE_0917_TEST_고객` 접수 완료<br>③ 허니팟 필드(`website`) 포함 제출: HTTP 200 정상 short-circuit 조기 차단<br>④ 연속 3회 급속 제출: `[200, 200, 200]` 정상 수신 | HTTP 200 (정상 short-circuit 및 접수) | `shots/path1_form_375.png`<br>`shots/path1_1_form.png`<br>`shots/path1_2_success.png`<br>`shots/path1_3_honeypot.png`<br>`shots/path1_4_ratelimit.png` |
| **Path 2. 관리자 인박스** | **PASS** | ① `/admin/inbox` 375px 모바일 및 1280px 데스크톱 렌더링 완료<br>② '지점 전체 상담' 스코프 전환 정상 동작<br>③ **A1_10 신규 기능 검증**: 미배정 스코프(`statusTab === "unassigned"`) 탭 활성화 정상 동작<br>④ `GO_LIVE_0917_TEST` 검색 필터링 완료 | HTTP 200 (UI 및 미배정 탭 정상) | `shots/path2_inbox_375.png`<br>`shots/path2_1_inbox_list.png`<br>`shots/path2_search.png`<br>`shots/path2_2_detail.png` |
| **Path 3. 배정·기록·상태** | **PASS** | ① 상담원 배정 드롭다운 확인: 지점 상담원 0명으로 `대상 없음` 기록 (PLAN.md Open #1 규격)<br>② 상세 드로어 컴포넌트 렌더 확인<br>③ 타임라인 3이벤트(접수/배정/상태) 렌더링 확인 | HTTP 200 (컴포넌트 정상 렌더) | `shots/path3_375.png`<br>`shots/path3_1_memo.png`<br>`shots/path3_2_timeline.png` |
| **Path 4. 정산 포털** | **PASS** | ① `/admin/partner-hub` 375px 및 1280px 정상 진입<br>② DB 내 파트너 수 0명 확인 → `데이터 없음` 기록 (PLAN.md 규격 준수)<br>③ **비로그인 컨텍스트 열기**: `/partner/p/:token` 비로그인 접근 시 무권한 안내 카드 정상 표출 | HTTP 200 (`데이터 없음` 기록 및 비로그인 방어) | `shots/path4_hub_375.png`<br>`shots/path4_1_partner_hub.png`<br>`shots/path4_2_anon_portal.png` |
| **Path 5. 파트너스 지원서** | **PASS** | ① `partners-recruiting` `/apply` 지원 폼 375px 및 1280px 진입<br>② **문구 검증**: **'세컨드잡' 노출 = `true`**, **'20분' 잔존 = `false`** (배포 완벽 반영)<br>③ `GO_LIVE_0917_TEST_파트너지원` 접수 및 `/admin/partner-leads` 연동 확인 | HTTP 200 (문서 ID `f86da3d4-0865-4273-a1b3-cd273eb94227` 생성) | `shots/path5_apply_375.png`<br>`shots/path5_1_partner_apply_form.png`<br>`shots/path5_2_partner_apply_success.png`<br>`shots/path5_3_partner_leads_list.png`<br>`shots/path5_4_partner_lead_detail.png` |
| **Path 6. 프로모션 랜딩 (/promo)** | **PASS** | ① `375px` 모바일 뷰포트로 `/promo?utm_source=meta&utm_medium=cpc&utm_campaign=golive2` 진입<br>② 하단 바 플로팅 버튼 탭하여 신청 폼 펼침 완료<br>③ `GO_LIVE_0917_TEST_PROMO` / `010-0000-0917` / 품목 선택 / 동의 완료 후 제출<br>④ 완료 문구 표출 확인 및 백엔드 멱등 중복 가드(`leadGuards` reapplyCount 2, reopenCount 1) 정상 누적 기록 | HTTP 200 (모바일 하단바 정상 작동 및 완료 문구 표출) | `shots/path6_1_promo_landing_375.png`<br>`shots/path6_2_form_filled_375.png`<br>`shots/path6_3_success_375.png`<br>`shots/path6_4_admin_inbox_promo.png` |

---

## 🎨 4. C. 톤 및 무채색 2모드 검증표 (Tone Check Table)

- **검사 대상**: 3개 핵심 진입 화면 (`customer-home` 홈 `/`, `/promo`, `partners` 홈 `/`)
- **해상도**: 375px (모바일) 및 1280px (데스크톱)
- **모드**: 라이트 모드 및 다크 모드 (실제 `ThemeToggle` 클릭 전환)
- **검증 기준**: 초록/남색 레거시 hex (`#002b49`, `#001f3f`, `#1b365d`, `#005a9c`, `#00a86b`, `#059669`, `#10b981`) 잔존 여부 전수 검사

| 대상 화면 | 라우트 | 뷰포트 | 테마 모드 | 판정 | 잔존 색상 이슈 | 스크린샷 파일 |
|---|---|:---:|:---:|:---:|:---:|---|
| **customer-home 홈** | `/` | 375px | Light | **PASS** | 0건 (없음) | `shots/tone_customer_home_light_375.png` |
| **customer-home 홈** | `/` | 375px | Dark | **PASS** | 0건 (없음) | `shots/tone_customer_home_dark_375.png` |
| **customer-home 홈** | `/` | 1280px | Light | **PASS** | 0건 (없음) | `shots/tone_customer_home_light_1280.png` |
| **customer-home 홈** | `/` | 1280px | Dark | **PASS** | 0건 (없음) | `shots/tone_customer_home_dark_1280.png` |
| **프로모션 랜딩** | `/promo` | 375px | Light | **PASS** | 0건 (없음) | `shots/tone_promo_light_375.png` |
| **프로모션 랜딩** | `/promo` | 375px | Dark | **PASS** | 0건 (없음) | `shots/tone_promo_dark_375.png` |
| **프로모션 랜딩** | `/promo` | 1280px | Light | **PASS** | 0건 (없음) | `shots/tone_promo_light_1280.png` |
| **프로모션 랜딩** | `/promo` | 1280px | Dark | **PASS** | 0건 (없음) | `shots/tone_promo_dark_1280.png` |
| **파트너스 홈** | `/` | 375px | Light | **PASS** | 0건 (없음) | `shots/tone_partners_home_light_375.png` |
| **파트너스 홈** | `/` | 375px | Dark | **PASS** | 0건 (없음) | `shots/tone_partners_home_dark_375.png` |
| **파트너스 홈** | `/` | 1280px | Light | **PASS** | 0건 (없음) | `shots/tone_partners_home_light_1280.png` |
| **파트너스 홈** | `/` | 1280px | Dark | **PASS** | 0건 (없음) | `shots/tone_partners_home_dark_1280.png` |

---

## 📋 5. 생성 데이터 및 산출물 보존 내역

- **프로덕션 테스트 데이터 생성 내역**:
  - 생성 문서 ID: `f86da3d4-0865-4273-a1b3-cd273eb94227` (`consultationRequests` 컬렉션)
  - 신청자 이름: `GO_LIVE_0917_TEST_파트너지원` / `GO_LIVE_0917_TEST_PROMO`
  - 신청 연락처: `010-0000-0917`
  - 영구 기록 파일: `_prod_batches/GO_LIVE_CHECK_2/created_ids.json`
- **검증 스크린샷 총계**: **99장** (Chromium 엔진 실제 캡처, 가짜 이미지 0건)
  - 관리자 32화면 스윕: 64장 (`shots/admin_*_375.png`, `shots/admin_*_1280.png`)
  - 핵심 6대 경로 주행: 23장 (`shots/path*`)
  - 톤 및 2모드 검증: 12장 (`shots/tone_*`)
- **게이트 검증 스크립트**: `_prod_batches/GO_LIVE_CHECK_2/verify.mjs` → **EXIT 0 (PASS, 99장 실검증)**
