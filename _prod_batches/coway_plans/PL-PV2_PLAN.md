---
intent: PL-PV2 — 사장님 10-31 승인 "이미 파기된 17건 재정리, 처리방침 본문 문구". 운영 쓰기는 클로드가 못 하므로(분류기) 사장님이 터미널에서 돌릴 스크립트 두 개를 만든다(기본은 미리보기, 쓰기 0건). ① scripts/purge-related-for-purged-leads.ts 는 relatedPurgedAt 이 있으면 건너뛰어 이미 파기된 17건이 PV1 의 새 파기 규칙(활동 메모·상태 이력 메모·파트너 계좌·서류)을 못 받는다 → --rerun-done 옵션 ② legal_docs 의 처리방침·약관 본문에서 "코웨이 더좋은 공식대리점" 류 문구를 "장팀장렌탈" 로 바꾸는 스크립트.
bundle: 같은 승인(운영 정리)의 사장님 실행용 스크립트 2개를 묶었다.
risk: high
owns:
  - customer-home/scripts/purge-related-for-purged-leads.ts
  - customer-home/scripts/purge-related-for-purged-leads.test.ts
  - customer-home/scripts/legal-doc-replace.ts
  - customer-home/scripts/legal-doc-replace.test.ts
  - _prod_batches/REPORT_PL-PV2.md
owns_source: 클로드 확인 — purge-related-for-purged-leads.ts 의 사용법 --apply(기본 미리보기)·--project 필수 확인, consultationRequests where isPurged true documentId 순 100건 페이지, relatedPurgedAt 있으면 건너뜀, purgeLeadRelated(doc.id, legalHold) 호출, relatedPurgedAt 기록, 요약 JSON 출력. 파기 함수 server/db/retentionScope.ts purgeLeadRelated 와 server/db/retentionPartnerScope.ts purgePartnerData. 처리방침 저장 legal_docs 의 privacy_policy·terms_of_service 문서 필드 contentMd(partners-recruiting/server/legalDocRead.ts 가 읽는다), 11-06 시행 예약본이 같은 문서 안 다른 필드에 있을 수 있다(클로드 미확인 — 스크립트가 문자열 필드를 전부 훑는다).
verify: cd customer-home && npx vitest run scripts/purge-related-for-purged-leads.test.ts scripts/legal-doc-replace.test.ts --testTimeout=20000 && npx tsc --noEmit -p .
attempt: 1
open:
  - none
---

# PL-PV2 — 사장님 실행용 운영 정리 스크립트 2개(미리보기 기본)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **운영 Firestore·Supabase 실접속·스크립트 실행 금지(시험은 목으로만).** 하네스 실행 금지, 백그라운드 실행 금지. 한글은 Edit 도구로. 커밋 `feat(coway): PL-PV2 파기 재정리 --rerun-done·처리방침 문구 교체 스크립트(미리보기 기본)` + REPORT(사장님이 칠 명령 예시 포함).

## 할 일 (실패하는 시험 먼저)
1. purge-related-for-purged-leads.ts 에 `--rerun-done` 추가: 있으면 relatedPurgedAt 이 있는 건도 다시 처리. 미리보기(기본)일 때는 쓰기 0회로, 건별로 "남은 개인정보 항목 수"만 센다 — 활동 기록(consultationActivities where consultationId)의 body 가 "***" 가 아닌 수, 원본 statusHistory 배열에서 note 가 비어 있지 않은 수, partnerBankAccounts/{id} 존재, partner_documents(partnerId) 수, referralCodes(partnerId) 중 ownerName 있는 수. 출력은 id 끝 4자리와 숫자만(이름·전화·메모 원문 출력 금지). --apply --rerun-done 이면 purgeLeadRelated 를 다시 부르고 relatedPurgedAt 갱신. 조회는 limit 또는 페이지(비용 가드). 시험 purge-related-for-purged-leads.test.ts(없으면 새로, 200줄 이하): 미리보기 쓰기 0회·출력에 원문 없음, --rerun-done 없으면 기존처럼 건너뜀, --apply --rerun-done 이면 purgeLeadRelated 호출, --apply 인데 --project 불일치면 종료(기존 동작).
2. 새 scripts/legal-doc-replace.ts: 인자 `--apply`(없으면 미리보기), `--project <id>`(apply 때 필수, 서비스 계정 project_id 와 일치 확인 — purge 스크립트와 같은 방식), 대상 legal_docs 의 privacy_policy·terms_of_service 두 문서. 문서의 모든 문자열 필드(중첩 포함)에서 "코웨이 더좋은 공식대리점", "코웨이더좋은 공식대리점", "코웨이 더좋은 공식 대리점", "더좋은 공식대리점" 을 긴 것부터 "장팀장렌탈" 로 바꾼다. 미리보기: 문서·필드 경로·바뀌는 횟수·앞뒤 20자 문맥(처리방침은 개인정보가 아니다)만 출력, 쓰기 0회. apply: 바뀐 필드만 update 하고 updatedAt 갱신, 바꾸기 전 원문 필드를 같은 문서의 `_backup_20261031` 맵에 한 번만 저장(이미 있으면 덮어쓰지 않음 — 되돌리기용). 그 밖의 "공식"·"대리점" 단독 단어는 건드리지 말고 미리보기에 "남은 단어 위치"로만 보고. 시험 legal-doc-replace.test.ts(200줄 이하): 미리보기 쓰기 0회, 4가지 표기 치환, 중첩 필드, 백업 한 번만, --project 불일치 종료, 단독 "대리점" 은 미변경·보고.
3. 포그라운드 verify 명령 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT(사장님 명령 예시 — package.json 의 ts 스크립트 실행 방식(tsx 등)을 확인해 맞춰라: 미리보기 2개, apply 2개 `--project coway-2026`).

## 하지 마라 / 해도 된다
- 하지 마라: 운영 접속·실행, 파기 함수(server/db) 수정, 원문 출력, 감사·정산 기록 수정.
- 해도 된다: 옵션 추가, 새 스크립트·시험.
