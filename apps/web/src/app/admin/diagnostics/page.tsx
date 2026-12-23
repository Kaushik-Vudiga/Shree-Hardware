import { Alert, Badge, Breadcrumbs } from '@shree/ui';
import { workerSummary, type WorkerSummary } from '@shree/contracts';
import { get, me } from '../../../lib/server';

const when = (value: string | null) =>
  value
    ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
    : 'No run recorded';

const age = (n: number | null) =>
  n === null
    ? 'None'
    : n < 60
      ? n + ' s'
      : n < 3600
        ? Math.floor(n / 60) + ' min'
        : Math.floor(n / 3600) + ' h';

function Loop({ name, row }: { name: string; row: WorkerSummary['reservations'] }) {
  const tone = row.busy ? 'info' : row.enabled ? 'success' : 'error';
  return (
    <article className="panel admin-record-card">
      <div className="between">
        <h2>{name}</h2>
        <Badge tone={tone}>
          {row.busy ? 'Running' : row.enabled ? 'Scheduled every 30 seconds' : 'Scheduler stopped'}
        </Badge>
      </div>
      <dl className="admin-dl">
        <div>
          <dt>Due</dt>
          <dd className="tabular-nums">{row.due}</dd>
        </div>
        <div>
          <dt>Oldest overdue</dt>
          <dd className="tabular-nums">{age(row.oldest)}</dd>
        </div>
        <div>
          <dt>Last successful run</dt>
          <dd>{when(row.lastSuccess)}</dd>
        </div>
        <div>
          <dt>Last failed run</dt>
          <dd>{when(row.lastFailure)}</dd>
        </div>
        {row.durationMs !== null && (
          <div>
            <dt>Latest batch</dt>
            <dd className="tabular-nums">
              {row.durationMs} ms · {row.completed} expired ·{' '}
              {row.failed === null ? 'Failure count unavailable' : row.failed + ' failures'}
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}

export default async function Diagnostics() {
  if (!(await me())?.permissions.includes('operations.read'))
    return <h1>Operations access required</h1>;
  const d = workerSummary.parse(await get('admin/diagnostics'));
  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Diagnostics' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Worker diagnostics</h1>
          <small className="summary-muted">
            {when(d.asOf)} · Run times cover this API process since startup. Queue counts cover the
            local database.
          </small>
        </div>
        <div className="admin-page-actions">
          <form>
            <button type="submit" className="outline">
              Refresh status
            </button>
          </form>
        </div>
      </div>

      <div className="cards">
        <Loop name="Reservation expiry" row={d.reservations} />
        <Loop name="Quotation expiry" row={d.quotations} />
      </div>

      <section className="panel admin-record-card">
        <div className="between">
          <h2>Notification outbox</h2>
          <Badge tone="neutral">External delivery disabled</Badge>
        </div>
        <Alert tone="info">
          Expired final leases appear in both counts until checked. In-app messages are separate.
        </Alert>
        <dl className="admin-dl">
          <div>
            <dt>Pending or leased</dt>
            <dd className="tabular-nums">{d.outbox.waiting}</dd>
          </div>
          <div>
            <dt>Oldest age</dt>
            <dd className="tabular-nums">{age(d.outbox.oldest)}</dd>
          </div>
          <div>
            <dt>Failed or out of retries</dt>
            <dd className="tabular-nums">{d.outbox.exhausted}</dd>
          </div>
        </dl>
      </section>

      {d.financial && (
        <section className="panel admin-record-card">
          <div className="between">
            <h2>Manual financial review</h2>
            <Badge tone="neutral">Merchant polling disabled</Badge>
          </div>
          <dl className="admin-dl">
            <div>
              <dt>Refunds in processing</dt>
              <dd className="tabular-nums">{d.financial.held}</dd>
            </div>
            <div>
              <dt>Failed capture events</dt>
              <dd className="tabular-nums">{d.financial.events}</dd>
            </div>
          </dl>
          <small className="summary-muted">Merchant polling and transfers disabled.</small>
        </section>
      )}
    </section>
  );
}
