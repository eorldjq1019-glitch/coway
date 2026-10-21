export function formatRowId(entry) {
  if (entry.type === "trpc") {
    return `trpc:${entry.app}:${entry.routerName}.${entry.name}`;
  }
  if (entry.type === "express") {
    return `express:${entry.app}:${entry.method} ${entry.path}@${entry.file}#${entry.seq}`;
  }
  if (entry.type === "common") {
    return `common:${entry.app}:${entry.writeTargetFile}#${entry.writeTargetFn}`;
  }
  return `unknown:${entry.app}:${entry.name}`;
}

export function buildRow(entry, traceResult, curatedMap = new Map()) {
  const id = formatRowId(entry);
  const existing = curatedMap.get(id) || {};
  return {
    id,
    app: entry.app,
    entry: { type: entry.type, name: entry.name || `${entry.method} ${entry.path}` },
    file: entry.file,
    line: entry.line,
    chain: traceResult.chain || [],
    writes: traceResult.writes || [],
    unresolved: [...new Set([...(entry.unresolved || []), ...(traceResult.unresolved || [])])],
    viaBestEffort: traceResult.viaBestEffort || false,
    class: existing.class || "확인 필요",
    kind: existing.kind || null,
    note: existing.note || null,
    specRow: existing.specRow !== undefined ? existing.specRow : null,
    provisional: existing.provisional !== undefined ? existing.provisional : true,
    ...(entry.entries ? { entries: entry.entries } : {}),
  };
}

export function mergeCurated(newRows, oldRows = []) {
  const curatedMap = new Map(oldRows.map((r) => [r.id, r]));
  return newRows.map((row) => {
    const cur = curatedMap.get(row.id);
    if (!cur) return row;
    return {
      ...row,
      class: cur.class || row.class,
      kind: cur.kind !== undefined ? cur.kind : row.kind,
      note: cur.note !== undefined ? cur.note : row.note,
      specRow: cur.specRow !== undefined ? cur.specRow : row.specRow,
      provisional: cur.provisional !== undefined ? cur.provisional : row.provisional,
    };
  });
}

export function compareRows(liveRows, jsonRows) {
  const liveMap = new Map(liveRows.map((r) => [r.id, r]));
  const jsonMap = new Map(jsonRows.map((r) => [r.id, r]));
  const diffs = [];

  for (const [id, live] of liveMap) {
    const j = jsonMap.get(id);
    if (!j) {
      diffs.push(`신규 행 발견 (JSON에 없음): ${id}`);
    } else {
      if (JSON.stringify(live.writes) !== JSON.stringify(j.writes)) {
        diffs.push(`writes 불일치 (${id}): live=[${live.writes}] vs json=[${j.writes}]`);
      }
      if (live.viaBestEffort !== j.viaBestEffort) {
        diffs.push(`viaBestEffort 불일치 (${id}): live=${live.viaBestEffort} vs json=${j.viaBestEffort}`);
      }
    }
  }

  for (const [id] of jsonMap) {
    if (!liveMap.has(id)) {
      diffs.push(`삭제된 행 (코드에 없음): ${id}`);
    }
  }

  return diffs;
}
