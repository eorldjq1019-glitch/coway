import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

/** 지점 스코프 미들웨어/필터를 거치지 않아도 되는 명시적 허용 목록 (사유 필수) */
export const ALLOWED_UNSCOPED = {
  // 홈 레이아웃 편집기 / 게시 / 롤백 (본사 전용)
  "homeLayout.editorState": "본사 전용(hqEditorProcedure·presidentProcedure) — 지점 범위 대상 아님",
  "homeLayout.saveDraft": "본사 전용(hqEditorProcedure·presidentProcedure) — 지점 범위 대상 아님",
  "homeLayout.check": "본사 전용(hqEditorProcedure·presidentProcedure) — 지점 범위 대상 아님",
  "homeLayout.publish": "본사 전용(hqEditorProcedure·presidentProcedure) — 지점 범위 대상 아님",
  "homeLayout.rollback": "본사 전용(hqEditorProcedure·presidentProcedure) — 지점 범위 대상 아님",

  // 본인 정보 / 세션 / 출퇴근 본인 기록
  "admin.me": "로그인 사용자 본인 프로필 조회",
  "admin.mySessions": "로그인 사용자 본인의 활성 세션 목록",
  "attendance.todayStatus": "로그인 상담원 본인의 당일 출근 상태 조회",
  "misc.me": "공개/인증 본인 계정 정보 조회",
  "admin.listUsers": "사장님(president) 및 최고관리자 전사 직원 승인 센터",

  // 전사 카탈로그 / 쇼룸 마스터 데이터 (지점 구분 없음)
  "products.published": "공개 제품 카탈로그 마스터 데이터",
  "products.adminList": "관리자용 제품 카탈로그 마스터 목록",
  "products.validateReferralCode": "추천인 코드 유효성 단건 검증",
  "products.sceneOrders": "쇼룸 씬별 제품 배치 순서 마스터",
  "products.variantDetail": "제품 옵션 상세 단건 조회",
  "sceneAnchors.list": "3D 쇼룸 앵커 공통 배치 마스터",
  "adminAssets.list": "쇼룸 미디어 에셋 공통 목록",
  "storeAdmin.categoryList": "전사 고객 사이트 설정 — 지점 무관",
  "storeAdmin.bannerList": "전사 고객 사이트 설정 — 지점 무관",
  "storeAdmin.reviewList": "전사 고객 사이트 설정 — 지점 무관",
  "store.categories": "공개 메뉴 카탈로그 마스터 데이터 — 지점 무관",
  "store.banners": "공개 배너 마스터 데이터 — 지점 무관",
  "store.reviews": "공개 리뷰 마스터 데이터 — 지점 무관",
  "store.product": "공개 제품 상세 마스터 데이터 — 지점 무관",

  // 전사 시스템 설정 / 헬스체크 / 약관
  "systemConfigs.health": "인프라 및 서비스 헬스체크",
  "systemConfigs.public": "프론트엔드 공통 설정 마스터",
  "systemConfigs.intakeSchema": "상담 신청 폼 스키마 정의",
  "systemConfigs.portalIntakeSchema": "손님 포털 접수 양식(주민번호 토글 반영본) — intakeSchema 와 같은 공개 범위",
  "systemConfigs.list": "전사 시스템 환경설정 목록",
  "systemConfigs.listAgentSafe": "상담원 CTI 위젯 전용 세일즈카피 등 전사 공통 비민감 설정(지점 구분 없음)",
  "systemConfigs.getScaleThresholds": "전사 확장 임계치 설정 조회(지점 구분 없음)",
  "systemConfig.getScaleThresholds": "서버 스케일링 임계값 설정",
  "systemConfig.get": "서버 모니터링 설정",
  "featureFlags.publicFlags": "공개 기능 플래그",
  "featureFlags.listAll": "개발자 전용 전체 기능 플래그 목록",
  "llmOps.getUsageSummary": "개발자 전용 LLM API 사용량 통계",
  "llmOps.getApiKeysStatus": "개발자 전용 LLM API 키 상태",
  "leadJunk.remove": "개발자 전용 — 전 지점 정리",
  "partnerWithdraw.withdraw": "대표 이상 전용 — 전 지점",
  "legal.get": "약관/법률 문서 단건 조회",
  "legal.listVersions": "약관 버전 히스토리",
  "marketingConsents.list": "마케팅 동의 법정 보관 기록",

  // 고객 포털 / 토큰 단건 조회 / 가격 정책
  "consultationPortal.get": "암호화 토큰 기반 단건 조회",
  "consultationPortal.getReissueStatus": "토큰 재발급 상태 단건 조회",
  "portalMessages.list": "고객 포털 메시지 토큰 조회",
  "portalMessages.listByConsultationId": "상담 ID 기준 포털 메시지 조회",
  "sharePlan.resolve": "공유 견적서 토큰 단건 조회",
  "sharePlan.getVotes": "공유 견적 투표 현황 단건 조회",
  "growthRules.public": "공개 프로모션 안내·결합 추천(이름·문구·제품 ID만, 지점·개인정보 무관)",
  "pricingRules.get": "공개 렌탈 가격 정책 마스터",
  "pricingRules.validateSpecialCode": "프로모션 코드 단건 검증",
  "pricingRules.specialCodeStats": "프로모션 코드 전사 통계",

  // D2 owns 범위 외 라우터 (레거시 baseline: CL-D3 이후 단계적 이관)
  "smsSend.preview": "손님 1명 문자 미리보기 — assertLeadAccessById 로 지점·담당 권한 확인",
  "smsSend.templates": "서버 고정 문자 템플릿 목록(손님 데이터 없음)",
  "adminOps.leadDetail": "손님 1명 상세 — assertLeadAccessById 로 지점·담당 권한 확인 후 반환",
  "reward.getForLead": "assertLeadAccessById 로 상담 단위 지점 검사",
  "adminOps.findByPhone": "중복 손님 확인 — canAccessLead 로 걸러 접근 불가 손님은 존재 여부만",
  "adminOps.consultationActivities": "D2 레거시 단건", "adminOps.customerNotificationJobs": "D2 레거시 단건",
  "adminOps.installationAssessments": "D2 레거시", "adminOps.consultationQuotes": "D2 레거시",
  "adminOps.privacyRequests": "D2 레거시", "adminOps.promotionRules": "D2 레거시 마스터",
  "adminOps.compatibilityRules": "D2 레거시", "adminOps.adminCompatibilityRules": "D2 레거시",
  "adminOps.conversionExperiments": "D2 레거시", "adminOps.conversionFunnel": "D2 레거시",
  "adminOps.qualityReviews": "D2 레거시", "adminOps.organizationUnits": "D2 레거시 마스터",
  "adminOps.businessAccounts": "D2 레거시", "adminOps.contractHandoffs": "D2 레거시",
  "adminOps.integrationSyncJobs": "D2 레거시", "adminOps.operationalIncidents": "D2 레거시",
  "adminOps.recoveryDrills": "D2 레거시", "adminOps.sceneOrders": "D2 레거시",
  "adminOps.scheduledPublications": "D2 레거시", "adminOps.scheduledRuns": "D2 레거시",
  "adminOps.tagUsage": "D2 레거시", "adminOps.publicationVersions": "D2 레거시",
  "adminOps.notifications": "D2 레거시", "adminOps.operationNotes": "D2 레거시",
  "adminOps.tags": "D2 레거시", "adminOpsMetrics.getLiveMetrics": "D2 레거시",
  "adminQuotes.list": "D2 레거시", "adminQuotes.getLatest": "D2 레거시 단건",
  "adminQuotes.getLatestByConsultationId": "D2 레거시 단건", "analytics.summary": "D2 레거시",
  "appointments.list": "D2 레거시", "appointments.getUpcomingAlerts": "D2 레거시",
  "appointments.getLatestEstimate": "D2 레거시 단건", "appointments.getLatestEstimateByConsultationId": "D2 레거시 단건",
  "appointments.getSatisfaction": "D2 레거시 단건", "appointments.getSatisfactionByConsultationId": "D2 레거시 단건",
  "crmActivities.list": "D2 레거시", "intake.getPacket": "D2 레거시 단건",
  "intake.getPacketByConsultationId": "D2 레거시 단건", "intake.getSensitiveRetentionDays": "D2 레거시",
  "leadSearch.listFilters": "D2 레거시", "leadSearch.systemStatus": "D2 레거시",
  "leadTimeline.getTimeline": "D2 레거시", "misc.markerStats": "D2 레거시", "operations.list": "D2 레거시",
  "partnerAdmin.leads": "D2 파트너스", "partnerAdmin.staffUsers": "D2 파트너스",
  "partnerAdmin.leadDetail": "D2 파트너스", "partnerAdmin.referralCodes": "D2 파트너스",
  "partnerAdmin.referralPerformance": "D2 파트너스", "partnerAdmin.templates": "D2 파트너스",
  "partnerAdmin.messageQueue": "D2 파트너스", "partnerAdmin.analytics": "D2 파트너스",
  "partnerAdmin.advancedAnalytics": "D2 파트너스", "partnerAdmin.notifications": "D2 파트너스",
  "partnerAdmin.content": "D2 파트너스", "partnerAdmin.campaigns": "D2 파트너스",
  "partnerAdmin.getCampaign": "D2 파트너스", "partnerAdmin.settlementSummary": "D2 파트너스",
  "partnerCampaign.list": "D2 파트너스", "partnerCampaign.conversions": "D2 파트너스",
  "partnerCampaign.leaderboard": "D2 파트너스", "partnerPortal.myReferralCode": "D2 파트너스",
  "partnerPortal.inbox": "D2 파트너스", "partnerPortal.docs": "D2 파트너스",
  "partnerPortal.getBankAccount": "D2 파트너스", "partnerReview.getReview": "D2 파트너스",
  "partnerReview.complianceFlags": "D2 파트너스", "partnerSettlement.listForMonth": "D2 파트너스",
  "partnerSettlement.getMonthly": "D2 파트너스", "partnerSettlement.listDisputes": "D2 파트너스",
  "partnerSettlement.tiers": "D2 파트너스", "partnerSettlement.commissionTable": "D2 파트너스",
  "partnerSettlement.listHq": "D2 파트너스",
  "rewardSettlement.listAdjustments": "전사 차감 후보 — 대표·팀장 검토용, 개인정보 없음",
};

/** 라우터 파일들을 분석하여 지점 스코프 미들웨어 또는 필터가 누락된 조회 프로시저를 검출한다. */
export function checkBranchScope(baseDir = defaultBaseDir) {
  const routersDir = path.join(baseDir, "server", "routers");
  if (!fs.existsSync(routersDir)) return [`[BRANCH_SCOPE_ERROR] 라우터 디렉토리 없음: ${routersDir}`];

  const routerFiles = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts"));
  const violations = [];

  for (const file of routerFiles) {
    const routerPrefix = file.replace(/Router\.ts$/, "").replace(/\.ts$/, "");
    const content = fs.readFileSync(path.join(routersDir, file), "utf-8");
    const procRegex = /(\b\w+)\s*:\s*([a-zA-Z0-9_]+Procedure)\b([\s\S]*?)(?=(?:\n\s*\b\w+\s*:\s*[a-zA-Z0-9_]+Procedure\b|\n\}\);))/g;
    let match;

    while ((match = procRegex.exec(content)) !== null) {
      const procName = match[1];
      const procType = match[2];
      const body = match[3];
      if (!body.includes(".query(")) continue;

      const fullKey = `${routerPrefix}.${procName}`;
      if (procType === "branchScopedProcedure") continue;
      if (procType === "presidentProcedure" || procType === "superAdminProcedure" || procType === "developerProcedure") continue;

      const hasScopeLogic =
        body.includes("branchScope") ||
        body.includes("enforcedBranchId") ||
        body.includes("resolveBranchScope") ||
        body.includes("callerBranch") ||
        body.includes("branchId");
      if (hasScopeLogic || ALLOWED_UNSCOPED[fullKey]) continue;

      violations.push(`[UNSCOPED_PROCEDURE] ${file} -> ${fullKey} (${procType}): 지점 스코프 미적용 및 허용목록 미등록`);
    }
  }
  return violations;
}

export async function checkBranchScopeGate(baseDir = defaultBaseDir) {
  const violations = checkBranchScope(baseDir);
  if (violations.length === 0) {
    return { name: "지점 격리 스코프 검증 (check-branch-scope)", pass: true };
  }
  return {
    name: "지점 격리 스코프 검증 (check-branch-scope)",
    pass: false,
    error: `허용되지 않은 미스코프 조회 프로시저 ${violations.length}건 발견:\n` + violations.join("\n"),
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-branch-scope.mjs")) {
  const violations = checkBranchScope();
  if (violations.length === 0) {
    console.log("✅ [check-branch-scope] PASS: 모든 관리자 조회 프로시저 지점 격리 스코프 검증 통과 (0 violations)");
    process.exit(0);
  } else {
    console.error(`❌ [check-branch-scope] FAIL: ${violations.length}건의 미스코프 프로시저 발견:`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
}
