import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { checkPublicWritesGate, name, ALLOWED_CLASSES, BEST_EFFORT_REQUIRED_CLASSES } from "./public-writes.gate.mjs";

describe("public-writes.gate", () => {
  let tmpDir;
  let jsonPath;

  const validRow = (overrides = {}) => ({
    id: "trpc:customer:consultations.create",
    app: "customer",
    entry: { type: "trpc", name: "consultations.create" },
    file: "server/routers/consultations.ts",
    line: 161,
    chain: ["createLead"],
    writes: ["server/db/crm.ts:16:set"],
    unresolved: [],
    viaBestEffort: false,
    class: "접수함",
    kind: "lead",
    note: "ok",
    specRow: 1,
    provisional: false,
    ...overrides,
  });

  const validJson = (rows = [validRow()], overrides = {}) => ({
    meta: {
      specRows: 55,
      provisionalMax: 0,
      rowCount: rows.length,
      reviewedUnresolved: [],
      allowedDuplicates: [],
      ...(overrides.meta || {}),
    },
    rows,
    contextReads: [],
    pending: { bestEffort: [], contextReads: [], ...(overrides.pending || {}) },
  });

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pwg-test-"));
    const docDir = path.join(tmpDir, "docs", "design", "dual-store");
    fs.mkdirSync(docDir, { recursive: true });
    jsonPath = path.join(docDir, "public-writes.json");
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("게이트 이름 및 어휘 확인", () => {
    expect(name).toBe("ds-public-writes (공개 쓰기 전수표)");
    expect(ALLOWED_CLASSES).toContain("접수함");
    expect(BEST_EFFORT_REQUIRED_CLASSES).toContain("생략(흡수)");
  });

  it("분류(class) 누락 또는 허용 어휘 밖 class FAIL", async () => {
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([validRow({ class: "" })])));
    let res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/class 누락/);

    fs.writeFileSync(jsonPath, JSON.stringify(validJson([validRow({ class: "잘못된분류" })])));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/허용 어휘 밖/);
  });

  it("provisional 개수 > provisionalMax FAIL", async () => {
    const rows = [validRow({ provisional: true, class: "확인 필요" })];
    fs.writeFileSync(jsonPath, JSON.stringify(validJson(rows, { meta: { provisionalMax: 0 } })));
    const res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/provisional/);
  });

  it("unresolved 존재 시 기본 FAIL 및 reviewedUnresolved 예외/낡은 항목 검증", async () => {
    const unresRow = validRow({ unresolved: ["db.unknownCall"] });
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([unresRow])));
    let res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/unresolved/);

    // reason 빈 값 예외 시 FAIL
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([unresRow], {
      meta: { reviewedUnresolved: [{ id: unresRow.id, call: "db.unknownCall", reason: "   " }] },
    })));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);

    // 사유가 명시되면 PASS
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([unresRow], {
      meta: { reviewedUnresolved: [{ id: unresRow.id, call: "db.unknownCall", reason: "읽기 전용 호출 확인" }] },
    })));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(true);

    // 더 이상 unresolved 가 아닌 낡은 항목 FAIL
    const resolvedRow = validRow({ unresolved: [] });
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([resolvedRow], {
      meta: { reviewedUnresolved: [{ id: resolvedRow.id, call: "db.unknownCall", reason: "낡은 항목" }] },
    })));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/낡은/);
  });

  it("bestEffortWrite 요구 대상 class 검증 및 pending 래칫 검증", async () => {
    // 요구 대상인데 viaBestEffort=false 이고 pending 에 없으면 FAIL
    const row = validRow({ class: "생략(흡수)", viaBestEffort: false });
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([row])));
    let res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/bestEffort/);

    // pending 에 들어있으면 PASS
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([row], { pending: { bestEffort: [row.id] } })));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(true);

    // 이미 경유(viaBestEffort=true)인데 pending 에 남아있는 낡은 항목 FAIL
    const okRow = validRow({ class: "생략(흡수)", viaBestEffort: true });
    fs.writeFileSync(jsonPath, JSON.stringify(validJson([okRow], { pending: { bestEffort: [okRow.id] } })));
    res = await checkPublicWritesGate(tmpDir, { skipScanDiff: true });
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/낡은/);
  });

  it("실제 저장소 public-writes.json 검증 PASS", async () => {
    const baseDir = path.resolve(__dirname, "..", "..", "..");
    const res = await checkPublicWritesGate(baseDir);
    expect(res.pass).toBe(true);
  });
});
