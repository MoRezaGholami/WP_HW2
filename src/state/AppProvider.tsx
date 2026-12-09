import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { syncClozeSource } from '@/domain/cloze'
import { cardsForDeck, countDueCards } from '@/domain/due'
import { createId } from '@/domain/ids'
import { reviewFlashcard, type LeitnerTransition } from '@/domain/leitner'
import {
  assertDeckExists,
  normalizeName,
  validateCardFields,
  validateDeckName,
} from '@/domain/validation'
import { cloneCard, cloneSession, type SessionHistoryEntry } from '@/domain/undo'
import { getCurrentCardId } from '@/domain/session'
import { parseImportJson, serializeExport } from '@/storage/importExport'
import { loadAppData, saveAppData } from '@/storage/localStorage'
import {
  applyAnswer,
  applyEarlyEnd,
  applyReveal,
  applyWrittenAdvance,
  applyWrittenSubmit,
  startOrResumeSession,
  type SessionStartResult,
} from '@/state/sessionActions'
import type { AppData, AppSettings, ClozeSource, Deck, Flashcard, StudyMode } from '@/types'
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
  getClozeSourcesForDeck: (deckId: string) => ClozeSource[]
  createCloze: (deckId: string, text: string) => ActionResult & { sourceId?: string }
  updateCloze: (sourceId: string, text: string) => ActionResult
  deleteCloze: (sourceId: string) => ActionResult
  reviewCard: (cardId: string, correct: boolean, at?: Date) => ReviewResult
  startSession: (deckId: string, mode?: StudyMode) => SessionStartResult
  revealCurrentAnswer: () => ActionResult
  answerCurrent: (
    correct: boolean,
    timedOut?: boolean,
    options?: { fromRedo?: boolean },
  ) => ActionResult & { finished?: boolean }
  endSession: () => ActionResult
  canUndo: boolean
  canRedo: boolean
  undoLastAnswer: () => ActionResult
  redoLastAnswer: () => ActionResult & { finished?: boolean }
  submitWritten: (userAnswer: string) => ActionResult
  advanceWritten: () => ActionResult & { finished?: boolean }
  exportJson: () => string
  importJson: (text: string) => ActionResult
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
  /** Not persisted — cleared on reload / session end by design. */
  const [undoStack, setUndoStack] = useState<SessionHistoryEntry[]>([])
  const [redoStack, setRedoStack] = useState<SessionHistoryEntry[]>([])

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

        const clozeSources = prev.clozeSources.filter((source) => {
          if (!existing.cloze || source.id !== existing.cloze.sourceId) {
            return true
          }
          return nextCards.some((card) => card.cloze?.sourceId === source.id)
        })

        return {
          ...prev,
          cards: nextCards,
          clozeSources,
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

  const getClozeSourcesForDeck = useCallback(
    (deckId: string) => data.clozeSources.filter((source) => source.deckId === deckId),
    [data.clozeSources],
  )

  const createCloze = useCallback(
    (deckId: string, text: string): ActionResult & { sourceId?: string } => {
      const exists = assertDeckExists(data.decks, deckId)
      if (!exists.ok) {
        return exists
      }

      const synced = syncClozeSource({
        deckId,
        text,
        existingSource: null,
        existingCards: data.cards,
      })
      if ('error' in synced) {
        return { ok: false, message: synced.error }
      }

      const timestamp = nowIso()
      setData((prev) => ({
        ...prev,
        clozeSources: [...prev.clozeSources, synced.source],
        cards: [...prev.cards, ...synced.cards],
        decks: prev.decks.map((deck) =>
          deck.id === deckId ? { ...deck, updatedAt: timestamp } : deck,
        ),
      }))

      return { ok: true, sourceId: synced.source.id }
    },
    [data.cards, data.decks],
  )

  const updateCloze = useCallback(
    (sourceId: string, text: string): ActionResult => {
      const existingSource = data.clozeSources.find((source) => source.id === sourceId)
      if (!existingSource) {
        return { ok: false, message: 'منبع جای‌خالی پیدا نشد.' }
      }

      const synced = syncClozeSource({
        deckId: existingSource.deckId,
        text,
        existingSource,
        existingCards: data.cards,
      })
      if ('error' in synced) {
        return { ok: false, message: synced.error }
      }

      const timestamp = nowIso()
      const nextIds = new Set(synced.cards.map((card) => card.id))

      setData((prev) => {
        const withoutSourceCards = prev.cards.filter((card) => card.cloze?.sourceId !== sourceId)
        const nextCards = [...withoutSourceCards, ...synced.cards]

        let activeSession = prev.activeSession
        if (activeSession) {
          const cardIds = activeSession.cardIds.filter((id) => {
            const wasFromSource = prev.cards.some(
              (card) => card.id === id && card.cloze?.sourceId === sourceId,
            )
            return !wasFromSource || nextIds.has(id)
          })
          if (cardIds.length === 0) {
            activeSession = null
          } else if (cardIds.length !== activeSession.cardIds.length) {
            const currentCardId = activeSession.cardIds[activeSession.currentIndex]
            const nextIndex = Math.max(0, cardIds.indexOf(currentCardId ?? ''))
            activeSession = {
              ...activeSession,
              cardIds,
              currentIndex: nextIndex === -1 ? 0 : Math.min(nextIndex, cardIds.length - 1),
              answers: activeSession.answers.filter((answer) => cardIds.includes(answer.cardId)),
            }
          }
        }

        return {
          ...prev,
          clozeSources: prev.clozeSources.map((source) =>
            source.id === sourceId ? synced.source : source,
          ),
          cards: nextCards,
          decks: prev.decks.map((deck) =>
            deck.id === existingSource.deckId ? { ...deck, updatedAt: timestamp } : deck,
          ),
          activeSession,
        }
      })

      return { ok: true }
    },
    [data.cards, data.clozeSources],
  )

  const deleteCloze = useCallback(
    (sourceId: string): ActionResult => {
      const existingSource = data.clozeSources.find((source) => source.id === sourceId)
      if (!existingSource) {
        return { ok: false, message: 'منبع جای‌خالی پیدا نشد.' }
      }

      const timestamp = nowIso()
      setData((prev) => {
        const removedIds = new Set(
          prev.cards.filter((card) => card.cloze?.sourceId === sourceId).map((card) => card.id),
        )
        const nextCards = prev.cards.filter((card) => card.cloze?.sourceId !== sourceId)

        let activeSession = prev.activeSession
        if (activeSession) {
          const cardIds = activeSession.cardIds.filter((id) => !removedIds.has(id))
          if (cardIds.length === 0) {
            activeSession = null
          } else if (cardIds.length !== activeSession.cardIds.length) {
            const currentCardId = activeSession.cardIds[activeSession.currentIndex]
            const nextIndex = Math.max(0, cardIds.indexOf(currentCardId ?? ''))
            activeSession = {
              ...activeSession,
              cardIds,
              currentIndex: nextIndex === -1 ? 0 : Math.min(nextIndex, cardIds.length - 1),
              answers: activeSession.answers.filter((answer) => !removedIds.has(answer.cardId)),
            }
          }
        }

        return {
          ...prev,
          clozeSources: prev.clozeSources.filter((source) => source.id !== sourceId),
          cards: nextCards,
          decks: prev.decks.map((deck) =>
            deck.id === existingSource.deckId ? { ...deck, updatedAt: timestamp } : deck,
          ),
          activeSession,
        }
      })

      return { ok: true }
    },
    [data.clozeSources],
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

  const clearHistory = useCallback(() => {
    setUndoStack([])
    setRedoStack([])
  }, [])

  const startSession = useCallback(
    (deckId: string, mode?: StudyMode): SessionStartResult => {
      const resolvedMode = mode ?? (data.settings.defaultTimedMode ? 'timed' : 'normal')
      const result = startOrResumeSession(data, deckId, resolvedMode)
      if (!result.ok) {
        return result
      }
      if (!result.resumed) {
        clearHistory()
        setData((prev) => ({
          ...prev,
          activeSession: result.session,
          lastResult: null,
        }))
      }
      return result
    },
    [clearHistory, data],
  )

  const revealCurrentAnswer = useCallback((): ActionResult => {
    let outcome: ActionResult = { ok: true }
    setData((prev) => {
      const next = applyReveal(prev)
      if ('error' in next) {
        outcome = { ok: false, message: next.error }
        return prev
      }
      return next
    })
    return outcome
  }, [])

  const answerCurrent = useCallback(
    (
      correct: boolean,
      timedOut = false,
      options?: { fromRedo?: boolean },
    ): ActionResult & { finished?: boolean } => {
      let outcome: ActionResult & { finished?: boolean } = { ok: true, finished: false }
      setData((prev) => {
        const session = prev.activeSession
        if (!session || session.phase === 'finished') {
          outcome = { ok: false, message: 'جلسه فعالی وجود ندارد.' }
          return prev
        }

        const cardId = getCurrentCardId(session)
        const card = cardId ? prev.cards.find((item) => item.id === cardId) : undefined
        const canRecordUndo = session.mode === 'normal' && Boolean(card)

        const next = applyAnswer(prev, correct, timedOut)
        if ('error' in next) {
          outcome = { ok: false, message: next.error }
          return prev
        }

        if (canRecordUndo && card) {
          setUndoStack((stack) => [
            ...stack,
            {
              card: cloneCard(card),
              session: cloneSession(session),
              correct,
              timedOut,
            },
          ])
          if (!options?.fromRedo) {
            setRedoStack([])
          }
        }

        if (next.activeSession === null) {
          setUndoStack([])
          setRedoStack([])
        }

        outcome = { ok: true, finished: next.activeSession === null }
        return next
      })
      return outcome
    },
    [],
  )

  const undoLastAnswer = useCallback((): ActionResult => {
    if (data.activeSession?.mode !== 'normal') {
      return { ok: false, message: 'بازگردانی فقط در جلسه عادی فعال است.' }
    }
    const entry = undoStack[undoStack.length - 1]
    if (!entry || !data.activeSession) {
      return { ok: false, message: 'چیزی برای بازگردانی نیست.' }
    }

    setUndoStack((stack) => stack.slice(0, -1))
    setRedoStack((stack) => [
      ...stack,
      {
        card: cloneCard(
          data.cards.find((card) => card.id === entry.card.id) ?? entry.card,
        ),
        session: cloneSession(data.activeSession!),
        correct: entry.correct,
        timedOut: entry.timedOut,
      },
    ])
    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((card) => (card.id === entry.card.id ? entry.card : card)),
      activeSession: entry.session,
    }))
    return { ok: true }
  }, [data.activeSession, data.cards, undoStack])

  const redoLastAnswer = useCallback((): ActionResult & { finished?: boolean } => {
    if (data.activeSession?.mode !== 'normal') {
      return { ok: false, message: 'اعمال دوباره فقط در جلسه عادی فعال است.' }
    }
    const entry = redoStack[redoStack.length - 1]
    if (!entry) {
      return { ok: false, message: 'چیزی برای اعمال دوباره نیست.' }
    }

    setRedoStack((stack) => stack.slice(0, -1))
    return answerCurrent(entry.correct, entry.timedOut, { fromRedo: true })
  }, [answerCurrent, data.activeSession?.mode, redoStack])

  const submitWritten = useCallback((userAnswer: string): ActionResult => {
    let outcome: ActionResult = { ok: true }
    setData((prev) => {
      const next = applyWrittenSubmit(prev, userAnswer)
      if ('error' in next) {
        outcome = { ok: false, message: next.error }
        return prev
      }
      return next
    })
    return outcome
  }, [])

  const advanceWritten = useCallback((): ActionResult & { finished?: boolean } => {
    let outcome: ActionResult & { finished?: boolean } = { ok: true, finished: false }
    setData((prev) => {
      const next = applyWrittenAdvance(prev)
      if ('error' in next) {
        outcome = { ok: false, message: next.error }
        return prev
      }
      outcome = { ok: true, finished: next.activeSession === null }
      return next
    })
    return outcome
  }, [])

  const endSession = useCallback((): ActionResult => {
    let outcome: ActionResult = { ok: true }
    setData((prev) => {
      const next = applyEarlyEnd(prev)
      if ('error' in next) {
        outcome = { ok: false, message: next.error }
        return prev
      }
      return next
    })
    clearHistory()
    return outcome
  }, [clearHistory])

  const exportJson = useCallback(() => serializeExport(data), [data])

  const importJson = useCallback((text: string): ActionResult => {
    const parsed = parseImportJson(text)
    if (!parsed.ok) {
      return { ok: false, message: parsed.message }
    }

    setData((prev) => ({
      ...prev,
      decks: parsed.decks,
      cards: parsed.cards,
      clozeSources: parsed.clozeSources,
      activeSession: null,
      lastResult: null,
    }))

    return { ok: true }
  }, [])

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
      getClozeSourcesForDeck,
      createCloze,
      updateCloze,
      deleteCloze,
      reviewCard,
      startSession,
      revealCurrentAnswer,
      answerCurrent,
      endSession,
      canUndo: undoStack.length > 0 && data.activeSession?.mode === 'normal',
      canRedo: redoStack.length > 0 && data.activeSession?.mode === 'normal',
      undoLastAnswer,
      redoLastAnswer,
      submitWritten,
      advanceWritten,
      exportJson,
      importJson,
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
      getClozeSourcesForDeck,
      createCloze,
      updateCloze,
      deleteCloze,
      reviewCard,
      startSession,
      revealCurrentAnswer,
      answerCurrent,
      endSession,
      undoStack.length,
      redoStack.length,
      undoLastAnswer,
      redoLastAnswer,
      submitWritten,
      advanceWritten,
      exportJson,
      importJson,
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
