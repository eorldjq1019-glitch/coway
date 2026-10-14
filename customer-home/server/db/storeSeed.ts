import fs from "node:fs";
import path from "node:path";
import { firestore } from "../_core/firestore.js";
import { CATEGORY_LABELS } from "../../shared/categoryLabels.js";
import type { StoreCategory, StoreReview } from "../../shared/storeTypes.js";

export const SEED_ROOT_CATEGORIES = [
  { slug: "water-care", name: "정수기", order: 0, subSlugs: ["purifier", "softener"] },
  { slug: "air-care", name: "공기·청정", order: 1, subSlugs: ["air", "humidifier", "dehumidifier", "aircon", "style"] },
  { slug: "body-care", name: "비데", order: 2, subSlugs: ["bidet"] },
  { slug: "sleep-care", name: "수면·안마", order: 3, subSlugs: ["mattress", "onebody", "bed-frame", "massage", "massage-bed"] },
  { slug: "kitchen-life", name: "주방·생활", order: 4, subSlugs: ["induction", "food-waste"] },
] as const;

export function buildSeedCategories(): StoreCategory[] {
  const result: StoreCategory[] = [];
  for (const root of SEED_ROOT_CATEGORIES) {
    const rootCats = root.subSlugs.map((s) => CATEGORY_LABELS[s]);
    result.push({
      id: root.slug,
      slug: root.slug,
      name: root.name,
      parentId: null,
      order: root.order,
      visible: true,
      productCategories: rootCats,
      includeProductIds: [],
      excludeProductIds: [],
      createdAt: new Date("2026-10-01T00:00:00Z"),
      updatedAt: new Date("2026-10-01T00:00:00Z"),
    });

    root.subSlugs.forEach((subSlug, idx) => {
      const label = CATEGORY_LABELS[subSlug];
      result.push({
        id: subSlug,
        slug: subSlug,
        name: label,
        parentId: root.slug,
        order: idx,
        visible: true,
        productCategories: [label],
        includeProductIds: [],
        excludeProductIds: [],
        createdAt: new Date("2026-10-01T00:00:00Z"),
        updatedAt: new Date("2026-10-01T00:00:00Z"),
      });
    });
  }
  return result;
}

const REVIEW_SAMPLES: Array<{ cat: string; rating: number; author: string; body: string }> = [
  { cat: "정수기", rating: 5, author: "김*진", body: "가로 폭이 슬림해서 주방 조리 공간이 훨씬 넓어졌어요. 냉수 온도도 일정하고 필터 관리가 편합니다." },
  { cat: "정수기", rating: 5, author: "이*현", body: "아이 분유 탈 때 온수 온도 조절이 세밀해서 정말 편리해요. 물맛도 깔끔하고 디자인이 단정합니다." },
  { cat: "정수기", rating: 4, author: "박*우", body: "직수형이라 위생 걱정 없이 쓰고 있습니다. 추출 소음도 거의 없고 싱크대와 깔끔하게 잘 어울려요." },
  { cat: "연수기", rating: 5, author: "정*수", body: "샤워할 때 물이 확실히 부드러워진 게 느껴집니다. 환절기 피부 건조감이 덜해서 온 가족이 만족해요." },
  { cat: "공기청정기", rating: 5, author: "최*영", body: "거실 공기 상태가 디스플레이에 직관적으로 보여서 안심돼요. 취침 모드로 두면 정말 조용합니다." },
  { cat: "공기청정기", rating: 5, author: "강*호", body: "반려동물 털과 냄새를 잘 잡아줘서 공기가 상쾌합니다. 필터 교체 알림도 제때 와서 쓰기 편해요." },
  { cat: "가습기", rating: 4, author: "조*아", body: "겨울철 방 안 습도를 쾌적하게 유지해 줘서 목 칼칼함이 사라졌습니다. 물통 청소도 간편해요." },
  { cat: "제습기", rating: 5, author: "윤*민", body: "장마철 빨래 건조할 때 필수품이 되었어요. 물통 비우기도 쉽고 바퀴가 달려 방마다 이동하기 좋아요." },
  { cat: "비데", rating: 5, author: "장*서", body: "노즐 자동 살균 기능이 있어 위생적이고 수압도 부드러워요. 방수 등급이 높아 물청소하기 수월합니다." },
  { cat: "비데", rating: 4, author: "임*원", body: "변좌 온열 기능이 금방 따뜻해져서 좋습니다. 슬림한 디자인이라 화장실 인테리어와 자연스럽습니다." },
  { cat: "비데", rating: 5, author: "한*지", body: "버튼 조작이 직관적이라 어르신들도 바로 사용하시네요. 절전 모드 덕분에 전기세 부담도 적습니다." },
  { cat: "비데", rating: 5, author: "오*혁", body: "설치 기사님도 친절하셨고 설치 후 물 샘 없이 완벽하게 작동합니다. 온수 공급이 끊기지 않아 편해요." },
  { cat: "매트리스", rating: 5, author: "서*준", body: "허리를 탄탄하게 받쳐줘서 아침에 일어날 때 몸이 훨씬 개운합니다. 주기적 케어 서비스도 든든해요." },
  { cat: "매트리스", rating: 5, author: "신*경", body: "토퍼 교체형이라 위생적으로 오래 쓸 수 있을 것 같아요. 누웠을 때 체압 분산이 잘 되는 느낌입니다." },
  { cat: "안마의자", rating: 5, author: "권*훈", body: "퇴근 후 20분 코스 받고 나면 뭉친 어깨가 한결 가볍습니다. 체형 자동 인식도 정확해서 온 가족이 써요." },
  { cat: "안마베드", rating: 4, author: "황*린", body: "누워서 척추 라인을 따라 온열 마사지를 받으니 피로가 싹 풀려요. 접어두면 공간 차지도 적습니다." },
  { cat: "인덕션", rating: 5, author: "안*찬", body: "화력이 강해서 조리 시간이 절반으로 줄었어요. 상판 청소가 너무 쉬워서 주방 관리가 즐거워졌습니다." },
  { cat: "인덕션", rating: 4, author: "송*은", body: "타이머와 안전 잠금장치가 잘 되어 있어 안심하고 씁니다. 터치 반응도 빠르고 소음도 적은 편이에요." },
  { cat: "음식물처리기", rating: 5, author: "전*태", body: "냄새와 초파리 걱정이 완전히 사라졌습니다. 건조 분쇄된 결과물 부피가 작아서 버리기도 수월해요." },
  { cat: "음식물처리기", rating: 5, author: "홍*주", body: "소음이 거의 들리지 않아 밤에 돌려도 괜찮습니다. 주방 필수 가전 1순위로 주변에 추천하고 있어요." },
];

export function buildSeedReviews(): StoreReview[] {
  return REVIEW_SAMPLES.map((r, i) => {
    const num = String(i + 1).padStart(2, "0");
    const day = String(1 + (i % 14)).padStart(2, "0");
    return {
      id: `sample-${num}`,
      productCategory: r.cat,
      rating: r.rating,
      authorMasked: r.author,
      body: r.body,
      isSample: true,
      visible: true,
      createdAt: `2026-10-${day}T10:00:00.000Z`,
    };
  });
}

export async function backupCollection(collectionName: string, backupDir: string): Promise<string> {
  fs.mkdirSync(backupDir, { recursive: true });
  const snap = await firestore.collection(collectionName).limit(1000).get();
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const timeStr = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `${collectionName}-${timeStr}.json`;
  const fullPath = path.join(backupDir, fileName);
  fs.writeFileSync(fullPath, JSON.stringify(docs, null, 2), "utf8");
  return fullPath;
}

export async function applySeedDocs(
  collectionName: string,
  docs: Array<{ id: string; [key: string]: any }>
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const doc of docs) {
    const ref = firestore.collection(collectionName).doc(doc.id);
    try {
      await ref.create(doc);
      created++;
    } catch (err: any) {
      if (err?.code === 6 || err?.code === "already-exists" || String(err?.message).includes("ALREADY_EXISTS")) {
        skipped++;
      } else {
        throw err;
      }
    }
  }
  return { created, skipped };
}
