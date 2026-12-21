import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  className = '',
  variant = 'primary',
  loading = false,
  disabled,
  children,
  ref,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const variantClass =
    variant === 'secondary'
      ? 'secondary'
      : variant === 'danger'
        ? 'btn-danger'
        : variant === 'ghost'
          ? 'btn-ghost'
          : '';
  return (
    <button
      ref={ref}
      className={['action', variantClass, className].filter(Boolean).join(' ')}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {children}
    </button>
  );
}

export type Tone = 'neutral' | 'gold' | 'success' | 'warning' | 'error' | 'info';

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={['ui-badge', 'ui-badge-' + tone, className].filter(Boolean).join(' ')}>
      {children}
    </span>
  );
}

const statusTones: Record<string, Tone> = {
  ACTIVE: 'success',
  APPROVED: 'success',
  PAID: 'success',
  CONFIRMED: 'success',
  DELIVERED: 'success',
  COMPLETED: 'success',
  SUCCEEDED: 'success',
  ENDORSED: 'success',
  PROCESSED: 'success',
  AVAILABLE: 'success',
  NOT_REQUIRED: 'neutral',
  DRAFT: 'neutral',
  CLOSED: 'neutral',
  CONVERTED: 'info',
  PROCESSING: 'info',
  PACKED: 'info',
  OUT_FOR_DELIVERY: 'info',
  QUOTED: 'gold',
  SENT: 'gold',
  PENDING: 'warning',
  PENDING_PAYMENT: 'warning',
  PENDING_VERIFICATION: 'warning',
  SUBMITTED: 'warning',
  UNDER_REVIEW: 'warning',
  REQUESTED: 'warning',
  REFUND_PENDING: 'warning',
  PARTIALLY_REFUNDED: 'warning',
  PARTIALLY_RETURNED: 'warning',
  REQUIRES_REVIEW: 'error',
  FAILED: 'error',
  REJECTED: 'error',
  SUSPENDED: 'error',
  CANCELLED: 'error',
  EXPIRED: 'error',
  WITHDRAWN: 'neutral',
  ARCHIVED: 'neutral',
  PAUSED: 'warning',
  RETURNED: 'neutral',
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const tone = statusTones[status] ?? 'neutral';
  return <Badge tone={tone}>{label ?? status.replaceAll('_', ' ')}</Badge>;
}

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: Exclude<Tone, 'neutral' | 'gold'> | 'gold';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={['ui-alert', 'ui-alert-' + tone, className].filter(Boolean).join(' ')}
    >
      {title && <strong>{title}</strong>}
      <div>{children}</div>
    </div>
  );
}

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({
  items,
  label = 'Breadcrumb',
  className = '',
}: {
  items: Crumb[];
  label?: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={['ui-breadcrumbs', className].filter(Boolean).join(' ')}>
      <ol>
        {items.map((item, idx) => {
          const last = idx === items.length - 1;
          return (
            <li key={item.label + idx}>
              {!last && item.href ? (
                <a href={item.href}>{item.label}</a>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Pagination({
  page,
  pages,
  more,
  prevHref,
  nextHref,
  label = 'Pagination',
}: {
  page: number;
  pages?: number;
  more?: boolean;
  prevHref?: string;
  nextHref?: string;
  label?: string;
}) {
  const hasPrev = page > 1 && !!prevHref;
  const hasNext = (more ?? (pages !== undefined && page < pages)) && !!nextHref;
  if (!hasPrev && !hasNext && (!pages || pages <= 1)) return null;
  return (
    <nav aria-label={label} className="ui-pagination">
      {hasPrev ? (
        <a className="outline" href={prevHref}>
          Previous
        </a>
      ) : (
        <span className="ui-pagination-spacer" aria-hidden="true" />
      )}
      <span className="ui-pagination-label">
        Page {page}
        {pages !== undefined && pages > 0 ? ' of ' + pages : ''}
      </span>
      {hasNext ? (
        <a className="outline" href={nextHref}>
          Next
        </a>
      ) : (
        <span className="ui-pagination-spacer" aria-hidden="true" />
      )}
    </nav>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={['ui-control', className].filter(Boolean).join(' ')} {...props} />;
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={['ui-control', className].filter(Boolean).join(' ')} {...props} />;
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={['ui-control', className].filter(Boolean).join(' ')} {...props} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={['panel', 'empty', className].filter(Boolean).join(' ')}>
      {icon}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action}
    </section>
  );
}

export function Skeleton({
  variant = 'panel',
  className = '',
}: {
  variant?: 'line' | 'heading' | 'card' | 'panel' | 'row' | 'metric';
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={['ui-skeleton', 'ui-skeleton-' + variant, className].filter(Boolean).join(' ')}
    />
  );
}
