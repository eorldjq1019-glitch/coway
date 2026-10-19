import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isTimeOnly,
  isSuspiciousEnglish,
  summarizeUxSweep,
  rectsOverlap,
  visibleRect,
  isRealOverlap,
  sameLayer,
  EXTRA,
  toMeasureRecord,
} from "./ux-sweep.mjs";
import { judgeGate, createValidMockFacts } from "../check-admin-qa.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expectedPath = path.resolve(__dirname, "../../_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));

describe("ux-sweep pure logic", () => {
  describe("isTimeOnly (날짜 없는 시각 정규식)", () => {
    it('"오후 6:34" 걸림', () => {
      expect(isTimeOnly("오후 6:34")).toBe(true);
    });

    it('"오전 09:15" 걸림', () => {
      expect(isTimeOnly("오전 09:15")).toBe(true);
    });

    it('"18:34" 걸림', () => {
      expect(isTimeOnly("18:34")).toBe(true);
    });

    it('"오늘 18:34" 안 걸림', () => {
      expect(isTimeOnly("오늘 18:34")).toBe(false);
    });

    it('"10월 9일 11:52" 안 걸림', () => {
      expect(isTimeOnly("10월 9일 11:52")).toBe(false);
    });

    it('"어제 09:13" 안 걸림', () => {
      expect(isTimeOnly("어제 09:13")).toBe(false);
    });
  });

  describe("isSuspiciousEnglish (영어 문구 및 예외 접두)", () => {
    it('"INSUFFICIENT PERMISSIONS" 걸림', () => {
      expect(isSuspiciousEnglish("INSUFFICIENT PERMISSIONS")).toBe(true);
    });

    it('"System error occurred" 걸림', () => {
      expect(isSuspiciousEnglish("System error occurred")).toBe(true);
    });

    it('"CSV 다운로드" 안 걸림', () => {
      expect(isSuspiciousEnglish("CSV 다운로드")).toBe(false);
    });

    it('"Coway rental service" 안 걸림 (Coway 접두)', () => {
      expect(isSuspiciousEnglish("Coway rental service")).toBe(false);
    });

    it('"COWAY master portal" 안 걸림 (COWAY 접두)', () => {
      expect(isSuspiciousEnglish("COWAY master portal")).toBe(false);
    });

    it('"API key not found" 안 걸림 (API 접두)', () => {
      expect(isSuspiciousEnglish("API key not found")).toBe(false);
    });

    it('"짧은 English" 안 걸림 (11자 미만 영어)', () => {
      expect(isSuspiciousEnglish("Save")).toBe(false);
    });
  });

  describe("summarizeUxSweep (결과 집계 함수)", () => {
    it("0건 정상 결과 집계", () => {
      const mockRaw = {
        "pc:light:/": { contrast: 0, low: [], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
        "pc:dark:/": { contrast: 0, low: [], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
      };
      const res = summarizeUxSweep(mockRaw);
      expect(res.total).toBe(2);
      expect(res.contrast).toBe(0);
      expect(res.clip).toBe(0);
      expect(res.consoleErrors).toBe(0);
      expect(res.timeOnly).toBe(0);
      expect(res.english).toBe(0);
      expect(res.navFail).toBe(0);
      expect(res.items).toHaveLength(0);
    });

    it("이슈 발생 항목 집계", () => {
      const mockRaw = {
        "pc:dark:/products": {
          contrast: 2,
          low: [{ ratio: 2.5, t: "제목" }],
          clip: ["div.clipped right=1350"],
          timeOnly: ["오후 6:34"],
          eng: ["INSUFFICIENT PERMISSIONS"],
          consoleErrors: ["TypeError: cannot read property"],
        },
        "m375:light:/fail": {
          error: "이동 실패",
        },
      };
      const res = summarizeUxSweep(mockRaw);
      expect(res.total).toBe(2);
      expect(res.contrast).toBe(2);
      expect(res.clip).toBe(1);
      expect(res.timeOnly).toBe(1);
      expect(res.english).toBe(1);
      expect(res.consoleErrors).toBe(1);
      expect(res.navFail).toBe(1);
      expect(res.items).toHaveLength(2);
      expect(res.items[0].key).toBe("pc:dark:/products");
      expect(res.items[1].key).toBe("m375:light:/fail");
    });
  });

  describe("EXTRA browser script - data-user-content exception", () => {
    it("data-user-content 안의 영어는 제외, 밖은 걸림", () => {
      // Simulate DOM matching EXTRA logic
      const simulateExtraScan = (elements) => {
        const eng = [];
        for (const el of elements) {
          const isUserContent = Boolean(el.closest && el.closest("[data-user-content]"));
          const own = el.textContent.trim();
          if (!isUserContent && /^[A-Za-z][A-Za-z ,.'!?-]{11,}$/.test(own) && !/^(Coway|COWAY|LIVE|SMS|LMS|API|ICS|CSV|PDF|URL|OTP|ID)/.test(own)) {
            eng.push(own.slice(0, 40));
          }
        }
        return eng;
      };

      const userContentParent = { closest: (sel) => sel === "[data-user-content]" };
      const normalParent = { closest: () => null };

      const elInside = { textContent: "qa-bulk-tag-test", closest: userContentParent.closest };
      const elOutside = { textContent: "untranslated English content", closest: normalParent.closest };

      const result = simulateExtraScan([elInside, elOutside]);
      expect(result).not.toContain("qa-bulk-tag-test");
      expect(result).toContain("untranslated English content");
      expect(EXTRA).toContain("data-user-content");
    });
  });

  describe("FX-UXG2 - overlap detection & judgeGate integration", () => {
    it("① EXTRA 문자열에 overlap 과 조작 요소 선택자가 있음", () => {
      expect(EXTRA).toContain("overlap");
      expect(EXTRA).toContain("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]");
      expect(EXTRA).toContain('s.position === "fixed"');
      expect(EXTRA).toContain("[role=dialog], [data-radix-popper-content-wrapper]");
    });

    it("② judgeGate 에 ux.overlap=2 → 실패·문구에 '겹침 2'", () => {
      const facts = createValidMockFacts(expected);
      facts.ux.overlap = 2;
      facts.ux.items = [{ key: "pc:light:/admin/customers", overlap: ["button.btn『84개월』×button.btn『방문관리』"] }];
      const res = judgeGate(facts, Date.now(), expected);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("겹침 2"))).toBe(true);
    });

    it("③ ux.overlap 없음 → 실패·문구에 '겹침 측정 없음'", () => {
      const facts = createValidMockFacts(expected);
      delete facts.ux.overlap;
      const res = judgeGate(facts, Date.now(), expected);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("겹침 측정 없음"))).toBe(true);
    });

    it("④ 모든 항목 0·overlap 0·total 186 → 통과", () => {
      const facts = createValidMockFacts(expected);
      expect(facts.ux.overlap).toBe(0);
      const res = judgeGate(facts, Date.now(), expected);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("⑤ rectsOverlap 순수 함수 경계값 단언 (3px=겹침 아님, 4px=겹침, 붙어 있음=아님)", () => {
      const base = { left: 0, top: 0, right: 100, bottom: 100 };

      // 붙어 있음 (경계 접촉, 교차 0px) -> 아님
      const adjacent = { left: 100, top: 0, right: 200, bottom: 100 };
      expect(rectsOverlap(base, adjacent, 3)).toBe(false);

      // 교차 너비 3px, 교차 높이 10px -> min=3 초과가 아니므로 겹침 아님 (교차 3px = false)
      const overlap3px = { left: 97, top: 0, right: 150, bottom: 100 };
      expect(rectsOverlap(base, overlap3px, 3)).toBe(false);

      // 교차 너비 4px, 교차 높이 10px -> min=3 초과 (4 > 3 && 100 > 3) -> 겹침 (교차 4px = true)
      const overlap4px = { left: 96, top: 0, right: 150, bottom: 100 };
      expect(rectsOverlap(base, overlap4px, 3)).toBe(true);
    });
  });

  describe("FX-UXG4 칸반 카드 드로어 열기 표식 검증", () => {
    it("ux-sweep.mjs 에 [data-lead-card] 가 있고 cursor: pointer 선택자가 없음, AdminKanbanCRM.tsx 에 data-lead-card 가 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      const kanbanCode = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/admin/AdminKanbanCRM.tsx"), "utf8");

      expect(sweepCode).toContain("[data-lead-card]");
      expect(sweepCode).not.toContain("cursor: pointer");
      expect(sweepCode).not.toContain("cursor*='pointer'");
      expect(kanbanCode).toContain("data-lead-card");
    });
  });

  describe("FX-UXG5 신규 고객 등록 창 Esc 닫기 및 점검 검증", () => {
    it("ux-sweep.mjs 에 admin-manual-lead-overlay 와 state: \"hidden\" 이 있고, AdminManualLeadModal.tsx 에 Escape 와 removeEventListener 가 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      const modalCode = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/admin/AdminManualLeadModal.tsx"), "utf8");

      expect(sweepCode).toContain("admin-manual-lead-overlay");
      expect(sweepCode).toContain('state: "hidden"');
      expect(modalCode).toContain("Escape");
      expect(modalCode).toContain("removeEventListener");
    });
  });

  describe("FX-UX11 summarizeUxSweep measuredKeys 검증", () => {
    it("summarizeUxSweep 결과에 문제 없는 키도 measuredKeys 에 들어감", () => {
      const mockRaw = {
        "pc:light:/clean": { contrast: 0, low: [], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
        "pc:dark:/has-issue": { contrast: 1, low: [{ ratio: 2.1, t: "제목" }], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
      };
      const res = summarizeUxSweep(mockRaw);
      expect(res.total).toBe(2);
      expect(res.items).toHaveLength(1);
      expect(res.items[0].key).toBe("pc:dark:/has-issue");
      expect(res.measuredKeys).toEqual(["pc:light:/clean", "pc:dark:/has-issue"]);
    });
  });

  describe("FX-UXG6 — 탭·팝업 대상 및 Esc 닫기 검증", () => {
    it("TAB_TARGETS 에 13화면 경로가 모두 있고 각 2개 이상", async () => {
      const { TAB_TARGETS } = await import("./uxTabTargets.mjs");
      const expectedPaths = [
        "/admin/products",
        "/admin/store-site",
        "/admin/inbox",
        "/admin/customers",
        "/admin/marketing-consents",
        "/admin/growth",
        "/admin/partner-leads",
        "/admin/partner-hub",
        "/admin/partner-content",
        "/admin/partner-frontend",
        "/admin/pricing-rules",
        "/admin/legal",
        "/admin/system",
      ];
      expect(Object.keys(TAB_TARGETS)).toHaveLength(13);
      for (const p of expectedPaths) {
        expect(TAB_TARGETS[p]).toBeDefined();
        expect(TAB_TARGETS[p].length).toBeGreaterThanOrEqual(2);
      }
    });

    it("DIALOG_TARGETS 3개 정의 확인", async () => {
      const { DIALOG_TARGETS } = await import("./uxTabTargets.mjs");
      expect(DIALOG_TARGETS).toHaveLength(3);
      const keys = DIALOG_TARGETS.map((d) => d.key);
      expect(keys).toEqual(["알림창", "내세션", "새제품"]);
    });

    it("ux-sweep.mjs 에 pageerror 와 page.on(\"dialog\" 가 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      expect(sweepCode).toContain("pageerror");
      expect(sweepCode).toContain('page.on("dialog"');
    });

    it("세 컴포넌트 파일에 Escape 와 removeEventListener 가 있음", () => {
      const bellCode = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/admin/NotificationBell.tsx"), "utf8");
      const sessionsCode = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/admin/MySessionsPanel.tsx"), "utf8");
      const categoryCode = fs.readFileSync(path.resolve(__dirname, "../../client/src/components/admin/AdminSceneCategoryList.tsx"), "utf8");

      expect(bellCode).toContain("Escape");
      expect(bellCode).toContain("removeEventListener");

      expect(sessionsCode).toContain("Escape");
      expect(sessionsCode).toContain("removeEventListener");

      expect(categoryCode).toContain("Escape");
      expect(categoryCode).toContain("removeEventListener");
    });
  });

  describe("FX-UXG9 — 팝업 열기 전 초기화 및 여는 버튼 검증", () => {
    it("ux-sweep.mjs 에 '여는 버튼 없음' 문자열과 팝업 열기 전 goto 가 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      expect(sweepCode).toContain("여는 버튼 없음");
      expect(sweepCode).toMatch(/if\s*\(diag\.path\s*!==\s*"\*"\)\s*\{\s*try\s*\{\s*await\s+pg\.goto\(`\$\{base\}\$\{diag\.path\}`/);
    });
  });

  describe("FX-UXG10 — 인라인 폼 닫기 및 inline 분기 검증", () => {
    it("DIALOG_TARGETS 새제품 항목이 inline: true 임", async () => {
      const { DIALOG_TARGETS } = await import("./uxTabTargets.mjs");
      const prodTarget = DIALOG_TARGETS.find((d) => d.key === "새제품");
      expect(prodTarget).toBeDefined();
      expect(prodTarget.inline).toBe(true);
    });

    it("ux-sweep.mjs 에 diag.inline 분기가 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      expect(sweepCode).toContain("if (diag.inline)");
      expect(sweepCode).toMatch(/if\s*\(diag\.inline\)\s*\{\s*const targetUrl = diag\.path === "\*"/);
    });
  });

  describe("FX-UXG13 — 500 응답 URL 기록 및 스크롤 연출 카드 오탐 제외 검증", () => {
    it("EXTRA 문자열에 hero-scroll-card- 가 포함되어 있음", () => {
      expect(EXTRA).toContain("hero-scroll-card-");
    });

    it("세 점검 파일 모두 page.on('response' 와 status() >= 500 이 있음", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      const publicCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep-public.mjs"), "utf8");
      const rolesCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep-roles.mjs"), "utf8");

      for (const code of [sweepCode, publicCode, rolesCode]) {
        expect(code).toMatch(/(\.on\("response"|page\.on\("response"\))/);
        expect(code).toContain("status() >= 500");
      }
    });
  });

  describe("FX-UXG14 — 관리자·역할별 점검의 겹침 저장 검증", () => {
    it("extraResult 에 overlap 2개 → 레코드 overlap 길이 2", () => {
      const extra = {
        clip: [],
        timeOnly: [],
        eng: [],
        overlap: ["div.a『1』×div.b『2』", "div.c『3』×div.d『4』"],
      };
      const rec = toMeasureRecord({ n: 0, out: [] }, extra, []);
      expect(rec.overlap).toHaveLength(2);
      expect(rec.overlap).toEqual(["div.a『1』×div.b『2』", "div.c『3』×div.d『4』"]);
    });

    it("summarizeUxSweep 에 그 레코드를 넣으면 overlap 합계 2", () => {
      const extra = {
        clip: [],
        timeOnly: [],
        eng: [],
        overlap: ["div.a『1』×div.b『2』", "div.c『3』×div.d『4』"],
      };
      const rec = toMeasureRecord({ n: 0, out: [] }, extra, []);
      const summary = summarizeUxSweep({ "pc:light:/test": rec });
      expect(summary.overlap).toBe(2);
      expect(summary.items).toHaveLength(1);
      expect(summary.items[0].overlap).toEqual(["div.a『1』×div.b『2』", "div.c『3』×div.d『4』"]);
    });

    it("ux-sweep.mjs·ux-sweep-roles.mjs 두 파일 모두 toMeasureRecord( 를 호출한다는 정적 단언", () => {
      const sweepCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep.mjs"), "utf8");
      const rolesCode = fs.readFileSync(path.resolve(__dirname, "ux-sweep-roles.mjs"), "utf8");

      expect(sweepCode).toContain("toMeasureRecord(");
      expect(rolesCode).toContain("toMeasureRecord(");
    });
  });

  describe("FX-UXG15 — 겹침 측정에서 스크롤 잘림·덮인 층 착시 제거", () => {
    it("① 스크롤 착시: 상자 {0,0,200,100}, 줄 버튼 {150,120,180,140}(상자 아래로 잘림), 바깥 카테고리 추가 {0,110,200,140} → visibleRect(줄)=null, isRealOverlap=false", () => {
      const scrollBox = { left: 0, top: 0, right: 200, bottom: 100 };
      const rowBtn = { left: 150, top: 120, right: 180, bottom: 140 };
      const addBtn = { left: 0, top: 110, right: 200, bottom: 140 };

      const visRow = visibleRect(rowBtn, [scrollBox]);
      expect(visRow).toBeNull();

      const visAdd = visibleRect(addBtn, []);
      expect(visAdd).toEqual(addBtn);

      const overlap = isRealOverlap({ vis: visRow, hitSelfOrOther: true }, { vis: visAdd, hitSelfOrOther: true });
      expect(overlap).toBe(false);
    });

    it("② 덮인 층 착시: 테마 버튼 hitSelfOrOther=false, 서랍 닫기 버튼 hitSelfOrOther=true, 사각형이 20px 겹침 → false", () => {
      // 20px 겹침
      const visTheme = { left: 100, top: 0, right: 150, bottom: 50 };
      const visDrawerClose = { left: 130, top: 0, right: 180, bottom: 50 };

      const overlap = isRealOverlap(
        { vis: visTheme, hitSelfOrOther: false },
        { vis: visDrawerClose, hitSelfOrOther: true }
      );
      expect(overlap).toBe(false);
    });

    it("③ 진짜 겹침: 두 버튼 모두 잘림 없음·hitSelfOrOther=true, 20px 겹침 → true. hitSelfOrOther 가 둘 다 null(화면 밖) → true", () => {
      const visA = { left: 100, top: 0, right: 150, bottom: 50 };
      const visB = { left: 130, top: 0, right: 180, bottom: 50 };

      const overlapBothTrue = isRealOverlap(
        { vis: visA, hitSelfOrOther: true },
        { vis: visB, hitSelfOrOther: true }
      );
      expect(overlapBothTrue).toBe(true);

      const overlapBothNull = isRealOverlap(
        { vis: visA, hitSelfOrOther: null },
        { vis: visB, hitSelfOrOther: null }
      );
      expect(overlapBothNull).toBe(true);
    });

    it("④ 3px 이하 교집합 → false", () => {
      const visA = { left: 0, top: 0, right: 100, bottom: 100 };
      // 가로 교집합 3px, 세로 교집합 10px -> false
      const visB = { left: 97, top: 0, right: 150, bottom: 10 };
      expect(isRealOverlap({ vis: visA, hitSelfOrOther: true }, { vis: visB, hitSelfOrOther: true })).toBe(false);

      // 교집합 없음 (접촉 0px) -> false
      const visC = { left: 100, top: 0, right: 200, bottom: 100 };
      expect(isRealOverlap({ vis: visA, hitSelfOrOther: true }, { vis: visC, hitSelfOrOther: true })).toBe(false);
    });

    it("⑤ 정적 단언: EXTRA 문자열에 isRealOverlap 과 visibleRect 와 elementFromPoint 가 들어 있다", () => {
      expect(EXTRA).toContain("isRealOverlap");
      expect(EXTRA).toContain("visibleRect");
      expect(EXTRA).toContain("elementFromPoint");
    });
  });

  describe("FX-UXG16 — 겹침 비교를 같은 층끼리로", () => {
    it("① 다른 층: sameLayer({layerId:0},{layerId:1}) → false. 층 하나 null·하나 0 → false.", () => {
      expect(sameLayer({ layerId: 0 }, { layerId: 1 })).toBe(false);
      expect(sameLayer({ layerId: null }, { layerId: 0 })).toBe(false);
      expect(sameLayer({ layerId: 0 }, { layerId: null })).toBe(false);
    });

    it("② 같은 층: {layerId:2}×{layerId:2} → true, null×null → true.", () => {
      expect(sameLayer({ layerId: 2 }, { layerId: 2 })).toBe(true);
      expect(sameLayer({ layerId: null }, { layerId: null })).toBe(true);
      expect(sameLayer({}, {})).toBe(true);
    });

    it("③ 정적 단언: EXTRA 에 sameLayer 와 layerId 가 있고 a.isFloating !== b.isFloating 문자열은 없다.", () => {
      expect(EXTRA).toContain("sameLayer");
      expect(EXTRA).toContain("layerId");
      expect(EXTRA).not.toContain("a.isFloating !== b.isFloating");
    });
  });

  describe("QAF1 ux-session-guard", () => {
    it("① classifyPageState 3경우 (admin, login, unknown)", async () => {
      const { classifyPageState } = await import("./ux-session-guard.mjs");
      // 1. admin: shell 있음
      expect(classifyPageState({ hasShell: true, bodyText: "anything" })).toBe("admin");
      expect(classifyPageState({ hasShell: true, bodyText: "관리자 로그인" })).toBe("admin");

      // 2. login: shell 없음 + 로그인 문구
      expect(classifyPageState({ hasShell: false, bodyText: "관리자 로그인 화면" })).toBe("login");
      expect(classifyPageState({ hasShell: false, bodyText: "관리자 공간으로 들어가기 버튼" })).toBe("login");
      expect(classifyPageState({ hasShell: false, bodyText: "RENTAL OPERATIONS 포털" })).toBe("login");

      // 3. unknown: shell 없음 + 로그인 문구 없음
      expect(classifyPageState({ hasShell: false, bodyText: "로딩 중..." })).toBe("unknown");
      expect(classifyPageState({ hasShell: false, bodyText: "" })).toBe("unknown");
      expect(classifyPageState({})).toBe("unknown");
    });

    it("② login 상태에서 재로그인 1회 시도 후 여전히 login 이면 session_lost 기록 및 영어문구 0건", async () => {
      const { ensureAdminSession } = await import("./ux-session-guard.mjs");
      let loginCalls = 0;
      let gotoCalls = 0;
      const mockPage = {
        evaluate: async () => ({
          hasShell: false,
          bodyText: "RENTAL OPERATIONS 관리자 로그인",
        }),
        goto: async () => { gotoCalls++; },
        waitForTimeout: async () => {},
      };
      const mockLogin = async () => { loginCalls++; };

      const res = await ensureAdminSession({
        page: mockPage,
        base: "http://localhost:3002",
        login: mockLogin,
        targetUrl: "http://localhost:3002/admin/products",
        routePath: "/admin/products",
        theme: "light",
        viewport: "pc",
      });

      expect(loginCalls).toBe(1);
      expect(gotoCalls).toBe(1);
      expect(res.ok).toBe(false);
      expect(res.sessionLost).toBe(true);
      expect(res.violation).toEqual({
        kind: "session_lost",
        route: "/admin/products",
        theme: "light",
        viewport: "pc",
      });

      const rawResults = {
        "pc:light:/products": res.violation,
      };
      const summary = summarizeUxSweep(rawResults);
      expect(summary.sessionLost).toBe(1);
      expect(summary.english).toBe(0);
      expect(summary.items).toHaveLength(1);
      expect(summary.items[0].kind).toBe("session_lost");
    });

    it("③ admin 상태면 정상 측정 (재로그인 호출 없음)", async () => {
      const { ensureAdminSession } = await import("./ux-session-guard.mjs");
      let loginCalls = 0;
      const mockPage = {
        evaluate: async () => ({
          hasShell: true,
          bodyText: "지점 실시간 총괄 관제탑",
        }),
      };
      const mockLogin = async () => { loginCalls++; };

      const res = await ensureAdminSession({
        page: mockPage,
        base: "http://localhost:3002",
        login: mockLogin,
        targetUrl: "http://localhost:3002/admin",
        routePath: "/admin",
        theme: "light",
        viewport: "pc",
      });

      expect(loginCalls).toBe(0);
      expect(res.ok).toBe(true);
      expect(res.state).toBe("admin");
    });
  });
});



