#!/usr/bin/env node
// Adapted from ibelick/skills — Copyright (c) 2026 Julien Thibeaut, MIT License
// Refinement sessions for taste canvases (immutable v1..vN + decisions.md). Zero dependencies.
//   node refine-session.mjs serve <taste-dir>             print the URL of this taste dir's 127.0.0.1 server
//   node refine-session.mjs wait  <taste-dir>[/<slug>]    block until feedback is sent, print it, exit
//   node refine-session.mjs reply <taste-dir>/<slug> <text>  answer on the page (a question, not a version)
//   node refine-session.mjs init  <taste-dir>/<slug>      wrap index.html as immutable v1.html + refine-versions.html + decisions.md
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync, existsSync, statSync } from 'node:fs'
import { join, resolve, extname, dirname, sep, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const CLIENT_SCRIPT = join(here, 'refine-client.js')
const VERSIONS_TEMPLATE = join(here, 'refine-versions.html')

const USAGE = `Usage:
  node refine-session.mjs serve <taste-dir>                 Start or reuse local 127.0.0.1 server and print URL
  node refine-session.mjs wait  <taste-dir>[/<slug>]        Block until user sends feedback from canvas, print & exit
  node refine-session.mjs reply <taste-dir>/<slug> <text>   Post a reply/question onto the live canvas page
  node refine-session.mjs init  <taste-dir>/<slug>          Initialize immutable v1.html, refine-versions.html & decisions.md

Assets resolved via import.meta.url:
  Client overlay:    ${CLIENT_SCRIPT}
  Versions template: ${VERSIONS_TEMPLATE}

Workflow:
  v1.html..vN.html are immutable snapshots; decisions.md records persistent user choices across versions.
  Server binds strictly to 127.0.0.1 with Host and Origin checks.`

const rawArgs = process.argv.slice(2)
const [cmd, dirArg = 'taste', portArg = '4848'] = rawArgs
if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help' || rawArgs.includes('--help') || rawArgs.includes('-h')) {
  console.log(USAGE)
  process.exit(0)
}
// a relative path is also looked for above the working folder, so taste/ is found from inside it
let arg = resolve(dirArg)
for (let d = dirname(process.cwd()); !existsSync(arg) && !isAbsolute(dirArg) && d !== dirname(d); d = dirname(d)) arg = join(d, dirArg)
if (!existsSync(arg)) {
  console.log(`No ${dirArg} in ${process.cwd()} or above it: run from the project that holds taste/.`)
  process.exit(1)
}
const isCanvas = existsSync(join(arg, 'index.html')) || existsSync(join(arg, 'taste-canvas.js')) || existsSync(join(arg, 'canvas.js'))
const root = isCanvas ? dirname(arg) : arg // the taste dir

// published versions = the `versions` list in the viewer; a vN file alone is not published yet
function state(slug) {
  const shell = join(root, slug, 'index.html')
  const files = existsSync(shell) ? [...readFileSync(shell, 'utf8').matchAll(/file:\s*'(v\d+\.html)'/g)].map((m) => m[1]) : []
  const count = files.length
  // the last message decides: feedback on the latest version = working; a reply = the agent asks
  const dir = join(root, slug, 'feedback')
  const last = existsSync(dir) && readdirSync(dir).filter((f) => f.endsWith('.json')).sort().at(-1)
  let m = null
  try { m = last ? JSON.parse(readFileSync(join(dir, last), 'utf8')) : null } catch {}
  const now = m && m.at === count
  return { count, latest: files.at(-1) || 'index.html', working: !!(now && !m.reply), reply: now && m.reply ? m.text : null }
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' }
// the queue holds the user's comments: kept out of git in any repo
const queue = (dir) => (mkdirSync(dir, { recursive: true }), writeFileSync(join(dir, '.gitignore'), '*\n'), dir)
const slugOk = (s) => /^[^/\\]+$/.test(s || '') && s !== '..' && existsSync(join(root, s, 'index.html')) // any folder name, never a path

// serve: reuse this dir's server, else start one detached on the first free port from 4848 (a
// server for another dir keeps its port); prints the URL and exits, so it never blocks the agent
async function serve() {
  const ours = async (p) => {
    try { return (await (await fetch(`http://127.0.0.1:${p}/__root`, { signal: AbortSignal.timeout(500) })).json()).root === root } catch { return null }
  }
  for (let p = 4848; p < 4868; p++) {
    let up = await ours(p)
    if (up === null) {
      spawn(process.execPath, [fileURLToPath(import.meta.url), 'listen', root, String(p)], { detached: true, stdio: 'ignore' }).unref()
      for (let i = 0; i < 30 && up === null; i++) await new Promise((r) => setTimeout(r, 100)), (up = await ours(p))
      if (!up) return console.log(`Could not start the server on port ${p}.`)
    }
    if (up) return console.log(`http://localhost:${p}/`)
  }
  console.log('No free port from 4848 to 4867.')
}

function listen() {
  const port = +portArg
  const local = new Set([`localhost:${port}`, `127.0.0.1:${port}`])
  createServer((req, res) => {
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)) }
    // Only this machine's own pages: a Host that isn't ours is DNS rebinding; feedback must come
    // from a page served here (same Origin, JSON body), so no other site can post into the queue.
    if (!local.has(req.headers.host)) return json(403, {})
    let url
    try { url = new URL(req.url, 'http://x'); decodeURIComponent(url.pathname) } catch { return json(400, {}) }
    const slug = url.searchParams.get('slug')
    if (url.pathname === '/__refine-client.js' || url.pathname === '/__session.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(readFileSync(CLIENT_SCRIPT)) }
    if (url.pathname === '/__root') return json(200, { root })
    if (url.pathname === '/__state') return slugOk(slug) ? json(200, state(slug)) : json(404, {})
    if (url.pathname === '/__feedback' && req.method === 'POST') {
      const origin = req.headers.origin
      if (!origin || !local.has(origin.replace(/^http:\/\//, '')) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(403, {})
      if (!slugOk(slug)) return json(404, {})
      let body = ''
      req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy() })
      req.on('end', () => {
        let f
        try { f = JSON.parse(body) } catch { return json(400, {}) }
        if (!String(f.text || '').trim()) return json(400, {})
        const dir = queue(join(root, slug, 'feedback'))
        writeFileSync(join(dir, `${Date.now()}.json`), JSON.stringify({ slug, file: String(f.file), at: state(slug).count, text: String(f.text) }, null, 2))
        json(200, state(slug))
      })
      return
    }
    if (url.pathname === '/') {
      const slugs = readdirSync(root).filter((s) => existsSync(join(root, s, 'index.html')))
      res.writeHead(200, { 'content-type': 'text/html' })
      return res.end(`<!doctype html><meta charset="utf-8"><title>Taste</title><body style="font:14px/1.8 system-ui;margin:40px">${slugs.map((s) => `<a href="/${encodeURIComponent(s)}/">${s.replace(/[<&]/g, '')}</a>`).join('<br>')}`)
    }
    let file = resolve(root, '.' + decodeURIComponent(url.pathname))
    if (file !== root && !file.startsWith(root + sep)) return json(403, {})
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file)) return json(404, {})
    const type = TYPES[extname(file)] || 'application/octet-stream'
    let data = readFileSync(file)
    if (type === 'text/html') data = String(data).replace(/<\/head>/i, '<script src="/__refine-client.js" defer></script></head>')
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    res.end(data)
  }).listen(port, '127.0.0.1')
}

// wait: oldest unseen feedback under <dir> (a canvas, or every canvas in a taste dir)
async function wait() {
  const dirs = isCanvas ? [join(arg, 'feedback')] : readdirSync(root).map((s) => join(root, s, 'feedback'))
  for (;;) {
    for (const d of dirs) {
      if (!existsSync(d)) continue
      const next = readdirSync(d).filter((f) => /^\d+\.json$/.test(f)).sort()[0]
      if (!next) continue
      // claimed by renaming it: with two waits running, exactly one gets each feedback
      const seen = join(d, next.replace('.json', '.seen.json'))
      try { renameSync(join(d, next), seen) } catch { continue }
      let f
      try { f = JSON.parse(readFileSync(seen, 'utf8')) } catch { continue }
      const s = state(f.slug)
      console.log(`Feedback on ${join(root, f.slug, f.file)} (latest: ${s.latest}, ${s.count} versions)\n\n${f.text}`)
      return
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
}

function reply() {
  const text = process.argv.slice(4).join(' ').trim()
  if (!isCanvas || !text) return console.log('node refine-session.mjs reply <taste-dir>/<slug> <text>')
  const slug = arg.split(sep).at(-1)
  writeFileSync(join(queue(join(arg, 'feedback')), `${Date.now()}.reply.json`), JSON.stringify({ slug, reply: true, at: state(slug).count, text }, null, 2))
  console.log('Shown on the page. Run wait again for the answer.')
}

function init() {
  if (!isCanvas) return console.log('node refine-session.mjs init <taste-dir>/<slug>')
  const indexPath = join(arg, 'index.html')
  const v1Path = join(arg, 'v1.html')
  const decisionsPath = join(arg, 'decisions.md')
  if (!existsSync(v1Path)) {
    if (!existsSync(indexPath)) {
      console.log(`Missing ${indexPath}: extract a taste canvas first before initializing versions.`)
      process.exit(1)
    }
    renameSync(indexPath, v1Path)
    copyFileSync(VERSIONS_TEMPLATE, indexPath)
    console.log(`Initialized immutable v1.html and version viewer index.html from ${VERSIONS_TEMPLATE}`)
  } else {
    console.log('v1.html already exists; left untouched (immutable).')
  }
  if (!existsSync(decisionsPath)) {
    writeFileSync(decisionsPath, '# Decisions\n\n<!-- One line per user decision with value and version, e.g. - empty slots darker, #cfcfd3 (v2) -->\n')
    console.log(`Created ${decisionsPath}`)
  }
}

if (cmd === 'serve') serve()
else if (cmd === 'listen') listen()
else if (cmd === 'wait') wait()
else if (cmd === 'reply') reply()
else if (cmd === 'init') init()
else {
  console.log(USAGE)
  process.exit(1)
}
