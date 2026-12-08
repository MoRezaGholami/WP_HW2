import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { StorageBanner } from '@/components/StorageBanner'
import { isCardDue } from '@/domain/due'
import { useApp } from '@/state/AppProvider'
import type { Flashcard } from '@/types'

export function DeckDetailPage() {
  const { deckId = '' } = useParams()
  const { ready, data, getDeck, getDeckCards, createCard, updateCard, deleteCard } = useApp()
  const deck = getDeck(deckId)
  const cards = getDeckCards(deckId)
  const hasActiveSession =
    data.activeSession?.deckId === deckId && data.activeSession.phase !== 'finished'

  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Flashcard | null>(null)

  const dueCount = useMemo(() => cards.filter((card) => isCardDue(card)).length, [cards])

  function resetForm() {
    setQuestion('')
    setAnswer('')
    setEditing(null)
    setError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editing) {
      const result = updateCard(editing.id, question, answer)
      if (!result.ok) {
        setError(result.message)
        return
      }
      resetForm()
      return
    }

    const result = createCard(deckId, question, answer)
    if (!result.ok) {
      setError(result.message)
      return
    }
    resetForm()
  }

  function startEdit(card: Flashcard) {
    setEditing(card)
    setQuestion(card.question)
    setAnswer(card.answer)
    setError(null)
  }

  function handleDelete(card: Flashcard) {
    const confirmed = window.confirm('این کارت حذف شود؟')
    if (!confirmed) {
      return
    }
    const result = deleteCard(card.id)
    if (!result.ok) {
      setError(result.message)
      return
    }
    if (editing?.id === card.id) {
      resetForm()
    }
  }

  if (!ready) {
    return (
      <section className="page">
        <div className="surface loading-state">در حال بارگذاری...</div>
      </section>
    )
  }

  if (!deck) {
    return (
      <section className="page">
        <div className="surface error-state">
          <h1>مجموعه پیدا نشد</h1>
          <p className="muted">ممکن است حذف شده باشد یا شناسه نادرست باشد.</p>
          <Link className="btn" to="/">
            بازگشت به مجموعه‌ها
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <div className="stack">
          <Link className="muted" to="/">
            ← مجموعه‌ها
          </Link>
          <h1>{deck.name}</h1>
          <div className="row">
            <span className="badge">کل کارت‌ها: {cards.length}</span>
            <span className="badge">سررسید: {dueCount}</span>
          </div>
        </div>
        <div className="row">
          <Link className="btn" to={`/decks/${deckId}/study?mode=normal`}>
            {hasActiveSession ? 'ادامه جلسه' : 'شروع مطالعه'}
          </Link>
          {hasActiveSession ? null : (
            <Link className="btn btn-accent" to={`/decks/${deckId}/study?mode=timed`}>
              شروع زمان‌دار
            </Link>
          )}
        </div>
      </div>

      <form className="surface stack" onSubmit={handleSubmit}>
        <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>
          {editing ? 'ویرایش کارت' : 'کارت جدید'}
        </h2>
        <label className="field">
          <span>سؤال</span>
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="سؤال کارت"
          />
        </label>
        <label className="field">
          <span>پاسخ</span>
          <textarea
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="پاسخ کارت"
          />
        </label>
        {error ? <p className="error-text">{error}</p> : null}
        <div className="row">
          <button type="submit" className="btn">
            {editing ? 'ذخیره تغییرات' : 'افزودن کارت'}
          </button>
          {editing ? (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              انصراف
            </button>
          ) : null}
        </div>
      </form>

      {cards.length === 0 ? (
        <div className="surface empty-state">
          <p>این مجموعه هنوز کارتی ندارد.</p>
        </div>
      ) : (
        <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {cards.map((card) => (
            <li key={card.id} className="surface list-item">
              <div className="stack" style={{ flex: 1 }}>
                <strong>{card.question}</strong>
                <p className="muted" style={{ margin: 0 }}>
                  {card.answer}
                </p>
                <div className="row">
                  <span className="badge">جعبه {card.box}</span>
                  <span className="badge">
                    {isCardDue(card) ? 'سررسید شده' : 'هنوز موعد نرسیده'}
                  </span>
                </div>
              </div>
              <div className="row">
                <button type="button" className="btn btn-secondary" onClick={() => startEdit(card)}>
                  ویرایش
                </button>
                <button type="button" className="btn btn-danger" onClick={() => handleDelete(card)}>
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
