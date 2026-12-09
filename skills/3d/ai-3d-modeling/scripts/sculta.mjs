// 直接调用技能里固定版本的 Sculta 命令行，参数原样转过去。
// 例：node scripts/sculta.mjs spec        # 读建模语言说明（约 500 token）
//     node scripts/sculta.mjs spec --topic curves
import { runSculta } from "./lib.mjs";

const r = runSculta(process.argv.slice(2));
process.stdout.write(r.stdout);
process.stderr.write(r.stderr);
process.exit(r.code);
