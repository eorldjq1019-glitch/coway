---
intent: PL-SJF5 — 세컨드잡 마무리(사장님 10-29 "ㄱ"). 파트너 포털 링크는 30일 뒤 만료되고, 만료 화면은 "담당자에게 새 링크를 요청하세요" 문구뿐이라 파트너가 할 수 있는 일이 없다. 만료 화면에서 휴대폰 번호로 "새 링크 요청"을 보내면 관리자(지점 팀장 이상)에게 알림이 가고, 세컨드잡 지원자 목록 그 줄에 "링크 재발급 요청" 표시가 붙는다. 관리자가 새 링크를 발급하면 표시가 사라진다. 링크를 자동으로 문자 발송하지는 않는다(자동 문자는 사장님 10-11 중단 결정 유지).
risk: medium
owns:
  - customer-home/server/routers/partnerPortalReissue.ts
  - customer-home/server/routers/partnerPortalReissue.test.ts
  - customer-home/server/routers.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/server/db/partnerAnalytics.ts
  - customer-home/server/db/partnerLeads.ts
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/client/src/components/partner/PartnerPortalReissueForm.tsx
  - customer-home/client/src/components/partner/PartnerPortalReissueForm.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/partner-leads/sjf5.reissueBadge.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ms.json
  - customer-home/scripts/harness/public-procedures.json
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-SJF5.md
owns_source: 클로드 확인(main 60c23e9) — 만료 화면 client/src/pages/PartnerPortal.tsx(190줄) :51-59(summaryQuery.isError → partnerPortal.expiredTitle/expiredDesc). 고객 포털 재발급 요청 본보기 server/routers/consultationPortal.ts:97-135(`reissueLink` publicProcedure, assertRateLimit ip·phoneHash 각 3회/시간, computePhoneHash 조회, 응답 균일). 전화번호 해시 server/db/leadCrypto.ts:48 `computePhoneHash`. 파트너 지원서 판정 server/db/partnerPortal.ts:25 `isPartnerApplicantDoc`, 지점 `resolvePartnerBranchId`(:66). 포털 토큰 기록 `recordPortalToken`(server/db/partnerPortal.ts, 194줄). 알림 `createPartnerAppNotification`(server/db/partnerAnalytics.ts:166-168, 192줄 — branchId 를 안 쓴다; RP4 로 목록은 branchId 일치만 보인다 :157-164). 관리자 목록 매퍼 server/db/partnerLeads.ts:65(portalLinkSentAt 줄, 파일 200줄 — **줄 수를 늘리지 말고 같은 줄 끝에 필드를 덧붙여라**). 목록 행 PartnerLeadRow.tsx(131줄, PartnerLeadItem 타입 :10-34). 라우터 등록 server/routers.ts(128줄, :93 partnerPortal). 공개 프로시저 목록 scripts/harness/public-procedures.json(:8 consultationPortal.reissueLink 가 본보기). 공개 쓰기 원장 docs/design/dual-store/public-writes.json 은 `node scripts/ds/scan-public-writes.mjs --write` 로만 갱신. 로케일 8개(ko·en·ja·zh·vi·th·id·ms), 기존 키 partnerPortal.expiredTitle·expiredDesc(ko.json:1510-1511).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차(커밋 697de1a, 하네스 63/63)는 계약이 금지한 목 맞춤 분기를 두 곳에 넣었다 — server/routers/partnerPortalReissue.ts:29 `typeof d.data === "function" ? d.data() : d`, server/db/partnerPortal.ts recordPortalToken 의 `typeof docRef?.set === "function" … else if (typeof docRef?.update === "function")`. 기존 시험 10개가 firestore 를 부분 목으로 쓰는 것에 맞추려 한 것이다. 또 partnerPortalReissue.ts 에 쓰지 않는 createAuditLog import 가 남았다
open:
  - none
---

# PL-SJF5 — 파트너 포털 링크 재발급 요청

## 2차 이어서 하기 (먼저 읽어라)
1차 커밋(697de1a)은 그대로 두고 **새 커밋 하나**로 고친다(되돌리기·amend 금지).
1. `server/routers/partnerPortalReissue.ts:29` → `.map((d: any) => ({ id: d.id, ...d.data() }))`. 쓰지 않는 `createAuditLog` import 삭제. 새 시험의 목이 `data()` 를 주지 않아 실패하면 **시험의 목을** `data: () => ({...})` 형태로 고친다(소스에 분기 금지).
2. `server/db/partnerPortal.ts` recordPortalToken 의 typeof 분기 6줄을 아래로 바꾼다(재발급 표시 지우기는 부가 동작 — 실패해도 토큰 발급은 성공해야 하고, 지원서 문서가 없을 때 빈 문서를 만들면 안 되므로 set 이 아니라 update):
   ```ts
   try {
     await firestore.collection("consultationRequests").doc(meta.partnerId).update({ portalReissueRequestedAt: null });
   } catch (e: any) {
     if (e?.code !== 5) captureServerError(e, { stage: "partnerPortal.clearReissueRequest" }); // 5 = NOT_FOUND
   }
   ```
   captureServerError import 가 없으면 `../_core/monitoring.js` 에서. 기존 시험 10개(idor·partner.auto-code·partner.portal.pt1·partnerDocs.doc1·partnerDocs.signed·partnerLinkStorage·partnerPortal.b3c·partnerPortal.revoke·rbac.tier·settlement.failclosed)는 **수정하지 마라** — try/catch 덕분에 그대로 통과해야 한다. 하나라도 실패하면 멈추고 실패 원문을 REPORT 에.
3. `partnerPortalReissue.test.ts` 에 시험 1개 추가: recordPortalToken 이 지원서 문서에 update({ portalReissueRequestedAt: null }) 를 부르고, update 가 code 5 로 던져도 recordPortalToken 은 성공한다. 이 파일이 200줄을 넘으면 새 시험은 `server/routers/sjf5.clearReissue.test.ts` 새 파일로(owns 에 포함된 것으로 본다).
4. `grep -n 'typeof .* === "function"' server/routers/partnerPortalReissue.ts server/db/partnerPortal.ts` 결과 0줄을 REPORT 에. 단일 vitest(새 시험 + 위 10개) → verify 포그라운드 exit 0 → 커밋 `fix(coway): PL-SJF5b 재발급 요청 목 맞춤 분기 제거·표시 지우기 update+catch`.

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로(셸 리다이렉트 금지). 모든 파일 200줄 이하. 커밋 `feat(coway): PL-SJF5 파트너 포털 링크 재발급 요청(만료 화면 → 관리자 알림·목록 표시)` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - `server/routers/partnerPortalReissue.test.ts`(firestore·rateLimit·알림 목): (a) 승인된 파트너 지원서(isPartnerApplicantDoc 참, partnerApprovalStatus "approved")가 그 번호 해시로 있으면 그 문서에 `portalReissueRequestedAt` 기록 1회 + 알림 생성 1회(targetRole "manager", type "partner_portal_reissue", branchId = resolvePartnerBranchId 결과) (b) 번호가 없으면 **쓰기 0회·알림 0회**이고 응답은 (a)와 **완전히 같다**(`{ ok: true }`) (c) 지원서는 있는데 승인 전(pending·rejected) → 쓰기 0·알림 0·같은 응답 (d) 고객 상담 문서(파트너 지원서 아님)만 있으면 쓰기 0 (e) assertRateLimit 이 ip 키·번호 해시 키로 각각 불린다(3회/시간) (f) 같은 번호로 30일 안 여러 승인 문서면 createdAt 최신 1건에만 기록.
   - `PartnerPortalReissueForm.test.tsx`: 번호 입력 → 버튼 → mutation 호출 → 성공 문구 표시. 숫자 8자 미만이면 버튼 disabled.
   - `sjf5.reissueBadge.test.tsx`: `portalReissueRequestedAt` 가 있으면 행에 "링크 재발급 요청" 표시, 없으면 없음.
2. 서버:
   - 새 `server/routers/partnerPortalReissue.ts`: `partnerPortalReissueRouter = router({ request: publicProcedure.input(z.object({ phone: z.string().min(8).max(20) })).mutation(...) })`. 로직은 consultationPortal.ts:97-135 본보기대로(번호 정규화 → computePhoneHash → consultationRequests where phoneHash, limit 20 → 30일 필터 없이 isPartnerApplicantDoc && 승인만 → createdAt 최신 1건). 기록은 `{ portalReissueRequestedAt: new Date(), updatedAt: new Date() }` merge. 알림 제목 `세컨드잡 포털 링크 재발급 요청`, 본문 없음(이름·번호 넣지 마라), actionUrl 은 partnerOnboarding.ts:106 형식을 따른다. 오류는 captureServerError 후 삼키고 응답은 늘 `{ ok: true }`(존재 여부 노출 금지). TRPCError 메시지는 한국어.
   - `server/routers.ts` 에 `partnerPortalReissue: partnerPortalReissueRouter,` 한 줄 + import.
   - `partnerAnalytics.ts` createPartnerAppNotification 입력에 `branchId?: string | null` 추가, 문서에 `branchId: input.branchId ?? null`(한 줄 안에서). 기존 호출부는 그대로 동작해야 한다.
   - `partnerPortal.ts`(db) recordPortalToken 이 새 토큰을 기록할 때 그 파트너 지원서 문서의 `portalReissueRequestedAt` 을 null 로(merge). 200줄 이하.
   - `partnerLeads.ts:65` 같은 줄 끝에 `portalReissueRequestedAt` 을 portalLinkSentAt 과 같은 변환으로 덧붙인다(줄 수 그대로 200).
   - `scripts/harness/public-procedures.json` 에 `"partnerPortalReissue.request"` 추가(정렬 규칙 따름). 그다음 `node scripts/ds/scan-public-writes.mjs --write` 로 원장 갱신(손으로 고치지 마라), provisional 개수 변화를 REPORT 에.
3. 화면:
   - 새 `PartnerPortalReissueForm.tsx`: 번호 입력(type tel, inputMode numeric)·버튼 "새 링크 요청"·성공 문구 "요청을 받았어요. 담당자가 확인한 뒤 새 링크를 보내 드려요." (i18n 키 partnerPortal.reissue.*). 375px 세로 배치.
   - `PartnerPortal.tsx` :51-59 만료 화면 카드 안, expiredDesc 아래에 `<PartnerPortalReissueForm />` 한 줄(+import). 다른 부분 그대로.
   - `PartnerLeadRow.tsx`: PartnerLeadItem 에 `portalReissueRequestedAt?: string | null`, 이름 옆(승인 완료 표시 근처)에 `PARTNER_LEAD_TEXTS.reissueRequested`("링크 재발급 요청") 작은 표시. partnerLeadTexts.ts 에 그 키.
   - 로케일 8개에 새 키를 **실번역**으로(ko 원문 복사 금지).
4. 단일 vitest(새 시험 3개 + PartnerDocUploadCard 제외 partner 관련 기존 시험, server/routers/consultationPortal 시험) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 파일·줄 수, 시험 결과, public-writes 갱신 출력, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 자동 문자 발송·새 토큰 자동 발급, 응답에 존재 여부·이름·번호 노출, consultationPortal.ts 수정, 새 Firestore 컬렉션·색인, public-writes.json 손 편집, `typeof x === "function"` 목 맞춤 분기, 기존 시험 단언 삭제, scripts/admin-qa 수정.
- 해도 된다: 새 파일 4개, 위 필드 1개, 알림 함수 선택 인자 1개, 로케일 키 추가.
