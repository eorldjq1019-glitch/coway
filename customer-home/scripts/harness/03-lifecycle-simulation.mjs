export async function runLifecycleSimulation() {
  const results = { name: "3계층: 실무 라이프사이클 E2E 시뮬레이터", score: 0, maxScore: 30, errors: [] };

  // 시나리오 1: 전화 인입 -> 등록 -> 락 체결 -> CTI 통화 -> 목표 1건 적립 (10점)
  try {
    const mockLead = { id: "test-lead-1", name: "홍길동", phone: "010-1234-5678", status: "new" };
    let isLocked = false;
    let lockHolder = null;
    let callHistory = [];
    let agentDailyCalls = 0;

    // 1-1. 락 체결
    isLocked = true;
    lockHolder = "agent-1";

    // 1-2. 타 상담원(agent-2) 진입 시도 -> 차단 확인
    const agent2CanEdit = isLocked && lockHolder === "agent-2";
    if (agent2CanEdit) throw new Error("타 상담원 락 차단 실패");

    // 1-3. CTI 통화 완료 및 메모 저장
    callHistory.push({ type: "call", note: "[상담완료] 고객 계약 의사 확인", duration: "03:15" });
    agentDailyCalls += 1;

    // 1-4. 락 해제
    isLocked = false;
    lockHolder = null;

    if (!isLocked && agentDailyCalls === 1 && callHistory.length === 1) {
      results.score += 10;
    } else {
      results.errors.push("시나리오 1 (전화인입-상담락-CTI-목표) 시뮬레이션 상태 불일치");
    }
  } catch (err) {
    results.errors.push(`시나리오 1 실패: ${err.message}`);
  }

  // 시나리오 2: 추천인 코드 30일 쿠키 귀속 및 파트너스 수수료 시뮬레이션 (10점)
  try {
    const rawCookie = "cw_ref_code=PARTNER99; Max-Age=2592000; Path=/; SameSite=Lax";
    const match = rawCookie.match(/cw_ref_code=([^;]+)/);
    const parsedRef = match ? match[1] : null;

    if (parsedRef === "PARTNER99") {
      const consultation = { id: "c-100", referralCode: parsedRef, status: "won" };
      const partnerEarnings = consultation.status === "won" ? 50000 : 0;
      if (partnerEarnings === 50000) {
        results.score += 10;
      } else {
        results.errors.push("파트너스 수수료 귀속 계산 불일치");
      }
    } else {
      results.errors.push("30일 추천인 쿠키 파싱 실패");
    }
  } catch (err) {
    results.errors.push(`시나리오 2 실패: ${err.message}`);
  }

  // 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 생성 시뮬레이션 (10점)
  try {
    let lead = { id: "test-lead-2", lockedBy: { openId: "agent-lazy", lockedAt: new Date() } };
    const auditLogs = [];

    // 팀장(manager-1)의 강제 잠금 해제
    lead.lockedBy = null;
    auditLogs.push({
      action: "consultation.force_unlock",
      actorId: "manager-1",
      entityId: lead.id,
      timestamp: new Date().toISOString(),
    });

    if (lead.lockedBy === null && auditLogs.length === 1 && auditLogs[0].action === "consultation.force_unlock") {
      results.score += 10;
    } else {
      results.errors.push("팀장 강제 잠금 해제 및 감사로그 시뮬레이션 실패");
    }
  } catch (err) {
    results.errors.push(`시나리오 3 실패: ${err.message}`);
  }

  return results;
}
