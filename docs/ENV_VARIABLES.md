# 코웨이 시스템 환경변수 통합 분류표 (customer-home & partners-recruiting)

## 1. 3줄 요약
- **전체 현황**: 총 58개 변수 (필수 11개 / 선택 38개 / 레거시 9개)
- **customer-home**: 총 55개 변수 (필수 11개 / 선택 36개 / 레거시 8개)
- **partners-recruiting**: 총 20개 변수 (필수 5개 / 선택 7개 / 레거시 8개)

---

## 2. Vercel 프로덕션 배포 최소 필수 환경변수 목록

### ① customer-home (고객용 홈투어 & 관리자) 최소 필수 (11개)
1. `JWT_SECRET` (32자 이상, 세션 암호화)
2. `FIREBASE_SERVICE_ACCOUNT_JSON` (파싱 가능한 서비스 계정 JSON)
3. `PARTNER_PORTAL_SECRET` (32자 이상, 매직링크 토큰 서명)
4. `UPSTASH_REDIS_REST_URL` (Redis 엔드포인트 URL)
5. `UPSTASH_REDIS_REST_TOKEN` (Redis REST 토큰)
6. `SENSITIVE_ENVELOPE_KEY` (base64 32바이트, PII 봉투 암호화)
7. `CALENDAR_FEED_SECRET` (32자 이상, 캘린더 피드 서명)
8. `IP_HASH_SECRET` (32자 이상, IP 해시 익명화 솔트)
9. `CRON_SECRET` (32자 이상, 크론 인증 토큰)
10. `VITE_FIREBASE_API_KEY` (클라이언트 관리자 로그인)
11. `VITE_FIREBASE_PROJECT_ID` (클라이언트 Firebase 프로젝트 식별)

### ② partners-recruiting (파트너스 모집) 최소 필수 (5개)
1. `FIREBASE_SERVICE_ACCOUNT_JSON` (Firestore 접근)
2. `SUPABASE_URL` (이벤트/분석 수집)
3. `SUPABASE_SERVICE_ROLE_KEY` (분석 적재 서버 권한)
4. `UPSTASH_REDIS_REST_URL` (분산 레이트리밋)
5. `UPSTASH_REDIS_REST_TOKEN` (분산 레이트리밋 토큰)

---

## 3. 환경변수 상세 분류표

| 변수명 | 앱 | 분류 | 용도 한 줄 | 없을 때 동작 | 근거 file:line |
| --- | --- | --- | --- | --- | --- | --- |
| `CALENDAR_FEED_SECRET` | customer | 필수 | 방문 및 설치 캘린더 피드(ICS) 서명 시크릿 (32자 이상) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:38 |
| `CRON_SECRET` | customer | 필수 | Vercel 크론 작업 실행 승인 Bearer 시크릿 (32자 이상) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:40 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | 공통 | 필수 | Firebase Admin SDK 서비스 계정 자격증명 JSON | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:6 |
| `IP_HASH_SECRET` | customer | 필수 | 방문자/지원자 IP 단방향 해시 및 익명화 솔트 (32자 이상) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:39 |
| `JWT_SECRET` | customer | 필수 | 관리자 세션 쿠키 서명 및 JWT 암호화 키 (32자 이상) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:5 |
| `PARTNER_PORTAL_SECRET` | customer | 필수 | 파트너스 매직링크 전용 포털 토큰 서명 키 (32자 이상) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:34 |
| `SENSITIVE_ENVELOPE_KEY` | customer | 필수 | 고객 개인정보(PII) 봉투 암호화 키 (base64 인코딩 32바이트) | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:37 |
| `SUPABASE_SERVICE_ROLE_KEY` | 공통 | 필수 | Supabase Service Role 키 (서버 분석 적재 권한) | partners: 기동 실패(throw) / customer: 분석 비활성 | partners-recruiting/server/_core/env.ts:5 |
| `SUPABASE_URL` | 공통 | 필수 | Supabase 프로젝트 REST API 엔드포인트 URL | partners: 기동 실패(throw) / customer: 분석 비활성 | partners-recruiting/server/_core/env.ts:4 |
| `UPSTASH_REDIS_REST_TOKEN` | 공통 | 필수 | Upstash Redis REST API 인증 토큰 | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:36 |
| `UPSTASH_REDIS_REST_URL` | 공통 | 필수 | Upstash Redis REST API 엔드포인트 URL | 기동 실패(throw) / API 503 | customer-home/server/_core/env.ts:35 |
| `BUILT_IN_FORGE_API_KEY` | 공통 | 레거시 | 레거시 백엔드 Forge 플랫폼 API 인증 키 | 레거시 호출 비활성 | customer-home/server/_core/env.ts:32 |
| `BUILT_IN_FORGE_API_URL` | 공통 | 레거시 | 레거시 백엔드 Forge 플랫폼 API 엔드포인트 URL | 레거시 호출 비활성 | customer-home/server/_core/env.ts:31 |
| `OAUTH_SERVER_URL` | 공통 | 레거시 | Manus OAuth 인증 서버 URL (Firebase Auth로 대체) | 기동 경고 출력, OAuth 사용 불가 | customer-home/server/_core/env.ts:11 |
| `OWNER_OPEN_ID` | 공통 | 레거시 | Manus OAuth 총괄 관리자 식별자 (Firebase Auth로 대체) | 해당 식별자 기반 권한 부여 비활성 | customer-home/server/_core/env.ts:12 |
| `SENTRY_DSN` | 공통 | 레거시 | 서버 Sentry DSN (C5 자체 오류 수집 체계로 대체) | 콘솔 로깅 폴백 | customer-home/server/_core/env.ts:19 |
| `VITE_FRONTEND_FORGE_API_KEY` | 공통 | 레거시 | 프론트엔드 Forge 지도 API 인증 키 | 정적 지도 대체 폴백 | customer-home/client/src/components/Map.tsx:89 |
| `VITE_FRONTEND_FORGE_API_URL` | 공통 | 레거시 | 프론트엔드 Forge 지도 API URL | 정적 지도 대체 폴백 | customer-home/client/src/components/Map.tsx:91 |
| `VITE_OAUTH_PORTAL_URL` | customer | 레거시 | Manus OAuth 웹 로그인 포털 URL (Firebase Auth로 대체) | 미사용 | customer-home/client/src/const.ts:16 |
| `VITE_SENTRY_DSN` | partners | 레거시 | 클라이언트 Sentry DSN (C5 자체 오류 수집 체계로 대체) | 콘솔 로깅 폴백 | partners-recruiting/client/src/lib/monitoring.ts:3 |
| `CANONICAL_ORIGIN` | customer | 선택 | SEO 및 공유 링크용 캐노니컬 기본 도메인 URL | 요청 헤더 호스트 기반 자동 결정 | customer-home/server/_core/env.ts:17 |
| `CSP_ENFORCE` | customer | 선택 | Content-Security-Policy 차단 강제 활성화 플래그 | Report-Only 모드로 동작 (위반 수집만 수행) | customer-home/shared/csp.ts:44 |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | customer | 선택 | Firebase Admin 서비스 계정 이메일 (분임 폴백) | JSON 파싱 값 사용 | customer-home/server/_core/env.ts:8 |
| `FIREBASE_ADMIN_PRIVATE_KEY` | customer | 선택 | Firebase Admin 서비스 계정 비공개 키 (분임 폴백) | JSON 파싱 값 사용 | customer-home/server/_core/env.ts:9 |
| `FIREBASE_CLIENT_EMAIL` | customer | 선택 | Firebase Admin 서비스 계정 이메일 (분임 폴백) | JSON 파싱 값 사용 | customer-home/server/_core/env.ts:8 |
| `FIREBASE_PRIVATE_KEY` | customer | 선택 | Firebase Admin 서비스 계정 비공개 키 (분임 폴백) | JSON 파싱 값 사용 | customer-home/server/_core/env.ts:9 |
| `FIREBASE_PROJECT_ID` | 공통 | 선택 | Firebase 프로젝트 식별자 (서버 폴백) | VITE_FIREBASE_PROJECT_ID 또는 JSON 값 사용 | customer-home/server/_core/env.ts:10 |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | customer | 선택 | Firebase 서비스 계정 키 파일 경로 또는 내용 폴백 | JSON 파싱 값 사용 | customer-home/server/_core/env.ts:7 |
| `FSDB_POOL_MAX` | customer | 선택 | Firestore 호환 Supabase 풀 최대 연결 수 (기본값 1) | 기본값 1 적용 | customer-home/server/_core/env.ts:33 |
| `FIRESTORE_EMULATOR_HOST` | customer | 선택 | 로컬 Firestore 에뮬레이터 주소 (관리자 QA 레인 전용, 예: 127.0.0.1:8080). Firestore 트래픽만 에뮬레이터로 감 — Auth·R2·Supabase는 실서비스 | 프로덕션 Firestore 사용 | customer-home/server/_core/env.ts:18 |
| `GCLOUD_PROJECT` | customer | 선택 | Google Cloud 플랫폼 프로젝트 ID 폴백 | FIREBASE_PROJECT_ID 값 사용 | customer-home/server/_core/env.ts:10 |
| `DATA_PRIMARY` | 공통 | 선택 | 저장소 주 대조·경고 전용, 쓰기 판정 미사용 | 경고 없음 | customer-home/server/_core/env.ts:34 |
| `MFA_ENFORCE` | customer | 선택 | 관리자 2단계 인증(MFA) 강제 여부 | 프로덕션 기본 강제 적용 | customer-home/server/_core/env.ts:19 |
| `MFA_SETUP_GRACE_UNTIL` | customer | 선택 | 관리자 MFA 설정 유예 마감일 (YYYY-MM-DD) | 유예 없이 즉시 강제 | customer-home/server/_core/env.ts:41 |
| `NODE_ENV` | 공통 | 선택 | 런타임 환경 모드 (production / development / test) | development 모드로 동작 | customer-home/server/_core/env.ts:14 |
| `OWNER_EMAILS` | customer | 선택 | 시스템 총괄 관리자 이메일 목록 (쉼표 구분) | 기본 등록 관리자만 권한 부여 | customer-home/server/_core/env.ts:13 |
| `PORT` | 공통 | 선택 | HTTP 서버 수신 포트 | 기본 포트 3000 사용 | customer-home/server/_core/env.ts:16 |
| `QA_LANE` | customer | 선택 | QA 격리 레인 모드 활성화 플래그 (기본값 false) | 프로덕션 표준 모드로 동작 | customer-home/server/_core/env.ts:35 |
| `R2_ACCESS_KEY_ID` | customer | 선택 | Cloudflare R2 스토리지 Access Key ID | 기동 경고 출력, 관리자 이미지 업로드 비활성 | customer-home/server/_core/env.ts:22 |
| `R2_ACCOUNT_ID` | customer | 선택 | Cloudflare R2 스토리지 계정 ID | 기동 경고 출력, 관리자 이미지 업로드 비활성 | customer-home/server/_core/env.ts:21 |
| `R2_BUCKET_NAME` | customer | 선택 | Cloudflare R2 버킷명 | 기본값 `coway-assets` 사용 | customer-home/server/_core/env.ts:24 |
| `R2_PRIVATE_BUCKET_NAME` | customer | 선택 | 서류 전용 Cloudflare R2 비공개 버킷명 | 미설정 시 서류 업로드 실패 (공개 버킷 대체 안 함) | customer-home/server/_core/env.ts:28 |
| `R2_PRIVATE_ACCESS_KEY_ID` | customer | 선택 (비밀) | 서류 전용 Cloudflare R2 Access Key ID | 미설정 시 서류 업로드 실패 (공개 버킷 대체 안 함) | customer-home/server/_core/env.ts:29 |
| `R2_PRIVATE_SECRET_ACCESS_KEY` | customer | 선택 (비밀) | 서류 전용 Cloudflare R2 Secret Access Key | 미설정 시 서류 업로드 실패 (공개 버킷 대체 안 함) | customer-home/server/_core/env.ts:30 |
| `R2_PUBLIC_URL` | customer | 선택 | Cloudflare R2 CDN 퍼블릭 서빙 도메인 URL | 내부 스토리지 프록시(/manus-storage) 폴백 | customer-home/server/_core/env.ts:25 |
| `R2_SECRET_ACCESS_KEY` | customer | 선택 | Cloudflare R2 스토리지 Secret Access Key | 기동 경고 출력, 관리자 이미지 업로드 비활성 | customer-home/server/_core/env.ts:23 |
| `SUPABASE_DB_CA` | customer | 선택 | Supabase PostgreSQL 연결용 CA 인증서 PEM (비밀, 기본값 없음) | 프로덕션 기본 CA 또는 시스템 CA 사용 | customer-home/server/_core/env.ts:32 |
| `SUPABASE_DB_URL` | customer | 선택 | Supabase PostgreSQL 연결 문자열 (비밀, 기본값 없음) | 미설정 시 getPool 호출 시 UNAVAILABLE 오류 발생 | customer-home/server/_core/env.ts:31 |
| `VITE_APP_ID` | 공통 | 선택 | 클라이언트 애플리케이션 식별자 | 기본 앱 설정 사용 | customer-home/server/_core/env.ts:4 |
| `VITE_BUILD_ID` | customer | 선택 | 빌드 고유 식별자 (클라이언트 모니터링/캐시용) | "dev" 문자열 사용 | customer-home/client/src/lib/monitoring.ts:115 |
| `VITE_CUSTOMER_SITE_URL` | partners | 선택 | 고객용 사이트 URL (파트너 레거시 링크 301 리다이렉트용) | "http://localhost:5173" 사용 | partners-recruiting/server/index.ts:19 |
| `VITE_FIREBASE_API_KEY` | customer | 선택 | Firebase 웹 클라이언트 API 키 (관리자 로그인에 필요) | 공개 홈 정상 렌더, 관리자 로그인 시 오류 | customer-home/client/src/lib/firebase.ts:6 |
| `VITE_FIREBASE_APP_ID` | customer | 선택 | Firebase 웹 클라이언트 App ID | 기본 클라이언트 식별자 미연동 | customer-home/client/src/lib/firebase.ts:11 |
| `VITE_APPCHECK_DEBUG_TOKEN` | customer | 선택 | 로컬 개발용 App Check 디버그 토큰(Firebase 콘솔에 등록한 값) | 로컬 개발에서 App Check 미적용 | customer-home/client/src/lib/firebase.ts:17 |
| `VITE_FIREBASE_AUTH_DOMAIN` | customer | 선택 | Firebase Auth 인증 도메인 | 기본 도메인 연동 | customer-home/client/src/lib/firebase.ts:7 |
| `VITE_FIREBASE_MEASUREMENT_ID` | customer | 선택 | Google Analytics GA4 측정 ID | GA4 분석 수집 비활성 | customer-home/client/src/lib/firebase.ts:12 |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | customer | 선택 | Firebase Cloud Messaging 발신자 ID | 푸시 알림 비활성 | customer-home/client/src/lib/firebase.ts:10 |
| `VITE_FIREBASE_PROJECT_ID` | 공통 | 선택 | Firebase 프로젝트 식별자 (클라이언트 SDK 초기화) | 클라이언트 SDK 초기화 실패 | customer-home/server/_core/env.ts:10 |
| `VITE_FIREBASE_STORAGE_BUCKET` | customer | 선택 | Firebase Storage 기본 버킷 URL | 스토리지 기능 비활성 | customer-home/client/src/lib/firebase.ts:9 |
| `VITE_R2_PUBLIC_URL` | customer | 선택 | 클라이언트 측 R2 CDN 퍼블릭 서빙 도메인 URL | 내부 스토리지 프록시 폴백 | customer-home/client/src/lib/productImageUrl.ts:40 |
| `VITE_PARTNERS_SITE_URL` | customer | 선택 | 파트너스(세컨드잡) 사이트 주소 — 관리자 캠페인 링크에 사용 | https://good.cowaygoodlife.kr | customer-home/client/src/lib/campaignText.ts:1 |
| `VITE_SUPABASE_ANON_KEY` | customer | 선택 | Supabase 프론트엔드 공개 익명 키 | 클라이언트 직접 Supabase 접근 비활성 | customer-home/server/_core/env.ts:29 |
| `VERCEL_SPEND_WEBHOOK_SECRET` | customer | 선택 (비밀) | Vercel 지출 웹훅 서명 검증 시크릿 (비밀) | 미설정 시 웹훅 수신 503 반환 | customer-home/server/_core/env.ts:48 |
| `PARTNER_CONTRACT_WEBHOOK_SECRET` | customer | 선택 (비밀) | 외주 전자계약 웹훅 서명 검증 시크릿 | 미설정 시 웹훅 수신 503 | customer-home/server/_core/env.ts:51 |
| `VERCEL_TEAM_ID` | customer | 선택 | Vercel 팀 식별자 (웹훅 payload 일치 검증) | 미설정 시 팀 ID 검증 생략 | customer-home/server/_core/env.ts:49 |
