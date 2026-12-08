import { Link, useParams } from 'react-router-dom'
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
        <div className="surface loading-state">در حال بارگذاری...</div>
      </section>
    )
  }

  if (!result) {
    return (
      <section className="page">
        <div className="surface empty-state stack">
          <h1>نتیجه‌ای موجود نیست</h1>
          <p className="muted">هنوز جلسه‌ای برای این مجموعه تمام نشده است.</p>
          <Link className="btn" to={deck ? `/decks/${deckId}` : '/'}>
            بازگشت
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <h1>نتیجه جلسه{deck ? ` — ${deck.name}` : ''}</h1>
      </div>

      <div className="surface stack">
        <div className="row">
          <span className="badge">درست: {result.correctCount}</span>
          <span className="badge">غلط: {result.incorrectCount}</span>
          <span className="badge">موفقیت: {result.successPercent}٪</span>
          <span className="badge">مدت: {formatDuration(result.durationMs)}</span>
          <span className="badge">تغییر جعبه: {result.boxChangedCount}</span>
          {result.mode === 'timed' ? (
            <span className="badge">اتمام زمان: {result.timedOutCount}</span>
          ) : null}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          پاسخ داده‌شده: {result.totalAnswered}
        </p>
      </div>

      <div className="row">
        <Link className="btn" to={`/decks/${deckId}`}>
          بازگشت به مجموعه
        </Link>
        <Link className="btn btn-secondary" to={`/decks/${deckId}/study`}>
          جلسه جدید
        </Link>
        <Link className="btn btn-secondary" to="/">
          مجموعه‌ها
        </Link>
      </div>
    </section>
  )
}
