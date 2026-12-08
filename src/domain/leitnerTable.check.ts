/**
 * Manual assertion helpers matching the assignment table.
 * Import from a console snippet or temporary call if you need to verify.
 */
import { applyLeitnerAnswer, BOX_INTERVALS } from '@/domain/leitner'
import type { BoxNumber } from '@/types'

const BOXES: BoxNumber[] = [1, 2, 3, 4, 5]

export function assertLeitnerTable(): void {
  for (const box of BOXES) {
    const correct = applyLeitnerAnswer(box, true, { useMinuteIntervals: false })
    const expectedCorrectBox = box === 5 ? 5 : ((box + 1) as BoxNumber)
    if (correct.nextBox !== expectedCorrectBox) {
      throw new Error(`Correct from box ${box}: expected ${expectedCorrectBox}, got ${correct.nextBox}`)
    }
    if (correct.interval !== BOX_INTERVALS[expectedCorrectBox]) {
      throw new Error(`Correct interval from box ${box} mismatch`)
    }

    const incorrect = applyLeitnerAnswer(box, false, { useMinuteIntervals: false })
    if (incorrect.nextBox !== 1 || incorrect.interval !== 1) {
      throw new Error(`Incorrect from box ${box} should reset to box 1 / interval 1`)
    }
  }
}
