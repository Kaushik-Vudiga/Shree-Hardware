import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Alert, Badge, Breadcrumbs } from '@shree/ui';
import { evidenceSource, id, type PaymentEvidence } from '@shree/contracts';
import { get, me } from '../../../../../../lib/server';

const classTone: Record<PaymentEvidence['classification'], 'error' | 'warning' | 'info' | 'neutral'> =
  {
    MISMATCH: 'error',
    LATE: 'warning',
    UNMATCHED: 'warning',
    REVIEW: 'info',
  };

export default async function Detail({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}) {
  if (!(await me())?.permissions.includes('payments.read')) return <h1>Payment access required</h1>;
  const ref = await params;
  if (!id.safeParse(ref.id).success || !evidenceSource.safeParse(ref.source).success) notFound();
  const row = await get<PaymentEvidence>('admin/payments/review/' + ref.source + '/' + ref.id);
  const reason = {
    LATE: 'The event arrived after the stock hold expired.',
    MISMATCH: 'The reported amount, currency or payment reference conflicts with local evidence.',
    UNMATCHED: 'No local attempt matches the reported provider order.',
    REVIEW: 'Available evidence is insufficient to determine the cause.',
  };
  const facts = [
    ['Evidence', row.source === 'EVENT' ? 'Failed capture event' : 'Attempt only'],
    ['Reference', row.id],
    [
      'Observed',
      new Date(row.observedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
    ],
    ['Attempt', row.attemptId],
    ['Attempt status', row.attemptStatus],
    ['Reservation', row.reservationStatus],
    ['Expected', row.expected && row.currency + ' ' + row.expected],
    ['Reported', row.reported && row.reportedCurrency && row.reportedCurrency + ' ' + row.reported],
    ['Provider order ending', row.providerOrder],
    ['Payment ending', row.providerPayment],
  ];
  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Payment review', href: '/admin/payments/review' },
          { label: 'Evidence' },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Payment evidence</h1>
          <small className="summary-muted">Access is logged. Read-only provider record.</small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/payments/review">
            All payment exceptions
          </Link>
        </div>
      </div>

      <article className="panel admin-record-card">
        <div className="admin-status-bar">
          <h2>{row.classification}</h2>
          <Badge tone={classTone[row.classification]}>{row.source}</Badge>
        </div>
        <Alert tone={classTone[row.classification] === 'error' ? 'error' : 'info'}>
          {reason[row.classification]}
        </Alert>
        <dl className="admin-dl">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd className={name === 'Reference' || name === 'Attempt' ? 'admin-ref' : undefined}>
                {value ?? 'Unavailable'}
              </dd>
            </div>
          ))}
        </dl>
        {row.orderNumber && (
          <div>
            <Link
              className="outline"
              href={'/admin/orders?q=' + encodeURIComponent(row.orderNumber)}
            >
              View order {row.orderNumber}
            </Link>
          </div>
        )}
        <small className="summary-muted">
          This view cannot confirm, resend or refund a payment.
        </small>
      </article>
    </section>
  );
}
