import "dotenv/config";

const url = process.env.SUPABASE_URL || "https://bqgwsellomvlwejzkezx.supabase.co";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "sb_secret_MMfz_vDQZhP4fZzMqCU9wg_TN6Ai2pU";

console.log("🔍 Testing Supabase Connection...");
console.log("   URL:", url);
console.log("   Key Present:", Boolean(key));

try {
  const res = await fetch(`${url}/rest/v1/`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  });

  console.log("📡 Response Status:", res.status, res.statusText);
  if (res.ok || res.status === 404) {
    console.log("✅ [SUCCESS] Supabase Connected Successfully! (HTTP 200/404 Root OK)");
  } else {
    const text = await res.text();
    console.log("⚠️ Response Body:", text);
  }
} catch (err) {
  console.error("❌ Connection failed:", err);
}
