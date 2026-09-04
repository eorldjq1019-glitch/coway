# M34e — 업로드 매직바이트 + JSON-LD 이스케이프 검증 보고서

## 1. 깨뜨려서 확인 (Broken-State Verification)

### (1) 위조된 파일(선언 MIME 타입 vs 실제 매직 바이트 불일치) 업로드 차단
JPEG 파일의 바이너리를 보내면서 `mimeType: "image/png"`로 위장하여 업로드 요청 시, `fileSignature.ts`의 `validateUploadFile`이 매직바이트를 실시간 식별하여 `BAD_REQUEST` 에러를 반환하고 저장을 원천 차단함:
```json
{
  "error": {
    "name": "FileSignatureError",
    "code": "BAD_REQUEST",
    "message": "선언된 파일 형식(image/png)과 실제 파일 시그니처(image/jpeg)가 일치하지 않습니다."
  }
}
```

### (2) 변조 바이너리 및 경로 조작 파일명(`../../../etc/passwd`) 차단
- 무작위 변조 바이너리 업로드 시:
```text
FileSignatureError: 허용되지 않는 파일 포맷이거나 파일 시그니처가 변조되었습니다.
```
- 경로 조작(`../`) 및 특수문자 포함 파일명 전송 시:
```text
FileSignatureError: 파일명은 1~120자의 영문, 숫자, ., _, - 만 사용할 수 있습니다.
```

### (3) 악의적 확장자 위장(.exe) 강제 서버 확장자 교정 실측
실제 유효한 JPEG 이미지 바이너리를 악의적인 `evil.exe` 파일명으로 전송 시, 서버가 매직바이트를 기반으로 감지된 `.jpg` 확장자로 교정하여 반환:
```text
Input fileName: evil.exe -> safeFileName: evil.jpg
```

### (4) ProductJsonLd `</script>` 태그 탈출 XSS 공격 차단 실측
상품명에 `코웨이 노블 정수기</script><script>alert('pwned')</script>`를 주입하여 JSON-LD를 렌더링했을 때:
- 치환 전: `<script type="application/ld+json">{"name":"...정수기</script><script>alert('pwned')</script>"}</script>` (HTML 파서가 중간 `</script>`에서 스크립트 태그를 닫아 XSS 실행)
- 치환 후 실측:
```html
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"코웨이 노블 정수기\u003c/script>\u003cscript>alert('pwned')\u003c/script>","offers":{...}}</script>
```
`\u003c/script>`로 이스케이프되어 DOM에서 스크립트 블록 탈출이 100% 불가능함을 검증 (`client/src/components/ProductJsonLd.test.tsx` PASS).

---

## 2. common-security.md §10 보안 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일:행 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | 업로드 엔드포인트 권한 보호 | `server/routers/{adminAssets,partnerAdmin,partnerPortal}.ts` | **PASS** | admin/president/token 검증 통과 후에만 파일 업로드 처리 |
| **§2. DB 접근** | 안전한 파일 메타데이터 저장 | `server/db/partnerDocs.ts:28` | **PASS** | 검증 통과된 `safeFileName`과 저장소 URL만 DB에 적재 |
| **§3. 시크릿·env** | 업로드 경로 누출 방지 | `server/storage.ts` | **PASS** | R2 스토리지 키 생성 시 랜덤 해시 접미사 부착 |
| **§4. 입력 검증** | 매직바이트 검증 및 파일명 정규화 | `shared/fileSignature.ts:80-145` | **PASS** | PNG, JPEG, WEBP, PDF 매직바이트 12바이트 검증 및 `safeFileName` 강제 교정 |
| **§5. 결제·금전** | 파트너 증빙 서류 무결성 | `server/routers/partnerPortal.ts:98-120` | **PASS** | 신분증/통장사본 위조 파일 업로드 차단 |
| **§6. 남용 방지** | 파일 용량 및 확장자 상한 제한 | `shared/fileSignature.ts:95`, `adminAssets.ts:26` | **PASS** | 최대 용량 초과 차단 및 120자 파일명 정규식 화이트리스트 강제 |
| **§7. 전송·헤더** | JSON-LD 스크립트 인젝션 차단 | `client/src/components/ProductJsonLd.tsx:44` | **PASS** | `JSON.stringify().replace(/</g, "\\u003c")` 적용으로 CSP 스크립트 탈출 방어 |
| **§8. 의존성** | 단위 테스트 100% 통과 | `shared/fileSignature.test.ts`, `ProductJsonLd.test.tsx` | **PASS** | 파일 검증 8개 케이스 + XSS 이스케이프 전건 통과 |
| **§9. 로그** | 파일 업로드 감사로그 추적 | `server/routers/adminAssets.ts:50` | **PASS** | safeFileName, byteSize 불변 감사로그 기록 |

---

## 3. 검증 명령 실행 결과

```text
cd customer-home && npm run check && npx vitest run && node scripts/check-artifacts.mjs M34e && npm run harness

✅ [check-artifacts] Batch M34e: PASS (files, grep, wired, absent, maxLines, minCount verified)
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (10개 PASS)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 PASS)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 PASS)
------------------------------------------------------------
📊  검증 결과: 총 18개 게이트 중 18개 통과 / 0개 실패 (소요 시간: 21.97초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
