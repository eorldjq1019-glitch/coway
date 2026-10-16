import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const PRODUCT_URLS = [
  'https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.full.webp',
  'https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/air/p-514a81ab/AP-3021D_bg.full.webp',
  'https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/bidet/p-325e1e48/BAS51-A_bg.full.webp',
  'https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/mattress/p-e82d78c0/CMK-SE01_c-7f1d8c.full.webp',
];

async function fetchProductBuffers() {
  const buffers = [];
  for (const url of PRODUCT_URLS) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.error(`Fetch failed for ${url}: status ${res.status}`);
        process.exit(1);
      }
      const arrayBuf = await res.arrayBuffer();
      buffers.push(Buffer.from(arrayBuf));
    } catch (err) {
      console.error(`Network error fetching ${url}:`, err);
      process.exit(1);
    }
  }
  return buffers;
}

function loadFontBase64(relPath) {
  const absPath = path.resolve(projectRoot, relPath);
  if (!fs.existsSync(absPath)) return '';
  return fs.readFileSync(absPath).toString('base64');
}

export async function buildOgImage() {
  const outDir = path.resolve(projectRoot, 'client/public/og');
  const outFile = path.resolve(outDir, 'og-home.jpg');

  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const boldB64 = loadFontBase64('client/public/fonts/Pretendard-Bold.woff2');
  const regularB64 = loadFontBase64('client/public/fonts/Pretendard-Regular.woff2');

  const fontFaceDeclarations = [
    boldB64
      ? `@font-face {
          font-family: 'Pretendard';
          src: url('data:font/woff2;charset=utf-8;base64,${boldB64}') format('woff2');
          font-weight: 700;
        }`
      : '',
    regularB64
      ? `@font-face {
          font-family: 'Pretendard';
          src: url('data:font/woff2;charset=utf-8;base64,${regularB64}') format('woff2');
          font-weight: 400;
        }`
      : '',
  ].join('\n');

  const productBuffers = await fetchProductBuffers();
  const productSize = 120;
  const gap = 16;
  const startX = 620;
  const startY = 240;

  let discsSvg = '';
  const composites = [];

  for (let i = 0; i < productBuffers.length; i++) {
    const x = startX + i * (productSize + gap);
    const y = startY;
    const cx = x + productSize / 2;
    const cy = y + productSize / 2;
    const r = productSize / 2 + 10;

    discsSvg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" stroke="#EAEAEA" stroke-width="1.5" />\n`;

    const resized = await sharp(productBuffers[i])
      .resize(productSize, productSize, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      })
      .toBuffer();

    composites.push({
      input: resized,
      top: y,
      left: x,
    });
  }

  const svg = `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      ${fontFaceDeclarations}
      .title {
        font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 56px;
        font-weight: 700;
        fill: #111111;
        letter-spacing: -0.02em;
      }
      .sub {
        font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 24px;
        font-weight: 400;
        fill: #555555;
        letter-spacing: -0.01em;
      }
      .foot {
        font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 20px;
        font-weight: 400;
        fill: #777777;
        letter-spacing: -0.01em;
      }
    </style>
  </defs>
  <rect width="100%" height="100%" fill="#FFFFFF" />
  ${discsSvg}
  <text x="72" y="144" class="title">코웨이 공식대리점</text>
  <text x="72" y="216" class="title">온라인 쇼룸</text>
  <text x="72" y="294" class="sub">정수기 · 공기청정기 · 비데 · 매트리스 렌탈 상담</text>
  <text x="72" y="558" class="foot">후불 결제 · 결제 시스템 없음</text>
</svg>`;

  const jpegBuffer = await sharp(Buffer.from(svg))
    .composite(composites)
    .jpeg({ quality: 85 })
    .toBuffer();

  fs.writeFileSync(outFile, jpegBuffer);

  const meta = await sharp(outFile).metadata();
  const stat = fs.statSync(outFile);

  console.log(`Generated: ${outFile}`);
  console.log(`Dimensions: ${meta.width}x${meta.height}`);
  console.log(`Format: ${meta.format}`);
  console.log(`Bytes: ${stat.size} (${(stat.size / 1024).toFixed(2)} KB)`);

  return { outFile, meta, size: stat.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildOgImage().catch((err) => {
    console.error('Error in buildOgImage:', err);
    process.exit(1);
  });
}
