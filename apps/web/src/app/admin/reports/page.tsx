import { me, get } from '../../../lib/server';
import { ActivityReport } from './activity';
import { range, type Activity, type Metrics } from '@shree/contracts';
import { Indicators, SalesChart } from '../../../components/metrics';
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
      <div className="between">
        <h1>Reports &amp; analytics</h1>
        {report && (
          <a className="outline" href={'/api/v1/admin/reports.csv?' + query} download>
            Export daily CSV
          </a>
        )}
      </div>
      <form className="filters">
        <label>
          From (IST)
          <input type="date" name="from" defaultValue={dates.from} required />
        </label>
        <label>
          Through (IST)
          <input type="date" name="to" defaultValue={dates.to} required />
        </label>
        <button className="action">Apply dates</button>
      </form>
      {report ? (
        <>
          <Indicators report={report} />
          <p>
            Online INR orders created during these dates. Paid gross includes delivery and tax on
            currently paid orders. Cancelled and refunded orders are excluded from gross. Average
            uses the paid count.
          </p>
          <SalesChart report={report} />
          {activity && <ActivityReport data={activity} />}
        </>
      ) : (
        <p className="error" role="alert">
          Choose a valid period of up to 366 days.
        </p>
      )}
    </section>
  );
}
