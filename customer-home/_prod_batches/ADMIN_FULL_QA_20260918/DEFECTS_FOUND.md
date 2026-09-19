# 실주행·통합테스트가 잡은 실제 결함 (누적, 클로드 관리)

작성 2026-09-19. "테스트 통과·하네스 36/36" 상태에서 숨어 있던 것들이다. 정정 배치: Q2c·Q7·Q7b(전부 main 통합).

| # | 결함 | 근거 | 영향 | 상태 |
|---|---|---|---|---|
| 1 | `/admin/system` ScaleThresholdsCard 가 존재하지 않는 라우터 `systemConfig.getScaleThresholds/updateScaleThresholds` 를 any 캐스트로 호출 → 프로덕션 404 | facts-q2a consoleErrors, ScaleThresholdsCard.tsx:14-19 | 확장 임계치 카드가 프로덕션에서 항상 오류 | **정정 완료** Q2c(6d9c2c7) |
| 2 | `analytics.markerClick`(server/routers/misc.ts analyticsRouter) 이 어디에도 마운트되지 않음 — 데드코드 | Q5 통합테스트 "No procedure found on path analytics,markerClick", routers.ts:53 은 routers/analytics.ts | 마커 클릭 기록 기능이 실제로는 없음 | **정정 완료** Q7(4a4601a, 삭제 — grep 참조 0건) |
| 3 | 저장 필터 삭제(`leadSearch.deleteFilter`) 버튼이 화면에 없음 — 훅만 정의 | LeadSearchBar.tsx:29, Q3 체크리스트 9행 | 사용자가 저장 필터를 지울 수 없음 | **정정 완료** Q7(4a4601a, 삭제 버튼 + 8로케일) |
| 4 | `adminQuotes.save` 가 `computeRentalQuote` 결과의 **함수 프로퍼티**를 그대로 Firestore 에 써서 정상 입력으로도 항상 throw(`Cannot encode value: (monthsUsed) => …`) | Q5 통합테스트, server/db/adminQuotes.ts:78 | 관리자 견적 저장 API 가 동작 불가(화면 호출처 없음이라 잠복) | **정정 완료** Q7(4a4601a, JSON 직렬화) — 통합테스트 정상 케이스 PASS |
| 5 | `appointments.create` 가 선택 필드(address·notes 등)를 `?? null` 없이 문서에 써서 생략 시 throw(`Cannot use "undefined" … field "notes"`) | Q5 통합테스트, server/routers/appointments.ts create | 일정 생성 API 가 선택 필드 생략 입력에서 크래시(화면 호출처 없음이라 잠복) | **정정 완료** Q7(4a4601a) |
| 6 | 통합테스트 실행기가 `.env` 의 R2 자격증명을 상속해 **실 R2 에 1×1 PNG(`sample.png`, id_card) 1건 업로드**됨 (2026-09-19 03:49~03:57 KST, QA 파트너 문서) | Q5 4·5차 실행 로그, 반환 URL `https://pub-…` | 무해한 테스트 객체 1건이 R2 에 남음 | 실행기 정정 완료(Q5, check-integration env 비움). **객체 삭제는 사장님 결정**(R2 콘솔) |
| 7 | 병렬 레인이 서로의 dev 서버를 죽임 — lane.mjs 회수 단계가 포트 3002/3012 리스너를 소유자 무관하게 taskkill | lane.mjs:42,151, Q2c 재주행 fail 10·28 | 레인은 한 번에 하나만 | 규칙으로 처리(README·Q6, 메모리 admin-qa-lane-single-instance) |
| 8 | `/admin/products` 제품 폼이 `llmOps.getApiKeysStatus`(developerProcedure) 를 모든 관리자에게 호출 → president·manager 에게 콘솔 403. `check-rbac-parity` 게이트는 라우트↔네비 minRole 만 비교해 컴포넌트→프로시저 권한은 못 본다(게이트 공백) | Q2b 6차 facts consoleErrors, AdminProductFormI18n.tsx:19, server/routers/llmOps.ts:157 | 제품 편집 화면마다 403 오류 로그 | **정정 완료** Q7(4a4601a, `enabled: isDeveloper` + 안내 문구). 게이트 공백은 별건 |
| 9 | 제품 폼 제출(`products.upsert`)에서 가격표를 비우면 서버가 `priceTable: undefined` 를 Firestore 문서에 써서 500 — #5 와 같은 부류. `check-firestore-undefined` 게이트도 못 잡았다 | Q2b 7차 facts httpErrors 본문, server/routers/products.ts:87-112, server/db/catalog.ts upsertProductCatalogItem | **가격표 없이 제품을 등록하면 항상 실패**(프로덕션 재현 가능) | **정정 완료** Q7b(0f151ad, 저장 객체 undefined 제거, 테스트 8/8) |
| 10 | `partnerAdmin.updateMessageJob` 이 없는 jobId 에 plain `Error` 를 던져 500 으로 노출(NOT_FOUND 여야 함) | Q2b 7차 httpErrors, server/db/partnerMessaging.ts:184 | 오류 코드 오분류(모니터링 노이즈) | **정정 완료** Q7b(0f151ad, TRPCError NOT_FOUND) |

| 11 | `/admin/approvals` 사용자 목록이 **중복 React key** 로 렌더 — 같은 openId/이메일의 사용자가 둘 이상이면 콘솔 오류 "Encountered two children with the same key" (중복 계정 병합 기능이 존재하는 이상 실제로 발생하는 상태) | 전 그룹 통합 주행(facts-full, write-safe 의 registerProfile 뒤 destructive 의 setUserRole·purgeUser·mergeDuplicateUsers 3건에서 consoleErrors) | 목록 행 누락/중복 표시 가능, 콘솔 오류 | **정정 완료** Q8(key={u.id}) |

## 게이트 공백(후속 배치 후보)
- `check-rbac-parity`: 컴포넌트가 호출하는 프로시저의 권한 티어와 그 화면의 minRole 을 비교하지 않는다(#8).
- `check-firestore-undefined`: 스프레드로 들어오는 undefined 를 못 잡는다(#5 #9).
- `envGuard`: `server/*.setup.ts` 같은 비테스트 보조 파일이 규칙에 걸린다는 것을 Q5 계약이 몰랐다(Q7 에서 정정).

## 결정이 필요한 것
- #6 R2 객체(`sample.png`, partnerDocs/… id_card, QA 파트너): 삭제 요청 시 키를 찾아 드림.
- 프로덕션 반영: 위 정정 전부 main 에만 있고 **push 안 됨** — 푸시 패키지로 안티에 넘길지 사장님 결정.
