import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { AllCardsPage } from '@/pages/AllCardsPage'
import { DeckDetailPage } from '@/pages/DeckDetailPage'
import { DecksPage } from '@/pages/DecksPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SessionResultPage } from '@/pages/SessionResultPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { StudyPage } from '@/pages/StudyPage'
import { AppProvider } from '@/state/AppProvider'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DecksPage />} />
            <Route path="decks/:deckId" element={<DeckDetailPage />} />
            <Route path="decks/:deckId/study" element={<StudyPage />} />
            <Route path="decks/:deckId/result" element={<SessionResultPage />} />
            <Route path="cards" element={<AllCardsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="home" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
