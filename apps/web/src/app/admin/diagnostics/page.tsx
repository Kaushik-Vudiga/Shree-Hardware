import { get, me } from '../../../lib/server';
import { workerSummary, type WorkerSummary } from '@shree/contracts';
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
  return (
    <article className="panel stack">
      <h2>{name}</h2>
      <strong>
        {row.busy ? 'Running' : row.enabled ? 'Scheduled every 30 seconds' : 'Scheduler stopped'}
      </strong>
      <p>
        Due · {row.due} | Oldest overdue · {age(row.oldest)}
      </p>
      <p>Last successful run · {when(row.lastSuccess)}</p>
      <p>Last failed run · {when(row.lastFailure)}</p>
      {row.durationMs !== null && (
        <p>
          Latest batch · {row.durationMs} ms · {row.completed} expired ·{' '}
          {row.failed === null ? 'Failure count unavailable' : row.failed + ' failures'}
        </p>
      )}
    </article>
  );
}
export default async function Diagnostics() {
  if (!(await me())?.permissions.includes('operations.read'))
    return <h1>Operations access required</h1>;
  const d = workerSummary.parse(await get('admin/diagnostics'));
  return (
    <section className="stack">
      <div className="between">
        <h1>Worker diagnostics</h1>
        <form>
          <button className="outline">Refresh status</button>
        </form>
      </div>
      <p>
        {when(d.asOf)} · Run times cover this API process since startup. Queue counts cover the
        local database.
      </p>
      <div className="cards">
        <Loop name="Reservation expiry" row={d.reservations} />
        <Loop name="Quotation expiry" row={d.quotations} />
      </div>
      <section className="panel stack">
        <h2>Notification outbox</h2>
        <strong>External delivery disabled</strong>
        <p>
          Pending or leased · {d.outbox.waiting} | Oldest age · {age(d.outbox.oldest)}
        </p>
        <p>Failed or out of retries · {d.outbox.exhausted}</p>
        <p>
          Expired final leases appear in both counts until checked. In-app messages are separate.
        </p>
      </section>
      {d.financial && (
        <section className="panel stack">
          <h2>Manual financial review</h2>
          <p>Refunds in processing · {d.financial.held}</p>
          <p>Failed capture events · {d.financial.events}</p>
          <p>Merchant polling and transfers disabled.</p>
        </section>
      )}
    </section>
  );
}
