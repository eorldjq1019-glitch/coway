/**
 * 파트너스 활동 및 수익 관련 상수
 */

export interface HeroEarningsConfig {
  heroTopEarning?: string | null;
  heroAvgEarning?: string | null;
  heroOfficeWorkerAvg?: string | null;
}

/**
 * 히어로 스와이퍼 슬라이드별 통계/설명 문구 생성 함수
 * 수치가 제공되지 않으면 빈 문자열을 반환하여 HomeHeroSwiper에서 .hero-slide-stat을 미렌더 처리합니다.
 */
export function buildHeroStatLines(config?: HeroEarningsConfig) {
  const topEarning = config?.heroTopEarning?.trim();
  const avgEarning = config?.heroAvgEarning?.trim();
  const officeWorkerAvg = config?.heroOfficeWorkerAvg?.trim();

  let slide1 = "";
  if (topEarning && avgEarning) {
    slide1 = `최고 ${topEarning}원 / 월 평균 ${avgEarning}원`;
  } else if (topEarning) {
    slide1 = `최고 ${topEarning}원`;
  } else if (avgEarning) {
    slide1 = `월 평균 ${avgEarning}원`;
  }

  let slide2 = "";
  if (officeWorkerAvg) {
    slide2 = `직장인 월 평균 ${officeWorkerAvg} / 전업주부 "틈틈이 아이 학원비 마련"`;
  } else {
    slide2 = `직장인, 전업주부 "틈틈이 아이 학원비 마련"`;
  }

  return {
    slide1,
    slide2,
    slide3: "강의만 들어도 활동 OK · 전담 매니저 1:1 밀착 가이드",
    slide4: "출퇴근 없는 자율 스케줄 · 내 역량에 맞춘 소득 기회",
  };
}

/**
 * 기본/로딩 시 폴백용 기본 문구
 */
export const HERO_STAT_LINES = buildHeroStatLines();
