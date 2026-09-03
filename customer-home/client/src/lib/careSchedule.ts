export type CareStageType = "install" | "care" | "billing" | "contract";

export interface CareTimelineStage {
  id: string;
  titleKey: string;
  label: string;
  date: Date;
  monthOffset: number;
  description: string;
  type: CareStageType;
}

export interface CareScheduleOptions {
  baseDate?: Date;
  termMonths?: number;
  careType?: "visit" | "self";
  cycleMonths?: number;
  installLeadDays?: number;
  registrationFeeMonths?: number;
  ownershipTransferMonths?: number;
}

/**
 * 월말 경계일을 안전하게 처리하며 개월 수를 더하는 순수 함수
 * 예: 1월 31일 + 1개월 -> 2월 28일(또는 29일)
 */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const targetMonth = result.getMonth() + months;
  result.setMonth(targetMonth);
  // 만약 일자가 초과하여 다음 달로 넘어갔다면 해당 월의 말일로 보정
  if (result.getMonth() !== ((targetMonth % 12) + 12) % 12) {
    result.setDate(0);
  }
  return result;
}

/**
 * 고객이 선택한 약정 및 관리방식에 따라
 * 설치부터 소유권 이전까지의 전체 라이프사이클 일정을 산출
 */
export function calculateCareSchedule(options: CareScheduleOptions = {}): CareTimelineStage[] {
  const {
    baseDate = new Date(),
    termMonths = 60,
    careType = "visit",
    cycleMonths = careType === "visit" ? 4 : 6,
    installLeadDays = 5,
    registrationFeeMonths = 12,
    ownershipTransferMonths = Math.max(60, termMonths),
  } = options;

  // 1. 설치 예상일 (신청일 + installLeadDays, 기본 5일)
  const installDate = new Date(baseDate.getTime() + installLeadDays * 24 * 60 * 60 * 1000);

  // 2. 첫 방문/배송 및 정기 관리
  const firstCareDate = addMonths(installDate, cycleMonths);
  const careDesc = careType === "visit" ? "코디 전문 방문 케어 및 살균" : "자가 관리 자가교체 필터 무료 배송";

  // 3. 등록비 분납 종료 (기본 12개월)
  const regFeeEndDate = addMonths(installDate, registrationFeeMonths);

  // 4. 의무 약정 만료
  const termEndDate = addMonths(installDate, termMonths);

  // 5. 소유권 이전 (3년 약정도 60개월차에 소유권 이전)
  const ownershipDate = addMonths(installDate, ownershipTransferMonths);

  const stages: CareTimelineStage[] = [
    {
      id: "install",
      titleKey: "careTimeline.install",
      label: "설치 완료 예상",
      date: installDate,
      monthOffset: 0,
      description: `전문 기사 방문 무료 설치 (영업일 기준 ${installLeadDays}일 내)`,
      type: "install",
    },
    {
      id: "first_care",
      titleKey: "careTimeline.firstCare",
      label: careType === "visit" ? "1차 방문 관리" : "1차 필터 배송",
      date: firstCareDate,
      monthOffset: cycleMonths,
      description: `${cycleMonths}개월차 ${careDesc}`,
      type: "care",
    },
    {
      id: "reg_fee_end",
      titleKey: "careTimeline.regFeeEnd",
      label: "등록비 분납 완료",
      date: regFeeEndDate,
      monthOffset: registrationFeeMonths,
      description: "초기 등록비/소모품 분납금 완납",
      type: "billing",
    },
    {
      id: "term_end",
      titleKey: "careTimeline.termEnd",
      label: `${termMonths}개월 의무약정 만료`,
      date: termEndDate,
      monthOffset: termMonths,
      description: "위약금 없는 자유 해약 또는 연장 가능",
      type: "contract",
    },
    {
      id: "ownership_transfer",
      titleKey: "careTimeline.ownership",
      label: "소유권 완전 이전",
      date: ownershipDate,
      monthOffset: ownershipTransferMonths,
      description: `${ownershipTransferMonths}개월차 제품 소유권 무상 양도`,
      type: "contract",
    },
  ];

  return stages;
}

export function formatCareDate(date: Date, locale: string = "ko"): string {
  try {
    return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}
