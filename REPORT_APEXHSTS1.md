# REPORT_APEXHSTS1

- 커밋 46d9c08: partners-recruiting/middleware.ts, server/apexRedirect.ts, server/apexRedirect.test.ts (새 파일 3개, BOM 없음)
- 노트북 안티 쪽 verify 는 노트북 레인에 node_modules 가 없어 실패했다(도구 한계). 되가져온 뒤 메인 레인 verify exit 0.
- 클로드 재실행(메인 레인): vitest server/apexRedirect.test.ts + server/vercelConfig.test.ts → Test Files 2 passed, Tests 15 passed / tsc --noEmit exit 0
- land: 기계·안티·노트북 클로드 2대 합격, 로컬 불합격([중] 전 요청 URL 파싱 — 설계 의도, [낮] new URL 예외 — Vercel request.url 은 항상 절대 URL) → 클로드 최종 합격
