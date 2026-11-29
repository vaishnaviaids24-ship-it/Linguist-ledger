import { useState, useCallback } from 'react'
import Navbar from '../components/Navbar'
import ChatConsole from '../components/ChatConsole'
import TransactionsTable from '../components/TransactionsTable'
import Overview from '../components/Overview'
import AIAssistant from '../components/AIAssistant'
import { useAuth } from '../context/AuthContext'
import { useAvatar } from '../context/AvatarContext'

import BudgetThresholdPanel from '../components/BudgetThresholdPanel'

const TABS = [
  { id: 'assistant', label: 'AI Assistant', icon: '🤖' },
  { id: 'txns',      label: 'Transactions', icon: '📋' },
  { id: 'stats',     label: 'Overview',     icon: '📊' },
]

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('assistant')
  const [refreshKey, setRefreshKey] = useState(0)
  const { user } = useAuth()
  const { avatarState } = useAvatar()
  const [budgetStatus, setBudgetStatus] = useState('safe')

  const handleTransactionSaved = useCallback(() => {
    setRefreshKey(k => k + 1)
  }, [])

  return (
    <div className="app-layout">
      <Navbar />
      <div className="dash-layout">
        {/* SIDEBAR */}
        <aside className="sidebar">
          <div className="sidebar-label">Navigation</div>
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`sidebar-item${activeTab === tab.id ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span style={{ fontSize: 15 }}>{tab.icon}</span>
              {tab.label}
            </button>
          ))}

          <div className="sidebar-spacer" />

          <div className="sidebar-label">Account</div>
          <div style={{ padding: '0 10px 8px', fontFamily: 'var(--mono)', fontSize: '0.75rem', color: 'var(--muted)', lineHeight: 1.8 }}>
            <div>@{user?.username}</div>
            <div style={{ fontSize: '0.68rem', opacity: 0.7 }}>
              Since {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN') : '—'}
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <main className="main-scroll">
          {/* AI Assistant Hub — Split layout for Avatar + Chat + Budget */}
          <div className={`assistant-hub-wrapper${activeTab === 'assistant' ? ' active' : ' hidden'}`}>
            <div className="assistant-avatar-pane">
              <AIAssistant
                isSpeaking={avatarState.isSpeaking}
                lastMessage={avatarState.lastMessage}
                lastIntent={avatarState.lastIntent}
                budgetStatus={budgetStatus}
              />
            </div>
            <div className="assistant-controls-pane">
              <ChatConsole onTransactionSaved={handleTransactionSaved} />
              <BudgetThresholdPanel refreshKey={refreshKey} onBudgetStatusChange={setBudgetStatus} />
            </div>
          </div>

          {activeTab === 'txns' && (
            <TransactionsTable refreshKey={refreshKey} />
          )}
          {activeTab === 'stats' && (
            <Overview refreshKey={refreshKey} />
          )}
        </main>
      </div>
    </div>
  )
}
