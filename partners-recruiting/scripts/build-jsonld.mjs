import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const indexPath = path.join(rootDir, "client", "index.html");
const faqFallbackPath = path.join(rootDir, "client", "src", "data", "faqFallback.ts");

export function buildFaqJsonLd() {
  const tsContent = fs.readFileSync(faqFallbackPath, "utf8");
  const match = tsContent.match(/export const fallbackFaqs:\s*FaqItem\[\]\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) throw new Error("Could not parse fallbackFaqs from faqFallback.ts");

  const faqs = eval(`(${match[1]})`);
  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  const scriptTag = `<script type="application/ld+json" id="faq-jsonld">\n    ${JSON.stringify(faqPage, null, 4).replace(/</g, "\\u003c").split("\n").join("\n    ")}\n    </script>`;

  let html = fs.readFileSync(indexPath, "utf8");
  const placeholderRegex = new RegExp("<!-- FAQ_JSONLD_PLACEHOLDER -->[\\s\\S]*?<\\/script>");
  const idRegex = new RegExp('<script type="application/ld\\+json" id="faq-jsonld">[\\s\\S]*?<\\/script>');
  if (html.includes("<!-- FAQ_JSONLD_PLACEHOLDER -->")) {
    html = html.replace(placeholderRegex, `<!-- FAQ_JSONLD_PLACEHOLDER -->\n    ${scriptTag}`);
  } else if (html.includes('<script type="application/ld+json" id="faq-jsonld">')) {
    html = html.replace(idRegex, scriptTag);
  } else {
    const parts = html.split('<script type="application/ld+json">');
    if (parts.length >= 3) {
      const rest = parts[2].substring(parts[2].indexOf("</script>") + 9);
      html = parts[0] + '<script type="application/ld+json">' + parts[1] + `<!-- FAQ_JSONLD_PLACEHOLDER -->\n    ${scriptTag}` + rest;
    }
  }

  fs.writeFileSync(indexPath, html, "utf8");
  console.log("✅ [build-jsonld] FAQ JSON-LD injected into index.html from faqFallback.ts");
}

if (process.argv[1] && process.argv[1].endsWith("build-jsonld.mjs")) {
  buildFaqJsonLd();
}
