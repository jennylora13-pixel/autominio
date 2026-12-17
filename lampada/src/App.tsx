import { useEffect } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import TabBar from './components/TabBar'
import Paywall from './components/Paywall'
import Today from './pages/Today'
import Chat from './pages/Chat'
import Conversations from './pages/Conversations'
import Prayers from './pages/Prayers'
import ThemePrayer from './pages/ThemePrayer'
import Settings from './pages/Settings'
import Search from './pages/Search'
import Onboarding from './pages/Onboarding'
import { useStore } from './store'
import { useTheme } from './lib/useTheme'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    // the chat scrolls itself to the last message
    if (!pathname.startsWith('/conversa/')) window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function MainLayout({ theme }: { theme: ReturnType<typeof useTheme> }) {
  return (
    <div className="app">
      <Outlet context={theme} />
      <TabBar />
      <Paywall />
    </div>
  )
}

export default function App() {
  const theme = useTheme()
  const { data } = useStore()
  if (!data.profile) return <Onboarding />
  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<MainLayout theme={theme} />}>
          <Route path="/" element={<Today />} />
          <Route path="/buscar" element={<Search />} />
          <Route path="/conversa/:id?" element={<Chat />} />
          <Route path="/conversas" element={<Conversations />} />
          <Route path="/oracoes" element={<Prayers />} />
          <Route path="/oracoes/:themeId" element={<ThemePrayer />} />
          <Route path="/ajustes" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
