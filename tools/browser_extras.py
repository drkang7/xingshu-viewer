"""Build optional browser downloads from the pinned MIT client only. No local data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import json

parser=argparse.ArgumentParser()
parser.add_argument('xian_web', type=Path, help='built xian-web checkout')
parser.add_argument('output', type=Path, help='new output ZIP')
args=parser.parse_args()
root=args.xian_web.resolve()
release=root/'release'
ext=release/'云游录-浏览器扩展'
manifest=json.loads((ext/'manifest.json').read_bytes())
pkg=json.loads((root/'package.json').read_bytes())
if (pkg['name'],pkg['version'],pkg['license']) != ('xian-web','1.2.1','MIT') or manifest['version']!=pkg['version']:
    raise SystemExit('Check upstream pin and license')
if manifest['host_permissions'] != ['https://xian.orzi.me/*']:
    raise SystemExit('Check extension host permission changes')
info="""星枢观景台 · 可选浏览器附件
本包来自云游录 xian-web v1.2.1 的独立构建，不包含观景台或任何道籍。Windows 观景台内已集成亲游，无须再装这些附件。

离线演练   用浏览器打开「云游录-离线演练.html」。三个角色均为演练数据。
手机浏览器   用支持用户脚本的可信管理器导入 Yunyou.user.js，访问 https://xian.orzi.me/?yunyou=1 。无需 APK。手机浏览器也可直接访问官网。
桌面扩展   在支持 Manifest V3 的浏览器中加载解压后的「浏览器扩展」子目录。扩展仅请求游戏域名权限。
正式角色的提交会影响游戏。不要把凭证或草稿打包分享。浏览器脚本、扩展与观景台各自保管数据。

上游源码及自托管文档
https://github.com/orziz/xian-web/tree/62b869c4058b3953bc033bf59cc155628f19b6e6
许可见 LICENSE.txt、THIRD-PARTY.txt 与扩展目录的 OFL.txt。
"""
files={'LICENSE.txt':root/'LICENSE','玩家指南.txt':root/'docs/玩家指南.txt'}
for n in ['THIRD-PARTY.txt','Yunyou.user.js','云游录-离线演练.html']:
    files[n]=release/n
for n in ('app.css app.js avatars.webp battle.webp brush.woff2 icon128.png icon192.png icon48.png icon512.png '
          'icons.webp index.html jade.webp land.webp manifest.json map.webp mark.svg OFL.txt open.js scene.webp THIRD-PARTY.txt').split():
    files['浏览器扩展/'+n]=ext/n
with ZipFile(args.output,'x',ZIP_DEFLATED,compresslevel=7) as out:
    out.writestr('先读我.txt',info.encode('utf-8-sig'))
    for name,path in files.items():
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise ValueError(name)
        out.write(path,name)
with ZipFile(args.output) as z:
    assert z.testzip() is None
    for name,path in files.items():
        assert z.read(name)==path.read_bytes()
print('Verified',len(files)+1,'browser resources.')
