#!/usr/bin/env node
// Mobile screenshot helper.
// Usage: node screenshot.mjs <url> <outfile> [selector] [waitMs]
//   url       — absolute URL (e.g. http://localhost:3001/zadania)
//   outfile   — absolute path for PNG output
//   selector  — optional CSS selector; clips to the element bbox
//   waitMs    — optional extra delay before screenshot (ms, default 600)

import { chromium } from "playwright";
import path from "node:path";

const [, , url, out, selector, waitMsRaw] = process.argv;
if (!url || !out) {
  console.error("usage: screenshot.mjs <url> <outfile> [selector] [waitMs]");
  process.exit(1);
}
const waitMs = waitMsRaw ? Number(waitMsRaw) : 600;

const VIEWPORT = process.env.VIEWPORT === "desktop" ? "desktop" : "mobile";
const browser = await chromium.launch();
const context = await browser.newContext(
  VIEWPORT === "desktop"
    ? {
        viewport: { width: 1280, height: 900 },
        deviceScaleFactor: 2,
        isMobile: false,
        hasTouch: false,
      }
    : {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      },
);

// Pre-seed localStorage via INIT_LS env (JSON object: { key: jsonValueString }).
// Each value is itself JSON-stringified once (matches writeLocal in feed-storage).
if (process.env.INIT_LS) {
  const entries = JSON.parse(process.env.INIT_LS);
  await context.addInitScript((map) => {
    for (const [k, v] of Object.entries(map)) {
      try { window.localStorage.setItem(k, v); } catch {}
    }
  }, entries);
}

const page = await context.newPage();
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForLoadState("load", { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(waitMs);

// CLIP="x,y,w,h" — clip to a rectangle (post-page-load, in CSS pixels).
const clipEnv = process.env.CLIP;
let clip = clipEnv
  ? Object.fromEntries(
      ["x", "y", "width", "height"].map((k, i) => [k, Number(clipEnv.split(",")[i])]),
    )
  : null;

// ANCHOR="<text>" + ANCHOR_PAD="left,top,right,bottom" — find an element by
// text, scroll into view, clip a rect around its bbox with optional padding.
// Overrides CLIP when set.
if (process.env.ANCHOR) {
  const anchor = page.locator(`text=${process.env.ANCHOR}`).first();
  await anchor.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const bbox = await anchor.boundingBox();
  if (!bbox) {
    console.error(`anchor not found: ${process.env.ANCHOR}`);
    await browser.close();
    process.exit(2);
  }
  const pad = (process.env.ANCHOR_PAD || "20,20,20,20").split(",").map(Number);
  const [pl, pt, pr, pb] = pad;
  clip = {
    x: Math.max(0, bbox.x - pl),
    y: Math.max(0, bbox.y - pt),
    width: bbox.width + pl + pr,
    height: bbox.height + pt + pb,
  };
}

if (selector) {
  const el = await page.$(selector);
  if (!el) {
    console.error(`selector not found: ${selector}`);
    await browser.close();
    process.exit(2);
  }
  await el.screenshot({ path: out, omitBackground: false });
} else if (clip) {
  await page.screenshot({ path: out, clip, omitBackground: false });
} else {
  await page.screenshot({ path: out, fullPage: false, omitBackground: false });
}

await browser.close();
console.log(`saved: ${path.basename(out)}`);
