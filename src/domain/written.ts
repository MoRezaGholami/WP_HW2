export function normalizeWrittenAnswer(value: string): string {
  return value.trim()
}

export function isWrittenAnswerCorrect(userAnswer: string, correctAnswer: string): boolean {
  return normalizeWrittenAnswer(userAnswer) === normalizeWrittenAnswer(correctAnswer)
}
