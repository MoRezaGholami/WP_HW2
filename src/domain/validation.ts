import type { Deck, Flashcard } from '@/types'

export type ValidationResult = { ok: true } | { ok: false; message: string }

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function validateDeckName(
  name: string,
  decks: readonly Deck[],
  options?: { excludeDeckId?: string },
): ValidationResult {
  const normalized = normalizeName(name)
  if (normalized.length === 0) {
    return { ok: false, message: 'نام مجموعه نمی‌تواند خالی باشد.' }
  }

  const duplicate = decks.some(
    (deck) =>
      deck.id !== options?.excludeDeckId &&
      normalizeName(deck.name).localeCompare(normalized, 'fa', { sensitivity: 'accent' }) === 0,
  )

  if (duplicate) {
    return { ok: false, message: 'نام مجموعه تکراری است.' }
  }

  return { ok: true }
}

export function validateCardFields(question: string, answer: string): ValidationResult {
  if (question.trim().length === 0) {
    return { ok: false, message: 'سؤال کارت نمی‌تواند خالی باشد.' }
  }
  if (answer.trim().length === 0) {
    return { ok: false, message: 'پاسخ کارت نمی‌تواند خالی باشد.' }
  }
  return { ok: true }
}

export function assertDeckExists(decks: readonly Deck[], deckId: string): ValidationResult {
  if (!decks.some((deck) => deck.id === deckId)) {
    return { ok: false, message: 'مجموعه پیدا نشد.' }
  }
  return { ok: true }
}

export function findCard(
  cards: readonly Flashcard[],
  cardId: string,
): Flashcard | undefined {
  return cards.find((card) => card.id === cardId)
}
