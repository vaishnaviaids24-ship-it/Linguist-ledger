import { useState, useEffect, useCallback } from 'react'
import { txAPI } from '../api'

const fmt = (n) =>
  `₹${parseFloat(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fmtDate = (ts) => {
  const d = new Date(ts)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function TransactionsTable({ refreshKey }) {
  const [txns, setTxns]       = useState([])
  const [filter, setFilter]   = useState('all')
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = filter !== 'all' ? { transaction_type: filter } : {}
      const { data } = await txAPI.list(params)
      setTxns(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => { load() }, [load, refreshKey])

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transaction?')) return
    setDeleting(id)
    try {
      await txAPI.delete(id)
      setTxns(prev => prev.filter(t => t.id !== id))
    } catch (e) {
      alert('Could not delete.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <div className="section-header">
        <div className="page-title">Transactions</div>
        <button className="btn-refresh" onClick={load}>↻ Refresh</button>
      </div>

      <div className="tab-row">
        {['all', 'Debit', 'Credit'].map(f => (
          <button key={f} className={`tab-btn${filter === f ? ' active' : ''}`}
            onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f + 's'}
          </button>
        ))}
      </div>

      <div className="table-card">
        {loading ? (
          <div className="empty-state">Loading…</div>
        ) : txns.length === 0 ? (
          <div className="empty-state">
            No transactions yet. Add one via the Natural Language console →
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Type</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'center' }}>Del</th>
              </tr>
            </thead>
            <tbody>
              {txns.map(t => (
                <tr key={t.id}>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: '0.78rem', color: 'var(--muted)' }}>
                    {fmtDate(t.timestamp)}
                  </td>
                  <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.description || '—'}
                  </td>
                  <td><span className="cat-pill">{t.category}</span></td>
                  <td>
                    <span className={`badge badge-${t.transaction_type === 'Debit' ? 'debit' : 'credit'}`}>
                      {t.transaction_type}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className={t.transaction_type === 'Debit' ? 'amount-debit' : 'amount-credit'}>
                      {fmt(t.amount)}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      onClick={() => handleDelete(t.id)}
                      disabled={deleting === t.id}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--muted)', fontSize: '0.8rem', padding: '2px 6px',
                        borderRadius: '3px', transition: 'color 0.15s'
                      }}
                      onMouseOver={e => e.target.style.color = '#a32d2d'}
                      onMouseOut={e => e.target.style.color = 'var(--muted)'}
                    >
                      {deleting === t.id ? '…' : '✕'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {txns.length > 0 && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', color: 'var(--muted)', fontFamily: 'var(--mono)', textAlign: 'right' }}>
          {txns.length} transaction{txns.length !== 1 ? 's' : ''} shown
        </div>
      )}
    </div>
  )
}
