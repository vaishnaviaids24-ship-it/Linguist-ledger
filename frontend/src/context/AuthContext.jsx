import { createContext, useContext, useState, useEffect } from 'react'
import { authAPI } from '../api'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const stored = localStorage.getItem('ll_user')
    const token  = localStorage.getItem('ll_token')
    if (stored && token) {
      setUser(JSON.parse(stored))
    }
    setLoading(false)
  }, [])

  const login = (token, userData) => {
    localStorage.setItem('ll_token', token)
    localStorage.setItem('ll_user', JSON.stringify(userData))
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem('ll_token')
    localStorage.removeItem('ll_user')
    sessionStorage.removeItem('ll_chat')
    setUser(null)
  }

  return (
    <AuthCtx.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
