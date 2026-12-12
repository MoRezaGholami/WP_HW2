import type {
  AppData,
  AppSettings,
  BoxNumber,
  ClozeMeta,
  ClozeSource,
  Deck,
  Flashcard,
  SessionAnswer,
  SessionResult,
  StudyMode,
  StudyPhase,
  StudySession,
  WrittenMistake,
} from '@/types'
import { DEFAULT_SETTINGS, createEmptyAppData } from '@/types'
import { buildClozeQuestion, validateClozeText } from '@/domain/cloze'
import { validateDeckName } from '@/domain/validation'

/**
 * Known LocalStorage read failure points:
 * 1. Missing key
 * 2. Invalid JSON text
 * 3. Root value is not a plain object
 * 4. Unknown / missing version
 * 5. decks / cards / clozeSources are not arrays
 * 6. Deck missing id/name
 * 7. Card missing box, invalid box, or bad nextReviewAt
 * 8. Orphan cards whose deckId does not exist
 * 9. Duplicate deck/card ids
 * 10. Broken activeSession / lastResult / settings shapes
 *
 * Strategy: salvage every valid item; drop invalid ones; never throw to UI.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5
}

function isStudyMode(value: unknown): value is StudyMode {
  return value === 'normal' || value === 'timed' || value === 'written'
}

function isStudyPhase(value: unknown): value is StudyPhase {
  return value === 'question' || value === 'answer' || value === 'finished'
}

function parseIsoDate(value: unknown, fallback: string): string {
  if (!isString(value)) {
    return fallback
  }
  const time = Date.parse(value)
  return Number.isNaN(time) ? fallback : value
}

function parseClozeMeta(value: unknown): ClozeMeta | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  if (!isString(value.sourceId) || !isString(value.sourceText) || !isNumber(value.blankIndex)) {
    return undefined
  }
  return {
    sourceId: value.sourceId,
    blankIndex: value.blankIndex,
    sourceText: value.sourceText,
  }
}

function parseDeck(value: unknown, nowIso: string): Deck | null {
  if (!isRecord(value) || !isString(value.id) || !isString(value.name)) {
    return null
  }
  const name = value.name.trim()
  if (name.length === 0 || value.id.trim().length === 0) {
    return null
  }
  return {
    id: value.id,
    name,
    createdAt: parseIsoDate(value.createdAt, nowIso),
    updatedAt: parseIsoDate(value.updatedAt, nowIso),
  }
}

function parseFlashcard(value: unknown, nowIso: string): Flashcard | null {
  if (!isRecord(value)) {
    return null
  }
  if (
    !isString(value.id) ||
    !isString(value.deckId) ||
    !isString(value.question) ||
    !isString(value.answer) ||
    !isBoxNumber(value.box)
  ) {
    return null
  }
  if (value.id.trim().length === 0 || value.deckId.trim().length === 0) {
    return null
  }
  if (value.question.trim().length === 0 || value.answer.trim().length === 0) {
    return null
  }

  const nextReviewAt = parseIsoDate(value.nextReviewAt, nowIso)
  const cloze = parseClozeMeta(value.cloze)

  const card: Flashcard = {
    id: value.id,
    deckId: value.deckId,
    question: value.question,
    answer: value.answer,
    box: value.box,
    nextReviewAt,
    createdAt: parseIsoDate(value.createdAt, nowIso),
    updatedAt: parseIsoDate(value.updatedAt, nowIso),
  }

  if (cloze) {
    card.cloze = cloze
  }

  return card
}

function parseClozeSource(value: unknown, nowIso: string): ClozeSource | null {
  if (!isRecord(value)) {
    return null
  }
  if (!isString(value.id) || !isString(value.deckId) || !isString(value.text)) {
    return null
  }
  if (value.id.trim().length === 0 || value.deckId.trim().length === 0) {
    return null
  }
  return {
    id: value.id,
    deckId: value.deckId,
    text: value.text,
    createdAt: parseIsoDate(value.createdAt, nowIso),
    updatedAt: parseIsoDate(value.updatedAt, nowIso),
  }
}

function parseSettings(value: unknown): AppSettings {
  if (!isRecord(value)) {
    return { ...DEFAULT_SETTINGS }
  }
  return {
    useMinuteIntervals: isBoolean(value.useMinuteIntervals)
      ? value.useMinuteIntervals
      : DEFAULT_SETTINGS.useMinuteIntervals,
    defaultTimedMode: isBoolean(value.defaultTimedMode)
      ? value.defaultTimedMode
      : DEFAULT_SETTINGS.defaultTimedMode,
  }
}

function parseSessionAnswer(value: unknown): SessionAnswer | null {
  if (!isRecord(value)) {
    return null
  }
  if (
    !isString(value.cardId) ||
    !isBoolean(value.correct) ||
    !isBoolean(value.timedOut) ||
    !isString(value.answeredAt) ||
    !isBoxNumber(value.previousBox) ||
    !isBoxNumber(value.nextBox)
  ) {
    return null
  }
  const answer: SessionAnswer = {
    cardId: value.cardId,
    correct: value.correct,
    timedOut: value.timedOut,
    answeredAt: parseIsoDate(value.answeredAt, new Date().toISOString()),
    previousBox: value.previousBox,
    nextBox: value.nextBox,
  }
  if (isString(value.userAnswer)) {
    answer.userAnswer = value.userAnswer
  }
  return answer
}

function parseStudySession(value: unknown, validCardIds: ReadonlySet<string>): StudySession | null {
  if (!isRecord(value)) {
    return null
  }
  if (
    !isString(value.id) ||
    !isString(value.deckId) ||
    !isStudyMode(value.mode) ||
    !isStudyPhase(value.phase) ||
    !Array.isArray(value.cardIds) ||
    !isNumber(value.currentIndex) ||
    !Array.isArray(value.answers) ||
    !isString(value.startedAt) ||
    !isNumber(value.correctCount) ||
    !isNumber(value.incorrectCount) ||
    !isNumber(value.timedOutCount) ||
    !isNumber(value.boxChangedCount)
  ) {
    return null
  }

  const cardIds = value.cardIds.filter(
    (id): id is string => isString(id) && validCardIds.has(id),
  )
  if (cardIds.length === 0) {
    return null
  }

  const answers = value.answers
    .map(parseSessionAnswer)
    .filter((answer): answer is SessionAnswer => answer !== null)

  const currentIndex = Math.min(Math.max(0, Math.trunc(value.currentIndex)), cardIds.length - 1)
  const endedAt =
    value.endedAt === null
      ? null
      : isString(value.endedAt)
        ? parseIsoDate(value.endedAt, new Date().toISOString())
        : null

  return {
    id: value.id,
    deckId: value.deckId,
    mode: value.mode,
    phase: value.phase === 'finished' ? 'finished' : value.phase,
    cardIds,
    currentIndex,
    answers,
    startedAt: parseIsoDate(value.startedAt, new Date().toISOString()),
    endedAt,
    correctCount: Math.max(0, Math.trunc(value.correctCount)),
    incorrectCount: Math.max(0, Math.trunc(value.incorrectCount)),
    timedOutCount: Math.max(0, Math.trunc(value.timedOutCount)),
    boxChangedCount: Math.max(0, Math.trunc(value.boxChangedCount)),
  }
}

function parseWrittenMistake(value: unknown): WrittenMistake | null {
  if (!isRecord(value)) {
    return null
  }
  if (
    !isString(value.cardId) ||
    !isString(value.question) ||
    !isString(value.userAnswer) ||
    !isString(value.correctAnswer)
  ) {
    return null
  }
  return {
    cardId: value.cardId,
    question: value.question,
    userAnswer: value.userAnswer,
    correctAnswer: value.correctAnswer,
  }
}

function parseSessionResult(value: unknown): SessionResult | null {
  if (!isRecord(value)) {
    return null
  }
  if (
    !isString(value.sessionId) ||
    !isString(value.deckId) ||
    !isStudyMode(value.mode) ||
    !isNumber(value.correctCount) ||
    !isNumber(value.incorrectCount) ||
    !isNumber(value.timedOutCount) ||
    !isNumber(value.boxChangedCount) ||
    !isNumber(value.totalAnswered) ||
    !isNumber(value.successPercent) ||
    !isNumber(value.durationMs) ||
    !isString(value.startedAt) ||
    !isString(value.endedAt) ||
    !Array.isArray(value.writtenMistakes)
  ) {
    return null
  }

  return {
    sessionId: value.sessionId,
    deckId: value.deckId,
    mode: value.mode,
    correctCount: Math.max(0, Math.trunc(value.correctCount)),
    incorrectCount: Math.max(0, Math.trunc(value.incorrectCount)),
    timedOutCount: Math.max(0, Math.trunc(value.timedOutCount)),
    boxChangedCount: Math.max(0, Math.trunc(value.boxChangedCount)),
    totalAnswered: Math.max(0, Math.trunc(value.totalAnswered)),
    successPercent: Math.max(0, value.successPercent),
    durationMs: Math.max(0, Math.trunc(value.durationMs)),
    startedAt: parseIsoDate(value.startedAt, new Date().toISOString()),
    endedAt: parseIsoDate(value.endedAt, new Date().toISOString()),
    writtenMistakes: value.writtenMistakes
      .map(parseWrittenMistake)
      .filter((item): item is WrittenMistake => item !== null),
  }
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>()
  const result: T[] = []
  for (const item of items) {
    if (seen.has(item.id)) {
      continue
    }
    seen.add(item.id)
    result.push(item)
  }
  return result
}

function matchesImportedFields(raw: unknown, parsed: object): boolean {
  if (!isRecord(raw)) {
    return false
  }
  return Object.entries(parsed).every(([key, value]) => {
    if (key === 'cloze' && isRecord(value)) {
      return matchesImportedFields(raw[key], value)
    }
    return raw[key] === value
  })
}

function hasImportDates(item: { createdAt: string; updatedAt: string; nextReviewAt?: string }): boolean {
  const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
  return (
    isoDateTime.test(item.createdAt) &&
    isoDateTime.test(item.updatedAt) &&
    (item.nextReviewAt === undefined || isoDateTime.test(item.nextReviewAt))
  )
}

export function parseImportCollections(
  rawDecks: readonly unknown[],
  rawCards: readonly unknown[],
  rawSources: readonly unknown[],
): Pick<AppData, 'decks' | 'cards' | 'clozeSources'> | null {
  const decks: Deck[] = []
  const deckIds = new Set<string>()
  for (const raw of rawDecks) {
    const deck = parseDeck(raw, '')
    if (
      !deck || !matchesImportedFields(raw, deck) || !hasImportDates(deck) ||
      deckIds.has(deck.id) || !validateDeckName(deck.name, decks).ok
    ) {
      return null
    }
    decks.push(deck)
    deckIds.add(deck.id)
  }

  const sources = new Map<string, { source: ClozeSource; answers: string[]; used: Set<number> }>()
  for (const raw of rawSources) {
    const source = parseClozeSource(raw, '')
    if (
      !source || !matchesImportedFields(raw, source) || !hasImportDates(source) ||
      sources.has(source.id) || !deckIds.has(source.deckId)
    ) {
      return null
    }
    const parsedText = validateClozeText(source.text)
    if (!parsedText.ok || parsedText.text !== source.text) {
      return null
    }
    sources.set(source.id, {
      source,
      answers: parsedText.blanks.map((blank) => blank.answer),
      used: new Set(),
    })
  }

  const cards: Flashcard[] = []
  const cardIds = new Set<string>()
  for (const raw of rawCards) {
    const card = parseFlashcard(raw, '')
    if (
      !card || !isRecord(raw) || !matchesImportedFields(raw, card) || !hasImportDates(card) ||
      cardIds.has(card.id) || !deckIds.has(card.deckId)
    ) {
      return null
    }
    if (card.cloze) {
      const { sourceId, sourceText, blankIndex } = card.cloze
      const entry = sources.get(sourceId)
      if (
        !entry || entry.source.deckId !== card.deckId || entry.source.text !== sourceText ||
        entry.answers[blankIndex] !== card.answer || entry.used.has(blankIndex) ||
        card.question !== buildClozeQuestion(sourceText, blankIndex)
      ) {
        return null
      }
      entry.used.add(blankIndex)
    } else if (raw.cloze !== undefined) {
      return null
    }
    cards.push(card)
    cardIds.add(card.id)
  }

  if ([...sources.values()].some(({ answers, used }) => answers.length !== used.size)) {
    return null
  }
  return { decks, cards, clozeSources: [...sources.values()].map(({ source }) => source) }
}

export function sanitizeAppData(raw: unknown): AppData {
  const empty = createEmptyAppData()
  if (!isRecord(raw)) {
    return empty
  }

  if (raw.version !== 1) {
    return empty
  }

  const nowIso = new Date().toISOString()
  const decks = dedupeById(
    (Array.isArray(raw.decks) ? raw.decks : [])
      .map((item) => parseDeck(item, nowIso))
      .filter((item): item is Deck => item !== null),
  )
  const deckIds = new Set(decks.map((deck) => deck.id))

  const cards = dedupeById(
    (Array.isArray(raw.cards) ? raw.cards : [])
      .map((item) => parseFlashcard(item, nowIso))
      .filter((item): item is Flashcard => item !== null && deckIds.has(item.deckId)),
  )
  const cardIds = new Set(cards.map((card) => card.id))

  const clozeSources = dedupeById(
    (Array.isArray(raw.clozeSources) ? raw.clozeSources : [])
      .map((item) => parseClozeSource(item, nowIso))
      .filter((item): item is ClozeSource => item !== null && deckIds.has(item.deckId)),
  )

  const settings = parseSettings(raw.settings)
  const activeSession =
    raw.activeSession === null
      ? null
      : parseStudySession(raw.activeSession, cardIds)

  const lastResult =
    raw.lastResult === null || raw.lastResult === undefined
      ? null
      : parseSessionResult(raw.lastResult)

  return {
    version: 1,
    decks,
    cards,
    clozeSources,
    settings,
    activeSession:
      activeSession && deckIds.has(activeSession.deckId) ? activeSession : null,
    lastResult: lastResult && deckIds.has(lastResult.deckId) ? lastResult : null,
  }
}
