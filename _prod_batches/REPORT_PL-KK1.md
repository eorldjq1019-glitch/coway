# REPORT — PL-KK1(우측 하단 카톡 버튼) · PL-KK2(랜딩 신청서 링크 제거)

실행: Claude Code 가 직접(사용자 지시 "다 끝나면 푸시해줘", 2026-11-17). 브랜치 `pl-kk1-kakao-float`.

## 바뀐 것
- 새: `LandingKakaoFloat.tsx`(49줄) · `styles/landingKakaoFloat.css` · `kk1.kakaoFloat.test.tsx`(5건)
- `LandingBar.tsx`: 카톡 버튼 렌더 + 하단 바 실측 높이 → `--bar-h` effect
- `landingTextFields.json` 두 사본: `bar.kakao`(기본 "카톡 상담", max 20 — 카탈로그 시험이 max ≥ 20 요구해 계약의 12 를 고침)
- `LandingApply.tsx`: `#applyGo`(/apply) 제거 · `lp2.content.test` 단언을 "링크 없음"으로

## 검증
- `tsc --noEmit` 0 오류
- `vitest run client/src/components/landing/ client/src/pages/ shared/` — 37 파일 / 151 건 통과
- shared-copy-parity 게이트 0 · check-i18n 0 · prebuild + vite build 0 · check-brand 금지 명칭 0건
- 하네스 전체·QA 레인은 안 돌림

## 화면 (DB 없는 로컬 시안 서버, /api/trpc 가짜 응답 · kakaoChannelUrl=https://pf.kakao.com/_xbYxiWX)
| 폭 | 카톡 버튼 y | 하단 바 y | 맨 위로 y | 중심점 elementFromPoint = 버튼 |
|---|---|---|---|---|
| 360 | 620–668 | 680–740 | 564–608 | 예 |
| 390 | 724–772 | 784–844 | 668–712 | 예 |
| 1280 | 760–812 | 832–900 | 704–748 | 예 |
가로 넘침 없음. 랜딩 DOM 의 /apply 링크 0개(KK2 후).

## 운영 메모
- 버튼은 관리자 설정 `kakaoChannelUrl` 이 채워져 있어야 보인다.

## PL-KK3 — 랜딩 상담 구역(#apply) 통째 제거 (2026-11-17 사용자 지시 "이 영역 제거해")
- Home 에서 `LandingApply` 렌더 제거(파일은 남김 — 다른 시험이 직접 렌더). 문의는 모달(InquirySheet)로만.
- 헤더 "문의하기"·모바일 "상담 신청" 탭: `#apply` 스크롤 → `onInquiry` 로 모달 열기. LandingVs 에도 `onInquiry` 연결(없으면 사라진 #apply 로 스크롤하던 버튼).
- 하단 바 href `#apply` → `#inquiry`(클릭은 원래대로 모달). 스크롤 감지 대상에서 apply 제거.
- 시험: Home.test·lpw.wiring 단언을 "#apply 없음·/apply 링크 없음·헤더/탭이 모달 연다"로 갱신.
- 검증: tsc 0 · `vitest run client/src/ shared/` 84 파일 / 404 건 통과 · 시안 390폭: #apply 없음, /apply 링크 0, "상담 신청" 탭 → 모달 열림.
