import { Link, useParams } from 'react-router-dom'
import { StatusPanel } from '@/components/StatusPanel'
import { StorageBanner } from '@/components/StorageBanner'
import { formatDuration } from '@/domain/session'
import { useApp } from '@/state/AppProvider'

export function SessionResultPage() {
  const { deckId = '' } = useParams()
  const { ready, data, getDeck } = useApp()
  const deck = getDeck(deckId)
  const result =
    data.lastResult && data.lastResult.deckId === deckId ? data.lastResult : null

  if (!ready) {
    return (
      <section className="page">
        <StatusPanel kind="loading" title="بارگذاری نتیجه" />
      </section>
    )
  }

  if (!result) {
    return (
      <section className="page">
        <StatusPanel
          kind="empty"
          title="نتیجه‌ای موجود نیست"
          actions={
            <Link className="btn" to={deck ? `/decks/${deckId}` : '/'}>
              بازگشت
            </Link>
          }
        >
          <p className="muted">هنوز جلسه‌ای برای این مجموعه تمام نشده است.</p>
        </StatusPanel>
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <h1>
          {result.mode === 'written' ? 'نتیجه آزمون' : 'نتیجه جلسه'}
          {deck ? ` — ${deck.name}` : ''}
        </h1>
      </div>

      <div className="surface stack">
        <div className="row">
          <span className="badge">درست: {result.correctCount}</span>
          <span className="badge">غلط: {result.incorrectCount}</span>
          <span className="badge">موفقیت: {result.successPercent}٪</span>
          <span className="badge">مدت: {formatDuration(result.durationMs)}</span>
          {result.mode !== 'written' ? (
            <span className="badge">تغییر جعبه: {result.boxChangedCount}</span>
          ) : null}
          {result.mode === 'timed' ? (
            <span className="badge">اتمام زمان: {result.timedOutCount}</span>
          ) : null}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          پاسخ داده‌شده: {result.totalAnswered}
          {result.mode === 'written' ? ' · جعبه و زمان مرور تغییر نکرده است' : ''}
        </p>
      </div>

      {result.mode === 'written' && result.writtenMistakes.length > 0 ? (
        <div className="stack">
          <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>اشتباه‌ها</h2>
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {result.writtenMistakes.map((mistake) => (
              <li key={mistake.cardId} className="surface stack">
                <strong>{mistake.question}</strong>
                <p className="muted" style={{ margin: 0 }}>
                  پاسخ شما: {mistake.userAnswer || '—'}
                </p>
                <p style={{ margin: 0 }}>پاسخ درست: {mistake.correctAnswer}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="row">
        <Link className="btn" to={`/decks/${deckId}`}>
          بازگشت به مجموعه
        </Link>
        <Link className="btn btn-secondary" to={`/decks/${deckId}/study?mode=normal`}>
          جلسه جدید
        </Link>
        {result.mode === 'written' ? (
          <Link className="btn btn-secondary" to={`/decks/${deckId}/study?mode=written`}>
            آزمون دوباره
          </Link>
        ) : null}
        <Link className="btn btn-secondary" to="/">
          مجموعه‌ها
        </Link>
      </div>
    </section>
  )
}
