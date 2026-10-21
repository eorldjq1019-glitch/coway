import fs from "node:fs";
import path from "node:path";

export function loadDefaultRates(baseDir = process.cwd()) {
  try {
    const ratesPath = path.join(baseDir, "scripts/ds/census/rates.json");
    if (fs.existsSync(ratesPath)) {
      return JSON.parse(fs.readFileSync(ratesPath, "utf8"));
    }
  } catch {
    // fallback
  }
  return { confirmed: false };
}

export function calculateCosts({
  plan = [],
  censusResults = [],
  writeMetrics = null,
  rates = null,
  baseDir = process.cwd(),
} = {}) {
  const activeRates = rates || loadDefaultRates(baseDir);

  let unknownRows = 0;
  let countA = 0;
  let countB = 0;
  let countC = 0;
  let sumChangedDocs7d = 0;

  for (const row of censusResults) {
    if (row.totalDocs === null || row.totalDocs === undefined) {
      unknownRows++;
    } else {
      if (row.grade === "A") countA += row.totalDocs;
      else if (row.grade === "B") countB += row.totalDocs;
      else if (row.grade === "C") countC += row.totalDocs;
    }

    if (typeof row.changedDocs7d === "number") {
      sumChangedDocs7d += row.changedDocs7d;
    }
  }

  const totalDocs = countA + countB + countC;

  let W = 0;
  let wType = "하한";

  if (writeMetrics && typeof writeMetrics.totalWrites === "number") {
    W = Math.round((writeMetrics.totalWrites / 7) * 30);
    wType = "metric";
  } else {
    W = Math.round((sumChangedDocs7d / 7) * 30);
    wType = "하한";
  }

  // SPEC §10 Formulas
  const forwardMonthly = W * 2; // W * (re-read 1 + function 1)
  const reverseMonthly = W * 3; // W * (Firestore write 2 + read 1)
  const dailyIncremental = Math.round(W / 30);
  const reconDaily = countA + Math.round(countB / 7) + dailyIncremental + Math.round(countC / 1000);
  const reconMonthly = reconDaily * 30;
  const switchOnce = totalDocs;

  const costConfirmed = Boolean(activeRates?.confirmed);
  const costSummary = costConfirmed ? "계산됨" : "단가 미확인";

  return {
    costSummary,
    ratesConfirmed: costConfirmed,
    unknownRows,
    wType,
    W,
    documents: {
      total: totalDocs,
      gradeA: countA,
      gradeB: countB,
      gradeC: countC,
    },
    operations: {
      forwardMonthly,
      reverseMonthly,
      reconDaily,
      reconMonthly,
      switchOnce,
    },
    estimatedCosts: {
      forward: costConfirmed ? 0 : "단가 미확인",
      reverse: costConfirmed ? 0 : "단가 미확인",
      reconciliation: costConfirmed ? 0 : "단가 미확인",
      switch: costConfirmed ? 0 : "단가 미확인",
    },
  };
}
