import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { buildI18nShells } from "./build-i18n-shells.mjs";

test("HOTFIX8-D: snapshot without registrationFee -> JSON has no registrationFee key -> shell HTML has 0 UnitPriceSpecification", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hotfix8d-snapshot-test-"));
  const distPublic = path.join(tmpDir, "dist", "public");
  fs.mkdirSync(distPublic, { recursive: true });
  fs.writeFileSync(
    path.join(distPublic, "index.html"),
    "<!DOCTYPE html><html lang=\"ko\"><head><title>Original</title></head><body><div id=\"root\"></div></body></html>",
    "utf8"
  );

  // Case 1: Snapshot entry has no registrationFee or installFee
  const priceRangesNoFee = [
    {
      category: "water-purifier",
      name: "정수기",
      minMonthlyFee: 29900,
      maxMonthlyFee: 49900,
    },
  ];

  // Assert priceRanges has no registrationFee key
  assert.equal("registrationFee" in priceRangesNoFee[0], false);
  assert.equal("installFee" in priceRangesNoFee[0], false);

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: null,
      faq: [],
      priceRanges: priceRangesNoFee,
    },
  });

  const koHtml = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  assert.equal(koHtml.includes("UnitPriceSpecification"), false, "Must have 0 UnitPriceSpecification when registrationFee is absent");
  assert.equal(koHtml.includes('\"price\":0'), false, "Must not include price: 0 specification");
  assert.equal(koHtml.includes("registrationFee"), false, "Must not include registrationFee key in HTML");

  // Case 2: Snapshot entry with registrationFee as number -> UnitPriceSpecification included
  const priceRangesWithFee = [
    {
      category: "bidet",
      name: "비데",
      minMonthlyFee: 15900,
      maxMonthlyFee: 25900,
      registrationFee: 50000,
    },
  ];

  assert.equal(typeof priceRangesWithFee[0].registrationFee, "number");

  await buildI18nShells({
    rootDir: tmpDir,
    snapshot: {
      organization: null,
      faq: [],
      priceRanges: priceRangesWithFee,
    },
  });

  const koHtml2 = fs.readFileSync(path.join(distPublic, "ko", "index.html"), "utf8");
  assert.equal(koHtml2.includes("UnitPriceSpecification"), true, "Must have UnitPriceSpecification when registrationFee is a number");
  assert.equal(koHtml2.includes('\"price\":50000'), true, "Must include price: 50000");

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
