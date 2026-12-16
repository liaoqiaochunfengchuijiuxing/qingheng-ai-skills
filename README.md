# 清珩AI 技能库

给 AI 装上就能交回能用的成品。这里的技能都在真实任务里跑通过，适用于能装技能的 agent：WorkBuddy、Codex、Claude Code、Cursor 等。

## 怎么装

把下面这段话发给你的 agent，把技能路径换成想装的那个：

```text
从 GitHub 安装这个技能：https://github.com/liaoqiaochunfengchuijiuxing/qingheng-ai-skills/tree/main/skills/3d/ai-3d-modeling
把整个文件夹放进你的技能目录，在这个技能的目录里运行 npm install，
然后照 examples/trophy 的例子跑一遍 build.mjs，确认能出文件。
```

也可以手动装：下载仓库，把技能文件夹复制到 agent 的技能目录（Claude Code 是 `~/.claude/skills/`，Codex 是 `~/.codex/skills/`，Antigravity 是 `~/.agents/skills/`，WorkBuddy 放进它的用户技能目录）；若技能目录里有 `package.json`，在里面运行一次 `npm install`（如 `design-craft` 无 `package.json`，Node 18+ 开箱即用）。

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
| 图片与设计 | `skills/design/` | [design-craft](skills/design/design-craft/SKILL.md)：商业级全链路 UI 设计工程（Web / 移动端 / Expo / Apple HIG & Liquid Glass），覆盖去 AI 味设计工程、微交互动效与 91 条标准词汇、1:1 跟手底部 Sheet、中英 CJK 排版、`DESIGN.md` 规范、真实网站品味提取与交互式精修、CLS/无障碍/性能体检及 53 个开源库选型；内置零依赖 Node 18+ CLI 体检与采样画布工具 |
| 视频与音频 | `skills/media/` | 还没有 |
| 效率与自动化 | `skills/automation/` | [agent-bridge](skills/automation/agent-bridge/SKILL.md)：通用 AI Agent 双向实时消息桥接器（零外部依赖，Node 18+ / Python 3.9+ 开箱即用），内含完整的 [Antigravity 桥接器与使用说明](skills/automation/agent-bridge/antigravity/README.md)，支持网页工作台/手机 PWA/微信飞书钉钉/Webhook 毫秒级热唤醒同一活会话（0 空转 Token）、跨会话冷启动兜底、离线队列与跨刷新持久化网页完工验收提醒<br>[session-handoff](skills/automation/session-handoff/SKILL.md)：换新对话不丢进度。旧对话说一声「收尾」，把做到哪、下一步、你的决定和踩过的坑写进状态文件，并给一句开场白；新对话接手时先核对代码和记录再动手。几个对话依次收尾也不会互相覆盖。Python 3.9+，不用装依赖。目前用模拟项目测过收尾和接手，真实长对话还在试用 |

## ai-3d-modeling 做出来的样子

例子一：一座年会奖杯，金色，底座 8 厘米见方，正面凸起「年度之星」和「2026 · 林晓」。模型代码是 [trophy.sculta](skills/3d/ai-3d-modeling/examples/trophy/trophy.sculta)。

![年会奖杯](skills/3d/ai-3d-modeling/examples/trophy/out/trophy-iso.png)

交回的文件在 [examples/trophy/out](skills/3d/ai-3d-modeling/examples/trophy/out)：可转动网页 `trophy-viewer.html`（下载后用浏览器打开）、尺寸图、3MF 和 STL 打印文件。

例子二：一个四种颜色的卡通小机器人，约 11 厘米高，屏幕、眼睛和笑脸都和表面齐平。模型代码是 [robot.sculta](skills/3d/ai-3d-modeling/examples/robot/robot.sculta)，文件在 [examples/robot/out](skills/3d/ai-3d-modeling/examples/robot/out)。

![卡通小机器人](skills/3d/ai-3d-modeling/examples/robot/out/robot-iso.png)

## 许可

本仓库的代码和文档用 [MIT](LICENSE) 许可。涉及外部运行时依赖的组件都在使用时从官方渠道安装；内嵌/改编的第三方代码与规范均完整保留原始许可与署名声明（详见各技能目录内的 `NOTICE.md` 及下表）：

| 组件 | 许可 | 用途 |
| --- | --- | --- |
| [Sculta](https://github.com/wrong-nebula/sculta)（原名 Forma，npm 包 sculta-3d） | GPL-3.0-or-later | 3D 建模引擎，以独立命令行程序调用 |
| [model-viewer](https://github.com/google/model-viewer) | Apache-2.0 | 生成的网页里显示 3D 模型 |
| [Noto Sans SC](https://github.com/notofonts/noto-cjk)（经 Fontsource 分发） | SIL OFL 1.1 | 中文立体字的字形 |
| [fontkit](https://github.com/foliojs/fontkit) | MIT | 读取字体轮廓 |
| [clipper-lib](https://sourceforge.net/projects/jsclipper/) | BSL-1.0 | 整理字形轮廓 |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | MIT | `design-craft` 动效、手势、移动端、CLS/压测与 Apple/Swift 设计工程参考来源 |
| [ibelick/skills](https://github.com/ibelick/skills) & [@neueface/annotate](https://github.com/Neueface/annotate) | MIT | `design-craft` 内置零依赖品味提取（`taste-measure.mjs` / Shadow DOM 画布）与本地实时精修脚本来源 |
| [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)、[hallmark](https://github.com/Nutlope/hallmark)、[ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)、[taste-skill](https://github.com/Leonxlnx/taste-skill)、[stringers](https://github.com/komako-workshop/stringers)、[flexoki](https://github.com/kepano/flexoki) | MIT | `design-craft` Apple HIG/Liquid Glass、三层门禁、令牌与编辑排版规范参考来源 |
| [google-labs-code/design.md](https://github.com/google-labs-code/design.md)、[impeccable](https://github.com/pbakaus/impeccable)、[demolab](https://github.com/google-gemini/demolab) | Apache-2.0 | `design-craft` `DESIGN.md` 开放规范、表面模式与启发式审计框架参考来源 |
| [heydamir/unslop](https://github.com/heydamir/unslop) | CC BY 4.0 | `design-craft` 9 轮红线去 AI 味、方向简报、同心圆角与 CJK 排版规范灵感来源（保留完整署名，详见 `skills/design/design-craft/NOTICE.md`） |
