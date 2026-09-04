import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, "../client/public/assets");

export async function measureOffset(name) {
  const origPath = path.join(assetsDir, `${name}.jpg`);
  const paddedPath = path.join(assetsDir, `${name}_padded.jpg`);

  const origMeta = await sharp(origPath).metadata();
  const paddedMeta = await sharp(paddedPath).metadata();

  const origBuf = await sharp(origPath).raw().toBuffer();

  let best = { offX: 0, offY: 0, diff: Infinity };

  // Search around expected offset (288, 160)
  for (let offY = 158; offY <= 162; offY++) {
    for (let offX = 286; offX <= 290; offX++) {
      const cropped = await sharp(paddedPath)
        .extract({ left: offX, top: offY, width: origMeta.width, height: origMeta.height })
        .raw()
        .toBuffer();

      let diff = 0;
      // sample every 400th byte
      for (let i = 0; i < origBuf.length; i += 400) {
        diff += Math.abs(origBuf[i] - cropped[i]);
      }

      if (diff < best.diff) {
        best = { offX, offY, diff };
      }
    }
  }

  return {
    name,
    origWidth: origMeta.width,
    origHeight: origMeta.height,
    paddedWidth: paddedMeta.width,
    paddedHeight: paddedMeta.height,
    offX: best.offX,
    offY: best.offY,
    minDiff: best.diff,
  };
}

async function main() {
  console.log("📐 [M39] 도면 여백 오프셋 측정 (measure-floorplan-offset)");
  const targets = ["plan_studio", "plan_tworoom", "plan_84a"];
  const results = [];

  for (const t of targets) {
    const res = await measureOffset(t);
    results.push(res);
    console.log(`  - ${res.name}: padded (${res.paddedWidth}x${res.paddedHeight}) -> orig (${res.origWidth}x${res.origHeight}) | offset: (x: ${res.offX}, y: ${res.offY}) (diff: ${res.minDiff})`);
  }

  const allX = results.every((r) => r.offX === 288);
  const allY = results.every((r) => r.offY === 160);

  if (!allX || !allY) {
    console.error("❌ 오프셋 측정 불일치!");
    process.exit(1);
  }

  console.log("✅ 모든 도면 원본 오프셋 일치: left=288px, top=160px");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
