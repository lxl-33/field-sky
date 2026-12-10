#!/usr/bin/env bash
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
src=$(cd "${1:?Pass the local stellarium-web-engine source directory}" && pwd)
make -C "$src" js
dest="$root/web/assets/engine"
mkdir -p "$dest"
cp "$src"/build/stellarium-web-engine.{js,wasm} "$dest/"
cp "$src/LICENSE-AGPL-3.0.txt" "$dest/"
git -C "$src" rev-parse HEAD > "$dest/SOURCE_REVISION"
python3 - "$root/web/assets/fieldsky.config.json" <<'PYCONFIG'
import json
import sys
from pathlib import Path
path = Path(sys.argv[1])
config = json.loads(path.read_text())
config["engine"] = "stellarium"
path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n")
PYCONFIG
