import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="page">
      <div className="surface error-state">
        <h1>صفحه پیدا نشد</h1>
        <p className="muted">مسیر واردشده معتبر نیست.</p>
        <Link className="btn" to="/">
          بازگشت به مجموعه‌ها
        </Link>
      </div>
    </section>
  )
}
