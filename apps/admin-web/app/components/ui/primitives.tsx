'use client';

import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Icon, type IconName } from './Icon';

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

// ── Button ──────────────────────────────────────────────────────────────────

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'ghost' | 'outline';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  /** Shows a spinner, sets aria-busy and blocks further clicks (no duplicate submits). */
  loading?: boolean;
  icon?: IconName;
  block?: boolean;
  /** Icon-only button: `children` is ignored visually; `aria-label` is required. */
  iconOnly?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    loading = false,
    icon,
    block,
    iconOnly,
    className,
    disabled,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'btn',
        variant !== 'secondary' && `btn--${variant}`,
        size === 'sm' && 'btn--sm',
        block && 'btn--block',
        iconOnly && 'btn--icon',
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="btn__spinner" aria-hidden />
      ) : icon ? (
        <Icon name={icon} size={18} />
      ) : null}
      {iconOnly ? null : children}
    </button>
  );
});

// ── Card ────────────────────────────────────────────────────────────────────

export type Pastel = 'lavender' | 'cream' | 'coral' | 'sky' | 'butter' | 'brand';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  pastel?: Pastel;
  raised?: boolean;
  flush?: boolean;
  as?: 'section' | 'div' | 'article' | 'aside';
}

export function Card({
  pastel,
  raised,
  flush,
  as: Tag = 'section',
  className,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        'card',
        pastel && `card--pastel card--${pastel}`,
        raised && 'card--raised',
        flush && 'card--flush',
        className,
      )}
      {...rest}
    />
  );
}

export function CardHeader({
  title,
  subtitle,
  actions,
  titleId,
  level = 2,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  titleId?: string;
  level?: 2 | 3;
}) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <header className="card__header">
      <div style={{ minWidth: 0 }}>
        <H className="card__title" id={titleId}>
          {title}
        </H>
        {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div> : null}
    </header>
  );
}

// ── Form fields ─────────────────────────────────────────────────────────────

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  /** Visually hide the label (it is still announced). */
  hideLabel?: boolean;
  children: (ids: { id: string; describedBy?: string }) => ReactNode;
}

function FieldShell({ label, hint, error, hideLabel, children }: FieldShellProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field__label'}>
        {label}
      </label>
      {children({ id, describedBy })}
      {hint ? (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
  hideLabel?: boolean;
  icon?: IconName;
};

export function Input({ label, hint, error, hideLabel, icon, className, ...rest }: InputProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} hideLabel={hideLabel}>
      {({ id, describedBy }) => {
        const input = (
          <input
            id={id}
            className={cx('input', className)}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            {...rest}
          />
        );
        return icon ? (
          <div className="input-icon">
            <Icon name={icon} size={18} />
            {input}
          </div>
        ) : (
          input
        );
      }}
    </FieldShell>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function Textarea({ label, hint, error, className, ...rest }: TextareaProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          className={cx('textarea', className)}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string;
  hideLabel?: boolean;
  options: { value: string; label: string }[];
};

export function Select({ label, hideLabel, options, className, ...rest }: SelectProps) {
  return (
    <FieldShell label={label} hideLabel={hideLabel}>
      {({ id }) => (
        <select id={id} className={cx('select', className)} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

// ── Segmented control (filters, date range) ─────────────────────────────────

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="seg__btn"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined ? <span className="num"> · {o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

// ── Status badge ────────────────────────────────────────────────────────────

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/**
 * Status is conveyed by text (always visible) plus colour and a dot, never colour alone.
 */
export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

// ── KPI tile ────────────────────────────────────────────────────────────────

export function KpiTile({
  label,
  value,
  hint,
  icon,
  pastel = 'lavender',
  loading,
}: {
  label: string;
  /** `null` renders an honest "no data" dash rather than a made-up zero. */
  value: number | string | null;
  hint?: ReactNode;
  icon: IconName;
  pastel?: Pastel;
  loading?: boolean;
}) {
  return (
    <article className={`kpi kpi--${pastel}`} aria-busy={loading || undefined}>
      <div className="kpi__top">
        <h3 className="kpi__label">{label}</h3>
        <span className="kpi__icon" aria-hidden>
          <Icon name={icon} size={18} />
        </span>
      </div>
      {loading ? (
        <span
          className="skeleton"
          style={{ height: 34, width: '55%', background: 'rgba(7,29,34,0.12)' }}
          aria-label="Loading"
        />
      ) : (
        <p className="kpi__value">
          {value === null ? '—' : typeof value === 'number' ? value.toLocaleString('en-IN') : value}
        </p>
      )}
      {hint ? <p className="kpi__hint">{hint}</p> : null}
    </article>
  );
}

// ── Stars ───────────────────────────────────────────────────────────────────

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" className={n > rating ? 'is-off' : undefined} />
      ))}
    </span>
  );
}

export function InlineAlert({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'danger';
  children: ReactNode;
}) {
  return (
    <div
      className={cx('inline-alert', tone === 'danger' && 'inline-alert--danger')}
      role={tone === 'danger' ? 'alert' : 'note'}
    >
      <Icon name={tone === 'danger' ? 'alert' : 'info'} size={18} />
      <div>{children}</div>
    </div>
  );
}
