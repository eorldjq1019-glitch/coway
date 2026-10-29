---
intent: PL-SJF6 — 세컨드잡 마무리(사장님 10-29 "ㅇㅋ" — 서명 전 추천 링크 숨김을 기본 꺼진 스위치로). 새 기능 플래그 `partner_link_requires_contract`(기본 꺼짐)를 켜면 ① 전자계약 서명(contract.status === "signed") 전 파트너의 추천 코드는 고객 상담 접수에서 무효(귀속·보상 없음) ② 파트너 포털에서 추천 링크 카드 대신 "추천 링크는 전자계약 서명 후 열려요" 안내. 외주 전자계약이 연결되는 날 사장님이 관리자 기능 관리에서 켠다. 꺼져 있으면 지금과 동작이 완전히 같다.
risk: medium
owns:
  - customer-home/server/db/featureFlagsExtra.ts
  - customer-home/shared/featureFlagWiring.ts
  - customer-home/shared/featureFlagWiring.test.ts
  - customer-home/server/db/partnerContractGate.ts
  - customer-home/server/db/partnerContractGate.test.ts
  - customer-home/server/db/referrals.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/pages/PartnerPortal.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ms.json
  - _prod_batches/REPORT_PL-SJF6.md
owns_source: 클로드 확인(main f5ff141) — 플래그 목록 server/db/featureFlagsExtra.ts(67줄, :22 partner_doc_upload 본보기, isEnabled:false·category "PARTNERS"·targetScope "ADMIN_ONLY"), 연결 표시 shared/featureFlagWiring.ts:3-13(FLAG_WIRING), 그 시험 featureFlagWiring.test.ts:12. 서버에서 플래그 읽기 본보기 server/agent/agentConfirmSms.ts:75-77(`(await listFeatureFlags()).find(x => x.key === …)?.isEnabled` 를 try/catch, 실패 시 captureServerError + 꺼짐). 추천 코드 검증 server/db/referrals.ts:24-(92줄, referralCodes where code==·enabled==true, 그다음 문서 id 조회) — 호출부 4곳 consultations.ts:56·crmDispatcher.ts:186·failoverReplay.ts:137·procedures/manualConsultation.ts:79(바꾸지 마라, 함수 안에서 막는다). 이 함수를 쓰는 시험 10개(server/agent/agentIntake.notify·agentIntakeProduct·agentLifecycle, server/agentIntake·b6e.specialCodes·consentLead·consultations.contactPreference·consultations.idempotency·consultations.preferredUnset·consultations.quote)는 수정 금지 — 새 검사는 플래그 읽기 실패·꺼짐이면 즉시 통과(지금 동작)라 그대로 통과해야 한다. 코드 소유자 server/db/partnerPortal.ts:80 `referralCodeOwner(docData)`(199줄 — 늘리지 마라). 계약 상태 server/db/partnerContract.ts:27 `getPartnerContract(id)`(consultationRequests/{id}.contract, 없으면 status "none"). 포털 요약 타입 partnerPortal.ts:86 `contract?: { status … }`. 포털 화면 client/src/pages/PartnerPortal.tsx:150 `{summary?.code && <PartnerShareLinkCard code={summary.code} />}`, 시험 PartnerPortal.test.tsx. 세컨드잡 사이트(partners-recruiting) 의 resolveReferralCode 는 지원자 지점 귀속용(보상 없음)이라 이 계약 밖.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJF6 — 서명 전 추천 링크 잠금 스위치(기본 꺼짐)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 모든 파일 200줄 이하. 커밋 `feat(coway): PL-SJF6 서명 전 추천 링크 잠금 스위치(partner_link_requires_contract, 기본 꺼짐)` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `server/db/partnerContractGate.test.ts`(featureFlags·partnerContract·firestore 목): `isReferralLockedByContract(codeDocData)` — (a) 플래그 꺼짐 → false, getPartnerContract 호출 0회 (b) 플래그 읽기가 던짐 → false(+captureServerError 1회) (c) 켜짐 + 계약 signed → false (d) 켜짐 + sent·none·declined·expired 각각 → true (e) 켜짐 + 소유자 없음(referralCodeOwner null) → true (f) 켜짐 + getPartnerContract 가 던짐 → true(잠금 쪽으로 — 켠 상태에서는 확인 못 하면 보상 안 줌) + captureServerError. 그리고 `validateReferralCode` 통합: 같은 파일 또는 새 describe 에서 referrals.ts 를 목 firestore 로 — 잠김이면 `{ valid: false }`, 안 잠김이면 기존과 같은 반환.
   - `PartnerPortal.test.tsx` 에 **추가만**: summary.linkLockedByContract true → PartnerShareLinkCard 없음·"추천 링크는 전자계약 서명 후 열려요" 보임 / false·없음 → 지금처럼 카드 보임. 기존 단언 삭제 금지.
   - `featureFlagWiring.test.ts` 에 `flagWiringOf("partner_link_requires_contract") === "server"` 한 줄 추가.
2. `featureFlagsExtra.ts` 에 항목 추가(partner_doc_upload 모양 그대로): key `partner_link_requires_contract`, name `추천 링크는 전자계약 서명 후 사용`, description `켜면 전자계약에 서명하지 않은 세컨드잡 파트너의 추천 링크로 들어온 상담은 실적·보상으로 잡히지 않고, 포털에서 추천 링크 대신 서명 안내가 보입니다. 외주 전자계약 연결 뒤에 켜세요.`, isEnabled false, category "PARTNERS", disabledMessage "". `featureFlagWiring.ts` FLAG_WIRING 에 `partner_link_requires_contract: "server"`.
3. 새 `server/db/partnerContractGate.ts`: `isReferralLockedByContract(codeDocData)` 와 `isLinkLockFlagOn()`(플래그 읽기, 실패 → false). 위 (a)~(f) 그대로.
4. `referrals.ts` validateReferralCode: 코드 문서를 찾은 **두 경로 모두**(code 필드 조회·문서 id 조회)에서 `valid: true` 를 돌려주기 직전에 `if (await isReferralLockedByContract(data)) return { valid: false };`. 그 외 줄 그대로.
5. 포털 요약에 `linkLockedByContract: boolean` 을 넣는다 — 계산은 partnerContractGate 의 함수(플래그 켜짐 && contract.status !== "signed")로, partnerPortal.ts 는 **줄 수를 늘리지 말고** 요약을 만드는 기존 반환 객체 줄에 한 속성으로 덧붙인다(불가능하면 요약 반환 직전 한 줄 대입으로 바꾸고 다른 한 줄을 같은 줄로 합쳐 199줄 유지 — 로직 변경 금지). 타입(:84-86 근처)에 `linkLockedByContract?: boolean`.
6. `PartnerPortal.tsx:150`: `summary?.linkLockedByContract` 이면 카드 대신 안내 문단(i18n 키 partnerPortal.linkLocked), 아니면 지금 그대로. 로케일 8개 실번역.
7. 단일 vitest(새 시험 + PartnerPortal.test.tsx + featureFlagWiring.test.ts + 위 10개 시험) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, 10개 시험 무수정 확인(`git diff --stat` 에 없음), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 플래그 기본값 켜기, 호출부 4곳 수정, 위 10개 시험 수정, partners-recruiting 수정, `typeof x === "function"` 목 맞춤 분기, 새 컬렉션, flagGuard 의 fail-closed 목록 추가(이 플래그는 꺼짐이 안전한 쪽이 아니라 '지금 동작'이다), 기존 시험 단언 삭제.
- 해도 된다: 새 파일 2개, 플래그 항목 1개, 요약 필드 1개, 안내 문단·로케일 키.
