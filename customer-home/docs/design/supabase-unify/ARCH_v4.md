> status: 대체됨 → PRD/SPEC 4판 — 코덱스 v4 검수 불합격(Firebase 보관·예비 사본은 0손실과 충돌·무료 한도 33분 소진)
> 판정 기준(사장님 취지): "실사용 전이니 한 번에 파이어베이스 의존을 정리하고 Supabase 를 주 DB 로. 손님 데이터 0 손실 + 사이트 계속 동작 + 유입이 몰려도 버틸 것 + 싸게."

# ARCH v4 — 사장님과 확정한 구조 (2026-10-18) · PRD/SPEC 3판에 대한 변경점

PRD.md·SPEC.md(3판, 코덱스 2차 조건부 합격)는 "Firestore 호환 어댑터로 680곳 그대로" 였다. 사장님 질문("허점이 많다, 엔터프라이즈는 어떻게?") 이후 아래로 바뀌었다. 이 문서는 변경점만 적는다(나머지는 3판 그대로).

## 1. 갈아끼우는 방식 — C(절충)
- **중요 도메인은 정석 재작성**: 상담(consultationRequests + 하위 activities·messages·estimates·quotes·statusHistory), 직원·세션·MFA(users + sessions), 정산·보상(settlements·partnerSettlements·reward*·attributionDisputes), 제품·가격(products + priceHistory·pendingPricing, productRentalPlans, productPositions, systemConfigs/pricing_rules), 배정·카운터·크론 임대·락(autoAssign·docCounters·cron_leases·rate_guard·leadGuards). → 도메인별 저장소 모듈(repository)과 Postgres 정식 표·제약·색인, 트랜잭션은 SQL 트랜잭션(SELECT … FOR UPDATE / 낙관 잠금 version)으로. runTransaction 82곳 대부분이 여기.
- **나머지 60여 개 설정·기록류**(CMS·알림·추적·감사 등)는 단순 문서 어댑터(id + JSONB, get/set/update/delete/where==/orderBy/limit 정도) — 트랜잭션·collectionGroup·FieldValue 흉내 없음. 쓰는 곳이 흉내 밖 기능을 쓰면 그 컬렉션은 정석 쪽으로 승격.
- 이관: 실사용 전 → 쓰기 동결 15분 → 최종 덤프 → 전건 해시(시각 포함) → 배포(3판 컷오버 절차 유지).
- 로그인: Firebase Auth 유지(3판과 같음).

## 2. 유입 대응(부하)
- 목표: 동시 방문 1,000명, 상담 신청 초당 10건, 화면 응답 p95 2초 이내, 상담 신청 유실 0.
- 고객 읽기는 기존 공개 캐시(메모리→Redis→사본)로 DB 미도달. 쓰기만 DB.
- Vercel 인스턴스당 pool 1 + Supavisor transaction mode + attachDatabasePool, DB 장애·연결 고갈 시 상담 신청은 failover_leads 로 받아 재생.
- 부하 시험(Preview 실 Supavisor)이 컷오버 FAIL 조건.

## 3. 저장 계층(사장님 안)
| 저장소 | 역할 |
|---|---|
| Supabase(Postgres) | **주 DB** — 현재 데이터 전부, 모든 조회·트랜잭션·통계 |
| Firebase(Firestore, 무료 요금제) | ① **옛 기록 보관소**: Supabase 용량 50% 넘으면 오래된 데이터(예: 완료 후 1년 지난 상담, 지난 추적·감사 기록)를 Firestore 로 옮기고 Supabase 에서 삭제 — 관리자 검색에 "옛 기록 포함" 선택칸을 켜면 Firestore 에서 조건 검색해 합쳐 보여줌(기본 검색은 Supabase 만). ② **예비 사본**: 매일 Supabase 에서 바뀐 문서만 Firestore 로 복사(무료 쓰기 한도 2만/일 — 넘으면 다음날 이어서, 80% 알림). Supabase 장기 장애 시 예비로 전환 가능. |
| R2 | **최후 백업**: 매일 Supabase 전체 덤프 파일. |

- 보관소로 옮기기: 개수·내용 해시 대조가 맞을 때만 Supabase 에서 삭제. 손님 상담 법정 보존 5년은 어느 쪽이든 유지(보존 기간 지나면 둘 다 삭제).
- Firestore 무료: 읽기 5만/일·쓰기 2만/일·삭제 2만/일·저장 1GB(초과 소액 과금). 10-16 운영 크롤이 읽기 한도를 소진한 사고 있음.

## 4. 열린 질문(검수에서 판정 바람)
- 같은 데이터가 Supabase·Firestore(예비 사본) 두 곳에 있을 때 "옛 기록 포함" 검색이 예비 사본과 보관본을 구분하는가, 중복 표시·개인정보 삭제 요청(파기) 처리가 두 곳 모두에서 되는가.
- 예비 사본을 매일 바뀐 것만 넣는 방식으로 "Supabase 장기 장애 시 전환"이 실제로 가능한가(최대 1일 유실, 전환 시 코드 경로).
- 이 3계층이 사장님 취지 대비 과한가 — 더 단순한 대안이 같은 효과를 내는가.
