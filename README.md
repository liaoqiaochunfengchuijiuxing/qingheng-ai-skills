# 清珩AI 技能库

给 AI 装上就能交回能用的成品。这里的技能都在真实任务里跑通过，适用于能装技能的 agent：WorkBuddy、Codex、Claude Code、Cursor 等。

## 怎么装

把下面这段话发给你的 agent，把技能路径换成想装的那个：

```text
从 GitHub 安装这个技能：https://github.com/liaoqiaochunfengchuijiuxing/qingheng-ai-skills/tree/main/skills/3d/ai-3d-modeling
把整个文件夹放进你的技能目录，在这个技能的目录里运行 npm install，
然后照 examples/trophy 的例子跑一遍 build.mjs，确认能出文件。
```

也可以手动装：下载仓库，把技能文件夹复制到 agent 的技能目录（Claude Code 是 `~/.claude/skills/`，Codex 是 `~/.codex/skills/`，WorkBuddy 放进它的用户技能目录），再在技能文件夹里运行 `npm install`。

## 怎么用

装好后，开头写上「用 技能名 技能」，再说要做什么，例如：

```text
用 ai-3d-modeling 技能帮我做一个年会奖杯的 3D 模型：金色，高 15 厘米左右，底座正面写「最佳搭档」和「2026 · 市场部」，要能 3D 打印，再给我一个手机能转着看的网页。
```

一定要点名技能，尤其是 WorkBuddy 这类装了很多技能的 agent。技能多了以后，agent 往往只看得到技能的名字，看不到它能做什么，不点名就会自己从头另写一套，又慢又费额度。

## 分类

技能按用途放在 `skills/<分类>/<技能名>/`，每个技能一个文件夹，入口是里面的 `SKILL.md`。

| 分类 | 目录 | 技能 |
| --- | --- | --- |
| 3D 建模与打印 | `skills/3d/` | [ai-3d-modeling](skills/3d/ai-3d-modeling/SKILL.md)：一句话做奖杯、桌牌、收纳盒、零件等规整小件和多色卡通摆件，交回可转动网页、尺寸图、3D 打印文件，支持中文立体字，可照着参考图做 |
| 办公文档 | `skills/office/` | 还没有 |
| 数据与图表 | `skills/data/` | 还没有 |
| 图片与设计 | `skills/design/` | 还没有 |
| 视频与音频 | `skills/media/` | 还没有 |
| 效率与自动化 | `skills/automation/` | 还没有 |

## ai-3d-modeling 做出来的样子

例子一：一座年会奖杯，金色，底座 8 厘米见方，正面凸起「年度之星」和「2026 · 林晓」。模型代码是 [trophy.sculta](skills/3d/ai-3d-modeling/examples/trophy/trophy.sculta)。

![年会奖杯](skills/3d/ai-3d-modeling/examples/trophy/out/trophy-iso.png)

交回的文件在 [examples/trophy/out](skills/3d/ai-3d-modeling/examples/trophy/out)：可转动网页 `trophy-viewer.html`（下载后用浏览器打开）、尺寸图、3MF 和 STL 打印文件。

例子二：一个四种颜色的卡通小机器人，约 11 厘米高，屏幕、眼睛和笑脸都和表面齐平。模型代码是 [robot.sculta](skills/3d/ai-3d-modeling/examples/robot/robot.sculta)，文件在 [examples/robot/out](skills/3d/ai-3d-modeling/examples/robot/out)。

![卡通小机器人](skills/3d/ai-3d-modeling/examples/robot/out/robot-iso.png)

## 许可

本仓库的代码和文档用 [MIT](LICENSE) 许可。技能用到的第三方组件都在使用时从官方渠道安装或下载，不包含在本仓库的代码里；例子里生成的 `*-viewer.html` 内嵌了 model-viewer，保留了它的许可声明：

| 组件 | 许可 | 用途 |
| --- | --- | --- |
| [Sculta](https://github.com/wrong-nebula/sculta)（原名 Forma，npm 包 sculta-3d） | GPL-3.0-or-later | 3D 建模引擎，以独立命令行程序调用 |
| [model-viewer](https://github.com/google/model-viewer) | Apache-2.0 | 生成的网页里显示 3D 模型 |
| [Noto Sans SC](https://github.com/notofonts/noto-cjk)（经 Fontsource 分发） | SIL OFL 1.1 | 中文立体字的字形 |
| [fontkit](https://github.com/foliojs/fontkit) | MIT | 读取字体轮廓 |
| [clipper-lib](https://sourceforge.net/projects/jsclipper/) | BSL-1.0 | 整理字形轮廓 |
