# GA4 DebugView 검증 가이드 (PL-C1)

> **문서 목적**: 출시 전 프리뷰 환경에서 Google Analytics 4 (GA4) 이벤트가 정상 수집되는지 Google Analytics 콘솔의 `DebugView`를 통해 실시간으로 검증하는 절차서입니다.

---

## 1. 사전 준비 및 DebugView 활성화 방법

GA4는 일반 환경에서 배칭(Batching)으로 인해 이벤트가 10~30분 뒤에 집계됩니다. 실시간 검증을 위해 **DebugView** 모드를 활성화해야 합니다.

### 방법 A: URL 파라미터 활용 (가장 간편)
1. 브라우저에서 대상 페이지 접속 시 주소창 뒤에 `?debug_mode=true`를 붙여 접속합니다.
   - 예시: `https://coway.cowaygoodlife.kr/?debug_mode=true`
   - 예시: `http://localhost:3000/?debug_mode=true`

### 방법 B: Chrome 확장 프로그램 활용
1. Chrome 웹 스토어에서 **Google Analytics Debugger**를 설치합니다.
2. 확장 프로그램 아이콘을 클릭하여 `ON` 상태로 변경합니다.
3. 콘솔 탭을 열면 `gtag`가 전송하는 모든 페이로드가 실시간 로깅됩니다.

---

## 2. GA4 콘솔 DebugView 확인 위치

1. [Google Analytics 콘솔](https://analytics.google.com/) 접속
2. 속성 선택: 측정 ID `G-YHK3C9JT0Y`
3. 좌측 하단 **관리(Admin)** → **데이터 표시** → **DebugView** 진입
4. 디버그 기기(Debug Device) 목록에서 본인의 브라우저/기기를 선택

---

## 3. 검증 대상 3대 핵심 이벤트

DebugView의 실시간 타임라인에서 아래 3가지 이벤트가 정확한 시점에 인입되는지 확인합니다.

### ① `page_view` (가림 처리된 페이지뷰)
- **발생 시점**: 사이트 첫 진입 및 라우트 이동 시
- **확인 파라미터**:
  - `page_path`: 쿼리 스트링(`?phone=...`) 및 해시(`#...`)가 완전히 제거되었는지 확인
  - `page_location`: URL 토큰(예: `/confirm/:token`, `/my-consultation/:token`)이 마스킹되어 원본 토큰이 노출되지 않는지 확인
- **보안 점검**: 파라미터에 고객 전화번호, 이름 등 PII가 일절 포함되지 않아야 함

### ② `generate_lead` (상담 접수 완료)
- **발생 시점**: 상담 접수 폼(빠른 상담, 모달, 프로모션 등) 제출 후 **백엔드 서버 성공 응답 수신 시점(onSuccess)**
- **확인 파라미터**:
  - `source`: 화면 식별자 (예: `store_consult_modal`, `home_quick_consult`, `promo_...`, `home_dialog`)
- **차단 및 중복 방지 확인**:
  - 상담 ID, 고객 성명, 전화번호는 GA4 페이로드에 포함되지 않음
  - 허니팟(website 봇 입력) 제출 시 이벤트 전송 차단 확인
  - 중복 접수(`isDuplicate: true`) 시 이벤트 미전송 확인
  - 동일 상담건 새로고침/중복 콜백 시 `sessionStorage`에 의해 1회만 전송되는지 확인

### ③ `contact_click` (연락처 클릭)
- **발생 시점**: 상단 헤더, 모바일 메뉴, 플로팅 바의 전화/카카오 링크 클릭 시
- **확인 파라미터**:
  - `method`: `"phone"` 또는 `"kakao"`
  - `location`: `"store_header"`, `"store_mobile_menu"`, `"store_floating_contact"`

---

## 4. 문제 발생 시 점검 체크리스트

1. **브라우저 콘솔 확인**: 광고 차단 확장 프로그램(AdBlock, uBlock 등)이 활성화되어 있으면 `googletagmanager.com` 요청이 차단됩니다. 차단을 해제하고 테스트하세요.
2. **CSP 오류 확인**: 콘솔에 `Content Security Policy` 위반 경고가 없는지 확인합니다. (shared/csp.ts 및 vercel.json에 GA 도메인이 허용되어 있어야 함)
3. **네트워크 탭 확인**: `collect?v=2...` 요청이 `google-analytics.com`으로 200/204 응답을 반환하는지 확인합니다.
