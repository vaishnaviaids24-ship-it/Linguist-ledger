import { createContext, useContext, useState } from 'react'

const AvatarCtx = createContext(null)

export function AvatarProvider({ children }) {
  const [avatarState, setAvatarState] = useState({
    isSpeaking: false,
    lastMessage: '',
    lastIntent: null,   // 'record' | 'query' | 'clarify' | null
  })

  return (
    <AvatarCtx.Provider value={{ avatarState, setAvatarState }}>
      {children}
    </AvatarCtx.Provider>
  )
}

export const useAvatar = () => useContext(AvatarCtx)
