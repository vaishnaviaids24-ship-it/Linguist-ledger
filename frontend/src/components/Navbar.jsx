import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <nav className="navbar">
      <div className="logo">Linguist&#8209;<em>Ledger</em></div>
      <div className="nav-right">
        {user && <span className="nav-user">@{user.username}</span>}
        {user && (
          <button className="btn-signout" onClick={handleLogout}>Sign out</button>
        )}
      </div>
    </nav>
  )
}
