# 코웨이 지점 파트너스 리크루팅 시스템 엔지니어링 표준

> **적용 범위**: 파트너스 모집 모바일 퍼스트 랜딩, 24시 챗봇, 부수입 계산기, 카카오 싱크 퍼널, 지점 리드 CRM

---

## 🔒 1. 핵심 비즈니스 보안 & 규제 준수 규격

1. **지점 스코프 & 추천인 코드(`rc`) 귀속 무결성**
   - `?rc=<코드>` 유입 시 30일 쿠키/세션으로 유지되며, 퍼널 제출 시 서버에서 코드 소유권 및 지점 귀속을 교차 검증.
   - 지점 관리자는 자기 지점 리드만 조회 가능 (`branch_id` 격리 3중 방어).

2. **개인정보 5년 보관 & 자동 파기 파이프라인**
   - 전자상거래법 및 마케팅 동의 기준 **5년간 안전 보관 (AES-256-GCM 암호화)**.
   - 5년 만료 및 동의 철회 건은 매일 자정 Cron을 통한 Soft Delete -> 30일 후 PII 물리 파기(Hard Delete).
   - 마케팅 동의자 전용 탭(`/admin/marketing`)에서만 타겟 추출 및 철회 즉시 반영.

3. **Vercel 분산 레이트리밋 & SMS 서킷 브레이커**
   - Upstash Redis 기반 Sliding Window 레이트리밋 (전화번호 시간당 5회, IP 시간당 20회).
   - 10분간 연속 실패 50건 이상 등 이상 트래픽 감지 시 SMS 발송 일시 차단 + Slack 비상 알림.

4. **공정위 및 방문판매법 컴플라이언스**
   - 수익 수치는 하드코딩 금지 및 기준 시점 각주 필수.
   - 부수입 계산기는 관리자 CMS 단가 연동 및 **"기본 수수료 예시" 면책 문구 고정**.
   - 파트너스 공유 링크에 경제적 이해관계 고지 문구 자동 포함.

---

## 📐 2. 코딩 & 품질 규칙

1. **Karpathy 4대 원칙**: Think First, Simplicity First, Surgical Changes, Goal-Driven.
2. **200줄 단일 책임 원칙**: 모든 신규/수정 파일 200줄 이하 엄격 유지.
3. **TypeScript Strict Mode 100%**: `tsc --noEmit` 0 Errors 전제.
4. **Anti-! 규칙**: 컴파일 강제 넘기기용 `!` 연산자 전면 금지 -> 옵셔널 체이닝/널 병합/타입 가드 사용.
5. **i18n 다국어 자동 적용**: 신규 UI 컴포넌트 생성 시 다국어 키 체계 즉시 적용.
6. **서버 컴포넌트(RSC) & 클라이언트 컴포넌트 분리**: 랜딩은 RSC 정적 생성, 퍼널/인터랙션은 Client Component 분리.

---

## 🔄 3. 워크플로우 & 실행 주체 분업

- **Claude Code**: 조사·설계·계획(`PLAN.md`) 수립 담당.
- **Antigravity CLI (agy)**: 실제 코드 작성, 테스트 검증, 원격 `git push` 및 배포 실행 담당.
- **0-에러 직접 검증 (Verify-Don't-Trust)**: `npm run check`, `npm test`, `npm run build` 직접 통과 확인 필수.

---

## 규칙 모듈 (Claude Code용 자동 로드)
Antigravity는 상위 폴더 `.agents/rules/`를 트리거로 로드하고, Claude Code는 여기서 import한다.
검증 명령: `npm run check && npm run test && npm run build`.

@.agents/rules/common-security.md
@.agents/rules/common-gateguard.md
@../.agents/rules/handoff.md
@../.agents/rules/dispatch-discipline.md

