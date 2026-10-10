import type { FeatureFlag } from "./featureFlags.js";

export const EXTRA_FLAGS: FeatureFlag[] = [
  {
    key: "partner_doc_upload",
    name: "파트너 서류(신분증·통장 사본) 업로드",
    description:
      "켜면 파트너 포털 서류 업로드·조회 API 가 열린다. 비공개 저장소 준비 전에는 켜지 마라",
    category: "PARTNERS",
    isEnabled: false,
    disabledMessage: "서류 제출 기능은 아직 준비 중입니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
];
