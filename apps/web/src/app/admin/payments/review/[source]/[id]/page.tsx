import Link from 'next/link';
import { notFound } from 'next/navigation';
import { evidenceSource, id, type PaymentEvidence } from '@shree/contracts';
import { get, me } from '../../../../../../lib/server';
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
      <Link className="gold" href="/admin/payments/review">
        All payment exceptions
      </Link>
      <h1>Payment evidence</h1>
      <article className="panel stack">
        <h2>{row.classification}</h2>
        <p>{reason[row.classification]}</p>
        <dl className="stack">
          {facts.map(([name, value]) => (
            <div key={name} className="between">
              <dt>{name}</dt>
              <dd>{value ?? 'Unavailable'}</dd>
            </div>
          ))}
        </dl>
        {row.orderNumber && (
          <Link className="outline" href={'/admin/orders?q=' + encodeURIComponent(row.orderNumber)}>
            View order {row.orderNumber}
          </Link>
        )}
        <small>Access is logged. This view cannot confirm, resend or refund a payment.</small>
      </article>
    </section>
  );
}
