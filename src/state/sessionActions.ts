import {
  advanceWrittenCard,
  allCardsForDeck,
  answerCurrentCard,
  buildSessionResult,
  createStudySession,
  dueCardsForDeck,
  endSessionEarly,
  findNearestNextReviewAt,
  getCurrentCardId,
  revealAnswer,
  submitWrittenAnswer,
} from '@/domain/session'
import type { AppData, Flashcard, StudyMode, StudySession } from '@/types'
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
      if (data.activeSession.mode === mode) {
        return { ok: true, session: data.activeSession, resumed: true }
      }
      return {
        ok: false,
        message: 'یک جلسه ناتمام با حالت دیگر برای این مجموعه وجود دارد. ابتدا آن را تمام کنید.',
      }
    }
    return {
      ok: false,
      message: 'یک جلسه ناتمام دیگر وجود دارد. ابتدا آن را تمام یا ترک کنید.',
    }
  }

  if (mode === 'written') {
    const deckCards = allCardsForDeck(data.cards, deckId)
    if (deckCards.length === 0) {
      return { ok: false, message: 'این مجموعه کارتی برای آزمون نوشتاری ندارد.' }
    }
    const session = createStudySession(deckId, deckCards, mode, now)
    if (!session) {
      return { ok: false, message: 'شروع آزمون ممکن نبود.' }
    }
    return { ok: true, session, resumed: false }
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
    const lastResult = buildSessionResult(result.session, result.cards)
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

export function applyWrittenSubmit(
  data: AppData,
  userAnswer: string,
  now: Date = new Date(),
): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'آزمون فعالی وجود ندارد.' }
  }

  const result = submitWrittenAnswer({
    session: data.activeSession,
    cards: data.cards,
    userAnswer,
    now,
  })
  if ('error' in result) {
    return { error: result.error }
  }

  return {
    ...data,
    activeSession: result.session,
  }
}

export function applyWrittenAdvance(
  data: AppData,
  now: Date = new Date(),
): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'آزمون فعالی وجود ندارد.' }
  }

  const nextSession = advanceWrittenCard(data.activeSession, now)
  if ('error' in nextSession) {
    return { error: nextSession.error }
  }

  if (nextSession.phase === 'finished') {
    return {
      ...data,
      activeSession: null,
      lastResult: buildSessionResult(nextSession, data.cards),
    }
  }

  return {
    ...data,
    activeSession: nextSession,
  }
}

export function applyEarlyEnd(data: AppData, now: Date = new Date()): AppData | { error: string } {
  if (!data.activeSession || data.activeSession.phase === 'finished') {
    return { error: 'جلسه فعالی وجود ندارد.' }
  }

  const ended = endSessionEarly(data.activeSession, now)
  const lastResult = buildSessionResult(ended, data.cards)

  return {
    ...data,
    activeSession: null,
    lastResult,
  }
}

export function reconcileSessionCards(
  data: AppData,
  cards: Flashcard[],
  now: Date,
): Pick<AppData, 'activeSession' | 'lastResult'> {
  const { activeSession: session, lastResult } = data
  if (!session) {
    return { activeSession: null, lastResult }
  }

  const availableIds = new Set(cards.map((card) => card.id))
  const cardIds = session.cardIds.filter((id) => availableIds.has(id))
  if (cardIds.length === session.cardIds.length) {
    return { activeSession: session, lastResult }
  }

  const answers = session.answers.filter((answer) => availableIds.has(answer.cardId))
  const correctCount = answers.filter((answer) => answer.correct).length
  const updated = {
    ...session,
    cardIds,
    answers,
    correctCount,
    incorrectCount: answers.length - correctCount,
    timedOutCount: answers.filter((answer) => answer.timedOut).length,
    boxChangedCount: answers.filter((answer) => answer.previousBox !== answer.nextBox).length,
  }

  const currentId = getCurrentCardId(session)
  const currentIndex = currentId === null ? -1 : cardIds.indexOf(currentId)
  if (currentIndex >= 0) {
    return { activeSession: { ...updated, currentIndex }, lastResult }
  }

  const answeredIds = new Set(answers.map((answer) => answer.cardId))
  const nextIndex = cardIds.findIndex((id) => !answeredIds.has(id))
  if (nextIndex >= 0) {
    return {
      activeSession: { ...updated, currentIndex: nextIndex, phase: 'question' },
      lastResult,
    }
  }

  return {
    activeSession: null,
    lastResult: cardIds.length ? buildSessionResult(endSessionEarly(updated, now), cards) : lastResult,
  }
}
