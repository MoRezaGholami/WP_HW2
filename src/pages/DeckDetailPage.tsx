import { useParams } from 'react-router-dom'

export function DeckDetailPage() {
  const { deckId } = useParams()

  return (
    <section className="page">
      <div className="page-header">
        <h1>کارت‌های مجموعه</h1>
      </div>
      <div className="surface empty-state">
        <p className="muted">شناسه مجموعه: {deckId ?? '—'}</p>
        <p>اسکلت صفحه کارت‌ها آماده است.</p>
      </div>
    </section>
  )
}
