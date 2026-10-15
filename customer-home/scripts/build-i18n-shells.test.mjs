import * as nodeTest from "node:test";
import * as nodeAssert from "node:assert/strict";
const { test, expect } = process.env.VITEST ? await import("vitest") : {
  test: nodeTest.default || nodeTest.test,
  expect: (actual) => ({ toBe: (expected) => nodeAssert.strictEqual(actual, expected), toBeTruthy: () => nodeAssert.ok(actual) }),
};
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { escapeHtml, buildI18nShells } from "./build-i18n-shells.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test("(a) escapeHtml escapes special characters and snapshot XSS payload appears only as escaped entity", async () => {
  expect(escapeHtml("<img onerror=1>")).toBe("&lt;img onerror=1&gt;");
  expect(escapeHtml("A&B'\"C")).toBe("A&amp;B&#39;&quot;C");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-test-"));
  const distPublic = path.join(tmpDir, "dist", "public");
  fs.mkdirSync(distPublic, { recursive: true });
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: { name: "<img onerror=1>", phone: "02-1234-5678" },
      faq: [],
      priceRanges: [],
    },
  });

  const outputHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  expect(outputHtml.includes("<img onerror=1>")).toBe(false);
  expect(outputHtml.includes("&lt;img onerror=1&gt;")).toBe(true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("(b) default snapshot produces HTML with zero occurrences of dummy business info (123-45-67890)", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-test-dummy-"));
  const distPublic = path.join(tmpDir, "dist", "public");
  fs.mkdirSync(distPublic, { recursive: true });
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  const snapshotPath = path.resolve(__dirname, "..", "shared", "staticSnapshot.json");
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot,
  });

  const koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  const enHtml = fs.readFileSync(path.join(distPublic, "en", "index.html"), "utf8");

  expect(koHtml.includes("123-45-67890")).toBe(false);
  expect(koHtml.includes("통일로 10")).toBe(false);
  expect(enHtml.includes("123-45-67890")).toBe(false);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("(d) Product JSON-LD script contains data-static-products=\"true\" attribute", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-test-products-"));
  const distPublic = path.join(tmpDir, "dist", "public");
  fs.mkdirSync(distPublic, { recursive: true });
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: null,
      faq: [],
      priceRanges: [
        {
          category: "정수기",
          minMonthlyFee: 19900,
          maxMonthlyFee: 39900,
          registrationFee: 0,
          installFee: 0,
        },
      ],
    },
  });

  const koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  expect(koHtml.includes("data-static-products=\"true\"")).toBe(true);
  expect(koHtml.includes("AggregateOffer")).toBe(true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("(e) schema.org UnitPriceSpecification for registrationFee and installFee", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-test-price-spec-"));
  const distPublic = path.join(tmpDir, "dist", "public");
  fs.mkdirSync(distPublic, { recursive: true });
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  // Case 1: only registrationFee present -> priceSpecification length 1, registrationFee key 0 in HTML
  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: null,
      faq: [],
      priceRanges: [
        {
          category: "정수기",
          minMonthlyFee: 19900,
          maxMonthlyFee: 39900,
          registrationFee: 100000,
        },
      ],
    },
  });

  let koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  expect(koHtml.includes("UnitPriceSpecification")).toBe(true);
  expect(koHtml.includes("\"name\":\"등록비\"")).toBe(true);
  expect(koHtml.includes("\"name\":\"설치비\"")).toBe(false);
  expect(/"registrationFee":/.test(koHtml)).toBe(false);

  // Parse JSON-LD to assert priceSpecification array length is exactly 1
  const match = koHtml.match(/<script type="application\/ld\+json" data-static-products="true">([\s\S]*?)<\/script>/);
  expect(match).toBeTruthy();
  const parsed = JSON.parse(match[1]);
  const productOffer = parsed["@graph"][0].offers;
  expect(Array.isArray(productOffer.priceSpecification)).toBe(true);
  expect(productOffer.priceSpecification.length).toBe(1);
  expect(productOffer.priceSpecification[0].name).toBe("등록비");

  // Case 2: neither fee present -> priceSpecification absent
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: null,
      faq: [],
      priceRanges: [
        {
          category: "공기청정기",
          minMonthlyFee: 25000,
          maxMonthlyFee: 45000,
        },
      ],
    },
  });

  koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  expect(koHtml.includes("priceSpecification")).toBe(false);
  expect(/"registrationFee":/.test(koHtml)).toBe(false);
  expect(/"installFee":/.test(koHtml)).toBe(false);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("(f) /promo shell has promo metadata and does not alter root index.html title", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shell-test-promo-"));
  const distDir = path.join(tmpDir, "dist");
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, "index.html"),
    '<!DOCTYPE html><html lang="ko"><head><title>Original Home</title><meta property="og:title" content="Original Home" /><link rel="canonical" href="https://coway.com/" /></head><body><div id="root"></div></body></html>', "utf8");
  await buildI18nShells({ rootDir: tmpDir, snapshot: null });
  const promoHtml = fs.readFileSync(path.join(distDir, "promo", "index.html"), "utf8");
  const rootHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
  const koDict = JSON.parse(fs.readFileSync(path.resolve(__dirname, "..", "client", "src", "locales", "ko.json"), "utf8"));
  expect(promoHtml.includes(`<title>${koDict["promo.docTitle"]}</title>`)).toBe(true);
  expect(promoHtml.includes(`content="${koDict["promo.docTitle"]}"`)).toBe(true);
  expect(/<link rel="canonical" href="[^"]*\/promo"/.test(promoHtml)).toBe(true);
  expect(rootHtml.includes("<title>Original Home</title>") || rootHtml.includes("<title>코웨이 공식대리점 온라인 쇼룸")).toBe(true);
  expect(rootHtml.includes(`<title>${koDict["promo.docTitle"]}</title>`)).toBe(false);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
