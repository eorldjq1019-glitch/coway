# 이미지 업로드 검증 추가 (크기 상한 + MIME 화이트리스트)

## 배경
`server/routers.ts`의 `partnerAdmin.uploadImage` 프로시저(약 587번째 줄 근처)가
클라이언트가 보낸 `base64` 문자열과 `mimeType`을 검증 없이 그대로
`storagePut`으로 저장한다. `firebaseAdminProcedure`로 게이트돼 있어 관리자만
접근 가능하지만, 그래도 크기 제한이 없으면 대용량 payload로 서버리스 함수
메모리/타임아웃을 소모시킬 수 있고, mimeType이 임의 문자열이라 잘못된
콘텐츠 타입으로 저장될 수 있다.

## 작업
`server/routers.ts`의 `uploadImage` mutation 핸들러 수정:
1. Zod 입력 스키마에서 `mimeType`을 자유 문자열이 아니라
   `z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"])`로 제한
   (기본값 `image/jpeg` 유지).
2. `Buffer.from(input.base64, "base64")` 변환 후 크기 체크 추가:
   5MB(`5 * 1024 * 1024` 바이트) 초과 시 `TRPCError({ code: "BAD_REQUEST", message: "이미지 크기는 5MB를 초과할 수 없습니다." })` throw.
3. 새 검증 로직을 위한 별도 유틸 파일을 만들지 말 것 — 기존 핸들러 안에 인라인으로
   추가 (과설계 금지, 이 프로시저 하나에서만 쓰는 로직).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 관리자 콘텐츠 업로드(히어로 슬라이드/커리어 카드 이미지)가 정상 크기 이미지에 대해
  여전히 정상 동작하는지 확인 (기존 기능 회귀 없음)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
