import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

describe('OG1 link preview image and site name replacement', () => {
  const ogImagePath = path.resolve(__dirname, '../client/public/og/og-home.jpg');
  const indexPath = path.resolve(__dirname, '../client/index.html');

  it('og-home.jpg exists, is JPEG 1200x630, and is within 300KB', async () => {
    expect(fs.existsSync(ogImagePath)).toBe(true);

    const stat = fs.statSync(ogImagePath);
    expect(stat.size).toBeLessThanOrEqual(300 * 1024);

    const meta = await sharp(ogImagePath).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });

  it('left half (text area) has non-zero pixel standard deviation', async () => {
    const leftHalf = await sharp(ogImagePath)
      .extract({ left: 0, top: 0, width: 600, height: 630 })
      .stats();

    const hasStdDev = leftHalf.channels.some((c) => c.stdev > 0);
    expect(hasStdDev).toBe(true);
    expect(leftHalf.channels[0].stdev).toBeGreaterThan(0);
  });

  it('index.html og:image ends with /og/og-home.jpg and does not contain slide3_84a in og meta', () => {
    const html = fs.readFileSync(indexPath, 'utf-8');

    const ogImageMatch = html.match(
      /<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/,
    );
    expect(ogImageMatch).not.toBeNull();
    expect(ogImageMatch?.[1].endsWith('/og/og-home.jpg')).toBe(true);

    const ogMetas = html.match(/<meta[^>]*property=["']og:[^"']*["'][^>]*>/g) ?? [];
    for (const metaTag of ogMetas) {
      expect(metaTag).not.toContain('slide3_84a');
    }
  });

  it("index.html og:site_name is '코웨이 공식대리점'", () => {
    const html = fs.readFileSync(indexPath, 'utf-8');

    const siteNameMatch = html.match(
      /<meta\s+property=["']og:site_name["']\s+content=["']([^"']+)["']/,
    );
    expect(siteNameMatch).not.toBeNull();
    expect(siteNameMatch?.[1]).toBe('코웨이 공식대리점');
  });

  it("index.html does not contain forbidden keyword '파트너스'", () => {
    const html = fs.readFileSync(indexPath, 'utf-8');
    expect(html).not.toContain('파트너스');
  });
});
