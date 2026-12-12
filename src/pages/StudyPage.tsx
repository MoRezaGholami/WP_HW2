import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { StatusPanel } from '@/components/StatusPanel'
import { StorageBanner } from '@/components/StorageBanner'
import { buildClozeReveal } from '@/domain/cloze'
import { formatReviewTime, getCurrentCardId } from '@/domain/session'
import { CARD_TIMER_SECONDS, useCardTimer } from '@/hooks/useCardTimer'
import { useApp } from '@/state/AppProvider'
import type { StudyMode } from '@/types'

function resolveModeParam(value: string | null, fallbackTimed: boolean): StudyMode {
  if (value === 'timed' || value === 'normal' || value === 'written') {
    return value
  }
  return fallbackTimed ? 'timed' : 'normal'
}

export function StudyPage() {
  const { deckId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const {
    ready,
    data,
    getDeck,
    startSession,
    revealCurrentAnswer,
    answerCurrent,
    endSession,
    canUndo,
    canRedo,
    undoLastAnswer,
    redoLastAnswer,
    submitWritten,
    advanceWritten,
  } = useApp()

  const deck = getDeck(deckId)
  const [bootError, setBootError] = useState<string | null>(null)
  const [nearestReviewAt, setNearestReviewAt] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)
  const [writtenInput, setWrittenInput] = useState('')
  const startSessionRef = useRef(startSession)
  startSessionRef.current = startSession

  const session =
    data.activeSession && data.activeSession.deckId === deckId ? data.activeSession : null

  const currentCardId = session ? getCurrentCardId(session) : null

  const currentCard = useMemo(() => {
    if (!currentCardId) {
      return null
    }
    return data.cards.find((card) => card.id === currentCardId) ?? null
  }, [data.cards, currentCardId])

  const lastWrittenAnswer = useMemo(() => {
    if (!session || session.mode !== 'written' || !currentCardId) {
      return null
    }
    return session.answers.find((answer) => answer.cardId === currentCardId) ?? null
  }, [currentCardId, session])

  const finishIfNeeded = useCallback(
    (finished: boolean | undefined) => {
      if (finished) {
        navigate(`/decks/${deckId}/result`, { replace: true })
      }
    },
    [deckId, navigate],
  )

  const handleTimeout = useCallback(() => {
    const result = answerCurrent(false, true)
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
    finishIfNeeded(result.finished)
  }, [answerCurrent, finishIfNeeded])

  const timer = useCardTimer({
    enabled: Boolean(session && session.mode === 'timed' && currentCardId),
    cardId: session?.mode === 'timed' ? currentCardId : null,
    onTimeout: handleTimeout,
  })

  useEffect(() => {
    if (!ready || !deckId) {
      return
    }

    setBooting(true)
    const mode = resolveModeParam(
      searchParams.get('mode'),
      data.settings.defaultTimedMode,
    )
    const result = startSessionRef.current(deckId, mode)
    if (!result.ok) {
      setBootError(result.message)
      setNearestReviewAt(result.nearestReviewAt ?? null)
      setBooting(false)
      return
    }

    setBootError(null)
    setNearestReviewAt(null)
    setBooting(false)
  }, [ready, deckId, searchParams, data.settings.defaultTimedMode])

  useEffect(() => {
    setWrittenInput('')
  }, [currentCardId, session?.phase])

  function handleReveal() {
    const result = revealCurrentAnswer()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
  }

  function handleAnswer(correct: boolean) {
    if (session?.mode === 'timed' && !timer.tryLock()) {
      return
    }

    const result = answerCurrent(correct, false)
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
    finishIfNeeded(result.finished)
  }

  function handleWrittenSubmit() {
    const result = submitWritten(writtenInput)
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
  }

  function handleWrittenAdvance() {
    const result = advanceWritten()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
    finishIfNeeded(result.finished)
  }

  function handleUndo() {
    const result = undoLastAnswer()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
  }

  function handleRedo() {
    const result = redoLastAnswer()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    setActionError(null)
    finishIfNeeded(result.finished)
  }

  function handleEarlyEnd() {
    const confirmed = window.confirm(
      'جلسه همین‌جا تمام شود؟ کارت‌های پاسخ‌نداده تغییر نمی‌کنند.',
    )
    if (!confirmed) {
      return
    }
    timer.lock()
    const result = endSession()
    if (!result.ok) {
      setActionError(result.message)
      return
    }
    navigate(`/decks/${deckId}/result`, { replace: true })
  }

  if (!ready || booting) {
    return (
      <section className="page page--study">
        <StatusPanel kind="loading" title="آماده‌سازی جلسه">
          <p>در حال بارگذاری...</p>
        </StatusPanel>
      </section>
    )
  }

  if (!deck) {
    return (
      <section className="page page--study">
        <StatusPanel
          kind="error"
          title="مجموعه پیدا نشد"
          actions={
            <Link className="btn" to="/">
              بازگشت
            </Link>
          }
        />
      </section>
    )
  }

  if (bootError || !session || !currentCard) {
    return (
      <section className="page page--study">
        <StorageBanner />
        <div className="page-header">
          <h1>جلسه — {deck.name}</h1>
        </div>
        <StatusPanel
          kind="empty"
          title="جلسه‌ای شروع نشد"
          actions={
            <Link className="btn" to={`/decks/${deckId}`}>
              بازگشت به مجموعه
            </Link>
          }
        >
          <p>{bootError ?? 'جلسه‌ای برای نمایش نیست.'}</p>
          {nearestReviewAt ? (
            <p className="muted">نزدیک‌ترین مرور بعدی: {formatReviewTime(nearestReviewAt)}</p>
          ) : null}
        </StatusPanel>
      </section>
    )
  }

  const total = session.cardIds.length
  const answered = session.answers.length
  const remaining = Math.max(0, total - answered)
  const timed = session.mode === 'timed'
  const written = session.mode === 'written'
  const timerPercent = Math.max(
    0,
    Math.min(100, (timer.remainingMs / (CARD_TIMER_SECONDS * 1000)) * 100),
  )

  return (
    <section className="page page--study">
      <StorageBanner />
      <div className="page-header">
        <div className="stack">
          <h1>
            {written ? 'آزمون نوشتاری' : 'جلسه مطالعه'} — <bdi>{deck.name}</bdi>
          </h1>
          <div className="row">
            <span className="badge">
              کارت {Math.min(answered + (session.phase === 'answer' && written ? 0 : 1), total)} از{' '}
              {total}
            </span>
            <span className="badge badge-ready">درست: {session.correctCount}</span>
            <span className="badge badge-danger">غلط: {session.incorrectCount}</span>
            <span className="badge">باقی‌مانده: {remaining}</span>
            {timed ? <span className="badge">زمان‌دار</span> : null}
            {written ? <span className="badge">نوشتاری</span> : null}
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleEarlyEnd}>
          پایان زودهنگام
        </button>
      </div>

      <progress className="study-progress" value={answered} max={total} aria-label="پیشرفت جلسه" />

      {session.mode === 'normal' ? (
        <div className="row">
          <button type="button" className="btn btn-secondary" disabled={!canUndo} onClick={handleUndo}>
            بازگردانی
          </button>
          <button type="button" className="btn btn-secondary" disabled={!canRedo} onClick={handleRedo}>
            اعمال دوباره
          </button>
        </div>
      ) : null}

      {timed ? (
        <div className="study-timer">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">زمان باقی‌مانده</span>
            <span className={`badge ${timer.isWarning ? 'badge-warning' : ''}`}>
              {timer.remainingSec}ث
            </span>
          </div>
          <div
            className={`study-timer-bar ${timer.isWarning ? 'is-warning' : ''}`}
            aria-hidden="true"
          >
            <span style={{ width: `${timerPercent}%` }} />
          </div>
        </div>
      ) : null}

      <div
        className={[
          'surface',
          'study-card',
          session.phase === 'answer' ? 'is-answer' : '',
          timed && timer.isWarning ? 'warning' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="stack" style={{ justifyItems: 'center' }}>
          <p className="muted study-card-label">
            {written
              ? session.phase === 'question'
                ? 'سؤال'
                : lastWrittenAnswer?.correct
                  ? 'درست'
                  : 'نادرست'
              : session.phase === 'question'
                ? 'سؤال'
                : 'پاسخ'}
          </p>
          <p className="study-card-body" dir="auto">
            {written
              ? currentCard.question
              : session.phase === 'question'
                ? currentCard.question
                : currentCard.cloze
                  ? buildClozeReveal(
                      currentCard.cloze.sourceText,
                      currentCard.cloze.blankIndex,
                    )
                  : currentCard.answer}
          </p>
          {written && session.phase === 'answer' && lastWrittenAnswer ? (
            <div className="stack" style={{ justifyItems: 'center' }}>
              <p className="muted study-card-meta">
                پاسخ شما: <bdi>{lastWrittenAnswer.userAnswer || '—'}</bdi>
              </p>
              <p className="study-card-meta">پاسخ درست: <bdi>{currentCard.answer}</bdi></p>
            </div>
          ) : null}
          {!written && session.phase === 'answer' ? (
            <p className="muted study-card-meta">
              {currentCard.cloze ? 'پاسخ جای‌خالی: ' : 'سؤال: '}
              <bdi>{currentCard.cloze ? currentCard.answer : currentCard.question}</bdi>
            </p>
          ) : null}
        </div>
      </div>

      {actionError ? <p className="error-text">{actionError}</p> : null}

      <div className="study-actions">
        {written ? (
          session.phase === 'question' ? (
            <div className="stack">
              <label className="field">
                <span>پاسخ را بنویسید</span>
                <input
                  value={writtenInput}
                  onChange={(event) => setWrittenInput(event.target.value)}
                  placeholder="پاسخ"
                  autoComplete="off"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      handleWrittenSubmit()
                    }
                  }}
                />
              </label>
              <button type="button" className="btn btn-block" onClick={handleWrittenSubmit}>
                ثبت پاسخ
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-block" onClick={handleWrittenAdvance}>
              {answered >= total ? 'پایان آزمون' : 'کارت بعد'}
            </button>
          )
        ) : session.phase === 'question' ? (
          <button type="button" className="btn btn-block" onClick={handleReveal}>
            نمایش پاسخ
          </button>
        ) : (
          <div className="study-answer-actions">
            <button type="button" className="btn" onClick={() => handleAnswer(true)}>
              بلد بودم
            </button>
            <button type="button" className="btn btn-danger" onClick={() => handleAnswer(false)}>
              بلد نبودم
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
