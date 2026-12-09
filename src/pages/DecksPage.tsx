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
      <div className="page-header">
        <h1>مجموعه‌ها</h1>
      </div>

      <form className="surface stack" onSubmit={handleCreate}>
        <label className="field">
          <span>نام مجموعه جدید</span>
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

      {decks.length === 0 ? (
        <StatusPanel kind="empty" title="هنوز مجموعه‌ای ندارید">
          <p className="muted">اولین مجموعه را از فرم بالا بسازید.</p>
        </StatusPanel>
      ) : (
        <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {decks.map((deck) => (
            <li key={deck.id} className="surface list-item">
              <div className="stack" style={{ flex: 1 }}>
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
                    <Link to={`/decks/${deck.id}`}>
                      <strong>{deck.name}</strong>
                    </Link>
                    <div className="row">
                      <span className="badge">کل: {deck.totalCards}</span>
                      <span className="badge">سررسید: {deck.dueCards}</span>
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
    </section>
  )
}
