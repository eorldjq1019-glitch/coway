/**
 * 파트너스 활동 및 수익 관련 플레이스홀더 상수
 *
 * NOTE: 아래 수치는 벤치마크 사이트 참고용 자리표시자(Placeholder)입니다.
 * 추후 코웨이 지점의 실제 확정 데이터가 산출되면 본 파일의 상수값만 실제 수치로 교체하십시오.
 */

// TODO: 지점 실제 최고 수익 데이터 확정 시 교체
export const PLACEHOLDER_TOP_EARNING = "000,000";
export const PLACEHOLDER_TOP_EARNING_DATE = "기준월 미정";

// TODO: 지점 실제 월 평균 수익 데이터 확정 시 교체
export const PLACEHOLDER_AVG_EARNING = "00,000";
export const PLACEHOLDER_AVG_EARNING_PERIOD = "기준기간 미정";

// TODO: 지점 실제 직장인 파트너 평균 수익 데이터 확정 시 교체
export const PLACEHOLDER_OFFICE_WORKER_AVG = "00만원";

export interface HeroEarningsConfig {
  heroTopEarning?: string;
  heroAvgEarning?: string;
  heroOfficeWorkerAvg?: string;
}

/**
 * 히어로 스와이퍼 슬라이드별 통계/설명 문구 생성 함수
 */
export function buildHeroStatLines(config?: HeroEarningsConfig) {
  const topEarning = config?.heroTopEarning || PLACEHOLDER_TOP_EARNING;
  const avgEarning = config?.heroAvgEarning || PLACEHOLDER_AVG_EARNING;
  const officeWorkerAvg = config?.heroOfficeWorkerAvg || PLACEHOLDER_OFFICE_WORKER_AVG;

  return {
    slide1: `최고 ${topEarning}원 (${PLACEHOLDER_TOP_EARNING_DATE}) / 월 평균 ${avgEarning}원 (${PLACEHOLDER_AVG_EARNING_PERIOD})`,
    slide2: `직장인 월 평균 ${officeWorkerAvg} / 전업주부 "틈틈이 아이 학원비 마련"`,
    slide3: "강의만 들어도 활동 OK · 전담 매니저 1:1 밀착 가이드",
    slide4: "출퇴근 없는 자율 스케줄 · 내 역량에 맞춘 소득 기회",
  };
}

/**
 * 기본/로딩 시 폴백용 기본 문구
 */
export const HERO_STAT_LINES = buildHeroStatLines();
