# 예약 관리 버튼 글자 깨짐 + 고객 포털 링크 항상 실패하는 문제 수정

## 문제 1: "통화 시간 변경하기" 버튼 텍스트가 세로로 쪼개져 보임

### 원인
`client/src/index.css`에서 `.booking-manage-actions > button {
display: grid; grid-template-columns: 24px 1fr 18px; ...}`가 **클래스가
아니라 태그 선택자(`> button`)라서 그 컨테이너 밑의 모든 `<button>`에
다 걸린다.** 그런데 `client/src/components/home/OtherHomeModals.tsx`
169~176번째 줄의 실제 버튼 2개(`.dialog-primary`, `.booking-cancel-button`)는
이미 자기 자신의 완전한 스타일을 갖고 있는 단순 버튼인데, 이 낡은
`> button` 규칙(그리고 `> button > span`, `.cancel-reservation-button`
관련 하위 규칙들 — 지금 JSX 어디에도 없는 클래스라 확실히 예전 디자인의
잔재)이 `.dialog-primary` 위에 `display:grid;
grid-template-columns:24px 1fr 18px`를 강제로 덮어써서, "통화 시간
변경하기" 텍스트가 24px짜리 첫 칸에 욱여넣어져 글자가 세로로 쪼개져
보인다.

### 작업 (`client/src/index.css`)
`.booking-manage-actions { display: grid; gap: 7px; }` 바로 뒤에 이어지는
아래 부분을 **완전히 삭제**(더 이상 쓰이는 클래스가 하나도 없는 죽은
CSS — `> button > span`, `b`, `small`, `> button > svg:first-child`,
`.cancel-reservation-button` 전부 현재 JSX에 대응하는 요소가 없음, grep으로
재확인 후 삭제):
```css
.booking-manage-actions > button { display: grid; grid-template-columns: 24px 1fr 18px; align-items: center; gap: 9px; border: 1px solid #dfd3c4; padding: 11px; background: rgba(255,255,255,.4); color: #4b3c2e; text-align: left; }.booking-manage-actions > button > span { display: grid; gap: 2px; }.booking-manage-actions b { font-size: 11px; }.booking-manage-actions small { color: #806f5e; font-size: 9px; }.booking-manage-actions > button > svg:first-child { color: #b35630; }.booking-manage-actions .cancel-reservation-button { color: #8c4432; }.booking-manage-actions .cancel-reservation-button > svg:first-child { color: #a64b35; }
```
`.booking-manage-actions { display: grid; gap: 7px; }` 자체는 그대로
유지(두 버튼을 세로로 쌓는 역할, 여전히 필요함).

작업 전 `grep -n "cancel-reservation-button" client/src/components/home/*.tsx`로
정말 아무 데서도 안 쓰이는지 한 번 더 확인할 것 — 혹시 쓰이는 곳이
있으면 그 부분은 삭제하지 말고 알려줄 것.

## 문제 2: 고객 포털 링크가 항상 "만료되었거나 올바르지 않습니다"로 뜸

### 원인
`server/db/crm.ts` 52~54번째 줄
`getConsultationRequestByPortalToken`이 Firestore 쿼리에서
`.where("portalToken", "==", portalToken).where("portalExpiresAt", ">",
Timestamp.fromDate(new Date()))`처럼 **서로 다른 필드에 동등 조건과 범위
조건을 함께 거는 복합 쿼리**를 쓰고 있는데, Firestore는 이런 조합에
**명시적 복합 색인**을 요구한다. 이 프로젝트엔 `firestore.indexes.json`
같은 색인 설정 파일이 아예 없어서(확인됨) 이 색인이 실제 Firestore
프로젝트에 배포돼 있지 않을 가능성이 높고, 그러면 이 쿼리가 매번
`FAILED_PRECONDITION` 에러로 실패해서 클라이언트에선 "링크가 만료되었거나
올바르지 않습니다"로만 보인다 — 실제로 유효한 링크여도 항상 이렇게 뜨는
것.

### 작업 (`server/db/crm.ts`)
Firestore 색인을 새로 배포하는 인프라 작업 대신, **만료 체크를
애플리케이션 코드로 옮겨서** 복합 쿼리 자체를 없앤다(52~55번째 줄):
```ts
export async function getConsultationRequestByPortalToken(portalToken: string): Promise<ConsultationRequest | null> {
  const snap = await firestore.collection("consultationRequests").where("portalToken", "==", portalToken).limit(1).get();
  if (snap.empty) return null;
  const request = fromFirestoreDoc<ConsultationRequest>(snap.docs[0]);
  if (request.portalExpiresAt && request.portalExpiresAt.getTime() <= Date.now()) return null;
  return request;
}
```
(단일 필드 동등 조건 쿼리는 Firestore가 자동으로 색인을 관리하므로 별도
색인 설정이 필요 없다. 조회 후 `portalExpiresAt`이 있고 이미 지났으면
`null`을 반환해서 기존과 동일하게 "링크 만료" 처리가 되게 함 —
`server/routers/consultations.ts`의 `portal.get`/`portal.reschedule`
핸들러는 이 함수가 `null`을 반환하면 이미 "유효하지 않거나 만료된 고객
포털 링크입니다" 에러를 던지므로 그 쪽 코드는 손댈 필요 없음.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 예약 관리 다이얼로그를 열어서 "통화 시간
  변경하기" 버튼 텍스트가 한 줄로 정상적으로 보이는지, (2) 상담 신청을
  실제로 하나 접수한 뒤(테스트 데이터로) 그 결과로 받은
  `/my-consultation/{token}` 링크로 접속했을 때 "링크를 확인해 주세요"가
  아니라 실제 포털 화면이 뜨는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
