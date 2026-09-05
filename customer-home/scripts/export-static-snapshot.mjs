import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const sharedDir = path.join(rootDir, "shared");
const snapshotFile = path.join(sharedDir, "staticSnapshot.json");

export async function exportStaticSnapshot() {
  let firestore = null;
  try {
    const { firestore: fsInstance } = await import("../server/_core/firestore.js");
    firestore = fsInstance;
  } catch (err) {
    // offline or without server context
  }

  let faqList = [
    {
      question: "렌탈 접수 후 설치까지 얼마나 걸리나요?",
      answer: "16시 이전 접수 건은 익영업일에 전담 설치 기사가 사전 연락 후 희망하시는 일시에 맞춰 무상 방문 설치를 진행합니다.",
      category: "설치/배송",
    },
    {
      question: "약정 기간과 소유권 이전 기준은 어떻게 되나요?",
      answer: "기본 약정 기간은 3년~5년이며, 의무 사용 기간 종료 후 5년 도래 시 고객님께 제품 소유권이 무상으로 이전됩니다.",
      category: "계약/약정",
    },
    {
      question: "제휴카드 할인 혜택은 중복 적용 가능한가요?",
      answer: "코웨이 제휴카드 전월 실적 충족 시 매월 최대 15,000원~25,000원의 청구 할인 혜택이 렌탈료에서 자동 차감 적용됩니다.",
      category: "요금/할인",
    },
    {
      question: "정기 필터 교체 및 하트(HEART) 서비스는 무상인가요?",
      answer: "렌탈 기간 동안 코디네이터 방문 점검 및 HEART 살균 케어, 정기 필터 교체 서비스가 전액 무상으로 제공됩니다.",
      category: "케어/점검",
    },
  ];

  let businessInfo = {
    name: "코웨이 공식대리점",
    phone: "1588-5200",
    representative: "코웨이 공식 파트너스",
    businessNumber: "123-45-67890",
    address: "서울특별시 중구 통일로 10",
  };

  let categoryPriceRanges = [
    { category: "purifier", name: "정수기", minMonthlyFee: 19900, maxMonthlyFee: 45900, registrationFee: 0, installFee: 0 },
    { category: "air", name: "공기청정기", minMonthlyFee: 15900, maxMonthlyFee: 38900, registrationFee: 0, installFee: 0 },
    { category: "bidet", name: "비데", minMonthlyFee: 12900, maxMonthlyFee: 26900, registrationFee: 0, installFee: 0 },
    { category: "softener", name: "연수기", minMonthlyFee: 21000, maxMonthlyFee: 32000, registrationFee: 0, installFee: 0 },
    { category: "mattress", name: "매트리스", minMonthlyFee: 28900, maxMonthlyFee: 59900, registrationFee: 0, installFee: 0 },
    { category: "massage", name: "안마의자", minMonthlyFee: 49900, maxMonthlyFee: 99000, registrationFee: 0, installFee: 0 },
  ];

  if (firestore) {
    try {
      const faqSnap = await firestore.collection("systemConfigs").doc("faq").get();
      if (faqSnap.exists && Array.isArray(faqSnap.data()?.items)) {
        faqList = faqSnap.data().items;
      }
    } catch {}

    try {
      const bizSnap = await firestore.collection("systemConfigs").doc("businessInfo").get();
      if (bizSnap.exists && bizSnap.data()) {
        businessInfo = { ...businessInfo, ...bizSnap.data() };
      }
    } catch {}

    try {
      const prodSnap = await firestore.collection("products").limit(100).get();
      if (prodSnap && !prodSnap.empty) {
        const catMap = new Map();
        prodSnap.docs.forEach((doc) => {
          const d = doc.data();
          if (!d || d.status === "discontinued") return;
          const cat = d.category || "etc";
          const fee = d.monthlyFee || 0;
          if (fee <= 0) return;
          if (!catMap.has(cat)) {
            catMap.set(cat, { category: cat, name: d.categoryName || cat, minMonthlyFee: fee, maxMonthlyFee: fee, registrationFee: 0, installFee: 0 });
          } else {
            const cur = catMap.get(cat);
            cur.minMonthlyFee = Math.min(cur.minMonthlyFee, fee);
            cur.maxMonthlyFee = Math.max(cur.maxMonthlyFee, fee);
          }
        });
        if (catMap.size > 0) {
          categoryPriceRanges = Array.from(catMap.values());
        }
      }
    } catch {}
  }

  const snapshotData = {
    updatedAt: new Date().toISOString(),
    organization: businessInfo,
    faq: faqList,
    priceRanges: categoryPriceRanges,
  };

  if (!fs.existsSync(sharedDir)) {
    fs.mkdirSync(sharedDir, { recursive: true });
  }

  fs.writeFileSync(snapshotFile, JSON.stringify(snapshotData, null, 2), "utf8");
  console.log(`✅ [export-static-snapshot] Static snapshot written to ${snapshotFile}`);
  return snapshotData;
}

if (process.argv[1] && process.argv[1].endsWith("export-static-snapshot.mjs")) {
  exportStaticSnapshot()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ [export-static-snapshot] Error:", err);
      process.exit(1);
    });
}
