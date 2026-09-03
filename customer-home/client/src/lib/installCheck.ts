export interface InstallQuestion {
  id: string;
  question: string;
  type: "boolean" | "number";
  required: boolean;
  warningWhenFalse?: string;
  minNumber?: number;
  warningWhenUnder?: string;
}

export type InstallCheckStatus = "ok" | "needs" | "unknown";

export interface InstallCheckResult {
  category: string;
  status: InstallCheckStatus;
  notes: string[];
  answeredCount: number;
  totalCount: number;
}

/**
 * 카테고리별 기본 설치 점검 질문 표 (systemConfigs.installRules 미설정 시 기본값)
 */
export const DEFAULT_INSTALL_RULES: Record<string, InstallQuestion[]> = {
  정수기: [
    {
      id: "waterLine",
      question: "싱크대 하부 수도 배관 연결이 가능한가요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "수도 연결용 아답터 추가 부품 또는 연장 튜빙 시공이 필요합니다.",
    },
    {
      id: "outletNearby",
      question: "설치 위치 1m 내에 220V 전원 콘센트가 있나요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "전원 콘센트가 멀 경우 멀티탭 사전 준비가 필요합니다.",
    },
    {
      id: "widthCm",
      question: "조리대/싱크대 상판 설치 폭 여유(cm)",
      type: "number",
      required: true,
      minNumber: 18,
      warningWhenUnder: "설치 폭이 18cm 미만인 경우 초슬림 모델 선택을 권장합니다.",
    },
  ],
  비데: [
    {
      id: "bathroomOutlet",
      question: "변기 주변 방수 콘센트(220V)가 구비되어 있나요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "욕실 내 누전차단 콘센트 설치 작업이 선행되어야 합니다.",
    },
    {
      id: "waterValve",
      question: "변기 하부 급수 밸브가 정상 개폐되나요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "노후 밸브 고착 시 배관 교체 후 설치가 가능합니다.",
    },
  ],
  공기청정기: [
    {
      id: "spaceAir",
      question: "벽면과 20cm 이상 이격 가능한 흡입 공간이 있나요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "벽면 밀착 시 흡입 효율 저하가 발생할 수 있습니다.",
    },
  ],
  매트리스: [
    {
      id: "elevatorSize",
      question: "엘리베이터 또는 사다리차 진입 경로가 확보되었나요?",
      type: "boolean",
      required: true,
      warningWhenFalse: "사다리차 진입 불가 시 계단 운반 가능 여부 사전 확인이 필요합니다.",
    },
  ],
};

/**
 * 카테고리별 질문에 대한 고객 답변을 규칙 표(installRules)와 대조하여
 * 설치 적합성(ok), 사전 조치 필요(needs), 미응답(unknown)을 판정하는 순수 함수
 */
export function evaluateInstallCheck(
  category: string,
  answers: Record<string, any> = {},
  installRules: Record<string, InstallQuestion[]> = DEFAULT_INSTALL_RULES
): InstallCheckResult {
  // 카테고리 매칭 (영문/한글 호환)
  let normCat = category;
  if (category.includes("purifier") && !category.includes("air")) normCat = "정수기";
  else if (category.includes("air")) normCat = "공기청정기";
  else if (category.includes("bidet")) normCat = "비데";
  else if (category.includes("mattress")) normCat = "매트리스";

  const questions = installRules[normCat] || installRules["정수기"] || [];
  if (questions.length === 0) {
    return { category, status: "ok", notes: ["기본 설치 환경입니다."], answeredCount: 0, totalCount: 0 };
  }

  const notes: string[] = [];
  let answeredCount = 0;
  let hasMissingRequired = false;

  for (const q of questions) {
    const val = answers[q.id];
    if (val === undefined || val === null || val === "") {
      if (q.required) hasMissingRequired = true;
      continue;
    }

    answeredCount += 1;

    if (q.type === "boolean") {
      if (val === false && q.warningWhenFalse) {
        notes.push(q.warningWhenFalse);
      }
    } else if (q.type === "number") {
      const num = Number(val);
      if (q.minNumber !== undefined && num < q.minNumber && q.warningWhenUnder) {
        notes.push(q.warningWhenUnder);
      }
    }
  }

  if (hasMissingRequired && answeredCount < questions.length) {
    return {
      category,
      status: "unknown",
      notes: ["설치 환경 확인이 필요한 항목이 남아있습니다."],
      answeredCount,
      totalCount: questions.length,
    };
  }

  if (notes.length > 0) {
    return {
      category,
      status: "needs",
      notes,
      answeredCount,
      totalCount: questions.length,
    };
  }

  return {
    category,
    status: "ok",
    notes: ["설치 환경이 적합합니다."],
    answeredCount,
    totalCount: questions.length,
  };
}
