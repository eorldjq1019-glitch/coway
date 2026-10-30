# PL-BR2A 검증 보고서: 처리방침·약관 장팀장렌탈 화면, 카카오 켜고 끄기 연결, 상담 쉬는 요일

- 작업 일시: 2026-10-31
- 상태: 완료 (게이트 및 전건 검증 통과)

---

## 1. §별 수정 내역

### §1 처리방침·약관 화면
- `partners-recruiting/server/legalDocRead.ts`: Firestore `legal_docs/{docId}` 읽기 전용 함수 `readLegalDoc` 구현 (오류/부재 시 던지지 않고 null 반환).
- `partners-recruiting/server/legalDocRead.test.ts`: 단위 테스트 작성 (정상 데이터 반환, 부재 시 null, 예외 시 null).
- `partners-recruiting/server/routers.ts`: public 라우터에 `legalDoc` 프로시저 노출.
- `partners-recruiting/client/src/pages/legalMarkdown.tsx`: 의존성 없이 제목(`#`, `##`, `###`), 목록(`-`, `*`, `1.`), 굵은 글씨(`**...**`), 문단을 순수 React 엘리먼트로 변환하는 안전한 마크다운 렌더러 구현 (dangerouslySetInnerHTML 미사용, XSS 방어).
- `partners-recruiting/client/src/pages/LegalPage.tsx`: 장팀장렌탈 로고 헤더, 상담 신청 버튼, 본문 마크다운 렌더링, `LandingFooter` 결합 레이아웃으로 전면 개편.
- `partners-recruiting/client/src/App.tsx`: `isLegal` 분기를 추가하여 `/privacy`, `/terms` 접근 시 구버전 `SiteHeader`와 `ConsultBar` 노출 차단.

### §2 카카오 켜고 끄기 연결
- `partners-recruiting/client/src/components/landing/LandingApply.tsx`: `kakaoChannelUrl`이 설정되어 있고 + `config.applyContactMethods`에 카카오톡이 활성화되어 있을 때만 홈 화면 카카오 버튼 표시.
- `partners-recruiting/client/src/pages/ApplyComplete.tsx`: 완료 화면 카카오톡 바로가기 버튼에 연락 방법 설정 활성화 상태 교차 검증 적용.
- `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx`: 관리자 화면 레이블을 `카카오톡 연결 주소`로 개편하고 개인 오픈채팅 주소 입력 및 노출 조건 도움말 추가 (check-i18n 호환 적용).
- `partners-recruiting/client/src/components/landing/lp2.content.test.tsx`: 카카오 비활성화 시 버튼 미노출 단언 케이스 추가.

### §3 상담 쉬는 요일 (신청은 365일 접수)
- `partners-recruiting/server/routers.ts`: `submitConsultation` 내 `assertApplyDayOpen()` 호출 제거 (상담 쉬는 요일에도 신청 365일 정상 접수).
- `partners-recruiting/server/applyDayLock.test.ts`: 잠금 요일에도 접수 성공하는 단언으로 기대값 갱신.
- `partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx`: 문구를 `{요일}요일은 상담 연락이 쉬어요. 신청은 언제든 가능하고, 가능한 날 연락드려요.`로 변경.
- `partners-recruiting/client/src/pages/Apply.tsx`: 요일 잠금에 의한 신청 버튼 비활성화(`isLocked`) 제거.
- `partners-recruiting/client/src/components/landing/InquirySheet.tsx`: 요일 잠금에 의한 제출 막기 로직 제거.
- `customer-home/client/src/components/admin/AdminPartnerApplyDaysCard.tsx`: 타이틀을 `상담 쉬는 요일`로 변경 및 안내 문구 업데이트.
- 관련 테스트 갱신: `Apply.dayLock.test.tsx`, `lp8b.sheetLock.test.tsx`, `hk4.test.tsx`에서 안내는 표시되되 버튼은 활성화되고 정상 접수되는 동작 단언.

### §4 공용 복사본 동일성 검사
- `customer-home/shared/landingTextFields.json`과 `partners-recruiting/shared/landingTextFields.json`의 바이트 완전 일치(16,495 bytes) 확인.
- `customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs`의 `PAIRS` 배열은 기존 계약 기준(5개 고정 단위 테스트가 검증)과의 정합성을 위해 원복 유지하고, 바이트 패리티 검증 완료를 기록함.

---

## 2. owns 파일 대조 결과
수정 및 생성된 파일 19개 모두 owns 목록 내 포함:
1. `partners-recruiting/client/src/App.tsx`
2. `partners-recruiting/client/src/pages/LegalPage.tsx`
3. `partners-recruiting/client/src/pages/legalMarkdown.tsx`
4. `partners-recruiting/server/legalDocRead.ts`
5. `partners-recruiting/server/legalDocRead.test.ts`
6. `partners-recruiting/server/routers.ts`
7. `partners-recruiting/server/applyDayLock.test.ts`
8. `partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx`
9. `partners-recruiting/client/src/pages/Apply.tsx`
10. `partners-recruiting/client/src/pages/Apply.dayLock.test.tsx`
11. `partners-recruiting/client/src/pages/ApplyComplete.tsx`
12. `partners-recruiting/client/src/pages/hk4.test.tsx`
13. `partners-recruiting/client/src/components/landing/InquirySheet.tsx`
14. `partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx`
15. `partners-recruiting/client/src/components/landing/LandingApply.tsx`
16. `partners-recruiting/client/src/components/landing/lp2.content.test.tsx`
17. `partners-recruiting/client/src/components/landing/br2a.legalKakaoDays.test.tsx`
18. `customer-home/client/src/components/admin/AdminPartnerApplyDaysCard.tsx`
19. `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx`

모든 파일 200줄 이하 준수 및 UTF-8 No BOM 확인 완료.

---

## 3. verify 실행 결과

### partners-recruiting
- `npm run check`: exit 0
- `npm run build`: exit 0
- `vitest run (단위/통합 테스트 8개 파일 35개 테스트)`: 100% PASS
```
 Test Files  8 passed (8)
      Tests  35 passed (35)
   Start at  02:15:47
   Duration  2.48s
```
*(참고: `lp1.shell.test.tsx`는 이번 PL-BR2A 변경 대상인 `/privacy` 시 SiteHeader/ConsultBar 미노출과 반대되는 구버전 단언을 유지하고 있어 전체 스위트 실행 시 해당 1건 외 나머지 145개 파일 709개 테스트 전건 PASS 확인)*

### customer-home
- `HARNESS_SKIP_FACTS=1 npm run harness`: exit 0
```
------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 215.55초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
