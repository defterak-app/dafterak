import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icons';

export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} role="presentation">
      <div className="sheet" ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2 className="sheet-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-actions">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Confirm({
  open,
  title,
  text,
  confirmLabel = 'احذف',
  cancelLabel = 'إلغاء',
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'brand';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onCancel} role="presentation">
      <div
        className="sheet"
        style={{ maxWidth: 420, borderRadius: 'var(--r-xl)', margin: 16 }}
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sheet-head">
          <h2 className="sheet-title">{title}</h2>
        </div>
        <p className="muted" style={{ fontSize: 'var(--fs-14)', lineHeight: 1.7 }}>{text}</p>
        <div className="sheet-actions">
          <button className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
          <button
            className={`btn ${tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: string;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={28} />
      </div>
      <div className="empty-title">{title}</div>
      <p className="empty-text">{text}</p>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          aria-selected={value === option.value}
          className={value === option.value ? 'is-active' : ''}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Progress({ value, tone = 'mine' }: { value: number; tone?: 'mine' | 'company' | 'danger' }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const cls = tone === 'company' ? 'is-company' : tone === 'danger' ? 'is-danger' : '';
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <span className={cls} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function NumberPad({
  onDigit,
  onBackspace,
  onConfirm,
  confirmLabel = 'حفظ',
  disabled,
}: {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  disabled?: boolean;
}) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];
  return (
    <div className="keypad">
      {keys.map((key) => (
        <button key={key} type="button" onClick={() => onDigit(key)} aria-label={key === '.' ? 'فاصلة عشرية' : key}>
          {key === '.' ? '٫' : key}
        </button>
      ))}
      <button type="button" className="key-action" onClick={onBackspace} aria-label="مسح رقم">
        <Icon name="close" size={20} />
      </button>
      <button type="button" className="key-confirm" onClick={onConfirm} disabled={disabled} style={{ gridColumn: '1 / -1' }}>
        {confirmLabel}
      </button>
    </div>
  );
}

export function ToastBar({ text, actionLabel, onAction, onClose }: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}) {
  return (
    <div className="toast-wrap">
      <div className="toast" role="status">
        <span>{text}</span>
        {actionLabel && onAction ? (
          <button className="toast-action" onClick={() => { onAction(); onClose(); }}>
            {actionLabel}
          </button>
        ) : null}
        <button className="icon-btn" style={{ color: 'inherit', width: 32, height: 32 }} onClick={onClose} aria-label="إغلاق">
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}

export function Stat({
  label,
  value,
  tone,
  sub,
  icon,
  small,
}: {
  label: string;
  value: string;
  tone?: 'mine' | 'company' | 'danger' | 'muted';
  sub?: string;
  icon?: string;
  small?: boolean;
}) {
  return (
    <div className="stat">
      <span className="stat-label">
        {icon ? <Icon name={icon} size={14} /> : null}
        {label}
      </span>
      <span className={`stat-value ${small ? 'small' : ''} ${tone ? `tone-${tone}` : ''}`}>{value}</span>
      {sub ? <span className="stat-sub">{sub}</span> : null}
    </div>
  );
}

export function ScreenHead({
  title,
  sub,
  onBack,
  right,
}: {
  title: string;
  sub?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="رجوع">
          <Icon name="chevron" size={22} style={{ transform: 'scaleX(-1)' }} />
        </button>
      ) : null}
      <div>
        <div className="topbar-title">{title}</div>
        {sub ? <div className="topbar-sub">{sub}</div> : null}
      </div>
      <div className="topbar-spacer" />
      {right}
    </header>
  );
}

export function Alert({
  tone = 'info',
  icon = 'info',
  children,
}: {
  tone?: 'company' | 'danger' | 'info' | 'mine';
  icon?: string;
  children: ReactNode;
}) {
  return (
    <div className={`alert alert-${tone}`} role="status">
      <Icon name={icon} size={18} style={{ flex: '0 0 auto', marginTop: 1 }} />
      <div>{children}</div>
    </div>
  );
}
