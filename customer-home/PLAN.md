# 관리자 승인 워크플로 (최고관리자 / 관리자팀장 / 상담원)

## 배경 및 현재 구조 (반드시 이해하고 시작할 것)
- 지금 `AdminProtected`(클라이언트, `client/src/pages/AdminAuth.tsx:12`)는 **Firebase ID 토큰의
  커스텀 클레임**(`claims.admin`/`claims.role`)을 보고 접근을 허용한다.
- 서버 쪽 `firebaseAdminProcedure`(`server/_core/trpc.ts`)도 마찬가지로 **Firebase 커스텀
  클레임**을 검증한다. 클레임을 바꾸려면 `set-super-admin.mjs` 같은 외부 스크립트로
  Firebase Admin API를 호출해야 하고, 브라우저에서 즉시 승인 버튼 누르는 식의 UX가
  구조적으로 안 나온다(클레임은 토큰 재발급 전까지 반영 안 됨).
- 반면 Firestore `users` 컬렉션(`server/db/admin.ts`)에는 이미 `role` 필드가 있는데
  지금은 `"user" | "admin"` 두 값뿐이고, 어떤 게이트도 이 필드를 실제로 보지 않는다(죽은 필드).
- **이번 작업의 핵심 설계 결정**: 권한 소스를 Firestore `users.role`로 통일한다.
  Firebase ID 토큰은 "이 사람이 누구인지"(신원) 검증에만 쓰고, "무엇을 할 수 있는지"(권한)는
  매 요청마다 Firestore에서 실시간 조회한다. 이렇게 해야 관리자 화면에서 승인 버튼 누르면
  즉시 반영된다.

## 역할 체계
`role` 값을 5가지로 확장: `"pending"`(승인 대기) / `"rejected"`(거절됨) / `"agent"`(상담원) /
`"manager"`(관리자팀장) / `"super_admin"`(최고관리자). 기존 `"user"`/`"admin"` 값은 더 이상
안 씀 (마이그레이션 대상 데이터 없음 — 이 앱은 아직 실사용자가 없는 상태이므로 하위호환
처리 불필요, 그냥 새 값으로 교체).

## 부트스트랩 (최고관리자 최초 지정)
- `server/db/admin.ts`의 `upsertUser` 로직 수정: 로그인한 사용자의 `openId`(Firebase UID)가
  `ENV.ownerOpenId`(기존 `OWNER_OPEN_ID` 환경변수, 이미 `env.ts`에 있음)와 일치하면
  **항상** `role = "super_admin"`으로 강제 설정(기존 저장된 role을 덮어씀 — 소유자는 항상
  최고관리자여야 하므로).
- 그 외 신규 사용자(처음 로그인하는 openId)는 `role = "pending"`으로 생성.
- 기존에 이미 저장된 사용자(재로그인)는 저장된 role을 그대로 유지 (owner 케이스 제외).
- 사용자는 먼저 Firebase 계정으로 로그인 → 자기 UID를 Firebase 콘솔에서 확인 →
  Vercel의 `OWNER_OPEN_ID` 환경변수에 그 UID를 설정 → 재로그인하면 최고관리자가 되는
  흐름이다. (이 마지막 재배포/재로그인은 사용자가 직접 하는 운영 작업, 코드로 자동화할
  범위 아님)

## 서버 (`server/_core/trpc.ts`)
- `firebaseAdminProcedure`를 수정: Firebase ID 토큰으로 신원(`openId`/uid, `email`)만 확인한
  뒤, `getUserByOpenId(openId)`로 Firestore에서 최신 role을 조회. role이
  `"agent" | "manager" | "super_admin"` 중 하나가 아니면(즉 pending/rejected/미존재)
  `FORBIDDEN`으로 거부. (기존처럼 토큰 커스텀 클레임을 신뢰하지 말 것 — 신원 확인 용도로만
  사용)
- 신규 미들웨어 `superAdminProcedure` 추가: 위와 동일하게 신원 확인 후, role이 정확히
  `"super_admin"`이어야만 통과. 사용자 승인/거절/역할변경 mutation은 전부 이걸로 감쌀 것.

## 서버 (`server/routers.ts`) — 신규 프로시저
- `admin.me`: `firebaseAdminProcedure` (agent 이상이면 통과) — 현재 로그인한 사용자의
  `{ openId, email, role }` 반환. 클라이언트가 자기 role을 파악하는 용도.
  **주의**: role이 pending/rejected인 사용자도 로그인은 됐지만 admin 화면 접근은
  막혀야 하므로, 이 `me` 조회 전용 프로시저는 role 무관하게(로그인만 되어 있으면) 허용하는
  별도의 가벼운 프로시저로 만들 것 — `firebaseAdminProcedure`를 그대로 쓰면 pending
  사용자가 자기 상태조차 못 봐서 "승인 대기 중" 화면을 못 띄운다. Firebase 토큰 검증만
  하고 role 필터링은 하지 않는 새 미들웨어(`firebaseAuthedProcedure`라고 이름 붙여도 됨)를
  만들어 `admin.me`에 사용.
- `admin.listUsers`: `superAdminProcedure` — Firestore `users` 컬렉션 전체 목록 반환
  (openId, email, name, role, createdAt 등). pending 목록과 기존 관리자 목록을 클라이언트에서
  role로 필터링해서 나눠 보여주면 됨(서버는 그냥 전체 반환).
- `admin.setUserRole`: `superAdminProcedure`, input
  `z.object({ openId: z.string(), role: z.enum(["agent", "manager", "rejected", "pending"]) })`
  — **`"super_admin"`은 이 enum에 절대 포함하지 말 것**. 이 mutation을 통해 그 누구도
  다른 사람을 최고관리자로 만들 수 없어야 한다(권한 상승 공격 차단, 최고관리자는 오직
  위 부트스트랩 경로로만 생성됨). 역할 변경 시 `createAuditLog` 호출로 감사로그도 남길 것
  (기존 다른 admin mutation들의 패턴 그대로 따라할 것 — actorId, action:
  "user.role_change", entityType: "user", entityId: openId, beforeJson/afterJson).

## 클라이언트 (`client/src/pages/AdminAuth.tsx`)
- `AdminProtected`를 수정: Firebase 로그인 상태 확인 후 `trpc.admin.me`를 호출해서 role을
  받아온다.
  - role이 `"agent" | "manager" | "super_admin"`이면 children 렌더링 (정상 접근)
  - role이 `"pending"`이면 "승인 대기 중입니다" 안내 화면 표시 (로그아웃 버튼 포함)
  - role이 `"rejected"`이면 "관리자 접근이 거절되었습니다" 안내 화면
  - 로딩 중에는 기존 로딩 상태 유지
- 로그인 자체(이메일/비밀번호 등)는 기존 로직 그대로 안 건드림 — 로그인 성공 후의
  권한 체크 로직만 바꾸는 것.

## 신규 파일: `client/src/pages/AdminUserApproval.tsx` (+ 필요시 `.css`)
- `super_admin`만 실질적으로 쓸 수 있는 화면이지만, 화면 자체는 `AdminProtected`(agent 이상)
  안에 두고, 화면 내부에서 `trpc.admin.me`의 role이 `super_admin`이 아니면 "최고관리자만
  접근할 수 있습니다" 안내만 보여주고 목록/버튼은 렌더링하지 않을 것 (서버가 어차피
  `superAdminProcedure`로 최종 차단하니 클라이언트는 UX용 가드일 뿐).
- **승인 대기 목록** 섹션: `role === "pending"`인 사용자들, 각 행에 "상담원으로 승인" /
  "관리자팀장으로 승인" / "거절" 버튼 3개 — 각각 `admin.setUserRole.mutate({ openId,
  role: "agent" | "manager" | "rejected" })` 호출.
- **현재 관리자 목록** 섹션: `role`이 agent/manager/super_admin인 사용자들. super_admin은
  역할 변경 UI 자체를 안 보여줌(최고관리자는 이 화면에서 강등 불가 — 실수로 자기 자신을
  포함해 최고관리자 권한을 잃는 사고 방지). agent/manager는 서로 역할 전환 드롭다운
  + "승인 취소(pending으로 되돌리기)" 버튼 제공.
- 저장/변경 후 `utils.admin.listUsers.invalidate()` 로 목록 갱신, toast로 결과 안내.

## 네비게이션 연결
- `client/src/pages/AdminShell.tsx`의 `items` 배열에
  `{ href: "/admin/approvals", label: "관리자 승인", icon: ShieldCheck }` 추가 (아이콘은 이미
  import돼 있을 수 있으니 확인 후 없으면 lucide-react에서 추가 import)
- `client/src/App.tsx`에 `/admin/approvals` 라우트를 다른 `/admin/*`와 동일한 패턴
  (`<AdminProtected><AdminUserApproval /></AdminProtected>`)으로 등록

## 보안 체크리스트 (구현 완료 후 스스로 재확인할 것)
- [ ] `admin.setUserRole`의 입력 스키마에 `"super_admin"`이 절대 포함되지 않았는가
      (권한 상승 차단의 핵심)
- [ ] `admin.setUserRole`, `admin.listUsers` 둘 다 서버에서 `superAdminProcedure`로
      감싸져 있는가 (클라이언트 UI 숨김에만 의존하지 않는가)
- [ ] `firebaseAdminProcedure`가 더 이상 토큰의 커스텀 클레임을 신뢰하지 않고 Firestore
      role을 매번 조회하는가
- [ ] `upsertUser`에서 owner가 아닌 사용자가 어떤 경로로도 자기 role을 직접 super_admin으로
      바꿀 수 없는가
- [ ] 역할 변경 시 감사로그(`createAuditLog`)가 남는가
- [ ] 에러 메시지가 내부 구조를 노출하지 않는가 (기존 `NOT_ADMIN_ERR_MSG` 같은 일반 메시지
      재사용)

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- 기존에 동작하던 다른 `firebaseAdminProcedure` 기반 기능(제품 관리 등)이 role 체계 변경으로
  깨지지 않았는지 확인 — 특히 이번 기회에 role이 없던 기존 계정들이 모두 `"pending"`으로
  떨어지는 게 맞는 의도된 동작임을 인지할 것 (기존 admin 계정이 있었다면 재승인 필요해짐 —
  이건 사용자에게 반드시 알려야 하는 부분이니 최종 보고에 포함)
