import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SEL = {
  common: {
    heading: "h1, h2, .admin-breadcrumb strong",
    breadcrumb: ".admin-breadcrumb strong",
    logoutButton: "button:has-text('로그아웃')",
    confirmOk: "[data-testid='confirm-action-ok']",
    pricingSaveConfirm: "[role='alertdialog'] button:has-text('저장하고 고객 견적에 반영')",
    unmaskReasonCall: "[role='alertdialog'] button:text-is('통화')",
  },
  "/admin": {
    heading: "h1",
    sessionsBtn: "button[title='내 세션 관리'], button:has-text('내 세션')",
    statusSelect: "select.agent-status-select",
    notifBtn: "button[aria-label='운영 알림 열기']",
    noteInput: ".admin-handover-input-group input",
    noteSubmitBtn: "button:has-text('메모 등록')",
    noteAckBtn: ".admin-handover-item button, button:has-text('확인')",
  },
  "/admin/approvals": {
    heading: "h1",
    nameEditBtn: "button[title='이름 수정'], button:has(svg.lucide-edit-2)",
    nameInput: ".admin-user-info input",
    nameSaveBtn: "button.btn-approve-primary",
    branchSelect: "select.admin-branch-select-input",
    branchApplyBtn: "button.admin-branch-apply-btn",
  },
  "/admin/branches": {
    heading: ".admin-breadcrumb strong, h2",
    nameInput: ".branch-manager-screen input[placeholder*='강남지점'], .branch-manager-screen input[placeholder*='이름'], input[name='name']",
    codeInput: ".branch-manager-screen input[placeholder*='BR_GN'], .branch-manager-screen input[placeholder*='코드'], input[name='code']",
    submitBtn: "button:has-text('조직 등록'), button:has-text('조직 추가'), button:has-text('등록')",
    deleteBtn: "button:has(svg.lucide-trash-2), button[title='삭제'], button:has-text('삭제')",
  },
  "/admin/tags": {
    heading: "h1",
    labelInput: ".admin-tags-create input[placeholder*='표시 이름']",
    slugInput: ".admin-tags-create input[placeholder*='고유 키']",
    createBtn: "button:has-text('태그 등록')",
    toggleBtn: ".admin-tag-row button",
    bulkTab: "button:has-text('제품에 일괄 적용')",
    dictionaryTab: "button:has-text('태그 사전')",
  },
  "/admin/operations": {
    heading: "h1",
    noteInput: ".admin-handover-input-group input",
    noteSubmitBtn: "button:has-text('메모 등록')",
    noteAckBtn: ".admin-handover-item button, button:has-text('확인')",
  },
  "/admin/growth": {
    heading: "h1",
    promoNameInput: ".growth-form input[placeholder*='우리집 케어']",
    promoSubmitBtn: "button:has-text('프로모션 생성')",
    compatTabBtn: "button:has-text('결합 추천 룰')",
    compatNameInput: ".growth-form input[placeholder*='주방 & 거실']",
    compatSubmitBtn: "button:has-text('결합 추천 룰 저장'), .growth-form button[type='submit']",
  },
  "/admin/customers": {
    heading: "h1",
    newLeadBtn: "button:has-text('+ 신규 고객 등록')",
    searchInput: "main input[type='search'], main input[type='text']",
    tableRows: "table tbody tr",
    saveFilterBtn: "button:has-text('필터 저장'), button[title*='필터 저장'], button:has-text('저장')",
    filterNameInput: "input[placeholder*='필터 이름'], input[name='filterName']",
    drawerAssigneeSelect: ".admin-drawer select",
    drawerAutoAssignBtn: "button:has-text('자동 배정')",
    drawerCloseBtn: ".admin-drawer button:has(svg.lucide-x)",
  },
  "/admin/pricing-rules": {
    heading: "h1",
    codeCodeInput: "input[placeholder*='코드']",
    codeLabelInput: "input[placeholder*='라벨'], input[placeholder*='설명']",
    codeCreateBtn: "button:has-text('추가')",
    codeDeleteBtn: "button:has(svg.lucide-trash-2)",
  },
  "/admin/partner-leads": {
    heading: "h1",
    leadRows: ".partner-lead-row, table tbody tr",
    statusSelect: "select.partner-status-select",
    noteInput: "textarea[placeholder*='메모']",
    noteSaveBtn: "button:has-text('메모 저장')",
    reviewApproveBtn: "button:has-text('승인')",
    flagResolveBtn: "button:has-text('해소'), button:has-text('플래그 해소')",
  },
  "/admin/partner-referrals": {
    heading: "h1",
    codeIssuerBtn: "button:has-text('추천인 코드 발급')",
    sellerCodeInput: "input[placeholder*='본사코드']",
    sellerCodeSaveBtn: "button:has-text('등록완료'), button:has-text('전산 등록 완료')",
  },
  "/admin/partner-messages": {
    heading: "h1",
    templateSaveBtn: "button:has-text('저장'), button:has-text('수정')",
    jobStatusBtn: "button:has-text('상태 변경'), button:has-text('재발송')",
  },
  "/admin/partner-analytics": {
    heading: "h1",
    notifMarkReadBtn: "button:has-text('읽음'), button:has(svg.lucide-check)",
  },
  "/admin/partner-settings": {
    heading: "h1",
    saveBtn: "button:has-text('설정 저장'), button:has-text('운영 설정을 저장')",
  },
  "/admin/partner-content": {
    heading: ".admin-breadcrumb strong, h2",
    titleInput: "input[name='title'], input[placeholder*='제목']",
    saveBtn: "button:has-text('콘텐츠 등록'), button:has-text('저장')",
  },
  "/admin/partner-campaigns": {
    heading: ".admin-breadcrumb strong, h2",
    nameInput: "input[placeholder*='캠페인명']",
    slugInput: "input[placeholder*='슬러그']",
    saveBtn: "button:has-text('캠페인 생성'), button:has-text('저장')",
  },
  "/admin/partner-frontend": {
    heading: ".admin-breadcrumb strong",
    slideHeadlineInput: "input[placeholder*='슬라이드 메인 헤드라인']",
    slideSaveBtn: "button:has-text('슬라이드 등록')",
    slideDeleteBtn: "button:has(svg.lucide-trash-2), button[style*='danger'], article button:has(svg)",
    careerTitleInput: "input[placeholder*='카드 메인 타이틀']",
    careerSaveBtn: "button:has-text('새 카드 추가'), button:has-text('수정 저장')",
    careerDeleteBtn: ".partner-card-list button:has(svg.lucide-trash-2), .partner-preview-item button:has(svg)",
  },
  "/admin/products": {
    heading: "h1",
    addProductBtn: "button:has-text('제품 추가'), button:has-text('새 제품 등록')",
    nameInput: "input[name='name'], input[placeholder*='제품명']",
    saveBtn: "button:has-text('제품 저장'), button:has-text('저장')",
    deleteBtn: "button:has(svg.lucide-trash-2)",
  },
  "/admin/scenes": {
    heading: ".admin-breadcrumb strong",
    saveAnchorBtn: "button:has-text('앵커 저장'), button:has-text('저장')",
    saveScaleBtn: "button:has-text('크기 배율 저장'), button:has-text('배율 저장')",
    categoryModalBtn: "button:has-text('카테고리 추가'), button:has(svg.lucide-plus)",
  },
  "/admin/system": {
    heading: "h1, .admin-breadcrumb strong",
    scaleSaveBtn: "button:has-text('임계치 설정 저장'), button:has-text('저장')",
  },
};

export function ensureAggregator(prefix) {
  const scenDir = path.resolve(__dirname, "scenarios");
  if (!fs.existsSync(scenDir)) return;
  const files = fs.readdirSync(scenDir)
    .filter((f) => f.startsWith(`${prefix}-`) && f.endsWith(".mjs"))
    .sort();
  if (files.length === 0) return;
  const aggPath = path.resolve(scenDir, `${prefix}.mjs`);
  const imports = files.map((f, i) => `import s${i} from "./${f}";`).join("\n");
  const spreads = files.map((_, i) => `...s${i}`).join(",\n  ");
  const content = `// auto-generated aggregator\n${imports}\n\nexport default [\n  ${spreads}\n];\n`;
  fs.writeFileSync(aggPath, content, "utf8");
}

export const ensureWriteSafeAggregator = () => ensureAggregator("write-safe");

ensureAggregator("write-safe");
ensureAggregator("destructive");
ensureAggregator("external");

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    if (!SEL.common || !SEL["/admin/customers"] || !SEL["/admin/growth"]) {
      console.error("❌ [selectors] selftest failed");
      process.exit(1);
    }
    console.log("✅ [selectors] selftest passed");
    process.exit(0);
  }
}
