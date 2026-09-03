/**
 * 방문판매법 및 공정위 광고 규제 준수를 위한 과장 광고 카피 필터링 가드
 */

export const FORBIDDEN_COPY_PATTERNS = [
  /(?<![0-9])0%/g,
  /전액\s*면제/g,
  /캐시백/g,
  /100%/g,
  /완벽/g,
  /무조건/g,
  /최저가\s*보장/g,
  /하트서비스/g,
  /고온·파동/g,
  /스트레스\s*0/g,
];

export interface CopyViolation {
  pattern: string;
  index: number;
  matched: string;
}

/**
 * 텍스트 내 금지된 과장 카피가 존재하는지 검증하는 순수 함수
 * @param text 검사 대상 텍스트
 * @param whitelist 허용할 예외 텍스트 목록
 */
export function copyGuard(text: string, whitelist: string[] = []): CopyViolation[] {
  if (!text) return [];

  const violations: CopyViolation[] = [];

  for (const pattern of FORBIDDEN_COPY_PATTERNS) {
    const regex = new RegExp(pattern.source, "gi");
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const matchedStr = match[0];
      const isWhitelisted = whitelist.some((w) => text.includes(w));
      if (!isWhitelisted) {
        violations.push({
          pattern: pattern.source,
          index: match.index,
          matched: matchedStr,
        });
      }
    }
  }

  return violations;
}

export function assertNoForbiddenCopy(text: string, contextName: string = ""): void {
  const violations = copyGuard(text);
  if (violations.length > 0) {
    throw new Error(
      `[CopyGuard] 과장 광고 카피 위반 (${contextName}): ${violations.map((v) => `"${v.matched}"`).join(", ")}`
    );
  }
}

export default copyGuard;
