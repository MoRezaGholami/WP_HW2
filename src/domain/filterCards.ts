import { isCardDue } from '@/domain/due'
import type { Deck, Flashcard } from '@/types'

export type DueFilter = 'all' | 'due' | 'not-due'

export interface CardFilterInput {
  query: string
  dueFilter: DueFilter
  now?: Date
}

export interface CardListItem {
  card: Flashcard
  deckName: string
  due: boolean
}

/** Derive a filtered view — never write this back over the source card list. */
export function filterCards(
  cards: readonly Flashcard[],
  decks: readonly Deck[],
  input: CardFilterInput,
): CardListItem[] {
  const now = input.now ?? new Date()
  const deckNameById = new Map(decks.map((deck) => [deck.id, deck.name]))
  const query = input.query.trim().toLocaleLowerCase('en-US')

  const items: CardListItem[] = []

  for (const card of cards) {
    const due = isCardDue(card, now)

    if (input.dueFilter === 'due' && !due) {
      continue
    }
    if (input.dueFilter === 'not-due' && due) {
      continue
    }

    if (query.length > 0) {
      const question = card.question.toLocaleLowerCase('en-US')
      const answer = card.answer.toLocaleLowerCase('en-US')
      if (!question.includes(query) && !answer.includes(query)) {
        continue
      }
    }

    items.push({
      card,
      deckName: deckNameById.get(card.deckId) ?? 'مجموعه نامشخص',
      due,
    })
  }

  return items
}
