# PL-HK1 검증 보고서

## 1. 수정한 파일 목록 (`owns` 범위 대조)
- `partners-recruiting/client/src/components/WalletCard.tsx` (owns 일치)
- `partners-recruiting/client/src/components/WalletCard.test.tsx` (owns 일치)
- `partners-recruiting/client/src/components/IncomeSimulator.tsx` (owns 일치)
- `partners-recruiting/client/src/components/IncomeSimulator.test.tsx` (owns 일치)
- `partners-recruiting/client/src/pages/PartnerTools.tsx` (owns 일치)
- `partners-recruiting/client/src/pages/PartnerTools.test.tsx` (owns 일치 - 변경 불필요 확인/통과 유지)
- `partners-recruiting/client/src/components/home/ContactSections.tsx` (owns 일치)
- `partners-recruiting/client/src/components/home/ProcessSteps.tsx` (owns 일치)
- `partners-recruiting/client/src/data/careerScenarios.ts` (owns 일치)
- `partners-recruiting/client/src/components/hk1.test.tsx` (owns 일치 - 신규 작성)
- `_prod_batches/REPORT_PL-HK1.md` (owns 일치)

## 2. 작업 내용
1. **WalletCard**: `isUnconfigured` 일 때 관리자 문구를 제거하고 "예상 수입은 상담 때 제품별로 안내해 드려요"로 교체 (0원 및 숫자 노출 없음). `WalletCard.test.tsx`의 회귀 핀 5 문구 및 단언 갱신.
2. **IncomeSimulator & PartnerTools**: 단가 미설정 시 "예상 활동 수익" + "제품별 수수료는 상담 때 자세히 안내해 드려요." 문구 적용 및 상담 신청하기 CTA 버튼(/apply) 배치.
3. **ContactSections (KakaoChannelSection)**: `kakaoChannelUrl`이 없을 때 카카오 준비 중 문구/블록을 렌더링하지 않고 하단 활동 도구 링크만 노출.
4. **쉬운 말 적용**:
   - `ProcessSteps` 03 단계: "전용 앱으로 렌탈 접수" / "고객이 렌탈을 원하면 전용 앱으로 바로 접수해요. 앱 사용법은 담당자가 알려 드려요."
   - `careerScenarios`: "신청 현황 화면"
5. **hk1.test.tsx**: 미설정 시 "관리자", "설정 후", "곧 연결" 문구 부재 검증, 카카오 링크 유무 분기 검증, 쉬운 말 텍스트 반영 검증 통과.

## 3. verify 실행 결과 (exit code: 0)

실행 명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`
종료 코드: `0`

```text
✓ built in 4.50s

  server-dist\index.js  77.9kb

Done in 15ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
