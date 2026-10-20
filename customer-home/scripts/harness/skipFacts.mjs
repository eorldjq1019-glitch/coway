export const FACTS_GATE_NAMES = [
  "관리자 QA 실주행 게이트 (check-admin-qa)",
  "고객 사이트 화면 품질 (check-public-ux)",
  "파트너스 사이트 화면 품질 (check-partners-ux)",
  "팀장·상담원 화면 품질 (check-role-ux)",
  "관리자 운영 실주행 게이트 (check-admin-live)",
  "화면별 Firestore 읽기 예산 (reads-budget)",
];

export function applySkipFactsGate(gate, skipFacts = process.env.HARNESS_SKIP_FACTS === "1") {
  if (skipFacts && FACTS_GATE_NAMES.includes(gate.name)) {
    return { ...gate, pass: true, skipped: true, skipReason: "레인 결과 — 배포 전 별도" };
  }
  return gate;
}

export function filterFactsGates(gates, skipFacts = process.env.HARNESS_SKIP_FACTS === "1") {
  return gates.map((g) => applySkipFactsGate(g, skipFacts));
}
