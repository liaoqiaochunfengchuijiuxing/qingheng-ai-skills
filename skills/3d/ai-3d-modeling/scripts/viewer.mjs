// 把 GLB 做成一个单文件网页：手机、电脑打开就能拖着转、双指缩放，不用装软件。
// 网页里内嵌了 Google 开源的 model-viewer（Apache-2.0）和模型本身，可以直接发文件，也可以放到任何静态网址。
//
// 用法：node scripts/viewer.mjs <模型.glb> [--out 网页.html] [--title 标题] [--note 一行说明] [--color 背景色]
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { CACHE_DIR, fetchCached, parseArgs } from "./lib.mjs";

const MV_VERSION = "4.4.0";
const a = parseArgs(process.argv.slice(2));
const glb = a._[0];
if (!glb) {
  console.error("用法：node scripts/viewer.mjs <模型.glb> [--out 网页.html] [--title 标题] [--note 一行说明]");
  process.exit(2);
}
const base = basename(glb, extname(glb));
const out = resolve(a.out || join(dirname(resolve(glb)), `${base}-viewer.html`));

async function modelViewerJs() {
  const path = `dist/model-viewer.min.js`;
  try {
    return await fetchCached([
      `https://registry.npmmirror.com/@google/model-viewer/${MV_VERSION}/files/${path}`,
      `https://unpkg.com/@google/model-viewer@${MV_VERSION}/${path}`,
      `https://cdn.jsdelivr.net/npm/@google/model-viewer@${MV_VERSION}/${path}`,
    ], `model-viewer-${MV_VERSION}.min.js`, { binary: false });
  } catch (e) {
    // 退路：用 npm 自己的镜像设置下载整个包，再取出这一个文件。
    const dir = mkdtempSync(join(tmpdir(), "mv-"));
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    const r = spawnSync(npm, ["pack", `@google/model-viewer@${MV_VERSION}`, "--pack-destination", dir], { encoding: "utf8", shell: process.platform === "win32" });
    const tgz = join(dir, `google-model-viewer-${MV_VERSION}.tgz`);
    if (r.status !== 0 || !existsSync(tgz)) throw e;
    spawnSync("tar", ["-xzf", tgz, "-C", dir, `package/${path}`]);
    const js = readFileSync(join(dir, "package", path), "utf8");
    writeFileSync(join(CACHE_DIR, `model-viewer-${MV_VERSION}.min.js`), js);
    return js;
  }
}

// 尺寸：优先读 build.mjs 写的报告。
let sizeLine = "";
const reportPath = join(dirname(resolve(glb)), `${base}-report.json`);
if (existsSync(reportPath)) {
  const r = JSON.parse(readFileSync(reportPath, "utf8"));
  if (r.overall_size_mm) sizeLine = `尺寸 ${r.overall_size_mm.map((v) => Math.round(v * 10) / 10).join(" × ")} mm`;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const title = a.title || base;
const note = [a.note, sizeLine].filter(Boolean).join(" · ");
const bg = a.color || "#f3f1ec";
const js = (await modelViewerJs()).replace(/<\/script/gi, "<\\/script");
const data = readFileSync(glb).toString("base64");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<style>
  html, body { margin: 0; height: 100%; background: ${esc(bg)}; font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; color: #2b2b2b; }
  header { position: fixed; top: 0; left: 0; right: 0; padding: 18px 20px 0; text-align: center; pointer-events: none; z-index: 2; }
  h1 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px; }
  .note { margin-top: 6px; font-size: 13px; color: #6b6b6b; }
  model-viewer { width: 100%; height: 100%; --poster-color: transparent; }
  .hint { position: fixed; bottom: calc(16px + env(safe-area-inset-bottom)); left: 0; right: 0; text-align: center; font-size: 12px; color: #8a8a8a; pointer-events: none; }
</style>
</head>
<body>
<header><h1>${esc(title)}</h1>${note ? `<div class="note">${esc(note)}</div>` : ""}</header>
<model-viewer src="data:model/gltf-binary;base64,${data}" alt="${esc(title)}"
  camera-controls touch-action="pan-y" auto-rotate auto-rotate-delay="1500" rotation-per-second="20deg"
  interaction-prompt="none" shadow-intensity="1" shadow-softness="0.8" exposure="1.05"
  environment-image="neutral" camera-orbit="30deg 72deg auto" min-camera-orbit="auto auto 5%"></model-viewer>
<div class="hint">单指拖动旋转 · 双指缩放</div>
<!-- 3D 显示组件：Google model-viewer ${MV_VERSION}（Apache License 2.0，https://github.com/google/model-viewer） -->
<script type="module">
${js}
</script>
</body>
</html>
`;
writeFileSync(out, html);
console.log(`网页：${out}（${(html.length / 1024 / 1024).toFixed(1)} MB，单个文件，可直接发送或放到任何静态网址）`);
