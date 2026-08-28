---
title: 코웨이 지점 시스템 (고객용 홈투어 & 파트너스 리크루팅) 엔지니어링 표준 및 고도화 기록
tags:
  - coway
  - second-brain
  - architecture
  - security
  - refactoring
date: 2026-08-21
updated: 2026-08-21
status: completed
---

# 코웨이 지점 시스템 (고객용 홈투어 & 파트너스 리크루팅) 엔지니어링 표준 및 고도화 기록

## 1. 프로젝트 개요 및 분업 아키텍처
- **목적**: 코웨이 지점 맞춤형 고객 홈투어 렌탈 쇼룸(상담 퍼널) 및 파트너스 리크루팅 시스템 구축.
- **프로젝트 물리적 분리 구조**:
  - `코웨이 고객용 홈페이지` (React + Vite + Drizzle ORM MySQL + tRPC)
  - `코웨이 파트너스 리크루팅` (Next.js App Router + Drizzle + Upstash Redis)
- **작업 분업 체계**: Claude Code(조사/설계/PLAN.md) + Antigravity CLI(코드 구현/0-에러 검증/배포).

---

## 2. 주요 의사결정 및 대화 요약 (Context & Rationale)

### ① PII 법정 보관 기간: 5년 보관 및 자동 파기
- **배경**: 초기 초안 90일 파기 규정에 대해 전자상거래법 및 개인정보보호법(마케팅 동의 기준) 검토 요청.
- **결정**: 전자상거래 계약/상담 데이터 기준 5년 법정 보관이 합법적이며 비즈니스에 부합함을 확인하고 5년 보관 파이프라인으로 전면 확정.

### ② PG 결제 검증 조항 배제 (도메인 최적화)
- **배경**: 코빌원 전사 룰의 PG 결제(포트원/토스) 검증 조항이 포함되어 있었음.
- **결정**: 코웨이 시스템은 직접 PG 결제를 태우는 쇼핑몰이 아니라 렌탈 상담 접수/파트너스 리드 수집 시스템이므로, 결제 조항을 배제하고 **상담 신청 멱등성(`requestId`) 및 카탈로그 DB 단일 진실 공급원(SSOT)**으로 대체.

### ③ 8대 핵심 보안 수칙 검증 (Verify-Don't-Trust)
1. `.env` 및 Git 격리: `.gitignore`로 완전 격리 (노출 0건).
2. 프론트엔드 비밀키 노출 차단: `server/` 라우터로만 DB/JWT 실행.
3. Fail-Fast 시크릿 가드: `JWT_SECRET` 32자 미만 시 기동 차단.
4. 키/세션 만료: 고객 포털 토큰 30일 단축, SMS 인증 3분 만료.
5. RLS 및 화이트리스트: 고객 포털(`/my-consultation/:token`) 응답 시 내부 CRM 메모 및 민감 필드 원천 차단.

---

## 3. 200줄 단일 책임 원칙 (200-Line Rule) 준수 리팩토링

- **미사용 더미 파일 제거**: `ComponentShowcase.tsx` (1,405줄 영구 삭제).
- **`Home.tsx` 모듈화 수술**: 1,056줄 ➔ **193줄**로 분리 완료.
  - `types.ts` (152줄)
  - `HomeTourStage.tsx` (167줄)
  - `ProductDetailPanel.tsx` (162줄)
  - `PlanSummaryDialog.tsx` (147줄)
  - `ConsultDialog.tsx` (189줄)
  - `OtherHomeModals.tsx` (163줄)
  - `HomeDialogHub.tsx` (129줄)
  - `BookingDialog.tsx` (105줄)
  - `PlanShareDialog.tsx` (84줄)
  - `PlannerBar.tsx` (83줄)
  - `RoomSheet.tsx` (48줄)
  - `useHomeProducts.ts` (78줄), `useHomePlan.ts` (67줄), `useHomeNavigation.ts` (89줄), `useHomeDialogs.ts` (119줄)

---

## 4. 4대 고도화 과제 구현 내역

1. **프론트엔드 코드 스플리팅 (번들 경량화)**:
   - `App.tsx`에 `React.lazy()` 및 `Suspense` 적용.
   - 단일 거대 번들 1.24MB ➔ 홈투어 진입 번들 **265KB**로 경량화.
2. **결합할인 & 제휴카드 CMS 설정형 연동**:
   - `AdminDiscountSettings.tsx` 및 `DiscountBenefitBanner.tsx` 구현.
   - 관리자가 ON으로 활성화하고 요율을 저장했을 때만 고객 화면에 노출 (기본값: OFF).
3. **최고관리자 전용 알림톡 & SMS API 연동 관리자**:
   - `AdminIntegrationSettings.tsx` 및 백엔드 `systemConfigs.save` 프로시저 구현.
   - 일반 관리자에게는 시크릿 키 마스킹 및 접근 차단, 최고관리자(HQ)만 수정 가능 + WORM 감사로그 기록.
4. **상담 관리(CRM) 칸반 파이프라인 & 엑셀 내보내기**:
   - `AdminKanbanCRM.tsx` 구현.
   - 5단계 칸반 상태 이동 및 UTF-8 BOM CSV 즉시 추출.

---

## 5. 품질 검증 현황
- `npm.cmd run check` (`tsc --noEmit`): 0 Errors (Exit Code 0)
- `npm.cmd test` (`vitest`): 47 Passed (0 Failed)
- `npm.cmd run harness`: 100 / 100점 만점 ALL PASS
- `npm.cmd run build`: Vite + esbuild 프로덕션 번들 빌드 성공

---

## 6. [2026-08-28 V4 Append] 백그라운드 선제 인프라 & 견적서 PDF 엔진 고도화
- **의사결정 배경 (Rationale)**: 3D 뷰어 1안(하이브리드 실사 오버레이)과 2안(3D 조감도 줌) 디자인 미팅 진행 중인 동안, 비즈니스 핵심인 맞춤 렌탈 견적서 PDF 생성 및 Supabase CRM 리드 파이프라인을 선제 구축하기로 결정.
- **핵심 구현 내역**:
  1. `pdfEstimateUtils.ts`: 코웨이 공식 맞춤 렌탈 견적서 A4 템플릿 렌더러 및 원클릭 인쇄/PDF 저장 엔진 탑재.
  2. `PlanSummaryDialog.tsx`: 고객 플랜 검토 팝업에 [📄 견적서 PDF 출력] 버튼 연동.
  3. `consultations.ts`: 상담 신청 시 Firestore 및 Supabase `consultation_leads` 테이블로의 Dual Sync 원자적 적재 파이프라인 가동.
  4. `AdminLeadDetailDrawer.tsx` & `AdminLeadCtiSection.tsx`: 관리자 CRM 상세 드로어에서 고객 맞춤 견적서 즉시 재출력 지원 및 200줄 규칙 준수 분리.
- **검증 결과**: True 100-Point Harness [ 100 / 100점 만점 ] ALL PASS, `origin/main` (커밋 해시: `5ad6612`) 원격 push 완료.

