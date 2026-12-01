const TARGET_URL = process.env.PROD_PARITY_URL || 'https://floreria-paola-taste-lab.vercel.app'
const TIMEOUT_MS = 15000

async function fetchWithTimeout(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'user-agent': 'floreria-paola-taste-lab-parity-check/1.0' },
    })
  } finally {
    clearTimeout(timer)
  }
}

function extractAssets(html) {
  const js = []
  const css = []
  const scriptRegex = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi
  const styleRegex = /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\brel=["']stylesheet["'][^>]*>/gi

  let match
  while ((match = scriptRegex.exec(html)) !== null) {
    js.push(match[1])
  }
  while ((match = styleRegex.exec(html)) !== null) {
    const href = match[1] || match[2]
    if (href) css.push(href)
  }

  return { js, css }
}

async function main() {
  const checkedAt = new Date().toISOString()
  const base = new URL(TARGET_URL)

  const rootRes = await fetchWithTimeout(base.toString())
  const html = await rootRes.text()
  const contentType = rootRes.headers.get('content-type') || ''

  const rootOk =
    rootRes.status === 200 &&
    contentType.includes('text/html') &&
    html.includes('<div id="root"></div>') &&
    html.includes('Florería Paola AR')

  const { js, css } = extractAssets(html)
  const assetRefs = [
    ...js.map((ref) => ({ type: 'js', ref })),
    ...css.map((ref) => ({ type: 'css', ref })),
  ]

  const assets = []
  for (const item of assetRefs) {
    const assetUrl = new URL(item.ref, base).toString()
    const res = await fetchWithTimeout(assetUrl)
    const body = await res.text()
    assets.push({
      type: item.type,
      url: assetUrl,
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      bytes: Buffer.byteLength(body, 'utf8'),
      ok: res.status === 200 && body.length > 0,
    })
  }

  const allAssetsOk = js.length > 0 && css.length > 0 && assets.every((a) => a.ok)
  const passed = rootOk && allAssetsOk

  const summary = {
    status: passed ? 'PASS' : 'FAIL',
    url: base.toString(),
    checkedAt,
    root: {
      status: rootRes.status,
      contentType,
      bytes: Buffer.byteLength(html, 'utf8'),
      hasRootMount: html.includes('<div id="root"></div>'),
      hasBrandTitle: html.includes('Florería Paola AR'),
    },
    assets,
  }

  console.log(JSON.stringify(summary, null, 2))
  if (!passed) {
    process.exitCode = 1
  }
}

main().catch((err) => {
  console.error(
    JSON.stringify(
      {
        status: 'FAIL',
        url: TARGET_URL,
        error: err instanceof Error ? err.message : String(err),
      },
      null,
      2,
    ),
  )
  process.exitCode = 1
})
