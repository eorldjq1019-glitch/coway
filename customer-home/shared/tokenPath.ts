const PATH_REGEX = /(\/(?:[a-z]{2,5}\/)?(?:my-consultation|partner\/p|plan|confirm|r|api\/agent\/confirm))\/[^/?#\s]+/g;
const TARGET_QUERY_KEYS = new Set(["token", "customer", "t", "code", "jti"]);

function maskQueryString(query: string): string {
  if (!query) return query;
  return query
    .split("&")
    .map((part) => {
      const eqIdx = part.indexOf("=");
      if (eqIdx === -1) return part;
      const key = part.slice(0, eqIdx);
      if (TARGET_QUERY_KEYS.has(key.toLowerCase())) {
        return `${key}=:token`;
      }
      return part;
    })
    .join("&");
}

export function maskTokenPath(input: string): string {
  if (typeof input !== "string" || !input) return input;

  const hashIdx = input.indexOf("#");
  const beforeHash = hashIdx !== -1 ? input.slice(0, hashIdx) : input;
  const hash = hashIdx !== -1 ? input.slice(hashIdx) : "";

  const qIdx = beforeHash.indexOf("?");
  if (qIdx !== -1) {
    const pathPart = beforeHash.slice(0, qIdx);
    const queryPart = beforeHash.slice(qIdx + 1);
    const maskedPath = pathPart.replace(PATH_REGEX, (_m, g1) => `${g1}/:token`);
    const maskedQuery = maskQueryString(queryPart);
    return `${maskedPath}?${maskedQuery}${hash}`;
  }

  let result = beforeHash.replace(PATH_REGEX, (_m, g1) => `${g1}/:token`);
  if (result.includes("=")) {
    result = maskQueryString(result);
  }
  return `${result}${hash}`;
}

export function maskTokenDeep(value: unknown): unknown {
  return maskTokenDeepInternal(value, 0);
}

function maskTokenDeepInternal(value: unknown, depth: number): unknown {
  if (depth >= 5) {
    return "[depth-limit]";
  }
  if (typeof value === "string") {
    return maskTokenPath(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => maskTokenDeepInternal(item, depth + 1));
  }
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    result[k] = maskTokenDeepInternal(v, depth + 1);
  }
  return result;
}
