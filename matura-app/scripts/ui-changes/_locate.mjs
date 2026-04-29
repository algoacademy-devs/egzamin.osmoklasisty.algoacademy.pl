// One-off: print bbox of an element matched by inner text (substring).
// Usage: node _locate.mjs <url> "<text>"
import { chromium } from "playwright";
const [, , url, needle] = process.argv;
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();
if (process.env.INIT_LS) {
  const entries = JSON.parse(process.env.INIT_LS);
  await ctx.addInitScript((m) => {
    for (const [k, v] of Object.entries(m)) {
      try { window.localStorage.setItem(k, v); } catch {}
    }
  }, entries);
}
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForLoadState("load", { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2000);
const loc = page.locator(`text=${needle}`).first();
const bbox = await loc.boundingBox();
console.log(JSON.stringify(bbox));
await browser.close();
