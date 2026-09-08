#!/usr/bin/env bash
# 제품 컷 재작업 — 한 번에 한 장씩. 여러 장을 몰아주면 agy 가 타임아웃으로 죽는다(5회 확인).
cd "C:/Users/cs376/안티그래비티/코웨이" || exit 1

REF_LOW="customer-home/client/public/assets/scene_tworoom_dehumidifier.jpg"
REF_CHAIR="customer-home/client/public/assets/scene_tworoom_massage.jpg"

run() {
  local out="$1" master="$2" nukki="$3" ref="$4" spot="$5"
  if [ -f "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/$out" ]; then
    echo "SKIP $out (이미 있음)"; return
  fi
  echo "=== $out ==="
  timeout 900 agy --new-project --model gemini-3.6-flash-low -p \
"제품사양서.md 의 0-Z 절을 읽어라. 그다음 딱 한 장만 만들어라: $out
배경은 제품/_마스터/$master 의 $spot 만 쓴다. 방 전체를 담지 마라.
구도는 $ref 를 따라라. 제품 누끼는 $nukki.
카메라를 제품 중간 높이로 낮추고 벽은 1~2면만 보이게 하라. 천장을 담지 마라.
제품이 프레임 세로의 절반 이상을 차지하게 하라. 비율 768x1376.
다른 파일은 절대 건드리지 마라. client/public/assets 는 읽기만 하라." \
    --dangerously-skip-permissions >/dev/null 2>&1
  echo "  -> $([ -f "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/$out" ] && echo 생성됨 || echo 실패)"
}

run "제품/원룸/02_공기청정기/컷후보1.jpg" "원룸_생활공간.jpg" "제품/코웨이 청정기.png"   "$REF_LOW"   "창가 반대편 벽 코너"
run "제품/원룸/06_의류청정기/컷후보1.jpg" "원룸_생활공간.jpg" "제품/코웨이 스타일러.png" "$REF_LOW"   "벽면 한 쪽"
run "제품/원룸/08_안마의자/컷후보1.jpg"   "원룸_생활공간.jpg" "제품/코웨이 안마의자.png" "$REF_CHAIR" "창가 코너"
run "제품/원룸/05_매트리스/컷후보1.jpg"   "원룸_생활공간.jpg" "제품/_누끼각도/매트리스_상단45.png" "$REF_LOW" "침대 자리 코너"
run "제품/원룸/07_인덕션/컷후보1.jpg"     "원룸_주방.jpg"     "제품/코웨이 인덕션.png"   "$REF_LOW"   "주방 상판 끝"

run "제품/투룸/02_공기청정기/컷후보1.jpg"   "투룸_거실주방.jpg" "제품/코웨이 청정기.png"   "$REF_LOW"   "거실 창가 코너"
run "제품/투룸/01b_정수기스탠드/컷후보1.jpg" "투룸_거실주방.jpg" "제품/코웨이 정수기.png"   "$REF_LOW"   "주방 카운터 옆 바닥"
run "제품/투룸/06_의류청정기/컷후보1.jpg"   "투룸_현관.jpg"     "제품/코웨이 스타일러.png" "$REF_LOW"   "현관 벽면 한 쪽"
run "제품/투룸/05_매트리스/컷후보1.jpg"     "투룸_침실.jpg"     "제품/_누끼각도/매트리스_상단45.png" "$REF_LOW" "침대 자리 코너"
run "제품/투룸/04_연수기/컷후보1.jpg"       "투룸_욕실.jpg"     "제품/_누끼각도/연수기_우45.png"     "$REF_LOW" "샤워부스 벽 한 면"

echo "완료"
