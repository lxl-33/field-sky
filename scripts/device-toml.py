"""Transfer FieldSky TOML documents to and from a debuggable Android install."""
import math
from pathlib import Path
import subprocess
import sys
import tomllib
import uuid

if len(sys.argv) != 3:
    sys.exit("usage: ./dev {config|state} {get|put}")
kind, action = sys.argv[1:]
package = "org.fieldsky.app"
path = f"files/fieldsky.{kind}.toml"
if kind not in {"config", "state"} or action not in {"get", "put"}:
    sys.exit("usage: ./dev {config|state} {get|put}")
if action == "get":
    subprocess.run(["adb", "shell", "-T", "run-as", package, "cat", path], check=True)
else:
    data = sys.stdin.buffer.read()
    doc = tomllib.loads(data.decode())
    if doc.get("version") != 1:
        sys.exit("expected version = 1")
    if kind == "config":
        defaults = tomllib.loads(Path("web/assets/fieldsky.config.toml").read_text())
        def check(value, sample, name):
            if isinstance(sample, dict) and isinstance(value, dict):
                if name in {"guide", "features", "presets", "theme.entries"}:
                    return
                for key in sample:
                    if key == "guide" or (name == "layout" and key in {"floating", "edgeInsetPx"}):
                        continue
                    if key not in value:
                        sys.exit(f"missing {name}.{key}")
                    check(value[key], sample[key], f"{name}.{key}".strip("."))
            elif type(sample) in (int, float):
                if type(value) not in (int, float) or not math.isfinite(value):
                    sys.exit(f"expected finite number: {name}")
            elif type(value) is not type(sample):
                sys.exit(f"invalid type: {name}")
        check(doc, defaults, "")
        if doc["theme"]["active"] not in doc["theme"]["entries"]:
            sys.exit("unknown theme.active")
        if doc["engine"] not in ("preview", "stellarium"):
            sys.exit("unknown engine")
        for key in ("brightness", "magnitude"):
            r = doc[key]
            if not (r["min"] < r["max"] and r["min"] <= r["value"] <= r["max"] and r["step"] > 0):
                sys.exit(f"invalid range: {key}")
        view = doc["view"]
        if not 0 < view["minFov"] <= view["fov"] <= view["maxFov"] < 180:
            sys.exit("invalid view.fov")
    if "observer" in doc:
        site = doc["observer"]
        if not isinstance(site, dict) or not all(type(site.get(k)) in (int, float)
                and abs(site[k]) <= maximum for k, maximum in (("lat", 90), ("lon", 180))):
            sys.exit("invalid observer")
    temporary = path + "." + uuid.uuid4().hex
    subprocess.run(["adb", "shell", "-T", "run-as", package, "tee", temporary],
                   input=data, stdout=subprocess.DEVNULL, check=True)
    subprocess.run(["adb", "shell", "am", "force-stop", package], check=True)
    subprocess.run(["adb", "shell", "run-as", package, "mv", temporary, path], check=True)
    subprocess.run(["adb", "shell", "am", "start", "-W", "-n", package + "/.MainActivity"], check=True)
