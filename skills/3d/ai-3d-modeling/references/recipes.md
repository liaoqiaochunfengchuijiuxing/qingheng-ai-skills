# 常用小件的做法

每一段都实际跑过 `node scripts/build.mjs`，自检通过。拿来改尺寸和文字就能用。单位都是毫米，z=0 是打印平台。

坐标约定：X 向右，Y 向后（-Y 是正面），Z 向上。`box`、`cyl` 默认以原点为中心，写 `z0=0` 让底面落在平台上。

## 1. 三角桌牌（两面都有名字）

```sculta
units("mm")
# 截面是三角形：底宽 50、高 60；先在 XY 平面画截面、沿 Z 拉 200，再转成沿 X 躺着
_prism = extrude2d([(-25,0),(25,0),(0,60)], -100, 100) | rot(90, 0, 0) | rot(0, 0, 90)
plate = _prism | mat("white", color=(0.95, 0.95, 0.93), roughness=0.6)

# 正面是斜面（往后倒 22.6°）：文字先转 67.4°，再贴到斜面上
_front1 = text_any("林晓", size=24, depth=1.2) | rot(67.4, 0, 0) | move(0, -10.5, 34.8)
_front2 = text_any("市场部 · 品牌经理", size=8, depth=1.2) | rot(67.4, 0, 0) | move(0, -19.5, 13.2)
# 背面同样的字：先在平面里转 180°，从后面看才是正的
_back1 = text_any("林晓", size=24, depth=1.2) | rot(0, 0, 180) | rot(-67.4, 0, 0) | move(0, 10.5, 34.8)
_back2 = text_any("市场部 · 品牌经理", size=8, depth=1.2) | rot(0, 0, 180) | rot(-67.4, 0, 0) | move(0, 19.5, 13.2)
label = _front1 | add(_front2) | add(_back1) | add(_back2)
  | mat("ink", color=(0.1, 0.1, 0.12), roughness=0.6)
```

运行：`node scripts/build.mjs 桌牌.sculta --allow FLOATING_SHELL:label`（文字零件里每个字本来就是分开的）。

## 2. 带隔板的收纳盒

```sculta
units("mm")
L = 120
W = 80
H = 50
t = 2
# 外壳：圆角、抽壳成 2 mm 壁厚、开口朝上
_shell = box(L, W, H, z0=0) | bevel(vertical, 6, segs=4) | shell(t, open_top=true)
# 两块隔板，比内腔宽 0.4 mm、往下插 0.2 mm，保证和外壳连成一体
_div = box(t, W - 2 * t + 0.4, H - 10, z0=t - 0.2)
organizer = _shell | add(_div, at=[(-L / 6, 0, 0), (L / 6, 0, 0)])
  | mat("sage", color=(0.62, 0.72, 0.62), roughness=0.7)
```

## 3. 手机支架（背板后倾 25°，前挡边留充电线口）

```sculta
units("mm")
_base = box(80, 90, 6, z0=0) | bevel(vertical, 4, segs=3)
_lip = box(80, 6, 16, z0=0) | move(0, -42, 0)
# 背板竖着做好再往后倒 25°，底边埋进底座 5 mm，最低点不会低于平台
_back = box(80, 6, 100, z0=0) | rot(-25, 0, 0) | move(0, 22, 5)
# 前挡边中间切一个 24 mm 宽的口，给充电线
stand = _base | add(_lip) | add(_back) | cut(box(24, 20, 30, z0=4) | move(0, -42, 0))
  | mat("graphite", color=(0.25, 0.27, 0.3), roughness=0.55)
```

## 4. 奖牌（正面五角星和文字，上方挂绳孔）

```sculta
units("mm")
_disc = cyl(35, 4, segs=96, z0=0) | bevel(sharp, 0.8)
_tab = box(16, 14, 4, z0=0) | move(0, 37, 0) | bevel(vertical, 4, segs=3)
_hole = cyl(3.5, 10, segs=32) | move(0, 39, 0)
medal = _disc | add(_tab) | cut(_hole)
  | mat("gold", color=(0.93, 0.74, 0.32), metallic=0.95, roughness=0.25)
# 五角星：10 个顶点，外径 14、内径 6（10 ± 4 交替），凸起 1.2 mm
_star = extrude2d([((10 + 4 * cos(i * pi)) * cos(pi / 2 + i * pi / 5), (10 + 4 * cos(i * pi)) * sin(pi / 2 + i * pi / 5) + 6) for i in range(10)], 4, 5.2)
_txt = text_any("最佳新人", size=8, depth=1.2) | move(0, -18, 4)
face = _star | add(_txt)
  | mat("ink", color=(0.55, 0.12, 0.1), roughness=0.5)
```

运行时加 `--allow FLOATING_SHELL:face`。正面朝上平放打印，不用支撑。

## 5. 桌边线缆夹

```sculta
units("mm")
# C 形夹：外径 18、内径 13，开口 5 mm，线从开口挤进去就卡住（适合 6～12 mm 的线），高 10
_ring = pipe(9, 6.5, 10) | align_z0(0)
_gap = box(5, 12, 14, z0=-1) | move(0, 8, 0)
# 底板 30×4，贴双面胶用
_foot = box(30, 4, 10, z0=0) | move(0, -10.5, 0)
clip = _ring | cut(_gap) | add(_foot)
  | mat("white", color=(0.95, 0.95, 0.95), roughness=0.6)
```

## 6. 带盖小盒（盖子留 0.3 mm 配合间隙）

```sculta
units("mm")
L = 60
W = 40
H = 30
t = 2
c = 0.3
body = box(L, W, H, z0=0) | bevel(vertical, 4, segs=3) | shell(t, open_top=true)
  | mat("blue", color=(0.35, 0.55, 0.8), roughness=0.6)
# 盖子翻过来放在旁边一起打印：顶板朝下，插进盒口的那圈朝上
_top = box(L, W, t, z0=0) | bevel(vertical, 4, segs=3)
_plug = box(L - 2 * t - 2 * c, W - 2 * t - 2 * c, 5, z0=t - 0.2) | bevel(vertical, 1.5, segs=2) | shell(1.6, open_top=true)
lid = _top | add(_plug) | move(L + 12, 0, 0)
  | mat("white", color=(0.95, 0.95, 0.93), roughness=0.6)
```

## 7. 六边形笔筒（侧面刻字）

```sculta
units("mm")
# segs=6 就是六棱柱；外接圆半径 40，高 100，壁厚 2.4，底厚由 shell 一起留
_body = cyl(40, 100, segs=6, z0=0) | shell(2.4, open_top=true)
# 正面（-Y 方向）是一个平面，距中心 40×cos30° = 34.64；字刻进去 0.8 mm
_name = text_any("设计部", size=12, depth=1.6) | rot(90, 0, 0) | move(0, -34.64 + 0.8, 55)
holder = _body | cut(_name)
  | mat("terracotta", color=(0.78, 0.45, 0.32), roughness=0.75)
```

刻字用 `cut`，字会凹进去，不会多出零件，单色打印也看得清。

## 8. 年会奖杯

见 `examples/trophy/trophy.sculta`：杯身先做实心、装好把手后再挖空，把手两端都落在杯壁上；底座正面凸起两行中文。
