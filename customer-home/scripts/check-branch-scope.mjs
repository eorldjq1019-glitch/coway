import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

/** 지점 스코프 미들웨어/필터를 거치지 않아도 되는 명시적 허용 목록 (사유 필수) */
export const ALLOWED_UNSCOPED = {
  // 홈 레이아웃 편집기 / 게시 / 롤백 (본사 전용)
  "homeLayout.editorState": "본사 전용(hqEditor) 홈 편집 초안/게시본",
  "homeLayout.saveDraft": "본사 전용(hqEditor) 홈 편집 초안 저장",
  "homeLayout.check": "본사 전용(hqEditor) 레이아웃 무결성 검사",
  "homeLayout.publish": "대표 전용(president) 전사 홈 게시본 발행",
  "homeLayout.rollback": "대표 전용(president) 전사 홈 버전 롤백",

  // 본인 정보 / 세션 / 출퇴근 본인 기록
  "admin.me": "로그인 본인 프로필", "admin.mySessions": "본인 활성 세션",
  "attendance.todayStatus": "본인 당일 출근 상태", "misc.me": "본인 계정 정보",
  "admin.listUsers": "branchId 필터 적용 및 대표 전사 승인 센터",

  // 전사 카탈로그 / 쇼룸 마스터 데이터 (지점 구분 없음)
  "products.published": "공개 제품 카탈로그 마스터", "products.adminList": "관리자용 제품 마스터 목록",
  "products.validateReferralCode": "추천인 코드 유효성 검증", "products.sceneOrders": "쇼룸 씬별 제품 배치 순서",
  "products.variantDetail": "제품 옵션 상세 마스터", "sceneAnchors.list": "3D 쇼룸 앵커 마스터",
  "adminAssets.list": "쇼룸 미디어 에셋 목록", "storeAdmin.categoryList": "전사 카테고리 마스터",
  "storeAdmin.bannerList": "전사 배너 마스터", "storeAdmin.reviewList": "전사 리뷰 마스터",
  "store.categories": "공개 메뉴 카탈로그", "store.banners": "공개 배너 마스터",
  "store.reviews": "공개 리뷰 마스터", "store.product": "공개 제품 상세 마스터",

  // 전사 시스템 설정 / 헬스체크 / 약관
  "systemConfigs.health": "인프라 헬스체크", "systemConfigs.public": "프론트엔드 공통 설정",
  "settlementPolicy.state": "전사 정산 정책, 지점 무관",
  "settlementPolicy.history": "전사 정산 정책, 지점 무관",
  "systemConfigs.intakeSchema": "상담 신청 폼 스키마", "systemConfigs.portalIntakeSchema": "포털 접수 양식 스키마",
  "systemConfigs.list": "전사 환경설정 목록", "systemConfigs.listAgentSafe": "상담원 공통 비민감 설정",
  "systemConfigs.getScaleThresholds": "전사 확장 임계치 설정", "featureFlags.publicFlags": "공개 기능 플래그",
  "featureFlags.listAll": "개발자 전용 기능 플래그", "llmOps.getUsageSummary": "개발자 LLM 사용량 통계",
  "llmOps.getApiKeysStatus": "개발자 LLM 키 상태", "leadJunk.remove": "개발자 전 지점 정리 mutation",
  "partnerWithdraw.withdraw": "대표 이상 전 지점 탈퇴", "legal.get": "약관/법률 문서 단건 조회",
  "legal.listVersions": "약관 버전 히스토리", "marketingConsents.list": "마케팅 동의 보관 기록",

  // 고객 포털 / 토큰 단건 조회 / 가격 정책
  "consultationPortal.get": "암호화 capability 토큰 단건", "consultationPortal.getReissueStatus": "assertLeadAccessById 상담 단위 확인",
  "portalMessages.list": "포털 토큰 상담 메시지", "portalMessages.listByConsultationId": "canAccessLead 상담 단위 확인",
  "sharePlan.resolve": "공유 견적서 토큰 단건", "sharePlan.getVotes": "공유 견적 투표 현황 토큰 단건",
  "growthRules.public": "공개 프로모션 안내·결합 추천 마스터", "pricingRules.get": "공개 렌탈 가격 정책 마스터",
  "pricingRules.validateSpecialCode": "프로모션 코드 단건 검증",

  // 단건 상담 권한 검증 / 전사 마스터 (A/B 분류 사유 명시)
  "smsSend.preview": "assertLeadAccessById 지점·담당 권한 확인", "smsSend.templates": "서버 고정 문자 템플릿 마스터",
  "adminOps.leadDetail": "assertLeadAccessById 지점·담당 권한 확인", "reward.getForLead": "assertLeadAccessById 상담 단위 지점 검사",
  "adminOps.findByPhone": "canAccessLead 접근 불가 손님 존재 여부만 반환", "adminOps.promotionRules": "전사 프로모션 정책 마스터",
  "adminOps.adminCompatibilityRules": "제품 호환성 마스터", "adminOps.organizationUnits": "조직/지점 디렉터리 마스터",
  "adminOps.scheduledPublications": "본인 예약 게시 목록", "adminOps.tags": "카탈로그 태그 마스터",
  "adminOpsMetrics.getLiveMetrics": "resolveBranchScope 지점 필터 적용", "adminQuotes.list": "canAccessLead 상담 단위 권한 확인",
  "adminQuotes.getLatest": "공개 토큰 견적 단건", "adminQuotes.getLatestByConsultationId": "canAccessLead 상담 단위 권한 확인",
  "appointments.list": "resolveBranchScope 지점 필터 적용", "appointments.getUpcomingAlerts": "resolveBranchScope 지점 필터 적용",
  "appointments.getLatestEstimate": "공개 토큰 견적 단건", "appointments.getLatestEstimateByConsultationId": "assertLeadAccessById 상담 권한 확인",
  "appointments.getSatisfaction": "공개 토큰 만족도 단건", "appointments.getSatisfactionByConsultationId": "assertLeadAccessById 상담 권한 확인",
  "crmActivities.list": "assertLeadAccessById 상담 권한 확인", "intake.getPacket": "공개 토큰 접수 패킷 단건",
  "intake.getPacketByConsultationId": "assertLeadAccessById 상담 권한 확인", "intake.getSensitiveRetentionDays": "전사 개인정보 보관기간 정책",
  "leadSearch.listFilters": "로그인 본인 저장 필터", "leadSearch.systemStatus": "개발자 백업·동기화 상태",
  "leadTimeline.getTimeline": "assertLeadAccess 상담 권한 확인", "operations.list": "개발자 시스템 스케일 알림",
  "partnerAdmin.leads": "branchScopedProcedure 지점 격리 강제", "partnerAdmin.leadDetail": "branchScopedProcedure 지점 격리 강제",
  "partnerAdmin.referralPerformance": "branchScopedProcedure 지점 격리 강제", "partnerAdmin.templates": "전사 메시지 템플릿 마스터",
  "partnerAdmin.notifications": "직급별 공통 앱 공지", "partnerAdmin.content": "전사 공개 CMS 마스터",
  "partnerAdmin.campaigns": "전사 공개 캠페인 CMS 마스터", "partnerAdmin.getCampaign": "공개 캠페인 단건 조회",
  "partnerCampaign.list": "resolveBranchScope 지점 필터 적용", "partnerCampaign.conversions": "캠페인+이벤트 지점 이중검사",
  "partnerPortal.myReferralCode": "본인 추천 코드·링크", "partnerPortal.inbox": "공개 토큰 파트너 알림함",
  "partnerPortal.docs": "공개 토큰 파트너 문서", "partnerPortal.getBankAccount": "공개 토큰 마스킹 계좌",
  "partnerPortal.reviewStatus": "공개 토큰 심사 진행 상황(메모 제외)",
  "partnerReview.getReview": "assertPartnerBranchAccess 지점 권한 검사", "partnerReview.complianceFlags": "branchId 쿼리 필터 적용",
  "partnerSettlement.listForMonth": "resolveBranchScope 지점 필터 적용", "partnerSettlement.getMonthly": "전사 월 정산 문서(지점 차단)",
  "partnerSettlement.tiers": "전사 수수료 구간 정책", "partnerSettlement.commissionTable": "전사 수수료표 마스터",
};

function getExistingProcedures(baseDir) {
  const routersDir = path.join(baseDir, "server", "routers");
  const proceduresDir = path.join(baseDir, "server", "procedures");
  const existing = new Set();
  if (fs.existsSync(routersDir)) {
    for (const f of fs.readdirSync(routersDir).filter((x) => x.endsWith(".ts") && !x.includes(".test."))) {
      const prefix = f.replace(/Router\.ts$/, "").replace(/\.ts$/, "");
      const content = fs.readFileSync(path.join(routersDir, f), "utf-8");
      const re = /(\b\w+)\s*:\s*([a-zA-Z0-9_]+Procedure)\b/g;
      let m;
      while ((m = re.exec(content)) !== null) existing.add(`${prefix}.${m[1]}`);
    }
  }
  if (fs.existsSync(proceduresDir)) {
    for (const f of fs.readdirSync(proceduresDir).filter((x) => x.endsWith(".ts") && !x.includes(".test."))) {
      const content = fs.readFileSync(path.join(proceduresDir, f), "utf-8");
      const re = /(\b\w+)\s*:\s*([a-zA-Z0-9_]+Procedure)\b/g;
      let m;
      while ((m = re.exec(content)) !== null) {
        existing.add(`adminOps.${m[1]}`);
        existing.add(`systemConfigs.${m[1]}`);
      }
    }
  }
  return existing;
}

/** 라우터 파일들을 분석하여 지점 스코프 미들웨어 또는 필터가 누락된 조회 프로시저를 검출한다. */
export function checkBranchScope(baseDir = defaultBaseDir) {
  const routersDir = path.join(baseDir, "server", "routers");
  if (!fs.existsSync(routersDir)) return [`[BRANCH_SCOPE_ERROR] 라우터 디렉토리 없음: ${routersDir}`];

  const routerFiles = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts") && !f.includes(".test."));
  const violations = [];
  const existingProcs = getExistingProcedures(baseDir);

  if (path.resolve(baseDir) === defaultBaseDir) {
    for (const key of Object.keys(ALLOWED_UNSCOPED)) {
      if (!existingProcs.has(key)) {
        violations.push(`[STALE_UNSCOPED_KEY] ${key}: 존재하지 않는 프로시저가 ALLOWED_UNSCOPED에 등록되어 있음`);
      }
    }
  }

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
        body.includes("assertLeadAccessById") ||
        body.includes("assertOperationEntityAccess") ||
        body.includes("assertPartnerBranchAccess") ||
        body.includes("canAccessLead") ||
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
