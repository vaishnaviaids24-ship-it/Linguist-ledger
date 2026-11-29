import { useState, useEffect, useCallback } from 'react'
import { txAPI } from '../api'
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts'

const fmt = n => `₹${parseFloat(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

const PIE_COLORS = ['#c84b31','#2d5f3f','#b8860b','#3a5f8a','#7a4f8a','#5a7a3a','#8a5a3a','#3a8a7a','#8a3a5a','#5a3a8a']

export default function Overview({ refreshKey }) {
  const [stats, setStats]     = useState(null)
  const [txns, setTxns]       = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: s }, { data: t }] = await Promise.all([txAPI.stats(), txAPI.list({ limit: 200 })])
      setStats(s)
      setTxns(t)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  if (loading) return <div className="empty-state">Loading overview…</div>
  if (!stats)  return <div className="empty-state">Failed to load stats.</div>

  // Pie chart data
  const pieData = Object.entries(stats.by_category || {}).map(([name, value]) => ({ name, value }))

  // Monthly bar chart — last 6 months
  const monthlyMap = {}
  txns.forEach(t => {
    const d   = new Date(t.timestamp)
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
    if (!monthlyMap[key]) monthlyMap[key] = { month: key, Debit: 0, Credit: 0 }
    monthlyMap[key][t.transaction_type] += parseFloat(t.amount)
  })
  const monthlyData = Object.values(monthlyMap)
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6)
    .map(m => ({ ...m, month: m.month.slice(5) })) // keep MM only

  const maxCat = Math.max(...Object.values(stats.by_category || { x: 1 }), 1)

  return (
    <div>
      <div className="page-title">Overview</div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Spent</div>
          <div className="stat-val red">{fmt(stats.total_debit)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Received</div>
          <div className="stat-val green">{fmt(stats.total_credit)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Net Balance</div>
          <div className={`stat-val ${stats.net >= 0 ? 'green' : 'red'}`}>{fmt(stats.net)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Transactions</div>
          <div className="stat-val gold">{stats.count}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Monthly Bar Chart */}
        {monthlyData.length > 0 && (
          <div className="table-card" style={{ padding: '1.25rem' }}>
            <div className="section-title" style={{ marginBottom: '1rem' }}>Monthly Flow</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fontFamily: 'var(--mono)' }} />
                <YAxis tick={{ fontSize: 11, fontFamily: 'var(--mono)' }} tickFormatter={v => `₹${v}`} />
                <Tooltip formatter={(v, n) => [fmt(v), n]} contentStyle={{ fontFamily: 'var(--mono)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--mono)' }} />
                <Bar dataKey="Debit"  fill="#c84b31" radius={[3,3,0,0]} />
                <Bar dataKey="Credit" fill="#2d5f3f" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Spending Pie */}
        {pieData.length > 0 && (
          <div className="table-card" style={{ padding: '1.25rem' }}>
            <div className="section-title" style={{ marginBottom: '1rem' }}>Spending by Category</div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                  dataKey="value" paddingAngle={2}>
                  {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={v => [fmt(v)]} contentStyle={{ fontFamily: 'var(--mono)', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Category bars */}
      {pieData.length > 0 && (
        <div className="table-card" style={{ padding: '1.5rem' }}>
          <div className="section-title" style={{ marginBottom: '1.25rem' }}>Spending by Category</div>
          {Object.entries(stats.by_category).sort((a,b) => b[1]-a[1]).map(([cat, amt]) => (
            <div key={cat} className="cat-bar-row">
              <div className="cat-bar-label">
                <span>{cat}</span>
                <span>{fmt(amt)}</span>
              </div>
              <div className="cat-bar-track">
                <div className="cat-bar-fill" style={{ width: `${Math.round((amt / maxCat) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {pieData.length === 0 && (
        <div className="empty-state">No transactions yet. Use the chat to log your first one.</div>
      )}
    </div>
  )
}
