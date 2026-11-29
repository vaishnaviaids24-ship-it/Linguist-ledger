import { useState, useRef, useEffect } from 'react'
import { nlpAPI } from '../api'
import { useAvatar } from '../context/AvatarContext'

const STORAGE_KEY = 'll_chat'

const INITIAL_MSG = {
  role: 'ai',
  text: "Hi! Tell me about a transaction or ask about your spending in plain English.\n\ne.g. \"Paid 500 for groceries\" · \"Got TV for 18000\" · \"How much did I spend this month?\"",
}


function loadMessages() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : [INITIAL_MSG]
  } catch {
    return [INITIAL_MSG]
  }
}

function saveMessages(msgs) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(msgs))
  } catch {}
}


/* ── Query Sandbox ──────────────────────────────────────────── */
function QuerySandbox({ result }) {
  if (!result) return null
  const fmt = (n) => `₹${parseFloat(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const fmtDate = (ts) =>
    new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

  // ── BREAKDOWN view
  if (result.type === 'breakdown') {
    const { by_category = [], total } = result
    const max = Math.max(...by_category.map(r => r.total), 1)
    return (
      <div className="query-sandbox">
        <div className="sandbox-header">
          <div className="sandbox-stats">
            <span className="sandbox-stat">
              <span className="sandbox-stat-label">Categories</span>
              <span className="sandbox-stat-val">{by_category.length}</span>
            </span>
            <span className="sandbox-divider" />
            <span className="sandbox-stat">
              <span className="sandbox-stat-label">Total Spent</span>
              <span className="sandbox-stat-val accent">{fmt(total)}</span>
            </span>
          </div>
          <span className="sandbox-badge">By Category</span>
        </div>
        {by_category.length === 0 ? (
          <div className="sandbox-empty">No spending data found.</div>
        ) : (
          <div style={{ padding: '0.75rem 1rem' }}>
            {by_category.map((row) => (
              <div key={row.category} className="sandbox-cat-row">
                <div className="sandbox-cat-meta">
                  <span className="cat-pill">{row.category}</span>
                  <span className="sandbox-cat-right">
                    <span className="sandbox-cat-count">{row.count} txn{row.count !== 1 ? 's' : ''}</span>
                    <span className="amount-debit">{fmt(row.total)}</span>
                  </span>
                </div>
                <div className="sandbox-bar-track">
                  <div className="sandbox-bar-fill" style={{ width: `${Math.round((row.total / max) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── TRANSACTION LIST view
  const { type, total, count, transactions = [] } = result
  return (
    <div className="query-sandbox">
      <div className="sandbox-header">
        <div className="sandbox-stats">
          <span className="sandbox-stat">
            <span className="sandbox-stat-label">Transactions</span>
            <span className="sandbox-stat-val">{count}</span>
          </span>
          <span className="sandbox-divider" />
          <span className="sandbox-stat">
            <span className="sandbox-stat-label">Total</span>
            <span className="sandbox-stat-val accent">{fmt(total)}</span>
          </span>
        </div>
        <span className="sandbox-badge">Query Result</span>
      </div>
      {(type === 'list' || transactions.length > 0) && (
        <div className="sandbox-table-wrap">
          <table className="sandbox-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="mono muted">{fmtDate(t.timestamp)}</td>
                  <td className="truncate">{t.description || '—'}</td>
                  <td><span className="cat-pill">{t.category}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <span className={t.transaction_type === 'Debit' ? 'amount-debit' : 'amount-credit'}>
                      {fmt(t.amount)}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${t.transaction_type === 'Debit' ? 'debit' : 'credit'}`}>
                      {t.transaction_type}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {count > transactions.length && (
            <div className="sandbox-more">+ {count - transactions.length} more transaction(s) not shown</div>
          )}
        </div>
      )}
      {type === 'list' && transactions.length === 0 && (
        <div className="sandbox-empty">No matching transactions found.</div>
      )}
    </div>
  )
}

/* ── Speech Synthesis ───────────────────────────────────────── */

/* ── Main Component ─────────────────────────────────────────── */
export default function ChatConsole({ onTransactionSaved }) {
  const [messages, setMessages]   = useState(loadMessages)
  const [input, setInput]         = useState('')
  const [loading, setLoading]     = useState(false)
  const [recording, setRecording] = useState(false)
  const [speechNotice, setSpeechNotice] = useState(null)
  const msgsRef  = useRef(null)
  const inputRef = useRef(null)
  const mediaRef = useRef(null)
  const { setAvatarState } = useAvatar()

  // Persist to sessionStorage
  useEffect(() => { saveMessages(messages) }, [messages])

  useEffect(() => () => {
    mediaRef.current?.abort?.()
  }, [])

  // Auto-scroll
  useEffect(() => {
    if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight
  }, [messages])

  const send = async (text) => {
    const msg = (text || input).trim()
    if (!msg || loading) return
    setInput('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    setMessages(prev => [...prev, { role: 'user', text: msg }])
    setLoading(true)
    setMessages(prev => [...prev, { role: 'ai', text: 'Analysing…', type: 'thinking' }])

    try {
      const { data } = await nlpAPI.send(msg)
      setMessages(prev => {
        const copy = [...prev]
        const idx  = copy.findLastIndex(m => m.type === 'thinking')
        if (idx >= 0) {
          copy[idx] = {
            role: 'ai',
            text: data.response,
            type: data.intent === 'record' ? 'success' : data.intent === 'query' ? 'query' : '',
            meta: data.intent === 'record' && data.transaction_id ? `#${data.transaction_id} saved` : null,
            queryResult: data.intent === 'query' ? data.query_result : null,
          }
        }
        return copy
      })

      // 🤖 Push state to avatar tab (avatar will speak)
      setAvatarState({ isSpeaking: true, lastMessage: data.response, lastIntent: data.intent })

      if (data.intent === 'record' && data.transaction_saved) onTransactionSaved?.()
    } catch (err) {
      setMessages(prev => {
        const copy = [...prev]
        const idx  = copy.findLastIndex(m => m.type === 'thinking')
        if (idx >= 0) copy[idx] = {
          role: 'ai',
          text: err.response?.data?.detail || 'Server error. Is the backend running?',
          type: 'error',
        }
        return copy
      })
    } finally {
      setLoading(false)
      // Avatar goes back to idle after a short delay
      setTimeout(() => setAvatarState(s => ({ ...s, isSpeaking: false })), 3500)
    }
  }

  const handleKey = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  const autoResize = e => {
    e.target.style.height = 'auto'
    e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'
  }

  const toggleMic = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSpeechNotice({ message: 'Speech recognition is not supported in this browser. Try Chrome or Edge.', error: true })
      return
    }
    if (!window.isSecureContext && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      setSpeechNotice({ message: 'Microphone access requires a secure HTTPS connection.', error: true })
      return
    }
    if (recording) {
      setSpeechNotice({ message: 'Listening stopped.', error: false })
      mediaRef.current?.stop()
      setRecording(false)
      return
    }

    const rec = new SpeechRecognition()
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onstart = () => {
      setRecording(true)
      setSpeechNotice({ message: 'Listening… speak now.', error: false })
    }
    rec.onresult = event => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim()
      if (!transcript) {
        setSpeechNotice({ message: 'No speech was detected. Tap the microphone and try again.', error: true })
        return
      }
      setInput(transcript)
      setSpeechNotice({ message: 'Transcript ready. Review it, then send.', error: false })
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.style.height = 'auto'
          inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 100) + 'px'
        }
      })
    }
    rec.onerror = event => {
      const messages = {
        'audio-capture': 'No microphone was found. Connect a microphone and try again.',
        'network': 'Speech recognition could not reach its service. Check your internet connection.',
        'no-speech': 'No speech was detected. Tap the microphone and try again.',
        'not-allowed': 'Microphone access was denied. Allow it in your browser settings.',
        'service-not-allowed': 'Speech recognition is blocked by this browser or device.',
      }
      if (event.error !== 'aborted') {
        setSpeechNotice({
          message: messages[event.error] || `Speech recognition failed (${event.error}).`,
          error: true,
        })
      }
      setRecording(false)
    }
    rec.onnomatch = () => {
      setSpeechNotice({ message: 'I could not recognize that speech. Try again.', error: true })
    }
    rec.onend = () => {
      setRecording(false)
      mediaRef.current = null
      setSpeechNotice(current => current?.message === 'Listening… speak now.'
        ? { message: 'No speech was captured. Tap the microphone and try again.', error: true }
        : current)
    }
    mediaRef.current = rec
    setSpeechNotice({ message: 'Starting microphone…', error: false })
    setRecording(true)
    try {
      rec.start()
    } catch (error) {
      mediaRef.current = null
      setRecording(false)
      setSpeechNotice({
        message: error.name === 'NotAllowedError'
          ? 'Microphone access was denied. Allow it in your browser settings.'
          : `Could not start speech recognition (${error.name}).`,
        error: true,
      })
    }
  }

  const clearChat = () => {
    const fresh = [INITIAL_MSG]
    setMessages(fresh)
    saveMessages(fresh)
  }

  return (
    <div className="chat-container">
      <div className="chat-header">
        <div className="status-dot" />
        <div className="chat-header-info">
          <div className="chat-title">Ledger AI</div>
          <div className="chat-sub">natural language · always listening</div>
        </div>
        <button className="btn-clear-chat" onClick={clearChat} title="Clear chat">Clear</button>
      </div>

      {/* ── Messages ── */}
      <div className="chat-messages" ref={msgsRef}>
        {messages.map((m, i) => (
          <div key={i}>
            <div className={`bubble ${m.role}${m.type ? ' ' + m.type : ''}`} style={{ whiteSpace: 'pre-line' }}>
              {m.text}
            </div>
            {m.meta && (
              <div className="bubble-meta" style={{ textAlign: m.role === 'user' ? 'right' : 'left' }}>
                {m.meta}
              </div>
            )}
            {m.queryResult && <QuerySandbox result={m.queryResult} />}
          </div>
        ))}
      </div>

      {/* ── Input Row ── */}
      {speechNotice && (
        <div className={`speech-status${speechNotice.error ? ' error' : ''}`} role="status" aria-live="polite">
          {speechNotice.message}
        </div>
      )}
      <div className="chat-input-row">
        <textarea
          ref={inputRef}
          className="chat-textarea"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          onInput={autoResize}
          placeholder="e.g. Paid 200 on lunch · Got TV for 18000 · How much spent this month?"
          rows={1}
        />
        <button className={`mic-btn${recording ? ' recording' : ''}`} onClick={toggleMic} title="Voice input">
          {recording ? '⏹' : '🎤'}
        </button>
        <button className="btn-send" onClick={() => send()} disabled={loading || !input.trim()}>
          {loading ? '…' : 'Send →'}
        </button>
      </div>
    </div>
  )
}
