import { replicatePath, type ReplicateDeps } from "./worker.js";
import type { ReplResultCode } from "./version.js";

export interface DocumentWrittenEvent {
  document?: unknown;
  [key: string]: unknown;
}

export interface ReplLogger {
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

const defaultLogger: ReplLogger = {
  warn: (...args: unknown[]) => console.warn(...args),
  error: (...args: unknown[]) => console.error(...args),
};

export function makeReplHandler(
  deps: ReplicateDeps,
  logger: ReplLogger = defaultLogger
): (event: DocumentWrittenEvent) => Promise<{ result?: ReplResultCode } | void> {
  return async (event: DocumentWrittenEvent) => {
    const docPath = event.document;
    if (typeof docPath !== "string" || docPath.trim() === "") {
      logger.warn("ReplHandler received malformed event without valid document path:", docPath);
      return;
    }

    const cleanPath = docPath.trim();
    return await replicatePath(cleanPath, deps);
  };
}
