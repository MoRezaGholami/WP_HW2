import { StorageBanner } from '@/components/StorageBanner'
import { BOX_INTERVALS, nextBoxOnAnswer } from '@/domain/leitner'
import { useApp } from '@/state/AppProvider'
import type { BoxNumber } from '@/types'

const BOXES: BoxNumber[] = [1, 2, 3, 4, 5]

export function SettingsPage() {
  const { ready, data, updateSettings } = useApp()
  const unit = data.settings.useMinuteIntervals ? 'دقیقه' : 'روز'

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
            <span className="muted">اگر از لینک معمولی وارد شوید، پیش‌فرض زمان‌دار باشد (۱۵ ثانیه برای هر کارت).</span>
          </span>
          <input
            type="checkbox"
            checked={data.settings.defaultTimedMode}
            onChange={(event) => updateSettings({ defaultTimedMode: event.target.checked })}
          />
        </label>
      </div>

      <div className="surface stack">
        <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>جدول جعبه لایتنر</h2>
        <p className="muted" style={{ margin: 0 }}>
          واحد فعلی فاصله: {unit}
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
            <thead>
              <tr>
                <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                  جعبه فعلی
                </th>
                <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                  پاسخ درست
                </th>
                <th style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                  پاسخ غلط
                </th>
              </tr>
            </thead>
            <tbody>
              {BOXES.map((box) => {
                const correctBox = nextBoxOnAnswer(box, true)
                const incorrectBox = nextBoxOnAnswer(box, false)
                return (
                  <tr key={box}>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                      {box} ({BOX_INTERVALS[box]} {unit})
                    </td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                      جعبه {correctBox} / فاصله {BOX_INTERVALS[correctBox]}
                    </td>
                    <td style={{ padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                      جعبه {incorrectBox} / فاصله {BOX_INTERVALS[incorrectBox]}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
