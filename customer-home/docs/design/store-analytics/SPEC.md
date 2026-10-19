# SPEC — 새 스토어 방문자 분석 · 2판 · 2026-10-19 (PRD 2판 기준)

> 상태: **설계**(구현 전). 2판 변경(codex REVIEW2 "구현 승인 불가" 반영 — 아래가 1판 해당 부분을 대체):
> - **직원 표시(internal) 위조 차단**: 클라이언트 internal 입력 금지(서버가 batch 의 internal 필드 무시). 관리자 앱이 로그인 후 `POST /api/track/mark-internal`(관리자 ID 토큰 필수)로 자기 sid 를 등록 → 서버가 Redis `analytics:internal:{sid}` 1년. 롤업이 이 집합의 sid 를 제외.
> - **귀속 상태**: 수집 시 서버가 cta_click 을 받으면 Redis `analytics:last:{sid}` = `{ sectionId, ts, assisted: 최근 섹션 5개 }`(TTL 30분)로 갱신. 접수 때 이 1개 키만 읽어 귀속(이벤트 재조회 없음).
> - **롤업**: 하루 몰아 계산 대신 **시간별 증분** — `analyticsHourly/{YYYY-MM-DD-HH}` 를 매시 15분에 직전 1시간만 집계(체크포인트 `systemConfigs/analyticsRollup.lastHour`, 실패 시 다음 실행이 빠진 시간부터 최대 6시간 따라잡음), 일 문서는 시간 문서 24개 합산. 한 번 실행 상한 25초·이벤트 5만 건, 넘으면 체크포인트를 중간 시각으로 두고 다음 실행이 이어서(조용한 누락 금지 — 상한 도달은 경보).
> - **스케줄러**: vercel cron 이 없으므로 기존 GitHub Actions `.github/workflows/cron.yml` 에 매시 15분 `analytics-rollup` 잡 추가(CRON_SECRET, 실패 시 재시도 2회·관리자 알림). 동시 실행 방지는 Redis 잠금 5분.
> - **출시 순서(단계 배포)**: ① ANL0 처리방침 고지 문구(사장님 확인)·푸터 '분석 거부'·거부 시 sid 미생성 → ② ANL2 서버 수집 확장(새 이벤트 받기만, 화면 영향 없음)·Supabase 인덱스 `(app, sid, ts, type)` → ③ ANL3 롤업·스케줄러 → ④ ANL1 계측 활성화(기능 플래그 `analytics_v2`, 기본 꺼짐 → 켜는 날 = metricsStartAt) → ⑤ ANL4 화면. 각 단계 하네스·배포 따로.
> - **지표 경계**: 롤업 문서에 `schemaVersion: 2`·`metricsStartAt`(analytics_v2 켠 시각) — 그 전 데이터는 새 지표(퍼널·섹션)에서 제외, 화면에 "새 기준 집계 시작일" 표시.
> - **법적 근거**: 수집 목적·항목·보관·거부 방법을 처리방침에 먼저 게시(①). 사전 동의 배너 필요 여부는 사장님(개인정보 책임자) 판단 — open. 필요로 결정되면 거부 기본값을 '동의 전 수집 안 함'으로 바꿀 수 있게 플래그 하나로 설계.

## 1. 이벤트(shared/analytics.ts 허용 type 확장)
| type | name | props(개인정보 금지 — id·코드만) | 언제 |
|---|---|---|---|
| page_view | 경로(토큰 마스킹) | 세션 첫 건만 `entry: { ref: referrer 호스트, utm_source, utm_medium, utm_campaign, partner, share }` | 경로 바뀔 때 |
| section_view | sectionId | – | 홈 섹션 50% 이상 1초, **sid 별 섹션당 1회**(sessionStorage seenSections) |
| cta_click | sectionId | `{ target: "product"|"category"|"guide"|"consult"|"other", targetId? }` | 섹션 안 링크·버튼 |
| product_view | productId | `{ fromSection? }`(직전 cta_click 섹션) | 제품 상세 열림 |
| guide_view | slug | – | 안내 글 열림 |
| consult_open | 페이지 경로 | `{ fromSection? }` | 상담 창 열림 |
| consult_submit | – | **서버만 기록**(클라이언트 전송 거부) | 상담 생성 성공 |

- 기존 type(step·scene_view·portal_open·apply_*·dwell)은 유지(옛 쇼룸·포털).
- 클라이언트 `track.ts`: 분석 거부 표시(localStorage `coway_analytics_optout_v1 = "1"`)면 아무것도 보내지 않고 sid 도 만들지 않음. 페이지 떠날 때 큐를 20건씩 반복 전송, 실패분 localStorage 에 최대 200건 보관 후 다음 방문 재전송.
- 관리자 앱(admin-main)은 로드 시 `coway_internal_v1=1`(localStorage, 1년)을 심음 → 고객 앱 track 이 batch 에 `internal: true` 를 실음.

## 2. 서버 수집(server/_core/track.ts·db/analyticsEvents.ts)
- 저장 필드 추가: `bot`(ua_class bot), `internal`, `entryClass`(세션 첫 page_view 의 유입 분류: search_naver·search_google·search_other·ai·ad·share·partner·direct — 서버가 ref 호스트·utm 으로 분류), `expire_at`(Supabase 포함 — 13개월).
- `ipHashSecret` 없으면 운영(NODE_ENV production) 기동 실패.
- consult_submit: 상담 생성 성공 직후 서버가 `{ type:"consult_submit", sid, props:{ consultationId, attributedSection, assistedSections, entryClass } }` 저장. 귀속: 같은 sid 의 cta_click 중 접수 시각 30분 안 마지막 것의 sectionId(저장된 이벤트에서 조회 — 클라이언트 값 불신), 그 전 30분 안 다른 섹션의 cta_click·section_view 는 assisted. 상담 문서 source 에 `sid` 만 추가(sectionId 는 서버 계산값을 상담 문서 `attribution` 에 저장).
- 죽은 호출 client/src/lib/specialChannel.ts:53 → track() 로 교체.

## 3. 롤업(analyticsDaily)
- 문서 `analyticsDaily/{YYYY-MM-DD}`(KST): `{ visitors, sessions, entries: {class: {visits, submits}}, devices, pages: top100, products: top200, guides, sections: { [sectionId]: { views, clicks, consultOpens, submits, assisted } }, funnel: { visit, productView, consultOpen, submit }, botEvents, internalEvents, computedAt, version }` — bot·internal 은 본 지표에서 제외.
- 크론 `/api/cron/analytics-rollup`(CRON_SECRET): 매일 02:00 KST, 어제·그제·사흘 전을 다시 계산해 **덮어씀**(멱등). 원천은 Supabase 면 SQL 집계, Firestore 면 날짜 범위 페이지 순회(상한 50만 건, 넘으면 표본 표시).
- 문서 800KB 넘으면 pages·products 를 하위 문서 `analyticsDaily/{date}/parts/{dim}` 로.
- 새 단순 컬렉션 analyticsDaily(분류표 등록 — 트랜잭션 없음).

## 4. 관리자 API·화면
- `analytics.dailyRange({ from, to })`(manager) → 롤업 문서들(최대 92일) + `today`(오늘 근사: 최근 이벤트 2,000건 상한, "집계 중" 표시).
- 화면(마케팅 › 방문자 분석): 요약 카드(방문자·접수·전환율·전 기간 대비) / 퍼널 / **섹션 성적표**(노출·클릭률·상담 열기·접수·보조, 노출 100 미만은 "데이터 부족") / 유입별 방문·접수 / 인기 제품·분류·안내 글 / 기기 / 접힌 "옛 3D 쇼룸".
- 홈 편집기(HED 2차)는 `analytics.sectionScores({ days: 7 })` 로 섹션별 같은 값.

## 5. 처리방침 기본값(server/db/legalDefaults.privacy.ts) — 사장님 문구 확인 후
- 자동 수집: "익명 방문자 식별값(브라우저 저장, 30일)", "화면 이동·클릭 기록(제품·섹션 단위, 개인 식별 정보 없음)".
- 보관: "이용 기록 13개월 후 자동 삭제", "접속 IP 는 원문 저장 없이 하루 단위 해시로만".
- 거부: "사이트 하단 '분석 거부'로 이용 기록 수집을 멈출 수 있음".

## 6. 배치(레인은 나누고 배포는 묶음)
- ANL1 클라이언트 계측(track.ts 거부·재전송·internal, 섹션 노출 1회 훅, cta_click·product_view·guide_view·consult_open, 푸터 '분석 거부')
- ANL2 서버(스키마 확장·유입 분류·bot/internal·expire_at·ipHashSecret 필수·consult_submit 귀속·specialChannel)
- ANL3 롤업 크론·analyticsDaily·dailyRange/sectionScores API
- ANL4 관리자 화면 개편·도움말 + 처리방침 기본값(사장님 확인)
- 시험: 거부 시 전송 0·sid 없음, 섹션 노출 세션당 1회, 귀속(마지막 클릭·30분·조작 무시), 롤업 멱등(두 번 돌려도 같음)·bot/internal 제외, 운영 ipHashSecret 없으면 기동 실패.
