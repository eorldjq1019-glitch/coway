# REPORT: PL-SJF4 — 세컨드잡 FAQ 조건부 문구 + 서류 카드 준비 중 안내

## 1. 개요
- intent: PL-SJF4 — 세컨드잡 마무리. 세컨드잡 FAQ 단정 표현("누구나", "어려움이 없도록", "통보되지 않습니다", "4대보험 변동 없음·안심")을 조건부 문구로 수정 및 파트너 포털 서류 카드 비활성화 시 준비 중 안내 표시.
- risk: low

## 2. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/client/src/data/faqFallback.ts`: 4개 FAQ 항목(eligibility, anyone, faq-work-notice, faq-work-insurance) answer를 조건부 문구로 정확히 교체
- `partners-recruiting/client/src/data/sjf4.faqWording.test.ts`: 신규 작성. id 순서 보존, 단정 문구 4종 부재 확인, 새 문장 4종 일치 검증
- `customer-home/client/src/components/partner/PartnerDocUploadCard.tsx`: 오류/기능 비활성화 시 `return null` 대신 동일 카드 틀 내 "서류 제출은 아직 준비 중이에요. 필요한 서류는 담당자가 따로 안내해 드려요." 안내 표시 (줄수: 146줄로 200줄 이하 준수)
- `customer-home/client/src/components/partner/PartnerDocUploadCard.test.tsx`: 오류 시 안내 문구 및 서류 제출 폼 비노출 검증 단언으로 교체
- `_prod_batches/REPORT_PL-SJF4.md`: 본 리포트 작성

## 3. 바꾼 줄 원문 (UTF-8)

### `partners-recruiting/client/src/data/faqFallback.ts`
```ts
  { id: "eligibility", category: "지원", question: "지원 자격이 있나요?", answer: "만 19세 이상 내국인이라면 성별·연령·학력·경력·직업과 관계없이 지원할 수 있어요. 활동 승인 여부는 담당자 상담 후 결정돼요." },
  { id: "anyone", category: "활동", question: "정말 누구나 할 수 있나요?", answer: "상담 신청을 하시면 담당자가 배정되어 활동 방법부터 수수료 정산까지 안내해 드려요. 다만 활동 성과는 개인마다 다를 수 있어요." },
  { id: "faq-work-notice", category: "직장인", question: "회사에 부업 사실이 통보되나요?", answer: "활동 수입은 3.3% 사업소득으로 처리되며, 회사가 현재 직장에 따로 알리지는 않아요. 다만 연간 소득 규모에 따라 종합소득세 신고나 건강보험료 산정에 반영될 수 있으니 자세한 내용은 세무 전문가와 확인해 주세요." },
  { id: "faq-work-insurance", category: "직장인", question: "현재 직장의 4대보험에 영향이 있나요?", answer: "일반적으로 현재 직장의 4대보험 자격에는 영향이 없어요. 다만 사업소득이 일정 금액을 넘으면 건강보험료(소득월액 보험료)가 추가로 부과될 수 있어 개인 상황에 따라 확인이 필요해요." },
```

### `customer-home/client/src/components/partner/PartnerDocUploadCard.tsx`
```tsx
  if (docsQuery.isError) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-emerald-700 shrink-0" />
          <h3 className="font-semibold text-slate-800 text-base">서류 제출</h3>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed break-keep">
          서류 제출은 아직 준비 중이에요. 필요한 서류는 담당자가 따로 안내해 드려요.
        </p>
      </div>
    );
  }
```

## 4. 단일 vitest 시험 결과
- `partners-recruiting`: `sjf4.faqWording.test.ts`, `pay1.payoutDay.test.ts`, `hk2.test.tsx` -> **PASS (3 files, 6 tests)**
- `customer-home`: `PartnerDocUploadCard.test.tsx` -> **PASS (1 file, 2 tests)**

## 5. Verify 실제 실행 결과 (두 앱 끝 30줄)

### partners-recruiting verify
```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.23s)
  ✅ PASS : 2. fake-fallback (0.76s)
  ✅ PASS : 3. i18n (0.92s)
  ✅ PASS : 4. assets (0.56s)
  ✅ PASS : 5. prebuild-test (1.19s)
  ✅ PASS : 6. build (7.45s)
  ✅ PASS : 7. brand (0.55s)
  ✅ PASS : 8. test (32.26s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.51s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.26s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 48.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

Test Files  125 passed (125)
     Tests  609 passed (609)
```

### customer-home verify
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 QA 실주행 게이트 (check-admin-qa)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 고객 사이트 화면 품질 (check-public-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 파트너스 사이트 화면 품질 (check-partners-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 팀장·상담원 화면 품질 (check-role-ux)
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 389.85초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 6. 기타 특이사항
- 처리하지 못한 항목: 없음 (100% 완료)
- 범위 밖이라 안 고친 발견 사항: 없음
