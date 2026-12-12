import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { StatusPanel } from '@/components/StatusPanel'
import { StorageBanner } from '@/components/StorageBanner'
import { filterCards, type DueFilter } from '@/domain/filterCards'
import { useApp } from '@/state/AppProvider'

export function AllCardsPage() {
  const { ready, data, exportJson, importJson } = useApp()
  const [query, setQuery] = useState('')
  const [dueFilter, setDueFilter] = useState<DueFilter>('all')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Filter is derived only — never written back to data.cards / data.decks.
  const visible = useMemo(
    () => filterCards(data.cards, data.decks, { query, dueFilter }),
    [data.cards, data.decks, query, dueFilter],
  )

  function handleExport() {
    const json = exportJson()
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `leitner-export-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setMessage('خروجی JSON دانلود شد.')
    setError(null)
  }

  function handleImportClick() {
    fileInputRef.current?.click()
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    try {
      const text = await file.text()
      const result = importJson(text)
      if (!result.ok) {
        setError(result.message)
        setMessage(null)
        return
      }
      setError(null)
      setMessage('ورود JSON با موفقیت انجام شد.')
    } catch {
      setError('خواندن فایل ممکن نبود؛ داده فعلی تغییر نکرد.')
      setMessage(null)
    }
  }

  if (!ready) {
    return (
      <section className="page">
        <StatusPanel kind="loading" title="بارگذاری کارت‌ها" />
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <h1>همه کارت‌ها</h1>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={handleExport}>
            خروجی JSON
          </button>
          <button type="button" className="btn" onClick={handleImportClick}>
            ورود JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleImportFile}
          />
        </div>
      </div>

      <div className="surface filter-panel">
        <label className="field">
          <span>جستجو در سؤال یا پاسخ</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="مثلاً Tehran یا پایتخت"
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>فیلتر وضعیت مرور</span>
          <select
            value={dueFilter}
            onChange={(event) => setDueFilter(event.target.value as DueFilter)}
          >
            <option value="all">همه</option>
            <option value="due">سررسیدشده</option>
            <option value="not-due">سررسیدنشده</option>
          </select>
        </label>
        <p className="muted filter-count">
          نمایش {visible.length} از {data.cards.length} کارت
        </p>
      </div>

      {error ? <p className="error-text">{error}</p> : null}
      {message ? <p className="success-text">{message}</p> : null}

      {data.cards.length === 0 ? (
        <StatusPanel
          kind="empty"
          title="هنوز کارتی وجود ندارد"
          actions={
            <Link className="btn" to="/">
              ساخت مجموعه
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <StatusPanel
          kind="empty"
          title="نتیجه‌ای پیدا نشد"
          actions={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setQuery('')
                setDueFilter('all')
              }}
            >
              پاک کردن فیلتر
            </button>
          }
        >
          <p>جستجو و فیلتر را عوض کنید یا پاک کنید.</p>
        </StatusPanel>
      ) : (
        <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {visible.map(({ card, deckName, due }) => (
            <li key={card.id} className="surface list-item">
              <div className="stack" style={{ flex: 1 }}>
                <strong dir="auto">{card.question}</strong>
                <p className="muted" dir="auto" style={{ margin: 0 }}>
                  {card.answer}
                </p>
                <div className="row">
                  <span className="badge">{deckName}</span>
                  <span className="badge">جعبه {card.box}</span>
                  <span className={`badge${due ? ' badge-ready' : ''}`}>
                    {due ? 'سررسید شده' : 'موعد نرسیده'}
                  </span>
                </div>
              </div>
              <Link className="btn btn-secondary" to={`/decks/${card.deckId}`}>
                مجموعه
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
