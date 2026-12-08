import { useParams } from 'react-router-dom'

export function StudyPage() {
  const { deckId } = useParams()

  return (
    <section className="page">
      <div className="page-header">
        <h1>جلسه مطالعه</h1>
      </div>
      <div className="surface study-card">
        <p className="muted">شناسه مجموعه: {deckId ?? '—'}</p>
        <p>اسکلت جلسه مطالعه آماده است.</p>
      </div>
    </section>
  )
}
