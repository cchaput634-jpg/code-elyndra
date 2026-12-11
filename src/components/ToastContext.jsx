import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const UiContext = createContext(null)

let toastSeq = 0

export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const confirmResolver = useRef(null)

  const pushToast = useCallback((message, tone = 'info', duration = 3000) => {
    const id = ++toastSeq
    setToasts((cur) => [...cur, { id, message, tone }])
    setTimeout(() => {
      setToasts((cur) => cur.filter((t) => t.id !== id))
    }, duration)
  }, [])

  const toast = useMemo(
    () => ({
      info: (msg) => pushToast(msg, 'info'),
      success: (msg) => pushToast(msg, 'success'),
      error: (msg) => pushToast(msg, 'error', 4200),
    }),
    [pushToast],
  )

  const confirm = useCallback((options) => {
    const opts =
      typeof options === 'string'
        ? { title: 'Confirmation', message: options, confirmLabel: 'Confirmer', danger: false }
        : {
            title: options.title || 'Confirmation',
            message: options.message || '',
            confirmLabel: options.confirmLabel || 'Confirmer',
            cancelLabel: options.cancelLabel || 'Annuler',
            danger: Boolean(options.danger),
          }
    return new Promise((resolve) => {
      confirmResolver.current = resolve
      setConfirmState(opts)
    })
  }, [])

  const closeConfirm = (result) => {
    const fn = confirmResolver.current
    confirmResolver.current = null
    setConfirmState(null)
    fn?.(result)
  }

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Discreet toast stack (bottom-right) */}
      <div className="ui-toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`ui-toast ui-toast-${t.tone}`}>
            <span className="ui-toast-dot" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Custom confirm modal */}
      {confirmState ? (
        <div
          className="ui-modal-backdrop"
          onClick={() => closeConfirm(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="ui-modal" onClick={(e) => e.stopPropagation()}>
            <header className="ui-modal-head">
              <h3>{confirmState.title}</h3>
            </header>
            <div className="ui-modal-body">
              <p>{confirmState.message}</p>
            </div>
            <footer className="ui-modal-foot">
              <button
                type="button"
                className="ui-btn"
                onClick={() => closeConfirm(false)}
              >
                {confirmState.cancelLabel || 'Annuler'}
              </button>
              <button
                type="button"
                className={`ui-btn ${confirmState.danger ? 'danger' : 'primary'}`}
                onClick={() => closeConfirm(true)}
                autoFocus
              >
                {confirmState.confirmLabel}
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </UiContext.Provider>
  )
}

export function useUi() {
  const ctx = useContext(UiContext)
  if (!ctx) {
    return {
      toast: {
        info: (m) => console.log(m),
        success: (m) => console.log(m),
        error: (m) => console.error(m),
      },
      confirm: async (opts) =>
        window.confirm(typeof opts === 'string' ? opts : opts.message),
    }
  }
  return ctx
}
