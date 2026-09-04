import { ENV } from "./env.js";

/**
 * ⚡ Supabase Core Client (PostgreSQL / Analytics / CRM Sync)
 * 200-Line Single Responsibility Principle Compliant.
 */

export interface SupabaseQueryResult<T = any> {
  data: T | null;
  error: Error | null;
}

export const supabaseMirrorEnabled: boolean = Boolean(
  ENV.supabaseUrl &&
  ENV.supabaseServiceRoleKey
);

export class SupabaseClient {
  private url: string;
  private key: string;

  constructor(
    url = ENV.supabaseUrl,
    key = ENV.supabaseServiceRoleKey
  ) {
    this.url = url.replace(/\/+$/, "");
    this.key = key;
  }

  get isConfigured(): boolean {
    return Boolean(this.url && this.key && supabaseMirrorEnabled);
  }

  /**
   * PostgREST REST API Table Query Builder
   */
  from<T = any>(table: string) {
    const baseUrl = `${this.url}/rest/v1/${table}`;
    const headers = {
      apikey: this.key,
      Authorization: `Bearer ${this.key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    };

    return {
      select: async (columns = "*"): Promise<SupabaseQueryResult<T[]>> => {
        if (!this.isConfigured) {
          return { data: null, error: new Error("[Supabase] Mirror disabled: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required.") };
        }
        try {
          const res = await fetch(`${baseUrl}?select=${encodeURIComponent(columns)}`, { headers });
          if (!res.ok) throw new Error(`[Supabase Error ${res.status}] ${await res.text()}`);
          const data = (await res.json()) as T[];
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err };
        }
      },

      insert: async (rows: Partial<T> | Partial<T>[]): Promise<SupabaseQueryResult<T[]>> => {
        if (!this.isConfigured) {
          return { data: null, error: new Error("[Supabase] Mirror disabled: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required.") };
        }
        try {
          const res = await fetch(baseUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(rows),
          });
          if (!res.ok) throw new Error(`[Supabase Error ${res.status}] ${await res.text()}`);
          const data = (await res.json()) as T[];
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err };
        }
      },

      upsert: async (rows: Partial<T> | Partial<T>[]): Promise<SupabaseQueryResult<T[]>> => {
        if (!this.isConfigured) {
          return { data: null, error: new Error("[Supabase] Mirror disabled: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required.") };
        }
        try {
          const res = await fetch(baseUrl, {
            method: "POST",
            headers: { ...headers, Prefer: "resolution=merge-duplicates,return=representation" },
            body: JSON.stringify(rows),
          });
          if (!res.ok) throw new Error(`[Supabase Error ${res.status}] ${await res.text()}`);
          const data = (await res.json()) as T[];
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err };
        }
      },

      update: async (values: Partial<T>, filter: { column: string; value: any }): Promise<SupabaseQueryResult<T[]>> => {
        if (!this.isConfigured) {
          return { data: null, error: new Error("[Supabase] Mirror disabled: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required.") };
        }
        try {
          const res = await fetch(`${baseUrl}?${encodeURIComponent(filter.column)}=eq.${encodeURIComponent(filter.value)}`, {
            method: "PATCH",
            headers,
            body: JSON.stringify(values),
          });
          if (!res.ok) throw new Error(`[Supabase Error ${res.status}] ${await res.text()}`);
          const data = (await res.json()) as T[];
          return { data, error: null };
        } catch (err: any) {
          return { data: null, error: err };
        }
      },
    };
  }

  /**
   * Healthcheck helper
   */
  async healthCheck(): Promise<boolean> {
    if (!this.isConfigured) return false;
    try {
      const res = await fetch(`${this.url}/rest/v1/`, {
        headers: { apikey: this.key, Authorization: `Bearer ${this.key}` },
      });
      return res.ok || res.status === 404;
    } catch {
      return false;
    }
  }
}

export const supabase = new SupabaseClient();
export function getSupabaseClient() {
  return supabase;
}

export function isSupabaseConfigured(): boolean {
  return supabaseMirrorEnabled;
}
