# 海滨美容院

[游戏环景模型](orbit.glb) · [全景光照](orbit.webp) · [双窗特写](Bays.jpg)

用 Blender 4.2 运行下方重建命令生成 Orbit.blend，按小键盘 0 切换相机视角，按 F12 重新渲染。实体视图显示基础材质色，Cycles 渲染会计算玻璃、釉面、布料和窗格光影。

场景按参考图搭建，分成窗、地面、壁龛、盥洗柜、毛巾柜、瓶罐、灯具、花篮、室外街景和摄影灯光十组。以主机位看见的房间转角为范围，进深与遮挡部分按比例推定，室外房屋只搭建可见立面。游戏中的宠物和前方洗护台单独渲染。

## 双窗海岸

[双窗特写](Bays.jpg) 使用工程内的两台特写相机。选择相机后按 Ctrl + 小键盘 0 查看对应视角。导出游戏前请切回 Riviera | matched lens，避免偏移环景投影。

- 01 | Harbour 面向沿坡小镇、拱廊船屋、钟楼和港内帆船。
- 02 | Beacon 面向红白灯塔、礁岸和远处山脊。

在 09 | The two harbours 集合中可编辑窗外景物。coast.py 按两扇窗的视线分别布景，供从室内观看。游戏导出时跳过整个室外集合。两张独立的静态贴图由 Cycles 从模型渲染，窗框、窗台和室内小花保留在前方。

- [港口贴图](harbour.webp) 为 1024 × 1536，对应 43.6°、112.5 mm。
- [灯塔贴图](beacon.webp) 为 1024 × 1152，对应 100.6°、60 mm。

两块贴图平面各有两个三角面，宽度由 36 mm 画幅和焦距确定。触屏设备直接加载长边 768 像素的海景和宽 3072 像素的环景。变更取景时同步修改 coast-textures.py 和 riviera.js 的相机参数。

海面由多组不同波长与方向的波形叠加，Cycles 在起伏的网格上计算帆船、岩岸、天空和日光的反射。海面网格只参与烘焙，游戏中的两张海景仍为静态贴图。

## 陈设检查

surround.py 只复制 linen_press 内的柜体和柜内用品。窗台和盥洗台上的毛巾留在各自的支撑面上。verify-room.py 检查柜体、台板、毛巾、瓶罐和花瓶下方是否有对应的支撑物，按圆心距离检查叠放的卷巾。

## 环绕视角

游戏加载 Orbit.blend 导出的九组室内几何、全景光照贴图和两张独立海景贴图。原参考只包含一个角落，另一面拱窗、休息区和入口按同样的材质与比例补建。圆台和宠物共用近景相机。远景相机同步旋转，平移范围较小以限制投影误差。移动视角不改变宠物、浴盆或落毛的位置。

- orbit.glb 保留房间几何和基础色。独立打开时只有简化材质。
- orbit.webp 是经纬度投影，横向覆盖 360°，纬度从 −90° 到 45°。游戏通过 riviera.js 把光照映射到几何上。
- 手动编辑 Orbit.blend 后，在本目录执行下列命令。使用 Blender 4.2 的 Metal 后端和 Node 的 sharp。surround.py 用于从原始构图脚本重建整个房间，会覆盖编辑过的 Orbit.blend。

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
mkdir -p /tmp/orbit
# 首次重建。已有手动编辑的工程时跳过这一步。
test -f Orbit.blend || "$B" -b --factory-startup --python-exit-code 1 -P surround.py
"$B" -b --factory-startup Orbit.blend --python-exit-code 1 -P verify-room.py
SAMPLES=28 "$B" -b --factory-startup Orbit.blend --python-exit-code 1 -P coast-textures.py
PANO=6144 "$B" -b --factory-startup Orbit.blend --python-exit-code 1 -P export.py -P panorama.py
node -e "require('sharp')('/tmp/orbit/view6144.png').webp({quality:92}).toFile('orbit.webp')"
node mobile.cjs
```

更换贴图和网格后，在项目根目录运行 `python3 build-offline.py` 刷新单文件离线版。
