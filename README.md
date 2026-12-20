# Mellow Pets

[直接试玩](https://lersent001.github.io/mellow-pets/)

给糯米、奶团和布丁洗澡、冲泡沫、梳毛或自由修剪。工具可以随时切换。

- 拖动空白处旋转视角，用滚轮缩放，或点击放大镜后选定部位。
- 推子可以调整力度、刀宽、倾角和留长。沿同一路线多推几次可以逐层剪短，边缘保留渐层。
- 直剪可调整角度。修剪后可以撤销上一笔，或查看造型评分。

## 本地运行

在仓库根目录运行 `python3 -m http.server 8769 --bind 127.0.0.1`，打开 [本地页面](http://127.0.0.1:8769/)。建议使用支持 WebGL 2 的浏览器。

如需单文件离线版，安装 esbuild 并确保命令可用后运行 `python3 build-offline.py`，再打开生成的 `双击游玩.html`。

## 依赖和素材

- [Three.js](vendor/THREE-LICENSE.txt) 及 GLTFLoader
- [mesh-2-hair](https://github.com/vibegameengine/mesh-2-hair) 的毛发模拟与修剪模块，见 [MIT 许可](mesh-2-hair/LICENSE)
- [Humanoit 许可](vendor/Humanoit-LICENSE.txt)
- 宠物模型基于 Tripo 生成的资源，已绑定骨骼
- [动物音效来源](sound/SOURCES.md)
