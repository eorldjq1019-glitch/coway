# REPORT: PL-JT4B — 완료 모달 시간 조율 문장·닫기 콜백 고정

## 1. 수정 파일 목록 (owns 대조)
- [x] `partners-recruiting/client/src/components/landing/InquiryDoneModal.tsx`
- [x] `partners-recruiting/client/src/pages/Home.tsx`
- [x] `partners-recruiting/client/src/components/landing/jt4.doneModal.test.tsx`
- [x] `_prod_batches/REPORT_PL-JT4B.md`

## 2. 작업 상세 내용
1. **`InquiryDoneModal.tsx`**:
   - `summary.time === "시간 조율 희망"` 분기 추가: `"담당자가 ${summary.via}${particle} 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요."`
   - `onClose` 함수를 `useRef`에 담아 `useEffect` 의존성 배열에서 제거(`[open]`), Esc 핸들러에서 `onCloseRef.current()` 호출로 불필요한 effect 재실행 방지.
2. **`Home.tsx`**:
   - `onClose` 콜백을 `useCallback(() => setDone(null), [])`로 고정(`handleCloseDone`).
3. **`jt4.doneModal.test.tsx`**:
   - 시간 조율 희망 시 문구 및 부모 re-render 시 `lp-lock` 유지/`classList.remove` 미호출 단언 추가. (작업 전 실패 확인 완료)
   - BOM 없이 UTF-8 저장 확인 완료.

## 3. 검증 결과
- **Vitest (단독/포그라운드)**:
  - `client/src/components/landing/jt4.doneModal.test.tsx`: 9 passed
  - `client/src/components/landing client/src/pages/Home.test.tsx`: 15 files, 81 passed (exit code 0)
- **TypeScript**:
  - `cd partners-recruiting && npx tsc --noEmit` (exit code 0)

## 4. Git 커밋
- 커밋 해시: `d1a13c0`
- 메시지: `fix(coway): PL-JT4B 완료 모달 시간 조율 문장·닫기 콜백 고정`
- 상태: 원격 push 없음 (로컬 커밋 완료)

## 5. 범위 밖 발견 사항 / 미처리 항목
- 없음.
