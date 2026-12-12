import { createId } from '@/domain/ids'
import type { ClozeSource, Flashcard } from '@/types'

/** Assignment marker: ]]answer[[ */
const CLOZE_PATTERN = /]]([\s\S]*?)\[\[/g
const OPEN_MARKER = ']]'
const CLOSE_MARKER = '[['

export interface ClozeBlank {
  index: number
  answer: string
  start: number
  end: number
}

export type ClozeParseResult =
  | { ok: true; blanks: ClozeBlank[]; text: string }
  | { ok: false; message: string }

export function validateClozeText(raw: string): ClozeParseResult {
  const text = raw.trim()
  if (text.length === 0) {
    return { ok: false, message: 'متن جای‌خالی نمی‌تواند خالی باشد.' }
  }

  const openCount = countOccurrences(text, OPEN_MARKER)
  const closeCount = countOccurrences(text, CLOSE_MARKER)
  if (openCount !== closeCount) {
    return { ok: false, message: 'جای‌خالی بسته‌نشده است (تعداد ]] و [[ برابر نیست).' }
  }

  const blanks: ClozeBlank[] = []
  let match: RegExpExecArray | null
  const pattern = new RegExp(CLOZE_PATTERN.source, 'g')

  while ((match = pattern.exec(text)) !== null) {
    const answer = match[1]?.trim() ?? ''
    if (answer.length === 0) {
      return { ok: false, message: 'متن داخل جای‌خالی نمی‌تواند خالی باشد.' }
    }
    blanks.push({
      index: blanks.length,
      answer,
      start: match.index,
      end: match.index + match[0].length,
    })
  }

  if (blanks.length === 0) {
    return { ok: false, message: 'متن باید حداقل یک جای‌خالی ]]پاسخ[[ داشته باشد.' }
  }

  // Every marker must belong to a complete, non-nested blank.
  if (openCount !== blanks.length) {
    return { ok: false, message: 'قالب جای‌خالی نامعتبر است.' }
  }

  return { ok: true, blanks, text }
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0
  let index = 0
  while (index < haystack.length) {
    const found = haystack.indexOf(needle, index)
    if (found === -1) {
      break
    }
    count += 1
    index = found + needle.length
  }
  return count
}

export function buildClozeQuestion(sourceText: string, blankIndex: number): string {
  let current = -1
  return sourceText.replace(CLOZE_PATTERN, (_full, answer: string) => {
    current += 1
    if (current === blankIndex) {
      return '[...]'
    }
    return answer.trim()
  })
}

export function buildClozeReveal(sourceText: string, blankIndex: number): string {
  let current = -1
  return sourceText.replace(CLOZE_PATTERN, (_full, answer: string) => {
    current += 1
    const trimmed = answer.trim()
    if (current === blankIndex) {
      return `【${trimmed}】`
    }
    return trimmed
  })
}

export interface ClozeSyncResult {
  source: ClozeSource
  cards: Flashcard[]
  createdCardIds: string[]
  removedCardIds: string[]
  preservedCardIds: string[]
}

/**
 * Create or update cloze-derived cards.
 * Match unchanged answers in occurrence order so another blank can move around them.
 */
export function syncClozeSource(options: {
  deckId: string
  text: string
  existingSource?: ClozeSource | null
  existingCards: readonly Flashcard[]
  now?: Date
}): ClozeSyncResult | { error: string } {
  const parsed = validateClozeText(options.text)
  if (!parsed.ok) {
    return { error: parsed.message }
  }

  const now = options.now ?? new Date()
  const nowIso = now.toISOString()
  const sourceId = options.existingSource?.id ?? createId('cloze')
  const source: ClozeSource = {
    id: sourceId,
    deckId: options.deckId,
    text: parsed.text,
    createdAt: options.existingSource?.createdAt ?? nowIso,
    updatedAt: nowIso,
  }

  const previous = options.existingCards
    .filter((card) => card.cloze?.sourceId === sourceId)
    .sort((a, b) => (b.cloze?.blankIndex ?? 0) - (a.cloze?.blankIndex ?? 0))

  const byAnswer = new Map<string, Flashcard[]>()
  for (const card of previous) {
    const answer = card.answer.trim()
    const matches = byAnswer.get(answer) ?? []
    matches.push(card)
    byAnswer.set(answer, matches)
  }
  const nextCards: Flashcard[] = []
  const createdCardIds: string[] = []
  const preservedCardIds: string[] = []

  for (const blank of parsed.blanks) {
    const question = buildClozeQuestion(parsed.text, blank.index)
    const answer = blank.answer
    const existing = byAnswer.get(answer)?.pop()

    if (existing) {
      preservedCardIds.push(existing.id)
      nextCards.push({
        ...existing,
        question,
        answer,
        updatedAt: nowIso,
        cloze: {
          sourceId,
          blankIndex: blank.index,
          sourceText: parsed.text,
        },
      })
    } else {
      const id = createId('card')
      createdCardIds.push(id)
      nextCards.push({
        id,
        deckId: options.deckId,
        question,
        answer,
        box: 1,
        nextReviewAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        cloze: {
          sourceId,
          blankIndex: blank.index,
          sourceText: parsed.text,
        },
      })
    }
  }

  const removedCardIds = [...byAnswer.values()].flat().map((card) => card.id)

  return {
    source,
    cards: nextCards,
    createdCardIds,
    removedCardIds,
    preservedCardIds,
  }
}
