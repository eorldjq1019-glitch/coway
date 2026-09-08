# 코웨이 실사용 준비도 종합 감사 (2026-09-04, M34 직후)

> 방법: 읽기 전용 에이전트 5개 병렬(고객 여정·운영·데이터/배포·잔여 보안·톤앤매너) + 클로드가 치명 항목을 코드로 재확인. 정적 분석이며 실 Firestore 데이터·Vercel 콘솔 설정은 보지 않았다.
> 판정: **일반 공개는 아직 아니다. 내부 시연·지인 파일럿 수준.** 코드 품질·보안 기반은 좋아졋지만, "동작한다고 표시되는데 실제로는 안 되는" 항목이 고객 여정 한가운데에 있다.

## 한 줄 판정 근거
- 보안 기반(인증·규칙·시크릿·IDOR)은 M34로 닫혔다. 남은 보안은 대부분 남용 방지·헤더·PII 취급 수준이다. 단 **`/api/calendar.ics`는 즉시 차단 대상**(토큰 미검증, 전체 예약 PII).
- 고객 여정에는 **거짓 성공**이 4곳 있다: 비대면 버튼 무동작, 문자 미발송인데 "발송됨", 본사 접수 안 됐는데 "접수 완료", 견적이 서버에 안 가는데 "신청 완료".
- 운영 첫날 막히는 것: OWNER_EMAILS 미설정 시 관리자 전원 pending, 정산 CSV 계좌 하드코딩+월 필터 없음, Firestore 복합 인덱스 파일 부재.
- 브랜드: 라이트 테마 primary가 주황, 파트너스 앱은 시안블루. "초록 브랜드"는 다크 쇼룸에서만 성립한다.

## 배치 제안 (M35~M39, 위험·효과 순)

### M35 — 거짓 성공 제거 + 즉시 차단 (출시 전 필수, 대부분 10줄 이내 배선)
| # | 항목 | 근거 | 조치 |
|---|---|---|---|
| 1 | `/api/calendar.ics` 토큰 미검증, 전체 예약 이름·전화·주소 반환 | `server/_core/app.ts:141`, `server/db/appointments.ts:135`, 클라 고정 토큰 `AppointmentCalendar.tsx:24` | `CALENDAR_FEED_SECRET` env + HMAC 서명 토큰(담당자 스코프) 또는 라우트 제거 |
| 2 | 비대면/전화 선택 카드 2개가 빈 핸들러 | `ConsultDialog.tsx:150-151` `onSelectCall={() => {}}` | 선택값을 `contactPreference`로 payload에 전송, 서버 `preferredChannel` 반영 |
| 3 | 견적 스냅샷·설치점검·이메일 미전송, `preferredChannel:"phone"` 고정 | `useHomeDialogs.ts:143-157` (서버는 수신 준비됨 `consultations.ts:53-64`) | payload 연결 |
| 4 | "문자가 발송되었습니다" 반환하지만 발송 코드 없음 | `db/crmDispatcher.ts:63-99` | Solapi(또는 알리고) 실연동 전까지 버튼 문구 "문자 템플릿 복사"로, 성공 토스트 제거. **발송 연동은 사장님 결정(비용)** |
| 5 | 본사 접수가 상태 변경뿐인데 "본사 전산 접수 완료" 기록 + 접수 즉시 민감정보 봉투 삭제 | `db/intakePackets.ts:118-149` | 문구 "접수 준비 완료", 봉투 삭제는 상담원이 "본사 이관 확인" 누른 뒤로 지연 |
| 6 | 푸터 미입력 시 가짜 사업자번호·통신판매업신고번호 노출 | `SiteFooter.tsx:15-20` | 값 없으면 해당 줄 숨김 |
| 7 | 가격 셀 없는 상품 "월 0원" | `ShowroomRealsceneView.tsx:146`, `MobileProductModelSheet.tsx:113`, `BudgetSlider.tsx:138`, `PortalQuoteCard.tsx:27`; 게시 시 검증 없음 `routers/products.ts:109` | "가격 문의" 표기 + 게시 시 최소 1셀 검증 |
| 8 | 카테고리 상품 없으면 무관 상품이 장바구니에 담김 | `ShowroomRealsceneView.tsx:110` `?? products[0]` | 매칭 없으면 버튼 비활성 |
| 9 | 포털 링크 재발급 경로 없음, 안내문은 "받은 안내 메시지" 지칭 | `ko.json:506` | 전화번호 입력 → 마지막 4자리 확인 → 재발급(리밋) |
| 10 | 정산 CSV 계좌 하드코딩 + 월 필터 미적용 | `db/partnerSettlementExport.ts:44,52-53,105,127` | 계좌 필드(민감 봉투) 도입 전까지 export 비활성, 월 필터 적용 |

### M36 — 운영 인프라 (배포 직후 터지는 것)
| # | 항목 | 근거 | 조치 |
|---|---|---|---|
| 1 | `firestore.indexes.json` 부재, 복합 쿼리 18개 | `firebase.json`에 rules만 | 인덱스 파일 작성 + `firebase deploy --only firestore:indexes` |
| 2 | 근태 컬렉션 불일치: 쓰기 `agentAttendances/openId`, 읽기 `attendance/userId` → onlyOnDuty 배정 0명 | `attendance.ts:30`, `autoAssign.ts:118`, `metrics.ts:127` | 이름 통일 |
| 3 | `users` 문서 ID 규칙 충돌(자동ID vs `doc(openId)`) | `admin.users.ts:34` vs `attendance.ts:48` | openId 단일화 + 백필 스크립트 |
| 4 | 두 앱 `users.role` 어휘 분열(`user/admin` vs `pending…super_admin`) | partners `core.ts:6`, customer `roles.ts:1` | 공용 enum을 `shared/`로 |
| 5 | KST 누수: `toISOString().split("T")[0]` 등 6곳, 정산 월키 UTC | `attendance.ts:19`, `autoAssign.ts:113`, `metrics.ts:96`, `analytics.ts:68`, `filterAutoDeliveryDispatcher.ts:33`, `securityAlerts.ts:64`, `partnerSettlementExport.ts:105` | `shared/kst.ts` `ymdKst()` 하나로 치환 + 테스트 |
| 6 | 상담 락·중복 리드 병합·추천코드 생성이 읽고-쓰기(트랜잭션 없음) | `consultationLocks.ts:11-30`, `autoAssign.ts:51-64`, partners `referrals.ts:27-38` | `runTransaction`/`FieldValue.increment`/docId=code |
| 7 | `vercel.json`에 crons 없음 → 예약 게시·리텐션 파기 수동 | `adminOps.ts:178`, `retention.ts:32` 미호출 | crons 2개 + `CRON_SECRET` 검사 라우트 |
| 8 | 상태 머신 死코드, `leadStage` 자유 문자열, metrics가 없는 상태 집계 | `_core/stateMachine.ts`, `db/timeline.ts:46`, `db/metrics.ts:56-66` | 상태 enum `shared/`로, timeline 진입점에서 검증 |
| 9 | OWNER_EMAILS 미설정 시 관리자 전원 pending | `roles.ts:21-35`, `.env.example:17` | Vercel env 확인(사장님) + 승인 대기자 알림 |
| 10 | 사이트맵 `example.com`, canonical/hreflang 미치환 | `dist/sitemap.xml:4`, `index.html:12,26-34` | Vercel `SITE_URL` 설정 + 빌드 게이트(example.com 있으면 FAIL) |
| 11 | 시드 이미지 4건 404(해시 불일치) | `seedProducts.data.ts` vs `client/public/manus-storage/` | `check-product-images.mjs`를 하네스 게이트로 |
| 12 | 마이그레이션 실행 이력 없음, PriceTable 미이관 상품은 견적 null | `rentalQuote.ts:63` | `_migrations` 컬렉션 + 미이관 상품 검출 스크립트 |
| 13 | Sentry DSN 미설정, ErrorBoundary가 보고 안 함, requestId 로그 없음 | `monitoring.ts`, `ErrorBoundary.tsx:19` | DSN 주입(사장님) + `componentDidCatch` + `beforeSend` 마스킹 |

### M37 — 잔여 보안·남용 방지
| # | 항목 | 근거 | 조치 |
|---|---|---|---|
| 1 | 관리자 MFA가 manager 단계·`mfaEnabled` 사용자만. president/developer/super_admin 프로시저에 MFA 없음. OWNER 자동 super_admin에 MFA 없음 | `trpc.ts:44-62,107-140` | MFA를 인증 공통단으로, 관리자 역할은 mfaEnabled 강제 |
| 2 | 레거시 `adminProcedure`(쿠키 세션, Firebase 미경유) | `trpc.ts:168-185` | 제거 |
| 3 | 파트너 포털 토큰 폐기 불가(무상태 HMAC) | `db/partnerPortal.ts:28-47` | jti 저장·대조 |
| 4 | 무리밋 공개 엔드포인트: `/api/track`, `sharePlan.*`, `/manus-storage/*`, `markerClick`(클라 키), `uploadDoc` 크기 | `track.ts:25`, `sharePlan.ts:8-88`, `storageProxy.ts:7`, `misc.ts:27`, `partnerPortal.ts:95` | IP 리밋 + 크기 상한 |
| 5 | `intake.updatePacket` `z.any()` 자유 필드 | `intake.ts:62` | 화이트리스트 |
| 6 | Supabase service_role → anon 조용한 강등, RLS 미확인 | `_core/supabase.ts:17` | fail-closed, RLS 확인(사장님 콘솔) |
| 7 | 자작 helmet(HSTS·Referrer·Permissions·X-Robots 없음), CSP Report-Only 유지 | `app.ts:24-41` | 실제 helmet, 리포트 1주 후 enforce |
| 8 | PII: Sentry 스크러빙 없음, ICS 원문, localStorage 상담 큐 무기한, `hashIp` 고정 salt, 에러 원문 반환 | `monitoring.ts:6`, `appointments.ts:155`, `offlineSyncManager.ts:38`, `track.ts:22,37,63` | 마스킹 공용 함수·만료·HMAC |
| 9 | Map API 키가 스크립트 URL 쿼리 | `Map.tsx:89,98` | 서버 프록시 또는 컴포넌트 제거(미사용이면) |
| 10 | `createPrivacyRequest` 본인 확인 없음, 처리기 없음 | `adminOps.ts:144`, `retention.ts` | 포털토큰 필수 + 30일 기한 알림 |

### M38 — 톤앤매너 (초록 브랜드 정합)
| # | 항목 | 근거 | 조치 |
|---|---|---|---|
| 1 | 라이트 테마 primary가 주황(oklch hue 42), 초록은 다크 쇼룸에만 | `index.css:27-28` | **결정 필요**: 라이트 primary를 초록으로 재정의할지, 크림+주황 포인트를 브랜드로 인정할지 |
| 2 | 오프브랜드 색: cyan(`BundleUpsellChip`, `ReferralBanner`, `SiteFooter`, `FilterHealthGauge`), rose(`LegalPage`, `FamilyVotes`, `SharedPlanPage`), blue(`NotFound`) | 각 file:line은 에이전트 표 참조 | 토큰 치환(`--primary`/`--destructive`) |
| 3 | 법적 문서 페이지가 slate 회청색 별도 다크(3번째 팔레트) | `LegalPage.tsx:24` | `data-theme="showroom"` + 토큰 |
| 4 | 색 리터럴 밀도: `HomeUx.css` 173, `index.css` 115, `MobileCartSheet.css` 75… | | 토큰 치환 + `colorLiteralGuard` 범위를 css까지 |
| 5 | 폰트 4종 혼재(Pretendard·Noto Serif KR·Georgia·ChosunGu), 8~10px 텍스트 다수 | `index.css:29,80,87`, `CustomerPortal.css`, `InstallCheck.tsx` | 세리프 1종, 고객 최소 12px |
| 6 | CTA 클래스 27종, radius 18종 | | radius 토큰 4단, primary CTA 컴포넌트 1개 |
| 7 | 로딩/빈/에러 상태가 관리자에만 공용 컴포넌트, 고객은 ad-hoc | `ExperienceState` 사용처 | 고객 화면 적용 |
| 8 | 파트너스 앱이 시안블루·회색·ChosunGu로 완전 별개 브랜드 | `partners-recruiting/client/src/index.css:18,27,36,49,60` | **결정 필요**: 같은 브랜드로 맞출지 |
| 9 | 한글 하드코딩 TSX 10개 파일(HomeQuiz 103건 등) → 비한국어 고객에 한글 노출 | `check-i18n`은 리터럴 못 잡음 | 리터럴 검출 게이트 + 키 이관 |
| 10 | eyebrow 영문 라벨, CTA 동사 혼용(신청하기/신청/제출) | `ko.json:5,952,1065,362…` | 규칙 1개로 통일 |

### M39 — 도면 핀(M33c 잔존) + 기타 UX
- 375px에서 핀 7개 중 5쌍 겹침(DOM 실측). 모바일은 번호 점 + 하단 범례로 전환.
- `100vh` 3곳 → `100dvh`. 핀 좌표 하드코딩(`ShowroomFloorplanView.tsx:17-48`) → 카탈로그 연동은 후순위.

## 사장님이 정해야 하는 것 (코드로 못 정함)
1. 문자/알림톡 발송 연동 여부와 업체(Solapi·알리고, 건당 과금).
2. 라이트 테마 색: 초록으로 통일 vs 크림+주황 유지. 파트너스 앱을 같은 브랜드로 맞출지.
3. Vercel env: `OWNER_EMAILS`, `SITE_URL`, `SENTRY_DSN` 값 존재 확인.
4. Supabase 미러 유지 여부(RLS 설정 필요) — 안 쓰면 제거가 더 안전.
5. 사업자 정보·개인정보 보호책임자 성명/연락처(법정 기재).

## 이번 감사에서 확인된 정상 항목(다시 볼 필요 없음)
Firestore 규칙 deny-all, 클라이언트 SDK 미사용, 모든 뮤테이션 zod, 세션 쿠키 플래그, OAuth state, 허니팟+전화 rateGuard, miniMarkdown 이스케이프, 렌탈 견적·정산 산식 정수 연산+테스트, i18n 8로케일 키 누락 0, TODO/lorem/더미 문구 0, 375px 고정폭 없음, 테스트 125개에 skip/only 0, 번들 시크릿 0.
