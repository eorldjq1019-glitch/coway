# 웹사이트 브랜드 로고 교체

## 배경
사용자가 새 로고 파일을 지정함:
`C:\Users\cs376\OneDrive\바탕 화면\사업\코빌 사업자\코딩 웹앱\코웨이 특판앱\rental-home-images\03-brand\rental-guide-logo.png`
(확인 결과 확장자는 .png지만 실제 내용은 WebP, 1920x1920 정사각형, 알파 채널
있음 — 투명 배경 로고로 보임)

현재 로고는 `customer-home/client/public/manus-storage/rental-logo_40f77fff.png`
파일이고, `customer-home/client/src/pages/Home.tsx` 221번째 줄
`<img src="/manus-storage/rental-logo_40f77fff.png" alt="우리집 렌탈 가이드"
className="brand-mark" />` 한 곳에서만 참조된다(다른 컴포넌트나
partners-recruiting 프로젝트에는 이 로고 참조가 없음, 확인됨).

## 작업
1. 새 로고 파일을 `customer-home/client/public/manus-storage/` 폴더 안에
   `rental-guide-logo.webp`라는 이름으로 복사할 것 (실제 포맷이 WebP이므로
   올바른 확장자로 저장 — 파일 내용을 바이너리 그대로 복사, 변환/리사이즈
   하지 말 것).
2. `customer-home/client/src/pages/Home.tsx` 221번째 줄의
   `src="/manus-storage/rental-logo_40f77fff.png"`를
   `src="/manus-storage/rental-guide-logo.webp"`로 바꿀 것. `alt`/`className`은
   그대로 유지.
3. 기존 `customer-home/client/public/manus-storage/rental-logo_40f77fff.png`
   파일은 더 이상 참조되지 않게 되지만, 다른 곳에서 쓰고 있을 가능성을 다시 한
   번 grep으로 확인한 뒤(`grep -rn "rental-logo_40f77fff" customer-home/client`)
   아무 데도 안 걸리면 삭제할 것. 하나라도 걸리면 삭제하지 말고 그대로 둘 것.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 헤더에 새 로고가 정상적으로 렌더링되는지(깨진 이미지
  아이콘 없이) 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
