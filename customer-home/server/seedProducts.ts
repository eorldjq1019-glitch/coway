import "dotenv/config";
import { upsertProductCatalogItem } from "./db.js";
import { computeRentalQuote } from "../shared/rentalQuote.js";
import { INITIAL_PRODUCTS } from "./seedProducts.data.js";

export { INITIAL_PRODUCTS };

export async function seedProductCatalog() {
  console.log(`[Seed] Seeding ${INITIAL_PRODUCTS.length} products to database...`);
  for (const item of INITIAL_PRODUCTS) {
    const { rentalPlans, positions, specs, tags, ...base } = item;
    await upsertProductCatalogItem(
      { ...base, specsJson: specs, tagsJson: tags, visible: 1 } as any,
      rentalPlans,
      positions,
      "system"
    );
    if ((item as any).priceTable) {
      computeRentalQuote({ priceTable: (item as any).priceTable, term: 84, careType: "self" });
    }
  }
  console.log("[Seed] Successfully completed product catalog seeding.");
}

// Allow direct CLI execution: node server/seedProducts.ts
if (process.argv[1] && process.argv[1].includes("seedProducts")) {
  seedProductCatalog()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seed] Failed:", err);
      process.exit(1);
    });
}
