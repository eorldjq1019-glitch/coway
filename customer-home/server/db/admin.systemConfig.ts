import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";
import { cachedPublicRead, invalidatePublicRead } from "./publicReadCache.js";


export type SystemConfiguration = {
  id?: string;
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

// 새 공개 키는 여기 + 클라이언트 소비처에 함께 추가
const PUBLIC_CONFIG_KEYS = new Set([
  "contact",
  "bundle_discount",
  "affiliate_card",
  "business_info",
  "home_video",
  "home_benefits",
  "site_verification",
]);

const AGENT_SAFE_CONFIG_KEYS = new Set(["salesCopy"]);

const NON_SECRET_SUFFIXES = [
  "_enabled",
  "_count",
  "_limit",
  "_days",
  "_label",
  "_title",
  "_name",
  "_desc",
  "_description",
];

const STRONG_SECRET_WORDS = [
  "secret",
  "token",
  "jwt",
  "signing",
  "password",
  "passwd",
  "private",
  "bearer",
  "credential",
  "webhook",
  "dsn",
  "service_account",
  "service_json",
  "access_key",
  "connection_string",
  "upstash",
  "redis",
  "smtp",
  "oauth",
  "gateway_key",
  "_url",
  "_uri",
  "database",
  "mongodb",
  "postgres",
  "pg_",
  "amqp",
  "_pat",
  "encryption",
  "cert",
  "pem",
];

const WEAK_SECRET_WORDS = ["api", "sms", "kakao"];

export function isServerSecretKey(key: string, inputIsSecret?: number): boolean {
  if (inputIsSecret === 1) return true;
  const k = key.toLowerCase();
  if (k.startsWith("llm.")) return true;
  if (NON_SECRET_SUFFIXES.some((s) => k.endsWith(s))) return false;
  if (STRONG_SECRET_WORDS.some((w) => k.includes(w))) return true;
  if (WEAK_SECRET_WORDS.some((w) => k.includes(w))) return true;
  return false;
}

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
  const secretFlag = isServerSecretKey(input.key, input.isSecret) ? 1 : 0;
  const values: InsertSystemConfiguration = {
    key: input.key,
    valueJson: input.valueJson,
    isSecret: secretFlag,
    updatedBy: input.updatedBy,
    updatedAt: new Date(),
  };
  await firestore.collection("systemConfigurations").doc(input.key).set(
    toFirestoreDoc(values as Record<string, unknown>),
    { merge: true }
  );
  await invalidatePublicRead("sysconf");
  return values;
}

export async function loadPublicSysconf(): Promise<{ key: string; valueJson: any }[]> {
  const snapshot = await firestore.collection("systemConfigurations").where("isSecret", "==", 0).get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        key: (data.key as string | undefined) ?? doc.id,
        valueJson: data.valueJson,
        isSecret: (data.isSecret as number | undefined) ?? 0,
      };
    })
    .filter((item) => PUBLIC_CONFIG_KEYS.has(item.id) && item.key === item.id && item.isSecret !== 1 && !isServerSecretKey(item.id))
    .map(({ key, valueJson }) => ({ key, valueJson }));
}

export async function listPublicSystemConfigs(): Promise<{ key: string; valueJson: any }[]> {
  return cachedPublicRead("sysconf:public", loadPublicSysconf);
}


export async function listAgentSafeSystemConfigs(): Promise<{ key: string; valueJson: any }[]> {
  const snapshot = await firestore.collection("systemConfigurations").where("isSecret", "==", 0).get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return { id: doc.id, key: (data.key as string | undefined) ?? doc.id, valueJson: data.valueJson, isSecret: (data.isSecret as number | undefined) ?? 0 };
    })
    .filter((item) => AGENT_SAFE_CONFIG_KEYS.has(item.id) && item.key === item.id && item.isSecret !== 1 && !isServerSecretKey(item.id))
    .map(({ key, valueJson }) => ({ key, valueJson }));
}

export async function listAllSystemConfigs(): Promise<SystemConfiguration[]> {
  const snapshot = await firestore.collection("systemConfigurations").get();
  return snapshot.docs.map((doc) => {
    const data = fromFirestoreDoc<SystemConfiguration>(doc);
    return { ...data, key: data.key ?? doc.id };
  });
}

export async function deleteSystemConfig(key: string): Promise<void> {
  await firestore.collection("systemConfigurations").doc(key).delete();
  await invalidatePublicRead("sysconf");
}
