import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import './UploadControls.css'
import BrandMark from './BrandMark.jsx'
import LoginPage from './LoginPage.jsx'

const initial = (() => {
  try {
    return JSON.parse(localStorage.getItem('saywise-records') || '[]')
  } catch {
    return []
  }
})()

const languages = [
  ['te', 'Telugu (te)'],
  ['hi', 'Hindi (hi)'],
  ['en', 'English (en)'],
]

const languageName = (code) => languages.find(([value]) => value === code)?.[1] || code || 'Unknown'
const durationLabel = (seconds) => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor(seconds || 0) % 60).padStart(2, '0')}`
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]))
const timecode = (milliseconds, comma = true) => {
  const ms = Math.max(0, milliseconds || 0)
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0')
  const m = String(Math.floor(ms / 60000) % 60).padStart(2, '0')
  const s = String(Math.floor(ms / 1000) % 60).padStart(2, '0')
  const fraction = String(Math.floor(ms % 1000)).padStart(3, '0')
  return `${h}:${m}:${s}${comma ? ',' : '.'}${fraction}`
}
const saveBlob = (blob, filename) => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function makeCrcTable() {
  return Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
}
const crcTable = makeCrcTable()
function zipStore(entries) {
  const encoder = new TextEncoder()
  const local = []
  const central = []
  let offset = 0
  for (const [name, content] of entries) {
    const filename = encoder.encode(name)
    const data = encoder.encode(content)
    let crc = 0xffffffff
    for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
    crc = (crc ^ 0xffffffff) >>> 0
    const header = new Uint8Array(30 + filename.length)
    const view = new DataView(header.buffer)
    view.setUint32(0, 0x04034b50, true)
    view.setUint16(4, 20, true)
    view.setUint32(14, crc, true)
    view.setUint32(18, data.length, true)
    view.setUint32(22, data.length, true)
    view.setUint16(26, filename.length, true)
    header.set(filename, 30)
    local.push(header, data)
    const dir = new Uint8Array(46 + filename.length)
    const dv = new DataView(dir.buffer)
    dv.setUint32(0, 0x02014b50, true)
    dv.setUint16(4, 20, true)
    dv.setUint16(6, 20, true)
    dv.setUint32(16, crc, true)
    dv.setUint32(20, data.length, true)
    dv.setUint32(24, data.length, true)
    dv.setUint16(28, filename.length, true)
    dv.setUint32(42, offset, true)
    dir.set(filename, 46)
    central.push(dir)
    offset += header.length + data.length
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  const view = new DataView(end.buffer)
  view.setUint32(0, 0x06054b50, true)
  view.setUint16(8, entries.length, true)
  view.setUint16(10, entries.length, true)
  view.setUint32(12, centralSize, true)
  view.setUint32(16, offset, true)
  return new Blob([...local, ...central, end], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

function Icon({ name, size = 18, filled = false }) {
  const paths = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.8" />
        <rect x="14" y="3" width="7" height="7" rx="1.8" />
        <rect x="14" y="14" width="7" height="7" rx="1.8" />
        <rect x="3" y="14" width="7" height="7" rx="1.8" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.8-3.8" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.9Z" />
      </>
    ),
    upload: (
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <path d="m17 8-5-5-5 5M12 3v12" />
      </>
    ),
    star: (
      <path
        d="M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5z"
        fill={filled ? 'currentColor' : 'none'}
      />
    ),
    bookmark: (
      <path
        d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"
        fill={filled ? 'currentColor' : 'none'}
      />
    ),
    waveform: (
      <>
        <path d="M3 12h.01" />
        <path d="M6 9v6" />
        <path d="M9 5v14" />
        <path d="M12 8v8" />
        <path d="M15 4v16" />
        <path d="M18 9v6" />
        <path d="M21 12h.01" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
      </>
    ),
    chevronDown: <path d="m6 9 6 6 6-6" />,
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2m-7.1-17.1 1.4 1.4m11.4 11.4 1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" />
      </>
    ),
    check: <path d="m5 12 5 5L20 7" />,
    arrowUpRight: (
      <>
        <path d="M7 17 17 7" />
        <path d="M8 7h9v9" />
      </>
    ),
    arrowRight: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    tools: (
      <>
        <path d="M4 7h10" />
        <path d="M4 12h16" />
        <path d="M4 17h7" />
        <path d="m16 15 2 2 4-5" />
      </>
    ),
    folder: <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
    folderPlus: (
      <>
        <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M12 10v6M9 13h6" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18" />
        <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M10 11v6M14 11v6" />
      </>
    ),
    restore: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </>
    ),
    highlight: (
      <>
        <path d="m9 11-6 6v3h9l3-3" />
        <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    database: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
        <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
      </>
    ),
    keyboard: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16" />
        <path d="M4 12h16" />
        <path d="M4 17h16" />
      </>
    ),
    close: (
      <>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5" />
        <path d="M12 17h.01" />
      </>
    ),
    tag: (
      <>
        <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
        <circle cx="7" cy="7" r="1.2" fill="currentColor" stroke="none" />
      </>
    ),
    mic: (
      <>
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <path d="M12 19v3" />
      </>
    ),
    rewind: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </>
    ),
    forward: (
      <>
        <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
        <path d="M21 3v5h-5" />
      </>
    ),
    replace: (
      <>
        <path d="M17 2l4 4-4 4" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <path d="m7 22-4-4 4-4" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function Waveform({ src, progressFraction = 0, onSeek }) {
  const [waveform, setWaveform] = useState({ src: '', peaks: [] })
  const peaks = waveform.src === src ? waveform.peaks : []
  useEffect(() => {
    let active = true
    if (!src) return () => { active = false }
    fetch(src)
      .then((response) => response.arrayBuffer())
      .then((buffer) => {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return
        const context = new AudioContextClass()
        return context.decodeAudioData(buffer).then((decoded) => {
          const channel = decoded.getChannelData(0)
          const count = 72
          const size = Math.max(1, Math.floor(channel.length / count))
          const result = []
          for (let i = 0; i < count; i++) {
            let peak = 0
            for (let j = i * size; j < Math.min(channel.length, (i + 1) * size); j++) {
              peak = Math.max(peak, Math.abs(channel[j]))
            }
            result.push(Math.max(10, peak * 100))
          }
          if (active) setWaveform({ src, peaks: result })
          context.close()
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [src])

  return (
    <div className="waveform-player" aria-label="Audio waveform">
      {peaks.length ? (
        peaks.map((peak, index) => {
          const ratio = index / peaks.length
          const isPlayed = ratio <= progressFraction && progressFraction > 0
          return (
            <button
              key={index}
              type="button"
              className={isPlayed ? 'is-played' : ''}
              style={{ height: `${peak}%` }}
              title={`Seek to ${Math.round(ratio * 100)}%`}
              onClick={() => onSeek(ratio)}
            />
          )
        })
      ) : (
        <div className="waveform-empty">
          <Icon name="waveform" size={18} />
          <span>Upload audio to enable playback and interactive waveform</span>
        </div>
      )}
    </div>
  )
}

function HighlightedText({ text, highlights, query }) {
  const tokens = [...(highlights || []), ...(query ? [query] : [])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
  if (!tokens.length) return text
  const pattern = new RegExp(
    `(${tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'ig'
  )
  return String(text || '')
    .split(pattern)
    .map((part, index) =>
      tokens.some((token) => token.toLowerCase() === part.toLowerCase()) ? (
        <mark
          key={index}
          className={
            highlights?.some((item) => item.toLowerCase() === part.toLowerCase())
              ? 'personal-highlight'
              : 'search-highlight'
          }
        >
          {part}
        </mark>
      ) : (
        part
      )
    )
}

function StatusPill({ status }) {
  const variant =
    status === 'Ready'
      ? 'pill-ready'
      : status === 'Processing'
        ? 'pill-processing'
        : status === 'Unavailable'
          ? 'pill-error'
          : 'pill-muted'
  return (
    <span className={`pill ${variant}`}>
      <i className="pill-dot" />
      {status}
    </span>
  )
}

function ActionModal({ modal, onClose }) {
  const [inputValue, setInputValue] = useState(modal?.initialValue || '')
  const inputRef = useRef(null)

  useEffect(() => {
    if (modal?.type === 'prompt') {
      setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [modal])

  if (!modal) return null

  const submit = (event) => {
    event.preventDefault()
    if (modal.type === 'prompt') {
      if (!inputValue.trim()) return
      modal.onConfirm(inputValue.trim())
    } else {
      modal.onConfirm()
    }
    onClose()
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div className={`modal-icon ${modal.danger ? 'is-danger' : ''}`}>
            <Icon name={modal.icon || (modal.danger ? 'trash' : 'edit')} size={18} />
          </div>
          <div>
            <h3 id="modal-title">{modal.title}</h3>
            {modal.description && <p>{modal.description}</p>}
          </div>
          <button type="button" className="modal-close" aria-label="Close dialog" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <form onSubmit={submit}>
          {modal.type === 'prompt' && (
            <div className="modal-body">
              <label htmlFor="modal-input">{modal.label}</label>
              <input
                ref={inputRef}
                id="modal-input"
                type="text"
                value={inputValue}
                placeholder={modal.placeholder}
                onChange={(event) => setInputValue(event.target.value)}
              />
            </div>
          )}
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className={modal.danger ? 'btn-danger' : 'btn-plum'}
              disabled={modal.type === 'prompt' && !inputValue.trim()}
            >
              {modal.confirmLabel || 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Workspace() {
  const [page, setPage] = useState('Overview')
  const [records, setRecords] = useState(initial)
  const [selectedId, setSelectedId] = useState(initial[0]?.id || '')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [apiUrl, setApiUrl] = useState(
    () =>
      localStorage.getItem('saywise-api-url') ||
      import.meta.env.VITE_API_BASE_URL ||
      `http://${window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname}:8000`
  )
  const [language, setLanguage] = useState(() =>
    ['te', 'hi', 'en'].includes(localStorage.getItem('saywise-language'))
      ? localStorage.getItem('saywise-language')
      : 'en'
  )
  const [mediaSources, setMediaSources] = useState({})
  const [sourceFiles, setSourceFiles] = useState({})
  const [progress, setProgress] = useState(0)
  const [playhead, setPlayhead] = useState(0)
  const [mediaDuration, setMediaDuration] = useState(0)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [replaceFind, setReplaceFind] = useState('')
  const [replaceWith, setReplaceWith] = useState('')
  const [newTag, setNewTag] = useState('')
  const [filterLanguage, setFilterLanguage] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterDate, setFilterDate] = useState('all')
  const [filterFolder, setFilterFolder] = useState('all')
  const [showTrash, setShowTrash] = useState(false)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [bookmarksOnly, setBookmarksOnly] = useState(false)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('saywise-dark') === 'true')
  const [dragging, setDragging] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [modal, setModal] = useState(null)
  const fileInput = useRef(null)
  const audioRef = useRef(null)
  const searchRef = useRef(null)
  const selectedRef = useRef(null)
  const selected = records.find((record) => record.id === selectedId) || null
  const liveRecords = records.filter((record) => record.status !== 'Deleted')
  const [dateAnchor] = useState(() => Date.now())

  function showNotice(message) {
    setNotice(message)
    setTimeout(() => setNotice(''), 3200)
  }

  useEffect(() => {
    selectedRef.current = selected
  }, [selected])

  useEffect(() => {
    try {
      localStorage.setItem('saywise-records', JSON.stringify(records))
    } catch {
      console.warn('Browser storage is full; transcript changes may not persist.')
    }
  }, [records])

  useEffect(() => {
    localStorage.setItem('saywise-dark', String(darkMode))
  }, [darkMode])

  useEffect(() => {
    let active = true
    fetch(`${apiUrl.replace(/\/$/, '')}/transcripts`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !data?.items?.length) return
        const saved = data.items.map((item) => ({
          ...item,
          id: item.id,
          name: item.title || item.name,
          date: item.createdAt
            ? `${new Intl.DateTimeFormat('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'UTC',
              }).format(new Date(item.createdAt))} UTC`
            : '—',
          duration: durationLabel(item.durationSeconds),
          status: item.status || 'Ready',
          text: item.text || item.transcript || '',
          segments: item.segments || [],
          tags: item.tags || [],
          highlights: item.highlights || [],
        }))
        setRecords((current) => {
          const local = new Map(current.map((row) => [row.id, row]))
          return [
            ...saved.map((item) => ({ ...item, ...(local.get(item.id) || {}) })),
            ...current.filter((row) => !saved.some((item) => item.id === row.id)),
          ]
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [apiUrl])

  useEffect(() => {
    if (!editing || !selectedId) return
    const timer = setTimeout(
      () =>
        setRecords((rows) =>
          rows.map((row) => (row.id === selectedId ? { ...row, text: draft, transcript: draft } : row))
        ),
      650
    )
    return () => clearTimeout(timer)
  }, [draft, editing, selectedId])

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setPage('Search')
        setMobileNavOpen(false)
        setTimeout(() => searchRef.current?.focus(), 0)
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        const current = selectedRef.current
        if (editing && current)
          setRecords((rows) =>
            rows.map((row) => (row.id === current.id ? { ...row, text: draft, transcript: draft } : row))
          )
        showNotice('Edits saved')
      }
      const current = selectedRef.current
      if (
        event.code === 'Space' &&
        !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName) &&
        audioRef.current &&
        current &&
        mediaSources[current.id]
      ) {
        event.preventDefault()
        if (audioRef.current.paused) audioRef.current.play()
        else audioRef.current.pause()
      }
      if (event.key === 'Escape') {
        setEditing(false)
        setDragging(false)
        setMobileNavOpen(false)
        setModal(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, draft, mediaSources])

  const updateRecord = (id, changes) =>
    setRecords((rows) => rows.map((row) => (row.id === id ? { ...row, ...changes } : row)))

  const allFolders = [
    ...new Set([
      ...records.map((record) => record.folder).filter(Boolean),
      ...JSON.parse(localStorage.getItem('saywise-folders') || '[]'),
    ]),
  ]

  const filtered = useMemo(
    () =>
      records.filter((record) => {
        if ((record.status === 'Deleted') !== showTrash) return false
        const term = query.trim().toLowerCase()
        if (
          term &&
          !`${record.name} ${record.title || ''} ${record.text} ${(record.tags || []).join(' ')}`
            .toLowerCase()
            .includes(term)
        )
          return false
        if (filterLanguage !== 'all' && record.language !== filterLanguage) return false
        if (filterStatus !== 'all' && record.status !== filterStatus) return false
        if (filterFolder !== 'all' && (record.folder || '') !== filterFolder) return false
        if (favoritesOnly && !record.favorite) return false
        if (bookmarksOnly && !record.bookmark) return false
        if (filterDate !== 'all') {
          const age = dateAnchor - new Date(record.createdAt || 0).getTime()
          if (filterDate === 'today' && age > 86400000) return false
          if (filterDate === 'week' && age > 7 * 86400000) return false
          if (filterDate === 'month' && age > 30 * 86400000) return false
        }
        return true
      }),
    [records, query, filterLanguage, filterStatus, filterFolder, filterDate, showTrash, favoritesOnly, bookmarksOnly, dateAnchor]
  )

  const totalSeconds = liveRecords.reduce((sum, record) => sum + (record.durationSeconds || 0), 0)
  const storageBytes = liveRecords.reduce((sum, record) => sum + (record.sourceBytes || 0), 0)
  const readyCount = liveRecords.filter((item) => item.status === 'Ready').length
  const processingCount = liveRecords.filter((item) => item.status === 'Processing').length
  const trashCount = records.filter((record) => record.status === 'Deleted').length
  const recent = [...liveRecords]
    .filter((record) => record.lastOpened)
    .sort((a, b) => new Date(b.lastOpened) - new Date(a.lastOpened))
    .slice(0, 4)

  const navigate = (nextPage) => {
    setPage(nextPage)
    setMobileNavOpen(false)
  }

  function openTranscript(record) {
    setSelectedId(record.id)
    setPlayhead(0)
    setMediaDuration(0)
    setPage('Transcripts')
    setMobileNavOpen(false)
    setEditing(false)
    if (record.status !== 'Deleted') updateRecord(record.id, { lastOpened: new Date().toISOString() })
  }

  function saveEdit() {
    if (!selected) return
    updateRecord(selected.id, { text: draft, transcript: draft })
    setEditing(false)
    showNotice('Transcript saved automatically')
  }

  function startEdit() {
    setDraft(selected?.text || '')
    setEditing(true)
  }

  function downloadExport(format) {
    if (!selected) return
    const name = (selected.name || 'transcript').replace(/[\\/:*?"<>|]/g, '_')
    const segments = selected.segments || []
    if (format === 'txt')
      return saveBlob(new Blob([selected.text || ''], { type: 'text/plain;charset=utf-8' }), `${name}.txt`)
    if (format === 'srt' || format === 'vtt') {
      if (!segments.length)
        return showNotice(
          'This transcript has no timing data; subtitles cannot be created without timestamps.'
        )
      const body = segments
        .map(
          (segment, index) =>
            `${format === 'srt' ? `${index + 1}\n` : ''}${timecode(segment.startMs, format === 'srt')} --> ${timecode(segment.endMs, format === 'srt')}\n${segment.text}`
        )
        .join('\n\n')
      return saveBlob(
        new Blob([format === 'vtt' ? `WEBVTT\n\n${body}` : body], { type: 'text/plain;charset=utf-8' }),
        `${name}.${format}`
      )
    }
    if (format === 'docx') {
      const paragraphs = (selected.text || '')
        .split(/\n+/)
        .map((line) => `<w:p><w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`)
        .join('')
      const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>${esc(selected.name)}</w:t></w:r></w:p>${paragraphs}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`
      const blob = zipStore([
        [
          '[Content_Types].xml',
          '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        ],
        [
          '_rels/.rels',
          '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        ],
        ['word/document.xml', documentXml],
      ])
      return saveBlob(blob, `${name}.docx`)
    }
    const printWindow = window.open('', '_blank')
    if (!printWindow) return showNotice('Allow pop-ups to print or save as PDF.')
    printWindow.document.write(
      `<html><head><title>${esc(selected.name)}</title><style>body{font:12pt/1.6 Arial,sans-serif;margin:2cm;color:#24162d}h1{font-size:18pt;color:#3b1e4e}pre{white-space:pre-wrap;font:inherit}</style></head><body><h1>${esc(selected.name)}</h1><p>${esc(selected.date || '')} · ${esc(languageName(selected.language))}</p><pre>${esc(selected.text)}</pre><script>onload=()=>print()</script></body></html>`
    )
    printWindow.document.close()
  }

  function addFolder() {
    setModal({
      type: 'prompt',
      icon: 'folderPlus',
      title: 'Create a folder',
      description: 'Group related transcripts together inside your library.',
      label: 'Folder name',
      placeholder: 'e.g. Client interviews',
      initialValue: '',
      confirmLabel: 'Create folder',
      onConfirm: (name) => {
        const folders = JSON.parse(localStorage.getItem('saywise-folders') || '[]')
        if (!folders.includes(name))
          localStorage.setItem('saywise-folders', JSON.stringify([...folders, name]))
        showNotice(`Folder “${name}” created`)
      },
    })
  }

  function renameSelected() {
    if (!selected) return
    setModal({
      type: 'prompt',
      icon: 'edit',
      title: 'Rename transcript',
      description: 'Choose a clear, memorable title for this recording.',
      label: 'Transcript title',
      placeholder: 'Enter transcript title',
      initialValue: selected.name,
      confirmLabel: 'Save title',
      onConfirm: (name) => updateRecord(selected.id, { name, title: name }),
    })
  }

  function deleteOrRestoreSelected() {
    if (!selected) return
    if (showTrash) {
      updateRecord(selected.id, { status: selected.deletedStatus || 'Ready', deletedStatus: undefined })
      setShowTrash(false)
      showNotice('Restored transcript')
      return
    }
    setModal({
      type: 'confirm',
      danger: true,
      icon: 'trash',
      title: 'Move transcript to trash?',
      description: `“${selected.name}” will be moved to Trash. You can restore it anytime.`,
      confirmLabel: 'Move to trash',
      onConfirm: () => {
        updateRecord(selected.id, { status: 'Deleted', deletedStatus: selected.status })
        setSelectedId('')
        showNotice('Moved to trash')
      },
    })
  }

  function addTag() {
    const tag = newTag.trim()
    if (!tag || !selected) return
    updateRecord(selected.id, { tags: [...new Set([...(selected.tags || []), tag])] })
    setNewTag('')
  }

  function replaceText() {
    if (!selected || !replaceFind) return
    const next = selected.text.split(replaceFind).join(replaceWith)
    updateRecord(selected.id, { text: next, transcript: next })
    setDraft(next)
    showNotice('Find and replace complete')
  }

  function highlightSelection() {
    const phrase = window.getSelection()?.toString().trim()
    if (!phrase || !selected) return showNotice('Select text in the transcript first.')
    updateRecord(selected.id, { highlights: [...new Set([...(selected.highlights || []), phrase])] })
    showNotice('Sentence highlighted')
  }

  function seekFraction(fraction) {
    if (audioRef.current) audioRef.current.currentTime = fraction * (audioRef.current.duration || 0)
  }

  function upload(file) {
    if (!file) return
    const item = {
      id: `local-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      date: 'Just now',
      createdAt: new Date().toISOString(),
      duration: '—',
      durationSeconds: 0,
      sourceBytes: file.size,
      status: 'Processing',
      text: 'Transcription is processing.',
      tags: [],
      highlights: [],
      favorite: false,
      bookmark: false,
    }
    const src = URL.createObjectURL(file)
    setMediaSources((current) => ({ ...current, [item.id]: src }))
    setSourceFiles((current) => ({ ...current, [item.id]: file }))
    setRecords((rows) => [item, ...rows])
    setSelectedId(item.id)
    setPage('Transcripts')
    setMobileNavOpen(false)
    setProgress(0)
    showNotice(`Uploading ${file.name}`)
    const body = new FormData()
    body.append('file', file)
    body.append('language', language)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${apiUrl.replace(/\/$/, '')}/transcribe`)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onerror = () => fail('Could not connect to the transcription API.')
    xhr.onload = () => {
      let result = {}
      try {
        result = JSON.parse(xhr.responseText)
      } catch {}
      if (xhr.status < 200 || xhr.status >= 300)
        return fail(result.detail || 'The transcription request failed.')
      const ready = {
        ...item,
        ...result,
        id: result.id,
        title: result.title || result.name || item.name,
        name: result.title || result.name || item.name,
        status: 'Ready',
        text: result.text || result.transcript || '',
        segments: result.segments || [],
        date: result.createdAt
          ? new Intl.DateTimeFormat('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'UTC',
            }).format(new Date(result.createdAt)) + ' UTC'
          : 'Just now',
        duration: durationLabel(result.durationSeconds || 0),
        sourceBytes: file.size,
        lastOpened: new Date().toISOString(),
      }
      setRecords((rows) => rows.map((row) => (row.id === item.id ? ready : row)))
      setMediaSources((current) => {
        const next = { ...current, [ready.id]: src }
        delete next[item.id]
        return next
      })
      setSourceFiles((current) => {
        const next = { ...current, [ready.id]: file }
        delete next[item.id]
        return next
      })
      setSelectedId(ready.id)
      setProgress(100)
      showNotice('Transcription complete')
    }
    xhr.send(body)
    function fail(message) {
      updateRecord(item.id, { status: 'Unavailable', text: message })
      setProgress(0)
      showNotice(message)
    }
  }

  const totalDurationSec = mediaDuration || selected?.durationSeconds || 0
  const progressFraction = totalDurationSec > 0 ? Math.min(1, playhead / 1000 / totalDurationSec) : 0

  const uploadControls = (
    <div className="upload-tools">
      <select
        aria-label="Transcription language"
        value={language}
        onChange={(event) => {
          setLanguage(event.target.value)
          localStorage.setItem('saywise-language', event.target.value)
        }}
      >
        {languages.map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
      {['te', 'hi'].includes(language) && <small className="upload-limit">First 30 sec only</small>}
      <label className="primary-btn">
        <Icon name="upload" size={16} />
        <span>Upload audio</span>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*,video/*"
          onChange={(event) => upload(event.target.files?.[0])}
        />
      </label>
    </div>
  )

  return (
    <div
      className={`app-shell ${darkMode ? 'dark' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        upload(event.dataTransfer.files?.[0])
      }}
    >
      {dragging && (
        <div className="drop-overlay">
          <div className="drop-overlay-card">
            <span className="drop-overlay-icon">
              <Icon name="upload" size={30} />
            </span>
            <b>Drop your audio or video file</b>
            <small>Supported: MP3, WAV, M4A, MP4, WebM, OGG, FLAC, AAC &amp; more</small>
          </div>
        </div>
      )}

      {mobileNavOpen && (
        <div
          className="sidebar-backdrop"
          role="presentation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileNavOpen ? 'is-open' : ''}`}>
        <div className="sidebar-head">
          <a className="brand" href="/workspace">
            <BrandMark size={32} variant={darkMode ? 'light' : 'plum'} />
            <span className="brand-text">
              <b>saywise</b>
              <small>Transcript Studio</small>
            </span>
          </a>
          <button
            type="button"
            className="sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
          >
            <Icon name="close" size={17} />
          </button>
        </div>

        <div className="workspace-pill">
          <div className="workspace-icon">S</div>
          <div className="workspace-meta">
            <b>Studio workspace</b>
            <small>Local-first session</small>
          </div>
          <span className="chevron">
            <Icon name="chevronDown" size={14} />
          </span>
        </div>

        <div className="nav-group">
          <div className="nav-label">WORKSPACE</div>
          <nav aria-label="Main navigation">
            {[
              ['Overview', 'grid'],
              ['Search', 'search'],
              ['Transcripts', 'file'],
            ].map(([label, icon]) => (
              <button
                key={label}
                type="button"
                className={`nav-item ${page === label ? 'active' : ''}`}
                aria-current={page === label ? 'page' : undefined}
                onClick={() => navigate(label)}
              >
                <span className="nav-icon">
                  <Icon name={icon} size={17} />
                </span>
                <span className="nav-text">{label}</span>
                {label === 'Transcripts' && <span className="nav-count">{liveRecords.length}</span>}
              </button>
            ))}
          </nav>
        </div>

        <div className="nav-group">
          <div className="nav-label">PREFERENCES</div>
          <button
            type="button"
            className={`nav-item ${page === 'Settings' ? 'active' : ''}`}
            aria-current={page === 'Settings' ? 'page' : undefined}
            onClick={() => navigate('Settings')}
          >
            <span className="nav-icon">
              <Icon name="settings" size={17} />
            </span>
            <span className="nav-text">Settings</span>
          </button>
        </div>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Icon name="tools" size={17} />
            </div>
            <b>Transcript toolkit</b>
            <p>Edit, highlight, tag, and export recordings in TXT, DOCX, PDF, SRT, or VTT.</p>
            <button type="button" onClick={() => navigate('Transcripts')}>
              <span>Open library</span>
              <Icon name="arrowRight" size={13} />
            </button>
          </div>

          <div className="profile">
            <div className="avatar">S</div>
            <div className="profile-meta">
              <b>Shruthi</b>
              <small>Personal account</small>
            </div>
            <button
              type="button"
              className="dots-btn"
              aria-label="Workspace settings"
              title="Open settings"
              onClick={() => navigate('Settings')}
            >
              <Icon name="more" size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
            >
              <Icon name="menu" size={18} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <i className="breadcrumb-sep">/</i>
              <b>{page}</b>
            </div>
          </div>

          <div className="top-actions">
            <button
              type="button"
              className="shortcut"
              aria-label="Quick search"
              onClick={() => {
                setPage('Search')
                setTimeout(() => searchRef.current?.focus(), 0)
              }}
            >
              <Icon name="search" size={15} />
              <span>Quick search</span>
              <kbd>Ctrl F</kbd>
            </button>
            <button
              type="button"
              className="topbar-icon-btn"
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setDarkMode((value) => !value)}
            >
              <Icon name={darkMode ? 'sun' : 'moon'} size={16} />
            </button>
            <button
              type="button"
              className="topbar-icon-btn"
              title="Keyboard shortcuts"
              aria-label="Show keyboard shortcuts"
              onClick={() =>
                showNotice('Shortcuts: Ctrl+F search · Space play/pause · Ctrl+S save · Esc close')
              }
            >
              <Icon name="help" size={16} />
            </button>
            <div className="mini-avatar" aria-hidden="true">
              S
            </div>
          </div>
        </header>

        <div className="content">
          {page === 'Overview' && (
            <>
              <section className="hero-banner hero-upload">
                <div className="hero-orb hero-orb--coral" aria-hidden="true" />
                <div className="hero-orb hero-orb--peach" aria-hidden="true" />
                <div className="hero-copy">
                  <div className="hero-eyebrow">
                    <span className="hero-eyebrow-dot" />
                    YOUR WORKSPACE
                  </div>
                  <h1>
                    Saywise Transcript Studio
                    <span className="title-mark">
                      <Icon name="waveform" size={24} />
                    </span>
                  </h1>
                  <p>
                    Drop any audio or video file to generate accurate, searchable transcripts in
                    English, Telugu, or Hindi.
                  </p>
                  <div className="hero-formats">
                    <span>MP3</span>
                    <span>WAV</span>
                    <span>M4A</span>
                    <span>MP4</span>
                    <span>WebM</span>
                    <span>OGG</span>
                    <span>FLAC</span>
                  </div>
                </div>

                <div className="hero-action-panel">
                  <span className="hero-panel-label">QUICK UPLOAD</span>
                  {uploadControls}
                  <small className="hero-panel-hint">
                    Drag &amp; drop a file anywhere on this window to begin.
                  </small>
                </div>
              </section>

              <section className="stats-grid" aria-label="Workspace statistics">
                <article className="stat-card stat-card--plum">
                  <div className="stat-head">
                    <span className="stat-title">TOTAL TRANSCRIPTS</span>
                    <span className="stat-badge badge-violet">
                      <Icon name="file" size={16} />
                    </span>
                  </div>
                  <div className="stat-number">
                    {liveRecords.length}
                    <small> recordings</small>
                  </div>
                  <div className="stat-foot">
                    <span className="stat-dot-emerald">{readyCount} ready</span>
                    <span className="stat-sep">·</span>
                    <span>{processingCount} processing</span>
                  </div>
                </article>

                <article className="stat-card stat-card--coral">
                  <div className="stat-head">
                    <span className="stat-title">AUDIO PROCESSED</span>
                    <span className="stat-badge badge-coral">
                      <Icon name="clock" size={16} />
                    </span>
                  </div>
                  <div className="stat-number">
                    {(totalSeconds / 3600).toFixed(1)}
                    <small> hours</small>
                  </div>
                  <div className="stat-foot">From available transcript metadata</div>
                </article>

                <article className="stat-card stat-card--emerald">
                  <div className="stat-head">
                    <span className="stat-title">SOURCE FILES</span>
                    <span className="stat-badge badge-emerald">
                      <Icon name="database" size={16} />
                    </span>
                  </div>
                  <div className="stat-number">
                    {(storageBytes / (1024 * 1024)).toFixed(1)}
                    <small> MB</small>
                  </div>
                  <div className="stat-foot">Uploaded in this browser session</div>
                </article>
              </section>

              <div className="section-heading">
                <div>
                  <h2>Recently opened</h2>
                  <p>Jump straight back into your latest conversations.</p>
                </div>
                <button type="button" className="text-btn" onClick={() => setPage('Transcripts')}>
                  <span>View library</span>
                  <Icon name="arrowRight" size={14} />
                </button>
              </div>

              {recent.length ? (
                <section className="table-card">
                  <div className="table-head">
                    <span>RECORDING</span>
                    <span>DATE</span>
                    <span>DURATION</span>
                    <span>STATUS</span>
                  </div>
                  {recent.map((record, index) => (
                    <button
                      type="button"
                      className="table-row recent-row"
                      key={record.id}
                      onClick={() => openTranscript(record)}
                    >
                      <div className="record-name">
                        <div className={`doc-icon color-${index % 3}`}>
                          <Icon name={record.favorite ? 'star' : 'file'} size={15} filled={Boolean(record.favorite)} />
                        </div>
                        <div className="record-name-text">
                          <b>{record.name}</b>
                          <small>{record.language ? languageName(record.language) : 'Transcript'}</small>
                        </div>
                      </div>
                      <span className="cell-muted">{record.date}</span>
                      <span className="cell-mono">{record.duration || durationLabel(record.durationSeconds)}</span>
                      <span className="cell-status">
                        <StatusPill status={record.status} />
                      </span>
                    </button>
                  ))}
                </section>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Icon name="mic" size={26} />
                  </div>
                  <h3>No recently opened transcripts yet</h3>
                  <p>
                    Upload an English, Telugu, or Hindi recording above to generate your first
                    transcript and inspect it in the reader.
                  </p>
                  <button
                    type="button"
                    className="btn-plum"
                    onClick={() => fileInput.current?.click()}
                  >
                    <Icon name="upload" size={15} />
                    <span>Upload first recording</span>
                  </button>
                </div>
              )}
            </>
          )}

          {page === 'Search' && (
            <>
              <div className="page-title">
                <div className="eyebrow">YOUR LIBRARY</div>
                <h1>Search conversations</h1>
                <p>Instantly find matching words, titles, and tags across all your transcripts.</p>
              </div>

              <div className="search-box">
                <span className="search-box-icon">
                  <Icon name="search" size={18} />
                </span>
                <input
                  ref={searchRef}
                  autoFocus
                  placeholder="Search transcripts, phrases, or tags..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label="Clear search"
                    onClick={() => setQuery('')}
                  >
                    <Icon name="close" size={14} />
                  </button>
                )}
                <kbd>Ctrl F</kbd>
              </div>

              <div className="search-results">
                <div className="result-summary">
                  <span className="result-count-pill">
                    {query ? `${filtered.length} ${filtered.length === 1 ? 'match' : 'matches'}` : `${filtered.length} recent`}
                  </span>
                  {query && (
                    <span className="result-summary-note">Showing highlights for “{query}”</span>
                  )}
                </div>

                {filtered.map((record) => (
                  <button
                    type="button"
                    className="result-card"
                    key={record.id}
                    onClick={() => openTranscript(record)}
                  >
                    <div className="doc-icon color-0">
                      <Icon name="file" size={16} />
                    </div>
                    <div className="result-card-body">
                      <div className="result-card-top">
                        <b>
                          <HighlightedText text={record.name} query={query} />
                        </b>
                        <StatusPill status={record.status} />
                      </div>
                      <p>
                        <HighlightedText text={record.text.slice(0, 280)} query={query} />
                      </p>
                      <div className="result-card-meta">
                        <span>{record.date}</span>
                        <span>·</span>
                        <span>{record.duration}</span>
                        {record.language && (
                          <>
                            <span>·</span>
                            <span className="lang-chip">{languageName(record.language)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="open-arrow">
                      <Icon name="arrowUpRight" size={16} />
                    </span>
                  </button>
                ))}

                {!filtered.length && (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <Icon name="search" size={24} />
                    </div>
                    <h3>No matching transcripts</h3>
                    <p>Try a different keyword, clear your filters, or upload a new audio file.</p>
                  </div>
                )}
              </div>
            </>
          )}

          {page === 'Transcripts' && (
            <>
              <div className="page-title library-title">
                <div>
                  <div className="eyebrow">{showTrash ? 'RECYCLE BIN' : 'YOUR LIBRARY'}</div>
                  <h1>{showTrash ? 'Trash' : 'Transcripts'}</h1>
                  <p>
                    {showTrash
                      ? 'Restore deleted transcripts back to your active library.'
                      : 'Read, edit, annotate, and export every conversation in one studio.'}
                  </p>
                </div>
                {uploadControls}
              </div>

              <div className="management-toolbar" role="toolbar" aria-label="Library filters">
                <select
                  aria-label="Filter language"
                  value={filterLanguage}
                  onChange={(event) => setFilterLanguage(event.target.value)}
                >
                  <option value="all">All languages</option>
                  {languages.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter date"
                  value={filterDate}
                  onChange={(event) => setFilterDate(event.target.value)}
                >
                  <option value="all">Any date</option>
                  <option value="today">Today</option>
                  <option value="week">Last 7 days</option>
                  <option value="month">Last 30 days</option>
                </select>
                <select
                  aria-label="Filter status"
                  value={filterStatus}
                  onChange={(event) => setFilterStatus(event.target.value)}
                >
                  <option value="all">Any status</option>
                  <option>Ready</option>
                  <option>Processing</option>
                  <option>Unavailable</option>
                </select>
                <select
                  aria-label="Filter folder"
                  value={filterFolder}
                  onChange={(event) => setFilterFolder(event.target.value)}
                >
                  <option value="all">All folders</option>
                  <option value="">Unfiled</option>
                  {allFolders.map((folder) => (
                    <option key={folder}>{folder}</option>
                  ))}
                </select>

                <span className="toolbar-divider" aria-hidden="true" />

                <button
                  type="button"
                  className={`filter-btn icon-label-btn ${favoritesOnly ? 'active-favorite' : ''}`}
                  aria-pressed={favoritesOnly}
                  onClick={() => setFavoritesOnly((value) => !value)}
                >
                  <Icon name="star" size={14} filled={favoritesOnly} />
                  Favorites
                </button>
                <button
                  type="button"
                  className={`filter-btn icon-label-btn ${bookmarksOnly ? 'active-bookmark' : ''}`}
                  aria-pressed={bookmarksOnly}
                  onClick={() => setBookmarksOnly((value) => !value)}
                >
                  <Icon name="bookmark" size={14} filled={bookmarksOnly} />
                  Bookmarks
                </button>
                <button
                  type="button"
                  className="filter-btn icon-label-btn"
                  onClick={addFolder}
                >
                  <Icon name="folderPlus" size={14} />
                  New folder
                </button>
                <button
                  type="button"
                  className={`filter-btn icon-label-btn ${showTrash ? 'active-trash' : ''}`}
                  onClick={() => setShowTrash((value) => !value)}
                >
                  <Icon name={showTrash ? 'restore' : 'trash'} size={14} />
                  {showTrash ? 'Back to library' : `Trash (${trashCount})`}
                </button>
              </div>

              <div className="library-layout">
                <section className="library-list" aria-label="Transcript list">
                  <div className="list-toolbar">
                    <div className="search-inline">
                      <Icon name="search" size={15} />
                      <input
                        placeholder="Filter transcripts..."
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="filter-btn"
                      onClick={() => setShowTrash((value) => !value)}
                    >
                      {showTrash ? 'Library' : 'Trash'}
                    </button>
                  </div>

                  <div className="library-items-scroll">
                    {filtered.map((record) => (
                      <button
                        type="button"
                        key={record.id}
                        className={`library-item ${selectedId === record.id ? 'selected' : ''}`}
                        onClick={() => openTranscript(record)}
                      >
                        <div className={`doc-icon ${record.favorite ? 'favorite-icon' : 'color-0'}`}>
                          {record.favorite ? (
                            <Icon name="star" size={15} filled />
                          ) : (
                            <Icon name="file" size={15} />
                          )}
                        </div>
                        <div className="library-item-info">
                          <div className="library-item-title">
                            <b>{record.name}</b>
                            {record.bookmark && (
                              <span className="mini-bookmark" title="Bookmarked">
                                <Icon name="bookmark" size={12} filled />
                              </span>
                            )}
                          </div>
                          <small>
                            {record.date || 'Just now'} · {record.duration || '—'}
                          </small>
                          <div className="library-item-tags">
                            <span className="folder-mini">
                              <Icon name="folder" size={11} />
                              {record.folder || 'Unfiled'}
                            </span>
                            {(record.tags || []).slice(0, 2).map((tag) => (
                              <span className="tag-mini" key={tag}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                        <StatusPill status={record.status} />
                      </button>
                    ))}
                    {!filtered.length && (
                      <div className="empty-inline">
                        <Icon name="file" size={22} />
                        <p>No transcripts match these filters.</p>
                      </div>
                    )}
                  </div>
                </section>

                <section className="transcript-panel" aria-label="Transcript reader">
                  {selected ? (
                    <>
                      <div className="transcript-top">
                        <div className="transcript-heading">
                          {editing ? (
                            <input
                              className="rename-input"
                              aria-label="Transcript name"
                              value={selected.name}
                              onChange={(event) =>
                                updateRecord(selected.id, {
                                  name: event.target.value,
                                  title: event.target.value,
                                })
                              }
                            />
                          ) : (
                            <h2>{selected.name}</h2>
                          )}
                          <div className="transcript-submeta">
                            <span>{selected.date || 'Just now'}</span>
                            <i className="dot-sep" />
                            <span>{selected.duration || durationLabel(selected.durationSeconds)}</span>
                            <i className="dot-sep" />
                            <StatusPill status={selected.status} />
                            {selected.language && (
                              <span className="lang-chip">{languageName(selected.language)}</span>
                            )}
                            {selected.truncated && (
                              <span className="truncated-chip">First 30s only</span>
                            )}
                          </div>
                        </div>

                        <div className="detail-actions">
                          <button
                            type="button"
                            className="icon-button icon-label-btn"
                            title="Rename"
                            onClick={renameSelected}
                          >
                            <Icon name="edit" size={14} />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            className={`icon-button icon-only-btn ${selected.favorite ? 'active-favorite' : ''}`}
                            title={selected.favorite ? 'Remove from favorites' : 'Add to favorites'}
                            aria-label={selected.favorite ? 'Remove from favorites' : 'Add to favorites'}
                            aria-pressed={Boolean(selected.favorite)}
                            onClick={() => updateRecord(selected.id, { favorite: !selected.favorite })}
                          >
                            <Icon name="star" size={15} filled={Boolean(selected.favorite)} />
                          </button>
                          <button
                            type="button"
                            className={`icon-button icon-only-btn ${selected.bookmark ? 'active-bookmark' : ''}`}
                            title={selected.bookmark ? 'Remove bookmark' : 'Add bookmark'}
                            aria-label={selected.bookmark ? 'Remove bookmark' : 'Add bookmark'}
                            aria-pressed={Boolean(selected.bookmark)}
                            onClick={() => updateRecord(selected.id, { bookmark: !selected.bookmark })}
                          >
                            <Icon name="bookmark" size={15} filled={Boolean(selected.bookmark)} />
                          </button>
                          <button
                            type="button"
                            className={`icon-button icon-label-btn ${showTrash ? 'restore-btn' : 'delete-btn'}`}
                            title={showTrash ? 'Restore transcript' : 'Move to trash'}
                            onClick={deleteOrRestoreSelected}
                          >
                            <Icon name={showTrash ? 'restore' : 'trash'} size={14} />
                            <span>{showTrash ? 'Restore' : 'Delete'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="transcript-meta">
                        <span className="meta-label">TRANSCRIPT READER</span>
                        <div className="meta-actions">
                          {editing ? (
                            <>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                onClick={() => {
                                  setDraft(selected.text)
                                  setEditing(false)
                                }}
                              >
                                Cancel
                              </button>
                              <button type="button" className="btn-plum-sm" onClick={saveEdit}>
                                <Icon name="check" size={13} />
                                Save
                              </button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="meta-action-btn" onClick={startEdit}>
                                <Icon name="edit" size={13} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="meta-action-btn"
                                onClick={highlightSelection}
                              >
                                <Icon name="highlight" size={13} />
                                Highlight
                              </button>
                              <div className="export-menu">
                                <select
                                  aria-label="Export transcript"
                                  defaultValue=""
                                  onChange={(event) => {
                                    if (event.target.value) downloadExport(event.target.value)
                                    event.target.value = ''
                                  }}
                                >
                                  <option value="" disabled>
                                    Export...
                                  </option>
                                  <option value="txt">TXT document</option>
                                  <option value="docx">DOCX Word</option>
                                  <option value="pdf">PDF / Print</option>
                                  <option value="srt">SRT subtitles</option>
                                  <option value="vtt">VTT subtitles</option>
                                </select>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="transcript-tools">
                        <div className="tool-select-wrap">
                          <Icon name="folder" size={14} />
                          <select
                            aria-label="Folder"
                            value={selected.folder || ''}
                            onChange={(event) =>
                              updateRecord(selected.id, { folder: event.target.value })
                            }
                          >
                            <option value="">Unfiled</option>
                            {allFolders.map((folder) => (
                              <option key={folder}>{folder}</option>
                            ))}
                          </select>
                        </div>

                        <form
                          className="tag-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            addTag()
                          }}
                        >
                          <Icon name="tag" size={13} />
                          <input
                            aria-label="Add tag"
                            placeholder="Add tag..."
                            value={newTag}
                            onChange={(event) => setNewTag(event.target.value)}
                          />
                          <button type="submit">Add</button>
                        </form>

                        {(selected.tags || []).map((tag) => (
                          <button
                            type="button"
                            className="tag-chip"
                            key={tag}
                            title="Remove tag"
                            onClick={() =>
                              updateRecord(selected.id, {
                                tags: selected.tags.filter((value) => value !== tag),
                              })
                            }
                          >
                            <span>{tag}</span>
                            <Icon name="close" size={11} />
                          </button>
                        ))}
                      </div>

                      <div className="find-replace">
                        <span className="find-replace-icon">
                          <Icon name="replace" size={14} />
                        </span>
                        <input
                          aria-label="Find text"
                          placeholder="Find in transcript"
                          value={replaceFind}
                          onChange={(event) => setReplaceFind(event.target.value)}
                        />
                        <input
                          aria-label="Replace text"
                          placeholder="Replace with"
                          value={replaceWith}
                          onChange={(event) => setReplaceWith(event.target.value)}
                        />
                        <button type="button" onClick={replaceText}>
                          Replace all
                        </button>
                      </div>

                      <div className="transcript-body">
                        <div className="speaker">
                          <div className="speaker-avatar">S</div>
                          <div>
                            <b>Speaker 1</b>
                            <small>00:00</small>
                          </div>
                        </div>

                        {editing ? (
                          <textarea
                            className="transcript-editor"
                            aria-label="Edit transcript text"
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                          />
                        ) : (
                          <p className="transcript-copy">
                            <HighlightedText
                              text={selected.text}
                              highlights={selected.highlights}
                              query={query}
                            />
                          </p>
                        )}

                        {selected.segments?.length > 0 && (
                          <div className="segments-wrap">
                            <div className="segments-header">TIMESTAMPED SEGMENTS</div>
                            <div className="segments-list">
                              {selected.segments.map((segment, index) => (
                                <button
                                  type="button"
                                  className={
                                    playhead >= segment.startMs && playhead <= segment.endMs
                                      ? 'active'
                                      : ''
                                  }
                                  key={`${segment.startMs}-${index}`}
                                  onClick={() => {
                                    if (audioRef.current) {
                                      audioRef.current.currentTime = segment.startMs / 1000
                                      audioRef.current.play()
                                    }
                                  }}
                                >
                                  <time>{timecode(segment.startMs, false).slice(0, 8)}</time>
                                  <span>
                                    <HighlightedText
                                      text={segment.text}
                                      highlights={selected.highlights}
                                      query={query}
                                    />
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <label className="notes-label">
                          <span>PERSONAL NOTES</span>
                          <textarea
                            value={selected.notes || ''}
                            onChange={(event) =>
                              updateRecord(selected.id, { notes: event.target.value })
                            }
                            placeholder="Add private notes, key takeaways, or action items..."
                          />
                        </label>

                        {selected.status === 'Unavailable' && sourceFiles[selected.id] && (
                          <button
                            type="button"
                            className="btn-plum retry-btn"
                            onClick={() => upload(sourceFiles[selected.id])}
                          >
                            <Icon name="restore" size={14} />
                            <span>Retry transcription</span>
                          </button>
                        )}
                      </div>

                      <div className="audio-player">
                        <div className="audio-player-head">
                          <span className="audio-label">
                            <Icon name="waveform" size={15} />
                            Audio playback
                          </span>
                          <span className="audio-times">
                            <b>{durationLabel(playhead / 1000)}</b>
                            <span>/</span>
                            <span>{durationLabel(totalDurationSec)}</span>
                          </span>
                        </div>

                        <Waveform
                          src={mediaSources[selected.id]}
                          progressFraction={progressFraction}
                          onSeek={(fraction) => seekFraction(fraction)}
                        />

                        {mediaSources[selected.id] ? (
                          <audio
                            ref={audioRef}
                            src={mediaSources[selected.id]}
                            controls
                            onLoadedMetadata={(event) =>
                              setMediaDuration(event.currentTarget.duration || 0)
                            }
                            onTimeUpdate={(event) =>
                              setPlayhead(Math.round(event.currentTarget.currentTime * 1000))
                            }
                          />
                        ) : (
                          <div className="audio-missing">
                            Audio is available while this page session is open. Upload it again to
                            play after a refresh.
                          </div>
                        )}

                        <div className="player-controls">
                          <button
                            type="button"
                            onClick={() => {
                              if (audioRef.current)
                                audioRef.current.currentTime = Math.max(
                                  0,
                                  audioRef.current.currentTime - 10
                                )
                            }}
                          >
                            <Icon name="rewind" size={13} />
                            <span>−10 sec</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (audioRef.current) audioRef.current.currentTime += 10
                            }}
                          >
                            <span>+10 sec</span>
                            <Icon name="forward" size={13} />
                          </button>
                          <label className="speed-control">
                            <span>Speed</span>
                            <select
                              defaultValue="1"
                              onChange={(event) => {
                                if (audioRef.current)
                                  audioRef.current.playbackRate = Number(event.target.value)
                              }}
                            >
                              <option value="0.75">0.75×</option>
                              <option value="1">1×</option>
                              <option value="1.25">1.25×</option>
                              <option value="1.5">1.5×</option>
                              <option value="2">2×</option>
                            </select>
                          </label>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="empty-state reader-empty">
                      <div className="empty-icon">
                        <Icon name="file" size={26} />
                      </div>
                      <h3>Choose a transcript to read</h3>
                      <p>
                        Select a recording from the library on the left, or upload a new audio file
                        to transcribe it here.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {page === 'Settings' && (
            <>
              <div className="page-title">
                <div className="eyebrow">PREFERENCES</div>
                <h1>Settings</h1>
                <p>Customize your workspace appearance and manage the transcription API connection.</p>
              </div>

              <div className="settings-stack">
                <section className="settings-card">
                  <div className="settings-icon badge-peach">
                    <Icon name={darkMode ? 'sun' : 'moon'} size={18} />
                  </div>
                  <div className="settings-body">
                    <h3>Appearance</h3>
                    <p>
                      Switch between warm cream light mode and deep plum charcoal dark mode. Your
                      preference is saved automatically in this browser.
                    </p>
                    <div className="theme-switcher">
                      <button
                        type="button"
                        className={`theme-chip ${!darkMode ? 'is-active' : ''}`}
                        onClick={() => setDarkMode(false)}
                      >
                        <Icon name="sun" size={14} />
                        Light (Warm Cream)
                      </button>
                      <button
                        type="button"
                        className={`theme-chip ${darkMode ? 'is-active' : ''}`}
                        onClick={() => setDarkMode(true)}
                      >
                        <Icon name="moon" size={14} />
                        Dark (Deep Plum)
                      </button>
                    </div>
                  </div>
                </section>

                <section className="settings-card">
                  <div className="settings-icon badge-violet">
                    <Icon name="globe" size={18} />
                  </div>
                  <div className="settings-body">
                    <h3>Backend connection</h3>
                    <p>Set the FastAPI endpoint URL used for uploading and transcribing audio.</p>
                    <label className="setting-label" htmlFor="api-base-url">
                      API base URL
                    </label>
                    <div className="settings-input-row">
                      <input
                        id="api-base-url"
                        className="settings-input"
                        value={apiUrl}
                        onChange={(event) => setApiUrl(event.target.value)}
                        placeholder="http://localhost:8000"
                      />
                      <button
                        type="button"
                        className="btn-plum"
                        onClick={() => {
                          localStorage.setItem('saywise-api-url', apiUrl)
                          showNotice('API address saved')
                        }}
                      >
                        Save settings
                      </button>
                    </div>
                    <small>
                      Saved in this browser only. Existing backend storage integrations remain
                      unchanged.
                    </small>
                  </div>
                </section>

                <section className="settings-card">
                  <div className="settings-icon badge-coral">
                    <Icon name="keyboard" size={18} />
                  </div>
                  <div className="settings-body">
                    <h3>Keyboard shortcuts</h3>
                    <p>Move quickly across your transcript studio without leaving the keyboard.</p>
                    <div className="shortcut-grid">
                      <div>
                        <kbd>Ctrl + F</kbd>
                        <span>Quick search transcripts</span>
                      </div>
                      <div>
                        <kbd>Space</kbd>
                        <span>Play / pause active audio</span>
                      </div>
                      <div>
                        <kbd>Ctrl + S</kbd>
                        <span>Save transcript edits</span>
                      </div>
                      <div>
                        <kbd>Esc</kbd>
                        <span>Close editor or dialog</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      <ActionModal
        key={modal ? `${modal.title}-${modal.initialValue || ''}` : 'closed'}
        modal={modal}
        onClose={() => setModal(null)}
      />

      {notice && (
        <div className="toast" role="status">
          <span className="toast-check">
            <Icon name="check" size={14} />
          </span>
          <div className="toast-content">
            <span>
              {notice}
              {progress > 0 && progress < 100 ? ` · ${progress}%` : ''}
            </span>
            {progress > 0 && progress < 100 && (
              <div className="toast-progress">
                <i style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  return window.location.pathname === '/workspace' ? <Workspace /> : <LoginPage />
}
