// 公用工具：找到 Sculta 命令行、下载并缓存文件。
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SCULTA_VERSION = "0.4.6";
export const CACHE_DIR = process.env.AI3D_CACHE || join(homedir(), ".cache", "ai-3d-modeling");

const require = createRequire(join(SKILL_DIR, "package.json"));

// 优先用技能目录里装好的固定版本；没装时退回 npx（第一次会联网下载）。
export function scultaCommand() {
  try {
    const pkg = require.resolve("sculta-3d/package.json");
    const bin = join(dirname(pkg), "bin", "sculta.mjs");
    if (existsSync(bin)) return { cmd: process.execPath, pre: [bin] };
  } catch {}
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  return { cmd: npx, pre: ["-y", `sculta-3d@${SCULTA_VERSION}`], shell: process.platform === "win32" };
}

// inherit=true 时直接用当前终端的输入输出（可以用管道把模型传进去：eval -）。
export function runSculta(args, { input, inherit = false } = {}) {
  const { cmd, pre, shell } = scultaCommand();
  const opts = inherit ? { stdio: "inherit", shell } : { encoding: "utf8", input, shell, maxBuffer: 64 * 1024 * 1024 };
  const r = spawnSync(cmd, [...pre, ...args], opts);
  return { code: r.status ?? 1, stdout: r.stdout || "", stderr: r.stderr || "", error: r.error };
}

export function ensureDir(p) {
  mkdirSync(p, { recursive: true });
  return p;
}

// 依次试几个镜像地址，下载成功就写进缓存；已缓存的直接读。
export async function fetchCached(urls, cacheName, { binary = true } = {}) {
  const file = join(CACHE_DIR, cacheName);
  if (existsSync(file)) return binary ? readFileSync(file) : readFileSync(file, "utf8");
  const errors = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      ensureDir(dirname(file));
      writeFileSync(file, buf);
      return binary ? buf : buf.toString("utf8");
    } catch (e) {
      errors.push(`${url} -> ${e.message}`);
    }
  }
  throw new Error(`下载失败：\n${errors.join("\n")}`);
}

export function parseArgs(argv, flags = {}) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      if (flags[key] === "bool") out[key] = true;
      else out[key] = argv[++i];
    } else out._.push(a);
  }
  return out;
}
