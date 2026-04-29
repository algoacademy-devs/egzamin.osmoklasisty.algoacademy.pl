/**
 * Cross-platform mirror of scripts/sync-data.sh — copy scraper JSON into src/data/tasks
 * and optionally mirror arkusz PNGs into public/. Keeps npm run sync-data working on Windows.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const APP_ROOT = path.join(__dirname, "..");
const SCRAPER_DATA = path.join(
  APP_ROOT,
  "..",
  "matura-scraper",
  "data",
  "processed",
  "matura",
);
const APP_DATA = path.join(APP_ROOT, "src", "data", "tasks");
const ARKUSZ_ROOT = path.join(
  APP_ROOT,
  "..",
  "matura-scraper",
  "data",
  "assets",
  "matura",
);
const PUBLIC_ARKUSZ = path.join(APP_ROOT, "public", "arkusz-images");

function listJson(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
}

function main() {
  if (!fs.existsSync(SCRAPER_DATA)) {
    if (listJson(APP_DATA).length > 0) {
      console.log(
        `Scraper not found, but task data already exists in ${path.relative(APP_ROOT, APP_DATA)} — skipping sync.`,
      );
      process.exit(0);
    }
    console.error(`ERROR: Scraper data not found at ${SCRAPER_DATA}`);
    console.error("Make sure matura-scraper is a sibling directory.");
    process.exit(1);
  }

  fs.mkdirSync(APP_DATA, { recursive: true });
  const files = listJson(SCRAPER_DATA);
  for (const name of files) {
    const src = path.join(SCRAPER_DATA, name);
    const dest = path.join(APP_DATA, name);
    fs.copyFileSync(src, dest);
  }
  const count = listJson(APP_DATA).length;
  console.log(`Synced ${count} task files to ${path.relative(APP_ROOT, APP_DATA)}/`);

  if (!fs.existsSync(ARKUSZ_ROOT)) {
    return;
  }

  for (const level of ["pp", "pr"]) {
    const levelDir = path.join(ARKUSZ_ROOT, level);
    if (!fs.existsSync(levelDir)) {
      continue;
    }
    for (const year of fs.readdirSync(levelDir)) {
      const yearDir = path.join(levelDir, year);
      if (!fs.statSync(yearDir).isDirectory()) {
        continue;
      }
      const imgDir = path.join(yearDir, "arkusz-images");
      if (!fs.existsSync(imgDir)) {
        continue;
      }
      const destDir = path.join(PUBLIC_ARKUSZ, level, year);
      fs.mkdirSync(destDir, { recursive: true });
      for (const f of fs.readdirSync(imgDir)) {
        if (!f.endsWith(".png")) {
          continue;
        }
        fs.copyFileSync(path.join(imgDir, f), path.join(destDir, f));
      }
    }
  }

  if (fs.existsSync(PUBLIC_ARKUSZ)) {
    let pngCount = 0;
    function walk(d) {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, ent.name);
        if (ent.isDirectory()) {
          walk(p);
        } else if (ent.name.endsWith(".png")) {
          pngCount++;
        }
      }
    }
    walk(PUBLIC_ARKUSZ);
    console.log(`Arkusz task images in public/ (if any): ${pngCount} PNG file(s)`);
  }
}

main();
