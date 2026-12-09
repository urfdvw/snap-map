import { t } from './i18n.js'

export const COLS = 10
export const ROWS = 7
export const ALL_KIT = 'all'
export const ALL_JUMPERS_PER_COLOR = 2

export const JUMPER_COLORS = {
  green: ['绿', '#2eaa3c'], orange: ['橙', '#f28c1e'], purple: ['紫', '#8a3fb5'],
  yellow: ['黄', '#f2c800'], white: ['白', '#ffffff'], gray: ['灰', '#8c8c8c'],
  red: ['红', '#e02424'], black: ['黑', '#222222'], blue: ['蓝', '#1f4fe0'],
}

export const partKey = (part, value = '') => `${part}|${value}`
export const jumperKey = (jumper) => `jumper:${jumper}`
export const itemKey = (p) => (p.jumper ? jumperKey(p.jumper) : partKey(p.part, p.value ?? ''))

function jumperItems(color, count) {
  const out = []
  for (let i = 1; i <= count; i++) {
    for (const side of ['L', 'R']) {
      const jumper = `${color}-${i}-${side}`
      out.push({ key: jumperKey(jumper), kind: 'jumper', jumper, color, name: t('jumperName', { color: t(`color_${color}`), n: i, side: t(`side_${side}`) }), value: '', total: 1 })
    }
  }
  return out
}

// Build the sidebar catalog for a kit; kit === null means "all" (unlimited parts).
export function buildCatalog(parts, kit) {
  const items = []
  if (!kit) {
    for (const p of parts.values()) {
      if (p.values.length) for (const v of p.values) items.push({ key: partKey(p.uuid, v), kind: 'part', part: p.uuid, value: v, name: p.name, total: Infinity })
      else items.push({ key: partKey(p.uuid), kind: 'part', part: p.uuid, value: '', name: p.name, total: Infinity })
    }
    for (const color of Object.keys(JUMPER_COLORS)) items.push(...jumperItems(color, ALL_JUMPERS_PER_COLOR))
    return items
  }
  for (const it of kit.parts) {
    const p = parts.get(it.part)
    if (!p) continue
    if (it.values) {
      const counts = new Map()
      for (const v of it.values) counts.set(v, (counts.get(v) ?? 0) + 1)
      for (const [v, n] of counts) items.push({ key: partKey(p.uuid, v), kind: 'part', part: p.uuid, value: v, name: p.name, total: n })
    } else items.push({ key: partKey(p.uuid), kind: 'part', part: p.uuid, value: '', name: p.name, total: it.count })
  }
  for (const j of kit.jumpers) items.push(...jumperItems(j.color, j.count))
  return items
}

export function usedCounts(placed) {
  const m = new Map()
  for (const p of placed) m.set(itemKey(p), (m.get(itemKey(p)) ?? 0) + 1)
  return m
}

// Items on the board that the kit cannot supply, as readable messages.
export function limitErrors(placed, catalog) {
  const totals = new Map(catalog.map((i) => [i.key, i]))
  const errs = []
  for (const [key, n] of usedCounts(placed)) {
    const it = totals.get(key)
    if (!it) errs.push(t('limitNotInKit', { key }))
    else if (n > it.total) errs.push(t('limitOver', { name: `${it.name}${it.value ? ` ${it.value}` : ''}`, n, total: it.total }))
  }
  return errs
}

export function rotate(dx, dy, rotation) {
  switch (((rotation % 360) + 360) % 360) {
    case 90: return [-dy, dx]
    case 180: return [-dx, -dy]
    case 270: return [dy, -dx]
    default: return [dx, dy]
  }
}

// Grid cells occupied by an item's contacts; the anchor is the first contact.
export function contactCells(part, placed) {
  if (placed.jumper) return [{ col: placed.col, row: placed.row }]
  const [c0, ...rest] = part.contacts
  return [{ col: placed.col, row: placed.row }, ...rest.map((c) => {
    const [dx, dy] = rotate(Math.round(c.x - c0.x), Math.round(c.y - c0.y), placed.rotation)
    return { col: placed.col + dx, row: placed.row + dy }
  })]
}

export const inBoard = (cells) => cells.every((c) => c.col >= 0 && c.col < COLS && c.row >= 0 && c.row < ROWS)

// Drawing order, bottom to top; ties keep array order, as in renderBoard.
export const byZ = (placed) => [...placed].sort((a, b) => a.z - b.z)

// Move one item to the top ('front') or bottom ('back') and renumber every z as 0..n-1.
export function reorder(placed, id, where) {
  const ordered = byZ(placed)
  const item = ordered.find((p) => p.id === id)
  if (!item) return placed
  const rest = ordered.filter((p) => p !== item)
  const next = where === 'front' ? [...rest, item] : [item, ...rest]
  const z = new Map(next.map((p, i) => [p, i]))
  return placed.map((p) => (p.z === z.get(p) ? p : { ...p, z: z.get(p) }))
}

const ROTATIONS = [0, 90, 180, 270]

export function validateProject(data, parts, kits) {
  if (!data || typeof data !== 'object') throw new Error(t('errNotProject'))
  if (data.version !== 1) throw new Error(t('errVersion', { v: data.version }))
  let kit = null
  if (data.kit !== ALL_KIT) {
    kit = kits.find((k) => k.uuid === data.kit)
    if (!kit) throw new Error(t('errKit', { v: data.kit }))
  }
  if (!Array.isArray(data.placed)) throw new Error(t('errPlaced'))
  const catalog = buildCatalog(parts, kit)
  const jumpers = new Set(catalog.filter((i) => i.kind === 'jumper').map((i) => i.jumper))
  data.placed.forEach((p, i) => {
    const at = `placed[${i}]`
    if (!ROTATIONS.includes(p.rotation)) throw new Error(t('errRotation', { at }))
    if (!Number.isInteger(p.col) || !Number.isInteger(p.row)) throw new Error(t('errCell', { at }))
    if (p.jumper !== undefined) {
      if (!jumpers.has(p.jumper)) throw new Error(t('errJumper', { at, v: p.jumper }))
    } else {
      const part = parts.get(p.part)
      if (!part) throw new Error(t('errPart', { at, v: p.part }))
      if (part.values.length ? !part.values.includes(p.value) : p.value) throw new Error(t('errValue', { at, v: p.value, p: part.id }))
    }
    const cells = contactCells(p.jumper ? null : parts.get(p.part), p)
    if (!inBoard(cells)) throw new Error(t('errBounds', { at }))
  })
  const errs = limitErrors(data.placed, catalog)
  if (errs.length) throw new Error(t('errLimit', { errors: errs.join('\n') }))
  return { kit, placed: data.placed.map((p, i) => ({ ...p, id: i + 1, z: p.z ?? i })) }
}

export function serializeProject(kitUuid, placed) {
  return {
    version: 1,
    kit: kitUuid ?? ALL_KIT,
    placed: placed.map(({ part, value, jumper, col, row, rotation, z }) => (jumper
      ? { jumper, col, row, rotation, z }
      : { part, value, col, row, rotation, z })),
  }
}
