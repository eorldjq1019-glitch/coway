/**
 * 단계 실패를 반영한 최종 종료 코드를 산출하는 순수 함수
 * @param {object} params
 * @param {number} [params.base=0] 기본 종료 코드
 * @param {string[]} [params.failedPhases=[]] 실패한 단계 목록
 * @returns {number} 0 (전체 성공) 또는 1 (실패)
 */
export function phaseExitCode({ base = 0, failedPhases = [] } = {}) {
  if (base !== 0) return base;
  if (Array.isArray(failedPhases) && failedPhases.length > 0) return 1;
  return 0;
}
