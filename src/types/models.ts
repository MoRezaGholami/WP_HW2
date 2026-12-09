/** Leitner box number: 1 (newest) through 5 (most learned). */
export type BoxNumber = 1 | 2 | 3 | 4 | 5

/** A collection of flashcards. */
export interface Deck {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

/**
 * A single flashcard.
 * New cards always start in box 1 with nextReviewAt <= now (immediately due).
 */
export interface Flashcard {
  id: string
  deckId: string
  question: string
  answer: string
  box: BoxNumber
  /** ISO timestamp — card is due when this instant is <= now. */
  nextReviewAt: string
  createdAt: string
  updatedAt: string
  /**
   * Optional cloze metadata. When set, this card was generated from a cloze source.
   * Unrelated cards leave this undefined.
   */
  cloze?: ClozeMeta
}

/** Links a generated cloze card back to its source text and blank index. */
export interface ClozeMeta {
  sourceId: string
  blankIndex: number
  /** Full cloze source, e.g. "پایتخت ایران ]]تهران[[ است" */
  sourceText: string
}

/** Shared cloze document that can expand into multiple flashcards. */
export interface ClozeSource {
  id: string
  deckId: string
  text: string
  createdAt: string
  updatedAt: string
}

export interface AppSettings {
  /** When true, Leitner intervals use minutes instead of days (for testing). */
  useMinuteIntervals: boolean
  /** Default study mode when starting a session from a deck. */
  defaultTimedMode: boolean
}

export type StudyPhase = 'question' | 'answer' | 'finished'

export type StudyMode = 'normal' | 'timed' | 'written'

/** One recorded answer inside an in-progress or finished session. */
export interface SessionAnswer {
  cardId: string
  correct: boolean
  /** True when timed mode ran out before the user answered. */
  timedOut: boolean
  answeredAt: string
  previousBox: BoxNumber
  nextBox: BoxNumber
  /** Present in written quiz mode. */
  userAnswer?: string
}

/**
 * At most one in-progress session is allowed.
 * Persisted so reload mid-session can resume from the same card.
 */
export interface StudySession {
  id: string
  deckId: string
  mode: StudyMode
  phase: StudyPhase
  /** Due card ids in review order (oldest nextReviewAt first). */
  cardIds: string[]
  /** Index of the current card in cardIds. */
  currentIndex: number
  answers: SessionAnswer[]
  startedAt: string
  /** Set when the session ends (natural finish or early exit). */
  endedAt: string | null
  correctCount: number
  incorrectCount: number
  timedOutCount: number
  boxChangedCount: number
}

/** Snapshot shown on the result page after a session ends. */
export interface SessionResult {
  sessionId: string
  deckId: string
  mode: StudyMode
  correctCount: number
  incorrectCount: number
  timedOutCount: number
  boxChangedCount: number
  totalAnswered: number
  successPercent: number
  /** Duration in milliseconds. */
  durationMs: number
  startedAt: string
  endedAt: string
  /** For written quiz: mistakes with expected vs actual answers. */
  writtenMistakes: WrittenMistake[]
}

export interface WrittenMistake {
  cardId: string
  question: string
  userAnswer: string
  correctAnswer: string
}

/** Canonical persisted app state in LocalStorage. */
export interface AppData {
  version: 1
  decks: Deck[]
  cards: Flashcard[]
  clozeSources: ClozeSource[]
  settings: AppSettings
  /** Null when no session is in progress. */
  activeSession: StudySession | null
  /** Last finished session summary for the result page. */
  lastResult: SessionResult | null
}

export const DEFAULT_SETTINGS: AppSettings = {
  useMinuteIntervals: false,
  defaultTimedMode: false,
}

export function createEmptyAppData(): AppData {
  return {
    version: 1,
    decks: [],
    cards: [],
    clozeSources: [],
    settings: { ...DEFAULT_SETTINGS },
    activeSession: null,
    lastResult: null,
  }
}
