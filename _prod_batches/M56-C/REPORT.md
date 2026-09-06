# M56-C 작업 보고서: 인박스·토큰발급 하드코딩 한국어 i18n

- 커밋 해시: `8774048`

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **`LeadInboxPanel.tsx` 한글 리터럴 12건 i18n 완전 전환**:
   - toast 성공/실패 메시지 5건(`inbox.cancelSuccess`, `inbox.cancelFail`, `inbox.deletionPreserved`, `inbox.deletionSuccess`, `inbox.deletionFail`).
   - 상태 배지 및 버튼 7건(`inbox.cancelRequested`, `inbox.deletionRequested`, `inbox.reasonPrefix`, `inbox.reasonSimpleChange`, `inbox.confirmCancel`, `inbox.deletionNotice`, `inbox.destroyMask`, `inbox.preview`, `inbox.copyPromptDesc`, `inbox.copied`, `inbox.copyText`).
   - 원시 한글 리터럴 제거 (`"단순 변심"`, `"문구 복사"` 배제).
2. **`PartnerTokenIssuer.tsx` 미경유 리터럴 i18n 전환**:
   - `inbox.linkSentMarked`, `inbox.linkSentCancelled`, `inbox.statusChangeFail`, `inbox.smsCopied`, `inbox.smsCopiedBtn`, `inbox.smsTextBtn`, `inbox.sentCheckbox`, `inbox.sentBadge`, `inbox.unsentBadge` 적용.
   - 원시 한글 리터럴 `"문자 복사됨"` 제거.
3. **8개 로케일 파일 실번역 완료 (복붙 금지 준수)**:
   - `ko.json`, `en.json`, `ja.json`, `zh.json`, `ms.json`, `id.json`, `vi.json`, `th.json` 각 언어별 25개 키 실번역 반영.
   - `check-i18n.mjs` 검사 0-error 통과 (비-한국어 파일에 한글 복붙 0건 검증).
4. **`LeadInboxPanel.test.tsx` 무결성 단위 테스트 추가**:
   - `t` 목이 키를 그대로 반환하도록 설정했을 때 렌더 결과에 한글 `[가-힣]`이 정확히 0건임을 검증하는 테스트 추가.

### 이유 (Reason)
- 관리자 인박스 및 파트너 포털 토큰 발급 UI에서 다국어 미지원으로 인해 외국어 환경에서 한글이 그대로 노출되던 결함을 완벽히 해소.
- `smsTemplates.ts`의 SMS 문구는 실제 국내 통신사를 통한 고객 발송용이므로 한국어 원본을 유지하고 UI 컴포넌트의 다국어화를 완료.

### 제약 (Constraint)
- 200줄 원칙 준수 (`LeadInboxPanel.tsx`: 127줄, `PartnerTokenIssuer.tsx`: 138줄, `LeadInboxPanel.test.tsx`: 97줄).
- 8개 로케일 실번역 (한국어 복붙 방지).
- second-brain 디렉터리 접근 금지.
- 원격 push 금지.

### 다음 확인 (Next Action)
- M56-D (`developer` 별칭 단일 정규화) 진행.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

- `customer-home/client/src/components/admin/LeadInboxPanel.tsx` (수정: i18n 키 적용)
- `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx` (수정: i18n 키 적용)
- `customer-home/client/src/components/admin/LeadInboxPanel.test.tsx` (수정: [가-힣] 0건 검증 테스트 추가)
- `customer-home/client/src/locales/ko.json` (수정: 키 25종 추가)
- `customer-home/client/src/locales/en.json` (수정: 영문 실번역 추가)
- `customer-home/client/src/locales/ja.json` (수정: 일문 실번역 추가)
- `customer-home/client/src/locales/zh.json` (수정: 중문 실번역 추가)
- `customer-home/client/src/locales/ms.json` (수정: 말레이어 실번역 추가)
- `customer-home/client/src/locales/id.json` (수정: 인도네시아어 실번역 추가)
- `customer-home/client/src/locales/vi.json` (수정: 베트남어 실번역 추가)
- `customer-home/client/src/locales/th.json` (수정: 태국어 실번역 추가)
- `_prod_batches/M56-C/REPORT.md` (신규)

---

## 3. 지시된 Grep 결과 원문

### `grep -n "agent\.\|inbox\." client/src/locales/ko.json` (첫 번째 접두어 `inbox.` 채택)
```
customer-home/client/src/locales/ko.json:684:  "inbox.title": "상담원 인박스",
customer-home/client/src/locales/ko.json:685:  "inbox.subtitle": "내게 배정된 상담과 실시간 SLA 마감 리스트",
```

### `LeadInboxPanel.tsx` ARTIFACTS grep 검증
- `toast.success("[가-힣]` 부재 검증: PASS
- `"단순 변심"` 부재 검증: PASS
- `"문구 복사"` 부재 검증: PASS

### `PartnerTokenIssuer.tsx` ARTIFACTS grep 검증
- `"문자 복사됨"` 부재 검증: PASS

---

## 4. Vitest 케이스 수 전후 비교

- **customer-home vitest**: 710 passed -> 711 passed (+1 test in LeadInboxPanel.test.tsx)

---

## 5. Verify 명령 실행 결과

명령:
`cd customer-home && node scripts/check-artifacts.mjs M56-C && npm run harness`
(Windows 환경: npm.cmd 실행)
Exit code: 0

마지막 20줄 원문:
```
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)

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
📊  검증 결과: 총 22개 게이트 중 22개 통과 / 0개 실패 (소요 시간: 39.39초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
