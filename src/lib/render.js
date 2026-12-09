import { COLS, ROWS, JUMPER_COLORS, byZ, contactCells } from './model.js'

export const CELL = 60
export const M = 30
export const BOARD_W = M * 2 + COLS * CELL
export const BOARD_H = M * 2 + ROWS * CELL

export const cellCenter = (col, row) => [M + (col + 0.5) * CELL, M + (row + 0.5) * CELL]

// Pointer position (svg units) to the grid cell it falls in.
export const cellAt = (x, y) => ({ col: Math.floor((x - M) / CELL), row: Math.floor((y - M) / CELL) })

function nestedSvg(part) {
  const w = part.size.w * CELL
  const h = part.size.h * CELL
  return part.svg.replace(/^<svg[^>]*>/, (tag) => `<svg x="0" y="0" width="${w}" height="${h}" ${tag.match(/viewBox="[^"]*"/)[0]} overflow="visible">`)
}

function itemGroup(p, part, extra = '') {
  const [ax, ay] = cellCenter(p.col, p.row)
  if (p.jumper) {
    const [color, , side] = p.jumper.split('-')
    const fill = JUMPER_COLORS[color][1]
    const text = color === 'white' || color === 'yellow' ? '#000' : '#fff'
    return `<g data-id="${p.id ?? ''}" transform="translate(${ax} ${ay})" ${extra}><circle r="22" fill="${fill}" stroke="#000" stroke-width="2"/><text y="6" text-anchor="middle" font-size="18" font-weight="bold" fill="${text}">${side}</text></g>`
  }
  const c0 = part.contacts[0]
  const ox = c0.x * CELL
  const oy = c0.y * CELL
  const badge = p.value
    ? `<g transform="rotate(${-p.rotation} ${ox} ${oy})"><rect x="${ox - 26}" y="${oy + 6}" width="52" height="16" rx="4" fill="#fff" fill-opacity="0.85" stroke="#333"/><text x="${ox}" y="${oy + 18}" text-anchor="middle" font-size="11" fill="#000">${p.value}</text></g>`
    : ''
  return `<g data-id="${p.id ?? ''}" transform="translate(${ax - ox} ${ay - oy}) rotate(${p.rotation} ${ox} ${oy})" ${extra}>${nestedSvg(part)}${badge}</g>`
}

function grid() {
  let s = `<rect width="${BOARD_W}" height="${BOARD_H}" fill="#fff"/><rect x="${M}" y="${M}" width="${COLS * CELL}" height="${ROWS * CELL}" rx="14" fill="#E9EEF6" stroke="#C9D3E3"/>`
  for (let c = 0; c < COLS; c++) { const [x] = cellCenter(c, 0); s += `<line x1="${x}" y1="${M}" x2="${x}" y2="${M + ROWS * CELL}" stroke="#D6DEEB"/>` }
  for (let r = 0; r < ROWS; r++) { const [, y] = cellCenter(0, r); s += `<line x1="${M}" y1="${y}" x2="${M + COLS * CELL}" y2="${y}" stroke="#D6DEEB"/>` }
  for (let c = 0; c < COLS; c++) s += `<text x="${M + (c + 0.5) * CELL}" y="${M - 8}" text-anchor="middle" font-size="14" font-weight="600" fill="#5B6B85">${c + 1}</text>`
  for (let r = 0; r < ROWS; r++) {
    s += `<text x="${M - 12}" y="${M + (r + 0.5) * CELL + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="#5B6B85">${String.fromCharCode(65 + r)}</text>`
    for (let c = 0; c < COLS; c++) {
      const [x, y] = cellCenter(c, r)
      s += `<circle cx="${x}" cy="${y}" r="5" fill="#AAB7CB"/>`
    }
  }
  return s
}

function arcs(placed) {
  const ends = new Map()
  for (const p of placed) {
    if (!p.jumper) continue
    const [color, n, side] = p.jumper.split('-')
    const k = `${color}-${n}`
    ends.set(k, { ...(ends.get(k) ?? { color }), [side]: p })
  }
  let s = ''
  for (const e of ends.values()) {
    if (!e.L || !e.R) continue
    const [x1, y1] = cellCenter(e.L.col, e.L.row)
    const [x2, y2] = cellCenter(e.R.col, e.R.row)
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2
    const d = Math.hypot(x2 - x1, y2 - y1) || 1
    const bend = Math.min(80, d * 0.3)
    const cx = mx + (-(y2 - y1) / d) * bend
    const cy = my + ((x2 - x1) / d) * bend
    s += `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${JUMPER_COLORS[e.color][1]}" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`
  }
  return s
}

// Whole board as a standalone svg string (used for display and for image export).
export function renderBoard(placed, parts, { selected = null, ghost = null, forExport = false } = {}) {
  const body = byZ(placed).map((p) => {
    const sel = p.id === selected && !forExport ? 'class="sel"' : ''
    return itemGroup(p, parts.get(p.part), sel)
  }).join('')
  const ghostSvg = ghost ? itemGroup({ ...ghost, id: '' }, parts.get(ghost.part), `opacity="${ghost.ok ? 0.5 : 0.25}" style="filter:grayscale(1);pointer-events:none"`) : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD_W} ${BOARD_H}" width="${BOARD_W}" height="${BOARD_H}" font-family="Lexend, system-ui, sans-serif">${grid()}${body}${arcs(placed)}${ghostSvg}</svg>`
}

export { contactCells }
