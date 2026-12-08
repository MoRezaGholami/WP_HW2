import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { StorageBanner } from '@/components/StorageBanner'
import { formatReviewTime, getCurrentCardId } from '@/domain/session'
import { useApp } from '@/state/AppProvider'

export function StudyPage() {
  const { deckId = '' } = useParams()
  const navigate = useNavigate()
  const {
    ready,
    data,
    getDeck,
    startSession,
    revealCurrentAnswer,
    answerCurrent,
    endSession,
  } = useApp()

  const deck = getDeck(deckId)
  const [bootError, setBootError] = useState<string | null>(null)
  const [nearestReviewAt, setNearestReviewAt] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)
  const startSessionRef = useRef(startSession)
  startSessionRef.current = startSession

  const session =
    data.activeSession && data.activeSession.deckId === deckId ? data.activeSession : null

  const currentCard = useMemo(() => {
    if (!session) {
      return null
    }
    const cardId = getCurrentCardId(session)
    if (!cardId) {
      return null
    }
    return data.cards.find((card) => card.id === cardId) ?? null
  }, [data.cards, session])

  useEffect(() => {
    if (!ready || !deckId) {
      return
    }

    setBooting(true)
    const result = startSessionRef.current(deckId)
    if (!result.ok) {
      setBootError(result.message)
      setNearestReviewAt(result.nearestReviewAt ?? null)
      setBooting(false)
      return
    }

    setBootError(null)
    setNearestReviewAt(null)
    setBooting(false)
  }, [ready, deckId])

  function handleReveal() {
    const result = revealCurrentAnswer()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
  }

  function handleAnswer(correct: boolean) {
    const result = answerCurrent(correct)
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
    if (result.finished) {
      navigate(`/decks/${deckId}/result`, { replace: true })
    }
  }

  function handleEarlyEnd() {
    const confirmed = window.confirm(
      'جلسه همین‌جا تمام شود؟ کارت‌های پاسخ‌نداده تغییر نمی‌کنند.',
    )
    if (!confirmed) {
      return
    }
    const result = endSession()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    navigate(`/decks/${deckId}/result`, { replace: true })
  }

  if (!ready || booting) {
    return (
      <section className="page">
        <div className="surface loading-state">در حال آماده‌سازی جلسه...</div>
      </section>
    )
  }

  if (!deck) {
    return (
      <section className="page">
        <div className="surface error-state">
          <h1>مجموعه پیدا نشد</h1>
          <Link className="btn" to="/">
            بازگشت
          </Link>
        </div>
      </section>
    )
  }

  if (bootError || !session || !currentCard) {
    return (
      <section className="page">
        <StorageBanner />
        <div className="page-header">
          <h1>جلسه مطالعه — {deck.name}</h1>
        </div>
        <div className="surface empty-state stack">
          <p>{bootError ?? 'جلسه‌ای برای نمایش نیست.'}</p>
          {nearestReviewAt ? (
            <p className="muted">نزدیک‌ترین مرور بعدی: {formatReviewTime(nearestReviewAt)}</p>
          ) : null}
          <Link className="btn" to={`/decks/${deckId}`}>
            بازگشت به مجموعه
          </Link>
        </div>
      </section>
    )
  }

  const total = session.cardIds.length
  const answered = session.answers.length
  const remaining = total - answered

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <div className="stack">
          <h1>جلسه مطالعه — {deck.name}</h1>
          <div className="row">
            <span className="badge">
              کارت {Math.min(answered + 1, total)} از {total}
            </span>
            <span className="badge">درست: {session.correctCount}</span>
            <span className="badge">غلط: {session.incorrectCount}</span>
            <span className="badge">باقی‌مانده: {remaining}</span>
            {session.mode === 'timed' ? <span className="badge">زمان‌دار</span> : null}
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleEarlyEnd}>
          پایان زودهنگام
        </button>
      </div>

      <div className="surface study-card">
        <p className="muted" style={{ marginTop: 0 }}>
          {session.phase === 'question' ? 'سؤال' : 'پاسخ'}
        </p>
        <p style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
          {session.phase === 'question' ? currentCard.question : currentCard.answer}
        </p>
        {session.phase === 'answer' ? (
          <p className="muted" style={{ marginTop: '1rem', whiteSpace: 'pre-wrap' }}>
            سؤال: {currentCard.question}
          </p>
        ) : null}
      </div>

      {actionError ? <p className="error-text">{actionError}</p> : null}

      <div className="row">
        {session.phase === 'question' ? (
          <button type="button" className="btn" onClick={handleReveal}>
            نمایش پاسخ
          </button>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => handleAnswer(true)}>
              بلد بودم
            </button>
            <button type="button" className="btn btn-accent" onClick={() => handleAnswer(false)}>
              بلد نبودم
            </button>
          </>
        )}
      </div>
    </section>
  )
}
