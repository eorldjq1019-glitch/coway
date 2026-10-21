import { describe, it, expect, vi } from "vitest";

// check-test-isolation requires mocking _core/firestore if imported
vi.mock("../_core/firestore.js", () => ({
  firestore: {
    doc: vi.fn(() => ({
      get: vi.fn(async () => ({
        exists: true,
        data: () => ({
          n: 1,
          primary: "firestore",
          open: true,
          frozenAtUs: null,
          protocol: 1,
          rehearsal: null,
          switching: false,
        }),
      })),
    })),
  },
}));

vi.mock("../_core/db/index.js", () => ({
  getPool: vi.fn(() => ({
    query: vi.fn(async () => ({
      rows: [
        {
          value: {
            n: 1,
            primary: "firestore",
            open: true,
            frozenAtUs: null,
            protocol: 1,
            rehearsal: null,
            switching: false,
          },
        },
      ],
    })),
  })),
}));

import { getControlSource } from "./wiring.js";

describe("ds.wiring (단위)", () => {
  it("initializes control source reading both Firestore and Postgres", async () => {
    const source = getControlSource();
    expect(source).toBeDefined();
    const res = await source.get({ force: true });
    expect(res.status).toBe("ok");
    expect(res.record?.primary).toBe("firestore");
  });
});
