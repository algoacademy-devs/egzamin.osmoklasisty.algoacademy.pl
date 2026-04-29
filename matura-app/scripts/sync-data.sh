#!/bin/sh
# Copy task JSON from the scraper repo into the app's data directory.
# Run: bash scripts/sync-data.sh
# NPM / Windows: package.json runs scripts/sync-data.js (same behaviour).
# Or automatically via: npm run prebuild

SCRAPER_DATA="../matura-scraper/data/processed/matura"
APP_DATA="src/data/tasks"

if [ ! -d "$SCRAPER_DATA" ]; then
  if ls "$APP_DATA"/*.json >/dev/null 2>&1; then
    echo "Scraper not found, but task data already exists in $APP_DATA — skipping sync."
    exit 0
  fi
  echo "ERROR: Scraper data not found at $SCRAPER_DATA"
  echo "Make sure matura-scraper is a sibling directory."
  exit 1
fi

mkdir -p "$APP_DATA"
cp -r "$SCRAPER_DATA/"*.json "$APP_DATA/"
echo "Synced $(ls "$APP_DATA"/*.json | wc -l) task files to $APP_DATA/"

# Optional: per-task arkusz stem PNGs (see matura-scraper extract-arkusz-images).
# When generated under data/assets/matura/<pp|pr>/<year>/arkusz-images/, mirror them into
# public/ for getArkuszTaskImagePublicPath() in the app.
ARKUSZ_ROOT="../matura-scraper/data/assets/matura"
PUBLIC_ARKUSZ="public/arkusz-images"
if [ -d "$ARKUSZ_ROOT" ]; then
  for level in pp pr; do
    if [ ! -d "$ARKUSZ_ROOT/$level" ]; then
      continue
    fi
    for year_dir in "$ARKUSZ_ROOT/$level"/*; do
      [ -d "$year_dir" ] || continue
      imgdir="$year_dir/arkusz-images"
      if [ ! -d "$imgdir" ]; then
        continue
      fi
      year=$(basename "$year_dir")
      mkdir -p "$PUBLIC_ARKUSZ/$level/$year"
      for f in "$imgdir"/*.png; do
        if [ -e "$f" ]; then
          cp -f "$f" "$PUBLIC_ARKUSZ/$level/$year/"
        fi
      done
    done
  done
  if [ -d "$PUBLIC_ARKUSZ" ]; then
    count=$(find "$PUBLIC_ARKUSZ" -name "*.png" 2>/dev/null | wc -l)
    echo "Arkusz task images in public/ (if any): $count PNG file(s)"
  fi
fi
