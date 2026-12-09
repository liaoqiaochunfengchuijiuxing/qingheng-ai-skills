// 把任意文字（中文、小写字母、符号）转成 Sculta 能用的立体字。
// Sculta 自带的 text3d 只有大写字母、数字和 - . _ :，这里用开源字体的轮廓补上。
//
// 命令行：node scripts/text.mjs --text "年度之星" [--size 10] [--depth 2] [--weight 700] [--font 字体文件]
// 输出一段 Sculta 表达式：文字中心在原点，字面朝 +Z，厚度从 z=0 到 depth。
import { readFileSync } from "node:fs";
import * as fontkit from "fontkit";
import { createRequire } from "node:module";
import { fetchCached, parseArgs, runSculta } from "./lib.mjs";

const ClipperLib = createRequire(import.meta.url)("clipper-lib");

const FONTSOURCE = { pkg: "@fontsource/noto-sans-sc", version: "5.3.2", family: "noto-sans-sc" };

function mirrors(path) {
  const { pkg, version } = FONTSOURCE;
  return [
    `https://registry.npmmirror.com/${pkg}/${version}/files/${path}`,
    `https://cdn.jsdelivr.net/npm/${pkg}@${version}/${path}`,
    `https://unpkg.com/${pkg}@${version}/${path}`,
  ];
}

function parseRanges(text) {
  return text.split(",").map((r) => {
    const m = r.trim().replace(/^U\+/i, "").split("-");
    const a = parseInt(m[0], 16);
    return [a, m[1] ? parseInt(m[1], 16) : a];
  });
}

// 思源黑体同款的 Noto Sans SC（SIL OFL 1.1，可免费商用），按字符分片下载，只取用到的几片。
async function notoFontsFor(codepoints, weight) {
  const cssName = `${weight}.css`;
  const css = await fetchCached(mirrors(cssName), `fonts/${FONTSOURCE.family}-${FONTSOURCE.version}/${cssName}`, { binary: false });
  const faces = [];
  for (const block of css.split("@font-face").slice(1)) {
    const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1];
    const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
    if (file && range) faces.push({ file, ranges: parseRanges(range) });
  }
  const fonts = new Map();
  const pick = new Map();
  for (const cp of codepoints) {
    const face = faces.find((f) => f.ranges.some(([a, b]) => cp >= a && cp <= b));
    if (!face) throw new Error(`字体里没有这个字符：${String.fromCodePoint(cp)}`);
    if (!fonts.has(face.file)) {
      const buf = await fetchCached(mirrors(`files/${face.file}`), `fonts/${FONTSOURCE.family}-${FONTSOURCE.version}/${face.file}`);
      fonts.set(face.file, fontkit.create(buf));
    }
    pick.set(cp, fonts.get(face.file));
  }
  return pick;
}

function localFontFor(codepoints, path) {
  let font = fontkit.create(readFileSync(path));
  if (font.fonts) font = font.fonts[0]; // .ttc 取第一款
  const pick = new Map();
  for (const cp of codepoints) {
    if (cp !== 32 && !font.hasGlyphForCodePoint(cp)) throw new Error(`字体 ${path} 里没有：${String.fromCodePoint(cp)}`);
    pick.set(cp, font);
  }
  return pick;
}

// 曲线拆成折线，每段大约 tol 毫米。
function flatten(commands, scale, ox, tol) {
  const loops = [];
  let cur = [];
  let px = 0, py = 0;
  const P = (x, y) => [ox + x * scale, y * scale];
  const seg = (len) => Math.max(2, Math.min(24, Math.ceil(len / tol)));
  for (const { command, args } of commands) {
    if (command === "moveTo") {
      if (cur.length > 2) loops.push(cur);
      cur = [P(args[0], args[1])];
      [px, py] = args;
    } else if (command === "lineTo") {
      cur.push(P(args[0], args[1]));
      [px, py] = args;
    } else if (command === "quadraticCurveTo") {
      const [cx, cy, x, y] = args;
      const n = seg(Math.hypot(x - px, y - py) * scale);
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        cur.push(P(u * u * px + 2 * u * t * cx + t * t * x, u * u * py + 2 * u * t * cy + t * t * y));
      }
      [px, py] = [x, y];
    } else if (command === "bezierCurveTo") {
      const [c1x, c1y, c2x, c2y, x, y] = args;
      const n = seg(Math.hypot(x - px, y - py) * scale * 1.3);
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        cur.push(P(
          u * u * u * px + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x,
          u * u * u * py + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y,
        ));
      }
      [px, py] = [x, y];
    } else if (command === "closePath") {
      if (cur.length > 2) loops.push(cur);
      cur = [];
    }
  }
  if (cur.length > 2) loops.push(cur);
  return loops.map(clean).filter((l) => l.length >= 3 && Math.abs(area(l)) > 1e-4);
}

function clean(loop) {
  const out = [];
  for (const p of loop) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3) out.push(p);
  }
  const a = out[0], b = out[out.length - 1];
  if (out.length > 1 && Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-3) out.pop();
  return out;
}

function area(l) {
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    const [x1, y1] = l[i], [x2, y2] = l[(i + 1) % l.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}


// 字体轮廓允许自相交、互相重叠（按非零环绕规则填充），直接拉伸会出坏面。
// 先用 Clipper 按非零规则合并成干净的「外圈 + 洞」，再往外扩一点点，
// 只在一个点上相碰的笔画（如「奖」）就会连成一块。
function shapes(loops, { grow = 0.01, simplify = 0.02 } = {}) {
  if (!loops.length) return [];
  const K = 1000;
  const c = new ClipperLib.Clipper();
  c.StrictlySimple = true;
  c.AddPaths(loops.map((l) => l.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(y * K) }))), ClipperLib.PolyType.ptSubject, true);
  const merged = new ClipperLib.Paths();
  c.Execute(ClipperLib.ClipType.ctUnion, merged, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  const co = new ClipperLib.ClipperOffset(2, 0.25 * K);
  co.AddPaths(merged, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const tree = new ClipperLib.PolyTree();
  co.Execute(tree, grow * K);
  const back = (path) => clean(ClipperLib.Clipper.CleanPolygon(path, simplify * K).map((p) => [p.X / K, p.Y / K]));
  const out = [];
  const walk = (node) => {
    for (const child of node.Childs()) {
      if (child.IsHole()) continue;
      const outer = back(child.Contour());
      const holes = child.Childs().map((h) => back(h.Contour())).filter((h) => h.length >= 3 && Math.abs(area(h)) > 1e-3);
      if (outer.length >= 3 && Math.abs(area(outer)) > 1e-3) out.push({ outer, holes });
      for (const h of child.Childs()) walk(h); // 洞里的「岛」
    }
  };
  walk(tree);
  return out;
}

const fmt = (n) => (Math.round(n * 1000) / 1000).toString();
const poly = (l) => `[${l.map(([x, y]) => `(${fmt(x)},${fmt(y)})`).join(",")}]`;

// 个别字形按默认做法会出坏面（实测 880 个常用字里有 3 个），依次换这几种做法重试。
// mode=cut：洞用「切掉一根柱子」做；mode=holes：用 extrude2d 自带的 holes=。
const VARIANTS = [
  { grow: 0.01, simplify: 0.02, mode: "cut" },
  { grow: 0.05, simplify: 0.02, mode: "cut" },
  { grow: 0.01, simplify: 0.02, mode: "holes" },
  { grow: 0.05, simplify: 0.05, mode: "holes" },
  { grow: 0.1, simplify: 0.05, mode: "cut" },
  { grow: 0.1, simplify: 0.08, mode: "holes" },
];

function glyphExpr(loops, v, depth, shift) {
  const parts = shapes(loops, v).map(({ outer, holes }) => {
    if (v.mode === "holes") {
      const h = holes.length ? `, holes=[${holes.map((hh) => poly(shift(hh))).join(",")}]` : "";
      return `extrude2d(${poly(shift(outer))}, 0, ${fmt(depth)}${h})`;
    }
    const cuts = holes.map((hh) => ` | cut(extrude2d(${poly(shift(hh))}, -0.5, ${fmt(depth + 0.5)}))`).join("");
    return `extrude2d(${poly(shift(outer))}, 0, ${fmt(depth)})${cuts}`;
  });
  return parts.length ? parts[0] + parts.slice(1).map((p) => ` | add(${p})`).join("") : "";
}

const valid = (expr) => runSculta(["eval", "--strict", "-"], { input: `units("mm")\n_x = ${expr}\nx = _x\n` }).code === 0;

export async function textToSculta(text, { size = 10, depth = 2, weight = 700, font = null, spacing = 0, tol = 0.25, check = true } = {}) {
  const cps = [...new Set([...text].map((c) => c.codePointAt(0)).filter((c) => c !== 32))];
  const pick = font ? localFontFor(cps, font) : await notoFontsFor(cps, weight);
  if (!pick.size) throw new Error("文字是空的");
  let x = 0;
  const glyphs = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === 32) { x += size * 0.3 + spacing; continue; }
    const f = pick.get(cp);
    const g = f.glyphForCodePoint(cp);
    const loops = flatten(g.path.commands, size / f.unitsPerEm, x, tol);
    if (loops.length) glyphs.push({ ch, loops });
    x += g.advanceWidth * (size / f.unitsPerEm) + spacing;
  }
  if (!glyphs.length) throw new Error("没有生成任何轮廓");
  // 以全部轮廓的外框居中到原点。
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { loops } of glyphs) for (const l of loops) for (const [px, py] of l) {
    minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const shift = (l) => l.map(([px, py]) => [px - cx, py - cy]);

  let exprs = glyphs.map((g) => glyphExpr(g.loops, VARIANTS[0], depth, shift));
  const join = (list) => list[0] + list.slice(1).map((p) => ` | add(${p})`).join("");
  if (check && !valid(join(exprs))) {
    exprs = exprs.map((e, i) => {
      if (valid(e)) return e;
      for (const v of VARIANTS.slice(1)) {
        const alt = glyphExpr(glyphs[i].loops, v, depth, shift);
        if (alt && valid(alt)) return alt;
      }
      throw new Error(`「${glyphs[i].ch}」这个字转不成封闭的实体，换个字体（--font）或换个字`);
    });
    if (!valid(join(exprs))) throw new Error("文字各字单独都没问题，连在一起出了坏面：把字距调大一点（spacing=0.5）");
  }
  return { expr: join(exprs), width: maxX - minX, height: maxY - minY, pieces: glyphs.length };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("text.mjs")) {
  const a = parseArgs(process.argv.slice(2));
  if (!a.text) {
    console.error('用法：node scripts/text.mjs --text "年度之星" [--size 10] [--depth 2] [--weight 700] [--font 字体文件]');
    process.exit(2);
  }
  const r = await textToSculta(a.text, {
    size: Number(a.size ?? 10), depth: Number(a.depth ?? 2), weight: Number(a.weight ?? 700), font: a.font, spacing: Number(a.spacing ?? 0),
  });
  console.error(`宽 ${r.width.toFixed(1)} mm，高 ${r.height.toFixed(1)} mm，${r.pieces} 个字`);
  console.log(r.expr);
}
