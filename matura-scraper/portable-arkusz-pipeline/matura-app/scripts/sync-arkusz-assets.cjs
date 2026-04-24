/**
 * Copy per-task arkusz PNGs from the scraper tree into Next.js `public/`
 * so URLs like /matura-arkusz/pp/2020/2020_task1_page002.png resolve.
 *
 * Source: ../matura-scraper/data/assets/matura/{pp,pr}/{year}/arkusz-images/*.png
 * Target:  public/matura-arkusz/{pp,pr}/{year}/
 */
const fs = require("fs");
const path = require("path");

const appRoot = path.join(__dirname, "..");
const scraperAssets = path.join(
  appRoot,
  "..",
  "matura-scraper",
  "data",
  "assets",
  "matura"
);
const publicRoot = path.join(appRoot, "public", "matura-arkusz");

function main() {
  if (!fs.existsSync(scraperAssets)) {
    console.warn(
      `[sync-arkusz-assets] Scraper path not found (skip): ${scraperAssets}`
    );
    return;
  }

  const levels = ["pp", "pr"];
  let copied = 0;
  for (const level of levels) {
    const levelPath = path.join(scraperAssets, level);
    if (!fs.existsSync(levelPath)) continue;

    for (const year of fs.readdirSync(levelPath)) {
      const yearPath = path.join(levelPath, year);
      if (!fs.statSync(yearPath).isDirectory()) continue;

      const srcDir = path.join(yearPath, "arkusz-images");
      if (!fs.existsSync(srcDir)) continue;

      const destDir = path.join(publicRoot, level, year);
      fs.mkdirSync(destDir, { recursive: true });

      for (const f of fs.readdirSync(srcDir)) {
        if (!f.toLowerCase().endsWith(".png")) continue;
        const from = path.join(srcDir, f);
        const to = path.join(destDir, f);
        fs.copyFileSync(from, to);
        copied += 1;
      }
    }
  }

  if (copied === 0) {
    console.warn(
      "[sync-arkusz-assets] No PNGs under */arkusz-images — nothing copied."
    );
  } else {
    console.log(
      `[sync-arkusz-assets] Copied ${copied} PNG(s) → public/matura-arkusz/`
    );
  }
}

main();
