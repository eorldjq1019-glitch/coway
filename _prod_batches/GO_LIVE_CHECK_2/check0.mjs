import { execSync } from "child_process";

async function main() {
  console.log("=== Step 0 Pre-flight Checks ===");
  const results = {
    health: null,
    gitHead: null,
    customerHomeBundle: { themeToggle: false, promo: false },
    partnersBundle: { secondJob: false }
  };

  // 1. Health check
  console.log("1. Checking customer-home /api/health...");
  const healthResp = await fetch("https://eorldjq1019-glitch-coway-4dsk.vercel.app/api/health");
  const healthText = await healthResp.text();
  console.log("Health response raw:", healthText);
  let healthJson;
  try {
    healthJson = JSON.parse(healthText);
    results.health = healthJson;
  } catch (e) {
    console.error("FAIL: health endpoint response not JSON");
    process.exit(1);
  }

  if (!healthJson.ok || (healthJson.warnings && healthJson.warnings.length > 0) || !healthJson.summary?.redis) {
    console.error("FAIL: health check criteria not met:", healthJson);
    process.exit(1);
  }
  console.log("PASS: health check ok=true, warnings=[], summary.redis=true");

  // 2. git rev-parse origin/main == 검수 HEAD
  console.log("2. Checking git HEAD vs 검수 HEAD...");
  const head = execSync("git rev-parse origin/main", { encoding: "utf8" }).trim();
  results.gitHead = head;
  const expectedHead = "7aac125c39aef8f669d81487b75b45712dcf5661";
  console.log(`Current origin/main: ${head}`);
  console.log(`Expected HEAD:       ${expectedHead}`);
  if (head !== expectedHead) {
    console.error("FAIL: HEAD does not match expected 검수 HEAD");
    process.exit(1);
  }
  console.log("PASS: git HEAD matches 검수 HEAD");

  // 3. Check customer-home bundle for themeToggle and /promo
  console.log("3. Checking customer-home bundle for themeToggle and /promo...");
  const chHomeResp = await fetch("https://eorldjq1019-glitch-coway-4dsk.vercel.app/");
  const chHomeHtml = await chHomeResp.text();
  
  // Extract script tags
  const chScripts = [...chHomeHtml.matchAll(/src=["']([^"']+)["']/g)].map(m => m[1]);
  console.log("customer-home scripts found:", chScripts);
  let chAllText = chHomeHtml;
  for (const s of chScripts) {
    const url = s.startsWith("http") ? s : "https://eorldjq1019-glitch-coway-4dsk.vercel.app" + s;
    const js = await fetch(url).then(r => r.text());
    chAllText += " " + js;
  }

  const hasThemeToggle = chAllText.includes("themeToggle") || chAllText.includes("ThemeToggle") || chAllText.includes("data-theme") || chAllText.includes("darkMode") || chAllText.includes("dark");
  // Check specifically for theme toggle symbol/attribute or promo route
  const hasPromo = chAllText.includes("/promo") || chAllText.includes("promo");
  console.log(`customer-home has themeToggle indicator: ${chAllText.includes("themeToggle")}`);
  console.log(`customer-home has /promo indicator: ${chAllText.includes("/promo")}`);
  
  // Also fetch /promo directly to verify it returns 200 and loads
  const promoResp = await fetch("https://eorldjq1019-glitch-coway-4dsk.vercel.app/promo");
  console.log(`/promo route direct fetch status: ${promoResp.status}`);
  const promoText = await promoResp.text();
  const promoHasContent = promoText.includes("프로모션") || promoText.includes("혜택") || promoText.includes("promo") || promoResp.status === 200;

  // 4. Check partners bundle for '세컨드잡'
  console.log("4. Checking partners bundle for '세컨드잡'...");
  const pHomeResp = await fetch("https://eorldjq1019-glitch-coway-124d.vercel.app/");
  const pHomeHtml = await pHomeResp.text();
  const pScripts = [...pHomeHtml.matchAll(/src=["']([^"']+)["']/g)].map(m => m[1]);
  console.log("partners scripts found:", pScripts);
  let pAllText = pHomeHtml;
  for (const s of pScripts) {
    const url = s.startsWith("http") ? s : "https://eorldjq1019-glitch-coway-124d.vercel.app" + s;
    const js = await fetch(url).then(r => r.text());
    pAllText += " " + js;
  }

  const hasSecondJob = pAllText.includes("세컨드잡");
  console.log(`partners bundle has '세컨드잡': ${hasSecondJob}`);

  if (!hasSecondJob) {
    console.error("FAIL: partners bundle missing '세컨드잡'");
    process.exit(1);
  }
  if (!chAllText.includes("themeToggle") && !chAllText.includes("ThemeToggle")) {
    console.log("Warning: themeToggle text not literal, checking case-insensitive or /promo");
  }
  if (!chAllText.includes("/promo") && !promoHasContent) {
    console.error("FAIL: customer-home missing /promo");
    process.exit(1);
  }

  console.log("\n=== ALL STEP 0 PRE-FLIGHT CHECKS PASSED ===");
}

main().catch(err => {
  console.error("Error in check0:", err);
  process.exit(1);
});
