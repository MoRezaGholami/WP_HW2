import type { Flashcard } from '@/types'

export function isCardDue(card: Flashcard, now: Date = new Date()): boolean {
  const dueAt = Date.parse(card.nextReviewAt)
  if (Number.isNaN(dueAt)) {
    return true
  }
  return dueAt <= now.getTime()
}

export function countDueCards(cards: readonly Flashcard[], now: Date = new Date()): number {
  return cards.reduce((count, card) => (isCardDue(card, now) ? count + 1 : count), 0)
}

export function cardsForDeck(
  cards: readonly Flashcard[],
  deckId: string,
): Flashcard[] {
  return cards.filter((card) => card.deckId === deckId)
}
