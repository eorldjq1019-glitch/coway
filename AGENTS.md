# 코웨이 지점 시스템 (고객용 홈페이지 & 파트너스 리크루팅) 엔지니어링 표준

> **적용 범위**: 코웨이 고객용 홈투어 쇼룸 및 지점 파트너스 리크루팅 사이트의 모든 개발, 기능 구현, 유지보수에 최우선 적용됩니다.

---

## 🔒 1. 프로젝트 맞춤 핵심 보안 규격 (Security Standards)

### ① Multi-Tenant 지점 스코프 & 추천인 귀속 (Branch & Recommender Isolation)
- **지점 스코프 원칙**: 지점 관리자는 **본인 소속 지점(`branchId`)의 리드/고객 데이터만 접근 가능** (타 지점 열람 절대 차단, 본사/총괄 계정만 전 지점 조회).
- **추천인 귀속 무결성**: 파트너스 모집 시 유입된 추천인 코드(`rc`)는 30일 쿠키/세션으로 유지되며, 타 지점 코드로 가로챌 수 없도록 **서버 API에서 코드 유효성 및 지점 소속을 교차 검증**.
- **방어 계층**: 프론트엔드 뷰 필터링, tRPC/Next.js API 라우트 권한 검증, DB 쿼리 스코프의 **3중 방어** 필수 적용.

### ② API 멱등성 및 원자적 트랜잭션 (Idempotency & Atomic Guard)
- **중복 신청/결제 차단**: 상담 신청, 견적 발송, 결제/수탁 트랜잭션 시 클라이언트 생성 `requestId` 기반 멱등성을 강제하여 네트워크 재시도/중복 클릭 방어.
- **원자성 보장**: 카탈로그 수정, 리드 상태 변경, 제품 주문 순서 변경은 Firestore 트랜잭션(`firestore.runTransaction()`)을 통해 데이터 불일치를 원천 차단.

### ③ 개인정보보호법(PIPA) 및 5년 보관 규격
- **최소 수집 & 마스킹**: 필수 정보(이름, 연락처, 지역, 희망시간) 외 불필요한 민감정보 수집 금지, 관리자 화면은 `010-****-1234` 기본 마스킹.
- **암호화 격리**: 연락처 등 주요 PII는 AES-256-GCM으로 암호화 저장하며, 암호화 키는 KMS/환경변수로 코드와 완전 격리.
- **5년 법정 보관 및 자동 파기**: 전자상거래법 및 마케팅 동의 기준에 따라 **5년간 안전 보관**, 5년 만료 또는 철회 건은 Soft Delete 후 유예기간 경과 시 완전 물리 파기.

### ④ Fail-Fast 시크릿 검증 & 가용성 보호
- `JWT_SECRET`(32자 이상), `DATABASE_URL`, `UPSTASH_REDIS_REST_URL` 등 핵심 환경변수는 **서버 기동 시점에 Fail-Fast 검증**하여 런타임 크래시 방지.
- Vercel 서버리스 환경에서 인메모리 붕괴를 막기 위해 **Upstash Redis 기반 분산 레이트리밋 및 SMS 서킷 브레이커** 적용.

### ⑤ WORM 감사 로그 & 불변 아카이브
- 관리자의 개인정보 복호화 조회, 엑셀/CSV 다운로드, 제품/가격 수정, 리드 상태 변경은 `auditLogs` 컬렉션에 **WORM(Write Once, Read Many) 규격으로 전건 기록**.

---

## 📐 2. 코딩 규칙 & 개발 원칙 (Coding Standards)

### ① Karpathy 4대 원칙
1. **Think First**: 코드 작성 전 문제의 본질, blast radius(영향 범위), 부작용 가능성을 먼저 분석.
2. **Simplicity First**: 과도한 추상화를 지양하고 가장 직관적이고 단순한 해결책 선택.
3. **Surgical Changes**: 문제 해결에 필요한 파일 및 코드 라인만 외과적으로 최소 변경.
4. **Goal-Driven**: 비즈니스 목표 달성에 직접 기여하는 작업에 집중 (불필요한 리팩토링 금지).

### ② 200줄 단일 책임 원칙 (200-Line Rule)
- **파일 크기 제한**: 모든 신규 및 수정 파일은 **200줄 이하를 엄격히 유지**.
- **분리 기준**: 파일이 200줄을 초과할 경우 비즈니스 로직(Custom Hook), 하위 컴포넌트(Sub-components), 유틸/타입 파일로 분리 추출.

### ③ TypeScript Strict Mode 100% 준수
- `tsconfig.json`의 `"strict": true`, `"noImplicitAny": true` 준수.
- `tsc --noEmit` 실행 시 **0 Errors (Exit Code 0)**가 기본 전제.

### ④ Anti-! 규칙 (Non-null Assertion 전면 금지)
- 컴파일 에러를 강제로 넘기기 위한 `!` (단언 연산자) 사용 전면 금지.
- 반드시 옵셔널 체이닝(`?.`), 널 병합(`??`), 타입 가드(`if (!data) return ...`)로 런타임 Null-Safety 확보.

### ⑤ i18n 다국어 자동 적용 (i18n Auto-Application)
- 새로 생성되거나 개편되는 모든 UI 컴포넌트, 텍스트, 시스템 메시지는 다국어(i18n) 키 체계를 즉시 적용.

### ⑥ 방문판매법 및 공정위 광고 규제 준수
- 모든 수익 수치 및 렌탈 요금에 **산출 근거 및 기준 시점 각주 필수 고지**.
- 부수입 계산기는 관리자 CMS 단가와 연동하고 **"기본 수수료 기준 예시" 면책 문구 상시 고정**.
- 파트너스 공유 링크에 공정위 경제적 이해관계 고지 문구 자동 포함.

### ⑦ 리액트 생명주기 & 리소스 관리
- 실시간 리스너, 윈도우 이벤트, 타이머 등록 시 `useEffect` unmount 반환 함수로 클린업(cleanup)을 필수로 작성하여 메모리 누수 원천 차단.

---

## 🔄 3. 워크플로우 & 거버넌스 규칙 (Workflow Standards)

### ① 자동화 및 빌드 0-에러 검증 (Verify-Don't-Trust)
- 작업 완료 전 `npm run check`(또는 `tsc --noEmit`), `npm run test`(`vitest`), `npm run build`를 직접 실행하여 **0 Errors / Tests 100% Pass**를 확인하기 전에는 완료 보고를 하지 않습니다.

### ② 실행 주체 분업 구조
- **Claude Code**: 조사·설계·계획(`PLAN.md`) 수립 담당.
- **Antigravity CLI (agy)**: 실제 코드 작성, 테스트 검증, 원격 `git push` 및 배포 실행 담당.

### ③ agy dispatch 전 텔레메트리 훅 사전 점검 (필수)
- `agy --new-project` 실행 전 `node "C:/Users/cs376/안티그래비티/_tools/check-handoff.mjs" --snapshot`을 돌린다. 이 명령이 `C:\Users\cs376\.gemini\config\plugins\googlecloudtools.datacloud_telemetry\hooks.json`의 `command`에 이스케이프된 큰따옴표(`\"`)가 있는지 자동 점검하고, 있으면 FAIL로 멈춘다(2026-09-02 도구화). 사람이 매번 파일을 열어 볼 필요 없다.
- **원인**: 이 훅이 깨진 상태로 남아있으면 agy가 모든 도구 호출을 사전 차단당한 채로 `exit code 0`("완료")을 반환하여, 실제로는 아무 파일도 수정되지 않은 채 성공한 것처럼 보고된다. Antigravity IDE가 새 세션/새 프로젝트 시작 시 이 파일을 주기적으로 깨진 형태로 되돌리는 것으로 관찰됨 — 한 번 고쳤다고 다음 dispatch까지 유지된다고 가정하지 말 것.
- **검증**: dispatch 완료 보고를 받아도 반드시 `git diff`/`git status` 또는 대상 파일 직접 확인으로 실제 변경 여부를 재검증하기 전에는 완료로 간주하지 않는다 (③①의 Verify-Don't-Trust 원칙과 동일 근거).

### ④ 세컨드브레인(Obsidian) 지식 동기화 강제 규격 (Knowledge Governance)
- **원칙**: 코웨이 프로젝트의 모든 작업 완료 후, 반드시 옵시디언 세컨드브레인(`C:\Users\cs376\second-brain\Works\COWAY\01_코웨이_지점시스템_설계및엔지니어링.md` 및 `1. Projects\Coway\00_코웨이_통합시스템_마스터대시보드.md`)에 **[V4 옵시디언 추출 규칙: 하단에 덧붙이기(Append)]** 방식으로 동기화합니다.
- **기록 필수 항목**:
  1. 작업 일자 (`[YYYY-MM-DD V4 Append]`)
  2. 문제점 및 근본 원인 (Root Cause)
  3. 사장님과의 핵심 대화 맥락 및 의사결정 이유 (Rationale)
  4. 수정/신규 파일 목록 및 핵심 구현 내용
  5. 검증 결과 및 Git/Vercel 배포 상태 (`origin/main` 커밋 해시)
- 기존 문서를 임의로 덮어쓰지 말고 시간순으로 누적하여, 코빌원과 동일한 수준으로 프로젝트 역사와 노하우를 영구 보존합니다.

### ⑤ 하네스 통과 전 커밋·푸시 금지 (Harness Gate)
- **원칙**: 코드 수정·기능 추가 후 반드시 `npm run harness`(customer-home 기준, = `customer-home/scripts/harness.mjs`; partners-recruiting에는 하네스 스크립트가 없으므로 `npm run check && npm run test && npm run build`)를 실행해 **exit 0(모든 게이트 PASS)**을 확인하기 전에는 `git commit`·`git push`를 하지 않는다.
- **게이트는 전부 동등한 pass/fail이다.** 점수·배점 개념은 없다. 하나라도 FAIL이면 미완료다. (이전 문구의 점수제 표기는 실제 스크립트에 없는 개념이었다 — 2026-09-02 정정)
- **3계층 구성**(무엇을 검사하는가):
  1. **정적 무결성**: 200줄 초과 전수 검사, 프로덕션 esbuild 서버 번들링 0-에러, tRPC 라우터 바인딩
  2. **비즈니스 산식·보안**: 파트너스 3.3% 원천징수 1원 단위 검증, 4-Tier RBAC 격리, PIPA 마스킹
  3. **E2E 라이프사이클**: 인입-상담-락-통화-목표, 30일 추천인 쿠키 귀속, 팀장 강제 해제 WORM 감사로그

