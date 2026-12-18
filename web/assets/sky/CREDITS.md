# 银河背景

`milky-way.webp` 取自 NASA 科学可视化工作室（NASA Scientific Visualization Studio）的
[Deep Star Maps 2020，编号 4851](https://science.nasa.gov/svs/deep-star-maps-2020/)。
可视化作者为 Ernie Wright（USRA），星表数据为 ESA / Gaia / DPAC 的 Gaia DR2。
使用原作中剔除 Hipparcos 和 Tycho 亮星的银河背景，亮星由寻星单独绘制。

[NASA SVS 使用说明](https://science.nasa.gov/svs/svs-faq/)将未另作标注的作品列为公有领域，允许使用和再分发。
另见 [NASA 图像与媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)。
本项目独立完成纹理转换和显示，不代表 NASA 或 ESA 对本项目的认可。

保留原图的 4096 × 2048 等距圆柱投影。银心在中央，银经向左增加，银北极在上。
寻星在线性光强数据中平滑微弱点源，调整白平衡并压缩亮度范围以保留暗带，
从银纬绝对值 11° 起逐渐淡出，到 28° 完全透明（加色混合时为黑色）。
这张背景仅用于显示，亮度不可用于测光。

在仓库根目录用 Node.js 和支持 OpenEXR、libwebp 的 FFmpeg 重新生成并检查纹理。

```sh
mkdir -p build
curl -fL https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851/milkyway_2020_4k_gal.exr -o build/milkyway_2020_4k_gal.exr
node scripts/milky-way.mjs build/milkyway_2020_4k_gal.exr
node scripts/test-milky-way.mjs
```
