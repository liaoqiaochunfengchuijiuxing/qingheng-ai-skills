// 一次出齐交付件：3D 模型（GLB）、打印文件（3MF、STL）、预览图（斜视、正视、四视图）、尺寸图，并做自检。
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
  FLOATING_SHELL: "零件里有一块没连到任何东西上（常见：把手、装饰悬空）。让它嵌进相邻的形状 0.2～1 mm；确实要单独打印的件可以放行",
  PART_INTERSECTION: "两个零件互相穿插。要连成一体就用 add 合进一个零件；多色零件让后做的颜色 cut 掉先做的（见 references/recipes.md 第 8 段）",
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
// Sculta 的警告翻成中文；常见的两种单独给代码，方便放行。
for (const w of obs.warnings || []) {
  const t = String(w);
  let m;
  if (/fell back to 1-segment chamfer/.test(t))
    lints.push({ level: "WARN", code: "BEVEL_FALLBACK", message: "多段圆角（segs>1）只支持 vertical、top_rim、bottom_rim、outer_rim；all、sharp 会退成一刀斜切角。要圆润的块就分三次倒：bevel(vertical, r, segs=8) | bevel(top_rim, r, segs=8) | bevel(bottom_rim, r, segs=8)" });
  else if ((m = t.match(/width=([\d.]+) clamped to ([\d.]+)/)))
    lints.push({ level: "WARN", code: "BEVEL_CLAMPED", message: `倒角宽度 ${m[1]} 超过了这条边能放下的最大值，被截短成 ${(+m[2]).toFixed(2)}：把宽度改到 ${(Math.floor(m[2] * 10) / 10).toFixed(1)} 以下` });
  else if ((m = t.match(/part '([^']+)' has (\d+) micro-sliver faces?/)))
    lints.push({ level: "WARN", code: "SLIVER_FACES", part: m[1], message: `${m[1]}：有 ${m[2]} 个极细的碎面（又窄又长、面积接近 0 的三角面），多半是两个形状的面几乎重合，或切口正好贴着边。一般不影响显示和打印；要消掉就把相关形状错开 0.05 mm 以上，或让切割形状多伸出去一点。看图确认无碍可以 --allow SLIVER_FACES:${m[1]}` });
  else lints.push({ level: "WARN", code: "WARNING", message: `Sculta 警告：${t}（先看图确认有没有异常，再决定改模型还是放行）` });
}

// 2b. 用体积核对「穿插」和「悬空」：Sculta 对只是贴合的零件也会报穿插，对分成几块但都连在别的零件上的（左右耳、文字）也会报悬空。
//     把零件合起来再量：重叠 = 各自体积之和 − 合并后体积；某个零件加进来后整体块数变多，才说明它真有一块悬空。
//     贴合面完全重合时合并偶尔会因为数值误差失败（和合并顺序有关），依次换顺序重试；
//     还不行时，重叠改用求交（结果为空就是没重叠），块数改用合并后体素重建再数。
//     有两个以上零件时，总要核对全部零件合起来是不是一整块（零件各自完整、彼此没接上时，Sculta 不会报）。
const names = Object.keys(obs.parts || {});
const vol = (p) => p.volume;
const vu = /units\(\s*"mm"\s*\)/.test(script) ? "mm³" : "（模型单位）³";
const verify = { checked: false };
const chain = (list) => list.map((n, i) => (i ? `add(${n})` : n)).join(" | ");
const evalLines = (lines) => {
  const r = runSculta(["eval", "--json", "-"], { input: `${script}\n\n${lines.join("\n")}\n` });
  try {
    const o = JSON.parse(r.stdout);
    return o.ok === false ? { error: String(o.error || "") } : { parts: o.parts };
  } catch {
    return { error: (r.stdout + r.stderr).trim() };
  }
};
const orders = (list) => {
  const byVol = [...list].sort((x, y) => vol(obs.parts[y]) - vol(obs.parts[x]));
  const seen = new Set();
  return [list, [...list].reverse(), byVol, [...byVol].reverse(), ...list.map((_, i) => [...list.slice(i), ...list.slice(0, i)])]
    .filter((o) => !seen.has(o.join()) && seen.add(o.join()));
};
const lo0 = [0, 1, 2].map((i) => Math.min(...names.map((n) => obs.parts[n].bbox_min[i])));
const hi0 = [0, 1, 2].map((i) => Math.max(...names.map((n) => obs.parts[n].bbox_max[i])));
const voxel = +Math.max(0.1, Math.hypot(...hi0.map((v, i) => v - lo0[i])) / 1000).toFixed(2);
// 合并一组零件，返回合并后的体积和块数；同一组只算一次。
const cache = new Map();
const keyOf = (mode, list) => `${mode}:${[...list].sort().join(",")}`;
const exactUnion = (list) => {
  const k = keyOf("e", list);
  if (!cache.has(k)) {
    let res = null;
    for (const o of orders(list)) if ((res = evalLines([`zzq = ${chain(o)}`]).parts?.zzq)) break;
    cache.set(k, res);
  }
  return cache.get(k);
};
const voxelUnion = (list) => {
  const k = keyOf("v", list);
  if (!cache.has(k)) cache.set(k, evalLines([`zzq = ${chain(list)} | remesh(voxel_size=${voxel})`]).parts?.zzq || null);
  return cache.get(k);
};
// 块数：能精确合并就用精确的，不能就用体素重建的；approx 标出是哪种。
const piecesOf = (list, approx) => {
  if (list.length === 1 && !approx) return obs.parts[list[0]].components;
  const u = approx ? voxelUnion(list) : exactUnion(list);
  return u ? u.components : null;
};
const needs = names.length > 1 || lints.some((l) => l.code === "PART_INTERSECTION" || l.code === "FLOATING_SHELL");
if (needs && names.length) {
  verify.checked = true;
  const failed = [];
  const pairs = lints.filter((l) => l.code === "PART_INTERSECTION").map((l) => l.part.split("<->"));
  const floating = [...new Set(lints.filter((l) => l.code === "FLOATING_SHELL").map((l) => l.part))];
  // 先把要用的合并一次全算；成功的直接进缓存，失败了再逐项换顺序。
  const lists = [];
  if (names.length > 1) lists.push(names, ...floating.map((n) => names.filter((x) => x !== n)).filter((l) => l.length > 1));
  lists.push(...pairs);
  const first = evalLines(lists.map((l, i) => `zzq_${i} = ${chain(l)}`)).parts;
  if (first) lists.forEach((l, i) => cache.set(keyOf("e", l), first[`zzq_${i}`] || null));

  const exactAll = names.length > 1 ? exactUnion(names) : obs.parts[names[0]];
  const approx = !exactAll;
  if (exactAll && names.length > 1) {
    const sum = names.reduce((t, n) => t + vol(obs.parts[n]), 0);
    verify.total_overlap = +Math.max(sum - vol(exactAll), 0).toFixed(3);
  }
  const cAll = piecesOf(names, approx);
  if (cAll !== null) verify.assembly_pieces = cAll;
  if (approx) verify.voxel_check_mm = voxel;
  if (names.length > 1 && cAll > 1)
    lints.push({
      level: "WARN",
      code: "ASSEMBLY_SPLIT",
      part: "",
      message: `全部零件合起来是 ${cAll} 块，没连成一个整体${approx ? `（按 ${voxel} mm 精度核对）` : ""}。本来就分开打印的几件（比如盒子和旁边的盖子）用 --allow ASSEMBLY_SPLIT 放行，并在回复里说明；否则看 -front.png、-quad.png 找出没接上的地方，让它嵌进相邻的形状 0.2～1 mm`,
    });

  pairs.forEach(([x, y]) => {
    const l = lints.find((q) => q.code === "PART_INTERSECTION" && q.part === `${x}<->${y}`);
    let ov = null;
    const u = exactUnion([x, y]);
    if (u) ov = vol(obs.parts[x]) + vol(obs.parts[y]) - vol(u);
    else {
      const r = evalLines([`zzq = ${x} | intersect(${y})`]);
      if (r.parts?.zzq) ov = vol(r.parts.zzq);
      else if (/empty result/.test(r.error || "")) ov = 0;
    }
    if (ov === null) return failed.push(`${x} 和 ${y} 的重叠`);
    const tol = 1e-5 * (vol(obs.parts[x]) + vol(obs.parts[y]));
    if (ov <= tol) Object.assign(l, { level: "INFO", message: `${x} 和 ${y} 只是贴合，核对重叠 ${Math.max(ov, 0).toFixed(2)} ${vu}，不算穿插` });
    else Object.assign(l, { verified: true, message: `${x} 和 ${y} 重叠约 ${ov.toFixed(2)} ${vu}（核对确认）。${HINT.PART_INTERSECTION}` });
  });

  floating.forEach((n) => {
    const l = lints.find((q) => q.code === "FLOATING_SHELL" && q.part === n);
    const pieces = obs.parts[n].components;
    if (names.length < 2) {
      Object.assign(l, { verified: true, message: `${n}：分成 ${pieces} 块，彼此没连上（核对确认）。${HINT.FLOATING_SHELL}` });
      return;
    }
    const rest = names.filter((x) => x !== n);
    // 两边用同一种算法比：全部能精确合并时，去掉它的那组也先试精确的，不行就两边都用体素重建。
    let ap = approx;
    let cWo = piecesOf(rest, ap);
    if (cWo === null && !ap) {
      ap = true;
      cWo = piecesOf(rest, true);
    }
    const cA = piecesOf(names, ap);
    if (cWo === null || cA === null) return failed.push(`${n} 是否悬空`);
    const how = ap ? `，按 ${voxel} mm 精度核对` : "";
    if (cA <= cWo)
      Object.assign(l, {
        level: "INFO",
        message: `${n} 分成 ${pieces} 块，每块都接在别的零件上，不是它造成的悬空${cA > 1 ? `（但整个模型是 ${cA} 块，见 ASSEMBLY_SPLIT${how}）` : `（全部零件合起来是 1 块${how}）`}`,
      });
    else Object.assign(l, { verified: true, message: `${n}：分成 ${pieces} 块，加上它以后整体从 ${cWo} 块变成 ${cA} 块${how}，说明有块没连到任何东西上（核对确认）。${HINT.FLOATING_SHELL}` });
  });
  if (failed.length) verify.error = `有 ${failed.length} 项没核对成（${failed.join("、")}），这几项按 Sculta 原始结果报告，请看图确认`;
}

// 3. 出文件
run(["eval", "--strict", "--scene", "--out", f(".glb"), "--render", f("-quad.png"), "--size", size, "--draw", f("-blueprint.svg"), gen]);
run(["eval", "--strict", "--scene", "--render", f("-iso.png"), "--view", "iso", "--size", size, gen]);
run(["eval", "--strict", "--scene", "--render", f("-front.png"), "--view", "front", "--size", size, gen]);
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

// --allow 代码:零件名 只放行这一个零件；--allow 代码 放行这一类，但不放行经体积核对确认的真问题（verified），
// 那些必须逐个写 代码:零件名，免得一句整类放行把真悬空、真穿插一起放掉。
const all = [...lints, ...checks];
const isAllowed = (l) => allow.has(`${l.code}:${l.part}`) || (allow.has(l.code) && !l.verified);
const problems = all.filter((l) => l.level !== "INFO" && !isAllowed(l));
const allowedItems = all.filter((l) => l.level !== "INFO" && isAllowed(l));
const wideBlocked = problems.filter((l) => l.verified && allow.has(l.code));
// 报告里只写相对路径，发给别人时不暴露本机目录。
const rel = (p) => relative(out, p).split("\\").join("/");
const report = {
  source: rel(resolve(src)),
  generated: rel(gen),
  overall_size_mm: overall,
  parts,
  texts,
  checks: all,
  verify,
  allowed: [...allow],
  allowed_items: allowedItems.map((l) => ({ code: l.code, part: l.part, message: l.message })),
  files: {
    model_glb: rel(f(".glb")),
    print_3mf: rel(f(".3mf")),
    print_stl: rel(f(".stl")),
    ...(a.step ? { cad_step: rel(f(".step")) } : {}),
    preview_quad_png: rel(f("-quad.png")),
    preview_iso_png: rel(f("-iso.png")),
    preview_front_png: rel(f("-front.png")),
    blueprint_svg: rel(f("-blueprint.svg")),
  },
};
writeFileSync(f("-report.json"), JSON.stringify(report, null, 2));

console.log(`整体尺寸（长×宽×高）：${overall.join(" × ")} mm`);
for (const p of parts) console.log(`- ${p.name}：${p.size_mm.join(" × ")} mm，体积 ${p.volume_cm3} cm³${p.pieces > 1 ? `，${p.pieces} 块` : ""}`);
console.log(`文件在 ${out}`);
const notes = lints.filter((l) => l.level === "INFO");
if (notes.length) {
  console.log("\n核对过、不算问题：");
  for (const p of notes) console.log(`- [${p.code}] ${p.message}`);
}
if (verify.error) console.log(`\n提醒：${verify.error}`);
if (allowedItems.length) {
  console.log("\n已放行（回复里要逐条告诉用户放行了什么、为什么，不能只说「自检通过」）：");
  for (const p of allowedItems) console.log(`- [${p.code}${p.part ? `:${p.part}` : ""}] ${p.message}`);
}
if (problems.length) {
  console.log("\n自检没过（改模型后重跑；确认没问题的用 --allow 代码:零件名 逐个放行，并在回复里说明）：");
  for (const p of problems) console.log(`- [${p.code}${p.part ? `:${p.part}` : ""}] ${p.message}`);
  if (wideBlocked.length)
    console.log(`\n上面有 ${wideBlocked.length} 项经核对确认是真问题，整类 --allow 代码 对它们不生效；真要放行就写 ${wideBlocked.map((l) => `${l.code}:${l.part}`).join(",")}`);
  process.exit(3);
}
console.log(allowedItems.length ? `自检通过（放行了 ${allowedItems.length} 项，见上）。` : "自检通过。");
