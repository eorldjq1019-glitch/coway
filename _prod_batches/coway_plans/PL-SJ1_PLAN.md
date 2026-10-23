---
intent: PL-SJ1 — 사장님 10-23(세컨드잡 리드 내보내기 스크린샷·CSV) "상담 상태부터 이런 건 뭐지, 고객 데이터 엑셀 받기라 돼 있고", "계좌 칸도 없고 이상한 것만 들어가 있다". 서브 감사 결과 실제 결함: ① 상태 필터를 고객용 leadStage 로 걸러 '신규'=전체·나머지=0건 ② CSV '상태' 열이 늘 new(승인·거절 미반영) ③ 전체 상담 최신 1001건을 먼저 가져온 뒤 지원자를 걸러 고객 상담이 많으면 지원자가 잘림(잘림 경고도 안 뜸) ④ 행 상태 '완료'(closed)가 실제로는 보류·탈락 탭으로 감 ⑤ 승인된 지원자의 상태 배지가 '신규'. 그리고 내보내기 창·CSV 열이 고객용(전자상거래법 5년 보존·계약번호·본사접수일·설치일·정산금액·고객명).
risk: medium
owns:
  - customer-home/shared/partnerStage.ts
  - customer-home/shared/partnerStage.test.ts
  - customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
  - customer-home/client/src/components/admin/partner-leads/leadFilterUtils.stage.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx
  - customer-home/client/src/components/admin/AdminInboxExportButton.tsx
  - customer-home/client/src/components/admin/AdminInboxExportButton.test.tsx
  - customer-home/client/src/components/admin/AdminInboxExportButton.sj1.test.tsx
  - customer-home/client/src/lib/confirmTexts.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/server/routers/consultationsExport.ts
  - customer-home/server/consultationsExport.test.ts
  - customer-home/server/consultationsExport.bk1.test.ts
  - customer-home/server/consultationsExport.sj1.test.ts
  - customer-home/client/src/pages/AdminPartnerLeads.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - _prod_batches/REPORT_PL-SJ1.md
owns_source: 클로드 확인(main fae1099, 서브 감사) — 상태 판정 client/src/components/admin/partner-leads/leadFilterUtils.ts:39-63 partnerStageOf(탭 규칙), :1-6 statuses 라벨(closed='완료') / 지원자 문서: 생성 시 status "new"·leadStage "new"(server/db/autoAssign.ts:84), 관리자가 바꾸는 값은 status 뿐(server/db/partnerLeads.ts:156, 값 server/db/partnerTypes.ts:4 new/contacted/qualified/closed/archived), 승인·거절은 partnerApprovalStatus(server/db/partnerReferrals.ts:96) / 내보내기 서버 server/routers/consultationsExport.ts:43 최신 1001건 조회 후 :86-91 isPartnerApplication 필터(잘림 판정 :101 은 필터 후), :69-77 상태 필터가 status==값 또는 leadStage==값, :96-98 파트너 헤더 "접수일,고객명,연락처,지역,상태,담당,승인상태,발급추천코드,정산계좌,예금주,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일"(BK1 반영 후 — 실제 줄은 grep), :133 상태 열 `doc.leadStage || doc.status`, :138-140 계약·설치·정산 칸, :103-123·:148-160 계좌 칸(BK1), :169 파일명, :182-184 감사 로그 / 지원자 쿼리 헬퍼 server/db/leadSourceQuery.ts:4 `source in [partner, partner_application]` / 화면 client/src/components/admin/AdminInboxExportButton.tsx:11 `source?: "partner"`, :29·:36 파트너 분기(PDF 제목·파일명), 분기 없음: :82 버튼, :90 제목, :96 설명, :125-130 상태 옵션, :142-143 연락처 체크, :187 확인창 CONFIRM_TEXT.inboxContactCsv(client/src/lib/confirmTexts.ts:62-66 "고객 전화번호 전체") / ko.json :1409 "고객 데이터 엑셀 받기", :1410 "상담 기록 CSV 내보내기", :1411 "전자상거래법 5년 보존…", :1414 "상담 상태", :1415 "연락처 마스킹 해제 (실제 번호 포함)", :1425 경고 / 사용처 AdminPartnerLeads.tsx:68, AdminPartnerCampaigns.tsx:43(파트너), 고객 쪽 AdminInbox 등 / 행 상태·배지 PartnerLeadRow.tsx:7·107-123, PartnerLeadDetailPanel.tsx:97 getStatusLabel(status) / 이 파일들을 원문 검사하는 시험(grep): client/src/components/admin/AdminInboxExportButton.test.tsx, partner-leads/leadFilterUtils.stage.test.ts, pages/AdminPartnerLeads.test.tsx, server/consultationsExport.test.ts, server/consultationsExport.bk1.test.ts(고객 쪽 시험 AdminInbox.*.test.tsx·AdminKanbanCRM.test.tsx·LeadInboxPanel.test.tsx 는 고객 문구 그대로라 바뀌면 안 된다).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJ1 — 세컨드잡 내보내기·상태 판정 바로잡기

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-SJ1-<번호> …` + REPORT(verify 원문 끝 40줄). **고객 쪽(source 없음) 내보내기 문구·헤더·동작은 한 글자도 바꾸지 마라** — 모든 변경은 source === "partner" 분기 안에서. 바뀌는 관리자 화면 도움말이 낡으면 partners.ts 를 고치고 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <경로>` 로 해시 갱신.

## 할 일
1. **상태 판정 한 곳**: shared/partnerStage.ts 에 `partnerStageOf(doc)` — 지금 leadFilterUtils.ts:39-63 규칙(+ PL-PLD1 탭 규칙: ① partnerApprovalStatus "approved" → "approved" ② rejected 조건 전부 또는 resultType ∈ {"보류","관심 없음"} 또는 승인 아닌 status "closed" → "rejected" ③ 나머지 → "applying")을 그대로 옮기고, leadFilterUtils 는 이것을 import 해 쓴다(동작 동일 — 기존 stage 시험 통과). `PARTNER_STAGE_LABELS = { applying: "지원 중", approved: "승인 완료", rejected: "보류·탈락" }`. 시험 shared/partnerStage.test.ts: 승인+보류 → approved, closed+미승인 → rejected, 결과 null → applying, 목록 밖 문자열 → applying.
2. **행·서랍 표시**: PartnerLeadDetailPanel.tsx:97 배지를 `PARTNER_STAGE_LABELS[partnerStageOf(lead)]` 로. 행 상태 select 라벨(leadFilterUtils statuses 중 파트너 행 전용 라벨 맵을 새로 두고 고객 맵은 그대로): new "신규 지원", contacted "연락 완료", qualified "면접·안내 진행", closed "종료(보류·탈락)", archived "보관". 승인된 지원자 행에는 select 옆에 '승인 완료' 표시(select 값은 그대로 status).
3. **서버 내보내기(파트너 모드)**: (가) 조회를 처음부터 지원자만 — leadSourceQuery.ts 의 `source in [partner, partner_application]` 조건을 쓰고, 그 조건에 걸리지 않는 옛 문서(source 없이 partnerApprovalStatus 만 있는 것)는 지금처럼 isPartnerApplication 으로 한 번 더 걸러 합친다. 1000건 한도·잘림 경고는 지원자 기준으로. 필요한 Firestore 색인이 firestore.indexes.json 에 없으면 쿼리를 단일 where(source in)+orderBy 없이 쓰고 메모리 정렬(색인 추가 금지 — REPORT 에 적기). (나) 상태 필터 입력 파트너 값: "all"|"applying"|"approved"|"rejected" — partnerStageOf 로 메모리 필터(status/leadStage Firestore 조건 쓰지 않음). (다) 헤더를 `신청일,지원자명,연락처,희망지역,지원 상태,진행 상태,담당,승인상태,유입 추천코드,발급 추천코드,정산계좌,예금주,우선순위,진행 결과,마케팅동의,동의일` 로 — 지원 상태 = PARTNER_STAGE_LABELS, 진행 상태 = 2번 파트너 라벨(status), 유입 추천코드 = referralCode, 진행 결과 = resultType, 계약번호·본사접수일·설치일·정산금액·야간동의 열 삭제. 계좌 열은 BK1 규칙 그대로(승인 완료만, includeContact false 면 마스킹). 시험 server/consultationsExport.sj1.test.ts: 승인 1·거절 1·지원 중 1 + 고객 상담 1200건이 섞인 목 → 파트너 CSV 행 3개(고객 0, 잘림 없음), 상태 필터 approved → 1행, 헤더 문자열 정확히 일치, 고객 모드 헤더는 기존과 동일. 기존 consultationsExport(.bk1).test.ts 의 파트너 헤더 기대값만 새 헤더로 갱신(고객 기대값 손대지 마라).
4. **내보내기 창(파트너 분기)**: AdminInboxExportButton 에서 `isPartner` 일 때 ko.json 새 키 `admin.inbox.partnerExport*` 사용 — 버튼 "지원자 목록 엑셀 받기", 제목 "세컨드잡 지원자 내보내기", 설명 "세컨드잡 지원자 목록을 내려받습니다. 주민등록번호는 제외되고, 내려받은 이력이 감사 로그에 남습니다.", 상태 라벨 "지원 상태", 옵션 전체/지원 중/승인 완료/보류·탈락(값 all/applying/approved/rejected), 체크 "연락처·정산 계좌번호 전체 포함 (마스킹 해제)", 확인창 confirmTexts.ts 에 `partnerContactCsv` 새 항목 "지원자 전화번호와 정산 계좌번호 전체가 들어 있습니다…"(기존 inboxContactCsv 문구 유지). 고객 분기 문구·옵션은 그대로. 시험 AdminInboxExportButton.sj1.test.tsx: source="partner" → 새 문구·옵션 4개·'전자상거래법' 없음, source 없음 → 기존 문구 그대로.

## 하지 마라 / 해도 된다
- 하지 마라: 고객 내보내기 변경, 서버 enum(partnerTypes.ts) 변경, Firestore 색인 추가, PartnerLeadDetailSections·FilterChips·partnerLeadTexts 문구 변경(PL-SJ3 소관).
- 해도 된다: 새 파일·시험, 파트너 기대값 갱신.
