import type { BoxNumber, Flashcard } from '@/types'

/**
 * Leitner transition table (source of truth — do not change to make tests pass).
 *
 * Intervals by box: 1 → 1, 2 → 2, 3 → 4, 4 → 8, 5 → 16
 * Unit: days normally, minutes when useMinuteIntervals is true.
 *
 * | Current box | Correct                         | Incorrect                |
 * |-------------|-------------------------------|--------------------------|
 * | 1           | box 2, interval 2             | box 1, interval 1        |
 * | 2           | box 3, interval 4             | box 1, interval 1        |
 * | 3           | box 4, interval 8             | box 1, interval 1        |
 * | 4           | box 5, interval 16            | box 1, interval 1        |
 * | 5           | box 5, interval 16            | box 1, interval 1        |
 */

export const BOX_INTERVALS: Record<BoxNumber, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
}

export interface LeitnerSettings {
  useMinuteIntervals: boolean
}

export interface LeitnerTransition {
  previousBox: BoxNumber
  nextBox: BoxNumber
  interval: number
  nextReviewAt: string
  boxChanged: boolean
}

function clampBox(value: number): BoxNumber {
  if (value <= 1) {
    return 1
  }
  if (value >= 5) {
    return 5
  }
  return value as BoxNumber
}

export function nextBoxOnAnswer(currentBox: BoxNumber, correct: boolean): BoxNumber {
  if (!correct) {
    return 1
  }
  return clampBox(currentBox + 1)
}

export function intervalForBox(box: BoxNumber): number {
  return BOX_INTERVALS[box]
}

export function computeNextReviewAt(
  box: BoxNumber,
  settings: LeitnerSettings,
  from: Date = new Date(),
): string {
  const interval = intervalForBox(box)
  const next = new Date(from.getTime())

  if (settings.useMinuteIntervals) {
    next.setMinutes(next.getMinutes() + interval)
  } else {
    next.setDate(next.getDate() + interval)
  }

  return next.toISOString()
}

/** Pure Leitner step: given current box + answer, return new box and schedule. */
export function applyLeitnerAnswer(
  currentBox: BoxNumber,
  correct: boolean,
  settings: LeitnerSettings,
  from: Date = new Date(),
): LeitnerTransition {
  const nextBox = nextBoxOnAnswer(currentBox, correct)
  const interval = intervalForBox(nextBox)
  const nextReviewAt = computeNextReviewAt(nextBox, settings, from)

  return {
    previousBox: currentBox,
    nextBox,
    interval,
    nextReviewAt,
    boxChanged: nextBox !== currentBox,
  }
}

/** Apply a Leitner transition onto a flashcard (still pure — returns a new card). */
export function reviewFlashcard(
  card: Flashcard,
  correct: boolean,
  settings: LeitnerSettings,
  from: Date = new Date(),
): { card: Flashcard; transition: LeitnerTransition } {
  const transition = applyLeitnerAnswer(card.box, correct, settings, from)
  const updated: Flashcard = {
    ...card,
    box: transition.nextBox,
    nextReviewAt: transition.nextReviewAt,
    updatedAt: from.toISOString(),
  }

  return { card: updated, transition }
}
