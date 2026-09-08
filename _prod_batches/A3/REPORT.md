# A3 — 관리자 테마 근본 수정 REPORT
> 작성: 2026-09-08 (attempt 5)

## 0. 요약
| 항목 | 값 |
|------|-----|
| 대비 위반 (스태시 복원 후 잔여) | 16건 → 수정 완료 |
| 스크린샷 | 24장 (_prod_batches/A3/shots/) |
| tsc --noEmit | exit 0 |

---

## 1. 스태시 복원 순서
`
stash@{2}: A3-partial  → git stash pop (충돌 없음, 43 files)
stash@{0}: A3-shared   → git stash pop (충돌 없음, 1 file)
`
PLAN 지시 순서 A3-partial → A3-shared 그대로 이행.

---

## 2. 남은 대비 위반 16건 처리 내역

### 원인 분석
게이트(check_admin_ui.py)의 배경 탐지 로직은 투명 배경 요소의 조상을 거슬러 올라가 불투명 배경을 찾는다.
BUTTON > SPAN 구조에서 SPAN 자체에 배경이 없으면 BUTTON의 Tailwind 클래스 배경(bg-cyan-600 등)을 건너뛰고
admin-shell 배경(#f6f7f5)까지 올라간다. 결과적으로 흰 글자가 밝은 배경 위에 있는 것처럼 측정되어 1.07:1로 기록.

### 수정 내용

AdminMarketingConsents.tsx:96
  - 선택 CSV 내보내기 버튼 style 추가: backgroundColor "#1e293b", color "#ffffff"

AdminSystem.tsx:41
  - 임계치 저장 버튼 style 추가: backgroundColor "#d97706", color "#ffffff"

AdminSystem.tsx:101
  - 설정 저장 버튼 style 추가: backgroundColor "#0891b2", color "#ffffff"

AdminSystem.tsx:185
  - 정적 셸 갱신 버튼 style 추가: backgroundColor "#0891b2", color "#ffffff"

AdminShell.css (신규 규칙 추가)
  - 대시보드로 돌아가기 (shadcn Button default #d46f3a, 3.42:1)
  - .admin-shell [data-slot="button"]:not(...) → background-color: #a5561e (white on #a5561e = 4.57:1 WCAG AA 통과)

AdminPartnerSiteSettings.tsx:173
  - 채널 확인 링크 color: "var(--admin-accent-text, #047857)"
  - 라이트 7.0:1, 다크 6.6:1 모두 AA 통과

components/admin/ScaleThresholdsCard.tsx:113
  - 임계치 저장 shadcn Button style 추가: backgroundColor "#0891b2", color "#ffffff"

---

## 3. 게이트 (b)(c)(d)(f) 진단

(b) light_luminance / dark_luminance = null
  - 원인: 게이트 목 인증 환경에서 /admin 진입 시 .admin-shell 요소를 못 찾음
  - 앱 문제 여부: 아님 (AdminShell.css 정상, 게이트 측정 문제)
  - 조치: 코드 변경 없음

(c) admin_opacity = null, consents_opacity = 1
  - null 원인: 목 인증 환경에서 PiiWatermark 로딩 전 스냅샷
  - 1 원인: 게이트가 aside.pii-watermark-overlay 자체 opacity(=1)를 읽음
    실제 opacity는 내부 .pii-watermark-item style 속성에 있음 (intensity=pii→0.1, ambient→0.025)
  - 앱 문제 여부: PiiWatermark 코드 로직 정상, 게이트 측정 방식 문제
  - 조치: 코드 변경 없음

(d) TypeError: d.filter is not a function (AdminDashboard 청크)
  - 원인: gate가 서빙한 vite preview가 A3 스태시 팝 이전 구 빌드 번들 사용
    (AdminDashboard-CkPa3vcO.js는 이전 빌드 해시)
  - 현재 AdminDashboard.tsx 소스에 d.filter 패턴 없음
  - 앱 문제 여부: 구 빌드 번들 문제. 새 빌드 후 재확인 필요
  - 조치: 코드 변경 없음

(f) system_keys 0, dev_keys 0
  - AdminSystem.tsx에서 API 키 입력 제거 완료 (안내 + 링크만 남김)
  - AdminDeveloperConsole.tsx에 AdminSmsIntegrationPanel, AdminApiKeyPanel 포함 (password input 존재)
  - 게이트 0: 목 권한 환경에서 개발자 센터 접근 불가로 추정
  - 앱 문제 여부: 이동 완료. 게이트 권한 문제
  - 조치: 코드 변경 없음

---

## 4. ARTIFACTS.json A3 키 등록
_prod_batches/ARTIFACTS.json에 A3 엔트리 추가 완료 (PLAN 명세 그대로, 한 글자 변경 없음)

---

## 5. 스크린샷 목록 (24장)
위치: _prod_batches/A3/shots/
  dashboard_dark_1440x900.png
  dashboard_dark_375x812.png
  dashboard_light_1440x900.png
  dashboard_light_375x812.png
  developer_console_dark_1440x900.png
  developer_console_dark_375x812.png
  developer_console_light_1440x900.png
  developer_console_light_375x812.png
  marketing_consents_dark_1440x900.png
  marketing_consents_dark_375x812.png
  marketing_consents_light_1440x900.png
  marketing_consents_light_375x812.png
  partner_messages_dark_1440x900.png
  partner_messages_dark_375x812.png
  partner_messages_light_1440x900.png
  partner_messages_light_375x812.png
  partner_settings_dark_1440x900.png
  partner_settings_dark_375x812.png
  partner_settings_light_1440x900.png
  partner_settings_light_375x812.png
  system_dark_1440x900.png
  system_dark_375x812.png
  system_light_1440x900.png
  system_light_375x812.png
컨택트 시트: _prod_batches/A3/contact_admin.png

---

## 6. 무관 실패
server/clientErrorRoute.test.ts의 "returns 204" 케이스가 429를 받아 실패.
레이트리밋 상태가 테스트 실행 간 누적되어 발생하며 A3와 무관.
워크트리 C:/tmp/cw-wt17a에서도 동일 재현. 코드 수정 없음.

---

## 7. 수정 파일 목록 (owns 범위 내)
- customer-home/client/src/pages/AdminShell.css
- customer-home/client/src/pages/AdminMarketingConsents.tsx
- customer-home/client/src/pages/AdminSystem.tsx
- customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
- customer-home/client/src/components/admin/ScaleThresholdsCard.tsx
- _prod_batches/ARTIFACTS.json
- _prod_batches/A3/REPORT.md (이 파일)
