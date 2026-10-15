export function buildOfficialReviewDocs(official, products, { perProduct = 5 } = {}) {
  const docs = [];
  const skipped = { noProduct: 0, noCategory: 0, duplicateRvno: 0, shortBody: 0 };
  const seenRvno = new Set();

  const officialProducts = official?.products || {};

  for (const [ourId, offProd] of Object.entries(officialProducts)) {
    const prodMeta = products[ourId];
    if (!prodMeta) {
      skipped.noProduct += offProd?.reviews?.length || 0;
      continue;
    }
    const category = prodMeta.category;
    if (!category) {
      skipped.noCategory += offProd?.reviews?.length || 0;
      continue;
    }

    const reviews = offProd?.reviews || [];
    let countForProd = 0;

    for (const r of reviews) {
      if (countForProd >= perProduct) break;

      const rawBody = (r.body || "").trim();
      if (rawBody.length < 10) {
        skipped.shortBody++;
        continue;
      }

      if (!r.rvno || seenRvno.has(r.rvno)) {
        skipped.duplicateRvno++;
        continue;
      }

      seenRvno.add(r.rvno);
      countForProd++;

      let parsedRating = Number(r.rating);
      let rating = Number.isFinite(parsedRating) ? Math.floor(parsedRating) : 5;
      if (rating < 1) rating = 1;
      if (rating > 5) rating = 5;

      const title = r.title ? String(r.title).slice(0, 80) : null;
      const body = rawBody.slice(0, 1000);
      const authorMasked = r.authorMasked ? String(r.authorMasked).slice(0, 20) : "구매고객";
      const option = r.option ? String(r.option).slice(0, 80) : null;

      let createdAtIso;
      try {
        const d = r.createdAt ? new Date(r.createdAt) : new Date(0);
        createdAtIso = isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
      } catch {
        createdAtIso = new Date(0).toISOString();
      }

      docs.push({
        id: "official-" + r.rvno,
        data: {
          productId: ourId,
          productCategory: category,
          rating,
          title,
          body,
          authorMasked,
          option,
          createdAt: createdAtIso,
          source: "coway.com",
          sourceUrl: offProd.url || null,
          isSample: false,
          visible: true,
        },
      });
    }
  }

  return { docs, skipped };
}
