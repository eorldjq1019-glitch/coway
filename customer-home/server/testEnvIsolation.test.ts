import { describe, it, expect, vi } from "vitest";
import { saveFailoverLeadToSupabase } from "./db/degradedLeads.js";

describe("Test Environment Isolation (SUPT - 10-16)", () => {
  it("has blank Supabase and Upstash Redis environment variables", () => {
    expect(process.env.SUPABASE_URL).toBe("");
    expect(process.env.SUPABASE_SERVICE_ROLE_KEY).toBe("");
    expect(process.env.VITE_SUPABASE_ANON_KEY).toBe("");
    expect(process.env.SUPABASE_DB_PASSWORD).toBe("");
    expect(process.env.UPSTASH_REDIS_REST_URL).toBe("");
  });

  it("isSupabaseConfigured() returns false in test environment", async () => {
    const { isSupabaseConfigured } = await import("./_core/supabase.js");
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("never sends HTTP requests to *.supabase.co when saveFailoverLeadToSupabase is called", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const result = await saveFailoverLeadToSupabase({
      id: "test-isolation-id",
      payload_enc: "enc_data",
      phone_hash: "hash_val",
      source: "test",
      ip_hash: null,
      status: "pending",
      created_at: new Date().toISOString(),
    });

    expect(result).toEqual({ ok: false, reason: "disabled" });

    const supabaseCalls = fetchSpy.mock.calls.filter((call) => {
      const url = typeof call[0] === "string" ? call[0] : call[0] instanceof URL ? call[0].href : "";
      return url.includes("supabase.co");
    });

    expect(supabaseCalls.length).toBe(0);

    fetchSpy.mockRestore();
  });
});
