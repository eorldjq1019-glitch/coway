# 🏢 코웨이 3D 인터랙티브 홈케어 쇼룸 제안서 (PRD) 배포 및 난수 링크 기록

> **최종 수정일**: 2026-08-28  
> **상태**: 🚀 서버 배포 완료 (비공개 난수 링크 전용 진입)  
> **목적**: 코웨이 3D 모바일 인터랙티브 홈케어 렌탈 쇼룸 PRD 10슬라이드 완성본 배포 및 비공개 링크 관리

---

## 🔒 1. 비공개 난수 링크 (Secret Unguessable URL)

일반 사용자에게 노출되지 않고, 오직 **해당 난수 링크를 보유한 관계자/임원진만 직접 접속**할 수 있도록 암호화된 난수 경로를 적용했습니다.

* 🌐 **배포 서버 난수 링크**:
  * **전체 슬라이드 (Cover)**: https://<coway-domain>/prd-3d-showroom-x7k9m2v4.html
  * **[1안] 하이브리드 실사 쇼룸 시연**: https://<coway-domain>/prd-3d-showroom-x7k9m2v4.html#slide-5
  * **[2안] 순수 3D 조감도 스마트 줌 시연**: https://<coway-domain>/prd-3d-showroom-x7k9m2v4.html#slide-6
* 💻 **로컬 테스트 링크**:
  * http://localhost:3333/prd-3d-showroom-x7k9m2v4.html

---

## 📑 2. 슬라이드 10종 구성 요약

1. **Slide 1**: 표지 (코웨이 맞춤형 3D 인터랙티브 홈케어 렌탈 쇼룸 제안서)
2. **Slide 2**: 도입 배경 및 추진 목적 (기존 평면 텍스트 한계 ➡️ 1공간 1가전 몰입 ➡️ PDF 견적서/CRM 전환율 극대화)
3. **Slide 3**: 주거 형태 3종 온보딩 (원룸 35㎡, 투룸 59㎡, 84A 아파트 84㎡ 3D 조감도)
4. **Slide 4**: 쇼룸 뷰어 2대 아키텍처 비교 ([1안] 하이브리드 실사 전환 vs [2안] 순수 3D 스마트 줌)
5. **Slide 5**: **[1안 상세 시연]** 하이브리드 쇼룸: [3D 전체도면 ↔ 눈높이 실사 씬 전환 + 상하 제품 교체]
   - [🏢 3D 전체도면] 버튼: 3D 조감도 ↔ 눈높이 실사 룸 사진 전환
   - 마우스 휠 / ▲ / ▼ / [1/2 모델 🔄] 탭: 동일 방 배경 유지 + 가전 모델 실시간 교체
   - 좌우 ◀ / ▶ 및 전체 높이 터치존: 6대 공간(정수기, 공청기, 비데, 매트리스, 스타일케어, 인덕션) 쾌속 순환
6. **Slide 6**: **[2안 상세 시연]** 순수 3D 조감도 스마트 줌: [단일 3D 평면도 + 부드러운 카메라 팬&줌]
   - 사진 교체 없이 단일 3D 건축 조감도 캔버스 1장 위에서 부드러운 2.1x 줌인 & 팬 이동
   - 가전 터치 시 실제 가전이 화면 정중앙(50%, 50%)에 완벽 센터링
   - [전체보기] 버튼: 전체 3D 맵으로 복귀
7. **Slide 7**: 3단계 비즈니스 전환 파이프라인 (실시간 견적 계산 ➡️ 📄 공식 PDF 견적서 발급 ➡️ 3초 상담원 CRM 연동)
8. **Slide 8**: 노코드 관리자: 비주얼 핀 & 상하 슬롯 관리 시스템
9. **Slide 9**: 하이브리드 인프라 아키텍처 & 장애 격리 설계 (Cloudflare Pages/R2 + Firebase + Supabase)
10. **Slide 10**: 단계별 구축 마일스톤 (Phase 1~4) & 정량적 기대효과

---

## ✂️ 3. 향후 도려내기(Surgical Deletion) 가이드

쇼룸 PRD 프레젠테이션 단계가 끝나고 **해당 슬라이드와 에셋만 깔끔하게 도려내고자 할 때** 삭제할 파일 목록입니다:

### 🗑️ 삭제 대상 파일 목록
1. customer-home/client/public/prd-3d-showroom-x7k9m2v4.html (배포용 난수 HTML)
2. prd-3d-showroom-x7k9m2v4.html (루트 난수 HTML)
3. slides.html / 코웨이_3D_쇼룸_PRD_프레젠테이션.html
4. customer-home/client/public/assets/ 내 3D/실사 에셋:
   * scene_kitchen.jpg, scene_kitchen_ice.jpg
   * scene_living.jpg, scene_living_round.jpg
   * scene_bidet.jpg, scene_bidet_noble.jpg
   * scene_mattress.jpg, scene_mattress_prime.jpg
   * scene_style.jpg, scene_style_white.jpg
   * scene_induction.jpg, scene_induction_white.jpg
   * plan_studio.jpg, plan_studio_padded.jpg
   * plan_tworoom.jpg, plan_tworoom_padded.jpg
   * plan_84a.jpg, plan_84a_padded.jpg
   * slide2_*.jpg, slide4_*.jpg, slide7_*.jpg, slide_admin.jpg
5. DOCS_3D_SHOWROOM_DEPLOYMENT.md

> 💡 **안전성 보장**: 상기 파일들은 독립된 정적 파일로 생성되었으므로, 삭제 시 기존 코웨이 플랫폼 코어 코드나 고객/관리자 기능에 아무런 부작용(Side-effect 0)을 주지 않습니다.


---

## 4. [2026-08-28 추가] 모바일 최적화 및 주거명칭 개편 기록

### 4.1 핵심 대화 요약 및 의사결정 내역
1. **모바일 반응형 레이아웃 개편 (/1 마스터 프로토콜)**:
   - **문제점**: 모바일 화면(375px~455px)에서 2단 그리드가 찌그러지고 상단 헤더와 겹치는 현상 발생.
   - **조치**: @media (max-width: 1024px) 단일 세로 스택(Single Column Flow) 적용, 3D 폰 쇼룸을 상단으로 우선 배치(mobile-order-first)하고 하단에 설명 카드 배치.
2. **1안 [3D 전체도면] 핀 좌표 정밀 밀착 보수**:
   - **문제점**: 모바일 뷰에서 1안 [3D 전체도면] 클릭 시 16:9 조감도 이미지의 레터박스로 인해 핀이 방 밖의 빈 검은 공간으로 튕겨 나감.
   - **조치**: 1안 전체도면 레이어도 2안과 동일하게 16:9 전용 캔버스(.floor-canvas-16-9) 구조로 전면 개편하고, 6대 가전(정수기, 공기청정기, 비데, 매트리스, 의류청정기, 인덕션) 핀 좌표를 plan_84a_padded.jpg 도면 기준 100% 정밀 밀착.
3. **주거 형태 3종 선택 진입(3페이지) 명칭 변경**:
   - **사용자 요청**: 84A 가족 맞춤 홈케어 ➡️ **다가구 맞춤 코웨이 렌탈**로 명칭 변경.
   - **반영**: 1페이지 요약 배지(다가구), 3페이지 온보딩 카드 제목(다가구 맞춤 코웨이 렌탈), 6페이지 도면 스위처(다가구 (84㎡))에 일괄 적용.

### 4.2 최신 배포 및 Git 커밋 정보
- **최신 커밋**: c2d039a (ix: update housing name to 다가구 맞춤 코웨이 렌탈 and lock 1안 3D floor plan pin coordinates)
- **실서버 배포 상태**: Vercel 프로덕션 100% 정상 배포 완료 (HTTP 200 OK)
- **영구 링크**:
  - 전체 표지 및 슬라이드: https://eorldjq1019-glitch-coway-4dsk.vercel.app/prd-3d-showroom-x7k9m2v4.html
  - 3페이지 (주거 형태 3종 진입): https://eorldjq1019-glitch-coway-4dsk.vercel.app/prd-3d-showroom-x7k9m2v4.html#slide-3
  - 5페이지 (1안 하이브리드 실사/도면): https://eorldjq1019-glitch-coway-4dsk.vercel.app/prd-3d-showroom-x7k9m2v4.html#slide-5
  - 6페이지 (2안 순수 3D 조감도): https://eorldjq1019-glitch-coway-4dsk.vercel.app/prd-3d-showroom-x7k9m2v4.html#slide-6
