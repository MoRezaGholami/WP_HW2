import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { cardsForDeck, countDueCards } from '@/domain/due'
import { createId } from '@/domain/ids'
import { reviewFlashcard, type LeitnerTransition } from '@/domain/leitner'
import {
  assertDeckExists,
  normalizeName,
  validateCardFields,
  validateDeckName,
} from '@/domain/validation'
import { loadAppData, saveAppData } from '@/storage/localStorage'
import type { AppData, AppSettings, Deck, Flashcard } from '@/types'
import { createEmptyAppData } from '@/types'

export type ActionResult = { ok: true } | { ok: false; message: string }
export type ReviewResult =
  | { ok: true; transition: LeitnerTransition; card: Flashcard }
  | { ok: false; message: string }

interface DeckSummary extends Deck {
  totalCards: number
  dueCards: number
}

interface AppContextValue {
  data: AppData
  ready: boolean
  storageWarning: string | null
  clearStorageWarning: () => void
  getDeck: (deckId: string) => Deck | undefined
  getDeckCards: (deckId: string) => Flashcard[]
  getDeckSummaries: () => DeckSummary[]
  createDeck: (name: string) => ActionResult & { deckId?: string }
  renameDeck: (deckId: string, name: string) => ActionResult
  deleteDeck: (deckId: string) => ActionResult
  createCard: (deckId: string, question: string, answer: string) => ActionResult & { cardId?: string }
  updateCard: (cardId: string, question: string, answer: string) => ActionResult
  deleteCard: (cardId: string) => ActionResult
  reviewCard: (cardId: string, correct: boolean, at?: Date) => ReviewResult
  updateSettings: (patch: Partial<AppSettings>) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function nowIso(): string {
  return new Date().toISOString()
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createEmptyAppData())
  const [ready, setReady] = useState(false)
  const [storageWarning, setStorageWarning] = useState<string | null>(null)

  useEffect(() => {
    const loaded = loadAppData()
    setData(loaded.data)
    if (!loaded.ok) {
      setStorageWarning(loaded.reason)
    } else if (loaded.recovered) {
      setStorageWarning('بخشی از دادهٔ ذخیره‌شده نامعتبر بود و پاکسازی شد.')
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) {
      return
    }
    const result = saveAppData(data)
    if (!result.ok) {
      setStorageWarning(result.reason)
    }
  }, [data, ready])

  const clearStorageWarning = useCallback(() => {
    setStorageWarning(null)
  }, [])

  const getDeck = useCallback(
    (deckId: string) => data.decks.find((deck) => deck.id === deckId),
    [data.decks],
  )

  const getDeckCards = useCallback(
    (deckId: string) => cardsForDeck(data.cards, deckId),
    [data.cards],
  )

  const getDeckSummaries = useCallback((): DeckSummary[] => {
    return data.decks.map((deck) => {
      const deckCards = cardsForDeck(data.cards, deck.id)
      return {
        ...deck,
        totalCards: deckCards.length,
        dueCards: countDueCards(deckCards),
      }
    })
  }, [data.cards, data.decks])

  const createDeck = useCallback(
    (name: string): ActionResult & { deckId?: string } => {
      const validation = validateDeckName(name, data.decks)
      if (!validation.ok) {
        return validation
      }

      const timestamp = nowIso()
      const deck: Deck = {
        id: createId('deck'),
        name: normalizeName(name),
        createdAt: timestamp,
        updatedAt: timestamp,
      }

      setData((prev) => ({
        ...prev,
        decks: [...prev.decks, deck],
      }))

      return { ok: true, deckId: deck.id }
    },
    [data.decks],
  )

  const renameDeck = useCallback(
    (deckId: string, name: string): ActionResult => {
      const exists = assertDeckExists(data.decks, deckId)
      if (!exists.ok) {
        return exists
      }

      const validation = validateDeckName(name, data.decks, { excludeDeckId: deckId })
      if (!validation.ok) {
        return validation
      }

      const timestamp = nowIso()
      setData((prev) => ({
        ...prev,
        decks: prev.decks.map((deck) =>
          deck.id === deckId
            ? { ...deck, name: normalizeName(name), updatedAt: timestamp }
            : deck,
        ),
      }))

      return { ok: true }
    },
    [data.decks],
  )

  const deleteDeck = useCallback(
    (deckId: string): ActionResult => {
      const exists = assertDeckExists(data.decks, deckId)
      if (!exists.ok) {
        return exists
      }

      setData((prev) => ({
        ...prev,
        decks: prev.decks.filter((deck) => deck.id !== deckId),
        cards: prev.cards.filter((card) => card.deckId !== deckId),
        clozeSources: prev.clozeSources.filter((source) => source.deckId !== deckId),
        activeSession:
          prev.activeSession?.deckId === deckId ? null : prev.activeSession,
        lastResult: prev.lastResult?.deckId === deckId ? null : prev.lastResult,
      }))

      return { ok: true }
    },
    [data.decks],
  )

  const createCard = useCallback(
    (deckId: string, question: string, answer: string): ActionResult & { cardId?: string } => {
      const exists = assertDeckExists(data.decks, deckId)
      if (!exists.ok) {
        return exists
      }

      const fields = validateCardFields(question, answer)
      if (!fields.ok) {
        return fields
      }

      const timestamp = nowIso()
      const card: Flashcard = {
        id: createId('card'),
        deckId,
        question: question.trim(),
        answer: answer.trim(),
        box: 1,
        nextReviewAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      }

      setData((prev) => ({
        ...prev,
        cards: [...prev.cards, card],
        decks: prev.decks.map((deck) =>
          deck.id === deckId ? { ...deck, updatedAt: timestamp } : deck,
        ),
      }))

      return { ok: true, cardId: card.id }
    },
    [data.decks],
  )

  const updateCard = useCallback(
    (cardId: string, question: string, answer: string): ActionResult => {
      const fields = validateCardFields(question, answer)
      if (!fields.ok) {
        return fields
      }

      const existing = data.cards.find((card) => card.id === cardId)
      if (!existing) {
        return { ok: false, message: 'کارت پیدا نشد.' }
      }

      const timestamp = nowIso()
      setData((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.id === cardId
            ? {
                ...card,
                question: question.trim(),
                answer: answer.trim(),
                updatedAt: timestamp,
              }
            : card,
        ),
        decks: prev.decks.map((deck) =>
          deck.id === existing.deckId ? { ...deck, updatedAt: timestamp } : deck,
        ),
      }))

      return { ok: true }
    },
    [data.cards],
  )

  const deleteCard = useCallback(
    (cardId: string): ActionResult => {
      const existing = data.cards.find((card) => card.id === cardId)
      if (!existing) {
        return { ok: false, message: 'کارت پیدا نشد.' }
      }

      const timestamp = nowIso()
      setData((prev) => {
        const nextCards = prev.cards.filter((card) => card.id !== cardId)
        let activeSession = prev.activeSession
        if (activeSession) {
          const cardIds = activeSession.cardIds.filter((id) => id !== cardId)
          if (cardIds.length === 0) {
            activeSession = null
          } else {
            const currentCardId = activeSession.cardIds[activeSession.currentIndex]
            const nextIndex =
              currentCardId === cardId
                ? Math.min(activeSession.currentIndex, cardIds.length - 1)
                : Math.max(0, cardIds.indexOf(currentCardId ?? ''))
            activeSession = {
              ...activeSession,
              cardIds,
              currentIndex: nextIndex === -1 ? 0 : nextIndex,
              answers: activeSession.answers.filter((answer) => answer.cardId !== cardId),
            }
          }
        }

        return {
          ...prev,
          cards: nextCards,
          decks: prev.decks.map((deck) =>
            deck.id === existing.deckId ? { ...deck, updatedAt: timestamp } : deck,
          ),
          activeSession,
        }
      })

      return { ok: true }
    },
    [data.cards],
  )

  const reviewCard = useCallback(
    (cardId: string, correct: boolean, at: Date = new Date()): ReviewResult => {
      const existing = data.cards.find((card) => card.id === cardId)
      if (!existing) {
        return { ok: false, message: 'کارت پیدا نشد.' }
      }

      const { card, transition } = reviewFlashcard(
        existing,
        correct,
        { useMinuteIntervals: data.settings.useMinuteIntervals },
        at,
      )

      setData((prev) => ({
        ...prev,
        cards: prev.cards.map((item) => (item.id === cardId ? card : item)),
        decks: prev.decks.map((deck) =>
          deck.id === existing.deckId ? { ...deck, updatedAt: card.updatedAt } : deck,
        ),
      }))

      return { ok: true, transition, card }
    },
    [data.cards, data.settings.useMinuteIntervals],
  )

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }))
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      ready,
      storageWarning,
      clearStorageWarning,
      getDeck,
      getDeckCards,
      getDeckSummaries,
      createDeck,
      renameDeck,
      deleteDeck,
      createCard,
      updateCard,
      deleteCard,
      reviewCard,
      updateSettings,
    }),
    [
      data,
      ready,
      storageWarning,
      clearStorageWarning,
      getDeck,
      getDeckCards,
      getDeckSummaries,
      createDeck,
      renameDeck,
      deleteDeck,
      createCard,
      updateCard,
      deleteCard,
      reviewCard,
      updateSettings,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within AppProvider')
  }
  return context
}
