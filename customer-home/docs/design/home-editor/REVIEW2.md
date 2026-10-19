판정 기준상 실제 고객 화면·안전성까지 충족하지 못해 현재 설계는 승인 불가입니다.  
(1) 1판 P1 ① 기본값 동일성: **부분 반영** — 단일 JSON·스냅샷은 명시했으나 아래 HED1 누락 존재.  
② 첫 화면 성능: **반영** — 최상위 1회 조회 후 props 전달([SPEC.md](A:/안티그래비티/코웨이/customer-home/docs/design/home-editor/SPEC.md:39)).  
③ 캐시 무효화: **부분 반영** — 갱신·판본은 명시했지만 고객이 판본 변경을 감지하는 방식이 없다.  
④ 초안/게시/되돌리기: **부분 반영** — 불변 판본·CAS는 있으나 게시본 기준 CAS가 빠졌다.  
⑤ 권한·감사: **부분 반영** — API별 절차는 있으나 전역 초안 권한과 경고 무시 감사 내용이 불충분하다.  
(2) **P1 캐시:** `refreshPublicKey("homeLayout")`은 현재 미등록 키라 `unknown_key`가 된다([publicRefresh.ts](A:/안티그래비티/코웨이/customer-home/server/db/publicRefresh.ts:1), [publicRefresh.ts](A:/안티그래비티/코웨이/customer-home/server/db/publicRefresh.ts:30)); 키와 독립 loader를 등록하라.  
**P1 캐시:** 다른 Vercel 인스턴스는 메모리 값을 60초 우선 반환하며([publicReadCache.ts](A:/안티그래비티/코웨이/customer-home/server/db/publicReadCache.ts:80)), 고객 쿼리는 기본 60초 stale·무폴링이다([createAppClient.ts](A:/안티그래비티/코웨이/customer-home/client/src/lib/createAppClient.ts:49)); 판본 폴링/ETag와 인스턴스 간 무효화를 설계하라.  
**P1 데이터/API:** 게시 시 `draftRevisionId`만 받고 현재 `publishedRevisionId` 비교가 없어 롤백·타 게시 뒤 오래된 초안을 덮어쓸 수 있다([SPEC.md](A:/안티그래비티/코웨이/customer-home/docs/design/home-editor/SPEC.md:21)); `expectedPublishedRevisionId` CAS를 추가하라.  
**P1 권한:** `managerProcedure`에는 `branch_manager`도 포함되므로 전역 단일 초안을 지점장이 변경한다([trpc.ts](A:/안티그래비티/코웨이/customer-home/server/_core/trpc.ts:111)); 본사 전용 절차 또는 지점 스코프 모델로 분리하라.  
**P2 데이터:** SPEC의 `bestProductIds`가 현 분류 타입·스키마에 없다([storeTypes.ts](A:/안티그래비티/코웨이/customer-home/shared/storeTypes.ts:19)); 필드·검증·기존 `productIds.slice(0,5)` 호환 기본값을 명시하라.  
**P2 감사:** 기존 `createAuditLog`는 독립 `add`라 게시 트랜잭션과 원자적이지 않다([auditLogs.ts](A:/안티그래비티/코웨이/customer-home/server/db/auditLogs.ts:17)); 같은 Firestore tx에 감사 문서를 쓰고 무시한 코드도 저장하라.  
(3) HED1은 현재 **화면 무변화 배포 불가**: `homeTopLogic`의 fallback 검색 동작([homeTopLogic.ts](A:/안티그래비티/코웨이/customer-home/client/src/store/sections/homeTopLogic.ts:91))이 새 모델에 없고, 빈 그룹 생략도 보존되지 않았다.  
`productFinderLogic`의 need/space 이동과 `StoreHomeContent`의 9개 순서는 대응되지만, 추천 기본값 최대 6은 현재 PC 자동 8개([HomeRecommendSection.tsx](A:/안티그래비티/코웨이/customer-home/client/src/store/sections/HomeRecommendSection.tsx:56))를 바꾼다.  
(4) 배치는 HED1이 HED2의 공개 API에 의존해 순서가 역전됐고 HED2도 저장소·CAS·감사·캐시를 한꺼번에 묶었다; schema/repository/router/cache/client 순으로 더 쪼개고 각 배치에 harness exit 0을 명시하라.  
200줄은 신규 파일 게이트가 실제 존재하지만([line-limit.mjs](A:/안티그래비티/코웨이/customer-home/scripts/harness/line-limit.mjs:65)), 현재 배치 크기로는 책임 분리가 보장되지 않는다.  
수정 후 승인
