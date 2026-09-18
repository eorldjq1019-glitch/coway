import crypto from "node:crypto";

function to8Digits(str) {
  const hash = crypto.createHash("sha1").update(String(str)).digest("hex");
  const num = parseInt(hash.slice(0, 8), 16) % 100000000;
  return String(num).padStart(8, "0");
}

function sha1Hex8(str) {
  return crypto.createHash("sha1").update(String(str)).digest("hex").slice(0, 8);
}

export function maskDoc(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj.toDate === "function") {
    return { __ts__: obj.toDate().toISOString() };
  }
  if (obj instanceof Date) {
    return { __ts__: obj.toISOString() };
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => maskDoc(item));
  }
  if (typeof obj === "object") {
    const result = {};
    for (const [key, val] of Object.entries(obj)) {
      if (/(token|secret|hash|Enc|password)$/i.test(key) || /^(secretEnc|backupCodeHashes)$/.test(key)) {
        result[key] = "[masked]";
      } else if (/phone|전화/i.test(key)) {
        result[key] = typeof val === "string" && val.trim() ? "010" + to8Digits(val) : val;
      } else if (/email/i.test(key)) {
        result[key] = typeof val === "string" && val.trim() ? `qa+${sha1Hex8(val)}@example.invalid` : val;
      } else if (/^(name|customerName|displayName)$/.test(key)) {
        result[key] = typeof val === "string" && val.trim() ? val[0] + "**" : val;
      } else {
        result[key] = maskDoc(val);
      }
    }
    return result;
  }
  return obj;
}

export function reviveDoc(obj, Timestamp) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "object" && typeof obj.__ts__ === "string") {
    const date = new Date(obj.__ts__);
    if (Timestamp && typeof Timestamp.fromDate === "function") {
      return Timestamp.fromDate(date);
    }
    return { toDate: () => date, toMillis: () => date.getTime() };
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => reviveDoc(item, Timestamp));
  }
  if (typeof obj === "object") {
    const result = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = reviveDoc(val, Timestamp);
    }
    return result;
  }
  return obj;
}

export function findTimestampPaths(obj, prefix = "") {
  const paths = [];
  if (obj === null || obj === undefined) return paths;
  if (typeof obj === "object" && typeof obj.__ts__ === "string") {
    if (prefix) paths.push(prefix);
    return paths;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const p = prefix ? `${prefix}.${idx}` : String(idx);
      paths.push(...findTimestampPaths(item, p));
    });
    return paths;
  }
  if (typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      paths.push(...findTimestampPaths(v, p));
    }
  }
  return paths;
}

export function getNestedVal(obj, pathStr) {
  return pathStr.split(".").reduce((acc, k) => (acc != null ? acc[k] : undefined), obj);
}

export async function verifyTimestampsInLoadedDocs(db, colName, docs) {
  let count = 0;
  for (const item of docs) {
    const tsPaths = findTimestampPaths(item.data);
    if (tsPaths.length > 0) {
      const docSnap = await db.collection(colName).doc(item.id).get();
      const loadedData = docSnap.data();
      for (const p of tsPaths) {
        const val = getNestedVal(loadedData, p);
        if (!val || typeof val.toDate !== "function") {
          throw new Error(`Timestamp verify failed at ${colName}/${item.id}/${p}`);
        }
        count++;
      }
    }
  }
  return count;
}
