// 一次出齐交付件：3D 模型（GLB）、打印文件（3MF、STL）、预览图、尺寸图，并做自检。
//
// 用法：node scripts/build.mjs <模型.sculta> [--out 目录] [--name 文件名] [--step] [--allow 检查代码[:零件名],...] [--size 1024]
//
// 脚本里可以写 text_any("任意文字", size=10, depth=2, weight=700, font="字体文件", spacing=0)，
// 会在交给 Sculta 之前换成立体字（文字中心在原点，字面朝 +Z，厚度从 z=0 到 depth）。
// 把它放在一条管道的开头：_t = text_any("年度之星", size=10, depth=1.5) | rot(90, 0, 0) | move(0, -35.8, 12)
import { readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { ensureDir, parseArgs, runSculta } from "./lib.mjs";
import { textToSculta } from "./text.mjs";

const a = parseArgs(process.argv.slice(2), { step: "bool" });
const src = a._[0];
if (!src) {
  console.error("用法：node scripts/build.mjs <模型.sculta> [--out 目录] [--name 文件名] [--step] [--allow 检查代码,...]");
  process.exit(2);
}
const name = a.name || basename(src, extname(src));
const out = ensureDir(resolve(a.out || join(resolve(src, ".."), `${name}-out`)));
const allow = new Set((a.allow || "").split(",").map((s) => s.trim()).filter(Boolean));
const size = String(a.size || 1024);
const f = (ext) => join(out, `${name}${ext}`);

// 1. 展开 text_any(...)
let script = readFileSync(src, "utf8");
const re = /text_any\(\s*"((?:[^"\\]|\\.)*)"((?:\s*,\s*\w+\s*=\s*(?:"[^"]*"|[-+\d.]+))*)\s*\)/g;
const texts = [];
for (const m of [...script.matchAll(re)]) {
  const opts = {};
  for (const kv of m[2].matchAll(/(\w+)\s*=\s*("([^"]*)"|[-+\d.]+)/g)) opts[kv[1]] = kv[3] ?? Number(kv[2]);
  const r = await textToSculta(m[1].replace(/\\"/g, '"'), opts);
  texts.push({ text: m[1], width: +r.width.toFixed(2), height: +r.height.toFixed(2), ...opts });
  script = script.replace(m[0], r.expr);
}
if (/text_any\(/.test(script)) {
  console.error('有 text_any(...) 没认出来：文字要用双引号，参数写成 size=10 这样的「名字=数字」。');
  process.exit(2);
}
if (!/units\(\s*"mm"\s*\)/.test(script)) console.error("提醒：脚本里没写 units(\"mm\")，Sculta 会按米算，打印文件尺寸会错。");
const gen = f(".gen.sculta");
writeFileSync(gen, script);

// 2. 建模 + 自检
const run = (args) => {
  const r = runSculta(args);
  if (r.code !== 0) {
    console.error(`Sculta 出错（退出码 ${r.code}）：\n${(r.stdout + r.stderr).trim()}`);
    process.exit(1);
  }
  return r.stdout;
};
const obs = JSON.parse(run(["eval", "--strict", "--critique", "--scene", "--json", gen]));
const HINT = {
  FLOATING_SHELL: "同一个零件里有没连上的部分（常见：把手、装饰悬空）。让它们互相嵌进去一点，或拆成单独命名的零件",
  PART_INTERSECTION: "两个零件互相穿插。要连成一体就用 add 合并；要分开就留出间隙",
  NEAR_GAP: "两个零件几乎贴着但没碰上，打印时可能粘连或断开",
  THIN_WALL: "有地方太薄，打印容易断或打不出来",
  INVALID_SOLID: "实体不合法（不封闭或自相交），换一种建法",
  DEGENERATE_FACES: "有退化的面（面积接近 0），检查重合的点或零厚度的地方",
  EXTREME_ASPECT: "有特别细长的面或零件，检查尺寸是不是写错了",
};
const lints = (obs.lint?.findings || []).map((x) => ({
  level: String(x.severity || "warn").toUpperCase(),
  code: x.code,
  part: x.part,
  message: `${x.part}：${HINT[x.code] || x.message}`,
}));
for (const w of obs.warnings || []) lints.push({ level: "WARN", code: "WARNING", message: String(w) });

// 3. 出文件
run(["eval", "--strict", "--scene", "--out", f(".glb"), "--render", f("-quad.png"), "--size", size, "--draw", f("-blueprint.svg"), gen]);
run(["eval", "--strict", "--scene", "--render", f("-iso.png"), "--view", "iso", "--size", size, gen]);
run(["eval", "--strict", "--scene", "--out", f(".3mf"), gen]);
run(["eval", "--strict", "--scene", "--out", f(".stl"), gen]);
if (a.step) run(["eval", "--strict", "--scene", "--out", f(".step"), gen]);

// 4. 整理尺寸和打印检查
const parts = Object.entries(obs.parts || {}).map(([n, p]) => ({
  name: n,
  size_mm: p.size.map((v) => +v.toFixed(2)),
  volume_cm3: +(p.volume / 1000).toFixed(2),
  pieces: p.components,
  watertight: p.watertight,
}));
const lo = [0, 1, 2].map((i) => Math.min(...Object.values(obs.parts).map((p) => p.bbox_min[i])));
const hi = [0, 1, 2].map((i) => Math.max(...Object.values(obs.parts).map((p) => p.bbox_max[i])));
const overall = hi.map((v, i) => +(v - lo[i]).toFixed(2));
const checks = [];
if (Math.abs(lo[2]) > 0.05) checks.push({ level: "WARN", code: "NOT_ON_BED", message: `最低点在 z=${lo[2].toFixed(2)}，打印要放平：整体移到 z=0` });

// --allow 代码 放行所有零件；--allow 代码:零件名 只放行这一个零件（例：文字零件每个字本来就分开，FLOATING_SHELL:label）。
const problems = [...lints, ...checks].filter((l) => l.level !== "INFO" && !allow.has(l.code) && !allow.has(`${l.code}:${l.part}`));
// 报告里只写相对路径，发给别人时不暴露本机目录。
const rel = (p) => relative(out, p).split("\\").join("/");
const report = {
  source: rel(resolve(src)),
  generated: rel(gen),
  overall_size_mm: overall,
  parts,
  texts,
  checks: [...lints, ...checks],
  allowed: [...allow],
  files: {
    model_glb: rel(f(".glb")),
    print_3mf: rel(f(".3mf")),
    print_stl: rel(f(".stl")),
    ...(a.step ? { cad_step: rel(f(".step")) } : {}),
    preview_quad_png: rel(f("-quad.png")),
    preview_iso_png: rel(f("-iso.png")),
    blueprint_svg: rel(f("-blueprint.svg")),
  },
};
writeFileSync(f("-report.json"), JSON.stringify(report, null, 2));

console.log(`整体尺寸（长×宽×高）：${overall.join(" × ")} mm`);
for (const p of parts) console.log(`- ${p.name}：${p.size_mm.join(" × ")} mm，体积 ${p.volume_cm3} cm³${p.pieces > 1 ? `，${p.pieces} 块` : ""}`);
console.log(`文件在 ${out}`);
if (problems.length) {
  console.log("\n自检没过（改模型后重跑；确认没问题的可以用 --allow 代码 放行）：");
  for (const p of problems) console.log(`- [${p.code}] ${p.message}`);
  process.exit(3);
}
console.log("自检通过。");
