/**
 * Dibuja los objetos de la escena 3D para la versión ligera y los deja en `public/drawn`.
 * Hay que ejecutarlo después de cambiar una forma, un acabado o una maqueta: npm run dibujos
 * Necesita Chrome o Edge instalado; si no lo encuentra, su ruta va en la variable CHROME.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const NAMES = ['casa', 'contrato', 'maletin', 'llave', 'columna', 'escalones', 'equilibrio', 'esfera-1', 'esfera-2', 'esfera-3', 'esfera-4', 'herencia', 'clausula', 'local', 'acuerdo']
const only = process.argv.slice(2)
const OUT = 'public/drawn'
const browser = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => p && existsSync(p))
if (!browser) throw new Error('No se encontró Chrome ni Edge: indique su ruta en la variable CHROME.')
mkdirSync(OUT, { recursive: true })

const vite = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'error' })
await vite.listen()
const profile = mkdtempSync(join(tmpdir(), 'dibujos-'))
const port = 9300 + Math.floor(Math.random() * 600)
const chrome = spawn(browser, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--enable-gpu', '--no-first-run', '--window-size=1500,1500', `${vite.resolvedUrls.local[0]}scripts/dibujos/index.html`], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  let page
  for (let i = 0; i < 80 && !page; i++) {
    await sleep(250)
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page' && /dibujos/.test(t.url)), () => null)
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => (socket.onopen = r))
  let id = 0
  const pending = new Map()
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); pending.get(m.id)?.(m); pending.delete(m.id) }
  const run = (expression) => new Promise((done, fail) => {
    pending.set(++id, ({ result }) => (result.exceptionDetails ? fail(new Error(result.exceptionDetails.exception?.description)) : done(result.result.value)))
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
  })
  for (let i = 0; i < 160 && !(await run("document.title === 'listo' && !!window.draw")); i++) await sleep(250)
  const facts = []
  for (const name of NAMES) {
    if (only.length && !only.includes(name)) continue
    const made = await run(`draw('${name}')`)
    for (const [kind, end] of [['still', ''], ['film', '-pasos'], ['medium', '-pasos-media']]) {
      if (!made[kind]) continue
      const bytes = Buffer.from(made[kind].split(',')[1], 'base64')
      writeFileSync(`${OUT}/${name}${end}.webp`, bytes)
      console.log(`${name}${end}.webp`, Math.round(bytes.length / 1024), 'KB', kind === 'film' ? made.size : '')
    }
    // Dónde está y dónde va cada recorte de la animación.
    if (made.steps) writeFileSync(`${OUT}/${name}-pasos.json`, JSON.stringify(made.steps))
    if (made.facts) facts.push(made.facts)
  }
  if (facts.length === 4) writeFileSync('src/lite/cases.json', JSON.stringify(facts, null, 2) + '\n')
  socket.close()
} finally {
  chrome.kill()
  await vite.close()
  await sleep(800)
  try { rmSync(profile, { recursive: true, force: true }) } catch { /* Windows lo libera más tarde. */ }
}
process.exit(0)
