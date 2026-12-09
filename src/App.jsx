import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { parts, kits } from './lib/data.js'
import { ALL_KIT, COLS, ROWS, buildCatalog, byZ, contactCells, inBoard, limitErrors, reorder, serializeProject, usedCounts, validateProject, JUMPER_COLORS } from './lib/model.js'
import { BOARD_H, BOARD_W, cellAt, renderBoard } from './lib/render.js'
import { copyPng, download, svgToPng } from './lib/export.js'
import { LANGS, initialLang, setLang, t } from './lib/i18n.js'

const Thumb = ({ item }) => {
  if (item.kind === 'jumper') {
    return <span className="jthumb" style={{ background: JUMPER_COLORS[item.color][1] }}>{item.jumper.endsWith('L') ? 'L' : 'R'}</span>
  }
  return <span className="thumb" dangerouslySetInnerHTML={{ __html: parts.get(item.part).svg }} />
}

export default function App() {
  const [lang, setLangState] = useState(initialLang)
  setLang(lang)
  const [kitId, setKitId] = useState(ALL_KIT)
  const [placed, setPlaced] = useState([])
  const [history, setHistory] = useState([])
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const [drag, setDrag] = useState(null)
  const [msg, setMsg] = useState('')
  const boardRef = useRef(null)
  const nextId = useRef(1)

  const kit = kits.find((k) => k.uuid === kitId) ?? null
  const catalog = useMemo(() => buildCatalog(parts, kit), [kit, lang])
  const used = useMemo(() => usedCounts(placed), [placed])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? catalog.filter((i) => `${i.name} ${i.value}`.toLowerCase().includes(q)) : catalog
  }, [catalog, query])

  const commit = (next) => {
    setHistory((h) => [...h, placed])
    setPlaced(next)
  }
  const undo = () => {
    if (!history.length) return
    setPlaced(history[history.length - 1])
    setHistory(history.slice(0, -1))
    setSelected(null)
  }
  const remove = (id) => {
    commit(placed.filter((p) => p.id !== id))
    setSelected(null)
  }
  const rotateSel = (id) => commit(placed.map((p) => {
    if (p.id !== id || p.jumper) return p
    const next = { ...p, rotation: (p.rotation + 90) % 360 }
    const cells = contactCells(parts.get(p.part), next)
    next.col += Math.max(0, -Math.min(...cells.map((c) => c.col))) - Math.max(0, Math.max(...cells.map((c) => c.col)) - (COLS - 1))
    next.row += Math.max(0, -Math.min(...cells.map((c) => c.row))) - Math.max(0, Math.max(...cells.map((c) => c.row)) - (ROWS - 1))
    return inBoard(contactCells(parts.get(p.part), next)) ? next : p
  }))
  const order = useMemo(() => byZ(placed), [placed])
  const atFront = !selected || order[order.length - 1]?.id === selected
  const atBack = !selected || order[0]?.id === selected
  const restack = (where) => commit(reorder(placed, selected, where))

  const pointerCell = (e) => {
    const r = boardRef.current.getBoundingClientRect()
    return cellAt(((e.clientX - r.left) / r.width) * BOARD_W, ((e.clientY - r.top) / r.height) * BOARD_H)
  }
  const dragTarget = (d, e) => {
    const c = pointerCell(e)
    const p = { ...d.proto, col: c.col - d.dx, row: c.row - d.dy }
    return { ...p, ok: inBoard(contactCells(p.jumper ? null : parts.get(p.part), p)) }
  }
  const overBoard = (e) => {
    const r = boardRef.current.getBoundingClientRect()
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
  }

  useEffect(() => {
    if (!drag) return undefined
    const move = (e) => setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, target: overBoard(e) ? dragTarget(d, e) : null } : d))
    const up = (e) => {
      const t = dragTarget(drag, e)
      const over = overBoard(e)
      if (over && t.ok) {
        const { ok: _ok, ...p } = t
        if (drag.id) commit(placed.map((q) => (q.id === drag.id ? { ...q, col: p.col, row: p.row } : q)))
        else {
          const z = placed.reduce((m, q) => Math.max(m, q.z + 1), 0)
          const id = nextId.current++
          commit([...placed, { ...p, id, z }])
          setSelected(id)
        }
      } else if (drag.id && !over) remove(drag.id)
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  })

  useEffect(() => {
    const key = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (selected && e.key.toLowerCase() === 'r') rotateSel(selected)
      else if (selected && (e.key === 'Delete' || e.key === 'Backspace')) remove(selected)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const startNew = (item, e) => {
    if ((used.get(item.key) ?? 0) >= item.total) return
    e.preventDefault()
    const proto = item.kind === 'jumper'
      ? { jumper: item.jumper, rotation: 0 }
      : { part: item.part, value: item.value, rotation: 0 }
    setDrag({ proto, dx: 0, dy: 0, id: null, item, x: e.clientX, y: e.clientY, target: null })
  }

  const onBoardDown = (e) => {
    const g = e.target.closest('[data-id]')
    if (!g || !g.dataset.id) return setSelected(null)
    const id = Number(g.dataset.id)
    const p = placed.find((q) => q.id === id)
    e.preventDefault()
    setSelected(id)
    const c = pointerCell(e)
    const { id: _id, z: _z, ...proto } = p
    setDrag({ proto, dx: c.col - p.col, dy: c.row - p.row, id, x: e.clientX, y: e.clientY, target: null })
  }

  const switchKit = (id) => {
    const next = kits.find((k) => k.uuid === id) ?? null
    const errs = limitErrors(placed, buildCatalog(parts, next))
    if (errs.length) {
      setMsg(t('switchBlocked', { errors: errs.join('\n') }))
      return
    }
    setMsg('')
    setKitId(id)
  }

  const ghost = drag?.target ?? null
  const movingId = drag?.id
  const svg = useMemo(
    () => renderBoard(movingId ? placed.filter((p) => p.id !== movingId) : placed, parts, { selected, ghost }),
    [placed, selected, ghost, movingId],
  )

  const exportBlob = () => svgToPng(renderBoard(placed, parts, { forExport: true }), BOARD_W, BOARD_H)
  const run = async (fn) => {
    try {
      await fn()
      setMsg('')
    } catch (e) {
      setMsg(e.message)
    }
  }
  const importJson = (file) => run(async () => {
    const res = validateProject(JSON.parse(await file.text()), parts, kits)
    setHistory([])
    setSelected(null)
    nextId.current = res.placed.length + 1
    setKitId(res.kit ? res.kit.uuid : ALL_KIT)
    setPlaced(res.placed)
  })

  return (
    <div className="app">
      <aside className="side">
        <select value={kitId} onChange={(e) => switchKit(e.target.value)}>
          <option value={ALL_KIT}>{t('allKit')}</option>
          {kits.map((k) => <option key={k.uuid} value={k.uuid}>{k.name}</option>)}
        </select>
        <input placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="list">
          {shown.map((i) => {
            const left = i.total - (used.get(i.key) ?? 0)
            return (
              <div key={i.key} className={`item${left <= 0 ? ' off' : ''}`} onPointerDown={(e) => startNew(i, e)}>
                <Thumb item={i} />
                <span className="name">{i.name}{i.value ? ` ${i.value}` : ''}</span>
                <span className="left">{i.total === Infinity ? '∞' : `${t('left', { n: left })}`}</span>
              </div>
            )
          })}
        </div>
      </aside>
      <main className="main">
        <div className="bar">
          <button onClick={undo} disabled={!history.length}>{t('undo')}</button>
          <button onClick={() => rotateSel(selected)} disabled={!selected}>{t('rotate')}</button>
          <button onClick={() => restack('front')} disabled={atFront}>{t('toFront')}</button>
          <button onClick={() => restack('back')} disabled={atBack}>{t('toBack')}</button>
          <button onClick={() => remove(selected)} disabled={!selected}>{t('putBack')}</button>
          <span className="sp" />
          <select aria-label={t('language')} value={lang} onChange={(e) => { localStorage.setItem('lang', e.target.value); setLangState(e.target.value) }}>
            {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button onClick={() => run(() => copyPng(exportBlob()))}>{t('copyImage')}</button>
          <button onClick={() => run(async () => download(await exportBlob(), 'snap-board.png'))}>{t('downloadImage')}</button>
          <button onClick={() => download(new Blob([JSON.stringify(serializeProject(kit?.uuid, placed), null, 2)], { type: 'application/json' }), 'snap-project.json')}>{t('downloadJson')}</button>
          <label className="btn">{t('importJson')}<input type="file" accept="application/json,.json" hidden onChange={(e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = '' }} /></label>
        </div>
        {msg && <pre className="msg" onClick={() => setMsg('')}>{msg}</pre>}
        <div ref={boardRef} className="board" onPointerDown={onBoardDown} dangerouslySetInnerHTML={{ __html: svg }} />
      </main>
      {drag?.item && !drag.target && (
        <div className="float" style={{ left: drag.x, top: drag.y }}><Thumb item={drag.item} /></div>
      )}
    </div>
  )
}
