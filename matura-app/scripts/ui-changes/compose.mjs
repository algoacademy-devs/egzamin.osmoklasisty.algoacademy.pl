#!/usr/bin/env node
// Side-by-side BEFORE/AFTER comparison composer.
// Usage: node compose.mjs <before.png> <after.png> <out.png> "<title>" <num>
// Output: 1600px wide PNG, white bg, 40px padding, title + arrow + PRZED/PO labels.

import sharp from "sharp";
import path from "node:path";

const [, , beforePath, afterPath, outPath, title, numRaw] = process.argv;
if (!beforePath || !afterPath || !outPath || !title || !numRaw) {
  console.error('usage: compose.mjs <before.png> <after.png> <out.png> "<title>" <num>');
  process.exit(1);
}
const num = String(numRaw);

const PAD = 40;
const MAX_H = 600;
const TITLE_H = 80;
const LABEL_H = 40;
const ARROW_W = 120;
const TARGET_W = 1600;

async function fit(input, height) {
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error("bad image: " + input);
  const ratio = height / meta.height;
  const w = Math.round(meta.width * ratio);
  return { buf: await sharp(input).resize({ height, fit: "contain" }).toBuffer(), w, h: height };
}

const halfImgW = (TARGET_W - PAD * 2 - ARROW_W) / 2;

async function fitToBox(input) {
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error("bad image: " + input);
  const widthRatio = halfImgW / meta.width;
  const heightRatio = MAX_H / meta.height;
  const ratio = Math.min(widthRatio, heightRatio);
  const w = Math.round(meta.width * ratio);
  const h = Math.round(meta.height * ratio);
  return { buf: await sharp(input).resize({ width: w, height: h, fit: "contain" }).toBuffer(), w, h };
}

const before = await fitToBox(beforePath);
const after = await fitToBox(afterPath);
const imagesH = Math.max(before.h, after.h);
const totalH = PAD + TITLE_H + 16 + imagesH + 8 + LABEL_H + PAD;

const titleSvg = Buffer.from(`
<svg width="${TARGET_W}" height="${TITLE_H}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .t { font: bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; fill: #111; }
  </style>
  <text x="${TARGET_W / 2}" y="${TITLE_H / 2 + 10}" text-anchor="middle" class="t">ZMIANA ${num} — ${escapeXml(title)}</text>
</svg>`);

const arrowSvg = Buffer.from(`
<svg width="${ARROW_W}" height="${imagesH}" xmlns="http://www.w3.org/2000/svg">
  <text x="${ARROW_W / 2}" y="${imagesH / 2 + 28}" text-anchor="middle" font-size="80" fill="#888" font-family="-apple-system, sans-serif">→</text>
</svg>`);

const labelsSvg = Buffer.from(`
<svg width="${TARGET_W}" height="${LABEL_H}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .l { font: 600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; letter-spacing: 1.5px; fill: #666; }
  </style>
  <text x="${PAD + halfImgW / 2}" y="${LABEL_H / 2 + 6}" text-anchor="middle" class="l">PRZED</text>
  <text x="${PAD + halfImgW + ARROW_W + halfImgW / 2}" y="${LABEL_H / 2 + 6}" text-anchor="middle" class="l">PO</text>
</svg>`);

const beforeX = PAD + Math.round((halfImgW - before.w) / 2);
const afterX = PAD + halfImgW + ARROW_W + Math.round((halfImgW - after.w) / 2);
const imagesY = PAD + TITLE_H + 16;
const labelsY = imagesY + imagesH + 8;

await sharp({
  create: {
    width: TARGET_W,
    height: totalH,
    channels: 3,
    background: { r: 255, g: 255, b: 255 },
  },
})
  .composite([
    { input: titleSvg, top: PAD, left: 0 },
    { input: before.buf, top: imagesY + Math.round((imagesH - before.h) / 2), left: beforeX },
    { input: arrowSvg, top: imagesY, left: PAD + halfImgW },
    { input: after.buf, top: imagesY + Math.round((imagesH - after.h) / 2), left: afterX },
    { input: labelsSvg, top: labelsY, left: 0 },
  ])
  .png()
  .toFile(outPath);

console.log(`composed: ${path.basename(outPath)}  (${TARGET_W}×${totalH})`);

function escapeXml(s) {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
}
