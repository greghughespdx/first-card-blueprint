#!/usr/bin/env sh
# Builds the hosted version (with browser memory) into dist/.
# site/ is the shared source. It never touches browser storage, so it can also be
# served as-is in environments that block storage (the code/link backup still works).
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist"
rm -rf "$OUT"; mkdir -p "$OUT"
cp "$ROOT"/site/index.html "$ROOT"/site/style.css "$ROOT"/site/app.js "$OUT"/
cp "$ROOT"/hosted/storage-local.js "$OUT"/
sed 's#<!--STORAGE_ADAPTER-->#<script src="storage-local.js"></script>#' "$ROOT"/site/index.html > "$OUT"/index.html
echo "Built $OUT"
