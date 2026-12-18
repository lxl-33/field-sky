"""Convert Stellarium stars0 v0.21 and modern sky culture to the offline index."""
from art.catalog_art import make_art
import json
from star_data import bright
import sys
from pathlib import Path

root = Path(sys.argv[1])
culture = json.loads((root / "skycultures/modern/index.json").read_text())
chinese = {32349:"天狼星",11767:"北极星",91262:"织女星",97649:"牛郎星",102098:"天津四",69673:"大角星",30438:"老人星",24436:"参宿七",27989:"参宿四",21421:"毕宿五",24608:"五车二",37279:"南河三",65474:"角宿一",80763:"心宿二",113368:"北落师门",37826:"北河三",36850:"北河二",71683:"南门二",49669:"轩辕十四",54061:"天枢",53910:"天璇",58001:"天玑",59774:"天权",62956:"玉衡",65378:"开阳",67301:"摇光"}
unique = {}
for star in bright(root / 'stars/hip_gaia3'):
    names = culture["common_names"].get(star.key, [])
    unique[star.key] = [star.key, round(star.ra, 5), round(star.dec, 5), star.mag / 1000,
                        chinese.get(star.hip, ""), names[0]["english"] if names else "", star.colour]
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
output.write_text(json.dumps({"stars":list(unique.values()), "lines":lines, "groups":groups},
                            ensure_ascii=False,separators=(",",":")))
print(len(unique), "objects,",len(lines),"segments")

output.with_name('art.json').write_text(json.dumps(make_art(root, culture, unique), separators=(',', ':')))
