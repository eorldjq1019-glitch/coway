import crypto from "node:crypto";
import { importPKCS8, SignJWT } from "jose";

const args = process.argv.slice(2);
const hasConfirm = args.includes("--confirm");
const nonFlagArgs = args.filter((a) => !a.startsWith("--"));
const email = nonFlagArgs[0];
const providedUid = nonFlagArgs[1] || "";

if (!hasConfirm || !email) {
  console.log("Usage: node scripts/set-super-admin.mjs <email> --confirm [uid]");
  console.log("  --confirm   Required confirmation flag to grant super_admin claim");
  console.log("  <email>     Target user email");
  console.log("  [uid]       Optional Firebase UID");
  process.exit(1);
}

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is required");
const account = JSON.parse(raw);
const privateKey = String(account.private_key).replace("BEGINPRIVATEKEY", "BEGIN PRIVATE KEY").replace("ENDPRIVATEKEY", "END PRIVATE KEY");
const now = Math.floor(Date.now() / 1000);
const key = await importPKCS8(privateKey, "RS256");
const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/cloud-platform" })
  .setProtectedHeader({ alg: "RS256", typ: "JWT" })
  .setIssuer(account.client_email)
  .setSubject(account.client_email)
  .setAudience("https://oauth2.googleapis.com/token")
  .setIssuedAt(now)
  .setExpirationTime(now + 300)
  .sign(key);
const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
if (!tokenResponse.ok) throw new Error(`OAuth token failed: ${await tokenResponse.text()}`);
const { access_token: token } = await tokenResponse.json();
const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
let uid = providedUid;
if (!uid) {
  const queryResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${account.project_id}/accounts:query`, { method: "POST", headers, body: JSON.stringify({ email: [email], maxResults: 1 }) });
  if (!queryResponse.ok) throw new Error(`Firebase user lookup failed: ${await queryResponse.text()}`);
  const query = await queryResponse.json();
  uid = query.users?.[0]?.localId || "";
}
if (!uid) throw new Error(`Firebase user not found: ${email}`);
const customAttributes = JSON.stringify({ admin: true, role: "super_admin" });
const updateResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${account.project_id}/accounts:update`, { method: "POST", headers, body: JSON.stringify({ localId: uid, customAttributes }) });
if (!updateResponse.ok) throw new Error(`Firebase claim update failed: ${await updateResponse.text()}`);
const lookupResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${account.project_id}/accounts:lookup`, { method: "POST", headers, body: JSON.stringify({ localId: [uid] }) });
if (!lookupResponse.ok) throw new Error(`Firebase claim verification failed: ${await lookupResponse.text()}`);
const verifiedUser = (await lookupResponse.json()).users?.[0];
const verifiedClaims = JSON.parse(verifiedUser?.customAttributes || "{}");
if (verifiedClaims.admin !== true || verifiedClaims.role !== "super_admin") throw new Error("Firebase claim verification returned unexpected values");
console.log(JSON.stringify({ email, uid, claims: verifiedClaims, updated: true, verified: true }));
