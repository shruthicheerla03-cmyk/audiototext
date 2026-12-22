import { getCurrentUser, signOut } from 'aws-amplify/auth'
import SignupPage from './SignupPage.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import './UploadControls.css'
import LoginPage from './LoginPage.jsx'

const initial = (() => { try { return JSON.parse(localStorage.getItem('saywise-records') || '[]') } catch { return [] } })()
const languages = [['te','Telugu (te)'],['hi','Hindi (hi)'],['en','English (en)']]
const languageName = code => languages.find(([value]) => value === code)?.[1] || code || 'Unknown'
const durationLabel = seconds => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor(seconds || 0) % 60).padStart(2, '0')}`
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' }[char]))
const timecode = (milliseconds, comma = true) => { const ms = Math.max(0, milliseconds || 0); const h = String(Math.floor(ms / 3600000)).padStart(2, '0'); const m = String(Math.floor(ms / 60000) % 60).padStart(2, '0'); const s = String(Math.floor(ms / 1000) % 60).padStart(2, '0'); const fraction = String(Math.floor(ms % 1000)).padStart(3, '0'); return `${h}:${m}:${s}${comma ? ',' : '.'}${fraction}` }
const saveBlob = (blob, filename) => { const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000) }

function makeCrcTable() { return Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 }) }
const crcTable = makeCrcTable()
function zipStore(entries) {
  const encoder = new TextEncoder(); const local = []; const central = []; let offset = 0
  for (const [name, content] of entries) {
    const filename = encoder.encode(name); const data = encoder.encode(content); let crc = 0xffffffff
    for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
    crc = (crc ^ 0xffffffff) >>> 0
    const header = new Uint8Array(30 + filename.length); const view = new DataView(header.buffer)
    view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint32(14, crc, true); view.setUint32(18, data.length, true); view.setUint32(22, data.length, true); view.setUint16(26, filename.length, true); header.set(filename, 30)
    local.push(header, data)
    const dir = new Uint8Array(46 + filename.length); const dv = new DataView(dir.buffer)
    dv.setUint32(0, 0x02014b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 20, true); dv.setUint32(16, crc, true); dv.setUint32(20, data.length, true); dv.setUint32(24, data.length, true); dv.setUint16(28, filename.length, true); dv.setUint32(42, offset, true); dir.set(filename, 46); central.push(dir); offset += header.length + data.length
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0); const end = new Uint8Array(22); const view = new DataView(end.buffer)
  view.setUint32(0, 0x06054b50, true); view.setUint16(8, entries.length, true); view.setUint16(10, entries.length, true); view.setUint32(12, centralSize, true); view.setUint32(16, offset, true)
  return new Blob([...local, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}

function Icon({ name }) {
  const paths = { grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></>, search:<><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>, file:<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>, settings:<><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.9Z"/></>, upload:<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/></> }
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function Waveform({ src, onSeek }) {
  const [waveform, setWaveform] = useState({ src:'', peaks:[] })
  const peaks = waveform.src === src ? waveform.peaks : []
  useEffect(() => {
    let active = true
    if (!src) return () => { active = false }
    fetch(src).then(response => response.arrayBuffer()).then(buffer => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      return context.decodeAudioData(buffer).then(decoded => {
        const channel = decoded.getChannelData(0); const count = 72; const size = Math.max(1, Math.floor(channel.length / count)); const result = []
        for (let i = 0; i < count; i++) { let peak = 0; for (let j = i * size; j < Math.min(channel.length, (i + 1) * size); j++) peak = Math.max(peak, Math.abs(channel[j])); result.push(Math.max(7, peak * 100)) }
        if (active) setWaveform({ src, peaks:result }); context.close()
      })
    }).catch(() => {})
    return () => { active = false }
  }, [src])
  return <div className="waveform-player" aria-label="Audio waveform">{peaks.length ? peaks.map((peak, index) => <button key={index} style={{ height:`${peak}%` }} title={`Seek to ${Math.round(index / peaks.length * 100)}%`} onClick={() => onSeek(index / peaks.length)} />) : <span className="waveform-empty">Upload audio to enable playback and waveform</span>}</div>
}

function HighlightedText({ text, highlights, query }) {
  const tokens = [...(highlights || []), ...(query ? [query] : [])].filter(Boolean).sort((a, b) => b.length - a.length)
  if (!tokens.length) return text
  const pattern = new RegExp(`(${tokens.map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig')
  return String(text || '').split(pattern).map((part, index) => tokens.some(token => token.toLowerCase() === part.toLowerCase()) ? <mark key={index} className={highlights?.some(item => item.toLowerCase() === part.toLowerCase()) ? 'personal-highlight' : 'search-highlight'}>{part}</mark> : part)
}

function Workspace() {
  const [page, setPage] = useState('Overview')
  const [records, setRecords] = useState(initial)
  const [selectedId, setSelectedId] = useState(initial[0]?.id || '')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('saywise-api-url') || import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname}:8000`)
  const [language, setLanguage] = useState(() => ['te', 'hi', 'en'].includes(localStorage.getItem('saywise-language')) ? localStorage.getItem('saywise-language') : 'en')
  const [mediaSources, setMediaSources] = useState({})
  const [sourceFiles, setSourceFiles] = useState({})
  const [progress, setProgress] = useState(0)
  const [playhead, setPlayhead] = useState(0)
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
  const fileInput = useRef(null)
  const audioRef = useRef(null)
  const searchRef = useRef(null)
  const selectedRef = useRef(null)
  const selected = records.find(record => record.id === selectedId) || null
  const liveRecords = records.filter(record => record.status !== 'Deleted')
  const [dateAnchor] = useState(() => Date.now())

  function showNotice(message) { setNotice(message); setTimeout(() => setNotice(''), 3200) }

  useEffect(() => { selectedRef.current = selected }, [selected])
  useEffect(() => { try { localStorage.setItem('saywise-records', JSON.stringify(records)) } catch { console.warn('Browser storage is full; transcript changes may not persist.') } }, [records])
  useEffect(() => { localStorage.setItem('saywise-dark', String(darkMode)) }, [darkMode])
  useEffect(() => {
    let active = true
    fetch(`${apiUrl.replace(/\/$/, '')}/transcripts`).then(response => response.ok ? response.json() : null).then(data => {
      if (!active || !data?.items?.length) return
      const saved = data.items.map(item => ({ ...item, id:item.id, name:item.title || item.name, date:item.createdAt ? `${new Intl.DateTimeFormat('en-IN', { dateStyle:'medium', timeStyle:'short', timeZone:'UTC' }).format(new Date(item.createdAt))} UTC` : '-', duration:durationLabel(item.durationSeconds), status:item.status || 'Ready', text:item.text || item.transcript || '', segments:item.segments || [], tags:item.tags || [], highlights:item.highlights || [] }))
      setRecords(current => { const local = new Map(current.map(row => [row.id, row])); return [...saved.map(item => ({ ...item, ...(local.get(item.id) || {}) })), ...current.filter(row => !saved.some(item => item.id === row.id))] })
    }).catch(() => {})
    return () => { active = false }
  }, [apiUrl])
  useEffect(() => {
    if (!editing || !selectedId) return
    const timer = setTimeout(() => setRecords(rows => rows.map(row => row.id === selectedId ? { ...row, text:draft, transcript:draft } : row)), 650)
    return () => clearTimeout(timer)
  }, [draft, editing, selectedId])
  useEffect(() => {
    const onKey = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') { event.preventDefault(); setPage('Search'); setTimeout(() => searchRef.current?.focus(), 0) }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); const current = selectedRef.current; if (editing && current) setRecords(rows => rows.map(row => row.id === current.id ? { ...row, text:draft, transcript:draft } : row)); showNotice('Edits saved') }
      const current = selectedRef.current
      if (event.code === 'Space' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName) && audioRef.current && current && mediaSources[current.id]) { event.preventDefault(); if (audioRef.current.paused) audioRef.current.play(); else audioRef.current.pause() }
      if (event.key === 'Escape') { setEditing(false); setDragging(false) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [editing, draft, mediaSources])

  const updateRecord = (id, changes) => setRecords(rows => rows.map(row => row.id === id ? { ...row, ...changes } : row))
  const allFolders = [...new Set([...records.map(record => record.folder).filter(Boolean), ...(JSON.parse(localStorage.getItem('saywise-folders') || '[]'))])]
  const filtered = useMemo(() => records.filter(record => {
    if ((record.status === 'Deleted') !== showTrash) return false
    const term = query.trim().toLowerCase()
    if (term && !`${record.name} ${record.title || ''} ${record.text} ${(record.tags || []).join(' ')}`.toLowerCase().includes(term)) return false
    if (filterLanguage !== 'all' && record.language !== filterLanguage) return false
    if (filterStatus !== 'all' && record.status !== filterStatus) return false
    if (filterFolder !== 'all' && (record.folder || '') !== filterFolder) return false
    if (favoritesOnly && !record.favorite) return false
    if (bookmarksOnly && !record.bookmark) return false
    if (filterDate !== 'all') { const age = dateAnchor - new Date(record.createdAt || 0).getTime(); if (filterDate === 'today' && age > 86400000) return false; if (filterDate === 'week' && age > 7 * 86400000) return false; if (filterDate === 'month' && age > 30 * 86400000) return false }
    return true
  }), [records, query, filterLanguage, filterStatus, filterFolder, filterDate, showTrash, favoritesOnly, bookmarksOnly, dateAnchor])
  const totalSeconds = liveRecords.reduce((sum, record) => sum + (record.durationSeconds || 0), 0)
  const storageBytes = liveRecords.reduce((sum, record) => sum + (record.sourceBytes || 0), 0)
  const recent = [...liveRecords].filter(record => record.lastOpened).sort((a, b) => new Date(b.lastOpened) - new Date(a.lastOpened)).slice(0, 4)

  function openTranscript(record) { setSelectedId(record.id); setPage('Transcripts'); setEditing(false); if (record.status !== 'Deleted') updateRecord(record.id, { lastOpened:new Date().toISOString() }) }
  function saveEdit() { if (!selected) return; updateRecord(selected.id, { text:draft, transcript:draft }); setEditing(false); showNotice('Transcript saved automatically') }
  function startEdit() { setDraft(selected?.text || ''); setEditing(true) }
  function downloadExport(format) {
    if (!selected) return
    const name = (selected.name || 'transcript').replace(/[\\/:*?"<>|]/g, '_')
    const segments = selected.segments || []
    if (format === 'txt') return saveBlob(new Blob([selected.text || ''], { type:'text/plain;charset=utf-8' }), `${name}.txt`)
    if (format === 'srt' || format === 'vtt') {
      if (!segments.length) return showNotice('This transcript has no timing data; subtitles cannot be created without timestamps.')
      const body = segments.map((segment, index) => `${format === 'srt' ? `${index + 1}\n` : ''}${timecode(segment.startMs, format === 'srt')} --> ${timecode(segment.endMs, format === 'srt')}\n${segment.text}`).join('\n\n')
      return saveBlob(new Blob([format === 'vtt' ? `WEBVTT\n\n${body}` : body], { type:'text/plain;charset=utf-8' }), `${name}.${format}`)
    }
    if (format === 'docx') {
      const paragraphs = (selected.text || '').split(/\n+/).map(line => `<w:p><w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`).join('')
      const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>${esc(selected.name)}</w:t></w:r></w:p>${paragraphs}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`
      const blob = zipStore([['[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],['_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],['word/document.xml',documentXml]])
      return saveBlob(blob, `${name}.docx`)
    }
    const printWindow = window.open('', '_blank')
    if (!printWindow) return showNotice('Allow pop-ups to print or save as PDF.')
    printWindow.document.write(`<html><head><title>${esc(selected.name)}</title><style>body{font:12pt/1.6 Arial,sans-serif;margin:2cm}h1{font-size:18pt;color:#40378a}pre{white-space:pre-wrap;font:inherit}</style></head><body><h1>${esc(selected.name)}</h1><p>${esc(selected.date || '')}  /  ${esc(languageName(selected.language))}</p><pre>${esc(selected.text)}</pre><script>onload=()=>print()</script></body></html>`); printWindow.document.close()
  }
  function addFolder() { const name = window.prompt('Folder name'); if (!name?.trim()) return; const folders = JSON.parse(localStorage.getItem('saywise-folders') || '[]'); if (!folders.includes(name.trim())) localStorage.setItem('saywise-folders', JSON.stringify([...folders, name.trim()])); showNotice(`Folder â€œ${name.trim()}â€ created`) }
  function addTag() { const tag = newTag.trim(); if (!tag || !selected) return; updateRecord(selected.id, { tags:[...new Set([...(selected.tags || []), tag])] }); setNewTag('') }
  function replaceText() { if (!selected || !replaceFind) return; const next = selected.text.split(replaceFind).join(replaceWith); updateRecord(selected.id, { text:next, transcript:next }); setDraft(next); showNotice('Find and replace complete') }
  function highlightSelection() { const phrase = window.getSelection()?.toString().trim(); if (!phrase || !selected) return showNotice('Select text in the transcript first.'); updateRecord(selected.id, { highlights:[...new Set([...(selected.highlights || []), phrase])] }); showNotice('Sentence highlighted') }
  function seekFraction(fraction) { if (audioRef.current) audioRef.current.currentTime = fraction * (audioRef.current.duration || 0) }
  function upload(file) {
    if (!file) return
    const item = { id:`local-${Date.now()}`, name:file.name.replace(/\.[^.]+$/, ''), date:'Just now', createdAt:new Date().toISOString(), duration:'-', durationSeconds:0, sourceBytes:file.size, status:'Processing', text:'Transcription is processing.', tags:[], highlights:[], favorite:false, bookmark:false }
    const src = URL.createObjectURL(file); setMediaSources(current => ({ ...current, [item.id]:src })); setSourceFiles(current => ({ ...current, [item.id]:file })); setRecords(rows => [item, ...rows]); setSelectedId(item.id); setPage('Transcripts'); setProgress(0); showNotice(`Uploading ${file.name}`)
    const body = new FormData(); body.append('file', file); body.append('language', language)
    const xhr = new XMLHttpRequest(); xhr.open('POST', `${apiUrl.replace(/\/$/, '')}/transcribe`)
    xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)) }
    xhr.onerror = () => fail('Could not connect to the transcription API.')
    xhr.onload = () => {
      let result = {}; try { result = JSON.parse(xhr.responseText) } catch {}
      if (xhr.status < 200 || xhr.status >= 300) return fail(result.detail || 'The transcription request failed.')
      const ready = { ...item, ...result, id:result.id, title:result.title || result.name || item.name, name:result.title || result.name || item.name, status:'Ready', text:result.text || result.transcript || '', segments:result.segments || [], date:result.createdAt ? new Intl.DateTimeFormat('en-IN', { dateStyle:'medium', timeStyle:'short', timeZone:'UTC' }).format(new Date(result.createdAt)) + ' UTC' : 'Just now', duration:durationLabel(result.durationSeconds || 0), sourceBytes:file.size, lastOpened:new Date().toISOString() }
      setRecords(rows => rows.map(row => row.id === item.id ? ready : row)); setMediaSources(current => { const next = { ...current, [ready.id]:src }; delete next[item.id]; return next }); setSourceFiles(current => { const next = { ...current, [ready.id]:file }; delete next[item.id]; return next }); setSelectedId(ready.id); setProgress(100); showNotice('Transcription complete')
    }
    xhr.send(body)
    function fail(message) { updateRecord(item.id, { status:'Unavailable', text:message }); setProgress(0); showNotice(message) }
  }

  return <div className={`app-shell ${darkMode ? 'dark' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={event => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files?.[0]) }}>
    {dragging && <div className="drop-overlay">Drop an audio or video file to transcribe</div>}
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><span/><span/><span/></div><span>saywise</span></div><div className="workspace"><div className="workspace-icon">S</div><div><b>Studio workspace</b><small>Free plan</small></div><span className="chevron"></span></div><div className="nav-label">WORKSPACE</div><nav>{[['Overview','grid'],['Search','search'],['Transcripts','file']].map(([label,icon])=><button key={label} className={`nav-item ${page===label?'active':''}`} onClick={()=>setPage(label)}><Icon name={icon}/>{label}{label==='Transcripts'&&<span className="nav-count">{liveRecords.length}</span>}</button>)}</nav><div className="sidebar-bottom"><button className="nav-item" onClick={()=>setPage('Settings')}><Icon name="settings"/>Settings</button><div className="upgrade"><div className="spark"></div><b>Transcript tools</b><p>Search, edit and organize your recordings.</p><button onClick={()=>setPage('Transcripts')}>Open library </button></div><div className="profile"><div className="avatar">S</div><div><b>Shruthi</b><small>Personal account</small></div><span className="dots"> /  /  / </span></div></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><button className="shortcut" onClick={() => { setPage('Search'); setTimeout(() => searchRef.current?.focus(), 0) }}><Icon name="search"/><span>Quick search</span><kbd>Ctrl F</kbd></button><button className="help" onClick={() => showNotice('Shortcuts: Ctrl+F search  /  Space play/pause  /  Ctrl+S save')}>?</button><div className="mini-avatar">S</div></div></header>
      <div className="content">
        {page === 'Overview' && <><section className="welcome"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Saywise Transcript Studio <span></span></h1><p>Your conversations, organized and ready when you are.</p></div><div className="upload-tools"><select aria-label="Transcription language" value={language} onChange={event => { setLanguage(event.target.value); localStorage.setItem('saywise-language', event.target.value) }}>{languages.map(([code,name]) => <option key={code} value={code}>{name}</option>)}</select>{['te','hi'].includes(language) && <small className="upload-limit">First 30 sec only</small>}<label className="primary-btn"><Icon name="upload"/> Upload audio<input ref={fileInput} type="file" accept="audio/*,video/*" onChange={event => upload(event.target.files?.[0])}/></label></div></section>
          <section className="stats"><div className="stat-card"><div className="stat-title">TOTAL TRANSCRIPTS</div><div className="stat-number">{liveRecords.length}<small> recordings</small></div><div className="stat-foot">{liveRecords.filter(item => item.status === 'Ready').length} ready  /  {liveRecords.filter(item => item.status === 'Processing').length} processing</div></div><div className="stat-card"><div className="stat-title">AUDIO PROCESSED</div><div className="stat-number">{(totalSeconds / 3600).toFixed(1)}<small> hours</small></div><div className="stat-foot">From available transcript metadata</div></div><div className="stat-card"><div className="stat-title">SOURCE FILES</div><div className="stat-number">{(storageBytes / (1024 * 1024)).toFixed(1)}<small> MB</small></div><div className="stat-foot">Uploaded in this browser session</div></div></section>
          <div className="section-heading"><div><h2>Recently opened</h2><p>Your latest transcripts.</p></div><button className="text-btn" onClick={() => setPage('Transcripts')}>View library </button></div>{recent.length ? <section className="table-card">{recent.map((record,index) => <button className="table-row recent-row" key={record.id} onClick={() => openTranscript(record)}><div className="record-name"><div className={`doc-icon color-${index%3}`}><Icon name="file"/></div><div><b>{record.name}</b><small>{record.language ? languageName(record.language) : 'Transcript'}</small></div></div><span>{record.date}</span><span>{record.duration || durationLabel(record.durationSeconds)}</span><span className={`pill ${record.status==='Ready'?'':'pill-processing'}`}>{record.status}</span></button>)}</section> : <div className="empty">No recently opened transcripts yet. Upload a recording to get started.</div>}</>}
        {page === 'Search' && <><div className="page-title"><div className="eyebrow">YOUR LIBRARY</div><h1>Search conversations</h1><p>Find matching words across your transcripts.</p></div><div className="search-box"><Icon name="search"/><input ref={searchRef} autoFocus placeholder="Search transcripts..." value={query} onChange={event => setQuery(event.target.value)}/><kbd>Ctrl F</kbd></div><div className="search-results"><div className="result-summary">{query ? `${filtered.length} matches` : 'Recent transcripts'}</div>{filtered.map(record => <button className="result-card" key={record.id} onClick={() => openTranscript(record)}><div className="doc-icon color-0"><Icon name="file"/></div><div><b><HighlightedText text={record.name} query={query}/></b><small><HighlightedText text={record.text.slice(0, 280)} query={query}/></small><span>{record.date}  /  {record.duration}</span></div><span className="open-arrow"></span></button>)}{!filtered.length && <div className="empty">No matching transcripts. Try another search.</div>}</div></>}
        {page === 'Transcripts' && <><div className="page-title library-title"><div><div className="eyebrow">YOUR LIBRARY</div><h1>{showTrash ? 'Trash' : 'Transcripts'}</h1><p>Every conversation, all in one place.</p></div><div className="upload-tools"><select aria-label="Transcription language" value={language} onChange={event => { setLanguage(event.target.value); localStorage.setItem('saywise-language', event.target.value) }}>{languages.map(([code,name]) => <option key={code} value={code}>{name}</option>)}</select>{['te','hi'].includes(language) && <small className="upload-limit">First 30 sec only</small>}<label className="primary-btn"><Icon name="upload"/> Upload audio<input ref={fileInput} type="file" accept="audio/*,video/*" onChange={event => upload(event.target.files?.[0])}/></label></div></div>
          <div className="management-toolbar"><select aria-label="Filter language" value={filterLanguage} onChange={event => setFilterLanguage(event.target.value)}><option value="all">All languages</option>{languages.map(([code,name]) => <option key={code} value={code}>{name}</option>)}</select><select aria-label="Filter date" value={filterDate} onChange={event => setFilterDate(event.target.value)}><option value="all">Any date</option><option value="today">Today</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option></select><select aria-label="Filter status" value={filterStatus} onChange={event => setFilterStatus(event.target.value)}><option value="all">Any status</option><option>Ready</option><option>Processing</option><option>Unavailable</option></select><select aria-label="Filter folder" value={filterFolder} onChange={event => setFilterFolder(event.target.value)}><option value="all">All folders</option><option value="">Unfiled</option>{allFolders.map(folder => <option key={folder}>{folder}</option>)}</select><button className="filter-btn" onClick={() => setShowTrash(value => !value)}>{showTrash ? 'Back to library' : `Trash (${records.filter(record => record.status === 'Deleted').length})`}</button><button className="filter-btn" onClick={addFolder}>+ Folder</button><button className="filter-btn" onClick={() => setFavoritesOnly(value => !value)}>{favoritesOnly ? '★ Favorites' : 'Favorites'}</button><button className="filter-btn" onClick={() => setBookmarksOnly(value => !value)}>{bookmarksOnly ? '🔖 Bookmarks' : 'Bookmarks'}</button></div>
          <div className="library-layout"><div className="library-list"><div className="list-toolbar"><div className="search-inline"><Icon name="search"/><input placeholder="Filter transcripts" value={query} onChange={event => setQuery(event.target.value)}/></div><button className="filter-btn" onClick={() => setShowTrash(value => !value)}>{showTrash ? 'Library' : 'Filter'}</button></div>{filtered.map(record => <button key={record.id} className={`library-item ${selectedId===record.id?'selected':''}`} onClick={() => openTranscript(record)}><div className={`doc-icon ${record.favorite?'favorite-icon':'color-0'}`}>{record.favorite?'â˜…':<Icon name="file"/>}</div><div><b>{record.name}</b><small>{record.date || 'Just now'}  /  {record.duration || '-'}</small><small>{record.folder || 'Unfiled'}{record.tags?.length ? `  /  ${record.tags.join(', ')}` : ''}</small></div><span className={`pill ${record.status==='Ready'?'':'pill-processing'}`}>{record.status}</span></button>)}{!filtered.length && <div className="empty">No transcripts match these filters.</div>}</div>
            <div className="transcript-panel">{selected ? <><div className="transcript-top"><div>{editing ? <input className="rename-input" aria-label="Transcript name" value={selected.name} onChange={event => updateRecord(selected.id, { name:event.target.value, title:event.target.value })}/> : <h2>{selected.name}</h2>}<p>{selected.date || 'Just now'} <span> / </span> {selected.duration || durationLabel(selected.durationSeconds)} <span> / </span> <i className={`status-dot ${selected.status==='Ready'?'ready':'processing'}`}/>{selected.status}{selected.language && <span>  /  {languageName(selected.language)}</span>}{selected.truncated && <span>  /  first 30 seconds only</span>}</p></div><div className="detail-actions"><button className="icon-button" title="Rename" onClick={() => { const name = window.prompt('Rename transcript', selected.name); if (name?.trim()) updateRecord(selected.id, { name:name.trim(), title:name.trim() }) }}>Rename</button><button className="icon-button" title="Favourite" onClick={() => updateRecord(selected.id, { favorite:!selected.favorite })}>{selected.favorite ? 'â˜…' : '*'}</button><button className="icon-button" title="Bookmark" onClick={() => updateRecord(selected.id, { bookmark:!selected.bookmark })}>{selected.bookmark ? 'Bookmark' : 'Bookmark'}</button><button className="icon-button" title="Delete" onClick={() => { if (showTrash) { updateRecord(selected.id, { status:selected.deletedStatus || 'Ready', deletedStatus:undefined }); setShowTrash(false); showNotice('Restored transcript') } else if (window.confirm(`Move ${selected.name} to trash?`)) { updateRecord(selected.id, { status:'Deleted', deletedStatus:selected.status }); setSelectedId(''); showNotice('Moved to trash') } }}>{showTrash ? 'Restore' : 'Delete'}</button></div></div>
              <div className="transcript-meta"><span>TRANSCRIPT</span><span className="meta-actions">{editing ? <><button onClick={() => { setDraft(selected.text); setEditing(false) }}>Cancel</button><button onClick={saveEdit}>Save</button></> : <><button onClick={startEdit}>Edit</button><button onClick={highlightSelection}>Highlight selection</button><div className="export-menu"><select aria-label="Export transcript" defaultValue="" onChange={event => { if (event.target.value) downloadExport(event.target.value); event.target.value = '' }}><option value="" disabled>Export</option><option value="txt">TXT</option><option value="docx">DOCX</option><option value="pdf">PDF / Print</option><option value="srt">SRT subtitles</option><option value="vtt">VTT subtitles</option></select></div></>}</span></div>
              <div className="transcript-tools"><select aria-label="Folder" value={selected.folder || ''} onChange={event => updateRecord(selected.id, { folder:event.target.value })}><option value="">Unfiled</option>{allFolders.map(folder => <option key={folder}>{folder}</option>)}</select><form onSubmit={event => { event.preventDefault(); addTag() }}><input aria-label="Add tag" placeholder="Add tag" value={newTag} onChange={event => setNewTag(event.target.value)}/><button type="submit">Add</button></form>{(selected.tags || []).map(tag => <button className="tag-chip" key={tag} title="Remove tag" onClick={() => updateRecord(selected.id, { tags:selected.tags.filter(value => value !== tag) })}>{tag} x</button>)}</div>
              <div className="find-replace"><input aria-label="Find text" placeholder="Find in transcript" value={replaceFind} onChange={event => setReplaceFind(event.target.value)}/><input aria-label="Replace text" placeholder="Replace with" value={replaceWith} onChange={event => setReplaceWith(event.target.value)}/><button onClick={replaceText}>Replace all</button></div>
              <div className="transcript-body"><div className="speaker"><div className="speaker-avatar">S</div><div><b>Speaker 1</b><small>00:00</small></div></div>{editing ? <textarea className="transcript-editor" aria-label="Edit transcript text" value={draft} onChange={event => setDraft(event.target.value)}/> : <p className="transcript-copy"><HighlightedText text={selected.text} highlights={selected.highlights} query={query}/></p>}{selected.segments?.length > 0 && <div className="segments-list">{selected.segments.map((segment,index) => <button className={playhead >= segment.startMs && playhead <= segment.endMs ? 'active' : ''} key={`${segment.startMs}-${index}`} onClick={() => { if (audioRef.current) { audioRef.current.currentTime = segment.startMs / 1000; audioRef.current.play() } }}><time>{timecode(segment.startMs, false).slice(0,8)}</time><span><HighlightedText text={segment.text} highlights={selected.highlights} query={query}/></span></button>)}</div>}<label className="notes-label">Personal notes<textarea value={selected.notes || ''} onChange={event => updateRecord(selected.id, { notes:event.target.value })} placeholder="Add private notes about this recording..."/></label>{selected.status === 'Unavailable' && sourceFiles[selected.id] && <button className="filter-btn" onClick={() => upload(sourceFiles[selected.id])}>Retry transcription</button>}</div>
              <div className="audio-player"><Waveform src={mediaSources[selected.id]} onSeek={fraction => seekFraction(fraction)}/>{mediaSources[selected.id] ? <audio ref={audioRef} src={mediaSources[selected.id]} controls onTimeUpdate={event => setPlayhead(Math.round(event.currentTarget.currentTime * 1000))}/> : <div className="audio-missing">Audio is available while this page session is open. Upload it again to play after a refresh.</div>}<div className="player-controls"><button onClick={() => { if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10) }}>-10 sec</button><button onClick={() => { if (audioRef.current) audioRef.current.currentTime += 10 }}>+10 sec</button><label>Speed <select defaultValue="1" onChange={event => { if (audioRef.current) audioRef.current.playbackRate = Number(event.target.value) }}><option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></label></div></div>
            </> : <div className="empty">Choose a transcript to view it.</div>}</div></div></>}
        {page === 'Settings' && <><div className="page-title"><div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Manage the workspace appearance and backend connection.</p></div><div className="settings-card"><div className="settings-icon"></div><div><h3>Appearance</h3><p>Switch between the purple and white workspace and a dark theme.</p><button className="save-btn" onClick={() => setDarkMode(value => !value)}>{darkMode ? 'Use light mode' : 'Use dark mode'}</button></div></div><div className="settings-card"><div className="settings-icon"></div><div><h3>Backend connection</h3><p>Set the API endpoint used for transcription.</p><label className="setting-label">API base URL</label><input className="settings-input" value={apiUrl} onChange={event => setApiUrl(event.target.value)} placeholder="http://localhost:8000"/><small>Saved in this browser only. Existing backend storage integrations remain unchanged.</small></div><button className="save-btn" onClick={() => { localStorage.setItem('saywise-api-url', apiUrl); setNotice('API address saved') }}>Save settings</button></div><div className="settings-card"><div><h3>Keyboard shortcuts</h3><p><kbd>Ctrl+F</kbd> Search  /  <kbd>Space</kbd> Play/pause  /  <kbd>Ctrl+S</kbd> Save edits  /  <kbd>Esc</kbd> Close editor</p></div></div></>}
      </div></main>{notice && <div className="toast" role="status">OK &nbsp;{notice}{progress > 0 && progress < 100 ? ` ${progress}%` : ''}</div>}
  </div>
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    getCurrentUser()
      .then(() => setAuthenticated(true))
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false))
  }, [])

  const path = window.location.pathname

 if (path === '/signup') {
  return <SignupPage />
}

if (path === '/login' || path === '/') {
  return <LoginPage />
}

  if (path === '/workspace') {
    if (checking) return <p>Checking your account...</p>
    if (!authenticated) {
      window.location.replace('/login')
      return null
    }
    return <Workspace />
  }

  return <LoginPage />
}

