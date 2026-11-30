// Render brand/logo.svg to every PNG the project ships.
//
//   npx electron brand/render.cjs          (run from the repo root)
//
// Uses Electron as the SVG renderer (it's already a dev dependency of the
// desktop app). Each size is drawn from the vector at that size, rather than
// shrinking one big PNG, so small icons stay sharp.
//
// Outputs:
//   brand/png/logo-<size>.png        512, 1024   — README, store listing, socials
//   extension/icons/icon<size>.png   16, 32, 48, 128 — the browser extension
//   desktop/build/icon.png           1024         — desktop app (electron-builder)
//   desktop/resources/icon.png        512         — desktop window/tray icon
//   brand/png/banner.png             2400×720    — README header (from banner.html)
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const svg = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8')
// At 16px the "sm" lettering turns to mush, so that size uses a mark without it.
const smallSvg = fs.readFileSync(path.join(__dirname, 'logo-small.svg'), 'utf8')

const targets = [
  ['brand/png/logo-1024.png', 1024],
  ['brand/png/logo-512.png', 512],
  ['extension/icons/icon128.png', 128],
  ['extension/icons/icon48.png', 48],
  ['extension/icons/icon32.png', 32],
  ['extension/icons/icon16.png', 16],
  ['desktop/build/icon.png', 1024],
  ['desktop/resources/icon.png', 512],
]

// The logo is taller than wide, so it sits centred on a transparent square.
// Small icons get proportionally less padding so the mark fills the slot.
const page = (size, art) => {
  const pad = size <= 32 ? 0.02 : 0.06
  return `<!doctype html><html><body style="margin:0;background:transparent">
    <div style="width:${size}px;height:${size}px;display:grid;place-items:center">
      <img src="data:image/svg+xml;base64,${Buffer.from(art).toString('base64')}"
           style="height:${Math.round(size * (1 - pad * 2))}px;width:auto;display:block">
    </div></body></html>`
}

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  // Small sizes are rendered at 128px and downsampled: Chromium won't make a
  // window much smaller than that, and the supersampling gives clean
  // anti-aliasing at 16px.
  const cache = new Map()
  // One window, resized per icon. (Destroying a window and creating another
  // makes the next load fail with ERR_FAILED in Electron, so it's reused.)
  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true },
  })
  for (const size of [...new Set(targets.map((t) => t[1]))]) {
    const box = Math.max(size, 128)
    win.setContentSize(box, box)
    await win.loadURL('data:text/html;base64,' + Buffer.from(page(box, size <= 16 ? smallSvg : svg)).toString('base64'))
    await new Promise((r) => setTimeout(r, 300))
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: box, height: box })
    cache.set(size, img.resize({ width: size, height: size, quality: 'best' }).toPNG())
  }

  // README banner: banner.html with the logo inlined, at 2x for sharp screens.
  // It uses a Google font, so wait for it rather than capturing the fallback.
  const bannerHtml = fs.readFileSync(path.join(__dirname, 'banner.html'), 'utf8').replace('{{LOGO}}', svg)
  win.setContentSize(2400, 720)
  await win.loadURL('data:text/html;base64,' + Buffer.from(bannerHtml).toString('base64'))
  win.webContents.setZoomFactor(2)
  const fontOk = await win.webContents.executeJavaScript(
    "document.fonts.ready.then(() => document.fonts.check('800 40px \"Bricolage Grotesque\"'))"
  )
  await new Promise((r) => setTimeout(r, 500))
  // capturePage returns device pixels, which depend on the screen's scaling
  // (150% gave 3600×1080), so pin the output size explicitly.
  const shot = await win.webContents.capturePage({ x: 0, y: 0, width: 2400, height: 720 })
  cache.set('banner', shot.resize({ width: 2400, height: 720, quality: 'best' }).toPNG())
  targets.push(['brand/png/banner.png', 'banner'])
  if (!fontOk) console.warn('  ! banner font did not load (offline?) — banner used a fallback font')

  for (const [rel, size] of targets) {
    const out = path.join(root, rel)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, cache.get(size))
    console.log(`  ${rel.padEnd(34)} ${size === 'banner' ? '2400×720' : `${size}×${size}`}`)
  }
  app.quit()
})
