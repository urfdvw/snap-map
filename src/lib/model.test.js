import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { setLang } from './i18n.js'
import { ALL_KIT, buildCatalog, byZ, contactCells, limitErrors, reorder, serializeProject, validateProject } from './model.js'

const dir = new URL('../data/parts/', import.meta.url)
const parts = new Map(readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))).map((p) => [p.uuid, p]))
const byId = (id) => [...parts.values()].find((p) => p.id === id)
const R = byId('resistor')
const kit = {
  uuid: 'k1', parts: [{ part: R.uuid, values: ['1kohm', '1kohm', '100ohm'] }], jumpers: [{ color: 'red', count: 1 }],
}

describe('catalog', () => {
  it('splits values and counts duplicates', () => {
    const items = buildCatalog(parts, kit)
    expect(items.filter((i) => i.part === R.uuid).map((i) => [i.value, i.total])).toEqual([['1kohm', 2], ['100ohm', 1]])
    expect(items.filter((i) => i.kind === 'jumper').map((i) => i.name)).toEqual(['Red 1 L', 'Red 1 R'])
    setLang('zh')
    expect(buildCatalog(parts, kit).filter((i) => i.kind === 'jumper').map((i) => i.name)).toEqual(['红1左', '红1右'])
    setLang('en')
  })
  it('detects limit violations', () => {
    const p = { part: R.uuid, value: '100ohm', col: 0, row: 0, rotation: 0 }
    expect(limitErrors([p, { ...p, row: 1 }], buildCatalog(parts, kit))).toHaveLength(1)
  })
})

describe('geometry', () => {
  it('rotates contacts around the first contact', () => {
    const w = byId('wire-2')
    const [a, b] = contactCells(w, { part: w.uuid, col: 3, row: 3, rotation: 90 })
    expect(a).toEqual({ col: 3, row: 3 })
    expect(b.col).toBe(3)
    expect(b.row).not.toBe(3)
  })
})

describe('stacking', () => {
  const items = [{ id: 1, z: 0 }, { id: 2, z: 5 }, { id: 3, z: 2 }]
  it('brings an item to the front and renumbers z', () => {
    const next = reorder(items, 1, 'front')
    expect(byZ(next).map((p) => p.id)).toEqual([3, 2, 1])
    expect(next.map((p) => p.z)).toEqual([2, 1, 0])
  })
  it('sends an item to the back', () => {
    expect(byZ(reorder(items, 2, 'back')).map((p) => p.id)).toEqual([2, 1, 3])
  })
  it('ignores unknown ids', () => {
    expect(reorder(items, 9, 'front')).toBe(items)
  })
})

describe('project import', () => {
  const ok = { version: 1, kit: ALL_KIT, placed: [{ part: R.uuid, value: '1kohm', col: 1, row: 1, rotation: 0 }] }
  it('round-trips', () => {
    const res = validateProject(ok, parts, [])
    expect(serializeProject(null, res.placed).placed[0]).toMatchObject({ part: R.uuid, value: '1kohm', col: 1, row: 1 })
  })
  it('rejects unknown kit, part and over-limit projects', () => {
    expect(() => validateProject({ ...ok, kit: 'nope' }, parts, [])).toThrow('Kit uuid')
    expect(() => validateProject({ ...ok, placed: [{ ...ok.placed[0], part: 'x' }] }, parts, [])).toThrow('part uuid')
    const three = [0, 1, 2].map((row) => ({ ...ok.placed[0], row }))
    expect(() => validateProject({ ...ok, kit: 'k1', placed: three }, parts, [kit])).toThrow('Exceeds kit limits')
  })
})
