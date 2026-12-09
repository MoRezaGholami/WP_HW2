import type { Flashcard, StudySession } from '@/types'

/** Ephemeral (not persisted) snapshot for Undo/Redo in normal study sessions. */
export interface SessionHistoryEntry {
  card: Flashcard
  session: StudySession
  correct: boolean
  timedOut: boolean
}

export function cloneCard(card: Flashcard): Flashcard {
  return {
    ...card,
    cloze: card.cloze ? { ...card.cloze } : undefined,
  }
}

export function cloneSession(session: StudySession): StudySession {
  return {
    ...session,
    cardIds: [...session.cardIds],
    answers: session.answers.map((answer) => ({ ...answer })),
  }
}
