# 코웨이 인수인계 — 2026-10-23 저녁 재부팅 전

> 사장님 지시: "세컨드잡 우선", 고객용은 미룸. 안티 모델 = gemini-3.8-flash-low(사장님 "가성비"), 한도 걸리면 비싼 모델로 넘기지 말고 사장님께 계정 전환 요청.
> 안티가 "완료" 보고하고 **커밋을 빠뜨리는 일이 오늘 5회** — 검수 1단계는 lane 의 git status. 계약 owns 에 "바꾸는 화면을 원문 검사하는 시험·도움말 파일"을 grep 으로 넣을 것(오늘 4회 보정 계약).

## 브랜치 상태
- **main** HEAD 49326d9 — origin/main(1f00ee0) 대비 **99커밋 미푸시**(2차 배포 이후). 들어간 것: B4d·INT6·LV1(+b)·RP1(+b)·BK1·UI1·PR1(+b)·PLD1·PX3(+b)·PX4(+b)·B9 및 계약 문서. **배포 전 필수**: 깨끗한 작업 폴더 하네스 → 관리자 QA 레인(facts 재생성 — B9 가 integration describe 하나를 지웠다) → main 하네스·partners 검증 → N2 push.
- **prelaunch** HEAD 5013b78(원격 origin/prelaunch 도 5013b78 — 10-23 N5 로 첫 push, Vercel 미리보기 `eorldjq1019-glitch-coway-partners-…vercel.app` 는 Vercel 로그인 보호). 들어간 것: C1·C1b·C1c·C3·C3b·C4·C6·C7·C8·C8b·C25·PX1·PX2·HK1·HK2. 사장님 미리보기 확인 → 피드백이 HK3.

## 진행 중이던 레인(c:/tmp/…, 재부팅 후에도 남아 있음)
| 레인 | 계약 | 상태 | 다음 |
|---|---|---|---|
| plhk3 | PL-HK3(세컨드잡 첫 문구 "0원으로 시작하는 / 코웨이 소개 부업"·포털 링크 내리기·배지 여백·계산 버튼) — prelaunch 5013b78 기반 | 안티 한도(429, 148h)로 중단, 파일 9개 미커밋 | 계정 전환 후 agy_prompt_cont 로 이어서 → 검수 → prelaunch 에 cherry-pick → 사장님 확인 → **세컨드잡만** 운영 반영 여부 물음 |
| plqa1 | PL-QA1(점검 계정 숨김) | 안티 "완료"·커밋 누락, 파일 11개 미커밋, 시험 단언 교체 확인함 | 클로드가 customer 하네스 + partners check·harness·test 직접 실행 → 통과면 클로드가 커밋 → main cherry-pick |
| plrp2 | PL-RP2(직급별 권한 서버 차단, 대표 전용 8메뉴 잠금 A안 기본값) | 안티 "63/63"·커밋 누락, 파일 34개 미커밋 | 위와 같이 직접 검증 후 커밋·합류. A안은 사장님 확인 대기(마지막 질문 목록) |
| plpt1 | PL-PT1 커밋 7c89a95(클로드 커밋) + PL-PT1b(하네스 등록 3곳) 진행 중 | 미커밋 3 | PT1b 결과 확인 → 하네스 63/63 → main 합류 |

### 재부팅 직전 갱신
- **QA1·RP2 는 클로드가 직접 검증 후 커밋해 main 에 합류 완료**(QA1 c6f6fdd: customer 63/63·partners 11/11 / RP2 f0ee3ea: 하네스 62/63 중 vitest 게이트만 과부하 실패, 단독 vitest 5997 통과). 위 표의 plqa1·plrp2 행은 끝났다. **main 배포 전 깨끗한 작업 폴더 하네스에서 RP2 vitest 를 다시 확인할 것.**
- 남은 레인: plhk3(이어서), plpt1(PT1b 결과 확인).

## 사장님 결정 대기(마지막에 모아서)
1. RP2 A안(대표 전용 8메뉴는 현장 직급에 켤 수 없음) 확인.
2. 세컨드잡 전자계약 방식(PRD_PARTNER_CONTRACT_DOCS_20261023.md — 추천 A 자체+문자 인증), 서명 전 추천 링크 숨김, 계약서 수수료율·지급일·해지 조건, R2 비공개 버킷 생성(서류 올리기).
3. 수수료 지급일(지금 "상담 때 안내"), 고객 견적 7년 약정 노출.
4. 관리자 '가격 규칙 → 세컨드잡 수수료 → 세컨드잡 단가 저장' 1회 클릭(asOf 저장 → 수입 예시 표시).
5. 보안 확인 5건(마지막): GitHub 토큰·R2 공개·MFA 유예·옛 Supabase 키·DB 접속 주소. IP_HASH_SECRET 은 나중.
6. 관리자 실주행 검사(사장님 테스트 계정) — 마지막.

## 참고 문서
- 실검수 1차: _prod_batches/AUDIT_VISUAL_20261023.md (PX1~PX4 로 반영됨)
- 직급 권한 설계: _prod_batches/PRD_ROLE_MODULE_PERMS_20261023.md
- 판정 기록: _prod_batches/coway_plans/_review/RULINGS_20261023.md
