import {
  answerCurrentCard,
  buildSessionResult,
  createStudySession,
  dueCardsForDeck,
  endSessionEarly,
  findNearestNextReviewAt,
  revealAnswer,
} from '@/domain/session'
import type { AppData, StudyMode, StudySession } from '@/types'
import { cardsForDeck } from '@/domain/due'

export type SessionStartResult =
  | { ok: true; session: StudySession; resumed: boolean }
  | { ok: false; message: string; nearestReviewAt?: string | null }

export function startOrResumeSession(
  data: AppData,
  deckId: string,
  mode: StudyMode,
  now: Date = new Date(),
): SessionStartResult {
  const deckExists = data.decks.some((deck) => deck.id === deckId)
  if (!deckExists) {
    return { ok: false, message: 'مجموعه پیدا نشد.' }
  }

  if (data.activeSession && data.activeSession.phase !== 'finished') {
    if (data.activeSession.deckId === deckId) {
      return { ok: true, session: data.activeSession, resumed: true }
    }
    return {
      ok: false,
      message: 'یک جلسه ناتمام دیگر وجود دارد. ابتدا آن را تمام یا ترک کنید.',
    }
  }

  const dueCards = dueCardsForDeck(data.cards, deckId, now)
  if (dueCards.length === 0) {
    const nearestReviewAt = findNearestNextReviewAt(cardsForDeck(data.cards, deckId), now)
    return {
      ok: false,
      message: 'کارت سررسیدشده‌ای برای این مجموعه نیست.',
      nearestReviewAt,
    }
  }

  const session = createStudySession(deckId, dueCards, mode, now)
  if (!session) {
    return { ok: false, message: 'شروع جلسه ممکن نبود.' }
  }

  return { ok: true, session, resumed: false }
}

export function applyReveal(data: AppData): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'جلسه فعالی وجود ندارد.' }
  }
  return {
    ...data,
    activeSession: revealAnswer(data.activeSession),
  }
}

export function applyAnswer(
  data: AppData,
  correct: boolean,
  timedOut = false,
  now: Date = new Date(),
): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'جلسه فعالی وجود ندارد.' }
  }

  const result = answerCurrentCard({
    session: data.activeSession,
    cards: data.cards,
    correct,
    timedOut,
    settings: data.settings,
    now,
  })

  if ('error' in result) {
    return { error: result.error }
  }

  if (result.finished) {
    const lastResult = buildSessionResult(result.session)
    return {
      ...data,
      cards: result.cards,
      activeSession: null,
      lastResult,
    }
  }

  return {
    ...data,
    cards: result.cards,
    activeSession: result.session,
  }
}

export function applyEarlyEnd(data: AppData, now: Date = new Date()): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'جلسه فعالی وجود ندارد.' }
  }

  const ended = endSessionEarly(data.activeSession, now)
  const lastResult = buildSessionResult(ended)

  return {
    ...data,
    activeSession: null,
    lastResult,
  }
}
