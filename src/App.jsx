import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { parts, kits } from './lib/data.js'
import { ALL_KIT, COLS, ROWS, buildCatalog, byZ, contactCells, inBoard, limitErrors, reorder, serializeProject, usedCounts, validateProject, JUMPER_COLORS } from './lib/model.js'
import { BOARD_H, BOARD_W, cellAt, renderBoard } from './lib/render.js'
import { copyPng, download, svgToPng } from './lib/export.js'
import { LANGS, initialLang, setLang, t } from './lib/i18n.js'

const REPO_URL = 'https://github.com/urfdvw/snap-map'

// Sidebar sections, in display order; jumpers always come last.
const GROUPS = ['wire', 'battery', 'switch', 'light', 'resistor', 'capacitor', 'inductor', 'semiconductor', 'sensor', 'speaker', 'motor', 'meter', 'module', 'other']
const GROUP_COLORS = {
  wire: '#2459D6', battery: '#C2410C', switch: '#15803D', light: '#B45309', resistor: '#7C3AED',
  capacitor: '#0E7490', inductor: '#9D174D', semiconductor: '#4338CA', sensor: '#0F766E', speaker: '#BE123C',
  motor: '#A16207', meter: '#475569', module: '#1D4ED8', other: '#64748B', jumper: '#1B2333',
}

const ICONS = {
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  rotate: <><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></>,
  front: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M4 16V6a2 2 0 0 1 2-2h10" /></>,
  back: <><rect x="4" y="4" width="12" height="12" rx="2" /><path d="M20 8v10a2 2 0 0 1-2 2H8" /></>,
  bin: <><path d="M3 7h18" /><path d="M5 7l1.5 12a2 2 0 0 0 2 1.8h7a2 2 0 0 0 2-1.8L19 7" /><path d="M9 3h6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>,
  download: <><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></>,
  save: <><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M7 3v5h8V3" /><rect x="7" y="13" width="10" height="6" rx="1" /></>,
  open: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  bulb: <><path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>,
  box: <><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
}

const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
)

const GitHubIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" /></svg>
)

const Logo = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
    <rect width="40" height="40" rx="11" fill="#2459D6" />
    <path d="M11 27 Q20 9 29 27" fill="none" stroke="#FFC93C" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="11" cy="27" r="5" fill="#fff" /><circle cx="11" cy="27" r="2" fill="#2459D6" />
    <circle cx="29" cy="27" r="5" fill="#fff" /><circle cx="29" cy="27" r="2" fill="#2459D6" />
  </svg>
)

const Thumb = ({ item }) => {
  if (item.kind === 'jumper') {
    return <span className="thumb"><span className="jthumb" style={{ background: JUMPER_COLORS[item.color][1] }}>{item.jumper.endsWith('L') ? t('side_L') : t('side_R')}</span></span>
  }
  return <span className="thumb" dangerouslySetInnerHTML={{ __html: parts.get(item.part).svg }} />
}

const jumperLabel = (jumper) => {
  const [color, n, side] = jumper.split('-')
  return t('jumperName', { color: t(`color_${color}`), n, side: t(`side_${side}`) })
}

const fileBase = (name, fallback) => name.trim().replace(/[\\/:*?"<>|]+/g, '-') || fallback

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
  const [projectName, setProjectName] = useState('')
  const boardRef = useRef(null)
  const nextId = useRef(1)

  const kit = kits.find((k) => k.uuid === kitId) ?? null
  const catalog = useMemo(() => buildCatalog(parts, kit), [kit, lang])
  const used = useMemo(() => usedCounts(placed), [placed])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? catalog.filter((i) => `${i.name} ${i.value}`.toLowerCase().includes(q)) : catalog
  }, [catalog, query])
  const groups = useMemo(() => {
    const by = new Map()
    for (const i of shown) {
      const type = i.kind === 'jumper' ? 'jumper' : parts.get(i.part).type
      const g = i.kind === 'jumper' || GROUPS.includes(type) ? type : 'other'
      if (!by.has(g)) by.set(g, [])
      by.get(g).push(i)
    }
    return [...GROUPS, 'jumper'].filter((g) => by.has(g)).map((g) => ({ id: g, items: by.get(g) }))
  }, [shown])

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

  const changeLang = (l) => {
    try { localStorage.setItem('lang', l) } catch { /* storage unavailable */ }
    setLangState(l)
  }

  const ghost = drag?.target ?? null
  const movingId = drag?.id
  const svg = useMemo(
    () => renderBoard(movingId ? placed.filter((p) => p.id !== movingId) : placed, parts, { selected, ghost }),
    [placed, selected, ghost, movingId],
  )

  const sel = placed.find((p) => p.id === selected)
  const selName = sel && (sel.jumper ? jumperLabel(sel.jumper) : `${parts.get(sel.part).name}${sel.value ? ` · ${sel.value}` : ''}`)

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
    setProjectName(file.name.replace(/\.json$/i, ''))
  })

  const subline = (i) => {
    if (i.kind === 'jumper') return t('jumperHint')
    if (i.value) return i.value
    return i.total === Infinity ? t('unlimited') : t('inKit', { n: i.total })
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><Logo /><span className="brand-name">Snap Map</span></div>
        <div className="divider" />
        <label className="project">
          <span className="project-label">{t('project')}</span>
          <input value={projectName} placeholder={t('untitled')} onChange={(e) => setProjectName(e.target.value)} />
        </label>
        <span className="sp" />
        <div className="seg" role="group" aria-label={t('language')}>
          {Object.entries(LANGS).map(([k, v]) => (
            <button key={k} type="button" aria-pressed={lang === k} className={lang === k ? 'on' : ''} onClick={() => changeLang(k)}>{v}</button>
          ))}
        </div>
        <div className="actions">
          <label className="btn">
            <Icon name="open" />{t('importJson')}
            <input type="file" accept="application/json,.json" hidden onChange={(e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = '' }} />
          </label>
          <button className="btn" onClick={() => download(new Blob([JSON.stringify(serializeProject(kit?.uuid, placed), null, 2)], { type: 'application/json' }), `${fileBase(projectName, 'snap-project')}.json`)}>
            <Icon name="save" />{t('downloadJson')}
          </button>
          <button className="btn" onClick={() => run(() => copyPng(exportBlob()))}><Icon name="copy" />{t('copyImage')}</button>
          <button className="btn primary" onClick={() => run(async () => download(await exportBlob(), `${fileBase(projectName, 'snap-board')}.png`))}>
            <Icon name="download" />{t('downloadImage')}
          </button>
          <a className="btn icon" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label={t('github')} title={t('github')}><GitHubIcon /></a>
        </div>
      </header>

      <div className="body">
        <aside className="side" aria-label={t('partsBin')}>
          <div className="side-head"><span className="accent"><Icon name="box" size={22} /></span><h2>{t('partsBin')}</h2></div>
          <div className="field">
            <label htmlFor="kit">{t('kit')}</label>
            <div className="select">
              <select id="kit" value={kitId} onChange={(e) => switchKit(e.target.value)}>
                <option value={ALL_KIT}>{t('allKit')}</option>
                {kits.map((k) => <option key={k.uuid} value={k.uuid}>{k.name}</option>)}
              </select>
              <span className="chev"><Icon name="chevron" /></span>
            </div>
          </div>
          <div className="search">
            <span className="search-icon"><Icon name="search" /></span>
            <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="list">
            {groups.map((g) => (
              <section key={g.id} className="group">
                <div className="group-head">
                  <span className="swatch" style={{ background: GROUP_COLORS[g.id] }} />
                  <h3>{t(`group_${g.id}`)}</h3>
                  <span className="group-count">{g.items.length}</span>
                </div>
                {g.items.map((i) => {
                  const left = i.total - (used.get(i.key) ?? 0)
                  return (
                    <div key={i.key} className={`item${left <= 0 ? ' off' : ''}`} onPointerDown={(e) => startNew(i, e)}>
                      <Thumb item={i} />
                      <span className="item-text">
                        <span className="name">{i.name}</span>
                        <span className="sub">{subline(i)}</span>
                      </span>
                      {i.total === Infinity
                        ? <span className="pill">∞</span>
                        : left <= 0
                          ? <span className="pill done">{t('onBoard')}</span>
                          : <span className="pill">{t('left', { n: left })}</span>}
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
        </aside>

        <main className="main">
          <div className="toolbar" role="toolbar" aria-label="Board tools">
            <button className="btn" onClick={undo} disabled={!history.length}><Icon name="undo" />{t('undo')}</button>
            <div className="vrule" />
            <button className="btn" onClick={() => rotateSel(selected)} disabled={!selected}><Icon name="rotate" />{t('rotate')} <kbd>R</kbd></button>
            <button className="btn" onClick={() => restack('front')} disabled={atFront}><Icon name="front" />{t('toFront')}</button>
            <button className="btn" onClick={() => restack('back')} disabled={atBack}><Icon name="back" />{t('toBack')}</button>
            <button className="btn" onClick={() => remove(selected)} disabled={!selected}><Icon name="bin" />{t('putBack')}</button>
            <span className="sp" />
            <span className={`chip${sel ? '' : ' empty'}`}><span className="dot" />{sel ? t('selected', { name: selName }) : t('noneSelected')}</span>
          </div>
          {msg && <pre className="msg" onClick={() => setMsg('')}>{msg}</pre>}
          <div className="board-card">
            <div ref={boardRef} className="board" role="application" aria-label={t('boardLabel')} onPointerDown={onBoardDown} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <div className="tips">
            <span className="tip-label"><Icon name="bulb" />{t('tip')}</span>
            <span>{t('tipDrag')}</span>
            <span className="key"><kbd>R</kbd> {t('keyRotate')}</span>
            <span className="key"><kbd>Delete</kbd> {t('keyReturn')}</span>
            <span className="key"><kbd>Ctrl</kbd><kbd>Z</kbd> {t('keyUndo')}</span>
          </div>
        </main>
      </div>

      {drag?.item && !drag.target && (
        <div className="float" style={{ left: drag.x, top: drag.y }}><Thumb item={drag.item} /></div>
      )}
    </div>
  )
}
