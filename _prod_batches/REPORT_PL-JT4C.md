# REPORT_PL-JT4C: 완료 모달 시험 파일 분할(단언 보존)

## 1. 개요
- 작업 목적: PL-JT4·JT4B 3차 후속 조치. 세컨드잡 하네스 line-guard(200줄 초과 파일 개수) 위반 해결.
- 규칙 준수: 단언(expect) 및 it 본문/이름 100% 보존, 파일별 200줄 이하 엄격 준수.

## 2. 파일 분할 및 단언 검증 결과

### 2-1. jt4.doneModal.test.tsx 분할
- 기존: `jt4.doneModal.test.tsx` (396줄, expect 44개, it 9개) -> 삭제(`git rm`)
- 분할 1: `partners-recruiting/client/src/components/landing/jt4.doneModalSheet.test.tsx` (185줄)
  - expect: 29개
  - it: 4개
- 분할 2: `partners-recruiting/client/src/components/landing/jt4.doneModalDirect.test.tsx` (153줄)
  - expect: 15개
  - it: 5개
- 합계: lines 각각 < 200줄, expect 44개(100% 보존), it 9개(100% 보존)

### 2-2. lp2.inquiry.test.tsx 분할
- 기존: `lp2.inquiry.test.tsx` (206줄, expect 28개, it 7개)
- 분할 1: `partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx` (151줄)
  - expect: 21개
  - it: 6개
- 분할 2: `partners-recruiting/client/src/components/landing/lp2.inquiryDone.test.tsx` (115줄)
  - expect: 7개
  - it: 1개
- 합계: lines 각각 < 200줄, expect 28개(100% 보존), it 7개(100% 보존)

### 2-3. 측정 출력 원문
```
=== Line counts (< 200) ===
partners-recruiting/client/src/components/landing/jt4.doneModalSheet.test.tsx : 185 lines
partners-recruiting/client/src/components/landing/jt4.doneModalDirect.test.tsx : 153 lines
partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx : 151 lines
partners-recruiting/client/src/components/landing/lp2.inquiryDone.test.tsx : 115 lines

=== grep -c expect( ===
partners-recruiting/client/src/components/landing/jt4.doneModalSheet.test.tsx : 29
partners-recruiting/client/src/components/landing/jt4.doneModalDirect.test.tsx : 15
partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx : 21
partners-recruiting/client/src/components/landing/lp2.inquiryDone.test.tsx : 7

=== grep -c -E ^\s*it\( ===
partners-recruiting/client/src/components/landing/jt4.doneModalSheet.test.tsx : 4
partners-recruiting/client/src/components/landing/jt4.doneModalDirect.test.tsx : 5
partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx : 6
partners-recruiting/client/src/components/landing/lp2.inquiryDone.test.tsx : 1
```

## 3. 테스트 검증
```
npx vitest run client/src/components/landing --testTimeout=20000
Test Files  16 passed (16)
Tests       75 passed (75)
Duration    6.50s
```

## 4. Line-guard 결과
```
node -e "import('./partners-recruiting/scripts/harness/line-guard.mjs').then(m => console.log(m.checkLineGuard('partners-recruiting')))"
{ pass: true, detail: '200줄 초과 파일 1개 / baseline 1개 이하 준수' }
```
