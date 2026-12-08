import { readFileSync } from 'node:fs'

export const TYPES = ['wire', 'resistor', 'capacitor', 'inductor', 'lamp', 'led', 'diode', 'transistor', 'switch', 'battery', 'motor', 'speaker', 'sensor', 'ic', 'module', 'meter', 'other']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const near = (v, t = 0.15) => Math.abs(v - Math.round(v)) <= t

export function validatePart(p, fileId) {
  const e = []
  if (!UUID.test(p.uuid ?? '')) e.push('uuid must be a UUID v4')
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? '')) e.push('id must be a kebab-case slug')
  if (fileId && p.id !== fileId) e.push(`id "${p.id}" must equal file name "${fileId}"`)
  if (!p.name || typeof p.name !== 'string') e.push('name required')
  if (!TYPES.includes(p.type)) e.push(`type must be one of ${TYPES.join(', ')}`)
  if (!Array.isArray(p.values) || p.values.some((v) => typeof v !== 'string') || new Set(p.values).size !== p.values.length) e.push('values must be an array of unique strings')
  const s = p.size
  if (!s || !(s.w > 0) || !(s.h > 0)) e.push('size.w/size.h must be positive numbers')
  if (!Array.isArray(p.contacts) || p.contacts.length === 0) e.push('contacts must be a non-empty array')
  else {
    const [a] = p.contacts
    p.contacts.forEach((c, i) => {
      if (typeof c.x !== 'number' || typeof c.y !== 'number') e.push(`contacts[${i}] needs numeric x,y`)
      else {
        if (s && (c.x < 0 || c.y < 0 || c.x > s.w || c.y > s.h)) e.push(`contacts[${i}] is outside size`)
        if (i > 0 && (!near(c.x - a.x) || !near(c.y - a.y))) e.push(`contacts[${i}] is not a whole number of units from contacts[0]`)
      }
    })
  }
  if (!Array.isArray(p.labels) || p.labels.some((l) => typeof l.text !== 'string' || typeof l.x !== 'number' || typeof l.y !== 'number')) e.push('labels must be an array of {text,x,y}')
  if (typeof p.svg !== 'string' || !p.svg.startsWith('<svg')) e.push('svg must be an svg string')
  else {
    const m = p.svg.match(/viewBox="([^"]+)"/)
    if (!m) e.push('svg needs a viewBox')
    else if (s) {
      const [x, y, w, h] = m[1].trim().split(/\s+/).map(Number)
      if (x !== 0 || y !== 0 || Math.abs(w - s.w * 100) > 1 || Math.abs(h - s.h * 100) > 1) e.push(`viewBox must be "0 0 ${Math.round(s.w * 100)} ${Math.round(s.h * 100)}"`)
    }
    if (/<script|<image|<foreignObject|href=|onload=|onclick=/i.test(p.svg)) e.push('svg must not contain scripts, images, hrefs or event handlers')
    if (p.svg.length > 20000) e.push('svg is too large (>20 KB)')
  }
  const extra = Object.keys(p).filter((k) => !['uuid', 'id', 'name', 'type', 'values', 'size', 'contacts', 'labels', 'svg'].includes(k))
  if (extra.length) e.push(`unknown fields: ${extra.join(', ')}`)
  return e
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let bad = 0
  for (const f of process.argv.slice(2)) {
    let errors
    try {
      errors = validatePart(JSON.parse(readFileSync(f, 'utf8')), f.split('/').pop().replace(/\.json$/, ''))
    } catch (err) {
      errors = [String(err)]
    }
    if (errors.length) {
      bad++
      console.log(`FAIL ${f}\n  - ${errors.join('\n  - ')}`)
    } else console.log(`ok   ${f}`)
  }
  process.exit(bad ? 1 : 0)
}
