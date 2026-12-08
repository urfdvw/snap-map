import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export function loadParts(dir = join(root, 'src/data/parts')) {
  return new Map(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    const p = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    return [p.uuid, p]
  }))
}

export function validateKit(k, parts, fileId) {
  const e = []
  if (!UUID.test(k.uuid ?? '')) e.push('uuid must be a UUID v4')
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(k.id ?? '')) e.push('id must be a kebab-case slug')
  if (fileId && k.id !== fileId) e.push(`id "${k.id}" must equal file name "${fileId}"`)
  if (!k.name) e.push('name required')
  if (!/^https?:\/\//.test(k.source ?? '')) e.push('source must be the manual URL')
  if (!Array.isArray(k.parts) || !k.parts.length) e.push('parts must be a non-empty array')
  else {
    const seen = new Set()
    k.parts.forEach((it, i) => {
      const p = parts.get(it.part)
      if (!p) return e.push(`parts[${i}]: unknown part uuid ${it.part}`)
      if (seen.has(it.part)) e.push(`parts[${i}]: ${p.id} listed twice`)
      seen.add(it.part)
      if (p.values.length) {
        if (!Array.isArray(it.values) || !it.values.length) e.push(`parts[${i}] ${p.id}: needs a non-empty values array`)
        else it.values.forEach((v) => { if (!p.values.includes(v)) e.push(`parts[${i}] ${p.id}: value "${v}" is not in the part's values`) })
        if ('count' in it) e.push(`parts[${i}] ${p.id}: use values, not count`)
      } else if (!Number.isInteger(it.count) || it.count < 1 || 'values' in it) e.push(`parts[${i}] ${p.id}: needs integer count >= 1 and no values`)
    })
  }
  if (!Array.isArray(k.jumpers)) e.push('jumpers must be an array')
  else k.jumpers.forEach((j, i) => {
    if (!j.color || !Number.isInteger(j.count) || j.count < 1) e.push(`jumpers[${i}] needs color and integer count >= 1`)
  })
  const extra = Object.keys(k).filter((x) => !['uuid', 'id', 'name', 'source', 'parts', 'jumpers'].includes(x))
  if (extra.length) e.push(`unknown fields: ${extra.join(', ')}`)
  return e
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = join(root, 'src/data/kits')
  const parts = loadParts()
  let bad = 0
  const uuids = new Set()
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const k = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    const errs = validateKit(k, parts, f.replace(/\.json$/, ''))
    if (uuids.has(k.uuid)) errs.push('duplicate kit uuid')
    uuids.add(k.uuid)
    console.log(errs.length ? `FAIL ${f}\n  - ${errs.join('\n  - ')}` : `ok   ${f}`)
    bad += errs.length ? 1 : 0
  }
  process.exit(bad ? 1 : 0)
}
