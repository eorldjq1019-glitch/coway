/**
 * customer-home/scripts/seedOfficialBannerPlan.mjs
 * 공식 배너 반영 계획 수립 모듈 (순수 함수)
 */
import { toStoreBannerDoc } from "./officialBanners.mjs";

export function officialBannerId(b) {
  if (!b || typeof b !== "object") {
    throw new Error("배너 객체가 필요합니다.");
  }
  if (b.order === undefined || b.order === null || typeof b.order !== "number" || Number.isNaN(b.order)) {
    throw new Error(`배너 order가 없거나 숫자가 아닙니다: ${b.order}`);
  }
  const kind = b.kind || "hero";
  return `official-${kind}-${b.order}`;
}

function normalizeDocsMap(existingDocs) {
  if (!existingDocs) return new Map();
  if (existingDocs instanceof Map) return existingDocs;
  const map = new Map();
  if (Array.isArray(existingDocs)) {
    for (const item of existingDocs) {
      if (!item) continue;
      const id = item.id;
      const data = item.data || item;
      if (id) map.set(id, data);
    }
    return map;
  }
  if (typeof existingDocs === "object") {
    for (const [id, data] of Object.entries(existingDocs)) {
      map.set(id, data || {});
    }
  }
  return map;
}

export function planOfficialBanners(input, existingDocs, options = {}) {
  const banners = Array.isArray(input) ? input : (input && Array.isArray(input.banners) ? input.banners : null);
  if (!banners || banners.length === 0) {
    throw new Error("입력이 비어 있습니다.");
  }
  const existingDocsMap = normalizeDocsMap(existingDocs);
  const now = options?.now || new Date();
  const docBuilder = options?.toStoreBannerDoc || toStoreBannerDoc;

  const seenIds = new Set();
  const upserts = [];
  const skippedForeign = [];

  let newCount = 0;
  let updateCount = 0;
  let unchangedCount = 0;

  for (const b of banners) {
    const docId = officialBannerId(b);
    if (seenIds.has(docId)) {
      throw new Error(`배너 ID 중복: ${docId}`);
    }
    seenIds.add(docId);

    const bannerDoc = docBuilder({ ...b, id: docId }, b.ourProductId, now);
    const fullDoc = {
      ...bannerDoc,
      source: "official-coway",
      updatedAt: now,
    };

    if (existingDocsMap.has(docId)) {
      const existing = existingDocsMap.get(docId) || {};
      if (existing.source !== "official-coway") {
        skippedForeign.push(docId);
        continue;
      }

      const isUnchanged =
        existing.title === fullDoc.title &&
        existing.linkUrl === fullDoc.linkUrl &&
        existing.imageUrl === fullDoc.imageUrl &&
        existing.mobileImageUrl === fullDoc.mobileImageUrl;

      if (isUnchanged) {
        unchangedCount++;
      } else {
        updateCount++;
      }
      upserts.push({ id: docId, data: fullDoc, isNew: false });
    } else {
      newCount++;
      upserts.push({
        id: docId,
        data: {
          ...fullDoc,
          createdAt: now,
        },
        isNew: true,
      });
    }
  }

  const upsertIdSet = new Set(upserts.map((u) => u.id));
  const deletes = [];
  let officialCount = 0;
  for (const [id, doc] of existingDocsMap.entries()) {
    if (doc?.source === "official-coway") {
      officialCount++;
      if (!upsertIdSet.has(id)) {
        deletes.push(id);
      }
    }
  }

  if (officialCount > 0 && deletes.length > officialCount * 0.5 && !options?.allowMassDelete) {
    throw new Error(`대량 삭제 차단: 삭제 예정 공식 배너(${deletes.length}개)가 기존(${officialCount}개)의 50%를 초과합니다 (allowMassDelete 필요).`);
  }

  return {
    upserts,
    deletes,
    skippedForeign,
    stats: {
      newCount,
      updateCount,
      unchangedCount,
      deleteCount: deletes.length,
      skippedForeignCount: skippedForeign.length,
    },
  };
}
