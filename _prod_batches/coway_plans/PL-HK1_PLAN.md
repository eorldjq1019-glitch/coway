---
intent: PL-HK1 — 사장님 10-23 "세컨드잡 프론트 먼저, 시작부터 끝까지 후킹이 잘 되는지 — 들어와서 이해를 못 하고 돈 내야 되나부터 시작해서 이게 뭐냐는 사람들도 있다". 운영 사이트 실검수(375px)에서 사장님 확인 없이 고칠 수 있는 것: ① 방문자에게 관리자용 문구 노출("관리자 설정 후 표시됩니다", "수수료 단가 설정 후 상세 시뮬레이션 계산기를…") ② "카카오 상담 채널은 곧 연결됩니다" 준비 중 문구 ③ 처음 온 사람이 모르는 말("공식대리점 앱 주문", "고객 포털"). (한 줄 설명·비용 질문·다단계 질문 등 사실 확인이 필요한 문구는 사장님 답을 받은 뒤 PL-HK2.) **prelaunch 브랜치 전용.**
risk: low
owns:
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.test.tsx
  - partners-recruiting/client/src/pages/PartnerTools.tsx
  - partners-recruiting/client/src/pages/PartnerTools.test.tsx
  - partners-recruiting/client/src/components/home/ContactSections.tsx
  - partners-recruiting/client/src/components/home/ProcessSteps.tsx
  - partners-recruiting/client/src/data/careerScenarios.ts
  - partners-recruiting/client/src/components/hk1.test.tsx
  - _prod_batches/REPORT_PL-HK1.md
owns_source: 클로드 확인(prelaunch f2bc7c9 + 운영 good.cowaygoodlife.kr 375px 텍스트) — 수입 표시 게이트 partners-recruiting/client/src/components/WalletCard.tsx:142-144 `hasEvidence = Boolean(commission.asOf…)`, `isUnconfigured`, :169 `{isUnconfigured ? "관리자 설정 후 표시됩니다" : …}`(운영 public.config 의 commission 은 perUnitKrw 200000·byCategory 15종이 있으나 asOf 가 없어 이 문구가 보임), 시험 WalletCard.test.tsx:21-24 "설정이 없는 경우 0원 대신 '관리자 설정 후 표시됩니다' 안내를 렌더한다 (회귀 핀 5)" — 0원·가짜 수치를 보이지 않게 하는 핀의 취지는 유지 / IncomeSimulator.tsx:70-78 단가 없을 때 "예상 활동 수익 (평균)" + "수수료 단가 설정 후 상세 시뮬레이션 계산기를 이용하실 수 있습니다." / PartnerTools.tsx:132-136 `{!hasRate ? …"수수료 단가 설정 후 상세 수익 계산기를 이용하실 수 있습니다."…}` / home/ContactSections.tsx:15-32 카카오 블록(kakaoChannelUrl 없으면 :27 "카카오 상담 채널은 곧 연결됩니다.") — 운영 public.config kakaoChannelUrl "" / home/ProcessSteps.tsx:37-41 "03 수익창출" "공식대리점 앱 주문" "공식대리점 전용 앱으로 상담부터 주문입력까지 한번에 OK!" / data/careerScenarios.ts:24 "…현재 상태와 필요한 행동을 고객 포털에서 확인할 수 있습니다."
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HK1 — 세컨드잡 사이트에서 관리자·준비 중 문구 걷어내기, 쉬운 말

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. **실패하는 시험 먼저**(hk1.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-HK1-<번호> …` + REPORT(verify 원문 끝 30줄). **수치·약속 문구를 새로 지어내지 마라** — 아래에 적힌 문장만 쓴다.

## 할 일
1. **수입 카드(WalletCard)**: isUnconfigured 일 때 "관리자 설정 후 표시됩니다" 대신 "예상 수입은 상담 때 제품별로 안내해 드려요"(작은 글씨, 0원·숫자 없음). 회귀 핀 5(WalletCard.test.tsx:21-24)는 "설정이 없으면 0원도 숫자도 없이 상담 안내 문구를 렌더한다"로 기대값만 새 문구로 갱신(0원 미표시 단언은 유지·추가).
2. **수입 계산기(IncomeSimulator)**: 단가 없을 때 제목 "예상 활동 수익" 아래 문구를 "제품별 수수료는 상담 때 자세히 안내해 드려요." + '상담 신청하기' 버튼(/apply, 기존 버튼 스타일 재사용)으로. PartnerTools.tsx:132-136 한국어 문구도 같은 문장(영어 문구는 그대로).
3. **카카오**: ContactSections 에서 kakaoChannelUrl 이 비어 있으면 '더 빠른 상담이 필요하다면 / 카카오 채널을 통해…' 블록 전체를 렌더하지 않는다(활동 도구 링크는 그대로 보이게 구조를 나눈다). 시험: URL 없음 → "카카오" 글자 없음, 있음 → '카카오 상담하기' 링크.
4. **쉬운 말**: ProcessSteps 03 제목 "공식대리점 앱 주문" → "전용 앱으로 렌탈 접수", 설명 → "고객이 렌탈을 원하면 전용 앱으로 바로 접수해요. 앱 사용법은 담당자가 알려 드려요." careerScenarios.ts:24 "고객 포털" → "신청 현황 화면".
5. hk1.test.tsx: 홈 주요 컴포넌트 렌더 결과에 "관리자", "설정 후", "곧 연결" 문구가 없다(단가·asOf·카카오 URL 모두 빈 설정으로).

## 하지 마라 / 해도 된다
- 하지 마라: 수수료 금액·지원금·소득 수치 문구 추가, 첫 화면 제목·FAQ 변경(HK2), 관리자 설정 로직 변경.
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 문구로 갱신(단언 삭제 금지).
