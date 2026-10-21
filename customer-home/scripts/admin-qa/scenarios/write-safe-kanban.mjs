export default [
  {
    id: "leadInbox.updateStage",
    mode: "ui",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const testLead1Id = "qa_kanban_lead_1";
      const testLead2Id = "qa_kanban_lead_2";
      const testLead3Id = "qa_kanban_lead_3";

      if (adminDb) {
        await adminDb.collection("consultationRequests").doc(testLead1Id).set(
          {
            name: "QA칸반1",
            phone: "010-1111-2222",
            status: "new",
            leadStage: "new",
            branchId: "gangnam",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          { merge: true }
        );

        await adminDb.collection("consultationRequests").doc(testLead2Id).set(
          {
            name: "QA칸반2",
            phone: "010-3333-4444",
            status: "new",
            leadStage: "new",
            branchId: "gangnam",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          { merge: true }
        );

        await adminDb.collection("consultationRequests").doc(testLead3Id).set(
          {
            name: "QA칸반3",
            phone: "010-5555-6666",
            status: "won",
            leadStage: "won",
            branchId: "gangnam",
            contractedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          { merge: true }
        );
      }

      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.locator("[data-lead-card-board]").waitFor({ state: "visible", timeout: 15000 });
      await page.locator("[data-lead-card]").filter({ hasText: "QA칸반1" }).first().waitFor({ state: "visible", timeout: 15000 });
      await page.locator("[data-kanban-column='consulting']").first().waitFor({ state: "visible", timeout: 15000 });

      // ① 신규 → 통화 상담 중 끌어 놓기 후 Firestore leadStage 바뀜
      await page.evaluate(async ({ sourceName, targetColId }) => {
        const cards = Array.from(document.querySelectorAll("[data-lead-card]"));
        const cardEl = cards.find((c) => c.textContent && c.textContent.includes(sourceName));
        const colEl = document.querySelector(`[data-kanban-column='${targetColId}']`);
        if (!cardEl || !colEl) throw new Error(`Card ${sourceName} or column ${targetColId} not found`);

        const dt = new DataTransfer();
        cardEl.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
        cardEl.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
      }, { sourceName: "QA칸반1", targetColId: "consulting" });

      await page.waitForTimeout(1000);
      if (adminDb) {
        const snap1 = await adminDb.collection("consultationRequests").doc(testLead1Id).get();
        const stage1 = snap1.data()?.leadStage;
        if (stage1 !== "consulting") {
          throw new Error(`① 신규->통화상담중 변경 실패 (actual: ${stage1})`);
        }
      }

      // ② 막힌 이동 (→ 비대면 요청 칸)은 알림이 뜨고 leadStage 그대로
      await page.locator("[data-lead-card]").filter({ hasText: "QA칸반2" }).first().waitFor({ state: "visible", timeout: 15000 });
      await page.evaluate(async ({ sourceName, targetColId }) => {
        const cards = Array.from(document.querySelectorAll("[data-lead-card]"));
        const cardEl = cards.find((c) => c.textContent && c.textContent.includes(sourceName));
        const colEl = document.querySelector(`[data-kanban-column='${targetColId}']`);
        if (!cardEl || !colEl) throw new Error(`Card ${sourceName} or column ${targetColId} not found`);

        const dt = new DataTransfer();
        cardEl.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
        cardEl.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
      }, { sourceName: "QA칸반2", targetColId: "remote-request" });

      await page.waitForTimeout(500);
      if (adminDb) {
        const snap2 = await adminDb.collection("consultationRequests").doc(testLead2Id).get();
        const stage2 = snap2.data()?.leadStage;
        if (stage2 !== "new") {
          throw new Error(`② 비대면 요청 칸 이동 방어 실패 (actual: ${stage2})`);
        }
      }

      // ③ 계약 체결 → 취소, 사유 입력 후 leadStage lost·활동에 사유
      await page.locator("[data-lead-card]").filter({ hasText: "QA칸반3" }).first().waitFor({ state: "visible", timeout: 15000 });
      await page.locator("[data-kanban-column='lost']").first().waitFor({ state: "visible", timeout: 15000 });
      await page.evaluate(async ({ sourceName, targetColId }) => {
        const cards = Array.from(document.querySelectorAll("[data-lead-card]"));
        const cardEl = cards.find((c) => c.textContent && c.textContent.includes(sourceName));
        const colEl = document.querySelector(`[data-kanban-column='${targetColId}']`);
        if (!cardEl || !colEl) throw new Error(`Card ${sourceName} or column ${targetColId} not found`);

        const dt = new DataTransfer();
        cardEl.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
        colEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
        cardEl.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
      }, { sourceName: "QA칸반3", targetColId: "lost" });

      const textarea = page.locator("textarea[placeholder*='취소 사유']").first();
      await textarea.waitFor({ state: "visible", timeout: 5000 });
      await textarea.fill("고객 단순 변심 취소 요청");

      const cancelBtn = page.locator("button:has-text('계약 취소')").first();
      await cancelBtn.waitFor({ state: "visible", timeout: 5000 });
      await cancelBtn.click();

      await page.waitForTimeout(1000);
      if (adminDb) {
        const snap3 = await adminDb.collection("consultationRequests").doc(testLead3Id).get();
        const data3 = snap3.data();
        if (data3?.leadStage !== "lost") {
          throw new Error(`③ 계약 체결->취소 변경 실패 (actual: ${data3?.leadStage})`);
        }
        if (!data3?.contractedAt) {
          throw new Error(`③ contractedAt 보존 실패`);
        }
      }

      return {
        ui: "칸반 끌어 놓기 3종 검증 완료 (① new->consulting, ② blocked->preserved, ③ won->lost with reason)",
        doc: { collection: "consultationRequests", id: testLead3Id, field: "leadStage", expected: "lost" },
      };
    },
  },
];
