#!/bin/bash
# Copy task JSON from the scraper repo into the app's data directory.
# Run: bash scripts/sync-data.sh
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
