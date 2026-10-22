# PL-OW1 후속 보정 후보 (codex 1라운드, 레인 디스패치 뒤 도착)

레인 결과 검수 때 이미 해결됐는지 먼저 확인하고, 남은 것만 PL-OW1b 로.

1. [상] partners-recruiting/client/src/pages/Apply.consent.test.tsx:17 — Apply.tsx 가 public.config.useQuery 를 부르면 이 시험 목에 config 가 없어 렌더 시험 3건이 깨진다(owns 밖). → owns 추가, `config.useQuery → { data:{ applyLockedWeekdays:[] }, isLoading:false }` 목.
2. [상] customer-home/server/db/partnerSettings.ts:55 — 설정 쓰기가 Promise.all 이라 일부만 저장될 수 있다(문구만 반영, 요일 저장 실패). → 사이트 설정 전건을 Firestore 트랜잭션(또는 batch)으로 원자 저장 + 부분 실패 시험.
3. [중] customer-home/server/partnerSettingsGuard.ts:9 — safeParse 의 trim 결과를 버리고 원본 저장. `"  제목  "`·`"   "` → 정규화 값 저장 단언.
4. [중] PL-OW1 4번 — getSetting 자체가 reject/timeout 하면 신청 전부 막힘. → 조회 예외도 잠금 없음(통과)으로, reject 시험.
5. [중] HeroCollage.tsx:77 — 데스크톱 줄높이는 지금 1.2 인데 계약이 sm:leading-[1.25] 로 지시(모순). → HeroCollage 는 `leading-[1.35] tracking-[-0.01em] sm:leading-[1.2] sm:tracking-tight`.
