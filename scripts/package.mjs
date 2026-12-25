// Package the built extension (dist/) into a ZIP for the Chrome Web Store.
//
// The store wants manifest.json at the root of the ZIP, and it assigns the
// item's public key and extension ID on the first upload. The unpacked build
// keeps the "key" from public/manifest.json so its ID stays stable during
// development; the manifest inside this ZIP drops that field. The ZIP writer
// below uses only Node built-ins, so the script runs on any machine with Node.
//
// Usage: bun run build && bun run package
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const outputDir = join(root, 'release')

function fail(message) {
  console.error(`package: ${message}`)
  process.exit(1)
}

// ---- Check the build -------------------------------------------------------

if (!existsSync(join(dist, 'manifest.json'))) {
  fail('dist/ does not contain a built extension. Run `bun run build` first.')
}

let pkg
try {
  pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
} catch (error) {
  fail(`cannot read package.json: ${error instanceof Error ? error.message : String(error)}`)
}
if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) fail('package.json must contain a JSON object.')

let manifest
try {
  manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
} catch (error) {
  fail(`dist/manifest.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
}
if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
  fail('dist/manifest.json must contain a JSON object.')
}

if (manifest.manifest_version !== 3) fail('dist/manifest.json must be Manifest V3.')

/** Chrome accepts 1 to 4 dot-separated integers, each 0 to 65535. */
function isChromeVersion(value) {
  if (typeof value !== 'string' || !/^\d+(?:\.\d+){0,3}$/.test(value)) return false
  return value.split('.').every((part) => Number(part) <= 65535)
}

if (!isChromeVersion(manifest.version)) {
  fail(`manifest version "${manifest.version}" is not valid; use 1 to 4 dot-separated numbers (0-65535), like 0.2.0.`)
}
if (!isChromeVersion(pkg.version)) {
  fail(`package.json version "${pkg.version}" is not valid; use 1 to 4 dot-separated numbers (0-65535), like 0.2.0.`)
}
if (manifest.version !== pkg.version) {
  fail(
    `version mismatch: manifest.json has ${manifest.version} but package.json has ${pkg.version}. ` +
      'Set both to the same version, then run `bun run build` again.',
  )
}
if (typeof manifest.name !== 'string' || !manifest.name.trim()) fail('dist/manifest.json has no name.')
if (manifest.name.length > 75) {
  fail(`manifest name is ${manifest.name.length} characters; the Chrome Web Store limit is 75.`)
}
if (typeof manifest.description !== 'string' || !manifest.description.trim()) {
  fail('dist/manifest.json has no description.')
}
if (manifest.description.length > 132) {
  fail(`manifest description is ${manifest.description.length} characters; the Chrome Web Store limit is 132.`)
}
if (!manifest.icons || typeof manifest.icons['128'] !== 'string') {
  fail('dist/manifest.json must list icons["128"]; the Chrome Web Store needs a 128x128 store icon.')
}

/** True when a manifest path points to a real file inside dist/. */
function existsInDist(path) {
  if (typeof path !== 'string' || !path.trim()) return false
  const full = resolve(dist, path)
  if (full !== dist && !full.startsWith(dist + sep)) return false
  return existsSync(full) && statSync(full).isFile()
}

const referenced = new Set(['manifest.json'])
const addRefs = (values) => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) referenced.add(value)
  }
}
addRefs([manifest.background?.service_worker, manifest.side_panel?.default_path])
addRefs(Object.values(manifest.chrome_url_overrides ?? {}))
addRefs(Object.values(manifest.icons ?? {}))
addRefs(Object.values(manifest.action?.default_icon ?? {}))

const missing = [...referenced].filter((path) => !existsInDist(path))
if (missing.length > 0) {
  fail(`dist/ is missing files the manifest references: ${missing.join(', ')}. Run \`bun run build\` again.`)
}

// The store icon inside the ZIP must be a 128x128 PNG.
const icon128 = readFileSync(join(dist, manifest.icons['128']))
const isPng =
  icon128.length >= 24 &&
  icon128.readUInt32BE(0) === 0x89504e47 &&
  icon128.readUInt32BE(4) === 0x0d0a1a0a
if (!isPng) fail(`${manifest.icons['128']} must be a PNG image for the Chrome Web Store.`)
const iconWidth = icon128.readUInt32BE(16)
const iconHeight = icon128.readUInt32BE(20)
if (iconWidth !== 128 || iconHeight !== 128) {
  fail(`${manifest.icons['128']} is ${iconWidth}x${iconHeight}; the store icon must be 128x128.`)
}

function listFiles(dir) {
  const files = []
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      files.push(...listFiles(full))
    } else if (stat.isFile()) {
      files.push({ name: relative(dist, full).split(sep).join('/'), full, mtime: stat.mtime })
    } else {
      fail(`dist/${relative(dist, full)} is not a regular file.`)
    }
  }
  return files
}

const files = listFiles(dist)
const unwanted = files.filter(
  (file) => file.name.split('/').some((part) => part.startsWith('.')) || file.name.endsWith('.map'),
)
if (unwanted.length > 0) {
  fail(
    `dist/ contains ${unwanted.map((file) => file.name).join(', ')}. ` +
      'Source maps and hidden files must not go to the store. Run `bun run build` again to clean dist/.',
  )
}

// ---- Build the store manifest ---------------------------------------------

const hadKey = Object.prototype.hasOwnProperty.call(manifest, 'key')
const storeManifest = { ...manifest }
delete storeManifest.key
const manifestBytes = Buffer.from(`${JSON.stringify(storeManifest, null, 2)}\n`, 'utf8')

// ---- ZIP writer ------------------------------------------------------------

const ZIP_FLAGS = 0x0800 // file names are UTF-8
const DEFLATED = 8

const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}

function crc32(data) {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function dosDateTime(date) {
  const d = Number.isNaN(date.getTime()) ? new Date() : date
  const year = Math.min(2107, Math.max(1980, d.getFullYear()))
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)
  const day = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  return { time, day }
}

function buildZip(entries) {
  if (entries.length > 0xfffe) fail('too many files for a ZIP without ZIP64.')
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const deflated = deflateRawSync(entry.data, { level: 9 })
    const crc = crc32(entry.data)
    const { time, day } = dosDateTime(entry.mtime)
    if (entry.data.length > 0xffffffff || deflated.length > 0xffffffff) {
      fail(`${entry.name} is too large for a ZIP file.`)
    }

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0) // local file header
    local.writeUInt16LE(20, 4) // version needed to extract: 2.0
    local.writeUInt16LE(ZIP_FLAGS, 6)
    local.writeUInt16LE(DEFLATED, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(day, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(deflated.length, 18)
    local.writeUInt32LE(entry.data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28) // extra field length

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0) // central directory header
    central.writeUInt16LE((3 << 8) | 20, 4) // made by: Unix, ZIP 2.0
    central.writeUInt16LE(20, 6) // version needed to extract
    central.writeUInt16LE(ZIP_FLAGS, 8)
    central.writeUInt16LE(DEFLATED, 10)
    central.writeUInt16LE(time, 12)
    central.writeUInt16LE(day, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(deflated.length, 20)
    central.writeUInt32LE(entry.data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30) // extra field length
    central.writeUInt16LE(0, 32) // comment length
    central.writeUInt16LE(0, 34) // disk number start
    central.writeUInt16LE(0, 36) // internal attributes
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38) // Unix file mode rw-r--r--
    central.writeUInt32LE(offset, 42) // offset of local header

    localParts.push(local, name, deflated)
    centralParts.push(central, name)
    offset += local.length + name.length + deflated.length
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0)
  if (offset > 0xffffffff || centralSize > 0xffffffff) {
    fail('the package is too large for a ZIP file without ZIP64.')
  }

  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0) // end of central directory
  end.writeUInt16LE(0, 4) // this disk
  end.writeUInt16LE(0, 6) // disk with the central directory
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20) // comment length

  return Buffer.concat([...localParts, ...centralParts, end])
}

// ---- Write the ZIP ---------------------------------------------------------

const manifestStat = statSync(join(dist, 'manifest.json'))
const entries = [
  { name: 'manifest.json', data: manifestBytes, mtime: manifestStat.mtime },
  ...files
    .filter((file) => file.name !== 'manifest.json')
    .map((file) => ({ name: file.name, data: readFileSync(file.full), mtime: file.mtime })),
]

const zip = buildZip(entries)
mkdirSync(outputDir, { recursive: true })
const outName = `justanempire-${manifest.version}.zip`
const outFile = join(outputDir, outName)
writeFileSync(outFile, zip)

const megabytes = (zip.length / (1024 * 1024)).toFixed(2)
console.log(`package: wrote release/${outName} (${megabytes} MB, ${entries.length} files)`)
console.log(
  'package: manifest.json is at the ZIP root' +
    (hadKey ? '; removed the development "key" field (the Chrome Web Store assigns the item ID on first upload).' : '.'),
)
