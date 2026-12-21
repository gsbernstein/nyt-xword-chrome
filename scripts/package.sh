#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Validate manifest.json and read version
VERSION="$(python3 - <<'EOF'
import json, pathlib, sys

manifest_path = pathlib.Path("manifest.json")
data = json.loads(manifest_path.read_text(encoding="utf-8"))

if data.get("manifest_version") != 3:
    sys.exit("Error: manifest_version must be 3")

desc = data.get("description", "")
if len(desc) > 132:
    sys.exit(f"Error: description is {len(desc)} chars (Chrome Web Store max is 132)")

# Verify all referenced files exist
required = []
for icon_path in data.get("icons", {}).values():
    required.append(icon_path)
for cs in data.get("content_scripts", []):
    required.extend(cs.get("js", []))
    required.extend(cs.get("css", []))

missing = [p for p in required if not pathlib.Path(p).is_file()]
if missing:
    sys.exit(f"Error: missing files referenced in manifest.json: {missing}")

print(data["version"])
EOF
)"

OUT_DIR="$ROOT_DIR/dist"
OUT_ZIP="$OUT_DIR/xword-plus-v${VERSION}.zip"

mkdir -p "$OUT_DIR"
rm -f "$OUT_ZIP"

zip -r -X "$OUT_ZIP" \
  manifest.json \
  contentScript.js \
  fullscreen.js \
  fullscreen.css \
  icons \
  sounds \
  -x "*.DS_Store" "*__MACOSX*"

echo ""
echo "Built $OUT_ZIP"
ls -lh "$OUT_ZIP"
