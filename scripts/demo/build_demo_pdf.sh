#!/usr/bin/env bash
# Rebuilds the demo bundle and its mock data:
#   1. prints scripts/demo/trn-cap-0001.html to frontend/public/samples/TRN-CAP-0001.pdf (headless Chrome)
#   2. runs scripts/demo/generate_mock_data.py on it to write the fixture with real bounding boxes
#
# Usage: scripts/demo/build_demo_pdf.sh [--preview out_dir]
# Set CHROME to the Chrome/Chromium binary if it isn't in the default macOS location.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="$ROOT/frontend/public/samples/TRN-CAP-0001.pdf"

mkdir -p "$(dirname "$OUT")"
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="$OUT" \
  "file://$ROOT/scripts/demo/trn-cap-0001.html" 2>/dev/null
echo "printed $OUT"

python3 "$ROOT/scripts/demo/generate_mock_data.py" "$OUT" "$@"
