import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

export type SystemConfiguration = {
  key: string;
  valueJson: unknown;
  isSecret: number;
  updatedBy: string;
  updatedAt: Date;
};

export type InsertSystemConfiguration = {
  key: string;
  valueJson: unknown;
  isSecret?: number;
  updatedBy: string;
  updatedAt?: Date;
};

export async function getSystemConfig(key: string): Promise<SystemConfiguration | null> {
  const doc = await firestore.collection("systemConfigurations").doc(key).get();
  if (!doc.exists) return null;
  const data = fromFirestoreDoc<SystemConfiguration>(doc);
  return { ...data, key: data.key ?? doc.id };
}

export async function setSystemConfig(input: {
  key: string;
  valueJson: any;
  isSecret?: number;
  updatedBy: string;
}): Promise<InsertSystemConfiguration> {
  const values: InsertSystemConfiguration = {
    key: input.key,
    valueJson: input.valueJson,
    isSecret: input.isSecret ?? 0,
    updatedBy: input.updatedBy,
    updatedAt: new Date(),
  };
  await firestore.collection("systemConfigurations").doc(input.key).set(
    toFirestoreDoc(values as Record<string, unknown>),
    { merge: true }
  );
  return values;
}

export async function listPublicSystemConfigs(): Promise<{ key: string; valueJson: any }[]> {
  const snapshot = await firestore.collection("systemConfigurations").where("isSecret", "==", 0).get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return { key: (data.key as string | undefined) ?? doc.id, valueJson: data.valueJson };
  });
}

export async function listAllSystemConfigs(): Promise<SystemConfiguration[]> {
  const snapshot = await firestore.collection("systemConfigurations").get();
  return snapshot.docs.map((doc) => {
    const data = fromFirestoreDoc<SystemConfiguration>(doc);
    return { ...data, key: data.key ?? doc.id };
  });
}
