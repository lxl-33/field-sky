#!/usr/bin/env bash
# Check the WebGL 1 repeat texture and its north-facing wrap with ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
image=web/assets/terrain/yangtze.webp
test "$(identify -format '%wx%h' "$image")" = 4096x1024
convert "$image" -depth 8 rgba:- | node --input-type=module -e '
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
const pixels=readFileSync(0)
const at=(x,y)=>4*(4096*y+x)
assert.equal(pixels.length,4096*1024*4)
for(let x=0;x<4096;x++){
    assert.equal(pixels[at(x,0)+3],0,"sky must be transparent")
    assert.equal(pixels[at(x,256)+3],255,"ground must cover the horizon")
}
let delta=0
for(let y=0;y<1024;y++){
    for(let c=0;c<4;c++)delta+=Math.abs(pixels[at(0,y)+c]-pixels[at(4095,y)+c])
}
assert.ok(delta/(1024*4)<5,"visible discontinuity at north")
'
