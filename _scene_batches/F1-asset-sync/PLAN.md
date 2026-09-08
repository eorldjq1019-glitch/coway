---
intent: 확정된 쇼룸 이미지 20장을 customer-home 앱이 실제로 읽는 정적 에셋 경로(client/public/assets/scene_*.jpg)에 덮어써서 연결한다. 코드는 이미 이 파일명을 참조하므로 파일 교체만으로 연결된다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_purifier.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_air.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_bidet.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_softener.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_mattress.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_style.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_induction.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_massage.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_studio_dehumidifier.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_purifier.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_purifier_stand.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_air.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_bidet.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_softener.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_mattress.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_style.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_induction.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_massage.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_tworoom_dehumidifier.jpg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/scene_center_softener.jpg
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python -c "import hashlib;from PIL import Image;P='C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품';A='customer-home/client/public/assets';pairs=[('원룸/01_정수기','studio_purifier'),('원룸/02_공기청정기','studio_air'),('원룸/03_비데','studio_bidet'),('원룸/04_연수기','studio_softener'),('원룸/05_매트리스','studio_mattress'),('원룸/06_의류청정기','studio_style'),('원룸/07_인덕션','studio_induction'),('원룸/08_안마의자','studio_massage'),('원룸/09_제습기','studio_dehumidifier'),('투룸/01_정수기','tworoom_purifier'),('투룸/01b_정수기스탠드','tworoom_purifier_stand'),('투룸/02_공기청정기','tworoom_air'),('투룸/03_비데','tworoom_bidet'),('투룸/04_연수기','tworoom_softener'),('투룸/05_매트리스 O','tworoom_mattress'),('투룸/06_의류청정기','tworoom_style'),('투룸/07_인덕션','tworoom_induction'),('투룸/08_안마의자','tworoom_massage'),('투룸/09_제습기','tworoom_dehumidifier'),('다가구/04_연수기','center_softener')];h=lambda p:hashlib.md5(open(p,'rb').read()).hexdigest();bad=[d for s,d in pairs if h(P+'/'+s+'/참조_완성쇼룸.jpg')!=h(A+'/scene_'+d+'.jpg') or Image.open(A+'/scene_'+d+'.jpg').size!=(768,1376)];print('BAD' if bad else 'OK',bad or len(pairs));raise SystemExit(1 if bad else 0)"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# F1 — 쇼룸 에셋 20장 교체 (파일 복사만)

## 계약 요약
- 하는 일: 아래 표의 **원본 → 대상**으로 파일을 **덮어쓰기 복사**한다. 20건. 대상 파일명은 이미 존재하며 코드(`client/src/components/home/1an/realsceneTypes.ts`)가 그 이름을 참조하므로 **코드는 한 줄도 고치지 않는다.**
- 금지: 코드·매핑 파일 수정, 리사이즈·재인코딩·최적화, 다른 에셋 삭제·이름변경, `git add`·`git commit`·`git push`. 원본 폴더의 파일도 건드리지 않는다(읽기만).
- 복사 후 `verify`를 1회 실행해 출력(`OK 20`)과 exit code를 그대로 첨부한다. `BAD [...]`가 나오면 해당 항목의 원본·대상 경로를 다시 확인해 복사하고 한 번만 재실행한다.

## 원본 → 대상 표
원본 루트 `P` = `C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품`
대상 루트 `A` = `C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets`

| # | 원본 (`P/…/참조_완성쇼룸.jpg`) | 대상 (`A/…`) |
| :-- | :-- | :-- |
| 1 | 원룸/01_정수기 | scene_studio_purifier.jpg |
| 2 | 원룸/02_공기청정기 | scene_studio_air.jpg |
| 3 | 원룸/03_비데 | scene_studio_bidet.jpg |
| 4 | 원룸/04_연수기 | scene_studio_softener.jpg |
| 5 | 원룸/05_매트리스 | scene_studio_mattress.jpg |
| 6 | 원룸/06_의류청정기 | scene_studio_style.jpg |
| 7 | 원룸/07_인덕션 | scene_studio_induction.jpg |
| 8 | 원룸/08_안마의자 | scene_studio_massage.jpg |
| 9 | 원룸/09_제습기 | scene_studio_dehumidifier.jpg |
| 10 | 투룸/01_정수기 | scene_tworoom_purifier.jpg |
| 11 | 투룸/01b_정수기스탠드 | scene_tworoom_purifier_stand.jpg |
| 12 | 투룸/02_공기청정기 | scene_tworoom_air.jpg |
| 13 | 투룸/03_비데 | scene_tworoom_bidet.jpg |
| 14 | 투룸/04_연수기 | scene_tworoom_softener.jpg |
| 15 | 투룸/05_매트리스 O (폴더명에 공백+O 포함) | scene_tworoom_mattress.jpg |
| 16 | 투룸/06_의류청정기 | scene_tworoom_style.jpg |
| 17 | 투룸/07_인덕션 | scene_tworoom_induction.jpg |
| 18 | 투룸/08_안마의자 | scene_tworoom_massage.jpg |
| 19 | 투룸/09_제습기 | scene_tworoom_dehumidifier.jpg |
| 20 | 다가구/04_연수기 | scene_center_softener.jpg |

## 보고
복사 20건 목록(원본 크기 = 대상 크기 바이트) / `verify` 출력·exit code / `git status --short customer-home/client/public/assets` 결과를 그대로 붙인다(참고: scene_studio_*·scene_tworoom_* 은 아직 커밋된 적이 없어 `??`로, scene_center_softener는 `M`으로 보이는 게 정상. scene_center_mattress·purifier·style의 `M`은 이 작업 전부터 있던 변경이니 건드리지 않는다)
