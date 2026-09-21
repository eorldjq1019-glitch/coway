# 코웨이 고객용 홈페이지 (렌탈 홈투어 쇼룸) 엔지니어링 표준

> **적용 범위**: 고객용 인터랙티브 홈투어, 렌탈 플랜 바스켓, 상담 예약 퍼널, 관리자 카탈로그/CRM 시스템

---

## 🔒 1. 핵심 보안 & 아키텍처 규격
> 상세 규격은 [.agents/rules/security-architecture.md](file:///.agents/rules/security-architecture.md) 참조

## 📐 2. 코딩 & 품질 규칙
> 상세 규격은 [.agents/rules/coding-standards.md](file:///.agents/rules/coding-standards.md) 참조

## 🔄 3. 검증 게이트 (Verify-Don't-Trust)
> 상세 규격은 [.agents/rules/verification-gates.md](file:///.agents/rules/verification-gates.md) 참조

## 📋 4. PLAN.md 이관 계약 규격 (Planner → Executor Handoff Contract)
> 상세 규격은 [../.agents/rules/handoff.md](file:///../.agents/rules/handoff.md) 참조

---

## 규칙 모듈 (Claude Code용 자동 로드)

아래는 Antigravity가 트리거 기반으로 선택 로드하는 규칙들이며,
Claude Code는 `.agents/rules/`를 직접 읽지 못하므로 여기서 import 한다.

@.agents/rules/coding-standards.md
@.agents/rules/security-architecture.md
@.agents/rules/verification-gates.md
@.agents/rules/common-security.md
@.agents/rules/common-gateguard.md
@../.agents/rules/handoff.md
@../.agents/rules/dispatch-discipline.md

