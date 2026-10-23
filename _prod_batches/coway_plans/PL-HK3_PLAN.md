---
intent: PL-HK3 — 사장님 10-23 미리보기 확인 피드백: ① "처음 문구를 좀 후킹 잘 되는 걸로" ② "고객용 아직 손볼 거 많으니까 오른쪽에 포털 링크 관련된 거 다 내려놔" ③ "글자 위에 너무 붙었다"(첫 화면 '코웨이 공식 세컨드잡 모집' 배지가 카드 윗 테두리에 걸침) ④ "2번 사진('내 조건으로 계산해 보기 ↓')도 후킹 잘 되는 걸로". 문구는 사장님 확인 사실(가입비·교육비 0원, 구매·실적 의무 없음, 하위 모집 수당 없음)만 쓴다. 첫 화면 문구는 관리자 '첫 화면 문구'에서 언제든 바꿀 수 있다(운영 설정 heroCopy 는 지금 비어 있어 기본값이 보인다). **prelaunch 브랜치 전용.**
risk: low
owns:
  - partners-recruiting/client/src/components/heroCopy.ts
  - partners-recruiting/client/src/components/heroCopy.test.ts
  - partners-recruiting/client/src/components/HeroExplainer.tsx
  - partners-recruiting/client/src/components/hk2.test.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - partners-recruiting/client/src/components/HeroCta.c7.test.tsx
  - partners-recruiting/client/src/components/px2.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/pages/Home.faq.test.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.tsx
  - partners-recruiting/client/src/components/hk3.test.tsx
  - _prod_batches/REPORT_PL-HK3.md
owns_source: 클로드 확인(prelaunch 5013b78, 미리보기 스크린샷) — 기본 문구 partners-recruiting/client/src/components/heroCopy.ts:1 `DEFAULT_HERO_EYEBROW = "코웨이 공식 세컨드잡 모집"`, :2 `DEFAULT_HERO_HEADLINE = "상담만 연결해도\n쌓이는 수수료"`, :3 `DEFAULT_HERO_STAT_LINE = "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원"`(운영 public.config heroCopy 는 eyebrow·headline·statLine 모두 null) / HeroExplainer.tsx(PL-HK2) 문장 (가) "코웨이 렌탈이 필요한 지인을 소개하고, 계약이 되면 건마다 수수료를 받는 부업이에요." (나) "가입비·교육비 0원 · 제품 구매나 실적 의무 없음" (다) "* 자세한 조건은 상담 시 안내" / 포털 링크: HeroScrollSequence.tsx:177 `<Link href="/customer" …>이미 세컨드잡 회원이신가요? 포털 →</Link>`, HeroCollage.tsx:86-87 같은 링크, pages/ApplyComplete.tsx:68-72 `customerToken` 있으면 "신청 상태·활동 체크리스트 확인하기" 버튼(/customer?token=) — /customer 경로(App.tsx:51)는 문자로 받은 링크용으로 남긴다 / 배지 붙음: HeroScrollSequence.tsx:165-168 제목 블록(z-30)이 :180-181 카드 보드(`absolute inset-x-0 … z-20`, 안쪽 `<div className="relative grid grid-cols-3 gap-2 sm:gap-3 … p-3 sm:p-5 w-full">`)보다 높아 배지가 보드 윗 테두리에 걸침 / 계산 버튼 WalletCard.tsx:179-186 `내 조건으로 계산해 보기 ↓` / 옛 문구를 원문 검사하는 시험: heroCopy.test.ts, HeroCollage.test.tsx, HeroCta.c7.test.tsx, HeroScrollSequence.test.tsx, px2.test.tsx, pages/Home.faq.test.tsx, pages/Home.test.tsx, hk2.test.tsx.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HK3 — 세컨드잡 첫 화면 문구·포털 링크 내리기·여백·계산 버튼

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인. **아래 문장을 글자 그대로 쓴다.** HeroScrollSequence.tsx 는 200줄을 넘기지 마라. **실패하는 시험 먼저**(hk3.test.tsx). 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-HK3-<번호> …` + REPORT(verify 원문 끝 30줄). 기존 시험의 옛 문구 기대값은 새 문구로 **갱신만**(단언 삭제 금지).

## 할 일
1. **첫 화면 기본 문구**(heroCopy.ts): EYEBROW `"코웨이 공식 세컨드잡"`, HEADLINE `"0원으로 시작하는\n코웨이 소개 부업"`, STAT_LINE `"지인에게 코웨이 렌탈을 소개하고, 계약될 때마다 수수료를 받아요"`. HeroExplainer.tsx 에서 문장 (가)를 지우고 (나)·(다)만 남긴다(같은 뜻이 STAT_LINE 으로 올라감).
2. **포털 링크 내리기**: HeroScrollSequence.tsx:177 과 HeroCollage.tsx:86-87 의 "이미 세컨드잡 회원이신가요? 포털 →" 링크 삭제. ApplyComplete.tsx 의 "신청 상태·활동 체크리스트 확인하기" 버튼(customerToken 분기) 렌더 삭제(customerToken 읽는 줄은 다른 곳에서 안 쓰면 같이 정리). **App.tsx 의 /customer 경로와 CustomerPortal 화면은 그대로 둔다**(문자로 받은 링크용). 시험: 홈·신청 완료 화면에 href="/customer" 링크와 "포털" 글자가 없다.
3. **배지 여백**: HeroScrollSequence.tsx 카드 보드 안쪽 div 의 `p-3 sm:p-5` 를 `px-3 py-14 sm:px-5 sm:py-20` 으로(보드가 제목 블록 전체를 감싸 배지가 테두리 안쪽에 오게). HeroCollage 에도 같은 구조의 보드가 있으면 같은 비율로.
4. **계산 버튼**(WalletCard.tsx): `내 조건으로 계산해 보기 ↓` → `나는 한 달에 얼마 받을까? 계산해 보기 ↓`. 수입 설정이 비어 있어 계산기 대신 안내가 나오는 경우에도 문구는 같다(링크 대상 #income-simulator 그대로).
5. hk3.test.tsx: 새 기본 문구 3개, 포털 링크 없음, 계산 버튼 새 문구, HeroExplainer 에 (가) 문장 없음·(나)(다) 있음.

## 하지 마라 / 해도 된다
- 하지 마라: 수치·금액 추가, 관리자 '첫 화면 문구' 로직 변경, /customer 경로 삭제, 버튼 "내가 신청하고 수수료 받아가자" 변경.
- 해도 된다: 새 시험 파일, 기존 시험 기대값 갱신.
