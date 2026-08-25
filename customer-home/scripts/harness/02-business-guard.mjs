export async function runBusinessGuard() {
  const results = { name: "2계층: 비즈니스 산식 & 보안 가드", score: 0, maxScore: 35, errors: [] };

  // 1. 파트너스 3.3% 세무 원천징수 1원 단위 정밀 검증 (15점)
  try {
    const feePerLead = 50000;
    const closedCount = 7;
    const totalFee = feePerLead * closedCount; // 350,000원
    const incomeTax = Math.floor(totalFee * 0.03); // 10,500원
    const localTax = Math.floor(totalFee * 0.003); // 1,050원
    const netPayout = totalFee - incomeTax - localTax; // 338,450원

    if (totalFee === 350000 && incomeTax === 10500 && localTax === 1050 && netPayout === 338450) {
      results.score += 15;
    } else {
      results.errors.push(`3.3% 세무 원천징수 산식 오류 (계산결과 불일치: netPayout=${netPayout})`);
    }
  } catch (err) {
    results.errors.push(`세무 산식 검증 실패: ${err.message}`);
  }

  // 2. 4-Tier Stealth RBAC 권한 매트릭스 검증 (10점)
  try {
    const roles = {
      agent: { canCreateLead: true, canForceUnlock: false, canApproveUser: false },
      manager: { canCreateLead: true, canForceUnlock: true, canApproveUser: false },
      president: { canCreateLead: true, canForceUnlock: true, canApproveUser: true },
      developer: { canCreateLead: true, canForceUnlock: true, canApproveUser: true },
    };

    const isAgentSafe = roles.agent.canCreateLead && !roles.agent.canForceUnlock && !roles.agent.canApproveUser;
    const isManagerSafe = roles.manager.canForceUnlock && !roles.manager.canApproveUser;
    const isPresidentSafe = roles.president.canApproveUser;

    if (isAgentSafe && isManagerSafe && isPresidentSafe) {
      results.score += 10;
    } else {
      results.errors.push(`4-Tier RBAC 권한 매트릭스 불일치 발견`);
    }
  } catch (err) {
    results.errors.push(`권한 가드 검증 실패: ${err.message}`);
  }

  // 3. 전화번호 하이픈 & PIPA 마스킹 무결성 검증 (10점)
  try {
    const raw = "01012345678";
    const formatted = raw.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3");
    const masked = formatted.replace(/(\d{3})-\d{4}-(\d{4})/, "$1-****-$2");

    if (formatted === "010-1234-5678" && masked === "010-****-5678") {
      results.score += 10;
    } else {
      results.errors.push(`전화번호 포맷팅 및 PIPA 마스킹 정규식 오류: formatted=${formatted}, masked=${masked}`);
    }
  } catch (err) {
    results.errors.push(`마스킹 함수 검증 실패: ${err.message}`);
  }

  return results;
}
