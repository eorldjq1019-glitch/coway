// customer-home/scripts/officialTypeParse.mjs

/**
 * typeGroups(availAttrcdList)
 * 그룹 이름(korcdnm || cdnm)이 "색상"·"컬러"를 포함하지 않고,
 * sub 값이 2개 이상이며 모두 "사용안함"이 아닌 그룹을 반환:
 * [{ code, name, values: [{ code, label }] }]
 */
export function typeGroups(availAttrcdList) {
  if (!Array.isArray(availAttrcdList)) return [];

  const groups = [];

  for (const item of availAttrcdList) {
    if (!item) continue;
    const upp = item.upp_attrcd || item;
    const groupName = upp.korcdnm || upp.cdnm || "";
    const groupCode = upp.cd || "";

    if (/색상|컬러/i.test(groupName)) {
      continue;
    }

    const rawSubList = Array.isArray(item.sub_attrcd) ? item.sub_attrcd : [];
    const values = [];

    for (const sub of rawSubList) {
      if (!sub) continue;
      const subLabel = sub.korcdnm || sub.cdnm || "";
      const subCode = sub.cd || "";
      values.push({
        code: subCode,
        label: subLabel,
      });
    }

    // sub 값이 2개 이상이어야 함
    if (values.length < 2) {
      continue;
    }

    // 모두 "사용안함"이면 제외 (하나라도 "사용안함"이 아니어야 함)
    const allUnused = values.every((v) => v.label.trim() === "사용안함");
    if (allUnused) {
      continue;
    }

    groups.push({
      code: groupCode,
      name: groupName,
      values,
    });
  }

  return groups;
}

/**
 * typeKeyOfOption(lp, groups)
 * lp.optnattr 코드 중 groups의 sub 코드와 일치하는 것들의 label을 그룹 순서대로 " · "로 이은 문자열(없으면 "").
 */
export function typeKeyOfOption(lp, groups) {
  if (!lp || !Array.isArray(groups) || groups.length === 0) {
    return "";
  }

  const rawAttrs = lp.optnattr || "";
  const attrCodes = new Set(
    typeof rawAttrs === "string"
      ? rawAttrs.split(",").map((s) => s.trim()).filter(Boolean)
      : Array.isArray(rawAttrs)
      ? rawAttrs
      : []
  );

  const matchedLabels = [];

  for (const group of groups) {
    let foundLabel = null;
    for (const val of group.values) {
      if (attrCodes.has(val.code)) {
        foundLabel = val.label;
        break;
      }
    }
    if (foundLabel) {
      matchedLabels.push(foundLabel);
    }
  }

  return matchedLabels.join(" · ");
}

/**
 * buildTypes(lpList, groups)
 * 같은 typeKey 끼리 묶어
 * [{ typeLabel: typeKey 또는 null(그룹 없음), modelCodes: 고유 modelno 목록, optnos: optno 목록, listFee: 첫 항목 monthamt 정수, contractFee: finalmonthamt 정수 }]
 * 그룹이 없으면 1개(typeLabel null, 전체 모델).
 */
export function buildTypes(lpList, groups) {
  if (!Array.isArray(lpList) || lpList.length === 0) {
    return [];
  }

  const activeGroups = Array.isArray(groups) ? groups : [];

  if (activeGroups.length === 0) {
    const modelCodes = Array.from(
      new Set(lpList.map((lp) => lp.modelno).filter(Boolean))
    );
    const optnos = lpList.map((lp) => lp.optno).filter((n) => n != null);
    const firstLp = lpList[0] || {};
    const listFee = firstLp.monthamt != null ? parseInt(firstLp.monthamt, 10) : null;
    const contractFee = firstLp.finalmonthamt != null ? parseInt(firstLp.finalmonthamt, 10) : null;

    return [
      {
        typeLabel: null,
        modelCodes,
        optnos,
        listFee: Number.isFinite(listFee) ? listFee : null,
        contractFee: Number.isFinite(contractFee) ? contractFee : null,
      },
    ];
  }

  const map = new Map();

  for (const lp of lpList) {
    const key = typeKeyOfOption(lp, activeGroups);
    const typeLabel = key === "" ? null : key;

    let entry = map.get(typeLabel);
    if (!entry) {
      const listFee = lp.monthamt != null ? parseInt(lp.monthamt, 10) : null;
      const contractFee = lp.finalmonthamt != null ? parseInt(lp.finalmonthamt, 10) : null;
      entry = {
        typeLabel,
        modelCodes: [],
        optnos: [],
        listFee: Number.isFinite(listFee) ? listFee : null,
        contractFee: Number.isFinite(contractFee) ? contractFee : null,
      };
      map.set(typeLabel, entry);
    }

    if (lp.modelno && !entry.modelCodes.includes(lp.modelno)) {
      entry.modelCodes.push(lp.modelno);
    }
    if (lp.optno != null && !entry.optnos.includes(lp.optno)) {
      entry.optnos.push(lp.optno);
    }
  }

  return Array.from(map.values());
}
