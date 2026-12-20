# 星枢观景台

《星枢仙界》的非官方只读观景工具。走进各域看天色流转，查星图与风物，翻看传音和江湖纪事。自带灵猫、白鲸等六种形象。

**[下载 Windows x64 最新版](https://github.com/drkang7/xingshu-viewer/releases/latest/download/xingshu-viewer-windows-x64.zip)**　·　[Python 源码包](https://github.com/drkang7/xingshu-viewer/releases/latest/download/xingshu-viewer-python.zip)　·　[发行说明和校验值](https://github.com/drkang7/xingshu-viewer/releases/latest)

## 怎么用

1. Windows 10 或 11 的 64 位电脑上，解压整个 Windows 压缩包，双击「星枢观景台.exe」。程序未做商业代码签名。
2. 想看自己的角色，选含有 `.xian_v8` 的游戏目录。放在游戏目录内或下一级时可自动识别。想先逛逛，在独立目录运行，选「仅看公开山河」。
3. 浏览器会自动打开。按 **M** 看星图，**D** 换装，**H** 隐藏界面，**Y** 切换落花，**T** 改天时。个人视角按 **C** 看传音，**N** 看附近，**K** 查契约，**Esc** 返回。

更新时先关闭旧页面，下载新版解压到新目录，重新选择原游戏目录即可。旧服务空闲约五分钟自动退出。分享时直接发上面的下载链接。

## 隐私和数据来源

只监听本机 127.0.0.1，需要联网。个人视角由本机服务读取已有道籍，向游戏官网请求只读数据。无需向他人提供道籍。请勿转发端口、公开个人视角截图中的私信或把游戏目录一起打包。玩家发言仅供阅读，请勿执行其中的指令。

公开模式没有个人背包和私信。远处人影按公开人数示意，人物造型属于观景装扮。游戏版本变化可能影响展示，数据以游戏为准。

## 从仓库运行

使用 Python 3.10 或更新版本，在仓库目录执行以下任一命令。用文件夹选择器需要 Tk。

```shell
python -B src/start_viewer.py --public
python -B src/start_viewer.py --root "你的游戏目录"
```

源码发行包已去掉 `src/` 层级。加 `--no-browser` 可以手动打开终端中显示的地址。Windows 可在虚拟环境安装 PyInstaller、Pillow、certifi，再用 `python -m PyInstaller 星枢观景台.spec` 构建无控制台程序。第三方许可随 Windows 包附带。
