// Clean the extension bundle and verify the files Chrome needs are present.
// Vite writes the bundle to dist/; public/ files (manifest, service worker,
// icons, Pip art) are copied there as-is.
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist', import.meta.url))

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

if (!existsSync(dist)) {
  console.error('postbuild: dist/ was not created by Vite. Run `vite build` first.')
  process.exit(1)
}

clean(dist)

const required = ['manifest.json', 'background.js', 'index.html', 'newtab.html', 'icons/icon128.png']
const missing = required.filter((name) => !existsSync(join(dist, name)))

if (missing.length > 0) {
  console.error(`postbuild: extension bundle is missing required files: ${missing.join(', ')}`)
  process.exit(1)
}

// Fail early if the manifest copied into dist/ is not valid JSON.
try {
  const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
  if (manifest.manifest_version !== 3) {
    throw new Error('manifest_version must be 3')
  }
} catch (error) {
  console.error(`postbuild: dist/manifest.json is not valid: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}

console.log('postbuild: extension bundle ready in dist/')
