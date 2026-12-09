'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { MascotState } from '@soliton/mascot';
import { Button } from './primitives';
import { Icon, type IconName } from './Icon';
import { Puff } from './Puff';

// ── Empty / error / skeleton ────────────────────────────────────────────────

export function EmptyState({
  title,
  body,
  icon,
  mascot,
  action,
  compact,
}: {
  title: string;
  body?: ReactNode;
  icon?: IconName;
  /** Show Puff instead of an icon (used sparingly, on page-level empties). */
  mascot?: MascotState;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`state${compact ? ' state--compact' : ''}`}>
      {mascot ? <Puff state={mascot} size={compact ? 64 : 88} decorative /> : null}
      {!mascot && icon ? <Icon name={icon} size={28} /> : null}
      <p className="state__title">{title}</p>
      {body ? <p className="state__body">{body}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  compact,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div className={`state state--error${compact ? ' state--compact' : ''}`} role="alert">
      {compact ? <Icon name="alert" size={28} /> : <Puff state="error" size={88} decorative />}
      <p className="state__title">{title}</p>
      <p className="state__body">{message}</p>
      {onRetry ? (
        <Button icon="refresh" onClick={onRetry} size="sm">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function Skeleton({
  width = '100%',
  height = 16,
  style,
}: {
  width?: number | string;
  height?: number | string;
  style?: CSSProperties;
}) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden />;
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 20 }}
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height={20} width={`${92 - (i % 3) * 14}%`} />
      ))}
    </div>
  );
}

// ── Focus management shared by Dialog and SidePanel ─────────────────────────

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useModalBehaviour(
  open: boolean,
  onClose: () => void,
  containerRef: React.RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;
    const first =
      container?.querySelector<HTMLElement>('[data-autofocus]') ??
      container?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !container) return;
      const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const firstEl = items[0]!;
      const lastEl = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, containerRef]);
}

// ── Dialog / ConfirmDialog ──────────────────────────────────────────────────

export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useModalBehaviour(open, onClose, ref);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="dialog-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <h2 id="dialog-title" className="dialog__title">
          {title}
        </h2>
        <div className="dialog__body">{children}</div>
        <div className="dialog__actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmOptions {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'danger' | 'success';
  /** Collect an optional free-text note (reason / admin note) alongside the decision. */
  note?: { label: string; hint?: string; maxLength?: number; required?: boolean };
}

/**
 * Confirmation dialog for consequential actions. `onConfirm` may be async: the confirm
 * button shows a spinner and both buttons are disabled until it settles, so the action
 * can never be submitted twice.
 */
export function ConfirmDialog({
  open,
  options,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  options: ConfirmOptions | null;
  onCancel: () => void;
  onConfirm: (note: string) => Promise<void> | void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  // Synchronous guard: a fast double-click can land before the `busy` re-render.
  const inFlight = useRef(false);

  useEffect(() => {
    if (open) {
      setNote('');
      setBusy(false);
      inFlight.current = false;
    }
  }, [open]);

  if (!options) return null;
  const noteMissing = Boolean(options.note?.required && !note.trim());

  const confirm = async () => {
    if (inFlight.current || noteMissing) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await onConfirm(note.trim());
    } catch {
      // The action reports its own failure (toast); the dialog stays open for a retry.
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      title={options.title}
      actions={
        <>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={options.tone ?? 'primary'}
            onClick={confirm}
            loading={busy}
            disabled={noteMissing}
            data-autofocus={options.note ? undefined : true}
          >
            {options.confirmLabel}
          </Button>
        </>
      }
    >
      <div>{options.body}</div>
      {options.note ? (
        <div className="field">
          <label className="field__label" htmlFor="confirm-note">
            {options.note.label}
          </label>
          <textarea
            id="confirm-note"
            className="textarea"
            value={note}
            maxLength={options.note.maxLength ?? 500}
            onChange={(e) => setNote(e.target.value)}
            aria-describedby={options.note.hint ? 'confirm-note-hint' : undefined}
            data-autofocus
          />
          {options.note.hint ? (
            <span id="confirm-note-hint" className="field__hint">
              {options.note.hint}
            </span>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}

/** Hook wrapper: `ask(options, action)` opens the dialog and runs `action` on confirm. */
export function useConfirm() {
  const [state, setState] = useState<{
    options: ConfirmOptions;
    action: (note: string) => Promise<void> | void;
  } | null>(null);

  const ask = useCallback(
    (options: ConfirmOptions, action: (note: string) => Promise<void> | void) =>
      setState({ options, action }),
    [],
  );

  const element = (
    <ConfirmDialog
      open={state !== null}
      options={state?.options ?? null}
      onCancel={() => setState(null)}
      onConfirm={async (note) => {
        if (!state) return;
        await state.action(note);
        setState(null);
      }}
    />
  );
  return { ask, element };
}

// ── Side panel (detail drawer) ──────────────────────────────────────────────

export function SidePanel({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useModalBehaviour(open, onClose, ref);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <>
      <div className="panel-scrim" onMouseDown={onClose} aria-hidden />
      <div
        ref={ref}
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
      >
        <div className="panel__head">
          <div style={{ minWidth: 0 }}>
            <h2 id="panel-title" style={{ overflowWrap: 'anywhere' }}>
              {title}
            </h2>
            {subtitle ? <div style={{ marginTop: 6 }}>{subtitle}</div> : null}
          </div>
          <Button
            variant="ghost"
            iconOnly
            icon="close"
            aria-label="Close details"
            onClick={onClose}
          />
        </div>
        <div className="panel__body">{children}</div>
        {footer ? <div className="panel__foot">{footer}</div> : null}
      </div>
    </>,
    document.body,
  );
}

// ── Toasts ──────────────────────────────────────────────────────────────────

type ToastTone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

const ToastContext = createContext<((tone: ToastTone, message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback(
    (id: number) => setItems((all) => all.filter((t) => t.id !== id)),
    [],
  );

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setItems((all) => [...all.slice(-2), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 4500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-region" role="status" aria-live="polite" aria-relevant="additions">
        {items.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`}>
            {t.tone === 'success' ? (
              <Puff state="happy" size={32} decorative />
            ) : (
              <Icon name={t.tone === 'error' ? 'alert' : 'info'} size={20} />
            )}
            <p className="toast__msg">{t.message}</p>
            <Button
              variant="ghost"
              iconOnly
              icon="close"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside <ToastProvider>');
  return {
    success: (message: string) => push('success', message),
    error: (message: string) => push('error', message),
    info: (message: string) => push('info', message),
  };
}
