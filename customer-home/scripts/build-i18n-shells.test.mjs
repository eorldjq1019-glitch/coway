import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { escapeHtml, buildI18nShells } from "./build-i18n-shells.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test("(a) escapeHtml escapes special characters and snapshot XSS payload appears only as escaped entity", async () => {
  assert.equal(escapeHtml("<img onerror=1>"), "&lt;img onerror=1&gt;");
  assert.equal(escapeHtml("A&B'\"C"), "A&amp;B&#39;&quot;C");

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
  assert.equal(outputHtml.includes("<img onerror=1>"), false, "Unescaped XSS tag found");
  assert.equal(outputHtml.includes("&lt;img onerror=1&gt;"), true, "Escaped HTML entity not found");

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

  assert.equal(koHtml.includes("123-45-67890"), false, "Dummy business reg number found in ko HTML");
  assert.equal(koHtml.includes("통일로 10"), false, "Dummy address found in ko HTML");
  assert.equal(enHtml.includes("123-45-67890"), false, "Dummy business reg number found in en HTML");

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
  assert.equal(koHtml.includes("data-static-products=\"true\""), true, "data-static-products=\"true\" missing");
  assert.equal(koHtml.includes("AggregateOffer"), true, "AggregateOffer missing");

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
  assert.equal(koHtml.includes("UnitPriceSpecification"), true, "UnitPriceSpecification must be present");
  assert.equal(koHtml.includes("\"name\":\"등록비\""), true, "등록비 must be present");
  assert.equal(koHtml.includes("\"name\":\"설치비\""), false, "설치비 must not be present");
  assert.equal(/"registrationFee":/.test(koHtml), false, "registrationFee key must not exist in output HTML");

  // Parse JSON-LD to assert priceSpecification array length is exactly 1
  const match = koHtml.match(/<script type="application\/ld\+json" data-static-products="true">([\s\S]*?)<\/script>/);
  assert.ok(match, "JSON-LD script tag must exist");
  const parsed = JSON.parse(match[1]);
  const productOffer = parsed["@graph"][0].offers;
  assert.equal(Array.isArray(productOffer.priceSpecification), true);
  assert.equal(productOffer.priceSpecification.length, 1);
  assert.equal(productOffer.priceSpecification[0].name, "등록비");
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
  assert.equal(koHtml.includes("priceSpecification"), false, "priceSpecification must be absent when fees are missing");
  assert.equal(/"registrationFee":/.test(koHtml), false, "registrationFee must be absent");
  assert.equal(/"installFee":/.test(koHtml), false, "installFee must be absent");

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

