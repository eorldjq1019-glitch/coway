# PROGRESS for G2b-session-secret

- [x] 1 쿠키 sameSite: "lax", secure: process.env.NODE_ENV === "production" ? true : isSecureRequest(req) 적용 및 OAuth 콜백 top-level GET lax 전송 확인
- [x] 2 세션 만료: oauth.ts의 ONE_YEAR_MS 두 곳 -> THIRTY_DAYS_MS 변경
- [x] 3 세션 버전: JWT 페이로드에 sv 포함, authenticateRequest에서 DB sessionVersion과 불일치 시 UNAUTHORIZED, sv 누락 시 1로 처리
- [x] 4 Bearer 폴백: requireFirebaseUser와 동일 Authorization 헤더 공유 확인, sdk의 Bearer 분기를 자체 세션 JWT 검증 성공 시에만 인정하고 실패 시 조용히 무시하도록 축소
- [x] 5 시크릿 폴백: NODE_ENV === "development"일 때만 폴백, production/미설정 시 throw new Error("JWT_SECRET is required"), vitest.config.ts test.env 설정
- [x] 6 set-super-admin.mjs: 루트 사본 삭제(git rm), scripts/ 파일에 --confirm 및 이메일 인자 필수 검증 추가, 기본 이메일 하드코딩 제거
- [x] 7 클라이언트 AdminAuth.tsx: pending 및 rejected 상태에 대해 8개 locales/*.json에 admin.auth.pending.* 다국어 키 적용 및 로그아웃 버튼 배치
- [x] 8 테스트 server/session.version.test.ts 작성 및 auth.logout.test.ts 정책 갱신, 9개 테스트 100% 통과
