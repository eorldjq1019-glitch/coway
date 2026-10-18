import { Timestamp, FieldPath } from "firebase-admin/firestore";

export const scenarios = [
  {
    name: "where_eq",
    input: { setup: [{ id: "doc1", category: "A", val: 10 }, { id: "doc2", category: "B", val: 20 }, { id: "doc3", category: "A", val: 30 }], query: "where('category', '==', 'A')" },
    op: (col) => col.where("category", "==", "A").get(),
  },
  {
    name: "where_in_3",
    input: { setup: [{ id: "doc1", tag: "alpha" }, { id: "doc2", tag: "beta" }, { id: "doc3", tag: "gamma" }, { id: "doc4", tag: "delta" }], query: "where('tag', 'in', ['alpha', 'gamma', 'delta'])" },
    op: (col) => col.where("tag", "in", ["alpha", "gamma", "delta"]).get(),
  },
  {
    name: "where_range_inequality",
    input: { setup: [{ id: "doc1", score: 10 }, { id: "doc2", score: 20 }, { id: "doc3", score: 30 }, { id: "doc4", score: 40 }, { id: "doc5", score: 50 }], query: "where('score', '>=', 20).where('score', '<=', 40)" },
    op: (col) => col.where("score", ">=", 20).where("score", "<=", 40).get(),
  },
  {
    name: "where_not_equal_null",
    input: { setup: [{ id: "doc1", note: "valid note" }, { id: "doc2", note: null }, { id: "doc3", other: 123 }], query: "where('note', '!=', null)" },
    op: (col) => col.where("note", "!=", null).get(),
  },
  {
    name: "orderby_asc",
    input: { setup: [{ id: "doc1", rank: 30 }, { id: "doc2", rank: 10 }, { id: "doc3", rank: 20 }], query: "orderBy('rank', 'asc')" },
    op: (col) => col.orderBy("rank", "asc").get(),
  },
  {
    name: "orderby_desc",
    input: { setup: [{ id: "doc1", rank: 30 }, { id: "doc2", rank: 10 }, { id: "doc3", rank: 20 }], query: "orderBy('rank', 'desc')" },
    op: (col) => col.orderBy("rank", "desc").get(),
  },
  {
    name: "orderby_default_doc_id",
    input: { setup: [{ id: "z_doc", status: "active" }, { id: "a_doc", status: "active" }, { id: "m_doc", status: "active" }], query: "where('status', '==', 'active')" },
    op: (col) => col.where("status", "==", "active").get(),
  },
  {
    name: "orderby_inequality_combo",
    input: { setup: [{ id: "doc1", age: 25 }, { id: "doc2", age: 20 }, { id: "doc3", age: 30 }, { id: "doc4", age: 15 }], query: "where('age', '>=', 20).orderBy('age', 'asc').orderBy(FieldPath.documentId(), 'asc')" },
    op: (col) => col.where("age", ">=", 20).orderBy("age", "asc").orderBy(FieldPath.documentId(), "asc").get(),
  },
  {
    name: "limit_query",
    input: { setup: [{ id: "doc1", seq: 1 }, { id: "doc2", seq: 2 }, { id: "doc3", seq: 3 }, { id: "doc4", seq: 4 }], query: "orderBy('seq', 'asc').limit(2)" },
    op: (col) => col.orderBy("seq", "asc").limit(2).get(),
  },
  {
    name: "select_fields",
    input: { setup: [{ id: "doc1", a: 1, b: 2, c: 3, d: 4 }], query: "select('a', 'c')" },
    op: (col) => col.select("a", "c").get(),
  },
  {
    name: "set_merge_nested",
    input: { initial: { profile: { name: "Kim", meta: { established: 1989, city: "Seoul" } }, count: 10 }, mergeData: { profile: { meta: { city: "Guro" }, lead: "Lee" }, status: "active" } },
    setup: async (col, db, input) => { await col.doc("doc1").set(input.initial); },
    op: async (col, db, input) => { await col.doc("doc1").set(input.mergeData, { merge: true }); return col.doc("doc1").get(); },
  },
  {
    name: "set_overwrite",
    input: { initial: { oldA: 1, oldB: 2 }, overwriteData: { newX: 99 } },
    setup: async (col, db, input) => { await col.doc("doc1").set(input.initial); },
    op: async (col, db, input) => { await col.doc("doc1").set(input.overwriteData); return col.doc("doc1").get(); },
  },
  {
    name: "update_dot_path",
    input: { initial: { a: { b: { c: 1, d: 2 } }, other: "keep" }, updateData: { "a.b.c": 99 } },
    setup: async (col, db, input) => { await col.doc("doc1").set(input.initial); },
    op: async (col, db, input) => { await col.doc("doc1").update(input.updateData); return col.doc("doc1").get(); },
  },
  {
    name: "update_nonexistent_doc_error",
    input: { docId: "no_such_doc_123", updateData: { x: 1 } },
    op: (col, db, input) => col.doc(input.docId).update(input.updateData),
  },
  {
    name: "delete_then_get",
    input: { setup: [{ id: "doc1", temporary: true }] },
    op: async (col) => { await col.doc("doc1").delete(); return col.doc("doc1").get(); },
  },
  {
    name: "add_auto_id_format",
    input: { data: { created: "via_add" } },
    op: async (col, db, input) => {
      const ref = await col.add(input.data);
      const snap = await ref.get();
      return { idLength: ref.id.length, isAlphanumeric: /^[A-Za-z0-9]{20}$/.test(ref.id), exists: snap.exists, data: snap.data() };
    },
  },
  {
    name: "batch_multiple_writes",
    input: { setup: [{ id: "b_upd", val: 1 }, { id: "b_del", val: 2 }] },
    op: async (col, db) => {
      const b = db.batch();
      b.set(col.doc("b_set"), { val: 3 });
      b.update(col.doc("b_upd"), { val: 10 });
      b.delete(col.doc("b_del"));
      await b.commit();
      const [s1, s2, s3] = await Promise.all([col.doc("b_set").get(), col.doc("b_upd").get(), col.doc("b_del").get()]);
      return { b_set: { exists: s1.exists, data: s1.data() }, b_upd: { exists: s2.exists, data: s2.data() }, b_del: { exists: s3.exists, data: s3.data() ?? null } };
    },
  },
  {
    name: "subcollection_path",
    input: { parent: "p1", child: "c1", data: { subVal: 100 } },
    op: async (col, db, input) => {
      const sub = col.doc(input.parent).collection("items");
      await sub.doc(input.child).set(input.data);
      const snap = await sub.doc(input.child).get();
      return { id: snap.id, path: snap.ref.path, exists: snap.exists, data: snap.data() };
    },
  },
  {
    name: "data_types_roundtrip",
    input: { setup: [{ id: "doc1", num_int: 42, num_float: 3.14, num_neg: -100, zero: 0, str: "hello", unicode: "코웨이 🚀", t: true, f: false, n: null, arr: [1, "a", true], objs: [{ k: 1 }], map: { deep: { v: 9 } } }] },
    op: (col) => col.doc("doc1").get(),
  },
  {
    name: "timestamp_roundtrip",
    input: { seconds: 1700000000, nanoseconds: 123000000 },
    setup: async (col, db, input) => { await col.doc("doc1").set({ eventAt: new Timestamp(input.seconds, input.nanoseconds) }); },
    op: (col) => col.doc("doc1").get(),
  },
  {
    name: "max_safe_integer",
    input: { setup: [{ id: "doc1", maxSafe: Number.MAX_SAFE_INTEGER, minSafe: Number.MIN_SAFE_INTEGER }] },
    op: (col) => col.doc("doc1").get(),
  },
  {
    name: "where_in_31_error",
    input: { count: 31 },
    op: (col) => col.where("v", "in", Array.from({ length: 31 }, (_, i) => i)).get(),
  },
  {
    name: "batch_501_error",
    input: { count: 501 },
    op: async (col, db) => {
      const b = db.batch();
      for (let i = 0; i < 501; i++) b.set(col.doc("doc_" + i), { i });
      const res = await b.commit();
      return { count: res.length, status: "committed_in_emulator" };
    },
  },
  {
    name: "nonexistent_doc_get",
    input: { id: "missing_doc_xyz" },
    op: (col, db, input) => col.doc(input.id).get(),
  },
  {
    name: "query_snapshot_properties",
    input: { setup: [{ id: "doc_a", x: 10 }, { id: "doc_b", x: 20 }] },
    op: async (col) => {
      const s = await col.orderBy("x", "asc").get();
      return { size: s.size, empty: s.empty, docs: s.docs.map((d) => ({ id: d.id, path: d.ref.path, data: d.data() })) };
    },
  },
  {
    name: "query_snapshot_empty",
    input: { empty: true },
    op: async (col) => {
      const s = await col.get();
      return { size: s.size, empty: s.empty, docs: s.docs.map((d) => ({ id: d.id, path: d.ref.path, data: d.data() })) };
    },
  },
  {
    name: "where_multiple_equality",
    input: { setup: [{ id: "doc1", dept: "sales", level: 1 }, { id: "doc2", dept: "sales", level: 2 }, { id: "doc3", dept: "dev", level: 1 }] },
    op: (col) => col.where("dept", "==", "sales").where("level", "==", 1).get(),
  },
  {
    name: "limit_greater_than_total",
    input: { setup: [{ id: "doc1", val: 1 }, { id: "doc2", val: 2 }] },
    op: (col) => col.orderBy("val", "asc").limit(10).get(),
  },
];
