# 星穹刻像 · 古典鎏金

插画风格为古典鎏金（Gilded Classicism），以古典铜版画的细密线条描绘星座。

[查看全天插画与星座线叠图](../../previews/classical.jpg) · [黄道十二星座](../../previews/zodiac/zodiac.jpg)

88 个星座各自构图。巨蛇座分为蛇首 Ser 和蛇尾 SerTail，共 89 幅。应用读取 web/assets/themes/classical 下的透明 WebP 和 theme.json。

## 从恒星到画面

1. 在 prompts.json 的 initialPlan 中记录绘制前选定的 HIP 编号、目标位置和部位。prompt 是最终使用的图像生成提示词，重画时可能调整姿态。
2. 在 landmarks.json 中记录成图上的 411 个定位点。每项依次为 HIP 编号、距左边百分比、距上边百分比和部位。首点固定，例如英仙座的 HIP 14576 位于美杜莎眼睛。
3. 在仓库根目录运行下列命令。需要 NumPy，生成预览还需要 Pillow 和 Noto Sans CJK。

```sh
python3 -B scripts/art/register_classical.py
python3 -B scripts/art/preview_theme.py web/assets/themes/classical build/atlas-preview
```

校准脚本在恒星切平面上拟合其余部位，限制长宽变形，选取覆盖面积最大的主星三角形写回清单。打印的第一列为插画编号，第二列为最大定位误差占画布边长的百分比，随后为各星的归一化图像坐标。三锚点投影检查只检验变换是否一致。次要部位可能偏离对应恒星，本版最大偏差在人马座马尾，约为画布边长的 13%。
