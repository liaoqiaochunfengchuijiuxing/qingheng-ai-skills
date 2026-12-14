#!/usr/bin/env node
/**
 * audit-ui.mjs — Commercial-grade zero-dependency CLI UI Design Engineering Auditor
 * Node 18+ built-ins only.
 *
 * Usage:
 *   node scripts/audit-ui.mjs <target-dir-or-file> [--json] [--strict] [--design-md <path>]
 *   node scripts/audit-ui.mjs --help
 *
 * Engines:
 *   (A) Theme-Aware WCAG AA/AAA Contrast Auditor (hex/rgb/hsl/color-mix/var + alpha compositing + nearest passing hex)
 *   (B) Motion & Compositor Auditor
 *   (C) Reduced Motion & Reduced Transparency Auditor
 *   (D) Mobile-Native & Touch Craft Auditor
 *   (E) Typography, Tabular Nums & CJK Ergonomics Auditor
 *   (F) Keyboard, A11y & CJK IME Guard Auditor
 *   (G) Anti-AI-Slop Chrome Detector
 *   (H) DESIGN.md Spec Linter
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

const USAGE = `audit-ui.mjs — Zero-dependency CLI UI Design Engineering Auditor (Node 18+)

Usage:
  node scripts/audit-ui.mjs <target-dir-or-file> [options]

Options:
  --json                 Output structured JSON report
  --strict               Exit with code 1 if any FLOOR [BLOCK] issues exist
  --design-md <path>     Explicit path to DESIGN.md specification to lint
  -h, --help             Show this help message and exit 0

Scanned Extensions:
  .css .html .htm .js .mjs .jsx .ts .tsx .vue .svelte
  (Automatically skips node_modules, .git, dist, build, vendor, *.min.js, *.min.css)

Audit Engines:
  A. Theme-Aware WCAG AA/AAA Contrast Matrix + Nearest Passing Hex Solver
  B. Motion & Compositor Guard (transition:all, layout-thrash, ease-in, duration, blur, hover filter)
  C. Reduced Motion & Reduced Transparency Guard
  D. Mobile-Native & Touch Craft (hover media, dvh/svh, overflow-x:clip, iOS 16px input, viewport)
  E. Typography, Tabular Nums & CJK Ergonomics
  F. Keyboard, A11y & CJK IME Guard (isComposing/229, role="button", :focus-visible, outline)
  G. Anti-AI-Slop Chrome Detector (raw OS emojis in UI chrome, inline style proliferation)
  H. DESIGN.md 10-Section Spec Linter`

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseCli(argv) {
  const opts = { target: null, json: false, strict: false, designMd: null, help: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '-h' || a === '--help') {
      opts.help = true
    } else if (a === '--json') {
      opts.json = true
    } else if (a === '--strict') {
      opts.strict = true
    } else if (a === '--design-md') {
      const next = argv[++i]
      if (!next || next.startsWith('--')) throw new Error('Missing value for --design-md')
      opts.designMd = resolve(next)
    } else if (a.startsWith('-')) {
      throw new Error(`Unknown option: ${a}`)
    } else if (!opts.target) {
      opts.target = resolve(a)
    } else {
      throw new Error(`Unexpected extra argument: ${a}`)
    }
  }
  return opts
}

// ============================================================================
// File Discovery & Helpers
// ============================================================================

const SCAN_EXTS = new Set(['.css', '.html', '.htm', '.js', '.mjs', '.jsx', '.ts', '.tsx', '.vue', '.svelte'])
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'vendor', '.next', '.nuxt', 'coverage', '.cache', 'out'])
const SKIP_FILE_RE = /\.(min|bundle)\.(js|mjs|css)$/i

function collectFiles(targetPath) {
  const st = statSync(targetPath)
  if (st.isFile()) {
    const ext = extname(targetPath).toLowerCase()
    if (SCAN_EXTS.has(ext) && !SKIP_FILE_RE.test(basename(targetPath))) return [targetPath]
    return []
  }
  const out = []
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const ent of entries) {
      const full = join(dir, ent.name)
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walk(full)
      } else if (ent.isFile()) {
        const ext = extname(ent.name).toLowerCase()
        if (SCAN_EXTS.has(ext) && !SKIP_FILE_RE.test(ent.name)) out.push(full)
      }
    }
  }
  walk(targetPath)
  return out
}

function findDesignMd(targetPath, explicitPath) {
  if (explicitPath) {
    if (!existsSync(explicitPath)) throw new Error(`DESIGN.md not found at: ${explicitPath}`)
    return explicitPath
  }
  const st = statSync(targetPath)
  const baseDir = st.isDirectory() ? targetPath : dirname(targetPath)
  const candidates = [
    join(baseDir, 'DESIGN.md'),
    join(dirname(baseDir), 'DESIGN.md'),
  ]
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile()) return c
  }
  return null
}

function relPath(rootDir, filePath) {
  const r = relative(rootDir, filePath)
  return (r || basename(filePath)).replace(/\\/g, '/')
}

function offsetToLine(text, offset) {
  let line = 1
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++
  }
  return line
}

function buildLineStarts(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1)
  }
  return starts
}

function fastLineAt(starts, offset) {
  let lo = 0
  let hi = starts.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (starts[mid] <= offset) lo = mid + 1
    else hi = mid - 1
  }
  return Math.max(1, hi + 1)
}

// ============================================================================
// Comment Stripping (Preserves Line Numbers 1:1)
// ============================================================================

function stripCssComments(css) {
  let out = ''
  let i = 0
  let quote = ''
  while (i < css.length) {
    const ch = css[i]
    const nx = css[i + 1]
    if (quote) {
      out += ch
      if (ch === '\\' && nx) {
        out += nx
        i += 2
        continue
      }
      if (ch === quote) quote = ''
      i++
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      out += ch
      i++
      continue
    }
    if (ch === '/' && nx === '*') {
      out += '  '
      i += 2
      while (i < css.length && !(css[i] === '*' && css[i + 1] === '/')) {
        out += css[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < css.length) {
        out += '  '
        i += 2
      }
      continue
    }
    out += ch
    i++
  }
  return out
}

function stripHtmlComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
}

function stripJsComments(code) {
  let out = ''
  let i = 0
  let state = 'code' // code | sq | dq | tpl | line | block
  while (i < code.length) {
    const ch = code[i]
    const nx = code[i + 1]
    if (state === 'line') {
      if (ch === '\n') {
        out += '\n'
        state = 'code'
      } else {
        out += ' '
      }
      i++
      continue
    }
    if (state === 'block') {
      if (ch === '*' && nx === '/') {
        out += '  '
        i += 2
        state = 'code'
      } else {
        out += ch === '\n' ? '\n' : ' '
        i++
      }
      continue
    }
    if (state === 'sq' || state === 'dq' || state === 'tpl') {
      const end = state === 'sq' ? "'" : state === 'dq' ? '"' : '`'
      out += ch
      if (ch === '\\' && nx) {
        out += nx
        i += 2
        continue
      }
      if (ch === end) state = 'code'
      i++
      continue
    }
    if (ch === '/' && nx === '/') {
      out += '  '
      i += 2
      state = 'line'
      continue
    }
    if (ch === '/' && nx === '*') {
      out += '  '
      i += 2
      state = 'block'
      continue
    }
    if (ch === "'") state = 'sq'
    else if (ch === '"') state = 'dq'
    else if (ch === '`') state = 'tpl'
    out += ch
    i++
  }
  return out
}

// ============================================================================
// Brace-Aware Recursive CSS AST Parser (Line-Accurate)
// ============================================================================

function parseCss(rawCss, lineOffset = 0) {
  const clean = stripCssComments(rawCss)
  const starts = buildLineStarts(clean)
  const lineAt = (off) => fastLineAt(starts, off) + lineOffset

  let pos = 0
  const len = clean.length

  function skipWs() {
    while (pos < len && /\s/.test(clean[pos])) pos++
  }

  function readBalanced(stopChars) {
    const start = pos
    let quote = ''
    let paren = 0
    while (pos < len) {
      const ch = clean[pos]
      if (quote) {
        if (ch === '\\' && pos + 1 < len) {
          pos += 2
          continue
        }
        if (ch === quote) quote = ''
        pos++
        continue
      }
      if (ch === '"' || ch === "'") {
        quote = ch
        pos++
        continue
      }
      if (ch === '(') paren++
      else if (ch === ')') paren = Math.max(0, paren - 1)
      else if (paren === 0 && stopChars.includes(ch)) break
      pos++
    }
    return clean.slice(start, pos)
  }

  function parseDeclarationsBlock() {
    const decls = []
    while (pos < len) {
      skipWs()
      if (pos >= len || clean[pos] === '}') break
      if (clean[pos] === ';') {
        pos++
        continue
      }
      const dStart = pos
      const chunk = readBalanced([';', '}'])
      if (pos < len && clean[pos] === ';') pos++
      const colonIdx = chunk.indexOf(':')
      if (colonIdx > 0) {
        const prop = chunk.slice(0, colonIdx).trim()
        const value = chunk.slice(colonIdx + 1).trim()
        if (prop) decls.push({ prop, value, line: lineAt(dStart) })
      }
    }
    return decls
  }

  function parseNodes(stopAtBrace) {
    const nodes = []
    while (pos < len) {
      skipWs()
      if (pos >= len) break
      if (stopAtBrace && clean[pos] === '}') {
        pos++
        break
      }
      if (clean[pos] === ';') {
        pos++
        continue
      }
      const startPos = pos
      const startLine = lineAt(startPos)
      const header = readBalanced(['{', ';', '}']).trim()
      if (pos >= len) break
      if (clean[pos] === '}') {
        if (stopAtBrace) pos++
        break
      }
      if (clean[pos] === ';') {
        pos++
        if (header.startsWith('@')) {
          const m = header.match(/^@([\w-]+)\s*([\s\S]*)$/)
          if (m) nodes.push({ type: 'atrule', name: m[1].toLowerCase(), prelude: m[2].trim(), startLine, endLine: lineAt(pos), declarations: [], children: [] })
        }
        continue
      }
      // clean[pos] === '{'
      pos++ // consume '{'
      if (header.startsWith('@')) {
        const m = header.match(/^@([\w-]+)\s*([\s\S]*)$/)
        const name = m ? m[1].toLowerCase() : ''
        const prelude = m ? m[2].trim() : ''
        if (['media', 'supports', 'layer', 'container', 'scope', 'document', 'starting-style', 'keyframes', '-webkit-keyframes'].includes(name)) {
          const children = parseNodes(true)
          nodes.push({ type: 'atrule', name, prelude, startLine, endLine: lineAt(pos), declarations: [], children })
        } else {
          const declarations = parseDeclarationsBlock()
          if (pos < len && clean[pos] === '}') pos++
          nodes.push({ type: 'atrule', name, prelude, startLine, endLine: lineAt(pos), declarations, children: [] })
        }
      } else {
        const declarations = parseDeclarationsBlock()
        if (pos < len && clean[pos] === '}') pos++
        if (header) {
          nodes.push({ type: 'rule', selector: header.replace(/\s+/g, ' ').trim(), startLine, endLine: lineAt(pos), declarations, children: [] })
        }
      }
    }
    return nodes
  }

  return parseNodes(false)
}

function walkCss(nodes, visitor, ctx = { mediaStack: [], inKeyframes: false }) {
  for (const node of nodes) {
    visitor(node, ctx)
    if (node.children && node.children.length) {
      const nextCtx = {
        mediaStack: node.type === 'atrule' && node.name === 'media' ? [...ctx.mediaStack, node.prelude] : ctx.mediaStack,
        inKeyframes: ctx.inKeyframes || (node.type === 'atrule' && (node.name === 'keyframes' || node.name === '-webkit-keyframes')),
      }
      walkCss(node.children, visitor, nextCtx)
    }
  }
}

// ============================================================================
// Color Math, Parsing, var()/color-mix() Resolution & WCAG Contrast Engine
// ============================================================================

const NAMED_COLORS = {
  white: [255, 255, 255, 1],
  black: [0, 0, 0, 1],
  transparent: [0, 0, 0, 0],
  red: [255, 0, 0, 1],
  green: [0, 128, 0, 1],
  blue: [0, 0, 255, 1],
  yellow: [255, 255, 0, 1],
  orange: [255, 165, 0, 1],
  purple: [128, 0, 128, 1],
  pink: [255, 192, 203, 1],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  silver: [192, 192, 192, 1],
  navy: [0, 0, 128, 1],
  teal: [0, 128, 128, 1],
  cyan: [0, 255, 255, 1],
  magenta: [255, 0, 255, 1],
  maroon: [128, 0, 0, 1],
  olive: [128, 128, 0, 1],
  lime: [0, 255, 0, 1],
  aqua: [0, 255, 255, 1],
  fuchsia: [255, 0, 255, 1],
  ivory: [255, 255, 240, 1],
  beige: [245, 245, 220, 1],
  crimson: [220, 20, 60, 1],
  indigo: [75, 0, 130, 1],
  coral: [255, 127, 80, 1],
  gold: [255, 215, 0, 1],
  slate: [112, 128, 144, 1],
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function splitTopLevel(str, delim = ',') {
  const parts = []
  let cur = ''
  let depth = 0
  let quote = ''
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]
    if (quote) {
      cur += ch
      if (ch === '\\' && i + 1 < str.length) {
        cur += str[++i]
        continue
      }
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
      continue
    }
    if (ch === '(') depth++
    else if (ch === ')') depth = Math.max(0, depth - 1)
    if (depth === 0 && ch === delim) {
      parts.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim()) parts.push(cur.trim())
  return parts
}

function parseAlpha(tok) {
  if (tok == null) return 1
  const s = String(tok).trim()
  if (s.endsWith('%')) return clamp(parseFloat(s) / 100, 0, 1)
  const v = parseFloat(s)
  return Number.isFinite(v) ? clamp(v, 0, 1) : 1
}

function parseChannel255(tok) {
  const s = String(tok).trim()
  if (s.endsWith('%')) return clamp((parseFloat(s) / 100) * 255, 0, 255)
  const v = parseFloat(s)
  return Number.isFinite(v) ? clamp(v, 0, 255) : NaN
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360
  s = clamp(s, 0, 1)
  l = clamp(l, 0, 1)
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r1 = 0, g1 = 0, b1 = 0
  if (h < 60) [r1, g1, b1] = [c, x, 0]
  else if (h < 120) [r1, g1, b1] = [x, c, 0]
  else if (h < 180) [r1, g1, b1] = [0, c, x]
  else if (h < 240) [r1, g1, b1] = [0, x, c]
  else if (h < 300) [r1, g1, b1] = [x, 0, c]
  else [r1, g1, b1] = [c, 0, x]
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255]
}

function rgbToHsl(r, g, b) {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s, l]
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('')
  )
}

function compositeOver(fg, bg) {
  const a = fg.a
  if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b, a: 1 }
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  }
}

function relativeLuminance(rgb) {
  const lin = (v) => {
    const s = clamp(v / 255, 0, 1)
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b)
}

function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1)
  const l2 = relativeLuminance(c2)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function parseColor(raw, tokens = {}, depth = 0) {
  if (!raw || depth > 12) return null
  let s = String(raw).trim()
  if (!s) return null
  s = s.replace(/\s*!important\s*$/i, '').trim()

  // Named colors
  const lower = s.toLowerCase()
  if (NAMED_COLORS[lower]) {
    const [r, g, b, a] = NAMED_COLORS[lower]
    return { r, g, b, a }
  }

  // var(--name[, fallback])
  if (/^var\(/i.test(s) && s.endsWith(')')) {
    const inner = s.slice(4, -1).trim()
    const parts = splitTopLevel(inner, ',')
    const varName = parts[0]?.trim()
    const fallback = parts.slice(1).join(',').trim()
    if (varName && tokens[varName]?.value) {
      const resolved = parseColor(tokens[varName].value, tokens, depth + 1)
      if (resolved) return resolved
    }
    if (fallback) return parseColor(fallback, tokens, depth + 1)
    return null
  }

  // Hex (#rgb, #rgba, #rrggbb, #rrggbbaa)
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)
  if (hexMatch) {
    const h = hexMatch[1]
    if (h.length === 3 || h.length === 4) {
      const r = parseInt(h[0] + h[0], 16)
      const g = parseInt(h[1] + h[1], 16)
      const b = parseInt(h[2] + h[2], 16)
      const a = h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1
      return { r, g, b, a }
    }
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
    return { r, g, b, a }
  }

  // rgb() / rgba()
  const rgbMatch = s.match(/^rgba?\(([\s\S]+)\)$/i)
  if (rgbMatch) {
    const inner = rgbMatch[1].trim()
    let chs, alphaTok
    if (inner.includes(',')) {
      const p = splitTopLevel(inner, ',')
      if (p.length < 3) return null
      chs = p.slice(0, 3)
      alphaTok = p[3]
    } else {
      const slashParts = inner.split('/')
      chs = slashParts[0].trim().split(/\s+/)
      alphaTok = slashParts[1]?.trim()
    }
    if (chs.length < 3) return null
    const r = parseChannel255(chs[0])
    const g = parseChannel255(chs[1])
    const b = parseChannel255(chs[2])
    if (![r, g, b].every(Number.isFinite)) return null
    return { r, g, b, a: parseAlpha(alphaTok) }
  }

  // hsl() / hsla()
  const hslMatch = s.match(/^hsla?\(([\s\S]+)\)$/i)
  if (hslMatch) {
    const inner = hslMatch[1].trim()
    let chs, alphaTok
    if (inner.includes(',')) {
      const p = splitTopLevel(inner, ',')
      if (p.length < 3) return null
      chs = p.slice(0, 3)
      alphaTok = p[3]
    } else {
      const slashParts = inner.split('/')
      chs = slashParts[0].trim().split(/\s+/)
      alphaTok = slashParts[1]?.trim()
    }
    if (chs.length < 3) return null
    let hStr = chs[0].trim().toLowerCase()
    let h = parseFloat(hStr)
    if (hStr.endsWith('rad')) h = (h * 180) / Math.PI
    else if (hStr.endsWith('turn')) h = h * 360
    else if (hStr.endsWith('grad')) h = h * 0.9
    const sat = parseFloat(chs[1]) / 100
    const lit = parseFloat(chs[2]) / 100
    if (![h, sat, lit].every(Number.isFinite)) return null
    const [r, g, b] = hslToRgb(h, sat, lit)
    return { r, g, b, a: parseAlpha(alphaTok) }
  }

  // color-mix(in <space>, <c1> [<p1>%], <c2> [<p2>%])
  const mixMatch = s.match(/^color-mix\(([\s\S]+)\)$/i)
  if (mixMatch) {
    const args = splitTopLevel(mixMatch[1], ',')
    if (args.length !== 3) return null
    const parseMixArg = (part) => {
      const pctStart = part.match(/^([\d.]+)%\s+([\s\S]+)$/)
      if (pctStart) return { p: parseFloat(pctStart[1]), colorStr: pctStart[2].trim() }
      const pctEnd = part.match(/^([\s\S]+?)\s+([\d.]+)%$/)
      if (pctEnd) return { p: parseFloat(pctEnd[2]), colorStr: pctEnd[1].trim() }
      return { p: null, colorStr: part.trim() }
    }
    const a1 = parseMixArg(args[1])
    const a2 = parseMixArg(args[2])
    const c1 = parseColor(a1.colorStr, tokens, depth + 1)
    const c2 = parseColor(a2.colorStr, tokens, depth + 1)
    if (!c1 || !c2) return null
    let p1 = a1.p
    let p2 = a2.p
    if (p1 == null && p2 == null) {
      p1 = 50
      p2 = 50
    } else if (p1 == null) {
      p1 = 100 - p2
    } else if (p2 == null) {
      p2 = 100 - p1
    }
    const sum = p1 + p2
    if (sum <= 0) return null
    const alphaMult = sum < 100 ? sum / 100 : 1
    const w1 = p1 / sum
    const w2 = p2 / sum
    const aOut = (c1.a * w1 + c2.a * w2) * alphaMult
    if (aOut <= 0) return { r: 0, g: 0, b: 0, a: 0 }
    const premultDiv = c1.a * w1 + c2.a * w2
    return {
      r: (c1.r * c1.a * w1 + c2.r * c2.a * w2) / premultDiv,
      g: (c1.g * c1.a * w1 + c2.g * c2.a * w2) / premultDiv,
      b: (c1.b * c1.a * w1 + c2.b * c2.a * w2) / premultDiv,
      a: clamp(aOut, 0, 1),
    }
  }

  return null
}

/**
 * Finds the nearest passing hex color along the same hue (H, S preserved)
 * whose contrast ratio against `bg` is >= `targetRatio`.
 */
function findNearestPassingHex(fg, bg, targetRatio = 4.55) {
  const [h, s, l0] = rgbToHsl(fg.r, fg.g, fg.b)
  const bgLum = relativeLuminance(bg)

  const testDir = (towardDark) => {
    let lo = towardDark ? 0 : l0
    let hi = towardDark ? l0 : 1
    const extreme = towardDark ? 0 : 1
    const [er, eg, eb] = hslToRgb(h, s, extreme)
    if (contrastRatio({ r: er, g: eg, b: eb }, bg) < targetRatio) return null

    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2
      const [mr, mg, mb] = hslToRgb(h, s, mid)
      const ratio = contrastRatio({ r: mr, g: mg, b: mb }, bg)
      if (towardDark) {
        if (ratio >= targetRatio) lo = mid
        else hi = mid
      } else {
        if (ratio >= targetRatio) hi = mid
        else lo = mid
      }
    }
    let bestL = towardDark ? lo : hi
    // Verify after 8-bit rounding; nudge slightly if rounding dropped under 4.50
    for (let step = 0; step < 12; step++) {
      const [r, g, b] = hslToRgb(h, s, clamp(bestL, 0, 1))
      const rounded = { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
      const ratio = contrastRatio(rounded, bg)
      if (ratio >= Math.min(targetRatio, 4.5)) {
        return { hex: rgbToHex(rounded.r, rounded.g, rounded.b), ratio, delta: Math.abs(bestL - l0) }
      }
      bestL += towardDark ? -0.005 : 0.005
    }
    return null
  }

  const primary = testDir(bgLum > 0.5)
  const secondary = testDir(bgLum <= 0.5)
  if (primary && secondary) return primary.delta <= secondary.delta ? primary : secondary
  return primary || secondary || { hex: bgLum > 0.5 ? '#111111' : '#ffffff', ratio: contrastRatio(bgLum > 0.5 ? { r: 17, g: 17, b: 17 } : { r: 255, g: 255, b: 255 }, bg) }
}

// ============================================================================
// Engine (A): Theme-Aware WCAG AA/AAA Contrast Auditor
// ============================================================================

const SURFACE_BG_PRIORITY = [
  '--bg-surface', '--surface', '--bg-card', '--card', '--bg-panel', '--panel',
  '--bg-paper', '--bg-elevated', '--bg-primary', '--color-surface', '--taste-surface',
]
const CANVAS_BG_PRIORITY = [
  '--bg-canvas', '--background', '--bg', '--bg-page', '--bg-base', '--canvas',
  '--color-background', '--color-bg', '--taste-ground',
]

function isColorTokenName(name) {
  if (/-(font|size|lh|line-height|indent|shadow|radius|space|gap|width|height|h|w|z|duration|ease|delay|opacity|scale)$/i.test(name)) return false
  return true
}

function classifyFgToken(name, tokenMap) {
  if (!isColorTokenName(name)) return null
  // Paired ink/foreground tokens like --accent-ink, --diff-del-ink, --primary-foreground
  const pairInk = name.match(/^--(.+?)-(ink|fg|foreground|text)$/i)
  if (pairInk) {
    const stem = pairInk[1]
    const bgCandidates = [`--${stem}-bg`, `--${stem}`, `--${stem}-surface`]
    const matchedBg = bgCandidates.find((c) => tokenMap[c])
    if (matchedBg) return { kind: 'paired', bgTokens: [matchedBg] }
  }
  const onPair = name.match(/^--on-(.+)$/i)
  if (onPair) {
    const stem = onPair[1]
    const bgCandidates = [`--${stem}`, `--${stem}-bg`, `--${stem}-container`]
    const matchedBg = bgCandidates.find((c) => tokenMap[c])
    if (matchedBg) return { kind: 'paired', bgTokens: [matchedBg] }
  }
  // Ignore obvious background / border / surface tokens as foregrounds
  if (/^--(bg|background|surface|canvas|border|line|divider|ring|shadow|focus|backdrop|overlay|hover|subtle|card|panel|taste-ground|taste-line)/i.test(name)) return null
  if (/-(bg|background|surface|border|line|soft|tint|hover|shadow)$/i.test(name)) return null

  // Semantic status tokens (e.g. --p0, --p1, --p2, --keep, --danger, --warning, --success, --info)
  if (/^--(p0|p1|p2|p3|keep|danger|error|warn|warning|info|success|positive|negative|destructive|critical)$/i.test(name)) {
    const bgs = []
    if (tokenMap[`${name}-bg`]) bgs.push(`${name}-bg`)
    return { kind: 'status', extraBgs: bgs }
  }

  // Accent / primary / brand
  if (/^--(accent|primary|brand|link)$/i.test(name)) {
    const bgs = []
    if (tokenMap[`${name}-soft`]) bgs.push(`${name}-soft`)
    if (tokenMap[`${name}-bg`]) bgs.push(`${name}-bg`)
    return { kind: 'accent', extraBgs: bgs }
  }

  // General ink / text / foreground / muted tokens
  if (/^--(ink|text|fg|foreground|muted|subtle-text|caption|label|taste-ink|color-ink|color-text|color-fg)/i.test(name)) {
    return { kind: 'text', extraBgs: [] }
  }

  return null
}

function runContrastAudit(cssUnits, findings) {
  const baseTokens = {}
  const themeBuckets = new Map() // themeName -> { tokens: {}, explicitlyNamed: boolean }
  const rootAliasThemes = new Set()

  const ensureTheme = (name) => {
    if (!themeBuckets.has(name)) themeBuckets.set(name, {})
    return themeBuckets.get(name)
  }

  for (const unit of cssUnits) {
    walkCss(unit.ast, (node, ctx) => {
      if (node.type !== 'rule') return
      const customDecls = node.declarations.filter((d) => d.prop.startsWith('--'))
      if (!customDecls.length) return

      const inDarkMedia = ctx.mediaStack.some((m) => /prefers-color-scheme\s*:\s*dark/i.test(m))
      const inLightMedia = ctx.mediaStack.some((m) => /prefers-color-scheme\s*:\s*light/i.test(m))
      const selectors = splitTopLevel(node.selector, ',')

      let targetsRoot = false
      const matchedThemes = new Set()

      for (const sel of selectors) {
        const s = sel.trim()
        const dt = s.match(/\[data-(?:theme|color-scheme|mode)\s*=\s*["']?([\w-]+)["']?\]/i)
        if (dt) {
          matchedThemes.add(dt[1])
        } else if (/(?:^|[\s>+~])(?:html|:root)?\.(dark|theme-dark|dark-mode)\b/i.test(s)) {
          matchedThemes.add('dark')
        } else if (/(?:^|[\s>+~])(?:html|:root)?\.(light|theme-light|light-mode)\b/i.test(s)) {
          matchedThemes.add('light')
        } else if (/^(:root|html|body)$/i.test(s)) {
          if (inDarkMedia) matchedThemes.add('dark')
          else if (inLightMedia) matchedThemes.add('light')
          else targetsRoot = true
        }
      }

      if (targetsRoot) {
        for (const d of customDecls) {
          baseTokens[d.prop] = { value: d.value, file: unit.relFile, line: d.line }
        }
        if (matchedThemes.size) {
          for (const t of matchedThemes) rootAliasThemes.add(t)
        }
      }
      for (const t of matchedThemes) {
        const bucket = ensureTheme(t)
        for (const d of customDecls) {
          bucket[d.prop] = { value: d.value, file: unit.relFile, line: d.line }
        }
      }
    })
  }

  // Decide which themes to evaluate
  const evalThemes = new Map()
  if (themeBuckets.size === 0) {
    if (Object.keys(baseTokens).length > 0) evalThemes.set('default', { ...baseTokens })
  } else {
    // If :root was not aliased to a named theme, include 'default' too
    if (Object.keys(baseTokens).length > 0 && rootAliasThemes.size === 0 && !themeBuckets.has('default')) {
      evalThemes.set('default', { ...baseTokens })
    }
    for (const [name, overrides] of themeBuckets.entries()) {
      evalThemes.set(name, { ...baseTokens, ...overrides })
    }
  }

  const contrastResults = []
  const seenChecks = new Set()

  for (const [themeName, tokens] of evalThemes.entries()) {
    const surfaceName = SURFACE_BG_PRIORITY.find((k) => tokens[k])
    const canvasName = CANVAS_BG_PRIORITY.find((k) => tokens[k])
    if (!surfaceName && !canvasName) continue

    const rawCanvas = canvasName ? parseColor(tokens[canvasName].value, tokens) : null
    const rawSurface = surfaceName ? parseColor(tokens[surfaceName].value, tokens) : null
    const fallbackBackdrop = rawCanvas && rawCanvas.a >= 0.99 ? rawCanvas : rawSurface && rawSurface.a >= 0.99 ? rawSurface : { r: 255, g: 255, b: 255, a: 1 }

    const resolvedCanvas = rawCanvas ? compositeOver(rawCanvas, fallbackBackdrop) : null
    const resolvedSurface = rawSurface ? compositeOver(rawSurface, resolvedCanvas || fallbackBackdrop) : null
    const primaryBgName = surfaceName || canvasName
    const primaryBgRgb = resolvedSurface || resolvedCanvas

    const resolveOnBackdrop = (tokName, backdrop) => {
      const parsed = parseColor(tokens[tokName]?.value, tokens)
      if (!parsed) return null
      return compositeOver(parsed, backdrop)
    }

    const checkPair = (fgName, bgName, required = 4.5) => {
      const pairKey = `${themeName}|${fgName}|${bgName}`
      if (seenChecks.has(pairKey)) return
      seenChecks.add(pairKey)

      const bgRgb = resolveOnBackdrop(bgName, primaryBgRgb)
      if (!bgRgb) return
      const fgRaw = parseColor(tokens[fgName]?.value, tokens)
      if (!fgRaw || fgRaw.a <= 0.01) return
      const fgRgb = compositeOver(fgRaw, bgRgb)

      const ratio = Math.round(contrastRatio(fgRgb, bgRgb) * 100) / 100
      const passAA = ratio >= required
      const passAALarge = ratio >= 3.0
      const passAAA = ratio >= 7.0
      const fgHex = rgbToHex(fgRgb.r, fgRgb.g, fgRgb.b)
      const bgHex = rgbToHex(bgRgb.r, bgRgb.g, bgRgb.b)
      let suggestion = null
      if (!passAA) {
        suggestion = findNearestPassingHex(fgRgb, bgRgb, required + 0.05)
      }

      const entry = {
        theme: themeName,
        fgToken: fgName,
        fgHex,
        bgToken: bgName,
        bgHex,
        ratio,
        required,
        level: passAAA ? 'AAA' : passAA ? 'AA' : passAALarge ? 'AA-Large-Only' : 'FAIL',
        passAA,
        passAALarge,
        passAAA,
        suggestedHex: suggestion ? suggestion.hex : null,
        suggestedRatio: suggestion ? Math.round(suggestion.ratio * 100) / 100 : null,
        file: tokens[fgName].file,
        line: tokens[fgName].line,
      }
      contrastResults.push(entry)

      if (!passAA) {
        findings.push({
          tier: 'FLOOR',
          engine: 'contrast',
          rule: 'wcag-aa-contrast',
          file: entry.file,
          line: entry.line,
          message: `[${themeName}] ${fgName} (${fgHex}) on ${bgName} (${bgHex}) has contrast ${ratio}:1 (requires >= ${required}:1 WCAG AA${passAALarge ? ', passes 3:1 large text only' : ''})`,
          remediation: suggestion
            ? `Adjust ${fgName} to ${suggestion.hex} (~${entry.suggestedRatio}:1 on ${bgHex}, same hue) or increase background luminance separation.`
            : `Increase luminance separation between ${fgName} and ${bgName} to >= ${required}:1.`,
        })
      }
    }

    for (const tokName of Object.keys(tokens)) {
      const cls = classifyFgToken(tokName, tokens)
      if (!cls) continue
      if (cls.kind === 'paired') {
        for (const bgTok of cls.bgTokens) checkPair(tokName, bgTok, 4.5)
      } else if (cls.kind === 'status' || cls.kind === 'accent') {
        if (surfaceName) checkPair(tokName, surfaceName, 4.5)
        else if (canvasName) checkPair(tokName, canvasName, 4.5)
        for (const extraBg of cls.extraBgs) checkPair(tokName, extraBg, 4.5)
      } else if (cls.kind === 'text') {
        if (surfaceName) checkPair(tokName, surfaceName, 4.5)
        if (canvasName && canvasName !== surfaceName) {
          // Only test canvas separately if its resolved color differs meaningfully from surface
          const diff =
            resolvedSurface && resolvedCanvas
              ? Math.abs(resolvedSurface.r - resolvedCanvas.r) +
                Math.abs(resolvedSurface.g - resolvedCanvas.g) +
                Math.abs(resolvedSurface.b - resolvedCanvas.b)
              : 999
          if (diff > 4) checkPair(tokName, canvasName, 4.5)
        }
      }
    }
  }

  return contrastResults
}

// ============================================================================
// Engine (B): Motion & Compositor Auditor
// ============================================================================

const LAYOUT_PROPS = new Set([
  'width', 'height', 'top', 'left', 'right', 'bottom',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'padding-inline', 'padding-block', 'padding-inline-start', 'padding-inline-end', 'padding-block-start', 'padding-block-end',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'margin-inline', 'margin-block', 'margin-inline-start', 'margin-inline-end', 'margin-block-start', 'margin-block-end',
  'max-inline-size', 'max-block-size', 'max-width', 'max-height', 'min-width', 'min-height',
  'font-size', 'border-width',
])

const MODAL_LIKE_SEL_RE = /modal|drawer|sheet|toast|dialog|backdrop|overlay|sidebar|inspector|popover|panel|slide|accordion|tooltip|menu/i

function parseDurationMs(tok) {
  const m = tok.match(/^([\d.]+)(ms|s)$/i)
  if (!m) return null
  const val = parseFloat(m[1])
  return m[2].toLowerCase() === 's' ? val * 1000 : val
}

function runMotionAudit(cssUnits, findings) {
  for (const unit of cssUnits) {
    walkCss(unit.ast, (node, ctx) => {
      if (node.type !== 'rule') return
      const sel = node.selector
      const inReducedMotion = ctx.mediaStack.some((m) => /prefers-reduced-motion\s*:\s*reduce/i.test(m))
      if (inReducedMotion) return

      const transitionsFilter = node.declarations.some(
        (d) => /^transition(-property)?$/i.test(d.prop) && /\b(all|filter|backdrop-filter|-webkit-backdrop-filter)\b/i.test(d.value)
      )

      for (const d of node.declarations) {
        const prop = d.prop.toLowerCase()
        const val = d.value.trim()

        // 1. transition: all / transition-property: all
        if (prop === 'transition' || prop === 'transition-property') {
          const items = splitTopLevel(val, ',')
          const badLayout = []
          let sawAll = false
          let sawEaseIn = false
          let maxDur = 0

          for (const item of items) {
            if (!item || /^none$/i.test(item)) continue
            const tokens = item.replace(/\([^)]*\)/g, (m) => m.replace(/\s+/g, '')).split(/\s+/)
            const first = tokens[0]?.toLowerCase()
            if (first === 'all') sawAll = true
            else if (LAYOUT_PROPS.has(first)) badLayout.push(first)

            for (const tok of tokens) {
              if (/^ease-in$/i.test(tok)) sawEaseIn = true
              const ms = parseDurationMs(tok)
              if (ms != null && ms > maxDur) maxDur = ms
            }
          }

          if (sawAll) {
            findings.push({
              tier: 'FLOOR',
              engine: 'motion',
              rule: 'transition-all',
              file: unit.relFile,
              line: d.line,
              message: `\`${prop}: ${val}\` on \`${sel}\` transitions every CSS property indiscriminately`,
              remediation: 'List explicit GPU-composited properties (e.g. `transform`, `opacity`, `background-color`, `border-color`).',
            })
          }
          if (badLayout.length) {
            const uniqueBad = [...new Set(badLayout)]
            const heightNote = uniqueBad.includes('height')
              ? ' (Note: measured-height accordion is a narrow exception; otherwise use transform/clip-path or grid-template-rows.)'
              : ''
            findings.push({
              tier: 'FLOOR',
              engine: 'motion',
              rule: 'layout-transition',
              file: unit.relFile,
              line: d.line,
              message: `Layout-thrashing transition on \`${sel}\`: ${uniqueBad.join(', ')}`,
              remediation: `Avoid transitioning layout geometry (${uniqueBad.join(', ')}); animate \`transform\` / \`opacity\` instead.${heightNote}`,
            })
          }
          if (sawEaseIn) {
            findings.push({
              tier: 'FLOOR',
              engine: 'motion',
              rule: 'banned-ease-in',
              file: unit.relFile,
              line: d.line,
              message: `Banned \`ease-in\` timing function on UI transition \`${sel}\``,
              remediation: 'Use `ease-out` or a decelerating curve like `cubic-bezier(0.22, 1, 0.36, 1)` for responsive UI feedback.',
            })
          }
          if (maxDur > 300 && !MODAL_LIKE_SEL_RE.test(sel)) {
            findings.push({
              tier: 'REFLEX',
              engine: 'motion',
              rule: 'slow-transition',
              file: unit.relFile,
              line: d.line,
              message: `Transition duration ${Math.round(maxDur)}ms (> 300ms) on non-overlay selector \`${sel}\``,
              remediation: 'Keep micro-interactions crisp at 120–240ms; reserve >300ms for large modal/drawer/sheet transitions.',
            })
          }
        }

        // transition-timing-function standalone
        if (prop === 'transition-timing-function' && /(?<![\w-])ease-in(?!-out)(?![\w-])/i.test(val)) {
          findings.push({
            tier: 'FLOOR',
            engine: 'motion',
            rule: 'banned-ease-in',
            file: unit.relFile,
            line: d.line,
            message: `Banned \`ease-in\` on \`${sel}\` (\`transition-timing-function: ${val}\`)`,
            remediation: 'Replace `ease-in` with `ease-out` or a custom ease-out cubic-bezier.',
          })
        }

        // transition-duration standalone
        if (prop === 'transition-duration' && !MODAL_LIKE_SEL_RE.test(sel)) {
          const durs = splitTopLevel(val, ',').map(parseDurationMs).filter((n) => n != null)
          const maxDur = durs.length ? Math.max(...durs) : 0
          if (maxDur > 300) {
            findings.push({
              tier: 'REFLEX',
              engine: 'motion',
              rule: 'slow-transition',
              file: unit.relFile,
              line: d.line,
              message: `\`transition-duration: ${val}\` (> 300ms) on \`${sel}\``,
              remediation: 'Tighten micro-interaction duration to 120–240ms unless animating a full drawer/modal.',
            })
          }
        }

        // Keyframes layout-thrashing properties
        if (ctx.inKeyframes && LAYOUT_PROPS.has(prop)) {
          const heightNote = prop === 'height' ? ' (measured-height accordion exception applies only when unavoidable)' : ''
          findings.push({
            tier: 'FLOOR',
            engine: 'motion',
            rule: 'layout-keyframe',
            file: unit.relFile,
            line: d.line,
            message: `Layout-thrashing property \`${prop}\` animated inside @keyframes (\`${sel}\`)`,
            remediation: `Animate \`transform\` / \`opacity\` / \`clip-path\` instead of \`${prop}\`.${heightNote}`,
          })
        }

        // Blur checks (animated or heavy blur)
        if (prop === 'filter' || prop === 'backdrop-filter' || prop === '-webkit-backdrop-filter') {
          const blurMatch = val.match(/blur\(\s*([\d.]+)px\s*\)/i)
          if (blurMatch) {
            const px = parseFloat(blurMatch[1])
            const isAnimatedBlur = ctx.inKeyframes || transitionsFilter || /:hover\b/i.test(sel)
            if (isAnimatedBlur && px >= 20) {
              findings.push({
                tier: 'FLOOR',
                engine: 'motion',
                rule: 'heavy-animated-blur',
                file: unit.relFile,
                line: d.line,
                message: `Animated heavy \`blur(${px}px)\` (>= 20px) on \`${sel}\` causes severe GPU fill-rate stalls`,
                remediation: 'Keep animated blur <= 8px or crossfade opacity of a pre-blurred static layer.',
              })
            } else if (isAnimatedBlur && px > 8) {
              findings.push({
                tier: 'REFLEX',
                engine: 'motion',
                rule: 'animated-blur-over-8px',
                file: unit.relFile,
                line: d.line,
                message: `Animated \`blur(${px}px)\` (> 8px) on \`${sel}\``,
                remediation: 'Cap animated blur at <= 8px for smooth 60/120fps compositing.',
              })
            } else if (px >= 20) {
              findings.push({
                tier: 'REFLEX',
                engine: 'motion',
                rule: 'heavy-blur',
                file: unit.relFile,
                line: d.line,
                message: `Heavy \`${prop}: blur(${px}px)\` (>= 20px) on \`${sel}\` can cause frame drops on mobile GPUs`,
                remediation: 'Reduce blur radius to 8–16px and pair with an opaque fallback under prefers-reduced-transparency.',
              })
            }
          }

          // filter: brightness(...) hover hack
          if (prop === 'filter' && /:hover\b/i.test(sel) && /brightness\(/i.test(val)) {
            findings.push({
              tier: 'FINISH',
              engine: 'motion',
              rule: 'brightness-hover-hack',
              file: unit.relFile,
              line: d.line,
              message: `Hover state on \`${sel}\` uses \`filter: ${val}\` brightness hack`,
              remediation: 'Use an explicit hover surface token or `color-mix(in srgb, var(--accent) 88%, black)` for predictable contrast across themes.',
            })
          }
        }
      }
    })
  }
}

// ============================================================================
// Engine (C): Reduced Motion & Reduced Transparency Auditor
// ============================================================================

function runReducedPreferencesAudit(cssUnits, findings) {
  let projectHasMotion = false
  let projectHasReducedMotion = false
  let projectHasBackdropFilter = false
  let projectHasReducedTransparency = false
  const backdropLocations = []

  for (const unit of cssUnits) {
    let fileHasMotion = false
    const reducedMotionLines = []

    walkCss(unit.ast, (node) => {
      if (node.type === 'atrule') {
        if (node.name === 'keyframes' || node.name === '-webkit-keyframes') {
          fileHasMotion = true
          projectHasMotion = true
        }
        if (node.name === 'media' && /prefers-reduced-motion\s*:\s*reduce/i.test(node.prelude)) {
          projectHasReducedMotion = true
          reducedMotionLines.push(node.startLine)
          // Inspect children for lazy 0.01ms !important kill-switch
          let foundKillSwitchLine = null
          walkCss(node.children, (child) => {
            if (child.type !== 'rule') return
            for (const d of child.declarations) {
              if (/^(transition|animation)(-duration)?$/i.test(d.prop) && /0\.0+1m?s\s*!important/i.test(d.value)) {
                foundKillSwitchLine = foundKillSwitchLine || d.line
              }
            }
          })
          if (foundKillSwitchLine) {
            findings.push({
              tier: 'REFLEX',
              engine: 'reduced-prefs',
              rule: 'lazy-reduced-motion-killswitch',
              file: unit.relFile,
              line: foundKillSwitchLine,
              message: 'Blanket `0.01ms !important` reduced-motion kill-switch detected',
              remediation: 'Prefer targeted reduced-motion rules: disable spatial transforms/infinite loops while keeping gentle opacity transitions or explicit state feedback.',
            })
          }
        }
        if (node.name === 'media' && /prefers-reduced-transparency\s*:\s*reduce/i.test(node.prelude)) {
          projectHasReducedTransparency = true
        }
      }
      if (node.type === 'rule') {
        for (const d of node.declarations) {
          const p = d.prop.toLowerCase()
          const v = d.value.trim().toLowerCase()
          if ((p === 'transition' || p === 'animation') && v !== 'none' && v !== '0s') {
            fileHasMotion = true
            projectHasMotion = true
          }
          if ((p === 'backdrop-filter' || p === '-webkit-backdrop-filter') && v !== 'none') {
            projectHasBackdropFilter = true
            backdropLocations.push(`${unit.relFile}:${d.line}`)
          }
        }
      }
    })

    if (reducedMotionLines.length > 1) {
      findings.push({
        tier: 'FINISH',
        engine: 'reduced-prefs',
        rule: 'duplicate-reduced-motion',
        file: unit.relFile,
        line: reducedMotionLines[1],
        message: `Duplicate \`@media (prefers-reduced-motion: reduce)\` blocks (${reducedMotionLines.length} blocks at lines ${reducedMotionLines.join(', ')})`,
        remediation: 'Consolidate into a single `@media (prefers-reduced-motion: reduce)` block at the end of the stylesheet.',
      })
    }

    if (fileHasMotion && reducedMotionLines.length === 0 && cssUnits.length === 1) {
      findings.push({
        tier: 'FLOOR',
        engine: 'reduced-prefs',
        rule: 'missing-reduced-motion',
        file: unit.relFile,
        line: 1,
        message: 'Stylesheet defines transitions/animations without `@media (prefers-reduced-motion: reduce)` support',
        remediation: 'Add `@media (prefers-reduced-motion: reduce)` to neutralize motion-heavy transforms and infinite animations.',
      })
    }
  }

  if (cssUnits.length > 1 && projectHasMotion && !projectHasReducedMotion) {
    findings.push({
      tier: 'FLOOR',
      engine: 'reduced-prefs',
      rule: 'missing-reduced-motion',
      file: cssUnits[0].relFile,
      line: 1,
      message: 'Project CSS defines transitions/animations with zero `@media (prefers-reduced-motion: reduce)` guards',
      remediation: 'Add `@media (prefers-reduced-motion: reduce)` to respect user OS motion preferences.',
    })
  }

  if (projectHasBackdropFilter && !projectHasReducedTransparency) {
    const firstLoc = backdropLocations[0] || ''
    const [firstFile, firstLine] = firstLoc.split(':')
    findings.push({
      tier: 'REFLEX',
      engine: 'reduced-prefs',
      rule: 'missing-reduced-transparency',
      file: firstFile || cssUnits[0]?.relFile || 'styles.css',
      line: Number(firstLine) || 1,
      message: `\`backdrop-filter\` used (${backdropLocations.length}x: ${backdropLocations.slice(0, 4).join(', ')}) without \`@media (prefers-reduced-transparency: reduce)\` fallback`,
      remediation: 'Add `@media (prefers-reduced-transparency: reduce)` overriding translucent surfaces to solid `var(--bg-surface)` and `backdrop-filter: none`.',
    })
  }
}

// ============================================================================
// Engine (D): Mobile-Native & Touch Craft Auditor
// ============================================================================

function parsePxFromFontSize(val) {
  const s = val.trim().toLowerCase()
  const px = s.match(/^([\d.]+)px$/)
  if (px) return parseFloat(px[1])
  const rem = s.match(/^([\d.]+)rem$/)
  if (rem) return parseFloat(rem[1]) * 16
  return null
}

function runMobileTouchAudit(cssUnits, htmlFiles, findings) {
  // Track whether mobile/touch input font-size >= 16px override exists across project
  let hasMobileInput16Override = false
  for (const unit of cssUnits) {
    walkCss(unit.ast, (node, ctx) => {
      if (node.type !== 'rule') return
      const inMobileMedia = ctx.mediaStack.some((m) => /max-width\s*:\s*\d+px|pointer\s*:\s*coarse/i.test(m))
      if (!inMobileMedia) return
      if (/\b(input|textarea|select)\b/i.test(node.selector)) {
        for (const d of node.declarations) {
          if (d.prop.toLowerCase() === 'font-size') {
            const px = parsePxFromFontSize(d.value)
            if (px != null && px >= 16) hasMobileInput16Override = true
          }
        }
      }
    })
  }

  for (const unit of cssUnits) {
    const unguardedHovers = []

    walkCss(unit.ast, (node, ctx) => {
      if (node.type !== 'rule') return
      const inHoverMedia = ctx.mediaStack.some((m) => /\b(?:any-)?hover\s*:\s*hover\b/i.test(m))
      const sel = node.selector

      if (/:hover\b/i.test(sel) && !inHoverMedia) {
        unguardedHovers.push({ line: node.startLine, selector: sel })
      }

      for (const d of node.declarations) {
        const p = d.prop.toLowerCase()
        const v = d.value.trim()

        // 100vh / 100lvh
        if (/\b100l?vh\b/i.test(v)) {
          findings.push({
            tier: 'REFLEX',
            engine: 'mobile-touch',
            rule: 'legacy-viewport-unit',
            file: unit.relFile,
            line: d.line,
            message: `\`${p}: ${v}\` on \`${sel}\` uses \`100vh\`/\`100lvh\`, which overflows mobile browser toolbars`,
            remediation: 'Replace `100vh`/`100lvh` with `100dvh` (dynamic viewport) or `100svh` (safe minimum viewport).',
          })
        }

        // overflow-x: hidden
        if (p === 'overflow-x' && /^hidden\b/i.test(v)) {
          findings.push({
            tier: 'REFLEX',
            engine: 'mobile-touch',
            rule: 'overflow-x-hidden',
            file: unit.relFile,
            line: d.line,
            message: `\`overflow-x: hidden\` on \`${sel}\` creates a scroll container and can break \`position: sticky\``,
            remediation: 'Use `overflow-x: clip` to clip horizontal overflow without breaking sticky positioning.',
          })
        }

        // iOS input auto-zoom (< 16px)
        if (p === 'font-size') {
          const isFormControl = splitTopLevel(sel, ',').some((s) => {
            if (!/\b(input|textarea|select)\b/i.test(s)) return false
            if (/input\[type=["']?(checkbox|radio|range|button|submit|reset|hidden|color)["']?\]/i.test(s)) return false
            return true
          })
          if (isFormControl) {
            const px = parsePxFromFontSize(v)
            if (px != null && px < 16 && !hasMobileInput16Override) {
              findings.push({
                tier: 'FLOOR',
                engine: 'mobile-touch',
                rule: 'ios-input-zoom',
                file: unit.relFile,
                line: d.line,
                message: `Form control \`${sel}\` sets \`font-size: ${v}\` (< 16px), triggering iOS Safari auto-zoom on focus`,
                remediation: 'Set form input/textarea/select `font-size: 16px` (at least on `@media (max-width: 780px)` or `@media (pointer: coarse)`).',
              })
            }
          }
        }
      }
    })

    if (unguardedHovers.length > 0) {
      const sample = unguardedHovers
        .slice(0, 6)
        .map((h) => `L${h.line} (${h.selector.slice(0, 38)})`)
        .join(', ')
      const more = unguardedHovers.length > 6 ? `, +${unguardedHovers.length - 6} more` : ''
      findings.push({
        tier: 'REFLEX',
        engine: 'mobile-touch',
        rule: 'unguarded-hover',
        file: unit.relFile,
        line: unguardedHovers[0].line,
        message: `${unguardedHovers.length} \`:hover\` rules outside \`@media (hover: hover)\` cause sticky hover states on touch screens (${sample}${more})`,
        remediation: 'Wrap hover-only visual rules inside `@media (hover: hover) and (pointer: fine) { ... }`.',
      })
    }
  }

  // HTML viewport meta audit
  for (const hf of htmlFiles) {
    const clean = stripHtmlComments(hf.content)
    const vpMatch = clean.match(/<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*>/i)
    if (!vpMatch) {
      if (/<head\b/i.test(clean)) {
        findings.push({
          tier: 'FLOOR',
          engine: 'mobile-touch',
          rule: 'missing-viewport-meta',
          file: hf.relFile,
          line: 1,
          message: 'HTML document is missing `<meta name="viewport">`',
          remediation: 'Add `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">`.',
        })
      }
      continue
    }
    const line = offsetToLine(clean, vpMatch.index)
    const contentAttr = vpMatch[0].match(/content\s*=\s*["']([^"']+)["']/i)?.[1] || ''
    if (/user-scalable\s*=\s*(no|0)\b/i.test(contentAttr) || /maximum-scale\s*=\s*1(\.0+)?\b/i.test(contentAttr)) {
      findings.push({
        tier: 'FLOOR',
        engine: 'mobile-touch',
        rule: 'viewport-zoom-blocked',
        file: hf.relFile,
        line,
        message: `Viewport meta blocks pinch-to-zoom (\`${contentAttr}\`) — violates WCAG 1.4.4`,
        remediation: 'Remove `maximum-scale=1` and `user-scalable=no` so low-vision users can zoom freely.',
      })
    }
    if (!/viewport-fit\s*=\s*cover/i.test(contentAttr)) {
      findings.push({
        tier: 'FINISH',
        engine: 'mobile-touch',
        rule: 'viewport-missing-fit-cover',
        file: hf.relFile,
        line,
        message: 'Viewport meta omits `viewport-fit=cover` (safe-area-inset-* stays 0px on notched devices)',
        remediation: 'Add `viewport-fit=cover` and pad edge bars with `env(safe-area-inset-*)`.',
      })
    }
    if (!/interactive-widget\s*=\s*resizes-content/i.test(contentAttr)) {
      findings.push({
        tier: 'FINISH',
        engine: 'mobile-touch',
        rule: 'viewport-missing-interactive-widget',
        file: hf.relFile,
        line,
        message: 'Viewport meta omits `interactive-widget=resizes-content` for virtual keyboard layout stability',
        remediation: 'Append `interactive-widget=resizes-content` to viewport content when mobile forms/inputs exist.',
      })
    }
  }
}

// ============================================================================
// Engine (E): Typography, Tabular Nums & CJK Ergonomics Auditor
// ============================================================================

const NUMERIC_CLASS_RE = /\.(kpi-value|metric-val|metric-value|stat-value|badge|mob-badge|tab-count|count|counter|mini-pill|nav-item-meta|price|timer|numeric|score)\b/i

function runTypographyAudit(cssUnits, htmlFiles, isCjkProject, findings) {
  for (const hf of htmlFiles) {
    const clean = stripHtmlComments(hf.content)
    const htmlTag = clean.match(/<html\b[^>]*>/i)
    if (htmlTag && !/\blang\s*=\s*["'][a-z]{2,}/i.test(htmlTag[0])) {
      findings.push({
        tier: 'FLOOR',
        engine: 'typography',
        rule: 'missing-html-lang',
        file: hf.relFile,
        line: offsetToLine(clean, htmlTag.index),
        message: '`<html>` element is missing a valid `lang` attribute (breaks screen readers and CJK glyph fallback)',
        remediation: 'Set `<html lang="zh-CN">` or `<html lang="en">` matching the primary document language.',
      })
    }
  }

  // Check global tabular-nums
  let globalTabular = false
  for (const unit of cssUnits) {
    walkCss(unit.ast, (node) => {
      if (node.type !== 'rule') return
      if (/^(:root|html|body)$/i.test(node.selector)) {
        if (node.declarations.some((d) => d.prop.toLowerCase() === 'font-variant-numeric' && /tabular-nums/i.test(d.value))) {
          globalTabular = true
        }
      }
    })
  }

  for (const unit of cssUnits) {
    const missingTabular = []
    const hasTabularClasses = new Set()

    // Pass 1: collect classes that DO set tabular-nums anywhere in stylesheet
    walkCss(unit.ast, (node) => {
      if (node.type !== 'rule') return
      const setsTabular = node.declarations.some(
        (d) =>
          (d.prop.toLowerCase() === 'font-variant-numeric' && /tabular-nums/i.test(d.value)) ||
          (d.prop.toLowerCase() === 'font-feature-settings' && /["']tnum["']/i.test(d.value))
      )
      if (setsTabular) {
        for (const m of node.selector.matchAll(/\.[a-zA-Z0-9_-]+/g)) hasTabularClasses.add(m[0])
      }
    })

    // Pass 2: audit numeric classes & CJK italic
    walkCss(unit.ast, (node) => {
      if (node.type !== 'rule') return
      const sel = node.selector

      if (!globalTabular && NUMERIC_CLASS_RE.test(sel)) {
        const matchedClasses = [...sel.matchAll(/\.[a-zA-Z0-9_-]+/g)]
          .map((m) => m[0])
          .filter((c) => NUMERIC_CLASS_RE.test(c))
        for (const cls of matchedClasses) {
          if (!hasTabularClasses.has(cls) && !missingTabular.some((x) => x.cls === cls)) {
            missingTabular.push({ cls, line: node.startLine })
          }
        }
      }

      for (const d of node.declarations) {
        if (d.prop.toLowerCase() === 'font-style' && /^italic\b/i.test(d.value.trim())) {
          const isCjkTarget = isCjkProject || /zh|ja|ko|cjk|han|prose|reader/i.test(sel)
          if (isCjkTarget) {
            findings.push({
              tier: 'REFLEX',
              engine: 'typography',
              rule: 'cjk-italic-avoid',
              file: unit.relFile,
              line: d.line,
              message: `\`font-style: italic\` applied on \`${sel}\` in a CJK document causes blurry synthetic oblique strokes`,
              remediation: 'Use subtle tint, border-inline-start accent bar, weight change, or Kai/serif contrast instead of synthetic italic on CJK text.',
            })
          }
        }
      }
    })

    if (missingTabular.length > 0) {
      const list = missingTabular.slice(0, 8).map((x) => `${x.cls} (L${x.line})`).join(', ')
      const more = missingTabular.length > 8 ? `, +${missingTabular.length - 8} more` : ''
      findings.push({
        tier: 'FINISH',
        engine: 'typography',
        rule: 'missing-tabular-nums',
        file: unit.relFile,
        line: missingTabular[0].line,
        message: `${missingTabular.length} numeric/KPI/badge classes lack \`font-variant-numeric: tabular-nums\`: ${list}${more}`,
        remediation: 'Add `font-variant-numeric: tabular-nums;` to numeric counters, KPIs, badges, and metadata timestamps to prevent jitter.',
      })
    }
  }
}

// ============================================================================
// Engine (F): Keyboard, A11y & CJK IME Guard Auditor
// ============================================================================

function runKeyboardA11yAudit(cssUnits, htmlFiles, jsFiles, isCjkProject, findings) {
  // 1. Check :focus-visible presence across project CSS
  let hasFocusVisible = false
  const focusVisibleSelectors = new Set()

  for (const unit of cssUnits) {
    walkCss(unit.ast, (node) => {
      if (node.type !== 'rule') return
      if (/:focus-visible\b/i.test(node.selector)) {
        hasFocusVisible = true
        for (const s of splitTopLevel(node.selector, ',')) {
          focusVisibleSelectors.add(s.replace(/:focus-visible\b.*/i, '').trim())
        }
      }
    })
  }

  const hasInteractiveMarkup =
    htmlFiles.some((f) => /<(button|a\b|input|select|textarea)|\b(role\s*=\s*["']button["']|onclick\s*=|tabindex\s*=)/i.test(f.content)) ||
    jsFiles.some((f) => /<(button|a\b|input|select|textarea)|\b(role\s*=\s*["']button["']|onClick\s*=|onclick\s*=)/i.test(f.content)) ||
    cssUnits.some((u) => /\b(button|input|select|textarea)\b|:hover\b/i.test(u.raw))

  if (cssUnits.length > 0 && hasInteractiveMarkup && !hasFocusVisible) {
    findings.push({
      tier: 'FLOOR',
      engine: 'a11y-keyboard',
      rule: 'missing-focus-visible',
      file: cssUnits[0].relFile,
      line: 1,
      message: 'No `:focus-visible` keyboard focus ring styles found in project CSS',
      remediation: 'Define a high-contrast `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` rule for interactive controls.',
    })
  }

  // 2. Check outline: none / outline: 0 without replacement focus styling
  for (const unit of cssUnits) {
    walkCss(unit.ast, (node) => {
      if (node.type !== 'rule') return
      if (/:focus:not\(:focus-visible\)/i.test(node.selector)) return
      const outlineDecl = node.declarations.find(
        (d) =>
          (d.prop.toLowerCase() === 'outline' && /^(none|0)(\s*!important)?$/i.test(d.value.trim())) ||
          (d.prop.toLowerCase() === 'outline-style' && /^none(\s*!important)?$/i.test(d.value.trim()))
      )
      if (!outlineDecl) return
      const hasReplacementInSameRule = node.declarations.some((d) =>
        /^(box-shadow|border|border-color|background|background-color)$/i.test(d.prop) && !/^none$/i.test(d.value.trim())
      )
      const baseSel = node.selector.replace(/:focus(-visible)?\b.*/i, '').trim()
      const hasCompanionFocusVisible = !/:focus-visible\b/i.test(node.selector) && focusVisibleSelectors.has(baseSel)
      if (!hasReplacementInSameRule && !hasCompanionFocusVisible) {
        findings.push({
          tier: 'FLOOR',
          engine: 'a11y-keyboard',
          rule: 'outline-none-no-replacement',
          file: unit.relFile,
          line: outlineDecl.line,
          message: `\`${outlineDecl.prop}: ${outlineDecl.value}\` on \`${node.selector}\` removes keyboard focus indicator without visible replacement`,
          remediation: 'Pair `outline: none` with a visible `:focus-visible` ring (`box-shadow` or `outline: 2px solid var(--accent)`).',
        })
      }
    })
  }

  // Combine all JS sources (including inline <script> in HTML)
  const scriptUnits = jsFiles.map((f) => ({ relFile: f.relFile, content: f.content, lineOffset: 0 }))
  for (const hf of htmlFiles) {
    const clean = stripHtmlComments(hf.content)
    for (const m of clean.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      scriptUnits.push({
        relFile: hf.relFile,
        content: m[1],
        lineOffset: offsetToLine(clean, m.index) - 1,
      })
    }
  }

  const allJsStripped = scriptUnits.map((u) => stripJsComments(u.content)).join('\n')
  const hasGlobalRoleButtonKeydown =
    /role\s*=\s*["']button["']/.test(allJsStripped) &&
    /keydown/i.test(allJsStripped) &&
    /(?:['"]Enter['"]|keyCode\s*===?\s*13)/.test(allJsStripped)

  // 3. CJK IME Guard on Enter keydown/keypress handlers
  for (const su of scriptUnits) {
    const clean = stripJsComments(su.content)
    const lines = clean.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const lineStr = lines[i]
      const checksEnter =
        /\b(?:key|code)\s*===?\s*['"]Enter['"]/.test(lineStr) ||
        /\bkeyCode\s*===?\s*13\b/.test(lineStr)
      if (!checksEnter) continue
      // Inspect surrounding handler context (18 lines before, 8 lines after)
      const ctxStart = Math.max(0, i - 18)
      const ctxEnd = Math.min(lines.length, i + 8)
      const windowText = lines.slice(ctxStart, ctxEnd).join('\n')
      // Only flag when inside a keydown/keypress handler or keyboard callback
      if (!/keydown|keypress|onKeyDown|onKeyPress|key\s*===/i.test(windowText)) continue
      const hasImeGuard =
        /\bisComposing\b/.test(windowText) ||
        /\b(?:keyCode|which)\s*[!=]==?\s*229\b/.test(windowText) ||
        /\bcomposition(?:start|end)\b/i.test(windowText)
      if (!hasImeGuard) {
        findings.push({
          tier: isCjkProject ? 'FLOOR' : 'REFLEX',
          engine: 'a11y-keyboard',
          rule: 'missing-ime-guard',
          file: su.relFile,
          line: i + 1 + su.lineOffset,
          message: '`Enter` keyboard handler lacks CJK IME composition guard (`e.isComposing` / `e.keyCode === 229`)',
          remediation: 'Guard Enter submission with `if (e.isComposing || e.keyCode === 229) return;` so pinyin/kana selection does not prematurely submit.',
        })
      }
    }
  }

  // 4. Clickable non-interactive elements (HTML + JS/JSX templates)
  const markupSources = [
    ...htmlFiles.map((f) => ({ relFile: f.relFile, content: stripHtmlComments(f.content) })),
    ...jsFiles.map((f) => ({ relFile: f.relFile, content: stripJsComments(f.content) })),
  ]

  for (const src of markupSources) {
    // Case A: role="button" on non-interactive tags
    for (const m of src.content.matchAll(/<(div|span|article|section|li|p|header|footer|img|svg|td|tr)\b([^>]*\brole\s*=\s*["']button["'][^>]*)>/gi)) {
      const tag = m[1].toLowerCase()
      const attrs = m[2]
      const line = offsetToLine(src.content, m.index)
      const hasInlineKeyHandler = /\bonkey(?:down|up|press)\s*=/i.test(attrs)
      const hasTabIndex = /\btabindex\s*=/i.test(attrs)
      if (!hasInlineKeyHandler && !hasGlobalRoleButtonKeydown) {
        findings.push({
          tier: 'FLOOR',
          engine: 'a11y-keyboard',
          rule: 'role-button-missing-keyboard',
          file: src.relFile,
          line,
          message: `Non-interactive \`<${tag} role="button">\`${hasTabIndex ? '' : ' lacks `tabindex="0"` and'} has no \`Enter\`/\`Space\` keydown activation handler`,
          remediation: 'Use a native `<button type="button">` (or add a delegated `keydown` handler activating `[role="button"]` on `Enter` and `Space`).',
        })
      }
    }

    // Case B: inline onclick/onClick on non-interactive div/span/li/article/section
    for (const m of src.content.matchAll(/<(div|span|li|p|article|section)\b([^>]*\bonclick\s*=[^>]*)>/gi)) {
      const tag = m[1].toLowerCase()
      const attrs = m[2]
      const line = offsetToLine(src.content, m.index)
      const hasRole = /\brole\s*=\s*["'](?:button|link|tab|menuitem|option)["']/i.test(attrs)
      const hasKey = /\bonkey(?:down|up|press)\s*=/i.test(attrs)
      if (!hasRole || !hasKey) {
        findings.push({
          tier: 'FLOOR',
          engine: 'a11y-keyboard',
          rule: 'clickable-non-interactive',
          file: src.relFile,
          line,
          message: `Clickable non-interactive \`<${tag}>\` with \`onclick\` lacks native semantics or keyboard handler`,
          remediation: `Replace \`<${tag}>\` with a native \`<button type="button">\` or add \`role="button"\`, \`tabindex="0"\`, and \`Enter\`/\`Space\` key handling.`,
        })
      }
    }
  }
}

// ============================================================================
// Engine (G): Anti-AI-Slop Chrome Detector
// ============================================================================

// Matches OS color emojis (SMP emoji blocks + common BMP color emojis such as ✅✨✏️⏳⚡) while
// intentionally allowing clean geometric/typographic monochrome symbols (✓ ✕ ✗ ✦ ← → ▲ ·).
const RAW_EMOJI_RE = /[\u{1F300}-\u{1FAFF}]|[\u2705\u2728\u270F\u23F3\u231A\u26A1\u2699\u2611\u267B\u2B50]\uFE0F?|[\u2600-\u27BF]\uFE0F/gu

function runAntiSlopAudit(htmlFiles, jsFiles, findings) {
  const targets = [
    ...htmlFiles.map((f) => ({ relFile: f.relFile, content: stripHtmlComments(f.content), isHtml: true })),
    ...jsFiles.map((f) => ({ relFile: f.relFile, content: stripJsComments(f.content), isHtml: false })),
  ]

  for (const t of targets) {
    const lines = t.content.split('\n')
    const emojiHits = []
    const inlineStyleLines = []

    for (let i = 0; i < lines.length; i++) {
      const lineStr = lines[i]

      // 1. Raw OS Emojis in UI chrome
      const emojis = lineStr.match(RAW_EMOJI_RE)
      if (emojis) {
        // In JS files, make sure the emoji appears inside a string/template/JSX literal (not bare syntax)
        if (t.isHtml || /['"`<>]/.test(lineStr)) {
          emojiHits.push({ line: i + 1, emojis })
        }
      }

      // 2. Inline style="..." proliferation (skip dynamic CSS custom properties like style="--w:..." or style="flex:...")
      for (const m of lineStr.matchAll(/\bstyle\s*=\s*(["'])([^"']+)\1/gi)) {
        const val = m[2].trim()
        // Allow pure CSS variable bindings like --foo: 12px
        if (/^--[\w-]+\s*:/.test(val) && !val.includes(';')) continue
        inlineStyleLines.push(i + 1)
      }
    }

    if (emojiHits.length > 0) {
      const uniqueEmojis = [...new Set(emojiHits.flatMap((h) => h.emojis))]
      const sampleLines = emojiHits.slice(0, 8).map((h) => `L${h.line}`).join(', ')
      const more = emojiHits.length > 8 ? `, +${emojiHits.length - 8} more` : ''
      findings.push({
        tier: 'REFLEX',
        engine: 'anti-slop',
        rule: 'raw-os-emoji-chrome',
        file: t.relFile,
        line: emojiHits[0].line,
        message: `${emojiHits.length} lines embed raw OS Unicode emojis in UI chrome (${uniqueEmojis.slice(0, 12).join(' ')}) at ${sampleLines}${more}`,
        remediation: 'Replace raw OS emojis in buttons/nav/badges with crisp monochrome inline SVGs (`stroke="currentColor"`, `aria-hidden="true"`).',
      })
    }

    if (inlineStyleLines.length >= 3) {
      const uniqueLines = [...new Set(inlineStyleLines)]
      const sample = uniqueLines.slice(0, 8).map((l) => `L${l}`).join(', ')
      const more = uniqueLines.length > 8 ? `, +${uniqueLines.length - 8} more` : ''
      findings.push({
        tier: 'FINISH',
        engine: 'anti-slop',
        rule: 'inline-style-proliferation',
        file: t.relFile,
        line: uniqueLines[0],
        message: `${inlineStyleLines.length} inline \`style="..."\` attributes in templates (${sample}${more})`,
        remediation: 'Extract repeated inline presentation rules into semantic CSS classes using design tokens.',
      })
    }
  }
}

// ============================================================================
// Engine (H): DESIGN.md Spec Linter
// ============================================================================

const CANONICAL_DESIGN_MD_SECTIONS = [
  { id: 'Overview', re: /\b(overview|vision|introduction|summary)\b|概述|总览/i },
  { id: 'Colors', re: /\b(colou?rs?|palette|theme)\b|色彩|配色/i },
  { id: 'Typography', re: /\b(typography|type\s*scale|fonts?)\b|字体|排版/i },
  { id: 'Layout', re: /\b(layout|spacing|grid)\b|布局|栅格/i },
  { id: 'Elevation & Depth', re: /\b(elevation|depth|shadows?|surfaces?)\b|层级|阴影/i },
  { id: 'Shapes', re: /\b(shapes?|radi(?:us|i)|corners?|borders?)\b|圆角|形状/i },
  { id: 'Motion & Micro-interaction', re: /\b(motion|animation|micro-?interaction|transitions?)\b|动效|微交互/i },
  { id: 'Voice & Content Strategy', re: /\b(voice|content|tone|copy)\b|文案|语气/i },
  { id: 'Components', re: /\b(components?|patterns?|primitives?)\b|组件/i },
  { id: "Do's and Don'ts", re: /\b(do'?s?\s*(?:and|&|\/)\s*don'?ts?|anti-?patterns?|guidelines?|guardrails?)\b|原则|禁忌/i },
]

function runDesignMdAudit(designMdPath, rootDir, findings) {
  if (!designMdPath) return null
  const content = readFileSync(designMdPath, 'utf8')
  const rel = relPath(rootDir, designMdPath)

  // 1. YAML Frontmatter
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  let validFrontmatter = false
  if (!fmMatch) {
    findings.push({
      tier: 'FLOOR',
      engine: 'design-md',
      rule: 'design-md-missing-frontmatter',
      file: rel,
      line: 1,
      message: 'DESIGN.md is missing YAML frontmatter (`--- name / description / version ---`)',
      remediation: 'Add YAML frontmatter with `name`, `description`, and `version` at the top of DESIGN.md.',
    })
  } else {
    const fm = fmMatch[1]
    const hasName = /^name\s*:\s*\S+/m.test(fm)
    const hasDescOrVer = /^(description|version)\s*:\s*\S+/m.test(fm)
    validFrontmatter = hasName && hasDescOrVer
    if (!hasName) {
      findings.push({
        tier: 'FLOOR',
        engine: 'design-md',
        rule: 'design-md-frontmatter-name',
        file: rel,
        line: 2,
        message: 'DESIGN.md frontmatter is missing required `name` field',
        remediation: 'Add `name: <design-system-name>` to YAML frontmatter.',
      })
    }
    if (!hasDescOrVer) {
      findings.push({
        tier: 'REFLEX',
        engine: 'design-md',
        rule: 'design-md-frontmatter-meta',
        file: rel,
        line: 2,
        message: 'DESIGN.md frontmatter is missing `description` or `version` field',
        remediation: 'Add `description:` and `version:` to DESIGN.md YAML frontmatter.',
      })
    }
  }

  // 2. Strip fenced code blocks before checking headings & placeholders
  const lines = content.split('\n')
  const headings = []
  const placeholderLines = []
  let inFence = false

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (/^\s*```/.test(l)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const hm = l.match(/^#{1,3}\s+(.+)$/)
    if (hm) headings.push(hm[1].trim())
    if (/\[TODO\]|\bTODO:|\bTBD\b|\bFIXME\b|<placeholder>/i.test(l)) {
      placeholderLines.push(i + 1)
    }
  }

  const sectionsPresent = []
  const sectionsMissing = []
  for (const sec of CANONICAL_DESIGN_MD_SECTIONS) {
    if (headings.some((h) => sec.re.test(h))) sectionsPresent.push(sec.id)
    else sectionsMissing.push(sec.id)
  }

  if (sectionsMissing.length > 0) {
    findings.push({
      tier: 'REFLEX',
      engine: 'design-md',
      rule: 'design-md-missing-sections',
      file: rel,
      line: 1,
      message: `DESIGN.md is missing ${sectionsMissing.length}/10 canonical sections: ${sectionsMissing.join(', ')}`,
      remediation: 'Add the missing canonical Google DESIGN.md sections so agents have complete visual, motion, and component contracts.',
    })
  }

  if (placeholderLines.length > 0) {
    findings.push({
      tier: 'REFLEX',
      engine: 'design-md',
      rule: 'design-md-unresolved-placeholders',
      file: rel,
      line: placeholderLines[0],
      message: `DESIGN.md contains ${placeholderLines.length} unresolved TODO/TBD placeholders (lines ${placeholderLines.slice(0, 8).join(', ')})`,
      remediation: 'Replace all `[TODO]`/`TBD` placeholders with concrete measured tokens and rules.',
    })
  }

  return {
    path: rel,
    validFrontmatter,
    sectionsPresent,
    sectionsMissing,
    placeholderCount: placeholderLines.length,
  }
}

// ============================================================================
// Report Formatting
// ============================================================================

function computeSummary(findings, contrastResults) {
  const floor = findings.filter((f) => f.tier === 'FLOOR').length
  const reflex = findings.filter((f) => f.tier === 'REFLEX').length
  const finish = findings.filter((f) => f.tier === 'FINISH').length
  const contrastFailed = contrastResults.filter((c) => !c.passAA).length
  const penalty = Math.min(60, floor * 6) + Math.min(25, reflex * 3) + Math.min(15, finish * 1.5)
  const score = Math.max(0, Math.round(100 - penalty))
  const grade = score >= 90 && floor === 0 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F'
  return {
    score,
    grade,
    floor,
    reflex,
    finish,
    total: findings.length,
    contrastChecked: contrastResults.length,
    contrastFailed,
  }
}

function formatHumanReport(report) {
  const useColor = Boolean(process.stdout.isTTY && !process.env.NO_COLOR)
  const c = useColor
    ? {
        bold: (s) => `\x1b[1m${s}\x1b[0m`,
        dim: (s) => `\x1b[2m${s}\x1b[0m`,
        red: (s) => `\x1b[31m${s}\x1b[0m`,
        yellow: (s) => `\x1b[33m${s}\x1b[0m`,
        cyan: (s) => `\x1b[36m${s}\x1b[0m`,
        green: (s) => `\x1b[32m${s}\x1b[0m`,
      }
    : { bold: (s) => s, dim: (s) => s, red: (s) => s, yellow: (s) => s, cyan: (s) => s, green: (s) => s }

  const out = []
  out.push(c.bold('===================================================================='))
  out.push(c.bold(' UI DESIGN ENGINEERING AUDIT REPORT'))
  out.push(c.bold('===================================================================='))
  out.push(`Target:  ${report.target}`)
  out.push(`Scanned: ${report.filesScanned} source files${report.designMd ? ` + ${report.designMd.path}` : ''}`)
  out.push(
    `Score:   ${c.bold(`${report.summary.score}/100 (Grade ${report.summary.grade})`)}  |  ` +
      `${c.red(`FLOOR: ${report.summary.floor}`)}  ` +
      `${c.yellow(`REFLEX: ${report.summary.reflex}`)}  ` +
      `${c.cyan(`FINISH: ${report.summary.finish}`)}`
  )
  out.push('')

  // Theme Contrast Matrix
  if (report.contrast.length > 0) {
    out.push(c.bold('--- THEME WCAG CONTRAST MATRIX -------------------------------------'))
    const pad = (s, n) => String(s).padEnd(n)
    out.push(
      `${pad('Theme', 10)} ${pad('Foreground', 24)} ${pad('Background', 24)} ${pad('Ratio', 8)} ${pad('WCAG', 14)} Suggestion`
    )
    out.push('-'.repeat(102))
    for (const row of report.contrast) {
      const fgCol = `${row.fgToken} (${row.fgHex})`
      const bgCol = `${row.bgToken} (${row.bgHex})`
      const badge = row.passAAA
        ? c.green('AAA PASS')
        : row.passAA
          ? c.green('AA PASS')
          : row.passAALarge
            ? c.red('FAIL (3:1+)')
            : c.red('FAIL')
      const sug = row.suggestedHex ? `-> ${row.suggestedHex} (${row.suggestedRatio}:1)` : '-'
      out.push(
        `${pad(row.theme, 10)} ${pad(fgCol, 24)} ${pad(bgCol, 24)} ${pad(row.ratio.toFixed(2) + ':1', 8)} ${pad(row.passAAA ? 'AAA PASS' : row.passAA ? 'AA PASS' : row.passAALarge ? 'FAIL (3:1+)' : 'FAIL', 14).replace(/^(AAA PASS|AA PASS|FAIL(?: \(3:1\+\))?)/, badge)} ${sug}`
      )
    }
    out.push('')
  }

  // Grouped Findings
  const groups = [
    { tier: 'FLOOR', label: 'FLOOR [BLOCK] — Hard Baseline Failures', color: c.red },
    { tier: 'REFLEX', label: 'REFLEX [WARN] — Craft & Ergonomic Regressions', color: c.yellow },
    { tier: 'FINISH', label: 'FINISH [INFO] — Polish & Structural Opportunities', color: c.cyan },
  ]

  for (const g of groups) {
    const list = report.findings.filter((f) => f.tier === g.tier)
    out.push(g.color(c.bold(`--- ${g.label} (${list.length}) ---`)))
    if (!list.length) {
      out.push(c.dim('  (none)'))
    } else {
      for (const f of list) {
        out.push(`  ${g.color(`[${f.tier}]`)} ${c.bold(`${f.file}:${f.line}`)} (${f.engine}/${f.rule})`)
        out.push(`    Issue: ${f.message}`)
        out.push(`    Fix:   ${f.remediation}`)
      }
    }
    out.push('')
  }

  // DESIGN.md Summary
  if (report.designMd) {
    out.push(c.bold('--- DESIGN.md SPEC SUMMARY -----------------------------------------'))
    out.push(`  File:         ${report.designMd.path}`)
    out.push(`  Frontmatter:  ${report.designMd.validFrontmatter ? 'VALID' : 'INCOMPLETE'}`)
    out.push(`  Sections:     ${report.designMd.sectionsPresent.length}/10 present`)
    if (report.designMd.sectionsMissing.length) {
      out.push(`  Missing:      ${report.designMd.sectionsMissing.join(', ')}`)
    }
    out.push(`  Placeholders: ${report.designMd.placeholderCount}`)
    out.push('')
  }

  out.push(
    c.bold(
      `Summary: ${report.summary.total} findings (${report.summary.floor} FLOOR, ${report.summary.reflex} REFLEX, ${report.summary.finish} FINISH) | Contrast: ${report.summary.contrastChecked - report.summary.contrastFailed}/${report.summary.contrastChecked} AA passing | Score: ${report.summary.score}/100 (${report.summary.grade})`
    )
  )
  return out.join('\n')
}

// ============================================================================
// Main Pipeline
// ============================================================================

function main() {
  let opts
  try {
    opts = parseCli(process.argv.slice(2))
  } catch (err) {
    console.error(`Error: ${err.message}\n\nRun with --help for usage.`)
    process.exit(1)
  }

  if (opts.help) {
    console.log(USAGE)
    process.exit(0)
  }
  if (!opts.target) {
    console.error('Error: Missing <target-dir-or-file>.\n\n' + USAGE)
    process.exit(1)
  }
  if (!existsSync(opts.target)) {
    console.error(`Error: Target path does not exist: ${opts.target}`)
    process.exit(1)
  }

  const rootDir = statSync(opts.target).isDirectory() ? opts.target : dirname(opts.target)
  const files = collectFiles(opts.target)
  let designMdPath = null
  try {
    designMdPath = findDesignMd(opts.target, opts.designMd)
  } catch (err) {
    console.error(`Error: ${err.message}`)
    process.exit(1)
  }

  const cssUnits = []
  const htmlFiles = []
  const jsFiles = []
  let cjkChars = 0
  let hasCjkLang = false

  for (const file of files) {
    const content = readFileSync(file, 'utf8')
    const ext = extname(file).toLowerCase()
    const rel = relPath(rootDir, file)

    const cjkMatch = content.match(/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g)
    if (cjkMatch) cjkChars += cjkMatch.length

    if (ext === '.css') {
      cssUnits.push({ relFile: rel, raw: content, ast: parseCss(content, 0) })
    } else if (ext === '.html' || ext === '.htm') {
      htmlFiles.push({ relFile: rel, content })
      if (/<html\b[^>]*\blang\s*=\s*["'](?:zh|ja|ko)/i.test(content)) hasCjkLang = true
      const cleanHtml = stripHtmlComments(content)
      for (const m of cleanHtml.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
        const lineOffset = offsetToLine(cleanHtml, m.index) - 1
        cssUnits.push({ relFile: rel, raw: m[1], ast: parseCss(m[1], lineOffset) })
      }
    } else if (ext === '.vue' || ext === '.svelte') {
      jsFiles.push({ relFile: rel, content })
      for (const m of content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
        const lineOffset = offsetToLine(content, m.index) - 1
        cssUnits.push({ relFile: rel, raw: m[1], ast: parseCss(m[1], lineOffset) })
      }
    } else {
      jsFiles.push({ relFile: rel, content })
    }
  }

  const isCjkProject = hasCjkLang || cjkChars >= 4
  const findings = []

  // Run all 8 engines
  const contrast = runContrastAudit(cssUnits, findings)
  runMotionAudit(cssUnits, findings)
  runReducedPreferencesAudit(cssUnits, findings)
  runMobileTouchAudit(cssUnits, htmlFiles, findings)
  runTypographyAudit(cssUnits, htmlFiles, isCjkProject, findings)
  runKeyboardA11yAudit(cssUnits, htmlFiles, jsFiles, isCjkProject, findings)
  runAntiSlopAudit(htmlFiles, jsFiles, findings)
  const designMd = runDesignMdAudit(designMdPath, rootDir, findings)

  // Stable sort: tier (FLOOR -> REFLEX -> FINISH), then file, then line
  const tierOrder = { FLOOR: 0, REFLEX: 1, FINISH: 2 }
  findings.sort((a, b) => {
    const td = (tierOrder[a.tier] ?? 9) - (tierOrder[b.tier] ?? 9)
    if (td !== 0) return td
    const fd = a.file.localeCompare(b.file)
    if (fd !== 0) return fd
    return a.line - b.line
  })

  const summary = computeSummary(findings, contrast)
  const report = {
    target: opts.target,
    filesScanned: files.length,
    summary,
    contrast,
    findings,
    designMd,
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(formatHumanReport(report))
  }

  if (opts.strict && summary.floor > 0) {
    process.exit(1)
  }
}

main()
