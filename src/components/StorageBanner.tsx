import { useApp } from '@/state/AppProvider'

export function StorageBanner() {
  const { storageWarning, clearStorageWarning } = useApp()

  if (!storageWarning) {
    return null
  }

  return (
    <div className="surface" role="status" style={{ marginBottom: '1rem', borderColor: 'var(--color-warning)' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="error-text" style={{ color: 'var(--color-warning)', margin: 0 }}>
          {storageWarning}
        </p>
        <button type="button" className="btn btn-secondary" onClick={clearStorageWarning}>
          بستن
        </button>
      </div>
    </div>
  )
}
