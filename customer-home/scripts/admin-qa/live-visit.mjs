export const QA_ROLE_LABELS = {
  agent: "상담원",
  manager: "팀장",
  branch_manager: "지점장",
  developer: "개발자",
  president: "사장님",
};

export const FEATURE_OFF_TEXT = "지금은 꺼져 있는 기능입니다";

export function collectVisitDataInBrowser() {
  const doc = document;
  const bodyText = (doc.body && doc.body.innerText) || "";
  const shell = Boolean(doc.querySelector(".admin-shell"));
  const loginScreen =
    bodyText.includes("관리자 로그인") ||
    bodyText.includes("관리자 공간으로 들어가기");

  const sidebarEl = doc.querySelector(".admin-shell-sidebar") || doc.querySelector(".admin-shell");
  const sidebarText = (sidebarEl && sidebarEl.innerText) || "";
  const match = sidebarText.match(/우리집\s*운영센터\s*\(([^)]+)\)/) || sidebarText.match(/\(([^)]+)\)/);
  const roleLabel = match ? match[1].trim() : "";

  const darkApplied = Boolean(
    (doc.documentElement && doc.documentElement.classList.contains("admin-dark")) ||
    (doc.querySelector && doc.querySelector("html.admin-dark"))
  );

  const featureOff = bodyText.includes("지금은 꺼져 있는 기능입니다");
  return { shell, loginScreen, roleLabel, darkApplied, featureOff };
}

export function evaluateVisitViolations(visit) {
  const { role, theme, route, shell, loginScreen, roleLabel, darkApplied, featureOff } = visit;
  const violations = [];
  const expectedLabel = QA_ROLE_LABELS[role];

  if (loginScreen || (!featureOff && (!shell || (expectedLabel && roleLabel !== expectedLabel)))) {
    const reasons = [];
    if (loginScreen) reasons.push("로그인 화면 문구 감지");
    if (!shell) reasons.push(".admin-shell 미존재");
    if (expectedLabel && roleLabel !== expectedLabel) {
      reasons.push(`역할 라벨 불일치 (기대: ${expectedLabel}, 실제: ${roleLabel || "없음"})`);
    }
    violations.push({
      role,
      theme,
      route,
      kind: "auth_failed",
      detail: reasons.join(", "),
    });
  }

  if (theme === "dark" && !darkApplied && !featureOff) {
    violations.push({
      role,
      theme,
      route,
      kind: "theme_not_applied",
      detail: "다크 테마 미적용 (html.admin-dark 부재)",
    });
  }

  return violations;
}
