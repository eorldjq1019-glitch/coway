import { Timestamp } from "firebase-admin/firestore";

// NOTE: 한 컬렉션 그룹(collectionGroup) 개수에는 같은 이름의 최상위 컬렉션이 섞일 수 있음
export async function runCensus({ db, plan, now = new Date() } = {}) {
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const results = [];

  for (const row of plan) {
    const entry = {
      key: row.key,
      collectionName: row.collectionName,
      isGroup: row.isGroup,
      grade: row.grade,
      copy: row.copy,
      totalDocs: null,
      // changedDocs7d 는 최근 7일 변경 문서 수(하한) — 동일 문서 복수 수정은 1, 삭제는 0
      changedDocs7d: null,
      error: null,
    };

    try {
      const ref = row.isGroup
        ? db.collectionGroup(row.collectionName)
        : db.collection(row.collectionName);

      const totalSnap = await ref.count().get();
      entry.totalDocs = totalSnap.data().count;

      if (row.tsField && row.tsType) {
        let threshold;
        if (row.tsType === "timestamp") {
          threshold = Timestamp.fromDate(sevenDaysAgo);
        } else if (row.tsType === "iso") {
          threshold = sevenDaysAgo.toISOString();
        } else if (row.tsType === "epochMs") {
          threshold = sevenDaysAgo.getTime();
        } else {
          threshold = Timestamp.fromDate(sevenDaysAgo);
        }

        try {
          const changedSnap = await ref.where(row.tsField, ">=", threshold).count().get();
          entry.changedDocs7d = changedSnap.data().count;
        } catch (queryErr) {
          if (queryErr.code === 9 || /index/i.test(queryErr.message)) {
            entry.changedDocs7d = null;
            entry.error = "index";
          } else {
            entry.changedDocs7d = null;
            entry.error = queryErr.message;
          }
        }
      } else {
        entry.changedDocs7d = null;
      }
    } catch (err) {
      entry.error = err.message;
    }

    results.push(entry);
  }

  return results;
}
