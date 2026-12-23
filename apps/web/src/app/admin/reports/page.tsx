import Link from 'next/link';
import { Alert, Breadcrumbs } from '@shree/ui';
import { range, type Activity, type Metrics } from '@shree/contracts';
import { Indicators, SalesChart } from '../../../components/metrics';
import { get, me } from '../../../lib/server';
import { ActivityReport } from './activity';

export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  if (!(await me())?.permissions.includes('reports.read')) return <h1>Report access required</h1>;
  const parsed = range.safeParse(await searchParams);
  const valid =
    parsed.success &&
    parsed.data.from <= parsed.data.to &&
    Date.parse(parsed.data.to) - Date.parse(parsed.data.from) <= 365 * 86400000;
  const dates = parsed.success ? parsed.data : range.parse({});
  const query = new URLSearchParams(dates).toString();
  const [report, activity] = valid
    ? await Promise.all([
        get<Metrics>('admin/reports?' + query),
        get<Activity>('admin/reports/activity?' + query),
      ])
    : [null, null];

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Reports' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Reports &amp; analytics</h1>
          <small className="summary-muted">
            Online INR orders created during these dates (IST).
          </small>
        </div>
        {report && (
          <div className="admin-page-actions">
            <a className="outline" href={'/api/v1/admin/reports.csv?' + query} download>
              Export daily CSV
            </a>
          </div>
        )}
      </div>

      <form key={dates.from + '|' + dates.to} className="panel filters admin-filters">
        <label>
          From (IST)
          <input type="date" name="from" defaultValue={dates.from} required />
        </label>
        <label>
          Through (IST)
          <input type="date" name="to" defaultValue={dates.to} required />
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Apply dates
          </button>
          <Link className="outline" href="/admin/reports">
            Reset
          </Link>
        </div>
      </form>

      {report ? (
        <>
          <Indicators report={report} />
          <small className="summary-muted">
            Paid gross includes delivery and tax on currently paid orders. Cancelled and refunded
            orders are excluded from gross. Average uses the paid count.
          </small>
          <SalesChart report={report} />
          {activity && <ActivityReport data={activity} />}
        </>
      ) : (
        <Alert tone="error" title="Invalid date range">
          Choose a valid period of up to 366 days.
        </Alert>
      )}
    </section>
  );
}
