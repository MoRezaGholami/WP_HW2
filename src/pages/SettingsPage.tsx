import { StorageBanner } from '@/components/StorageBanner'
import { useApp } from '@/state/AppProvider'

export function SettingsPage() {
  const { ready, data, updateSettings } = useApp()

  if (!ready) {
    return (
      <section className="page">
        <div className="surface loading-state">در حال بارگذاری...</div>
      </section>
    )
  }

  return (
    <section className="page">
      <StorageBanner />
      <div className="page-header">
        <h1>تنظیمات</h1>
      </div>

      <div className="surface stack">
        <label className="row" style={{ justifyContent: 'space-between' }}>
          <span>
            حالت آزمایشی فاصله‌ها
            <br />
            <span className="muted">به‌جای روز، فاصله مرور بر حسب دقیقه محاسبه شود.</span>
          </span>
          <input
            type="checkbox"
            checked={data.settings.useMinuteIntervals}
            onChange={(event) =>
              updateSettings({ useMinuteIntervals: event.target.checked })
            }
          />
        </label>

        <label className="row" style={{ justifyContent: 'space-between' }}>
          <span>
            شروع جلسه به‌صورت زمان‌دار
            <br />
            <span className="muted">پیش‌فرض برای جلسات بعدی (منطق کامل در فاز بعد).</span>
          </span>
          <input
            type="checkbox"
            checked={data.settings.defaultTimedMode}
            onChange={(event) => updateSettings({ defaultTimedMode: event.target.checked })}
          />
        </label>
      </div>
    </section>
  )
}
