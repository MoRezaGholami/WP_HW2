/**
 * Study session state machine (paper sketch):
 *
 *   [no session]
 *        | start (due cards exist)
 *        v
 *   question ----reveal----> answer
 *        ^                     |
 *        |                     | بلد بودم / بلد نبودم
 *        |                     | (persist card + stats)
 *        +----- next card <----+
 *                              |
 *                         no more cards
 *                              v
 *                          finished ----> result page
 *
 * Early exit from question/answer -> finished (unanswered cards unchanged).
 * Impossible: answer without current card; reveal when finished; double-answer same card.
 */

import { cardsForDeck, isCardDue } from '@/domain/due'
import { createId } from '@/domain/ids'
import { reviewFlashcard } from '@/domain/leitner'
import type {
  AppSettings,
  Flashcard,
  SessionAnswer,
  SessionResult,
  StudyMode,
  StudySession,
} from '@/types'

export function sortDueCardsOldestFirst(
  cards: readonly Flashcard[],
  now: Date = new Date(),
): Flashcard[] {
  return cards
    .filter((card) => isCardDue(card, now))
    .slice()
    .sort((a, b) => Date.parse(a.nextReviewAt) - Date.parse(b.nextReviewAt))
}

export function findNearestNextReviewAt(
  cards: readonly Flashcard[],
  now: Date = new Date(),
): string | null {
  const future = cards
    .map((card) => Date.parse(card.nextReviewAt))
    .filter((time) => !Number.isNaN(time) && time > now.getTime())
    .sort((a, b) => a - b)

  if (future.length === 0) {
    return null
  }

  return new Date(future[0]!).toISOString()
}

export function createStudySession(
  deckId: string,
  dueCards: readonly Flashcard[],
  mode: StudyMode,
  now: Date = new Date(),
): StudySession | null {
  if (dueCards.length === 0) {
    return null
  }

  return {
    id: createId('session'),
    deckId,
    mode,
    phase: 'question',
    cardIds: dueCards.map((card) => card.id),
    currentIndex: 0,
    answers: [],
    startedAt: now.toISOString(),
    endedAt: null,
    correctCount: 0,
    incorrectCount: 0,
    timedOutCount: 0,
    boxChangedCount: 0,
  }
}

export function getCurrentCardId(session: StudySession): string | null {
  if (session.phase === 'finished') {
    return null
  }
  return session.cardIds[session.currentIndex] ?? null
}

export function revealAnswer(session: StudySession): StudySession {
  if (session.phase !== 'question') {
    return session
  }
  return { ...session, phase: 'answer' }
}

export interface AnswerStepResult {
  session: StudySession
  cards: Flashcard[]
  finished: boolean
}

export function answerCurrentCard(options: {
  session: StudySession
  cards: Flashcard[]
  correct: boolean
  timedOut?: boolean
  settings: Pick<AppSettings, 'useMinuteIntervals'>
  now?: Date
}): AnswerStepResult | { error: string } {
  const { session, cards, correct, settings } = options
  const timedOut = options.timedOut ?? false
  const now = options.now ?? new Date()

  // Timed timeout from question phase is allowed (phase 6); otherwise require answer phase.
  const allowFromQuestion = timedOut && session.mode === 'timed' && session.phase === 'question'
  if (session.phase !== 'answer' && !allowFromQuestion) {
    return { error: 'هنوز پاسخ کارت نمایش داده نشده است.' }
  }

  const cardId = getCurrentCardId(session)
  if (!cardId) {
    return { error: 'کارت جاری وجود ندارد.' }
  }

  if (session.answers.some((answer) => answer.cardId === cardId)) {
    return { error: 'پاسخ این کارت قبلاً ثبت شده است.' }
  }

  const existing = cards.find((card) => card.id === cardId)
  if (!existing) {
    return { error: 'کارت پیدا نشد.' }
  }

  const { card, transition } = reviewFlashcard(existing, correct, settings, now)
  const answer: SessionAnswer = {
    cardId,
    correct,
    timedOut,
    answeredAt: now.toISOString(),
    previousBox: transition.previousBox,
    nextBox: transition.nextBox,
  }

  const nextIndex = session.currentIndex + 1
  const finished = nextIndex >= session.cardIds.length

  const nextSession: StudySession = {
    ...session,
    answers: [...session.answers, answer],
    correctCount: session.correctCount + (correct ? 1 : 0),
    incorrectCount: session.incorrectCount + (correct ? 0 : 1),
    timedOutCount: session.timedOutCount + (timedOut ? 1 : 0),
    boxChangedCount: session.boxChangedCount + (transition.boxChanged ? 1 : 0),
    currentIndex: finished ? session.currentIndex : nextIndex,
    phase: finished ? 'finished' : 'question',
    endedAt: finished ? now.toISOString() : null,
  }

  const nextCards = cards.map((item) => (item.id === cardId ? card : item))

  return { session: nextSession, cards: nextCards, finished }
}

export function endSessionEarly(
  session: StudySession,
  now: Date = new Date(),
): StudySession {
  if (session.phase === 'finished') {
    return session
  }
  return {
    ...session,
    phase: 'finished',
    endedAt: now.toISOString(),
  }
}

export function buildSessionResult(session: StudySession): SessionResult {
  const endedAt = session.endedAt ?? new Date().toISOString()
  const totalAnswered = session.answers.length
  const successPercent =
    totalAnswered === 0 ? 0 : Math.round((session.correctCount / totalAnswered) * 1000) / 10
  const durationMs = Math.max(0, Date.parse(endedAt) - Date.parse(session.startedAt))

  return {
    sessionId: session.id,
    deckId: session.deckId,
    mode: session.mode,
    correctCount: session.correctCount,
    incorrectCount: session.incorrectCount,
    timedOutCount: session.timedOutCount,
    boxChangedCount: session.boxChangedCount,
    totalAnswered,
    successPercent,
    durationMs,
    startedAt: session.startedAt,
    endedAt,
    writtenMistakes: [],
  }
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.floor(durationMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes === 0) {
    return `${seconds} ثانیه`
  }
  return `${minutes} دقیقه و ${seconds} ثانیه`
}

export function formatReviewTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function dueCardsForDeck(
  cards: readonly Flashcard[],
  deckId: string,
  now: Date = new Date(),
): Flashcard[] {
  return sortDueCardsOldestFirst(cardsForDeck(cards, deckId), now)
}
