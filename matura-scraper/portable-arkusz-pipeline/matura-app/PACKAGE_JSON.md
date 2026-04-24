# `package.json` script hooks

**Add or merge** these into the existing `"scripts"` object. Do **not** replace the whole `scripts` block — you would drop `build`, `lint`, `test`, etc.

- **`dev`:** prepend the sync, e.g. `node scripts/sync-arkusz-assets.cjs && next dev` (or chain after whatever you run before `next dev`).
- **`prebuild`:** prepend `node scripts/sync-arkusz-assets.cjs &&` to your current `prebuild` if you use one; on Windows without `sh`, avoid copying the `sh scripts/sync-data.sh` line from here unless you have Git Bash or WSL.
- **`sync-arkusz-assets`:** add as a new script (optional but handy).

**Example target shape:**

```json
{
  "scripts": {
    "dev": "node scripts/sync-arkusz-assets.cjs && next dev",
    "prebuild": "node scripts/sync-arkusz-assets.cjs && sh scripts/sync-data.sh",
    "sync-arkusz-assets": "node scripts/sync-arkusz-assets.cjs"
  }
}
```

(Your real `package.json` must still include your other script entries.)

- If you **do not** use `sh` on Windows, replace the `prebuild` line with your platform’s sync, or only run `node scripts/sync-arkusz-assets.cjs` in CI.
- The sync script expects `matura-scraper` as a **sibling** of `matura-app` (path `../matura-scraper/data/assets/matura/...`).

**No new npm dependencies** for the image pipeline (uses plain `<img>` and Node `fs` in the copy script).
