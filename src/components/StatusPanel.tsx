import type { ReactNode } from 'react'

type StatusKind = 'empty' | 'error' | 'loading'

interface StatusPanelProps {
  kind: StatusKind
  title?: string
  children?: ReactNode
  actions?: ReactNode
}

export function StatusPanel({ kind, title, children, actions }: StatusPanelProps) {
  const className =
    kind === 'error' ? 'surface error-state' : kind === 'loading' ? 'surface loading-state' : 'surface empty-state'

  return (
    <div className={`${className} stack`} role={kind === 'error' ? 'alert' : 'status'}>
      {title ? <h2 style={{ margin: 0, fontSize: 'var(--font-size-lg)' }}>{title}</h2> : null}
      {children}
      {actions ? <div className="row" style={{ justifyContent: 'center' }}>{actions}</div> : null}
    </div>
  )
}
