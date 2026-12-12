import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { StatusPanel } from '@/components/StatusPanel'
import { StorageBanner } from '@/components/StorageBanner'
import { useApp } from '@/state/AppProvider'

export function DecksPage() {
  const { ready, getDeckSummaries, createDeck, renameDeck, deleteDeck } = useApp()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const decks = getDeckSummaries()
  const totalCards = decks.reduce((total, deck) => total + deck.totalCards, 0)
  const dueCards = decks.reduce((total, deck) => total + deck.dueCards, 0)

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = createDeck(name)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setName('')
    setError(null)
  }

  function startRename(deckId: string, currentName: string) {
    setEditingId(deckId)
    setEditingName(currentName)
    setError(null)
  }

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingId) {
      return
    }
    const result = renameDeck(editingId, editingName)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setEditingId(null)
    setEditingName('')
    setError(null)
  }

  function handleDelete(deckId: string, deckName: string) {
    const confirmed = window.confirm(
      `مجموعه «${deckName}» و همه کارت‌ها و جلسهٔ ناتمام مربوط به آن حذف شوند؟`,
    )
    if (!confirmed) {
      return
    }
    const result = deleteDeck(deckId)
    if (!result.ok) {
      setError(result.message)
    }
  }

  if (!ready) {
    return (
      <section className="page">
        <StatusPanel kind="loading" title="بارگذاری مجموعه‌ها" />
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <header className="deck-overview">
        <h1>مجموعه‌ها</h1>
        <dl className="overview-stats">
          <div>
            <dt>مجموعه</dt>
            <dd>{decks.length}</dd>
          </div>
          <div>
            <dt>فلش‌کارت</dt>
            <dd>{totalCards}</dd>
          </div>
          <div>
            <dt>آمادهٔ مرور</dt>
            <dd>{dueCards}</dd>
          </div>
        </dl>
        <div className="overview-art" aria-hidden="true">
          <span />
        </div>
      </header>

      <div className="deck-workspace">
        <form className="surface stack deck-create" onSubmit={handleCreate}>
          <h2 className="section-title">مجموعهٔ جدید</h2>
          <label className="field">
            <span>نام مجموعه</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثلاً واژگان انگلیسی"
              autoComplete="off"
            />
          </label>
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit" className="btn">
            ایجاد مجموعه
          </button>
        </form>

        <div className="deck-collection">
          {decks.length === 0 ? (
            <StatusPanel kind="empty" title="هنوز مجموعه‌ای ندارید" />
          ) : (
            <ul className="list cards-list">
              {decks.map((deck) => (
                <li key={deck.id} className="surface list-item deck-tile">
                  <div className="stack list-copy">
                    {editingId === deck.id ? (
                      <form className="stack" onSubmit={submitRename}>
                        <label className="field">
                          <span>ویرایش نام</span>
                          <input
                            value={editingName}
                            onChange={(event) => setEditingName(event.target.value)}
                            autoFocus
                          />
                        </label>
                        <div className="row">
                          <button type="submit" className="btn">
                            ذخیره
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => setEditingId(null)}
                          >
                            انصراف
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <Link className="deck-name" to={`/decks/${deck.id}`}>
                          <strong>{deck.name}</strong>
                        </Link>
                        <div className="row">
                          <span className="badge">کل: {deck.totalCards}</span>
                          <span className={`badge${deck.dueCards ? ' badge-ready' : ''}`}>
                            سررسید: {deck.dueCards}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  {editingId === deck.id ? null : (
                    <div className="row">
                      <Link className="btn btn-secondary" to={`/decks/${deck.id}`}>
                        کارت‌ها
                      </Link>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => startRename(deck.id, deck.name)}
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleDelete(deck.id, deck.name)}
                      >
                        حذف
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
