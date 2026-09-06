# HOTFIX19-A 검증 보고서: 고객용 동의 블록 전체동의+아코디언, 야간 수신 동의, 관리자 마케팅 동의 활용

## 1. 개요
- **배치 ID**: `HOTFIX19-A`
- **목적**: 
  1. 고객용 상담 신청 폼에 "전체 동의" 마스터 체크박스(일부 체크 시 indeterminate) 및 항목별 아코디언(독립 chevron, aria-expanded, 전문 펼침) 컴포넌트(`ConsentAccordion`) 도입.
  2. 개인정보 수집·이용 동의([필수]), 마케팅 정보 수신 동의([선택]), 야간(21:00~08:00) 광고성 정보 수신 동의([선택]) 3단 체계 구축 및 법적 필수 고지문구 완비.
  3. 서버 `consultations.ts` 스키마에 `nightConsent` 추가 및 `nightConsentAt` 저장, `marketingConsentAt`과 연계.
  4. 관리자 `leadInbox.ts` list API에 `marketingConsent?: boolean` 필터 추가 및 `AdminInboxFilterChips` 연동.
  5. 관리자 `AdminLeadDetailDrawer` 고객 섹션에 "광고 수신 동의 ○/× (일시) · 야간 ○/×" 및 2년 경과 시 "재동의 필요" 배지 표시.
  6. 관리자 `consultationsExport.ts` CSV 헤더 및 데이터에 `마케팅동의,야간동의,동의일` 3컬럼 추가 (Y/N, KST 일시).
  7. 8개 로케일(ko, en, ja, zh, vi, th, id, ms) 전체 실번역 적용 및 `check-i18n` 100% 통과.
- **수정 및 추가 파일 목록 (19-A owns 범위 100% 준수)**:
  - `customer-home/client/src/components/home/ConsentAccordion.tsx` (145줄 <= 200줄)
  - `customer-home/client/src/components/home/ConsentAccordion.test.tsx` (150줄 <= 200줄)
  - `customer-home/client/src/components/home/ConsultDialogFields.tsx` (153줄 <= 200줄)
  - `customer-home/client/src/components/home/ConsultDialog.tsx` (156줄 <= baseline 182줄)
  - `customer-home/client/src/components/home/HomeDialogHub.tsx` (155줄 <= 200줄)
  - `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` (198줄 <= 200줄)
  - `customer-home/client/src/components/admin/AdminInboxFilterChips.tsx` (59줄 <= 200줄)
  - `customer-home/client/src/components/admin/AdminInboxFilterChips.test.tsx` (47줄 <= 200줄)
  - `customer-home/server/routers/consultations.ts` (194줄 <= 200줄)
  - `customer-home/server/routers/leadInbox.ts` (196줄 <= 200줄)
  - `customer-home/server/routers/consultationsExport.ts` (171줄 <= 200줄)
  - `customer-home/server/consultationsExport.test.ts` (196줄 <= 200줄)
  - `customer-home/server/consentLead.test.ts` (124줄 <= 200줄)
  - `customer-home/client/src/locales/{ko,en,ja,zh,vi,th,id,ms}.json` (8개 로케일 파일)
  - `_prod_batches/HOTFIX19-A/**` (REPORT.md, testbed.html, take_screenshots.py, collapsed.png, expanded.png)

---

## 2. 모바일 375px 실제 스크린샷

### ① 접힘 상태 (Collapsed View — 375px 모바일)
전체 동의 마스터 체크박스(일부 선택 시 `indeterminate` 상태), 항목별 체크박스와 독립 우측 chevron, 간결한 레이아웃:
![HOTFIX19-A 375px Collapsed View](./collapsed.png)

### ② 펼침 상태 (Expanded View — 375px 모바일)
전체 동의 체크 시 일괄 체크 완료, 항목별 chevron 180도 회전 및 법적 고지 전문(전송자, 수신채널, 안내내용, 보유기간 2년, 철회방법, 야간 21:00~08:00 별도 항목) 표시:
![HOTFIX19-A 375px Expanded View](./expanded.png)

---

## 3. 법적 요건 및 컴포넌트 규격 준수 검증

1. **마스터 전체 동의 & indeterminate**:
   - `ConsentAccordion.tsx` 내부 `masterRef.current.indeterminate = isIndeterminate` 구현.
   - 필수 항목만 체크 시 마스터 체크박스가 indeterminate (`-` 아이콘)로 자동 전환.
   - 마스터 클릭 시 전체 on / 전체 off 일괄 동기화.
2. **독립 체브론 & 키보드/접근성**:
   - 체크박스/라벨 클릭 시에는 동의 토글만 수행(오작동 방지).
   - 우측 독립 chevron 버튼에 `aria-expanded`, `aria-controls`, `aria-label` 완비.
   - 펼침 본문 영역 `max-height` 200ms 트랜지션 (prefers-reduced-motion 감지 시 즉시 전환).
3. **선택 동의 및 불이익 없음 명시**:
   - 마케팅 동의 및 야간 동의는 `[선택]`으로 분리.
   - 전문 내에 "본 동의는 선택 사항이며, 동의하지 않으셔도 기본 상담 접수 및 서비스 이용에 어떠한 불이익도 없습니다." 명시.
4. **법적 전문 5대 필수 항목 완비**:
   - 전송자: 코웨이 공식 파트너 지점 (쇼룸 특장점)
   - 수신 채널: 문자(SMS/LMS), 알림톡, 전화
   - 내용: 결합 할인, 월별 제휴 카드 프로모션, 신제품 출시 및 이벤트 안내
   - 보유 기간: 동의 철회 시 또는 마지막 거래일로부터 2년 (2년 경과 시 재동의 안내)
   - 철회 방법: 문자 회신 '수신거부' 또는 고객센터 철회 요청
5. **야간 광고성 정보 수신 동의 별도 분리**:
   - 정보통신망법 제50조에 따른 21:00~08:00 야간 전송 동의를 독립 항목으로 분리.
   - `nightConsentAt` 일시를 서버에 저장.
6. **관리자 마케팅 동의 필터 및 2년 재동의 배지**:
   - `leadInbox.ts` list 쿼리에 `marketingConsent: true` 시 `marketingConsentAt != null` 필터링 적용.
   - `AdminInboxFilterChips.tsx` 컴포넌트 제공.
   - `AdminLeadDetailDrawer.tsx` 고객 섹션에 "광고 수신 동의 ○/× (일시) · 야간 ○/×" 및 2년 경과 시 `⚠️ 재동의 필요` 배지 렌더링.
7. **CSV 내보내기 컬럼 확장**:
   - `consultationsExport.ts`에 `마케팅동의`, `야간동의`, `동의일` 3컬럼 추가(Y/N, KST 일시).
   - BOM 유지 및 수식 주입 방어(`'` 접두사) 연동.

---

## 4. 검증 결과 원문 (Raw Verification Outputs)

### ① check-artifacts 검증
```text
$ node customer-home/scripts/check-artifacts.mjs HOTFIX19-A
✅ [check-artifacts] Batch HOTFIX19-A: ALL 13 CHECKS PASSED (exit code 0)
```

### ② 단위 및 통합 테스트 (Vitest 100% 통과)
```text
$ npx vitest run
Test Files  205 passed | 3 skipped (208)
Tests       863 passed | 3 skipped (866)
Duration    39.60s
Exit Code   0
```

### ③ 프로덕션 빌드 (Build 100% 통과)
```text
$ npm run build
✓ built in 7.22s
dist\server\index.js  881.6kb
Done in 92ms
[copy-dist] Mirrored local dist/public to local dist
Exit Code 0
```

### ④ 플랫폼 검증 하네스 (Harness 24/24 통과)
```text
$ npm run harness
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 64.03초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
