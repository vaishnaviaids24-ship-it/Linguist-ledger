import { useState, useEffect, useCallback } from 'react'
import { txAPI } from '../api'

const fmt = n => `₹${parseFloat(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`

export default function BudgetThresholdPanel({ refreshKey, onBudgetStatusChange }) {
  const [threshold, setThreshold] = useState(() => {
    return parseFloat(localStorage.getItem('ll_budget_threshold')) || 20000
  })
  const [isEditing, setIsEditing] = useState(false)
  const [tempThreshold, setTempThreshold] = useState(threshold.toString())
  
  const [data, setData] = useState({ spent: 0, predicted: 0, status: 'safe', topCat: null })
  const [loading, setLoading] = useState(true)

  const analyzeBudget = useCallback(async () => {
    setLoading(true)
    try {
      // Fetch all transactions to filter for current month
      const { data: txns } = await txAPI.list({ limit: 500 })
      
      const now = new Date()
      const currentYear = now.getFullYear()
      const currentMonth = now.getMonth()
      const currentDay = now.getDate()
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate()
      
      let spent = 0
      const catTotals = {}
      
      txns.forEach(t => {
        const tDate = new Date(t.timestamp)
        if (t.transaction_type === 'Debit' && tDate.getFullYear() === currentYear && tDate.getMonth() === currentMonth) {
          spent += parseFloat(t.amount)
          catTotals[t.category] = (catTotals[t.category] || 0) + parseFloat(t.amount)
        }
      })
      
      const dailyAvg = spent / Math.max(1, currentDay)
      const predicted = dailyAvg * daysInMonth
      
      let status = 'safe'
      if (spent >= threshold) status = 'danger'
      else if (predicted >= threshold) status = 'warning'
      
      let topCat = null
      const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1])
      if (sortedCats.length > 0) topCat = { name: sortedCats[0][0], amount: sortedCats[0][1] }
      
      setData({ spent, predicted, status, topCat })
      if (onBudgetStatusChange) onBudgetStatusChange(status)
      
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [threshold, refreshKey, onBudgetStatusChange])

  useEffect(() => {
    analyzeBudget()
  }, [analyzeBudget])

  const handleSaveThreshold = () => {
    const val = parseFloat(tempThreshold)
    if (!isNaN(val) && val > 0) {
      setThreshold(val)
      localStorage.setItem('ll_budget_threshold', val.toString())
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSaveThreshold()
  }

  if (loading && data.spent === 0) return <div className="budget-panel loading">Analyzing budget...</div>

  const progress = Math.min((data.spent / threshold) * 100, 100)
  const isDanger = data.status === 'danger'
  const isWarning = data.status === 'warning'
  
  let headerText = "✅ Budget On Track"
  if (isDanger) headerText = "🚨 Budget Blown!"
  else if (isWarning) headerText = "⚠️ High Spending Risk"

  return (
    <div className={`budget-panel status-${data.status}`}>
      <div className="budget-header">
        <div className="budget-title">AI Budget Prediction</div>
      </div>
      
      <div className="budget-threshold-row">
        <div className="threshold-label">Monthly Limit:</div>
        {isEditing ? (
          <div className="threshold-edit-group">
            <input 
              type="number" 
              value={tempThreshold}
              onChange={e => setTempThreshold(e.target.value)}
              onKeyDown={handleKeyDown}
              className="threshold-input"
              autoFocus
            />
            <button onClick={handleSaveThreshold} className="btn-threshold-save">Save</button>
          </div>
        ) : (
          <div className="threshold-display" onClick={() => { setIsEditing(true); setTempThreshold(threshold.toString()) }}>
            {fmt(threshold)} <span className="edit-icon">✎</span>
          </div>
        )}
      </div>

      <div className="budget-progress-container">
        <div className="budget-progress-track">
          <div className={`budget-progress-fill ${data.status}`} style={{ width: `${progress}%` }} />
        </div>
        <div className="budget-stats-row">
          <span>Spent: {fmt(data.spent)}</span>
          <span className="budget-right-align">{progress.toFixed(1)}%</span>
        </div>
      </div>
      
      <div className={`budget-alert ${data.status}`}>
        <strong>{headerText}</strong>
        <p>
          {isDanger 
            ? `You have exceeded your monthly limit by ${fmt(data.spent - threshold)}!` 
            : `Predicted to spend ${fmt(data.predicted)} this month based on your current daily average.`}
        </p>
      </div>

      {data.topCat && (
        <div className="budget-insight">
          <span className="insight-icon">🔥</span>
          <div className="insight-text">
            Top spending category is <strong>{data.topCat.name}</strong> ({fmt(data.topCat.amount)}).
            {isWarning && " Consider reducing this to stay within budget."}
          </div>
        </div>
      )}
    </div>
  )
}
