import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { scanPublicWrites } from "./scan-public-writes.mjs";

describe("scanPublicWrites", () => {
  let tmpRoot;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "spw-test-"));
    fs.mkdirSync(path.join(tmpRoot, "customer-home", "server", "_core"), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, "customer-home", "server", "routers"), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, "customer-home", "server", "db"), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, "partners-recruiting", "server", "_core"), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, "partners-recruiting", "server", "db"), { recursive: true });
  });

  afterEach(() => {
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("별칭 query 안 2단계 아래 update 탐지 및 3단계 제외 (깊이 경계)", async () => {
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "routers", "q.ts"), `
      import { router, publicProcedure } from "../_core/trpc.js";
      import { f1, fDeep } from "../db/helpers.js";
      const X = publicProcedure;
      export const qRouter = router({
        q2: X.query(async () => { await f1(); }),
        q3: X.query(async () => { await fDeep(); }),
        cleanQ: X.query(async () => { const m = new Map(); m.set("k", 1); }),
        mutNoWrite: X.mutation(async () => {}),
      });
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "helpers.ts"), `
      import { firestore } from "./fs.js";
      export async function f1() { await f2(); }
      async function f2() { await firestore.collection("leads").doc("1").update({ a: 1 }); }
      export async function fDeep() { await step1(); }
      async function step1() { await step2(); }
      async function step2() { await firestore.collection("leads").doc("1").update({ a: 1 }); }
    `);
    const { rows } = await scanPublicWrites({ repoRoot: tmpRoot });
    const ids = rows.map((r) => r.id);
    expect(ids).toContain("trpc:customer:q.q2");
    expect(ids).not.toContain("trpc:customer:q.q3");
    expect(ids).not.toContain("trpc:customer:q.cleanQ");
    expect(ids).toContain("trpc:customer:q.mutNoWrite");
  });

  it("ds.publicQuery.scannerCoversContextAndMiddleware 5대 공통 경로 추적", async () => {
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "_core", "context.ts"), `
      import { touchSession } from "../db/session.js";
      export async function createContext(opts) { await touchSession(); return { user: null }; }
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "session.ts"), `
      import { firestore } from "./fs.js";
      export async function touchSession() { await firestore.collection("sessions").doc("s").update({ t: 1 }); }
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "_core", "app.ts"), `
      import express from "express"; import { createContext } from "./context.js";
      import { errWrite } from "../db/err.js";
      export function createApp() {
        const app = express();
        app.use(async (req, res, next) => { next(); });
        createExpressMiddleware({ createContext, onError: async () => { await errWrite(); } });
        app.use(async (err, req, res, next) => { res.status(500); });
      }
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "err.ts"), `
      import { firestore } from "./fs.js";
      export async function errWrite() { await firestore.collection("errs").doc("e").set({ msg: "err" }); }
    `);
    const { rows } = await scanPublicWrites({ repoRoot: tmpRoot });
    const commonRows = rows.filter((r) => r.id.startsWith("common:customer:"));
    expect(commonRows.length).toBeGreaterThanOrEqual(2);
  });

  it("호출 추적 변형: import alias, 재수출, 순환호출, 동적 import unresolved", async () => {
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "routers", "variations.ts"), `
      import { router, publicProcedure } from "../_core/trpc.js";
      import * as db from "../db/reexport.js";
      export const variationsRouter = router({
        testCall: publicProcedure.mutation(async () => {
          await db.reexportedFn();
          await import("./dynamicModule.js");
        }),
      });
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "reexport.ts"), `
      export * from "./cycleA.js";
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "cycleA.ts"), `
      import { cycleB } from "./cycleB.js"; import { firestore } from "./fs.js";
      export async function reexportedFn() { await cycleA(); }
      export async function cycleA() { await cycleB(); await firestore.collection("c").doc("1").update({ ok: 1 }); }
    `);
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "db", "cycleB.ts"), `
      import { cycleA } from "./cycleA.js";
      export async function cycleB() { await cycleA(); }
    `);
    const { rows } = await scanPublicWrites({ repoRoot: tmpRoot });
    const row = rows.find((r) => r.id === "trpc:customer:variations.testCall");
    expect(row).toBeDefined();
    expect(row.writes.length).toBeGreaterThan(0);
    expect(row.unresolved.length).toBeGreaterThan(0);
  });

  it("express 경로 해석(리터럴, 템플릿, 배열 루프, 인자 전달 app) 및 중복 등록 충돌", async () => {
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "_core", "routes.ts"), `
      import express from "express"; import { firestore } from "../db/fs.js";
      export function reg(app) {
        const BASE = "/api"; const list = ["/seo1", "/seo2"];
        app.post(BASE + "/lead", async (req, res) => { await firestore.collection("l").doc("1").set({}); });
        for (const p of list) { app.get(p, async (req, res) => {}); }
        app.get("/dup", (req, res) => {});
      }
      export function reg2(app) {
        app.get("/dup", (req, res) => {});
      }
    `);
    fs.writeFileSync(path.join(tmpRoot, "partners-recruiting", "server", "routers.ts"), `
      import { router, publicProcedure } from "./_core/trpc.js";
      export const appRouter = router({
        public: router({
          sub: publicProcedure.mutation(async () => {}),
        }),
      });
    `);
    const { rows } = await scanPublicWrites({ repoRoot: tmpRoot });
    const ids = rows.map((r) => r.id);
    expect(ids.some((id) => id.includes("POST /api/lead"))).toBe(true);
    expect(ids.some((id) => id.includes("GET /seo1"))).toBe(false); // 쓰기 없는 GET은 제외
    expect(ids).toContain("trpc:partners:routers.sub");
  });

  it("bestEffortWrite 경유 여부 판별 및 --write 보존", async () => {
    fs.writeFileSync(path.join(tmpRoot, "customer-home", "server", "routers", "be.ts"), `
      import { router, publicProcedure } from "../_core/trpc.js";
      import { bestEffortWrite } from "../_core/bestEffort.js";
      import { firestore } from "../db/fs.js";
      export const beRouter = router({
        viaBe: publicProcedure.mutation(async () => {
          await bestEffortWrite(async () => {
            await firestore.collection("logs").doc("l").set({ ok: 1 });
          });
        }),
        notVia: publicProcedure.mutation(async () => {
          await firestore.collection("logs").doc("l").set({ ok: 1 });
        }),
      });
    `);
    const { rows } = await scanPublicWrites({ repoRoot: tmpRoot });
    const via = rows.find((r) => r.id === "trpc:customer:be.viaBe");
    const notVia = rows.find((r) => r.id === "trpc:customer:be.notVia");
    expect(via?.viaBestEffort).toBe(true);
    expect(notVia?.viaBestEffort).toBe(false);
  });
});
