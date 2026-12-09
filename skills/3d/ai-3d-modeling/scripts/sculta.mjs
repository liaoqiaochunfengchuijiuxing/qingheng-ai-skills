// 直接调用技能里固定版本的 Sculta 命令行，参数和输入原样转过去。
// 例：node scripts/sculta.mjs spec                     # 读建模语言说明（约 500 token）
//     node scripts/sculta.mjs spec --topic curves
//     cat 模型.sculta | node scripts/sculta.mjs eval --json -   # 用管道传模型
import { runSculta } from "./lib.mjs";

const r = runSculta(process.argv.slice(2), { inherit: true });
if (r.error) console.error(`没能启动 Sculta：${r.error.message}`);
process.exit(r.code);
