import { parseControl, type ControlRecord } from "./control.js";

export interface ControlSourceReader {
  readFs(): Promise<unknown>;
  readPg?(): Promise<unknown>;
  now?(): number;
}

export type ControlSourceStatus =
  | "ok"
  | "degraded"
  | "conflict"
  | "unreadable"
  | "invalid"
  | "missing";

export interface ControlSourceResult {
  record: ControlRecord | null;
  status: ControlSourceStatus;
  source: "fs" | "pg" | "both" | "none";
  warning?: string;
}

export interface ControlSource {
  get(options?: { force?: boolean }): Promise<ControlSourceResult>;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("READ_TIMEOUT")), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function createControlSource(reader: ControlSourceReader): ControlSource {
  const getNow = reader.now ?? Date.now;
  let cached: { result: ControlSourceResult; time: number } | null = null;
  let inflight: Promise<ControlSourceResult> | null = null;

  async function fetchBoth(): Promise<ControlSourceResult> {
    const fsTask = withTimeout(reader.readFs(), 1000).catch((e) => ({ __error: e }));
    const pgTask = reader.readPg
      ? withTimeout(reader.readPg(), 1000).catch((e) => ({ __error: e }))
      : Promise.resolve({ __skipped: true });

    const [fsRes, pgRes] = await Promise.all([fsTask, pgTask]);

    const fsFailed = Boolean((fsRes as any)?.__error);
    const pgSkipped = Boolean((pgRes as any)?.__skipped);
    const pgFailed = !pgSkipped && Boolean((pgRes as any)?.__error);

    if (fsFailed && (pgSkipped || pgFailed)) {
      return { record: null, status: "unreadable", source: "none" };
    }

    if (pgSkipped) {
      if (fsRes === null || fsRes === undefined) {
        return { record: null, status: "missing", source: "none" };
      }
      const parsed = parseControl(fsRes);
      if (!parsed) return { record: null, status: "invalid", source: "none" };
      return { record: parsed, status: "ok", source: "fs" };
    }

    if (fsFailed) {
      const parsed = parseControl(pgRes);
      if (!parsed) return { record: null, status: "invalid", source: "none" };
      return { record: parsed, status: "degraded", source: "pg" };
    }

    if (pgFailed) {
      const parsed = parseControl(fsRes);
      if (!parsed) return { record: null, status: "invalid", source: "none" };
      return { record: parsed, status: "degraded", source: "fs" };
    }

    // Both succeeded: check parsing
    const fsParsed = parseControl(fsRes);
    const pgParsed = parseControl(pgRes);
    if (!fsParsed || !pgParsed) {
      return { record: null, status: "invalid", source: "none" };
    }

    if (fsParsed.n > pgParsed.n) {
      return { record: fsParsed, status: "ok", source: "fs" };
    }
    if (pgParsed.n > fsParsed.n) {
      return { record: pgParsed, status: "ok", source: "pg" };
    }

    // Same n: check primary, open, protocol
    if (
      fsParsed.primary !== pgParsed.primary ||
      fsParsed.open !== pgParsed.open ||
      fsParsed.protocol !== pgParsed.protocol
    ) {
      return { record: null, status: "conflict", source: "none" };
    }

    return { record: pgParsed, status: "ok", source: "both" };
  }

  return {
    async get(options?: { force?: boolean }): Promise<ControlSourceResult> {
      const now = getNow();
      if (!options?.force && cached && now - cached.time < 5000) {
        return cached.result;
      }
      if (inflight) {
        return inflight;
      }
      inflight = fetchBoth().then(
        (res) => {
          cached = { result: res, time: getNow() };
          inflight = null;
          return res;
        },
        (err) => {
          inflight = null;
          throw err;
        }
      );
      return inflight;
    },
  };
}
