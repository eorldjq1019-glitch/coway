// customer-home/server/officialPrice/applyOfficial.integration.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { getTestDb } from "../integration.setup.js";
import { applyOfficialItems } from "./applyOfficial.js";
import type { OfficialDiffItem } from "./diffPrices.js";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  describe("FIRESTORE_EMULATOR_HOST guard", () => {
    it("fails when FIRESTORE_EMULATOR_HOST is missing", () => {
      expect(process.env.FIRESTORE_EMULATOR_HOST).toBeTruthy();
    });
  });
} else {
  const initDb = getTestDb();
  await initDb.collection("users").doc("seed-init").set({ initialized: true });
  await initDb.collection("siteSettings").doc("seed-init").set({ initialized: true });
}

describe("applyOfficial integration tests on firestore emulator", () => {
  const db = getTestDb();

  it("1. 기존 칸의 listFee·promoFee 보존 & priceHistory와 auditLogs 각 1건 생성", async () => {
    const prodId = "prod-integ-preserve";
    const initialTable = {
      version: 1,
      terms: [72],
      careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
      cells: {
        "general:72:visit": {
          monthlyFee: 50000,
          listFee: 55000,
          promoFee: 48000,
          promoMonths: 6,
        },
      },
    };

    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: initialTable,
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: null,
      prdno: 101,
      key: "general:72:visit",
      ours: 50000,
      official: 52900,
      kind: "changed",
      baseVersion: 1,
    };

    const res = await applyOfficialItems([item], "president", { db });
    expect(res[prodId].status).toBe("applied");

    const snap = await db.collection("products").doc(prodId).get();
    const updated = snap.data()?.priceTable;
    expect(updated.version).toBe(2);
    expect(updated.cells["general:72:visit"].monthlyFee).toBe(52900);
    expect(updated.cells["general:72:visit"].listFee).toBe(55000);
    expect(updated.cells["general:72:visit"].promoFee).toBe(48000);
    expect(updated.cells["general:72:visit"].promoMonths).toBe(6);

    const historySnap = await db
      .collection("products")
      .doc(prodId)
      .collection("priceHistory")
      .get();
    expect(historySnap.size).toBe(1);
    expect(historySnap.docs[0].id).toBe("2");

    const auditSnap = await db
      .collection("auditLogs")
      .where("action", "==", "officialPrice.apply")
      .where("productId", "==", prodId)
      .get();
    expect(auditSnap.size).toBe(1);
    expect(auditSnap.docs[0].data().changedCells).toHaveLength(1);
  });

  it("2. version 불일치 시 쓰기 0 (문서·priceHistory·auditLogs 유지)", async () => {
    const prodId = "prod-integ-stale-ver";
    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: {
        version: 5,
        cells: { "general:72:visit": { monthlyFee: 50000 } },
      },
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: null,
      prdno: 101,
      key: "general:72:visit",
      ours: 50000,
      official: 52900,
      kind: "changed",
      baseVersion: 4, // stale version
    };

    const res = await applyOfficialItems([item], "president", { db });
    expect(res[prodId].status).toBe("stale");

    const snap = await db.collection("products").doc(prodId).get();
    expect(snap.data()?.priceTable.version).toBe(5);

    const historySnap = await db
      .collection("products")
      .doc(prodId)
      .collection("priceHistory")
      .get();
    expect(historySnap.size).toBe(0);

    const auditSnap = await db
      .collection("auditLogs")
      .where("action", "==", "officialPrice.apply")
      .where("productId", "==", prodId)
      .get();
    expect(auditSnap.size).toBe(0);
  });

  it("3. 현재값 !== ours 인 칸은 변경되지 않고 stale 반환", async () => {
    const prodId = "prod-integ-ours-diff";
    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: {
        version: 1,
        cells: { "general:72:visit": { monthlyFee: 51000 } }, // actual 51000
      },
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: null,
      prdno: 101,
      key: "general:72:visit",
      ours: 50000, // expected 50000 != 51000
      official: 52900,
      kind: "changed",
      baseVersion: 1,
    };

    const res = await applyOfficialItems([item], "president", { db });
    expect(res[prodId].status).toBe("stale");

    const snap = await db.collection("products").doc(prodId).get();
    expect(snap.data()?.priceTable.cells["general:72:visit"].monthlyFee).toBe(51000);

    const historySnap = await db
      .collection("products")
      .doc(prodId)
      .collection("priceHistory")
      .get();
    expect(historySnap.size).toBe(0);

    const auditSnap = await db
      .collection("auditLogs")
      .where("action", "==", "officialPrice.apply")
      .where("productId", "==", prodId)
      .get();
    expect(auditSnap.size).toBe(0);
  });

  it("4. 두 번 적용해도 결과 동일 (already 반환 및 버전 불변)", async () => {
    const prodId = "prod-integ-idempotent";
    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: {
        version: 1,
        cells: { "general:72:visit": { monthlyFee: 50000 } },
      },
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: null,
      prdno: 101,
      key: "general:72:visit",
      ours: 50000,
      official: 52900,
      kind: "changed",
      baseVersion: 1,
    };

    const first = await applyOfficialItems([item], "president", { db });
    expect(first[prodId].status).toBe("applied");

    const secondItem: OfficialDiffItem = {
      ...item,
      baseVersion: 2,
      ours: 52900,
      official: 52900,
    };

    const second = await applyOfficialItems([secondItem], "president", { db });
    expect(second[prodId].status).toBe("already");

    const snap = await db.collection("products").doc(prodId).get();
    expect(snap.data()?.priceTable.version).toBe(2);
  });

  it("5. new self 칸이면 careTypes 에 self 추가", async () => {
    const prodId = "prod-integ-new-self";
    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: {
        version: 1,
        terms: [72],
        careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
        cells: { "general:72:visit": { monthlyFee: 43900 } },
      },
    });

    const newItem: OfficialDiffItem = {
      productId: prodId,
      typeIndex: null,
      prdno: 212,
      key: "general:72:self",
      ours: null,
      official: 40900,
      kind: "new",
      baseVersion: 1,
    };

    const res = await applyOfficialItems([newItem], "president", { db });
    expect(res[prodId].status).toBe("applied");

    const snap = await db.collection("products").doc(prodId).get();
    const table = snap.data()?.priceTable;
    expect(table.version).toBe(2);
    expect(table.cells["general:72:self"].monthlyFee).toBe(40900);
    const selfCare = table.careTypes.find((c: any) => c.type === "self");
    expect(selfCare).toBeDefined();
    expect(selfCare.label).toBe("셀프관리");
    expect(selfCare.cycleMonths).toBe(6);
  });

  it("6. typeOptions 둘인 제품에서 typeIndex 1 적용 시 typeOptions[0]·루트 priceTable 은 바이트 그대로", async () => {
    const prodId = "prod-integ-type-options";
    const initialRoot = {
      version: 99,
      cells: { "general:36:visit": { monthlyFee: 88000 } },
    };
    const initialType0 = {
      typeLabel: "유형0",
      officialModelCodes: ["MOD-0"],
      priceTable: {
        version: 1,
        cells: { "general:72:visit": { monthlyFee: 31000 } },
      },
    };
    const initialType1 = {
      typeLabel: "유형1",
      officialModelCodes: ["MOD-1"],
      priceTable: {
        version: 1,
        cells: { "general:72:visit": { monthlyFee: 41000 } },
      },
    };

    await db.collection("products").doc(prodId).set({
      id: prodId,
      priceTable: initialRoot,
      typeOptions: [initialType0, initialType1],
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: 1,
      prdno: 212,
      key: "general:72:visit",
      ours: 41000,
      official: 43900,
      kind: "changed",
      baseVersion: 1,
      officialModelnos: ["MOD-1"],
    };

    const res = await applyOfficialItems([item], "president", { db });
    expect(res[prodId].status).toBe("applied");

    const snap = await db.collection("products").doc(prodId).get();
    const prod = snap.data();

    // 루트 priceTable 바이트 그대로
    expect(JSON.stringify(prod.priceTable)).toBe(JSON.stringify(initialRoot));

    // typeOptions[0] 바이트 그대로
    expect(JSON.stringify(prod.typeOptions[0])).toBe(JSON.stringify(initialType0));

    // typeOptions[1]만 업데이트
    expect(prod.typeOptions[1].priceTable.version).toBe(2);
    expect(prod.typeOptions[1].priceTable.cells["general:72:visit"].monthlyFee).toBe(43900);
  });

  it("7. 모델 불일치(typeOption officialModelCodes 바뀜) 시 stale 반환 & 문서·priceHistory·auditLogs 개수 그대로", async () => {
    const prodId = "prod-integ-model-mismatch";
    const initialType = {
      typeLabel: "기본유형",
      officialModelCodes: ["MOD-CHANGED-99"],
      priceTable: {
        version: 1,
        cells: { "general:72:visit": { monthlyFee: 41000 } },
      },
    };

    await db.collection("products").doc(prodId).set({
      id: prodId,
      typeOptions: [initialType],
    });

    const item: OfficialDiffItem = {
      productId: prodId,
      typeIndex: 0,
      prdno: 212,
      key: "general:72:visit",
      ours: 41000,
      official: 43900,
      kind: "changed",
      baseVersion: 1,
      officialModelnos: ["MOD-ORIG-101"],
    };

    const res = await applyOfficialItems([item], "president", { db });
    expect(res[prodId].status).toBe("stale");
    expect(res[prodId].reason).toBe("MODEL_CODE_MISMATCH");

    const snap = await db.collection("products").doc(prodId).get();
    const prod = snap.data();
    expect(prod?.typeOptions[0].priceTable.version).toBe(1);
    expect(prod?.typeOptions[0].priceTable.cells["general:72:visit"].monthlyFee).toBe(41000);

    const historySnap = await db
      .collection("products")
      .doc(prodId)
      .collection("priceHistory")
      .get();
    expect(historySnap.size).toBe(0);

    const auditSnap = await db
      .collection("auditLogs")
      .where("action", "==", "officialPrice.apply")
      .where("productId", "==", prodId)
      .get();
    expect(auditSnap.size).toBe(0);
  });
});
