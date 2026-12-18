# 星穹刻像 · 古典鎏金

插画风格为古典鎏金（Gilded Classicism），以古典铜版画的细密线条描绘星座。

[全天星线叠图](../../previews/classical.jpg) · [黄道十二星座](../../previews/zodiac/zodiac.jpg) · [天龙和大小熊](../../previews/northern.jpg) · [牧夫座](../../previews/bootes.jpg) · [大犬座](../../previews/canis-major.jpg) · [小犬座](../../previews/canis-minor.jpg) · [逐幅核查与参考图](../../CONSTELLATION-REVIEW.md)

88 个星座各自构图。巨蛇座分为蛇首 Ser 和蛇尾 SerTail，共 89 幅。应用读取 web/assets/themes/classical 下的透明 WebP 和 theme.json。

## 从恒星到画面

1. 在 prompts.json 的 initialPlan 中记录绘制前选定的 HIP 编号、目标位置和部位。prompt 是最终使用的图像生成提示词，重画时可能调整姿态。
2. 在 landmarks.json 中记录成图上的 445 个定位点。每项依次为 HIP 编号、距左边百分比、距上边百分比和部位。首点固定，例如英仙座的 HIP 14576 位于美杜莎眼睛。
3. 在仓库根目录运行下列命令。需要 NumPy，生成预览还需要 Pillow 和 Noto Sans CJK。

```sh
python3 -B scripts/art/register_classical.py
python3 -B scripts/art/preview_theme.py web/assets/themes/classical build/atlas-preview
node scripts/art/test-northern.mjs
```

校准脚本在恒星切平面上拟合其余部位，限制长宽变形，选取覆盖面积最大的主星三角形写回清单。打印的第一列为插画编号，第二列为最大定位误差占画布边长的百分比，随后为各星的归一化图像坐标。三锚点投影检查只检验变换是否一致。次要部位可能偏离对应恒星，本版最大偏差在人马座马尾，约为画布边长的 13%。

天龙座、大熊座、小熊座、巨蟹座、牧夫座、大犬座和小犬座采用分片定位。牧夫座以风筝形顶点 HIP 73555 定位额头，以大角星 HIP 69673 定位膝部金扣中心。金扣外侧有四个 HIP 为 0 的辅助点，让扣边和中心一起投影。披风下沿对准 HIP 67927，两只凉鞋分别落在 HIP 71795 和 67459，避免分片边界横穿小腿。小犬座只有两颗连线星，HIP 36723 仅用来确定画布方向，不参与分片。脚本将三点拟合结果写入 frame，用于定位画布和透明边角。anchors 中的实星直接取自成图上的测量值，按 HIP 与现有网格节点对应。上面的拟合误差衡量整体构图，分片后的星点会落到各自的测量位置。改变轮廓后还要核查 triangles 的顶点顺序、覆盖面积和投影方向，放大查看尾端、四肢与相邻插画的间距。
