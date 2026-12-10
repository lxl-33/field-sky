"""Convert Stellarium stars0 v0.21 and modern sky culture to the offline index."""
from art.catalog_art import make_art
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

root = Path(sys.argv[1])
source = root / "stars/hip_gaia3/stars_0_0v0_21.cat"
data = source.read_bytes()
if hashlib.md5(data).hexdigest() != "0e8b8bb5d177c5caad433569140597e9":
    raise ValueError("Unexpected star catalogue")
culture = json.loads((root / "skycultures/modern/index.json").read_text())
chinese = {32349:"天狼星",11767:"北极星",91262:"织女星",97649:"牛郎星",102098:"天津四",69673:"大角星",30438:"老人星",24436:"参宿七",27989:"参宿四",21421:"毕宿五",24608:"五车二",37279:"南河三",65474:"角宿一",80763:"心宿二",113368:"北落师门",37826:"北河三",36850:"北河二",71683:"南门二",49669:"轩辕十四",54061:"天枢",53910:"天璇",58001:"天玑",59774:"天权",62956:"玉衡",65378:"开阳",67301:"摇光"}
stars = []
for offset in range(112, len(data), 48):
    hip = int.from_bytes(data[offset+45:offset+48], "little") >> 5
    x, y, z = struct.unpack_from("<iii", data, offset+8)
    mag = struct.unpack_from("<h", data, offset+34)[0] / 1000
    if mag > 6:
        continue
    key = f"HIP {hip}" if hip else f"Gaia {struct.unpack_from('<Q', data, offset)[0]}"
    names = culture["common_names"].get(key, [])
    stars.append([key, round(math.degrees(math.atan2(y,x)) % 360,5),
                  round(math.degrees(math.atan2(z,math.hypot(x,y))),5),mag,
                  chinese.get(hip,""), names[0]["english"] if names else ""])
# Components sharing a HIP number use the brightest component for selection.
stars.sort(key=lambda s:s[3])
unique = {s[0]:s for s in reversed(stars)}
lines = []
groups = {}
for const in culture["constellations"]:
    start = len(lines)
    for path in const["lines"]:
        for a,b in zip(path,path[1:]):
            if f"HIP {a}" in unique and f"HIP {b}" in unique:
                lines.append([a,b])
    groups[const["id"].split()[-1]] = [start, len(lines) - start]
output = Path(__file__).resolve().parents[1] / "web/assets/catalog.json"
output.write_text(json.dumps({"stars":list(reversed(unique.values())), "lines":lines, "groups":groups},
                            ensure_ascii=False,separators=(",",":")))
print(len(unique), "objects,",len(lines),"segments")

output.with_name('art.json').write_text(json.dumps(make_art(root, culture, unique), separators=(',', ':')))
