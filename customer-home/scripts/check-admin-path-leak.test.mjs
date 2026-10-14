import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkAdminPathLeak } from "./check-admin-path-leak.mjs";

let describe, it, assert;

if (process.env.VITEST) {
  const v = await import("vitest");
  describe = v.describe;
  it = v.it;
  assert = v.assert;
} else {
  const nt = await import("node:test");
  const na = await import("node:assert");
  describe = nt.describe;
  it = nt.it;
  assert = na.default;
}

function createFixture(scenario) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "leak-test-"));
  const baseDir = tmp;
  const distDir = path.join(tmp, "dist");
  const publicDir = path.join(distDir, "public");
  fs.mkdirSync(publicDir, { recursive: true });

  // adminPath.ts
  const libDir = path.join(tmp, "client/src/lib");
  fs.mkdirSync(libDir, { recursive: true });
  fs.writeFileSync(path.join(libDir, "adminPath.ts"), 'export const ADMIN_BASE = "/ops-f4zbc3ay";\n');

  // vercel.json
  const vercel = {
    rewrites: [
      { source: "/ops-f4zbc3ay", destination: "/ops-f4zbc3ay.html" },
      { source: "/ops-f4zbc3ay/(.*)", destination: "/ops-f4zbc3ay.html" },
      { source: "/(.*)", destination: "/index.html" },
    ],
  };
  fs.writeFileSync(path.join(tmp, "vercel.json"), JSON.stringify(vercel, null, 2));

  // ops-f4zbc3ay.html
  fs.writeFileSync(path.join(distDir, "ops-f4zbc3ay.html"), "<html>Admin</html>");
  fs.writeFileSync(path.join(publicDir, "ops-f4zbc3ay.html"), "<html>Admin</html>");

  // Assets dir
  const assetsDir = path.join(publicDir, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  if (scenario === "clean") {
    fs.writeFileSync(path.join(assetsDir, "chunk.js"), 'console.log("clean customer code");');
    fs.writeFileSync(
      path.join(publicDir, "index.html"),
      '<html><head><script src="/assets/chunk.js"></script></head></html>'
    );
  } else if (scenario === "leak_chunk") {
    fs.writeFileSync(path.join(assetsDir, "chunk.js"), 'console.log("/ops-f4zbc3ay");');
    fs.writeFileSync(
      path.join(publicDir, "index.html"),
      '<html><head><script src="/assets/chunk.js"></script></head></html>'
    );
  } else if (scenario === "admin_only") {
    fs.writeFileSync(path.join(distDir, "ops-f4zbc3ay.html"), "<html>Admin ops-f4zbc3ay login</html>");
    fs.writeFileSync(path.join(assetsDir, "chunk.js"), 'console.log("safe customer");');
    fs.writeFileSync(
      path.join(publicDir, "index.html"),
      '<html><head><script src="/assets/chunk.js"></script></head></html>'
    );
  } else if (scenario === "admin_html_exists") {
    fs.writeFileSync(path.join(distDir, "admin.html"), "<html>Forbidden admin.html</html>");
    fs.writeFileSync(path.join(assetsDir, "chunk.js"), 'console.log("clean");');
    fs.writeFileSync(
      path.join(publicDir, "index.html"),
      '<html><head><script src="/assets/chunk.js"></script></head></html>'
    );
  }

  return {
    baseDir,
    distDir,
    cleanup: () => {
      try {
        fs.rmSync(tmp, { recursive: true, force: true });
      } catch {}
    },
  };
}

describe("check-admin-path-leak", () => {
  it("(a) 깨끗한 배포 산출물은 PASS 한다", () => {
    const fixture = createFixture("clean");
    try {
      const res = checkAdminPathLeak({ baseDir: fixture.baseDir, distDir: fixture.distDir });
      assert.strictEqual(res.ok, true);
      assert.strictEqual(res.errors.length, 0);
    } finally {
      fixture.cleanup();
    }
  });

  it("(b) 고객 번들 청크에 관리자 비밀 문자열이 누출되면 FAIL 한다", () => {
    const fixture = createFixture("leak_chunk");
    try {
      const res = checkAdminPathLeak({ baseDir: fixture.baseDir, distDir: fixture.distDir });
      assert.strictEqual(res.ok, false);
      assert.ok(res.errors.some((e) => e.includes("[LEAK]")));
    } finally {
      fixture.cleanup();
    }
  });

  it("(c) 관리자 HTML에만 비밀 문자열이 존재하면 PASS 한다", () => {
    const fixture = createFixture("admin_only");
    try {
      const res = checkAdminPathLeak({ baseDir: fixture.baseDir, distDir: fixture.distDir });
      assert.strictEqual(res.ok, true);
      assert.strictEqual(res.errors.length, 0);
    } finally {
      fixture.cleanup();
    }
  });

  it("(d) dist 안에 admin.html이 존재하면 FAIL 한다", () => {
    const fixture = createFixture("admin_html_exists");
    try {
      const res = checkAdminPathLeak({ baseDir: fixture.baseDir, distDir: fixture.distDir });
      assert.strictEqual(res.ok, false);
      assert.ok(res.errors.some((e) => e.includes("[FORBIDDEN]")));
    } finally {
      fixture.cleanup();
    }
  });
});
