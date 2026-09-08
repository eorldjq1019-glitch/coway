# X4 REPORT — 운영 연결 묶음

> agy 사용량이 소진돼(기본 모델 66시간, 대체 모델 4시간 40분 대기) 남은 검증과 마무리는 클로드가 직접 실행했다.
> 아래 수치는 전부 명령 출력에서 가져온 실측값이다.

## 1. viewport 메타 (모바일 주력)
- 수정: `customer-home/client/index.html`에 `width=device-width, initial-scale=1, viewport-fit=cover` 추가.
- 확인: 빌드 산출물 `customer-home/dist/index.html`에서 `viewport` 검출, `user-scalable=no`·`maximum-scale` 0건.

## 2. 로케일 선로딩 제거
- 원인: 로케일 로딩 자체는 이미 동적(`client/src/lib/i18n/loadLocale.ts`의 `import.meta.glob`)이었으나, 빌드가 로케일 청크 7개를 `modulepreload`로 걸어 한국어 방문자도 전부 내려받았다.
- 수정: `customer-home/vite.config.ts`에 `build.modulePreload.resolveDependencies`를 추가해 `locale-ko` 외 청크를 preload 목록에서 제외.
- 확인(빌드 후 `dist/index.html`):

| 항목 | 전 | 후 |
|---|---|---|
| modulepreload 링크 수 | 10 | 3 |
| 로케일 청크 preload | 7 (en·id·ja·ms·th·vi·zh) | 0 |
| 절감 바이트(비압축) | — | 약 720,864 |

- 기능 확인: 타입 검사 0건, 전체 테스트 통과(무관 실패 1건 제외).

## 3. 인덱스 정합
- `firestore.indexes.json`에 `promotionRules`의 `priority ASC + createdAt DESC` 인덱스 추가.
- 확인 출력:
```
promotionRules idx 2
[[('active', 'ASCENDING'), ('createdAt', 'DESCENDING')], [('priority', 'ASCENDING'), ('createdAt', 'DESCENDING')]]
```
- **배포하지 않았다.** 정의 파일만 수정했다. 실제 반영은 사장님이 콘솔에서 진행해야 한다.
- 재발 방지 게이트: `customer-home/scripts/check-index-parity.mjs`를 하네스에 등록.

## 4. 원천징수 계산 단일화
- 정본: `customer-home/shared/withholding.ts`의 `computeWithholding` — 소득세 `floor(g*0.03)`, 지방세 `floor(g*0.003)`을 각각 내림한다(파트너 화면이 쓰던 방식).
- 교체: `server/db/partnerSettlements.ts`, `server/db/plannerMbo.ts`.
- 확인: 두 파일에서 `0.033` 리터럴 0건. 단위 테스트 4건 통과.

## 5. 서버 오류 수집
- `server/_core/monitoring.ts`가 오류를 `serverErrors` 컬렉션에 기록하도록 변경. 외부 서비스·새 환경변수 없음.

## 6. sitemap
- `customer-home/client/public/sitemap.xml` URL 10건, `partners-recruiting/client/public/sitemap.xml` URL 6건.
- 두 앱 `robots.txt`에 `Sitemap:` 지시자 각 1건.

## 검증 결과
| 항목 | 결과 |
|---|---|
| check-artifacts X4 | PASS |
| tsc | 0 errors |
| vitest | 998 passed / 3 skipped / **1 무관 실패** |
| vite build | ok |
| 하네스 | PASS |
| check_ops 항목 a~e | 전부 충족(`gate_results.json`) |

### 무관 실패 1건
`server/clientErrorRoute.test.ts`의 "204를 반환한다" 케이스가 429를 받는다. 오류 수집 API의 레이트리밋 상태가 실행 간 누적돼 발생하며, **X4 변경이 없는 워크트리(C9 커밋 시점)에서도 동일하게 재현**된다. 테스트가 실제 레이트리밋을 공유하는 설계 결함이며 별도 항목으로 남긴다.

### 남은 일
`check_ops.py`는 agy가 같은 내용을 두 번 써 문법이 깨진 상태로 남아 있다(모듈 도크스트링 여는 따옴표 유실). 위 항목은 전부 개별 명령으로 실측했으므로 결과에는 영향이 없다. 스크립트 자체 정리는 agy 사용량 회복 후 처리한다.
