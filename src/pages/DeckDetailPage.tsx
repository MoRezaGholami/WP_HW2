import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { StatusPanel } from '@/components/StatusPanel'
import { StorageBanner } from '@/components/StorageBanner'
import { buildClozeReveal } from '@/domain/cloze'
import { isCardDue } from '@/domain/due'
import { useApp } from '@/state/AppProvider'
import type { ClozeSource, Flashcard } from '@/types'

type FormMode = 'basic' | 'cloze'

export function DeckDetailPage() {
  const { deckId = '' } = useParams()
  const {
    ready,
    data,
    getDeck,
    getDeckCards,
    getClozeSourcesForDeck,
    createCard,
    updateCard,
    deleteCard,
    createCloze,
    updateCloze,
    deleteCloze,
  } = useApp()
  const deck = getDeck(deckId)
  const cards = getDeckCards(deckId)
  const clozeSources = getClozeSourcesForDeck(deckId)
  const hasActiveSession =
    data.activeSession?.deckId === deckId && data.activeSession.phase !== 'finished'

  const [formMode, setFormMode] = useState<FormMode>('basic')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [clozeText, setClozeText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Flashcard | null>(null)
  const [editingCloze, setEditingCloze] = useState<ClozeSource | null>(null)

  const dueCount = useMemo(() => cards.filter((card) => isCardDue(card)).length, [cards])
  const basicCards = useMemo(() => cards.filter((card) => !card.cloze), [cards])

  function resetForm() {
    setQuestion('')
    setAnswer('')
    setClozeText('')
    setEditing(null)
    setEditingCloze(null)
    setError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (formMode === 'cloze') {
      if (editingCloze) {
        const result = updateCloze(editingCloze.id, clozeText)
        if (!result.ok) {
          setError(result.message)
          return
        }
        resetForm()
        return
      }

      const result = createCloze(deckId, clozeText)
      if (!result.ok) {
        setError(result.message)
        return
      }
      resetForm()
      return
    }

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
    if (card.cloze) {
      const source = clozeSources.find((item) => item.id === card.cloze?.sourceId)
      if (source) {
        setFormMode('cloze')
        setEditingCloze(source)
        setClozeText(source.text)
        setEditing(null)
        setError(null)
        return
      }
    }

    setFormMode('basic')
    setEditing(card)
    setEditingCloze(null)
    setQuestion(card.question)
    setAnswer(card.answer)
    setError(null)
  }

  function startEditCloze(source: ClozeSource) {
    setFormMode('cloze')
    setEditingCloze(source)
    setClozeText(source.text)
    setEditing(null)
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

  function handleDeleteCloze(source: ClozeSource) {
    const confirmed = window.confirm(
      'این متن جای‌خالی و همه کارت‌های تولیدشده از آن حذف شوند؟',
    )
    if (!confirmed) {
      return
    }
    const result = deleteCloze(source.id)
    if (!result.ok) {
      setError(result.message)
      return
    }
    if (editingCloze?.id === source.id) {
      resetForm()
    }
  }

  if (!ready) {
    return (
      <section className="page">
        <StatusPanel kind="loading" title="بارگذاری مجموعه" />
      </section>
    )
  }

  if (!deck) {
    return (
      <section className="page">
        <StatusPanel
          kind="error"
          title="مجموعه پیدا نشد"
          actions={
            <Link className="btn" to="/">
              بازگشت به مجموعه‌ها
            </Link>
          }
        >
          <p>ممکن است حذف شده باشد یا شناسه نادرست باشد.</p>
        </StatusPanel>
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
            {hasActiveSession && data.activeSession?.mode !== 'written'
              ? 'ادامه جلسه'
              : 'شروع مطالعه'}
          </Link>
          {hasActiveSession ? null : (
            <>
              <Link className="btn btn-accent" to={`/decks/${deckId}/study?mode=timed`}>
                شروع زمان‌دار
              </Link>
              <Link className="btn btn-secondary" to={`/decks/${deckId}/study?mode=written`}>
                آزمون نوشتاری
              </Link>
            </>
          )}
          {hasActiveSession && data.activeSession?.mode === 'written' ? (
            <Link className="btn btn-secondary" to={`/decks/${deckId}/study?mode=written`}>
              ادامه آزمون نوشتاری
            </Link>
          ) : null}
        </div>
      </div>

      <div className="row">
        <button
          type="button"
          className={`btn ${formMode === 'basic' ? '' : 'btn-secondary'}`}
          onClick={() => {
            setFormMode('basic')
            resetForm()
          }}
        >
          کارت معمولی
        </button>
        <button
          type="button"
          className={`btn ${formMode === 'cloze' ? '' : 'btn-secondary'}`}
          onClick={() => {
            setFormMode('cloze')
            resetForm()
          }}
        >
          کارت جای‌خالی
        </button>
      </div>

      <form className="surface stack" onSubmit={handleSubmit}>
        <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>
          {formMode === 'cloze'
            ? editingCloze
              ? 'ویرایش متن جای‌خالی'
              : 'متن جای‌خالی جدید'
            : editing
              ? 'ویرایش کارت'
              : 'کارت جدید'}
        </h2>

        {formMode === 'cloze' ? (
          <>
            <label className="field">
              <span>متن با جای‌خالی</span>
              <textarea
                value={clozeText}
                onChange={(event) => setClozeText(event.target.value)}
                placeholder="پایتخت ایران ]]تهران[[ است"
              />
            </label>
            <p className="muted" style={{ margin: 0 }}>
              هر عبارت داخل <code>]]...[[</code> یک کارت جدا می‌سازد. هنگام ویرایش، جعبه و زمان
              کارت‌های باقی‌مانده حفظ می‌شود.
            </p>
          </>
        ) : (
          <>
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
          </>
        )}

        {error ? <p className="error-text">{error}</p> : null}
        <div className="row">
          <button type="submit" className="btn">
            {formMode === 'cloze'
              ? editingCloze
                ? 'ذخیره متن جای‌خالی'
                : 'ساخت کارت‌های جای‌خالی'
              : editing
                ? 'ذخیره تغییرات'
                : 'افزودن کارت'}
          </button>
          {editing || editingCloze ? (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              انصراف
            </button>
          ) : null}
        </div>
      </form>

      {clozeSources.length > 0 ? (
        <div className="stack">
          <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>متن‌های جای‌خالی</h2>
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {clozeSources.map((source) => {
              const sourceCards = cards.filter((card) => card.cloze?.sourceId === source.id)
              return (
                <li key={source.id} className="surface stack">
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{source.text}</p>
                  <div className="row">
                    <span className="badge">{sourceCards.length} کارت</span>
                    {sourceCards.map((card) => (
                      <span key={card.id} className="badge">
                        جعبه {card.box}
                        {isCardDue(card) ? ' · سررسید' : ''}
                      </span>
                    ))}
                  </div>
                  <div className="stack">
                    {sourceCards.map((card) => (
                      <div key={card.id} className="muted">
                        سؤال: {card.question}
                        <br />
                        پاسخ: {card.answer}
                        {card.cloze ? (
                          <>
                            <br />
                            آشکار: {buildClozeReveal(card.cloze.sourceText, card.cloze.blankIndex)}
                          </>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => startEditCloze(source)}
                    >
                      ویرایش متن
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleDeleteCloze(source)}
                    >
                      حذف همه
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      {basicCards.length === 0 && clozeSources.length === 0 ? (
        <StatusPanel kind="empty" title="این مجموعه هنوز کارتی ندارد">
          <p>یک کارت معمولی یا جای‌خالی اضافه کنید.</p>
        </StatusPanel>
      ) : basicCards.length > 0 ? (
        <div className="stack">
          <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>کارت‌های معمولی</h2>
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {basicCards.map((card) => (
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
        </div>
      ) : null}
    </section>
  )
}
